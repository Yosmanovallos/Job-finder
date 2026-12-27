/**
 * Deterministically generates browser- and SSR-safe official portal modules:
 * 1. `src/data/verified-official-careers-links.ts` (fallback official links for
 *    non-connector `link_only` and `unsupported` employers; excludes `connector`
 *    employers so `getOfficialCareersUrl(["Bancolombia"]) === null` holds).
 * 2. `src/data/verified-official-directory.ts` (permanent verified corporate
 *    portals catalog for `/empresas-oficiales` `includeVerifiedCatalog=true`,
 *    with zero `node:*` or `src/direct/*` imports).
 */
import { readFileSync, writeFileSync } from "node:fs";
import { parseAgencyKeys } from "../src/direct/discovery/candidates.js";
import { looksLikeAgency } from "../src/direct/discovery/probe.js";
import { companyKey, isPlaceholderKey } from "../src/lib/company-key.js";

interface CatalogPortal {
  companyName: string;
  atsTechnology: string;
  atsType: string | null;
  atsRef: string | null;
  mode: "connector" | "link_only" | "unsupported";
  careerPortalUrl: string;
  colombiaJobsUrl?: string | null;
}

interface SeedEmployer {
  displayName: string;
  aliases: string[];
  sources: Array<{ enabled: boolean }>;
}

interface IndependentSeed {
  companyName: string;
  careerPortalUrl: string | null;
  knownBoard: { atsType: string; atsRef: string } | null;
}

const catalog = JSON.parse(
  readFileSync(new URL("../data/verified-official-portals-co.json", import.meta.url), "utf8")
) as { portals: CatalogPortal[] };

const directSeed = JSON.parse(
  readFileSync(new URL("../data/direct-employers.seed.json", import.meta.url), "utf8")
) as { employers: SeedEmployer[] };

const independentFile = JSON.parse(
  readFileSync(new URL("../data/independent-multinational-seeds.json", import.meta.url), "utf8")
) as { seeds: IndependentSeed[] };

const agencyKeys = parseAgencyKeys(
  JSON.parse(readFileSync(new URL("../data/direct-discovery-agencies.json", import.meta.url), "utf8"))
);

function cleanHttpsUrl(raw: string | null | undefined): string | null {
  if (!raw) return null;
  try {
    const u = new URL(raw.trim());
    if (u.protocol !== "https:") return null;
    u.hash = "";
    return u.toString();
  } catch {
    return null;
  }
}

// Keys of employers already read directly from an ATS connector (either in
// direct-employers.seed.json with enabled=true, or mode="connector" in catalog).
const connectorKeys = new Set<string>();
for (const emp of directSeed.employers) {
  if (!emp.sources.some((s) => s.enabled)) continue;
  for (const name of [emp.displayName, ...emp.aliases]) {
    const k = companyKey(name);
    if (k) connectorKeys.add(k);
  }
}
for (const p of catalog.portals) {
  if (p.mode === "connector") {
    const k = companyKey(p.companyName);
    if (k) connectorKeys.add(k);
  }
}

// 1. Build VERIFIED_LINK_ONLY_CAREERS_URLS (link_only + unsupported non-agency portals)
const fallbackLinks = new Map<string, string>();
for (const p of catalog.portals) {
  if (p.mode === "connector") continue;
  const name = p.companyName.trim();
  const key = companyKey(name);
  if (!key || isPlaceholderKey(key) || agencyKeys.has(key) || looksLikeAgency(name)) continue;
  if (connectorKeys.has(key)) continue;
  const url = cleanHttpsUrl(p.colombiaJobsUrl) ?? cleanHttpsUrl(p.careerPortalUrl);
  if (url && !fallbackLinks.has(key)) fallbackLinks.set(key, url);
}
for (const s of independentFile.seeds) {
  const name = s.companyName.trim();
  const key = companyKey(name);
  if (!key || isPlaceholderKey(key) || agencyKeys.has(key) || looksLikeAgency(name)) continue;
  if (connectorKeys.has(key)) continue;
  const url = cleanHttpsUrl(s.careerPortalUrl);
  if (url && !fallbackLinks.has(key)) fallbackLinks.set(key, url);
}

const sortedFallbackEntries = [...fallbackLinks.entries()].sort((a, b) => a[0].localeCompare(b[0]));
const linksTs =
  `// Generated from data/verified-official-portals-co.json and data/independent-multinational-seeds.json\n` +
  `// (non-connector link_only and unsupported verified portals). Browser-safe, no node:* imports.\n` +
  `export const VERIFIED_LINK_ONLY_CAREERS_URLS: Record<string, string> = {\n` +
  sortedFallbackEntries.map(([k, u]) => `  ${JSON.stringify(k)}: ${JSON.stringify(u)}`).join(",\n") +
  `\n};\n`;

writeFileSync(new URL("../src/data/verified-official-careers-links.ts", import.meta.url), linksTs, "utf8");

// 2. Build VERIFIED_OFFICIAL_PORTALS_CO (all verified non-agency portals, deduplicated by companyKey)
interface DirectoryCatalogRow {
  key: string;
  company: string;
  portalUrl: string;
  portalMode: "connector" | "link_only" | "unsupported";
}

const modeRank: Record<DirectoryCatalogRow["portalMode"], number> = {
  connector: 3,
  link_only: 2,
  unsupported: 1
};

const directoryByKey = new Map<string, DirectoryCatalogRow>();
for (const p of catalog.portals) {
  const company = p.companyName.trim();
  const key = companyKey(company);
  if (!key || isPlaceholderKey(key) || agencyKeys.has(key) || looksLikeAgency(company)) continue;
  const portalUrl = cleanHttpsUrl(p.colombiaJobsUrl) ?? cleanHttpsUrl(p.careerPortalUrl);
  if (!portalUrl) continue;
  const existing = directoryByKey.get(key);
  if (!existing || modeRank[p.mode] > modeRank[existing.portalMode]) {
    directoryByKey.set(key, {
      key,
      company,
      portalUrl,
      portalMode: p.mode
    });
  }
}

for (const s of independentFile.seeds) {
  const company = s.companyName.trim();
  const key = companyKey(company);
  if (!key || isPlaceholderKey(key) || agencyKeys.has(key) || looksLikeAgency(company)) continue;
  if (directoryByKey.has(key)) continue;
  const portalUrl = cleanHttpsUrl(s.careerPortalUrl);
  if (!portalUrl) continue;
  directoryByKey.set(key, {
    key,
    company,
    portalUrl,
    portalMode: connectorKeys.has(key) ? "connector" : "unsupported"
  });
}

const sortedDirectory = [...directoryByKey.values()].sort((a, b) => a.company.localeCompare(b.company, "es"));

const directoryTs = `// Generated from data/verified-official-portals-co.json and data/independent-multinational-seeds.json.
// Browser- and SSR-safe: zero node:* or src/direct/* imports.
import { companyKey, foldName, isPlaceholderKey } from "../lib/company-key.js";

export type VerifiedPortalMode = "connector" | "link_only" | "unsupported";

export interface VerifiedOfficialPortalEntry {
  key: string;
  company: string;
  portalUrl: string;
  portalMode: VerifiedPortalMode;
}

export interface MergedOfficialCompanyItem {
  company: string;
  count: number;
  portalUrl: string | null;
  portalMode: "active" | VerifiedPortalMode;
}

export const VERIFIED_OFFICIAL_PORTALS_CO: readonly VerifiedOfficialPortalEntry[] = ${JSON.stringify(
  sortedDirectory,
  null,
  2
)};

const CATALOG_BY_KEY: ReadonlyMap<string, VerifiedOfficialPortalEntry> = new Map(
  VERIFIED_OFFICIAL_PORTALS_CO.map((entry) => [entry.key, entry])
);

export async function collectAllOfficialCompanyPages(
  fetchPage: (limit: number, offset: number) => Promise<{ companies: { company: string; count: number }[]; total: number }>,
  pageSize = 100,
  maxPages = 25
): Promise<{ company: string; count: number }[]> {
  const first = await fetchPage(pageSize, 0);
  const all = [...first.companies];
  if (first.total <= all.length || first.companies.length === 0) return all;
  const totalPages = Math.min(maxPages, Math.ceil(first.total / pageSize));
  const rest = await Promise.all(
    Array.from({ length: totalPages - 1 }, (_, idx) => fetchPage(pageSize, (idx + 1) * pageSize))
  );
  for (const page of rest) all.push(...page.companies);
  return all;
}

export function mergeOfficialCompaniesWithVerifiedCatalog(
  liveOfficialCompanies: readonly { company: string; count: number }[],
  rawQuery: string,
  limit: number,
  offset: number
): {
  companies: MergedOfficialCompanyItem[];
  total: number;
  activeOfficialTotal: number;
  verifiedCatalogTotal: number;
  hasMore: boolean;
} {
  const foldedQuery = foldName(rawQuery.trim());
  const matchesQuery = (name: string): boolean =>
    foldedQuery.length === 0 || foldName(name).includes(foldedQuery);

  const seenKeys = new Set<string>();
  const activeItems: MergedOfficialCompanyItem[] = [];

  for (const live of liveOfficialCompanies) {
    if (live.count <= 0) continue;
    const key = companyKey(live.company);
    if (!key || isPlaceholderKey(key) || seenKeys.has(key)) continue;
    seenKeys.add(key);
    if (!matchesQuery(live.company)) continue;
    const catalogMatch = CATALOG_BY_KEY.get(key);
    activeItems.push({
      company: live.company,
      count: live.count,
      portalUrl: catalogMatch?.portalUrl ?? null,
      portalMode: "active"
    });
  }

  const inactiveItems: MergedOfficialCompanyItem[] = [];
  for (const entry of VERIFIED_OFFICIAL_PORTALS_CO) {
    if (seenKeys.has(entry.key)) continue;
    if (!matchesQuery(entry.company)) continue;
    inactiveItems.push({
      company: entry.company,
      count: 0,
      portalUrl: entry.portalUrl,
      portalMode: entry.portalMode
    });
  }

  const combined = [...activeItems, ...inactiveItems];
  const safeOffset = Math.max(0, Math.floor(offset));
  const safeLimit = Math.max(1, Math.min(100, Math.floor(limit)));
  const page = combined.slice(safeOffset, safeOffset + safeLimit);

  return {
    companies: page,
    total: combined.length,
    activeOfficialTotal: activeItems.length,
    verifiedCatalogTotal: VERIFIED_OFFICIAL_PORTALS_CO.length,
    hasMore: safeOffset + safeLimit < combined.length
  };
}
`;

writeFileSync(new URL("../src/data/verified-official-directory.ts", import.meta.url), directoryTs, "utf8");
console.log(
  `[generate-verified-official-directory] Wrote ${sortedFallbackEntries.length} fallback links and ${sortedDirectory.length} verified official directory portals.`
);
