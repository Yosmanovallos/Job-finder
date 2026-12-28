import { z } from "zod";
import { DETECTABLE_ATS_TYPES, type DetectableAtsType } from "./ats-links.js";
import { companyKey, isPlaceholderKey, isWeakKey } from "./company-key.js";
import type { CandidateDomainMap } from "./candidates.js";
import { extractVerifiedCorporateDomain, type CuratedDomainRecord } from "./employer-identity.js";
import { canonicalBoardRef, canonicalStoredRef, initialStatus, inventoryKey, type CanonicalRef } from "./inventory.js";
import { looksLikeAgency, type DiscoveryCandidate } from "./probe.js";

/**
 * Phase F6 — Independent discovery of multinational and Colombian corporate
 * employers outside third-party job boards.
 *
 * Ensures BuscoTrabajo maintains a permanent seed of verified corporate
 * domains and known ATS boards even for employers that currently have zero
 * postings on LinkedIn, Computrabajo, Indeed, or Glassdoor.
 */

export const INDEPENDENT_SEED_PROVENANCE = "independent_seed";
export const CURATED_INDEPENDENT_SEED_ORIGIN = "curated_independent_seed";

export const INDEPENDENT_SECTORS = [
  "tech_gaming",
  "consulting_services",
  "banking_fintech",
  "pharma_healthcare",
  "consumer_industrial",
  "colombia_enterprises"
] as const;
export type IndependentSector = (typeof INDEPENDENT_SECTORS)[number];

const RawSeedSchema = z
  .object({
    companyName: z.string().min(2).max(160),
    sector: z.enum(INDEPENDENT_SECTORS),
    websiteDomain: z.string().min(4).max(200),
    careerPortalUrl: z.string().url().max(500).nullable(),
    knownBoard: z
      .object({
        atsType: z.enum(DETECTABLE_ATS_TYPES),
        atsRef: z.string().min(1).max(200)
      })
      .strict()
      .nullable()
  })
  .strict();

const SeedsFileSchema = z
  .object({
    version: z.string().min(4).max(40),
    description: z.string().min(1).max(500).optional(),
    seeds: z.array(RawSeedSchema).min(1)
  })
  .strict();

export interface IndependentEmployerSeed {
  companyKey: string;
  companyName: string;
  sector: IndependentSector;
  websiteDomain: string;
  careerPortalUrl: string | null;
  resolvedBoard: CanonicalRef | null;
}

export function parseIndependentSeeds(
  raw: unknown,
  agencyKeys: ReadonlySet<string> = new Set()
): IndependentEmployerSeed[] {
  const parsed = SeedsFileSchema.parse(raw);
  const seenKeys = new Set<string>();
  const out: IndependentEmployerSeed[] = [];

  for (const item of parsed.seeds) {
    const name = item.companyName.trim().replace(/\s+/g, " ");
    const key = companyKey(name);
    if (!key || key.length < 2 || isPlaceholderKey(key) || (key.length >= 4 && isWeakKey(key))) {
      throw new Error(`independent seed con company_key débil o inválido: ${name} (${key})`);
    }
    if (agencyKeys.has(key) || looksLikeAgency(name)) {
      throw new Error(`independent seed contiene agencia de empleo: ${name}`);
    }
    if (seenKeys.has(key)) {
      throw new Error(`independent seed duplicado para company_key "${key}" (${name})`);
    }
    seenKeys.add(key);

    const domain = extractVerifiedCorporateDomain(`https://${item.websiteDomain.trim()}`, key);
    if (!domain) {
      throw new Error(`independent seed con websiteDomain inválido o no corporativo: ${item.websiteDomain}`);
    }

    let resolvedBoard: CanonicalRef | null = null;
    if (item.knownBoard) {
      resolvedBoard = canonicalStoredRef(item.knownBoard.atsType, item.knownBoard.atsRef);
      if (!resolvedBoard) {
        throw new Error(
          `independent seed "${name}" tiene knownBoard inválido: ${item.knownBoard.atsType}:${item.knownBoard.atsRef}`
        );
      }
    } else if (item.careerPortalUrl) {
      resolvedBoard = canonicalBoardRef(item.careerPortalUrl);
    }

    out.push({
      companyKey: key,
      companyName: name,
      sector: item.sector,
      websiteDomain: domain,
      careerPortalUrl: item.careerPortalUrl,
      resolvedBoard
    });
  }

  return out;
}

/**
 * Augments a curated `companyKey -> domain` map with verified corporate domains
 * from `independent-multinational-seeds.json` without overriding existing
 * curated domains.
 */
export function augmentCuratedDomainsWithSeeds(
  baseDomains: CandidateDomainMap,
  seeds: readonly IndependentEmployerSeed[]
): Map<string, CuratedDomainRecord> {
  const merged = new Map<string, CuratedDomainRecord>();
  for (const [key, entry] of baseDomains) {
    merged.set(
      key,
      typeof entry === "string" ? { domain: entry, origin: "curated_logo_map" } : entry
    );
  }
  for (const seed of seeds) {
    if (!merged.has(seed.companyKey)) {
      merged.set(seed.companyKey, {
        domain: seed.websiteDomain,
        origin: CURATED_INDEPENDENT_SEED_ORIGIN
      });
    }
  }
  return merged;
}

/**
 * Appends off-board independent seed employers (those with 0 rows in the
 * current job-board directory snapshot) so domain/ATS discovery probes them
 * even when third-party job boards have zero postings for them.
 */
export function mergeOffBoardDiscoveryCandidates(
  inBoardCandidates: readonly (DiscoveryCandidate & { domainOrigin?: string | null })[],
  seeds: readonly IndependentEmployerSeed[],
  domains?: CandidateDomainMap
): (DiscoveryCandidate & { domainOrigin: string | null })[] {
  const presentKeys = new Set(inBoardCandidates.map((c) => c.companyKey));
  const resolveDomain = (key: string, fallbackDomain?: string) => {
    const match = domains?.get(key);
    if (typeof match === "string") return { websiteDomain: match, domainOrigin: "curated_logo_map" };
    if (match) return { websiteDomain: match.domain, domainOrigin: match.origin };
    if (fallbackDomain) return { websiteDomain: fallbackDomain, domainOrigin: CURATED_INDEPENDENT_SEED_ORIGIN };
    return { websiteDomain: null, domainOrigin: null };
  };

  const merged: (DiscoveryCandidate & { domainOrigin: string | null })[] = inBoardCandidates.map((candidate) => {
    if (candidate.websiteDomain) {
      return { ...candidate, domainOrigin: candidate.domainOrigin ?? "curated_logo_map" };
    }
    const resolved = resolveDomain(candidate.companyKey);
    return {
      ...candidate,
      websiteDomain: resolved.websiteDomain,
      domainOrigin: candidate.domainOrigin ?? resolved.domainOrigin
    };
  });

  for (const seed of seeds) {
    if (presentKeys.has(seed.companyKey)) continue;
    presentKeys.add(seed.companyKey);
    const resolved = resolveDomain(seed.companyKey, seed.websiteDomain);
    merged.push({
      companyKey: seed.companyKey,
      companyName: seed.companyName,
      directoryCount: 0,
      websiteDomain: resolved.websiteDomain,
      domainOrigin: resolved.domainOrigin,
      isAgency: false
    });
  }

  return merged;
}

export interface PlannedInventoryBoard {
  companyKey: string;
  companyName: string;
  sector: IndependentSector;
  atsType: DetectableAtsType;
  atsRef: string;
  refKey: string;
  supported: boolean;
  status: "pending" | "owned" | "unsupported_ats";
  alreadyInventoried: boolean;
}

export interface IndependentDiscoveryPlan {
  totalSeeds: number;
  bySector: Record<IndependentSector, number>;
  withKnownOrDetectedBoard: number;
  domainOnlySeeds: number;
  boards: {
    alreadyOwned: PlannedInventoryBoard[];
    alreadyInventoried: PlannedInventoryBoard[];
    newSupportedPending: PlannedInventoryBoard[];
    newUnsupportedTracked: PlannedInventoryBoard[];
  };
  offBoardDiscoveryCandidates: DiscoveryCandidate[];
}

export function planIndependentDiscovery(
  seeds: readonly IndependentEmployerSeed[],
  state: {
    ownedBoardKeys?: ReadonlySet<string>;
    existingInventoryKeys?: ReadonlySet<string>;
    inBoardCompanyKeys?: ReadonlySet<string>;
  } = {}
): IndependentDiscoveryPlan {
  const owned = state.ownedBoardKeys ?? new Set<string>();
  const existingInv = state.existingInventoryKeys ?? new Set<string>();
  const inBoard = state.inBoardCompanyKeys ?? new Set<string>();

  const bySector = Object.fromEntries(INDEPENDENT_SECTORS.map((s) => [s, 0])) as Record<IndependentSector, number>;
  const seenBoardKeys = new Set<string>();

  const alreadyOwned: PlannedInventoryBoard[] = [];
  const alreadyInventoried: PlannedInventoryBoard[] = [];
  const newSupportedPending: PlannedInventoryBoard[] = [];
  const newUnsupportedTracked: PlannedInventoryBoard[] = [];
  const offBoardDiscoveryCandidates: DiscoveryCandidate[] = [];

  let withKnownOrDetectedBoard = 0;
  let domainOnlySeeds = 0;

  for (const seed of seeds) {
    bySector[seed.sector]++;
    if (!inBoard.has(seed.companyKey)) {
      offBoardDiscoveryCandidates.push({
        companyKey: seed.companyKey,
        companyName: seed.companyName,
        directoryCount: 0,
        websiteDomain: seed.websiteDomain,
        isAgency: false
      });
    }

    if (!seed.resolvedBoard) {
      domainOnlySeeds++;
      continue;
    }
    withKnownOrDetectedBoard++;

    const refKey = inventoryKey(seed.resolvedBoard.atsType, seed.resolvedBoard.atsRef);
    if (seenBoardKeys.has(refKey)) continue;
    seenBoardKeys.add(refKey);

    const status = initialStatus(seed.resolvedBoard, owned);
    const inventoried = existingInv.has(refKey);
    const planned: PlannedInventoryBoard = {
      companyKey: seed.companyKey,
      companyName: seed.companyName,
      sector: seed.sector,
      atsType: seed.resolvedBoard.atsType,
      atsRef: seed.resolvedBoard.atsRef,
      refKey,
      supported: seed.resolvedBoard.supported,
      status,
      alreadyInventoried: inventoried
    };

    if (status === "owned") {
      alreadyOwned.push(planned);
    } else if (inventoried) {
      alreadyInventoried.push(planned);
    } else if (planned.supported) {
      newSupportedPending.push(planned);
    } else {
      newUnsupportedTracked.push(planned);
    }
  }

  return {
    totalSeeds: seeds.length,
    bySector,
    withKnownOrDetectedBoard,
    domainOnlySeeds,
    boards: {
      alreadyOwned,
      alreadyInventoried,
      newSupportedPending,
      newUnsupportedTracked
    },
    offBoardDiscoveryCandidates
  };
}
