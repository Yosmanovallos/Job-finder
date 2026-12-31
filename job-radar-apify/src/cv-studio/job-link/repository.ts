import { pool } from "../../db/client.js";
import { computeUrlHash, getJobById, getSupersedingTarget, maskLockedFields } from "../../db/job-repository.js";
import { liveJobSql } from "../../lib/job-freshness.js";
import type { AlikeJob } from "./resolve.js";
import type { UrlHint } from "./link-kind.js";
import { jobSnapshotSchema, type JobSnapshot, type SnapshotDraft } from "./job-snapshot.js";

// database side of the link resolver (doc 11 §5.3):
// our own vacancies (by id, by URL, by company + title) and the 24 h
// snapshot cache. Read-only on `jobs`. The cache holds only what a public
// page or our base shows to anyone — never a user's pasted text.

export const SNAPSHOT_CACHE_TTL_MS = 24 * 60 * 60 * 1000;

function isMissingTable(error: unknown): boolean {
  return (error as { code?: string })?.code === "42P01";
}

/** A live vacancy of ours as a snapshot draft, with the same masking as the public page. */
export async function ourJobDraft(jobId: string): Promise<Partial<SnapshotDraft> | null> {
  let job = await getJobById(jobId);
  if (!job) {
    const superseded = await getSupersedingTarget(jobId);
    if (superseded?.target) job = await getJobById(superseded.target.jobId);
  }
  if (!job) return null;
  const [visible] = maskLockedFields([job], "free");
  const requirements = ((visible.requirements ?? []) as unknown[]).filter((line): line is string => typeof line === "string" && line.trim().length > 0);
  const description = [visible.description, requirements.length ? `Requisitos:\n${requirements.map((line: string) => `- ${line}`).join("\n")}` : null]
    .filter(Boolean)
    .join("\n\n");
  const remote = visible.remoteType === "fully_remote" ? "remote" : visible.remoteType === "hybrid" ? "hybrid" : visible.remoteType === "onsite" ? "onsite" : null;
  const iso = (value: unknown) => {
    if (!value) return null;
    const date = value instanceof Date ? value : new Date(String(value));
    return Number.isFinite(date.getTime()) ? date.toISOString() : null;
  };
  return {
    title: visible.title,
    company: visible.company ?? null,
    location: visible.location ?? null,
    remote,
    employmentType: visible.employmentType ?? null,
    description: description || undefined,
    datePosted: iso(visible.publishedAt),
    validThrough: iso(visible.validThrough),
    // Salary stays null: our label mixes units by source (job-repository
    // buildSalaryLabel) and a number without its unit would be invented.
    salary: null,
    applyUrl: typeof visible.url === "string" ? visible.url : null
  };
}

/** The id of a live vacancy we already stored under this exact source URL. */
export async function findJobIdByUrl(url: string): Promise<string | null> {
  const result = await pool.query<{ id: string }>(
    `SELECT id FROM jobs j WHERE j.url_hash = $1 AND j.is_active = TRUE AND ${liveJobSql("j")} LIMIT 1`,
    [computeUrlHash(url)]
  );
  return result.rows[0]?.id ?? null;
}

const PORTALS: Record<string, string> = { "linkedin.com": "linkedin.com/jobs/view/", "computrabajo.com": "computrabajo.com/" };

/** La vacante guardada con ese número de portal: www, co y m son la misma. */
export async function findJobIdByPosting(host: string, postingId: string): Promise<string | null> {
  const portal = Object.entries(PORTALS).find(([domain]) => host === domain || host.endsWith(`.${domain}`))?.[1];
  if (!portal || !/^[0-9A-Fa-f]{8,32}$/.test(postingId)) return null;
  const result = await pool.query<{ id: string }>(
    `SELECT id FROM jobs j WHERE j.url LIKE $1 AND j.is_active = TRUE AND ${liveJobSql("j")} ORDER BY j.published_at DESC NULLS LAST LIMIT 1`,
    [`%${portal}%${postingId}%`]
  );
  return result.rows[0]?.id ?? null;
}

const like = (word: string) => `%${word.replace(/[%_\\]/g, "").replace(/[aeioun]/g, "_")}%`;

/**
 * Hasta tres vacantes vigentes con todas las palabras del cargo (y de la
 * empresa, si el link la trae). Nunca se elige sola: la persona confirma.
 */
export async function findAlike(hint: UrlHint): Promise<AlikeJob[]> {
  const main = (text: string | null) => [...new Set((text ?? "").split(" ").filter((w) => w.length > 3))].slice(0, 6);
  const title = main(hint.title);
  const company = main(hint.company).slice(0, 3);
  // Un cargo de una sola palabra sin empresa («vendedor») no identifica nada.
  if (title.length + company.length < 2) return [];
  const result = await pool.query<AlikeJob>(
    `SELECT j.id, j.title, j.company, j.location FROM jobs j
     WHERE j.is_active = TRUE AND ${liveJobSql("j")} AND length(COALESCE(j.description, '')) > 200
       AND j.title ILIKE ALL($1::text[]) AND COALESCE(j.company, '') ILIKE ALL($2::text[])
     ORDER BY length(j.title), j.published_at DESC NULLS LAST LIMIT 3`,
    [title.map(like), company.length ? company.map(like) : ["%"]]
  );
  return result.rows;
}

const FILLER = /^(?:para|con|sin|por|del|las|los|una|the|and|for|turno|turnos|experiencia|urgente|medio|tiempo|completo)$/;

/** Hasta tres vacantes vigentes del mismo oficio, primero las de su ciudad. Solo se muestran: la persona elige. */
export async function findSimilar(role: string, city: string, skip: { title: string; company: string }): Promise<AlikeJob[]> {
  const plain = (text: string) => text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const words = [...new Set(plain(role).split(/[,|/(]/)[0].split(/[^a-z0-9]+/).filter((w) => w.length > 2 && !FILLER.test(w)))].slice(0, 2);
  if (!words.length) return [];
  const place = plain(city).replace(/[^a-z ]/g, "").trim();
  const result = await pool.query<AlikeJob>(
    `SELECT j.id, j.title, j.company, j.location FROM jobs j
     WHERE j.is_active = TRUE AND ${liveJobSql("j")} AND length(COALESCE(j.description, '')) > 200
       AND j.title ILIKE ALL($1::text[])
     ORDER BY ($2::text <> '' AND COALESCE(j.location, '') ILIKE $3) DESC, j.published_at DESC NULLS LAST LIMIT 12`,
    [words.map(like), place, like(place)]
  );
  const key = (j: { title: string; company: string | null }) => `${plain(j.title).trim()}|${plain(j.company ?? "").trim()}`;
  const seen = new Set([key(skip)]);
  return result.rows.filter((j) => !seen.has(key(j)) && Boolean(seen.add(key(j)))).slice(0, 3);
}

/**
 * The same vacancy by company + title (doc 11 §5.3 step 4), only on an
 * exact match after trimming and case folding: a fuzzy match could hand the
 * user someone else's vacancy. Newest first. Our base already includes the
 * direct-ATS corpus, so no live ATS call is made.
 */
export async function findSameJob(company: string, title: string): Promise<string | null> {
  const result = await pool.query<{ id: string }>(
    `SELECT j.id FROM jobs j
     WHERE j.is_active = TRUE AND ${liveJobSql("j")}
       AND lower(trim(j.title)) = lower(trim($2))
       AND lower(trim(COALESCE(j.company, ''))) = lower(trim($1))
     ORDER BY j.published_at DESC NULLS LAST, j.id
     LIMIT 1`,
    [company, title]
  );
  return result.rows[0]?.id ?? null;
}

export async function getCachedSnapshot(key: string, now = new Date()): Promise<JobSnapshot | null> {
  try {
    const result = await pool.query<{ snapshot_json: unknown }>(
      `SELECT snapshot_json FROM cvt_job_cache WHERE url_key = $1 AND expires_at > $2`,
      [key, now]
    );
    const parsed = jobSnapshotSchema.safeParse(result.rows[0]?.snapshot_json);
    return parsed.success ? parsed.data : null;
  } catch (error) {
    if (isMissingTable(error)) return null;
    throw error;
  }
}

export async function putCachedSnapshot(key: string, snapshot: JobSnapshot, now = new Date()): Promise<void> {
  if (snapshot.via === "pasted") throw new Error("pasted text never goes to the shared cache");
  try {
    await pool.query(
      `INSERT INTO cvt_job_cache (url_key, canonical_url, via, snapshot_json, fetched_at, expires_at)
       VALUES ($1, $2, $3, $4, $5, $6)
       ON CONFLICT (url_key) DO UPDATE SET canonical_url = EXCLUDED.canonical_url, via = EXCLUDED.via,
         snapshot_json = EXCLUDED.snapshot_json, fetched_at = EXCLUDED.fetched_at, expires_at = EXCLUDED.expires_at`,
      [key, snapshot.canonicalUrl ?? "", snapshot.via, JSON.stringify(snapshot), now, new Date(now.getTime() + SNAPSHOT_CACHE_TTL_MS)]
    );
    // Bounded housekeeping: a few expired rows per write, never a full scan.
    await pool.query(
      `DELETE FROM cvt_job_cache WHERE url_key IN (
         SELECT url_key FROM cvt_job_cache WHERE expires_at <= $1 ORDER BY expires_at LIMIT 50)`,
      [now]
    );
  } catch (error) {
    if (isMissingTable(error)) return;
    throw error;
  }
}

// ---------- R4d: link-reader coverage (aggregated, no personal data) ----------

/** +1 for (today, host, outcome). Never throws: a metric must not break reading a link. */
export async function recordLinkOutcome(host: string, outcome: string, now = new Date()): Promise<void> {
  if (!/^[a-z_]{2,48}$/.test(outcome)) return;
  try {
    await pool.query(
      `INSERT INTO cvt_link_outcomes (day, host, outcome, hits) VALUES ($1::date, $2, $3, 1)
       ON CONFLICT (day, host, outcome) DO UPDATE SET hits = cvt_link_outcomes.hits + 1`,
      [now.toISOString().slice(0, 10), host.slice(0, 253), outcome]
    );
  } catch {
    // Missing table (before R5's migration) or a transient error: the read itself already succeeded.
  }
}

/** Aggregated rows of the last `days` days, for the coverage report. */
export async function linkOutcomeRows(days: number, now = new Date()): Promise<{ host: string; outcome: string; hits: number }[]> {
  const since = new Date(now.getTime() - days * 86_400_000).toISOString().slice(0, 10);
  const result = await pool.query<{ host: string; outcome: string; hits: string }>(
    `SELECT host, outcome, SUM(hits)::text AS hits FROM cvt_link_outcomes WHERE day >= $1::date GROUP BY host, outcome`,
    [since]
  );
  return result.rows.map((r) => ({ host: r.host, outcome: r.outcome, hits: Number(r.hits) }));
}
