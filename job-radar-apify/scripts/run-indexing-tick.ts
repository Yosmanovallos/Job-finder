/**
 * Drains `indexing_queue` (SEO Fase 3), respecting Google's daily quota.
 * Meant to run on a schedule via GitHub Actions (indexing-tick.yml),
 * separate from run-scrape-tick.ts since it needs different secrets
 * (GOOGLE_INDEXING_CLIENT_EMAIL/GOOGLE_INDEXING_PRIVATE_KEY) and has
 * nothing to do with scraping.
 *
 * The budget check is stateful (DB-backed, see indexing-repository.ts), so
 * running this more or less often than the cron's actual cadence never
 * over-sends. GOOGLE-JOBS F2: each run spends only its paced share of the
 * rolling budget (pacedSendAllowance), so the day's 200 go out across the
 * scheduled runs instead of all in the first run of each 24 h window.
 */
import dotenv from "dotenv";
import { pool } from "../src/db/client.js";
import {
  DAILY_INDEXING_QUOTA,
  getIndexingSendWindow,
  getPendingIndexingLanes,
  markIndexingSent,
  markIndexingFailed,
  markIndexingSuperseded,
  checkIndexingTarget
} from "../src/db/indexing-repository.js";
import { drainIndexingQueue } from "../src/lib/indexing-drain.js";
import { publishUrlNotification } from "../src/lib/google-indexing.js";
import { formatSendMix, pacedSendAllowance } from "../src/lib/indexing-scheduler.js";

dotenv.config();

async function main() {
  const dryRun = process.argv.includes("--dry-run");
  if (!dryRun && (!process.env.GOOGLE_INDEXING_CLIENT_EMAIL || !process.env.GOOGLE_INDEXING_PRIVATE_KEY)) {
    // Leave the queue untouched (pending, not failed) — this is expected
    // until the user finishes the Google Cloud setup in docs/SEO-PLAN.md
    // section 7.2, not an error condition to alarm on.
    console.log("⏭️  [indexing-tick] Google credentials not configured yet — skipping, queue left pending.");
    await pool.end();
    return;
  }

  const sendWindow = await getIndexingSendWindow();
  const budget = pacedSendAllowance(DAILY_INDEXING_QUOTA, sendWindow.remaining, sendWindow.hoursSinceLastAttempt);
  console.log(
    `📊 [indexing-tick] Budget remaining (Pacific day and rolling 24 h): ${sendWindow.remaining}. ` +
      `This run (paced, ${sendWindow.hoursSinceLastAttempt.toFixed(1)} h since the last attempt): ${budget}`
  );

  if (dryRun) {
    console.log("[indexing-tick] Dry run. No notifications or queue changes.");
    await pool.end();
    return;
  }

  if (budget <= 0) {
    console.log("   Nothing to do — the rolling quota is spent or this run's paced share is empty.");
    await pool.end();
    return;
  }

  const { sent, failed, superseded, scanned, mix } = await drainIndexingQueue(budget, {
    getPendingIndexingLanes, checkIndexingTarget, markIndexingSuperseded,
    publishUrlNotification, markIndexingSent, markIndexingFailed,
    onFailure: (type, reason) => console.warn(JSON.stringify({ event: "indexing_send_failed", type, reason }))
  });
  console.log(`   Superseded before sending (not sent, no quota used): ${superseded}. Scanned: ${scanned}.`);
  console.log(`   Sent by type: ${formatSendMix(mix)}.`);
  console.log(`[indexing-tick] Done. Sent: ${sent}, Failed: ${failed}.`);
  if (failed > 0) process.exitCode = 1;
  await pool.end();
}

main().catch(() => {
  console.error(JSON.stringify({ event: "indexing_tick_fatal" }));
  process.exit(1);
});
