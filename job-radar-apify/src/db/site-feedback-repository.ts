import { pool } from "./client.js";
import type { AnsweredQuestion, FeedbackInput, OpinionsSummary, PublishedOpinion } from "../lib/site-feedback.js";

// "Opiniones y ayuda" (schema.sql's site-feedback block). Inserts come only
// from POST /api/feedback after validateFeedback; reads expose published
// opinions only. Publishing is manual (SQL); the owner replies to a report
// from /admin (setFeedbackReply) and the sender reads it in /cuenta
// (listOwnFeedback), only ever their own rows.

export const PUBLISHED_OPINIONS_LIMIT = 30;

/** The table doesn't exist yet (migration not applied): the API answers 503. */
export class SiteFeedbackUnavailableError extends Error {
  constructor() {
    super("Site feedback is not available yet.");
  }
}

function rethrow(error: unknown): never {
  // 42P01 = undefined_table.
  if (isUnavailable(error)) throw new SiteFeedbackUnavailableError();
  throw error;
}

/** Not migrated yet: 42P01 (no table) or 42703 (no user_id column). */
function isUnavailable(error: unknown): boolean {
  const code = (error as { code?: string })?.code;
  return code === "42P01" || code === "42703" || code === "42P10";
}

/**
 * Stores a report or an opinion. `userId` is the account verifySession
 * resolved from the JWT (never a value from the body). An opinion requires
 * it and REPLACES that account's previous opinion, which goes back to
 * review (status pending, unpublished) since its text or stars changed.
 */
export async function insertFeedback(input: FeedbackInput, userAgent: string | null, userId: string | null): Promise<void> {
  try {
    if (input.kind === "opinion") {
      if (!userId) throw new Error("An opinion needs a signed-in account.");
      await pool.query(
        `INSERT INTO site_feedback (kind, category, message, rating, display_name, user_id)
         VALUES ('opinion', $1, $2, $3, $4, $5)
         ON CONFLICT (user_id) WHERE kind = 'opinion' DO UPDATE SET
           category = EXCLUDED.category, message = EXCLUDED.message, rating = EXCLUDED.rating,
           display_name = EXCLUDED.display_name, status = 'pending', published_at = NULL,
           team_reply = NULL, created_at = NOW()`,
        [input.category, input.message, input.rating, input.displayName, userId]
      );
      return;
    }
    await pool.query(
      `INSERT INTO site_feedback (kind, category, message, rating, page_path, search_text, user_agent, user_id)
       VALUES ('problem', $1, $2, $3, $4, $5, $6, $7)`,
      [input.category, input.message, userId ? input.rating : null, input.pagePath, input.search, userAgent, userId]
    );
  } catch (error) {
    if (isUnavailable(error)) throw new SiteFeedbackUnavailableError();
    throw error;
  }
}

const API_REQUESTS_PER_DAY = 5;

/**
 * A message about the partner API from /cuenta#api. It is a private report
 * with its own category, so it reaches the same inbox and the reply shows in
 * «Mensajes». False when the account already sent today's maximum.
 */
export async function insertApiRequest(userId: string, message: string): Promise<boolean> {
  try {
    const result = await pool.query(
      `INSERT INTO site_feedback (kind, category, message, user_id)
       SELECT 'problem', 'api', $2::varchar(2000), $1::uuid
       WHERE (SELECT count(*) FROM site_feedback WHERE user_id = $1::uuid AND category = 'api' AND created_at > NOW() - INTERVAL '1 day') < $3`,
      [userId, message, API_REQUESTS_PER_DAY]
    );
    return result.rowCount === 1;
  } catch (error) {
    if (isUnavailable(error)) throw new SiteFeedbackUnavailableError();
    throw error;
  }
}

export interface ApiRequestRow {
  id: string;
  created_at: string;
  category: string;
  message: string;
  status: string;
  team_reply: string | null;
  has_account: boolean;
  is_public: boolean;
  name: string | null;
  email: string;
  /** The sender's current plan, or null when they have no access yet. */
  client_plan: string | null;
}

export async function findApiRequestUser(id: string): Promise<{ id: string; name: string | null; email: string } | null> {
  const { rows } = await pool.query<{ id: string; name: string | null; email: string }>(
    `SELECT u.id::text AS id, u.name, u.email FROM site_feedback f JOIN users u ON u.id = f.user_id WHERE f.id::text = $1 AND f.category = 'api'`,
    [id]
  );
  return rows[0] ?? null;
}

/** The latest API messages with who sent them, for the owner's /admin/api. */
export async function listApiRequests(): Promise<ApiRequestRow[]> {
  try {
    const { rows } = await pool.query<ApiRequestRow>(
    `SELECT f.id::text AS id, to_char(f.created_at AT TIME ZONE 'America/Bogota', 'YYYY-MM-DD HH24:MI') AS created_at, f.category, f.message, f.status,
            f.team_reply, TRUE AS has_account, FALSE AS is_public, u.name, u.email, c.plan AS client_plan
     FROM site_feedback f JOIN users u ON u.id = f.user_id LEFT JOIN partner_clients c ON c.user_id = u.id
     WHERE f.kind = 'problem' AND f.category = 'api'
     ORDER BY (f.status = 'pending') DESC, f.created_at DESC LIMIT 30`
  );
    return rows;
  } catch (error) {
    // Without the inbox, the owner still sees clients and keys.
    if (isUnavailable(error)) return [];
    throw error;
  }
}

interface OpinionRow {
  id: string;
  category: string;
  message: string;
  display_name: string;
  city: string | null;
  published_at: Date | string;
  team_reply: string | null;
  rating: number;
}

// Only opinions tied to an account are ever public (rows sent anonymously
// before 2026-11-03 stay private forever).
const PUBLISHED = `kind = 'opinion' AND status = 'published' AND published_at IS NOT NULL AND display_name IS NOT NULL AND rating IS NOT NULL AND user_id IS NOT NULL`;

export async function listPublishedOpinions(limit = PUBLISHED_OPINIONS_LIMIT): Promise<PublishedOpinion[]> {
  try {
    const result = await pool.query<OpinionRow>(
      `SELECT id, category, message, display_name, city, published_at, team_reply, rating
       FROM site_feedback
       WHERE ${PUBLISHED}
       ORDER BY published_at DESC
       LIMIT $1`,
      [Math.min(Math.max(1, limit), PUBLISHED_OPINIONS_LIMIT)]
    );
    return result.rows.map((row) => ({
      id: row.id,
      category: row.category,
      message: row.message,
      displayName: row.display_name,
      city: row.city,
      publishedAt: (row.published_at instanceof Date ? row.published_at : new Date(row.published_at)).toISOString(),
      teamReply: row.team_reply,
      rating: Number(row.rating)
    }));
  } catch (error) {
    rethrow(error);
  }
}

export async function getOpinionsSummary(): Promise<OpinionsSummary> {
  try {
    const result = await pool.query<{ rating: number; n: number }>(
      `SELECT rating, COUNT(*)::int AS n FROM site_feedback WHERE ${PUBLISHED} GROUP BY rating`
    );
    const distribution: OpinionsSummary["distribution"] = [0, 0, 0, 0, 0];
    let count = 0;
    let total = 0;
    for (const row of result.rows) {
      const stars = Number(row.rating);
      distribution[5 - stars] = row.n;
      count += row.n;
      total += stars * row.n;
    }
    return { count, average: count ? Math.round((total / count) * 10) / 10 : null, distribution };
  } catch (error) {
    rethrow(error);
  }
}

export const OWN_FEEDBACK_LIMIT = 20;
export const TEAM_REPLY_MAX = 1000;

export interface OwnFeedback {
  id: string;
  kind: "problem" | "opinion";
  category: string;
  message: string;
  status: string;
  teamReply: string | null;
  createdAt: string;
}

/**
 * The signed-in account's own messages, newest first. `userId` is always the
 * one verifySession resolved from the JWT; nothing here is public.
 */
export async function listOwnFeedback(userId: string, limit = OWN_FEEDBACK_LIMIT): Promise<OwnFeedback[]> {
  try {
    const result = await pool.query<{
      id: string;
      kind: "problem" | "opinion";
      category: string;
      message: string;
      status: string;
      team_reply: string | null;
      created_at: Date | string;
    }>(
      `SELECT id::text AS id, kind, category, message, status, team_reply, created_at
         FROM site_feedback
        WHERE user_id = $1
        ORDER BY created_at DESC
        LIMIT $2`,
      [userId, Math.min(Math.max(1, limit), OWN_FEEDBACK_LIMIT)]
    );
    return result.rows.map((row) => ({
      id: row.id,
      kind: row.kind,
      category: row.category,
      message: row.message,
      status: row.status,
      teamReply: row.team_reply,
      createdAt: (row.created_at instanceof Date ? row.created_at : new Date(row.created_at)).toISOString()
    }));
  } catch (error) {
    rethrow(error);
  }
}

export type ReplyResult = "saved" | "not-found";

/**
 * Owner-only (the /admin route checks it): stores the team's reply to one
 * report and marks it resolved. An empty reply clears it and puts the
 * report back to pending. `publish` shows the question and the reply on
 * /opiniones, anonymously (published_at set, first publication date kept);
 * no reply = never public. Opinions are not touched here: their public
 * reply goes with publishing, which stays manual.
 */
export async function setFeedbackReply(id: string, reply: string, publish = false): Promise<ReplyResult> {
  const text = reply.trim().slice(0, TEAM_REPLY_MAX);
  try {
    const result = await pool.query(
      `UPDATE site_feedback
          SET team_reply = $2::varchar(1000),
              status = CASE WHEN $2::varchar(1000) IS NULL THEN 'pending' ELSE 'resolved' END,
              published_at = CASE WHEN $3::boolean AND $2::varchar(1000) IS NOT NULL AND message <> '' AND category <> 'api'
                                  THEN COALESCE(published_at, NOW()) ELSE NULL END
        WHERE id = $1::uuid AND kind = 'problem'`,
      [id, text || null, publish]
    );
    return result.rowCount ? "saved" : "not-found";
  } catch (error) {
    rethrow(error);
  }
}

export const ANSWERED_QUESTIONS_LIMIT = 10;

/** Answered reports the owner chose to show on /opiniones, anonymously. */
export async function listAnsweredQuestions(limit = ANSWERED_QUESTIONS_LIMIT): Promise<AnsweredQuestion[]> {
  try {
    const result = await pool.query<{ id: string; message: string; team_reply: string; published_at: Date | string; rating: number | null }>(
      `SELECT id::text AS id, message, team_reply, published_at, rating
         FROM site_feedback
        WHERE kind = 'problem' AND published_at IS NOT NULL
          AND team_reply IS NOT NULL AND message <> ''
        ORDER BY published_at DESC
        LIMIT $1`,
      [Math.min(Math.max(1, limit), ANSWERED_QUESTIONS_LIMIT)]
    );
    return result.rows.map((row) => ({
      id: row.id,
      message: row.message,
      teamReply: row.team_reply,
      publishedAt: (row.published_at instanceof Date ? row.published_at : new Date(row.published_at)).toISOString(),
      rating: row.rating === null ? null : Number(row.rating)
    }));
  } catch (error) {
    rethrow(error);
  }
}

export type OpinionDecision = "publish" | "reject";

/**
 * Owner-only (the /admin route checks it): publishes an opinion of a
 * registered account on /opiniones (with its name, stars and an optional
 * team reply), or rejects it (never shown; it stays in the table). Only
 * opinions with an account and stars can be published, the same rule the
 * public listing applies.
 */
export async function setOpinionDecision(id: string, decision: OpinionDecision, reply: string): Promise<ReplyResult> {
  const text = reply.trim().slice(0, TEAM_REPLY_MAX) || null;
  try {
    const result = await pool.query(
      decision === "publish"
        ? `UPDATE site_feedback
              SET status = 'published', published_at = COALESCE(published_at, NOW()), team_reply = $2::varchar(1000)
            WHERE id = $1::uuid AND kind = 'opinion' AND user_id IS NOT NULL
              AND rating IS NOT NULL AND display_name IS NOT NULL`
        : `UPDATE site_feedback
              SET status = 'rejected', published_at = NULL, team_reply = $2::varchar(1000)
            WHERE id = $1::uuid AND kind = 'opinion'`,
      [id, text]
    );
    return result.rowCount ? "saved" : "not-found";
  } catch (error) {
    rethrow(error);
  }
}
