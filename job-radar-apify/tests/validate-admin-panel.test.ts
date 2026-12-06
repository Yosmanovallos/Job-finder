import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { test } from "node:test";
import {
  adminPanelEnabled,
  adminPreviewToken,
  adminUserId,
  bearerToken,
  isOwnerAuthId,
  isAdminPanelPath,
  isPreviewBearer
} from "../src/lib/admin-access.js";

// Owner admin panel: who gets in. Fail-closed everywhere.

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (file: string) => fs.readFileSync(path.join(ROOT, file), "utf8");
const OWNER = "11111111-2222-4333-8444-555555555555";
const TOKEN = "x".repeat(32);

test("off unless ADMIN_USER_ID is a UUID", () => {
  assert.equal(adminUserId({}), null);
  assert.equal(adminUserId({ ADMIN_USER_ID: "" }), null);
  assert.equal(adminUserId({ ADMIN_USER_ID: "owner@example.com" }), null);
  assert.equal(adminUserId({ ADMIN_USER_ID: ` ${OWNER.toUpperCase()} ` }), OWNER);
  assert.equal(adminPanelEnabled({}), false);
  assert.equal(adminPanelEnabled({ ADMIN_USER_ID: OWNER }), true);
});

test("the preview token exists only under NODE_ENV=test and with 32+ chars", () => {
  assert.equal(adminPreviewToken({ ADMIN_PREVIEW_TOKEN: TOKEN }), null, "no NODE_ENV");
  assert.equal(adminPreviewToken({ NODE_ENV: "production", ADMIN_PREVIEW_TOKEN: TOKEN }), null);
  assert.equal(adminPreviewToken({ NODE_ENV: "development", ADMIN_PREVIEW_TOKEN: TOKEN }), null);
  assert.equal(adminPreviewToken({ NODE_ENV: "test", ADMIN_PREVIEW_TOKEN: "short" }), null);
  assert.equal(adminPreviewToken({ NODE_ENV: "test", ADMIN_PREVIEW_TOKEN: TOKEN }), TOKEN);
  assert.equal(adminPanelEnabled({ NODE_ENV: "production", ADMIN_PREVIEW_TOKEN: TOKEN }), false);
});

test("preview bearer must match exactly and never works in production", () => {
  const test = { NODE_ENV: "test", ADMIN_PREVIEW_TOKEN: TOKEN };
  assert.equal(isPreviewBearer(`preview:${TOKEN}`, test), true);
  assert.equal(isPreviewBearer(`preview:${TOKEN}x`, test), false);
  assert.equal(isPreviewBearer(TOKEN, test), false, "needs the prefix");
  assert.equal(isPreviewBearer(`preview:${TOKEN}`, { ...test, NODE_ENV: "production" }), false);
  assert.equal(isPreviewBearer(null, test), false);
});

test("only the configured auth id is the owner", () => {
  const env = { ADMIN_USER_ID: OWNER };
  assert.equal(isOwnerAuthId(OWNER, env), true);
  assert.equal(isOwnerAuthId(OWNER.toUpperCase(), env), true);
  assert.equal(isOwnerAuthId("11111111-2222-4333-8444-555555555556", env), false);
  assert.equal(isOwnerAuthId(null, env), false);
  assert.equal(isOwnerAuthId(OWNER, {}), false, "unset = nobody");
});

test("bearerToken parses only 'Bearer <token>'", () => {
  assert.equal(bearerToken("Bearer abc"), "abc");
  assert.equal(bearerToken("bearer abc"), "abc");
  assert.equal(bearerToken("Basic abc"), null);
  assert.equal(bearerToken(["Bearer a", "Bearer b"]), null);
  assert.equal(bearerToken(undefined), null);
});

test("panel paths are /admin and /api/panel/* only", () => {
  for (const p of ["/admin", "/admin/empresas", "/api/panel/overview"]) assert.equal(isAdminPanelPath(p), true, p);
  for (const p of ["/administrador", "/api/admin/runs", "/api/panelx", "/empresas/admin", "/"]) assert.equal(isAdminPanelPath(p), false, p);
});

test("the panel is read-only and stays out of public surfaces", () => {
  const repo = read("src/db/admin-panel-repository.ts");
  assert.match(repo, /BEGIN READ ONLY/);
  assert.doesNotMatch(repo, /\b(INSERT|UPDATE|DELETE|TRUNCATE|ALTER|DROP)\b/, "no write statement in the panel's queries");
  const route = read("src/server/routes/admin-panel.ts");
  assert.doesNotMatch(route, /method === "POST"|method === "PUT"|method === "DELETE"/);
  for (const file of ["src/lib/agent-readiness.ts", "src/server/routes/agent-readiness.ts"]) {
    if (fs.existsSync(path.join(ROOT, file))) assert.doesNotMatch(read(file), /\/api\/panel|"\/admin"/, file);
  }
  // Role never comes from user-editable metadata or the paywall tier.
  const access = read("src/lib/admin-access.ts");
  assert.doesNotMatch(access.replace(/\/\/.*$/gm, ""), /user_metadata|subscription_tier|subscriptionTier/);
});

test("real owner login path: only the configured Supabase id gets in (no database touched)", async () => {
  const previous = { ADMIN_USER_ID: process.env.ADMIN_USER_ID, ADMIN_PREVIEW_TOKEN: process.env.ADMIN_PREVIEW_TOKEN };
  process.env.ADMIN_USER_ID = OWNER;
  delete process.env.ADMIN_PREVIEW_TOKEN;
  try {
    const { handleAdminPanelRoute } = await import("../src/server/routes/admin-panel.js");
    async function call(stub: () => Promise<string | null>, authorization = "Bearer some-token") {
      let status = 0;
      let headers: Record<string, string> = {};
      let body = "";
      const res = {
        writeHead(code: number, h: Record<string, string>) {
          status = code;
          headers = h;
        },
        end(chunk?: string) {
          body = chunk || "";
        }
      };
      const req = { headers: authorization ? { authorization } : {} };
      const answered = await handleAdminPanelRoute(req as never, res as never, {
        pathname: "/api/panel/me",
        method: "GET",
        parsedUrl: new URL("http://x/api/panel/me"),
        loadIndexHtml: async () => "",
        verifyAuthUserId: stub
      });
      return { answered, status, headers, body };
    }
    const owner = await call(async () => OWNER);
    assert.equal(owner.status, 200);
    assert.deepEqual(JSON.parse(owner.body), { admin: true });
    assert.match(owner.headers["Cache-Control"], /no-store, private/);
    assert.match(owner.headers["X-Robots-Tag"], /noindex/);
    assert.equal((await call(async () => "99999999-2222-4333-8444-555555555555")).status, 404, "otra cuenta");
    assert.equal((await call(async () => null)).status, 404, "token inválido");
    assert.equal((await call(async () => { throw new Error("supabase caído"); })).status, 404, "error de Supabase");
    assert.equal((await call(async () => OWNER, "")).status, 404, "sin sesión");
  } finally {
    for (const [key, value] of Object.entries(previous)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
});
