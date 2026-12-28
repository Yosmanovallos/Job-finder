import { z } from "zod";
import { COMPANY_LOGO_DOMAINS } from "../../data/company-logo-domains.js";
import { companyKey, isPlaceholderKey } from "./company-key.js";
import {
  mergeCuratedDomainSources,
  verifiedPortalDomains,
  type CuratedDomainRecord,
  type VerifiedPortalWebsiteRow
} from "./employer-identity.js";
import type { DiscoveryCandidate } from "./probe.js";

/**
 * Builds discovery candidates from the directory (docs/adr/0006-direct-employers.md
 * §7.1). Verified corporate domains come from the hand-verified logo map and
 * unambiguous corporate websites in `verified-official-portals-co.json` — no
 * domain is ever guessed here.
 */

export const CURATED_DOMAIN_ORIGIN = "curated_logo_map";

const AgencyFile = z.object({ agencies: z.array(z.string().min(1)) });

export function parseAgencyKeys(json: unknown): Set<string> {
  return new Set(AgencyFile.parse(json).agencies.map(companyKey).filter((key) => key.length > 0));
}

/** company_key -> verified domain, from COMPANY_LOGO_DOMAINS (raw spellings folded to keys). */
export function curatedDomains(map: Record<string, string> = COMPANY_LOGO_DOMAINS): Map<string, string> {
  const domains = new Map<string, string>();
  const conflicting = new Set<string>();
  for (const [name, domain] of Object.entries(map)) {
    const key = companyKey(name);
    const existing = domains.get(key);
    if (existing && existing !== domain) conflicting.add(key);
    domains.set(key, domain.toLowerCase());
  }
  // Two domains for one key: neither is evidence.
  for (const key of conflicting) domains.delete(key);
  return domains;
}

/**
 * Combines `COMPANY_LOGO_DOMAINS` (`curated_logo_map`) with unambiguous own
 * corporate websites from `verified-official-portals-co.json` (`curated_verified_portal`).
 */
export function curatedDomainsWithPortals(
  portals: readonly VerifiedPortalWebsiteRow[],
  agencyKeys: ReadonlySet<string> = new Set(),
  logoMap: Record<string, string> = COMPANY_LOGO_DOMAINS
): Map<string, CuratedDomainRecord> {
  return mergeCuratedDomainSources(curatedDomains(logoMap), verifiedPortalDomains(portals, agencyKeys), CURATED_DOMAIN_ORIGIN);
}

export interface DirectoryEntry {
  companyKey: string;
  companyName: string;
  directoryCount: number;
}

export type CandidateDomainMap = ReadonlyMap<string, string | CuratedDomainRecord>;

/** Directory entries as candidates: placeholders dropped, one per key, agencies flagged, curated domain attached. */
export function toCandidates(
  entries: DirectoryEntry[],
  agencyKeys: Set<string>,
  domains: CandidateDomainMap
): (DiscoveryCandidate & { domainOrigin: string | null })[] {
  const byKey = new Map<string, DirectoryEntry>();
  for (const entry of entries) {
    if (!entry.companyKey || isPlaceholderKey(entry.companyKey)) continue;
    const existing = byKey.get(entry.companyKey);
    if (!existing) byKey.set(entry.companyKey, { ...entry });
    else existing.directoryCount += entry.directoryCount;
  }
  return [...byKey.values()].map((entry) => {
    const match = domains.get(entry.companyKey) ?? null;
    const websiteDomain = typeof match === "string" ? match : (match?.domain ?? null);
    const domainOrigin = typeof match === "string" ? CURATED_DOMAIN_ORIGIN : (match?.origin ?? null);
    return {
      ...entry,
      websiteDomain,
      domainOrigin,
      isAgency: agencyKeys.has(entry.companyKey)
    };
  });
}

const SnapshotFile = z.array(z.object({ company: z.string().min(1), count: z.number().int().nonnegative() }).passthrough());

/** A saved /api/companies/search page set ([{company, count}]) as directory entries — for local runs. */
export function parseDirectorySnapshot(json: unknown): DirectoryEntry[] {
  return SnapshotFile.parse(json).map((row) => ({ companyKey: companyKey(row.company), companyName: row.company.trim(), directoryCount: row.count }));
}
