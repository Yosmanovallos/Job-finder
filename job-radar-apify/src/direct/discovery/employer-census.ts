import { z } from "zod";
import { companyKey, isPlaceholderKey, isWeakKey } from "../../lib/company-key.js";
import { DIRECT_ATS_TYPES } from "../types.js";
import { curatedAliasBoardMap, type ResolvedCuratedAliasEntry } from "./employer-identity.js";
import { inventoryKey } from "./inventory.js";

export const ROW_LIMIT = 100_000;
const name = z.string().trim().min(1).max(500);
export const directoryFile = z.array(z.object({
  company: name, count: z.number().int().nonnegative()
})).max(ROW_LIMIT);
type Listing = z.infer<typeof directoryFile>;
export const catalogFile = z.object({
  total: z.number().int(),
  portals: z.array(z.object({
    companyName: name, mode: z.enum(["connector", "link_only", "unsupported"]),
    atsType: name.nullable(), atsRef: name.nullable(), atsTechnology: name,
    careerPortalUrl: z.string().url().regex(/^https?:\/\//i)
  })).max(ROW_LIMIT)
}).refine(file => file.total === file.portals.length);
type Portal = z.infer<typeof catalogFile>["portals"][number];

// Human observations are review leads only. Never pass their URLs to a fetcher.
export const leadFile = z.array(z.object({
  names: z.array(name).min(1).max(50),
  url: z.string().url().regex(/^https:\/\//i),
  status: z.enum(["listing_observed", "unverified", "check_identity_and_terms"]),
  observedAt: z.string().date()
}).strict()).max(5000);

export interface Candidate {
  key: string;
  name: string;
  global: number | null;
  co: number | null;
  official: number | null;
  discovery?: {
    decision: string | null;
    domain: string | null;
    nextProbe: string | null;
    employer: string | null;
    computrabajo: boolean;
    sources: string[];
  };
}

export interface Board {
  ats: string;
  ref: string;
  inventory: string | null;
  nextProbe: Date | null;
  employer: string | null;
  enabled: boolean | null;
  lastRun: Date | null;
  lastOk: Date | null;
  failures: number | null;
  lastCO: number | null;
  live: number;
  projected: number;
}

export function fromPublic(global: Listing, co: Listing, official: Listing): Candidate[] {
  // Keep distinct public spellings even if the legal-name key collides.
  const rows = new Map<string, Candidate>();
  for (const field of ["global", "co", "official"] as const) {
    const list = { global, co, official }[field];
    for (const { company, count } of list) {
      const spelling = company.toLowerCase().replace(/\s+/g, " ");
      const row = rows.get(spelling) ?? { name: company, key: companyKey(company), global: null, co: null, official: null };
      if (row[field] !== null) throw new Error("Duplicate snapshot row");
      row[field] = count;
      rows.set(spelling, row);
    }
  }
  return [...rows.values()];
}

function group<T>(rows: T[], key: (row: T) => string) {
  const map = new Map<string, T[]>();
  for (const row of rows) {
    const id = key(row);
    const values = map.get(id) ?? [];
    values.push(row);
    map.set(id, values);
  }
  return map;
}

function countBy<T>(rows: T[], key: (row: T) => string) {
  return Object.fromEntries([...group(rows, key)].map(([k, items]) => [k, items.length]));
}

// Never use database values as report keys. These aggregates can appear in public CI.
const inventoryStates = new Set(["pending", "error", "ambiguous", "blocked", "no_colombia", "agency", "owned", "enabled", "unsupported_ats"]);

function catalogCoverage(catalog: (Portal & { boardIds: number[] | null })[], records: Board[]) {
  const entries = catalog.filter(p => p.mode === "connector").map(p => {
    const ids = p.boardIds ?? [];
    const provider = DIRECT_ATS_TYPES.find(type => type === p.atsType) ?? "other";
    if (!ids.length) return { provider, state: "missing" };
    if (ids.length > 1) return { provider, state: "collision" };
    const b = records[ids[0]];
    if (b.enabled === null) {
      const status = b.inventory && inventoryStates.has(b.inventory) ? b.inventory : "other";
      return { provider, state: "inventory_" + status };
    }
    if (!b.enabled) return { provider, state: "disabled" };
    if (b.projected) return { provider, state: "projected" };
    if (b.live) return { provider, state: "check_projection" };
    if (b.failures) return { provider, state: "check_failures" };
    return { provider, state: b.lastRun ? "no_live" : "not_read" };
  });
  return Object.fromEntries([...group(entries, e => e.provider)].map(([provider, items]) =>
    [provider, countBy(items, e => e.state)]));
}

// Indices reference the report arrays. Never multiply projections by the number of aliases.
export function reconcile(
  candidates: Candidate[],
  portals: Portal[],
  boards: Board[] | null,
  leads: z.infer<typeof leadFile> = [],
  curatedAliases: readonly ResolvedCuratedAliasEntry[] = []
) {
  const leadIndex = group(leads.flatMap((lead, index) => lead.names.map(value => ({ value, index }))),
    item => item.value.toLowerCase());
  const records = boards ?? [];
  const indices = records.map((_, i) => i);
  const byRef = group(indices, i => inventoryKey(records[i].ats, records[i].ref));
  const byOwner = group(indices, i => records[i].employer ?? "");
  const catalog = portals.map(p => {
    const ref = p.atsType && p.atsRef ? inventoryKey(p.atsType, p.atsRef) : null;
    const boardIds = ref && boards ? byRef.get(ref) ?? [] : null;
    return { ...p, boardIds };
  });
  const catalogByBoardKey = group(
    catalog.map((_, i) => i).filter(i => Boolean(catalog[i].atsType && catalog[i].atsRef)),
    i => inventoryKey(catalog[i].atsType!, catalog[i].atsRef!)
  );
  const aliasBoards = curatedAliasBoardMap(curatedAliases);
  const byName = group(catalog.map((_, i) => i), i => companyKey(catalog[i].companyName));
  const spellings = group(candidates, c => c.key);
  const directory = candidates.map(c => {
    const placeholder = isPlaceholderKey(c.key);
    const aliasBoardKey = placeholder ? undefined : aliasBoards.get(c.key);
    const aliasCatalogHints = aliasBoardKey ? (catalogByBoardKey.get(aliasBoardKey) ?? []) : [];
    const nameHints = placeholder ? [] : (byName.get(c.key) ?? []);
    const hints = [...new Set([...aliasCatalogHints, ...nameHints])];
    const leadIds = (leadIndex.get(c.name.toLowerCase()) ?? []).map(item => item.index);
    const owner = c.discovery?.employer;
    const owned = owner ? byOwner.get(owner) ?? [] : [];
    const conflict = owner && hints.some(i => catalog[i].boardIds?.some(j =>
      records[j].employer && records[j].employer !== owner));
    const review = isWeakKey(c.key) || hints.length > 1 || (spellings.get(c.key)?.length ?? 0) > 1 || conflict;
    let state: string;
    if (placeholder) state = "undisclosed";
    else if (conflict) state = "owner_conflict";
    else if (c.official || owned.some(i => records[i].enabled && records[i].projected)) state = "official";
    else if (owned.some(i => records[i].enabled && records[i].live)) state = "check_projection";
    else if (owned.some(i => records[i].enabled && records[i].failures)) state = "check_failures";
    else if (owned.some(i => records[i].enabled)) state = "enabled_no_live";
    else if (owned.length) state = "disabled";
    else if (leadIds.length) state = "review_lead";
    else if (review) state = "review_identity";
    else if (hints.length) state = "review_" + catalog[hints[0]].mode;
    else state = c.discovery?.domain ? "investigate_site" : "investigate_domain";
    return { ...c, state, leadIds, reviewIdentity: Boolean(review), catalogHints: hints, ownedBoards: boards ? owned : null };
  });
  return {
    version: 1,
    summary: {
      directory: directory.length, catalog: catalog.length, boards: boards?.length ?? null,
      states: countBy(directory, r => r.state), modes: countBy(catalog, r => r.mode),
      catalogCoverage: boards ? catalogCoverage(catalog, boards) : null,
      outsideComputrabajo: boards ? directory.filter(r => r.co && !r.discovery?.computrabajo).length : null,
      connectorsWithoutBoardRecord: boards ? catalog.filter(r => r.mode === "connector" && !r.boardIds?.length).length : null
    },
    directory, catalog, boards, leads
  };
}
