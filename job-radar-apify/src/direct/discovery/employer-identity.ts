import { z } from "zod";
import { DIRECT_ATS_TYPES, type DirectAtsType } from "../types.js";
import { companyKey, isPlaceholderKey, isWeakKey } from "./company-key.js";
import { canonicalStoredRef, inventoryKey } from "./inventory.js";
import { registrableDomain } from "./site-probe.js";

export const CURATED_PORTAL_DOMAIN_ORIGIN = "curated_verified_portal";

/**
 * Shared third-party platforms (ATS hosts, job boards, social profiles and
 * website builders) must never be treated as an employer's own corporate
 * domain during site probing.
 */
export const SHARED_NON_CORPORATE_DOMAINS = new Set([
  "adp.com",
  "airavirtual.com",
  "applicantpro.com",
  "applytojob.com",
  "ashbyhq.com",
  "avature.net",
  "bamboohr.com",
  "blogspot.com",
  "brassring.com",
  "breezy.hr",
  "buk.cl",
  "buk.co",
  "buk.mx",
  "buk.pe",
  "comeet.co",
  "comeet.com",
  "computrabajo.com",
  "computrabajo.com.co",
  "csod.com",
  "dayforcehcm.com",
  "dejobs.org",
  "dover.com",
  "eightfold.ai",
  "elempleo.com",
  "evaluar.com",
  "facebook.com",
  "factorialhr.com",
  "freshteam.com",
  "gem.com",
  "genomawork.com",
  "github.io",
  "glassdoor.com",
  "google.com",
  "greenhouse.io",
  "gupy.io",
  "hirehive.com",
  "hiringroom.com",
  "icims.com",
  "idtalento.com",
  "indeed.com",
  "instagram.com",
  "isolvedhire.com",
  "jazzhr.com",
  "jobscore.com",
  "jobvite.com",
  "join.com",
  "jooble.org",
  "lever.co",
  "linkedin.com",
  "linktr.ee",
  "magneto365.com",
  "magnetojobs.com",
  "manatal.com",
  "myworkdayjobs.com",
  "myworkdaysite.com",
  "notion.site",
  "oraclecloud.com",
  "paylocity.com",
  "personio.com",
  "personio.de",
  "phenompeople.com",
  "pinpointhq.com",
  "recruitee.com",
  "rippling.com",
  "smartrecruiters.com",
  "successfactors.com",
  "successfactors.eu",
  "taleo.net",
  "teamtailor.com",
  "torre.ai",
  "trakstar.com",
  "ukg.net",
  "ultipro.com",
  "webflow.io",
  "wixsite.com",
  "workable.com",
  "workday.com",
  "wordpress.com",
  "x.com",
  "youtube.com",
  "zohorecruit.com"
]);

const IPV4_RE = /^\d{1,3}(?:\.\d{1,3}){3}$/;
const HOSTNAME_RE = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/;
const RESERVED_TLD_RE = /\.(?:local|localhost|internal|invalid|test|example)$/i;

export interface VerifiedPortalWebsiteRow {
  companyName: string;
  website?: string | null;
}

export interface CuratedDomainRecord {
  domain: string;
  origin: string;
}

/**
 * Extracts a safe, own corporate registrable domain from a verified website URL,
 * or null if missing, malformed, IP/private, or hosted on a shared platform.
 */
export function extractVerifiedCorporateDomain(
  websiteUrl: string | null | undefined,
  ownerKey?: string
): string | null {
  if (!websiteUrl || typeof websiteUrl !== "string") return null;
  let parsed: URL;
  try {
    parsed = new URL(websiteUrl.trim());
  } catch {
    return null;
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return null;
  const host = parsed.hostname.toLowerCase().replace(/\.$/, "");
  if (!host || host === "localhost" || IPV4_RE.test(host) || host.includes(":") || RESERVED_TLD_RE.test(host)) {
    return null;
  }
  if (!HOSTNAME_RE.test(host)) return null;
  const domain = registrableDomain(host);
  if (!domain || !domain.includes(".")) return null;
  if (SHARED_NON_CORPORATE_DOMAINS.has(domain)) {
    if (domain === "google.com" && ownerKey === "google") return domain;
    if (domain === "workday.com" && ownerKey === "workday") return domain;
    return null;
  }
  return domain;
}

/**
 * Candidate keys derived from a verified catalog name: the full companyKey and,
 * when the catalog carries a parenthetic qualifier ("Nubank (Ashby)",
 * "Sempertex (Barranquilla)"), the clean prefix before the parenthesis if strong.
 */
export function verifiedCatalogNameKeys(companyName: string): string[] {
  const keys = new Set<string>();
  const primary = companyKey(companyName);
  if (primary && !isPlaceholderKey(primary) && !isWeakKey(primary)) {
    keys.add(primary);
  }
  const parenIndex = companyName.indexOf("(");
  if (parenIndex > 0) {
    const prefixKey = companyKey(companyName.slice(0, parenIndex));
    if (prefixKey && !isPlaceholderKey(prefixKey) && !isWeakKey(prefixKey)) {
      keys.add(prefixKey);
    }
  }
  return [...keys];
}

/**
 * Builds an unambiguous `company_key -> registrableDomain` map from verified
 * corporate portals. Any key that resolves to two distinct domains, or belongs
 * to a staffing agency, is excluded rather than guessed (AGENTS.md rule 5).
 */
export function verifiedPortalDomains(
  portals: readonly VerifiedPortalWebsiteRow[],
  agencyKeys: ReadonlySet<string> = new Set()
): Map<string, string> {
  const domains = new Map<string, string>();
  const collisions = new Set<string>();
  for (const row of portals) {
    const candidateKeys = verifiedCatalogNameKeys(row.companyName).filter((key) => !agencyKeys.has(key));
    if (candidateKeys.length === 0) continue;
    const domain = extractVerifiedCorporateDomain(row.website, candidateKeys[0]);
    if (!domain) continue;
    for (const key of candidateKeys) {
      const existing = domains.get(key);
      if (existing && existing !== domain) {
        collisions.add(key);
      } else {
        domains.set(key, domain);
      }
    }
  }
  for (const key of collisions) {
    domains.delete(key);
  }
  return domains;
}

/**
 * Merges hand-verified logo domains (`curated_logo_map`) with unambiguous
 * verified portal domains (`curated_verified_portal`). Existing logo-map keys
 * always win so prior behavior never shifts; portal domains fill missing keys.
 */
export function mergeCuratedDomainSources(
  logoDomains: ReadonlyMap<string, string>,
  portalDomains: ReadonlyMap<string, string>,
  logoOrigin = "curated_logo_map",
  portalOrigin = CURATED_PORTAL_DOMAIN_ORIGIN
): Map<string, CuratedDomainRecord> {
  const merged = new Map<string, CuratedDomainRecord>();
  for (const [key, domain] of logoDomains) {
    merged.set(key, { domain, origin: logoOrigin });
  }
  for (const [key, domain] of portalDomains) {
    if (!merged.has(key)) {
      merged.set(key, { domain, origin: portalOrigin });
    }
  }
  return merged;
}

const CuratedAliasEntrySchema = z
  .object({
    atsType: z.enum(DIRECT_ATS_TYPES),
    atsRef: z.string().trim().min(1).max(200),
    aliases: z.array(z.string().trim().min(1).max(200)).min(1).max(40)
  })
  .strict();

export const CuratedAliasesFileSchema = z
  .object({
    employers: z.array(CuratedAliasEntrySchema).min(1).max(2_000)
  })
  .strict();

export interface ResolvedCuratedAliasEntry {
  atsType: DirectAtsType;
  atsRef: string;
  boardKey: string;
  keys: { alias: string; key: string }[];
}

/**
 * Validates `data/curated-employer-aliases.json`: enforces canonical ATS refs,
 * rejects placeholder/agency alias keys, and guarantees no `company_key` is
 * claimed by two distinct ATS boards.
 */
export function parseCuratedEmployerAliases(
  raw: unknown,
  agencyKeys: ReadonlySet<string> = new Set()
): ResolvedCuratedAliasEntry[] {
  const parsed = CuratedAliasesFileSchema.parse(raw);
  const keyOwner = new Map<string, string>();
  const seenBoards = new Set<string>();
  return parsed.employers.map((entry) => {
    const canonical = canonicalStoredRef(entry.atsType, entry.atsRef);
    const atsRef = canonical ? canonical.atsRef : entry.atsRef;
    const boardKey = inventoryKey(entry.atsType, atsRef);
    if (seenBoards.has(boardKey)) {
      throw new Error(`Tablero duplicado en JSON curado de alias: ${boardKey}`);
    }
    seenBoards.add(boardKey);

    const keys: { alias: string; key: string }[] = [];
    const seenLocal = new Set<string>();
    for (const alias of entry.aliases) {
      const key = companyKey(alias);
      if (!key || key.length < 3 || isPlaceholderKey(key)) {
        throw new Error(`Alias vacío, menor de 3 caracteres o placeholder en ${boardKey}: "${alias}"`);
      }
      if (agencyKeys.has(key)) {
        throw new Error(`Alias de agencia excluida en ${boardKey}: "${alias}" (${key})`);
      }
      if (seenLocal.has(key)) continue;
      seenLocal.add(key);
      const prevOwner = keyOwner.get(key);
      if (prevOwner && prevOwner !== boardKey) {
        throw new Error(`Clave duplicada en JSON curado (${key}): ${prevOwner} vs ${boardKey}`);
      }
      keyOwner.set(key, boardKey);
      keys.push({ alias, key });
    }
    if (keys.length === 0) {
      throw new Error(`Tablero sin claves válidas en JSON curado: ${boardKey}`);
    }
    return { atsType: entry.atsType, atsRef, boardKey, keys };
  });
}

/** Lookup `company_key -> inventoryKey(atsType, atsRef)` from validated curated aliases. */
export function curatedAliasBoardMap(entries: readonly ResolvedCuratedAliasEntry[]): Map<string, string> {
  const map = new Map<string, string>();
  for (const entry of entries) {
    for (const item of entry.keys) {
      map.set(item.key, entry.boardKey);
    }
  }
  return map;
}
