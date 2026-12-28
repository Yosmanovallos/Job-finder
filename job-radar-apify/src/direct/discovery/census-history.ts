import { z } from "zod";
import { inventoryKey } from "./inventory.js";

const row = z.object({
  ats: z.string().regex(/^[a-z0-9_]{2,30}$/),
  ref: z.string().min(1).max(200).regex(/^\S+$/),
  status: z.enum(["ok", "not_modified", "error", "suspect", "not_found"]),
  co: z.number().int().nonnegative().nullable()
}).refine(r => (r.status === "ok" || r.status === "suspect") === (r.co !== null));

export const historyFile = z.array(z.object({
  databaseId: z.number().int().positive().safe(),
  createdAt: z.string().datetime(),
  conclusion: z.literal("success"),
  expected: z.number().int().nonnegative(),
  rows: z.array(row).max(5000)
}).refine(run => run.rows.length === run.expected)).min(1).max(100);

type History = z.infer<typeof historyFile>;
type Observation = {
  key: string;
  attempts: number;
  errors: number;
  suspect: number;
  notModified: number;
  ok: number;
  lastStatus: History[number]["rows"][number]["status"];
  lastRun: number;
  lastHealthyRun: number | null;
  lastCountRun: number | null;
  lastCountCO: number | null;
};

// Only a complete listing supplies a count. A 304 confirms freshness but cannot
// reconstruct a count missing from the supplied window.
export function summarizeHistory(input: History, catalog: {
  mode: string; atsType: string | null; atsRef: string | null;
}[]) {
  const observations = new Map<string, Observation>();
  const runs = [...input].sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt) || a.databaseId - b.databaseId);
  if (new Set(runs.map(r => r.databaseId)).size !== runs.length) throw new Error("Duplicate run");
  for (const run of runs) {
    for (const r of run.rows) {
      const key = inventoryKey(r.ats, r.ref);
      const previous = observations.get(key);
      if (previous?.lastRun === run.databaseId) throw new Error("Duplicate board within run");
      const item: Observation = previous ?? {
        key, attempts: 0, errors: 0, suspect: 0, notModified: 0, ok: 0,
        lastRun: run.databaseId, lastStatus: r.status, lastHealthyRun: null, lastCountRun: null, lastCountCO: null
      };
      item.attempts++;
      item.lastRun = run.databaseId;
      item.lastStatus = r.status;
      if (r.status === "ok") {
        item.ok++;
        item.lastHealthyRun = item.lastCountRun = run.databaseId;
        item.lastCountCO = r.co;
      } else if (r.status === "not_modified") {
        item.notModified++;
        item.lastHealthyRun = run.databaseId;
      } else if (r.status === "suspect") item.suspect++;
      else item.errors++;
      observations.set(key, item);
    }
  }
  const connectors = catalog.flatMap((p, catalogId) => {
    if (p.mode !== "connector" || !p.atsType || !p.atsRef) return [];
    const key = inventoryKey(p.atsType, p.atsRef);
    return [{ catalogId, key, observed: observations.has(key) }];
  });
  const boards = [...observations.values()];
  const keys = new Set(connectors.map(c => c.key));
  return {
    summary: {
      runs: runs.length, attempts: runs.reduce((n, r) => n + r.expected, 0),
      boards: boards.length, observedConnectors: connectors.filter(c => c.observed).length,
      unobservedConnectors: connectors.filter(c => !c.observed).length,
      outsideCatalog: boards.filter(b => !keys.has(b.key)).length,
      errors: boards.reduce((n, b) => n + b.errors, 0),
      suspect: boards.reduce((n, b) => n + b.suspect, 0)
    },
    runs: runs.map(({ databaseId, createdAt, expected }) => ({ databaseId, createdAt, expected })),
    boards, connectors
  };
}
