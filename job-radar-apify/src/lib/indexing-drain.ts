import type { PendingLaneRow, TargetVerdict } from "../db/indexing-repository.js";
import { IndexingPublishError, type NotificationType } from "./google-indexing.js";
import { DEFAULT_SCHEDULER, countSend, emptySendMix, planIndexingSends, type LaneQueues } from "./indexing-scheduler.js";

interface DrainDependencies {
  getPendingIndexingLanes(limit: number): Promise<LaneQueues<PendingLaneRow>>;
  checkIndexingTarget(row: PendingLaneRow): Promise<TargetVerdict>;
  markIndexingSuperseded(id: string, reason: string): Promise<void>;
  publishUrlNotification(url: string, type: NotificationType): Promise<void>;
  markIndexingFailed(id: string, reason: string): Promise<void>;
  markIndexingSent(id: string): Promise<void>;
  onFailure(type: NotificationType, reason: string): void;
}

export async function drainIndexingQueue(budget: number, deps: DrainDependencies) {
  const { getPendingIndexingLanes, checkIndexingTarget, markIndexingSuperseded,
    publishUrlNotification, markIndexingFailed, markIndexingSent, onFailure } = deps;
  // Job SEO V2: every row is checked right before spending quota. A target
  // that no longer exists, is not Google-ready, is not canonical, or whose
  // URL changed is marked 'superseded' (terminal, history kept) and does NOT
  // consume the budget — so the scan continues until the budget is really
  // used or the bounded scan window runs out.
  const MAX_SCANNED_PER_RUN = 5_000;
  let sent = 0;
  const mix = emptySendMix();
  let failed = 0;
  let superseded = 0;
  let scanned = 0;
  let consecutiveFailures = 0;
  const CONSECUTIVE_FAILURE_LIMIT = 5;
  let stop = false;

  // ADR 0004 (+ F2 amendment): the budget is shared by lane (new-ready 50% /
  // API-notified deletes 50%, both newest-first; unused share spills new →
  // delete → content → reconcile), so neither new jobs nor deletes can starve
  // the other. Rows the pre-send check closes free their slot, so the
  // remaining budget is planned again.
  while (!stop && sent + failed < budget && scanned < MAX_SCANNED_PER_RUN) {
    const lanes = await getPendingIndexingLanes(Math.min(500, MAX_SCANNED_PER_RUN - scanned));
    const batch = planIndexingSends(lanes, budget - sent - failed, DEFAULT_SCHEDULER, Date.now() / 3_600_000);
    if (batch.length === 0) break;
    for (const row of batch) {
      if (scanned >= MAX_SCANNED_PER_RUN || sent + failed >= budget) break;
      scanned++;
      const verdict = await checkIndexingTarget(row);
      if (!verdict.send) {
        await markIndexingSuperseded(row.id, verdict.reason);
        superseded++;
        continue;
      }
      try {
        await publishUrlNotification(row.url, row.notification_type);
      } catch (err) {
        const reason = err instanceof IndexingPublishError ? err.message : "indexing_request_failed";
        await markIndexingFailed(row.id, reason);
        failed++;
        consecutiveFailures++;
        onFailure(row.notification_type, reason);
        if ((err instanceof IndexingPublishError && err.status === 429) ||
            consecutiveFailures >= CONSECUTIVE_FAILURE_LIMIT) {
          stop = true;
          break;
        }
        continue;
      }
      // A write failure after acceptance is not a rejection by Google.
      // Abort without recording a false failure or trying another URL.
      await markIndexingSent(row.id);
      sent++;
      countSend(mix, row);
      consecutiveFailures = 0;
    }
  }

  return { sent, failed, superseded, scanned, mix };
}
