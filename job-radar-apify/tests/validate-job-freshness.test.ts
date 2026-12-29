import assert from "node:assert/strict";
import test from "node:test";
import {
  directJobStaleReason,
  jobStaleReason,
  liveJobSql,
  MAX_DIRECT_DEADLINE_AGE_DAYS,
  MAX_DIRECT_JOB_AGE_DAYS,
  MAX_JOB_AGE_DAYS
} from "../src/lib/job-freshness.js";
import { validateJobs } from "../src/db/job-validator.js";
import { isGoogleReadyNow, seoReadySql } from "../src/lib/google-job-readiness.js";
import type { Job } from "../src/sources/types.js";

/**
 * Job freshness (bug 2026-10-04: postings older than a month, or already
 * expired at the source, were still live). Offline only.
 */

const NOW = new Date("2026-10-04T12:00:00Z");
const daysAgo = (days: number) => new Date(NOW.getTime() - days * 86_400_000).toISOString();

test("the age limit is one month for boards and 90/180 days for verified official ATS portals", () => {
  assert.equal(MAX_JOB_AGE_DAYS, 30);
  assert.equal(MAX_DIRECT_JOB_AGE_DAYS, 90);
  assert.equal(MAX_DIRECT_DEADLINE_AGE_DAYS, 180);
});

test("30-day boundary is shared: exactly 30 is allowed, one millisecond older is stale", () => {
  assert.equal(jobStaleReason(daysAgo(30), null, NOW), null);
  assert.match(jobStaleReason(new Date(NOW.getTime() - 30 * 86_400_000 - 1), null, NOW) ?? "", /30 días/);
});

test("jobStaleReason: older than 30 days or past validThrough is stale, everything else is live", () => {
  assert.equal(jobStaleReason(daysAgo(29), null, NOW), null);
  assert.match(jobStaleReason(daysAgo(31), null, NOW) ?? "", /30 días/);
  // The reported Torre posting: created 2026-09-10, deadline 2026-09-25.
  assert.match(jobStaleReason("2026-09-10T19:34:58Z", "2026-09-25T17:53:09Z", NOW) ?? "", /validThrough/);
  assert.equal(jobStaleReason(daysAgo(1), "2026-12-01T00:00:00Z", NOW), null);
  // No date at all is no evidence of expiry.
  assert.equal(jobStaleReason(undefined, undefined, NOW), null);
  assert.equal(jobStaleReason("not a date", "not a date", NOW), null);
});

test("liveJobSql enforces 30 days on boards and 90/180 days on official projections, aliased or not", () => {
  assert.equal(
    liveJobSql(),
    "(((direct_job_id IS NULL AND published_at >= NOW() - INTERVAL '30 days') OR (direct_job_id IS NOT NULL AND (published_at >= NOW() - INTERVAL '90 days' OR (valid_through IS NOT NULL AND valid_through > NOW() AND valid_through <= NOW() + INTERVAL '365 days' AND published_at >= NOW() - INTERVAL '180 days')))) AND (valid_through IS NULL OR valid_through > NOW()))"
  );
  assert.equal(
    liveJobSql("j"),
    "(((j.direct_job_id IS NULL AND j.published_at >= NOW() - INTERVAL '30 days') OR (j.direct_job_id IS NOT NULL AND (j.published_at >= NOW() - INTERVAL '90 days' OR (j.valid_through IS NOT NULL AND j.valid_through > NOW() AND j.valid_through <= NOW() + INTERVAL '365 days' AND j.published_at >= NOW() - INTERVAL '180 days')))) AND (j.valid_through IS NULL OR j.valid_through > NOW()))"
  );
});

test("official ATS postings stay live up to 90 days (or 180 with trusted validThrough), never past validThrough", () => {
  assert.equal(directJobStaleReason(daysAgo(45), null, NOW), null);
  assert.equal(directJobStaleReason(daysAgo(90), null, NOW), null);
  assert.match(directJobStaleReason(daysAgo(91), null, NOW) ?? "", /90 días/);
  // Explicit ATS deadline within 365 days extends official retention up to 180 days.
  assert.equal(directJobStaleReason(daysAgo(140), "2027-07-31T00:00:00Z", NOW), null);
  assert.match(directJobStaleReason(daysAgo(181), "2027-07-31T00:00:00Z", NOW) ?? "", /180 días/);
  // Placeholder far-future validThrough (>365 days) does not extend past 90 days.
  assert.match(directJobStaleReason(daysAgo(95), "2099-12-31T00:00:00Z", NOW) ?? "", /90 días/);
  // Expired validThrough still retires immediately.
  assert.match(directJobStaleReason(daysAgo(5), daysAgo(1), NOW) ?? "", /validThrough/);
});

test("a posting that is no longer shown is never ready for Google either", () => {
  const ready = { seoReady: true, isActive: true };
  assert.equal(isGoogleReadyNow({ ...ready, publishedAt: daysAgo(2) }, NOW), true);
  assert.equal(isGoogleReadyNow({ ...ready, publishedAt: daysAgo(31) }, NOW), false);
  assert.equal(isGoogleReadyNow({ ...ready, publishedAt: daysAgo(45), source: "Portal oficial" }, NOW), true);
  assert.equal(isGoogleReadyNow({ ...ready, publishedAt: daysAgo(91), source: "Portal oficial" }, NOW), false);
  assert.equal(isGoogleReadyNow({ ...ready, publishedAt: daysAgo(2), validThrough: daysAgo(1) }, NOW), false);
  assert.match(seoReadySql("j"), /j\.published_at >= NOW\(\) - INTERVAL '30 days'/);
  assert.match(seoReadySql("j"), /j\.published_at >= NOW\(\) - INTERVAL '90 days'/);
});

function job(overrides: Partial<Job>): Job {
  return {
    jobId: "1",
    title: "Analista de datos",
    company: "Empresa",
    location: "Bogotá",
    url: "https://example.com/job/1",
    dateText: "Hoy",
    source: "LinkedIn",
    publishedAt: new Date().toISOString(),
    ...overrides
  };
}

test("validateJobs never lets an expired posting reach the database", () => {
  const fresh = job({ url: "https://example.com/fresh" });
  const old = job({ url: "https://example.com/old", publishedAt: new Date(Date.now() - 45 * 86_400_000).toISOString() });
  const expired = job({ url: "https://example.com/expired", validThrough: new Date(Date.now() - 60_000).toISOString() });
  const { valid, discarded } = validateJobs([fresh, old, expired]);
  assert.deepEqual(valid.map((j) => j.url), ["https://example.com/fresh"]);
  assert.deepEqual(discarded.map((d) => d.job.url).sort(), ["https://example.com/expired", "https://example.com/old"]);
});
