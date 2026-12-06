// Owner admin panel (/admin, /api/panel/*): who may see it.
//
// Fail-closed, server-side only:
// - ADMIN_USER_ID is the owner's Supabase auth user id (a UUID, immutable).
//   Unset or not a UUID = the panel does not exist: /admin and every
//   /api/panel/* answer a real 404, exactly like any unknown URL.
// - The role is never read from user_metadata (users can write it) nor
//   from subscription_tier (the paywall reads free/pro/pro_max).
// - Anyone who is not the owner (anonymous, another account, a bad token)
//   also gets 404, so the panel's existence is not advertised.
// - Local preview / tests only: with NODE_ENV=test and ADMIN_PREVIEW_TOKEN
//   (>= 32 chars), "Authorization: Bearer preview:<token>" stands in for the
//   owner's login, so a disposable database can be shown without touching
//   Supabase or production. Production never runs with NODE_ENV=test.

import { createHash, timingSafeEqual } from "node:crypto";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const ADMIN_PREVIEW_TOKEN_MIN_LENGTH = 32;
const PREVIEW_PREFIX = "preview:";

export type AdminEnv = Record<string, string | undefined>;

/** The owner's auth id, or null when the panel is off. */
export function adminUserId(env: AdminEnv = process.env): string | null {
  const value = (env.ADMIN_USER_ID || "").trim();
  return UUID.test(value) ? value.toLowerCase() : null;
}

/** The preview token, only ever honored under NODE_ENV=test. */
export function adminPreviewToken(env: AdminEnv = process.env): string | null {
  if (env.NODE_ENV !== "test") return null;
  const token = env.ADMIN_PREVIEW_TOKEN || "";
  return token.length >= ADMIN_PREVIEW_TOKEN_MIN_LENGTH ? token : null;
}

/** The panel exists when the owner is configured (or a test preview is). */
export function adminPanelEnabled(env: AdminEnv = process.env): boolean {
  return adminUserId(env) !== null || adminPreviewToken(env) !== null;
}

function digest(value: string): Buffer {
  return createHash("sha256").update(value).digest();
}

export function bearerToken(header: string | string[] | undefined): string | null {
  if (typeof header !== "string") return null;
  const match = /^Bearer\s+(\S+)$/i.exec(header.trim());
  return match ? match[1] : null;
}

/** True when the bearer is the test preview token (always false outside NODE_ENV=test). */
export function isPreviewBearer(token: string | null, env: AdminEnv = process.env): boolean {
  const preview = adminPreviewToken(env);
  if (!preview || !token || !token.startsWith(PREVIEW_PREFIX)) return false;
  return timingSafeEqual(digest(token.slice(PREVIEW_PREFIX.length)), digest(preview));
}

/** True when a verified Supabase auth id is the configured owner. */
export function isOwnerAuthId(authId: string | null | undefined, env: AdminEnv = process.env): boolean {
  const owner = adminUserId(env);
  if (!owner || typeof authId !== "string") return false;
  return timingSafeEqual(digest(authId.trim().toLowerCase()), digest(owner));
}

/** /admin, /admin/... and /api/panel/... (nothing else). */
export function isAdminPanelPath(pathname: string): boolean {
  return pathname === "/admin" || pathname.startsWith("/admin/") || pathname.startsWith("/api/panel/");
}
