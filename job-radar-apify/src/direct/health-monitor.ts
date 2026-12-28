import { DIRECT_ATS_TYPES, type DirectAtsType } from "./types.js";

/**
 * Phase F8 — Deterministic coverage, cadence, and provider SLO monitor for
 * direct official employers.
 *
 * Pure and PII-free: every output key is a fixed enum or ATS identifier and
 * every metric value is a safe number, boolean, or fixed alert code so it can
 * safely run in public GitHub Actions logs.
 */

export type HealthSeverity = "warn" | "critical";
export type OverallHealthStatus = "healthy" | "degraded" | "critical";

export type CoverageAlertCode =
  | "NO_RECENT_TICK_RUNS"
  | "TICK_CADENCE_GAP_WARN"
  | "TICK_CADENCE_GAP_CRITICAL"
  | "PROVIDER_FAILURE_RATE_WARN"
  | "PROVIDER_FAILURE_RATE_CRITICAL"
  | "PROVIDER_HTTP_429_SPIKE"
  | "STALE_BOARDS_OVER_6H"
  | "BOARDS_NEVER_SUCCEEDED"
  | "CATALOG_CONNECTORS_UNTRACKED";

export interface ProviderObservation {
  atsType: string;
  attempts: number;
  failures: number;
  http429Count?: number;
}

export interface CoverageHealthInput {
  /** ISO timestamps of completed `direct-employers-tick` runs within the window. */
  tickRunTimestamps?: readonly string[];
  /** Per-provider attempt and failure counts over the observation window. */
  providers?: readonly ProviderObservation[];
  /** Enabled `employer_sources` board health metrics. */
  boards?: {
    enabledTotal: number;
    staleOver6hCount: number;
    neverSucceededCount: number;
  };
  /** Curated `verified-official-portals-co.json` reconciliation metrics. */
  catalog?: {
    supportedConnectorsTotal: number;
    trackedInProdOrInventory: number;
  };
}

export interface CoverageHealthAlert {
  severity: HealthSeverity;
  code: CoverageAlertCode;
  provider: DirectAtsType | "all";
  observedValue: number;
  thresholdValue: number;
}

export interface CoverageHealthReport {
  status: OverallHealthStatus;
  cadence: {
    runsObserved: number;
    maxGapMinutes: number | null;
    p90GapMinutes: number | null;
  };
  boards: {
    enabledTotal: number;
    staleOver6hCount: number;
    neverSucceededCount: number;
  };
  catalog: {
    supportedConnectorsTotal: number;
    trackedInProdOrInventory: number;
    untrackedConnectorsCount: number;
  };
  providers: Record<DirectAtsType, { attempts: number; failures: number; failurePct: number; http429Count: number }>;
  alerts: CoverageHealthAlert[];
}

export const HEALTH_THRESHOLDS = {
  cadenceWarnMinutes: 150, // 2.5 h
  cadenceCriticalMinutes: 240, // 4.0 h (catches the 4h28m GitHub schedule delay)
  providerMinAttempts: 5,
  providerWarnFailurePct: 30,
  providerCriticalFailurePct: 50,
  providerWarn429Count: 3,
  providerCritical429Count: 10,
  staleBoardsWarnPct: 25
} as const;

function knownAtsType(raw: string): DirectAtsType | null {
  return (DIRECT_ATS_TYPES as readonly string[]).includes(raw) ? (raw as DirectAtsType) : null;
}

export function evaluateDirectCoverageHealth(input: CoverageHealthInput): CoverageHealthReport {
  const alerts: CoverageHealthAlert[] = [];

  // 1. Tick cadence analysis
  const validTimes = (input.tickRunTimestamps ?? [])
    .map((iso) => Date.parse(iso))
    .filter((ms) => Number.isFinite(ms))
    .sort((a, b) => a - b);

  let maxGapMinutes: number | null = null;
  let p90GapMinutes: number | null = null;
  if (validTimes.length === 0) {
    alerts.push({
      severity: "warn",
      code: "NO_RECENT_TICK_RUNS",
      provider: "all",
      observedValue: 0,
      thresholdValue: 1
    });
  } else if (validTimes.length >= 2) {
    const gapsMin = validTimes
      .slice(1)
      .map((t, idx) => Math.round((t - validTimes[idx]) / 60_000))
      .sort((a, b) => a - b);
    maxGapMinutes = gapsMin[gapsMin.length - 1];
    p90GapMinutes = gapsMin[Math.min(gapsMin.length - 1, Math.floor(gapsMin.length * 0.9))];
    if (maxGapMinutes > HEALTH_THRESHOLDS.cadenceCriticalMinutes) {
      alerts.push({
        severity: "critical",
        code: "TICK_CADENCE_GAP_CRITICAL",
        provider: "all",
        observedValue: maxGapMinutes,
        thresholdValue: HEALTH_THRESHOLDS.cadenceCriticalMinutes
      });
    } else if (maxGapMinutes > HEALTH_THRESHOLDS.cadenceWarnMinutes) {
      alerts.push({
        severity: "warn",
        code: "TICK_CADENCE_GAP_WARN",
        provider: "all",
        observedValue: maxGapMinutes,
        thresholdValue: HEALTH_THRESHOLDS.cadenceWarnMinutes
      });
    }
  }

  // 2. Per-provider degradation & 429 bursts
  const providers = Object.fromEntries(
    DIRECT_ATS_TYPES.map((ats) => [ats, { attempts: 0, failures: 0, failurePct: 0, http429Count: 0 }])
  ) as Record<DirectAtsType, { attempts: number; failures: number; failurePct: number; http429Count: number }>;

  for (const obs of input.providers ?? []) {
    const ats = knownAtsType(obs.atsType);
    if (!ats) continue;
    const attempts = Math.max(0, Math.floor(obs.attempts));
    const failures = Math.min(attempts, Math.max(0, Math.floor(obs.failures)));
    const http429Count = Math.max(0, Math.floor(obs.http429Count ?? 0));
    const failurePct = attempts > 0 ? Math.round((failures / attempts) * 100) : 0;
    providers[ats] = { attempts, failures, failurePct, http429Count };

    if (attempts >= HEALTH_THRESHOLDS.providerMinAttempts) {
      if (failurePct >= HEALTH_THRESHOLDS.providerCriticalFailurePct) {
        alerts.push({
          severity: "critical",
          code: "PROVIDER_FAILURE_RATE_CRITICAL",
          provider: ats,
          observedValue: failurePct,
          thresholdValue: HEALTH_THRESHOLDS.providerCriticalFailurePct
        });
      } else if (failurePct >= HEALTH_THRESHOLDS.providerWarnFailurePct) {
        alerts.push({
          severity: "warn",
          code: "PROVIDER_FAILURE_RATE_WARN",
          provider: ats,
          observedValue: failurePct,
          thresholdValue: HEALTH_THRESHOLDS.providerWarnFailurePct
        });
      }
    }

    if (http429Count >= HEALTH_THRESHOLDS.providerCritical429Count) {
      alerts.push({
        severity: "critical",
        code: "PROVIDER_HTTP_429_SPIKE",
        provider: ats,
        observedValue: http429Count,
        thresholdValue: HEALTH_THRESHOLDS.providerCritical429Count
      });
    } else if (http429Count >= HEALTH_THRESHOLDS.providerWarn429Count) {
      alerts.push({
        severity: "warn",
        code: "PROVIDER_HTTP_429_SPIKE",
        provider: ats,
        observedValue: http429Count,
        thresholdValue: HEALTH_THRESHOLDS.providerWarn429Count
      });
    }
  }

  // 3. Enabled boards staleness
  const enabledTotal = Math.max(0, Math.floor(input.boards?.enabledTotal ?? 0));
  const staleOver6hCount = Math.max(0, Math.floor(input.boards?.staleOver6hCount ?? 0));
  const neverSucceededCount = Math.max(0, Math.floor(input.boards?.neverSucceededCount ?? 0));

  if (enabledTotal > 0) {
    const stalePct = Math.round((staleOver6hCount / enabledTotal) * 100);
    if (stalePct >= HEALTH_THRESHOLDS.staleBoardsWarnPct) {
      alerts.push({
        severity: "warn",
        code: "STALE_BOARDS_OVER_6H",
        provider: "all",
        observedValue: stalePct,
        thresholdValue: HEALTH_THRESHOLDS.staleBoardsWarnPct
      });
    }
  }
  if (neverSucceededCount > 0) {
    alerts.push({
      severity: neverSucceededCount >= 15 ? "critical" : "warn",
      code: "BOARDS_NEVER_SUCCEEDED",
      provider: "all",
      observedValue: neverSucceededCount,
      thresholdValue: 0
    });
  }

  // 4. Catalog reconciliation coverage
  const supportedConnectorsTotal = Math.max(0, Math.floor(input.catalog?.supportedConnectorsTotal ?? 0));
  const trackedInProdOrInventory = Math.min(
    supportedConnectorsTotal,
    Math.max(0, Math.floor(input.catalog?.trackedInProdOrInventory ?? supportedConnectorsTotal))
  );
  const untrackedConnectorsCount = Math.max(0, supportedConnectorsTotal - trackedInProdOrInventory);
  if (untrackedConnectorsCount > 0) {
    alerts.push({
      severity: "warn",
      code: "CATALOG_CONNECTORS_UNTRACKED",
      provider: "all",
      observedValue: untrackedConnectorsCount,
      thresholdValue: 0
    });
  }

  const status: OverallHealthStatus = alerts.some((a) => a.severity === "critical")
    ? "critical"
    : alerts.length > 0
      ? "degraded"
      : "healthy";

  return {
    status,
    cadence: {
      runsObserved: validTimes.length,
      maxGapMinutes,
      p90GapMinutes
    },
    boards: {
      enabledTotal,
      staleOver6hCount,
      neverSucceededCount
    },
    catalog: {
      supportedConnectorsTotal,
      trackedInProdOrInventory,
      untrackedConnectorsCount
    },
    providers,
    alerts
  };
}
