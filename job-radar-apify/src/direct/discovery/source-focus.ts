import type { SourceCoverageRow } from "../../db/direct-discovery-repository.js";

/**
 * Discovery focus by job board (docs/adr/0006-direct-employers.md §7.1,
 * docs/direct/bolsas-a-empleadores-2026-11.md). The same discovery queue,
 * budgets and rules; only the order changes: companies seen on the chosen
 * boards go first. Nothing here touches those boards' scrapers.
 */

/** Job boards whose company names may steer discovery (the `jobs.source` values). */
export const FOCUS_SOURCES = [
  "Computrabajo", "Indeed", "Glassdoor", "LinkedIn", "Elempleo", "Magneto", "Torre", "Jooble"
] as const;
export type FocusSource = (typeof FOCUS_SOURCES)[number];

/** Named focuses the workflows pass; `browser-boards` are the boards read by browser + proxy. */
export const FOCUS_PRESETS = {
  computrabajo: ["Computrabajo"],
  "browser-boards": ["Indeed", "Glassdoor"],
  "professional-boards": ["LinkedIn", "Torre"],
  "regional-boards": ["Elempleo", "Magneto", "Jooble"]
} as const satisfies Record<string, readonly FocusSource[]>;

export type FocusPresetName = keyof typeof FOCUS_PRESETS;
export type ScheduledFocusSlot = FocusPresetName | "all";

/**
 * Six 8-hour UTC slots (48 h cycle at 3 runs/day): Computrabajo retains two
 * dedicated runs plus the `all` slot so its backlog does not grow, while
 * LinkedIn+Torre, Indeed+Glassdoor and Elempleo+Magneto+Jooble each get
 * dedicated scheduled runs.
 */
export const SCHEDULED_ROTATION_SEQUENCE: readonly ScheduledFocusSlot[] = [
  "computrabajo",
  "professional-boards",
  "browser-boards",
  "computrabajo",
  "regional-boards",
  "all"
];

const ROTATION_WINDOW_MS = 8 * 3_600_000;
export const DEFAULT_TAIL_SHARE = 0.2;
export const DEFAULT_TAIL_MAX_VACANCIES = 4;

/** Deterministic slot for a given timestamp (or instant rollback via `overrideSlot`). */
export function resolveScheduledFocusSlot(
  now: Date = new Date(),
  overrideSlot?: string | null
): ScheduledFocusSlot {
  const trimmed = (overrideSlot ?? "").trim();
  if (trimmed && trimmed !== "rotate") {
    if (trimmed === "all") return "all";
    if (Object.hasOwn(FOCUS_PRESETS, trimmed)) return trimmed as FocusPresetName;
    throw new Error(`preset de foco desconocido: ${trimmed}`);
  }
  const bucket = Math.floor(Math.max(0, now.getTime()) / ROTATION_WINDOW_MS);
  return SCHEDULED_ROTATION_SEQUENCE[bucket % SCHEDULED_ROTATION_SEQUENCE.length];
}

/** Resolves a named preset or `"all"` to its `FocusSource[]` (null = all boards). */
export function sourcesForFocusSlot(slot: ScheduledFocusSlot): FocusSource[] | null {
  if (slot === "all") return null;
  return [...FOCUS_PRESETS[slot]];
}

/** "Indeed,Glassdoor" -> validated, de-duplicated list; unknown names throw. */
export function parseFocusSources(raw: string): FocusSource[] {
  const picked = [...new Set(raw.split(",").map((value) => value.trim()).filter(Boolean))];
  if (picked.length === 0) throw new Error("--focus-sources vacío");
  const unknown = picked.filter((value) => !(FOCUS_SOURCES as readonly string[]).includes(value));
  if (unknown.length) throw new Error(`fuente de foco desconocida: ${unknown.join(", ")} (válidas: ${FOCUS_SOURCES.join(", ")})`);
  return picked as FocusSource[];
}

export interface FocusArgsOptions {
  now?: Date;
  scheduleOverride?: string | null;
}

/**
 * Focus from the command line: `--focus-computrabajo` (kept),
 * `--focus-sources A,B`, or `--focus-preset <preset|all|rotate>`, mutually
 * exclusive, and never with a candidates file (the focus needs the live
 * census). Null means "all job boards".
 */
export function focusFromArgs(argv: string[], options: FocusArgsOptions = {}): FocusSource[] | null {
  const legacy = argv.includes("--focus-computrabajo");
  const sourcesIndex = argv.indexOf("--focus-sources");
  const presetIndex = argv.indexOf("--focus-preset");
  const explicitSources = sourcesIndex >= 0;
  const explicitPreset = presetIndex >= 0;
  const activeFlags = Number(legacy) + Number(explicitSources) + Number(explicitPreset);
  if (activeFlags > 1) {
    throw new Error("--focus-computrabajo, --focus-sources y --focus-preset son excluyentes");
  }
  if (activeFlags === 0) return null;
  if (argv.includes("--candidates-file")) {
    throw new Error("el foco por bolsa requiere el directorio vivo, no --candidates-file");
  }
  if (legacy) return [...FOCUS_PRESETS.computrabajo];
  if (explicitSources) {
    const raw = argv[sourcesIndex + 1];
    if (!raw || raw.startsWith("--")) throw new Error("--focus-sources requiere una lista, p. ej. Indeed,Glassdoor");
    return parseFocusSources(raw);
  }
  const presetRaw = argv[presetIndex + 1];
  if (!presetRaw || presetRaw.startsWith("--")) {
    throw new Error("--focus-preset requiere un nombre (computrabajo, browser-boards, professional-boards, regional-boards, all o rotate)");
  }
  if (presetRaw === "rotate") {
    const slot = resolveScheduledFocusSlot(options.now ?? new Date(), options.scheduleOverride);
    return sourcesForFocusSlot(slot);
  }
  if (presetRaw === "all") return null;
  if (Object.hasOwn(FOCUS_PRESETS, presetRaw)) {
    return [...FOCUS_PRESETS[presetRaw as FocusPresetName]];
  }
  throw new Error(`preset de foco desconocido: ${presetRaw}`);
}

/**
 * Reserves a bounded share of the run's queue for small / long-tail companies
 * (`directoryCount <= tailMaxVacancies`, such as international employers with
 * 1–4 specialized postings) and interleaves head and tail items so an early
 * deadline still probes both segments without exceeding `limit`.
 */
export function allocateDiscoveryQueue<T extends { companyKey: string; directoryCount: number }>(
  orderedCandidates: readonly T[],
  limit: number,
  tailShare = DEFAULT_TAIL_SHARE,
  tailMaxVacancies = DEFAULT_TAIL_MAX_VACANCIES
): T[] {
  const cap = Math.max(0, Math.floor(limit));
  if (cap === 0 || orderedCandidates.length === 0) return [];
  const clampedShare = Number.isFinite(tailShare) ? Math.min(Math.max(tailShare, 0), 0.5) : DEFAULT_TAIL_SHARE;
  if (clampedShare === 0 || orderedCandidates.length <= cap) {
    return orderedCandidates.slice(0, cap);
  }

  const headPool: T[] = [];
  const tailPool: T[] = [];
  for (const item of orderedCandidates) {
    if (item.directoryCount <= tailMaxVacancies) tailPool.push(item);
    else headPool.push(item);
  }
  if (headPool.length === 0 || tailPool.length === 0) {
    return orderedCandidates.slice(0, cap);
  }

  const desiredTail = Math.min(tailPool.length, Math.max(1, Math.round(cap * clampedShare)));
  const desiredHead = Math.min(headPool.length, cap - desiredTail);
  const pickedHead = headPool.slice(0, desiredHead);
  const pickedTail = tailPool.slice(0, Math.min(tailPool.length, cap - pickedHead.length));
  if (pickedHead.length < cap - pickedTail.length) {
    pickedHead.push(...headPool.slice(pickedHead.length, cap - pickedTail.length));
  }

  // Interleave proportionally so early deadline cutoffs preserve the mix.
  const result: T[] = [];
  const headPerTail = Math.max(1, Math.floor(pickedHead.length / Math.max(1, pickedTail.length)));
  let hi = 0;
  let ti = 0;
  while (result.length < cap && (hi < pickedHead.length || ti < pickedTail.length)) {
    for (let step = 0; step < headPerTail && hi < pickedHead.length && result.length < cap; step++) {
      result.push(pickedHead[hi++]);
    }
    if (ti < pickedTail.length && result.length < cap) {
      result.push(pickedTail[ti++]);
    }
  }
  return result;
}

export interface SourceCensus {
  sources: string[];
  /** Distinct companies (company_key) per country slice. */
  companies: { CO: number; VE: number; none: number };
  /** Colombia slice from here on: the only one discovery can verify (§7.1/§13). */
  vacancies: number;
  agencies: number;
  withBoard: number;
  withLiveOfficialJobs: number;
  /** Not an agency and no enabled board: what discovery is for. */
  targets: number;
  /** Target companies (no agency, no enabled board) also seen on Computrabajo: already in the scheduled focus. */
  alsoOnComputrabajo: number;
  /** Target companies by discovery decision ("sin_fila" = not yet synced). */
  byDecision: Record<string, number>;
  /** Open decision whose retry time came: what a focused run would probe now. */
  dueNow: number;
  /** Open decision still in backoff. */
  inBackoff: number;
  /** Due now and not on Computrabajo: what this focus adds over today's schedule. */
  newDueNotOnComputrabajo: number;
}

const OPEN_DECISIONS = new Set(["pending", "not_found", "unsupported_ats", "magneto"]);

/**
 * Would the discovery queue pick this company now? Open decision (or no row
 * yet: the next sync adds it as `pending`) and retry time reached. A focused
 * dry-run uses it so it probes what an execute run would, never a company in
 * backoff or with a sticky decision.
 */
export function isDueInQueue(row: Pick<SourceCoverageRow, "decision" | "probeDue">): boolean {
  return (row.decision === null || OPEN_DECISIONS.has(row.decision)) && row.probeDue !== false;
}

export function summarizeSourceCensus(input: {
  sources: string[];
  co: SourceCoverageRow[];
  veCompanies: number;
  noCountryCompanies: number;
  agencies: ReadonlySet<string>;
  computrabajoKeys: ReadonlySet<string>;
}): SourceCensus {
  const targets = input.co.filter((row) => !input.agencies.has(row.companyKey) && row.enabledBoards === 0);
  const byDecision: Record<string, number> = {};
  for (const row of targets) {
    const key = row.decision ?? "sin_fila";
    byDecision[key] = (byDecision[key] ?? 0) + 1;
  }
  const open = targets.filter((row) => row.decision === null || OPEN_DECISIONS.has(row.decision));
  const due = open.filter(isDueInQueue);
  return {
    sources: input.sources,
    companies: { CO: input.co.length, VE: input.veCompanies, none: input.noCountryCompanies },
    vacancies: input.co.reduce((total, row) => total + row.directoryCount, 0),
    agencies: input.co.filter((row) => input.agencies.has(row.companyKey)).length,
    withBoard: input.co.filter((row) => row.enabledBoards > 0).length,
    withLiveOfficialJobs: input.co.filter((row) => row.liveOfficialJobs > 0).length,
    targets: targets.length,
    alsoOnComputrabajo: targets.filter((row) => input.computrabajoKeys.has(row.companyKey)).length,
    byDecision,
    dueNow: due.length,
    inBackoff: open.length - due.length,
    newDueNotOnComputrabajo: due.filter((row) => !input.computrabajoKeys.has(row.companyKey)).length
  };
}
