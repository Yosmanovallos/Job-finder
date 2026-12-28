import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { test } from "node:test";
import { parseOpinionBody, parseReplyBody } from "../src/server/routes/admin-panel.js";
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

test("the panel reads only, except the owner's reply to a report, and stays out of public surfaces", () => {
  const repo = read("src/db/admin-panel-repository.ts");
  assert.match(repo, /BEGIN READ ONLY/);
  assert.doesNotMatch(repo, /\b(INSERT|UPDATE|DELETE|TRUNCATE|ALTER|DROP)\b/, "no write statement in the panel's queries");
  const route = read("src/server/routes/admin-panel.ts");
  // The only writes (owner decisions 2026-12-16/17), both on site_feedback:
  // the reply to a report and publishing/rejecting an opinion.
  assert.equal((route.match(/method === "POST"/g) || []).length, 1, "a single POST check");
  assert.match(route, /const isWrite = method === "POST" && WRITE_PATHS\.has\(pathname\);/);
  assert.match(route, /const WRITE_PATHS = new Set\(\[REPLY_PATH, OPINION_PATH, PARTNER_PATH\]\);/);
  assert.match(route, /const REPLY_PATH = "\/api\/panel\/feedback-reply";/);
  assert.match(route, /const OPINION_PATH = "\/api\/panel\/opinion-decision";/);
  assert.doesNotMatch(route, /method === "PUT"|method === "DELETE"|method === "PATCH"/);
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

test("channels: same classifier as the signups report, folded into readable names, nothing dropped", async () => {
  const { channelLabel, groupChannels } = await import("../src/lib/admin-channels.js");
  const row = (o: Partial<{ path: string | null; referrer_host: string | null; utm_source: string | null; utm_medium: string | null }>) => ({
    path: "/empleos/x",
    referrer_host: null,
    utm_source: null,
    utm_medium: null,
    ...o
  });
  assert.equal(channelLabel(row({ utm_source: "google_jobs_apply" })), "Google Empleos");
  for (const host of ["google.com", "www.google.com", "google.com.co", "com.google.android.googlequicksearchbox"]) {
    assert.equal(channelLabel(row({ referrer_host: host })), "Google (búsqueda)", host);
  }
  assert.equal(channelLabel(row({ referrer_host: "chatgpt.com" })), "ChatGPT");
  assert.equal(channelLabel(row({ utm_source: "chatgpt.com" })), "ChatGPT");
  assert.equal(channelLabel(row({ utm_source: "openai" })), "ChatGPT");
  assert.equal(channelLabel(row({ referrer_host: "gemini.google.com" })), "Otra IA (Gemini, Perplexity, Copilot)");
  assert.equal(channelLabel(row({})), "Directo o app (sin sitio de origen)");
  assert.equal(channelLabel(row({ referrer_host: "www.jobleads.com" })), "jobleads.com");
  assert.equal(channelLabel(row({ path: null })), null, "no first touch = Sin dato");

  // 30 distinct hosts: every account is still counted (the old panel cut at 12 rows).
  const rows = [
    ...Array.from({ length: 30 }, (_, i) => row({ referrer_host: `site${i}.example.com` })),
    row({ referrer_host: "google.com" }),
    row({ referrer_host: "www.google.com" }),
    row({ path: null })
  ];
  const grouped = groupChannels(rows);
  assert.equal(grouped.unknown, 1);
  assert.equal(grouped.channels.reduce((sum, c) => sum + c.users, 0) + grouped.unknown, rows.length);
  assert.deepEqual(grouped.channels[0], { label: "Google (búsqueda)", users: 2 });
});

test("traffic history: months in order, real readings only, sources kept apart", async () => {
  const { TRAFFIC_HISTORY } = await import("../src/lib/traffic-history.js");
  const months = TRAFFIC_HISTORY.months.map((m) => m.month);
  assert.deepEqual([...months].sort(), months, "oldest first");
  assert.equal(new Set(months).size, months.length, "one row per month");
  for (const m of TRAFFIC_HISTORY.months) {
    assert.match(m.month, /^\d{4}-(0[1-9]|1[0-2])$/);
    for (const v of [m.gscClicks, m.gscImpressions, m.ga4Sessions, m.ga4ApplyClicks]) {
      assert.ok(v === null || (Number.isInteger(v) && v >= 0), `${m.month}: entero o sin medir`);
    }
    if (m.gscClicks !== null && m.gscImpressions !== null) assert.ok(m.gscClicks <= m.gscImpressions, "clics ≤ impresiones");
    // GA4 outbound_apply did not exist before its first day: those months must say «sin medir», never 0.
    if (`${m.month}-31` < TRAFFIC_HISTORY.ga4ApplyFirstDay) assert.equal(m.ga4ApplyClicks, null, m.month);
  }
  // The Search Console screen showed 4.28 mil clicks and 118 mil impressions in total.
  const sum = (k: "gscClicks" | "gscImpressions") => TRAFFIC_HISTORY.months.reduce((s, m) => s + (m[k] ?? 0), 0);
  assert.equal(sum("gscClicks"), 4279);
  assert.equal(Math.round(sum("gscImpressions") / 1000), 118);
  // GA4 Eventos, 1 jul–5 dic 2026, filtered to outbound_apply: 4.546.
  assert.equal(TRAFFIC_HISTORY.months.reduce((s, m) => s + (m.ga4ApplyClicks ?? 0), 0), 4546);
});

test("Google parsers: zero-filled days, GA4 monthly sessions as GA4 gives them, errors without secrets", async () => {
  const m = await import("../src/lib/measurement-sync.js");
  const gsc = { rows: [{ keys: ["2026-12-01"], clicks: 156, impressions: 4763 }, { keys: ["2026-12-03"], clicks: 135.0, impressions: 3914 }] };
  const rows = m.parseGscDaily(gsc, "2026-12-01", "2026-12-03");
  assert.equal(rows.length, 6, "3 días x 2 métricas");
  assert.deepEqual(rows.filter((r) => r.period === "2026-12-02").map((r) => r.value), [0, 0], "día sin filas = 0 dentro del rango respondido");
  assert.equal(m.lastGscDay(gsc), "2026-12-03");
  assert.equal(m.lastGscDay({}), null);

  const events = {
    rows: [
      { dimensionValues: [{ value: "20261205" }, { value: "outbound_apply" }], metricValues: [{ value: "33" }] },
      { dimensionValues: [{ value: "20261205" }, { value: "view_job" }], metricValues: [{ value: "133" }] },
      { dimensionValues: [{ value: "20261205" }, { value: "page_view" }], metricValues: [{ value: "999" }] }
    ]
  };
  const ev = m.parseGa4DailyEvents(events, "2026-12-05", "2026-12-06");
  const get = (day: string, metric: string) => ev.find((r) => r.period === day && r.metric === metric)?.value;
  assert.equal(get("2026-12-05", "outbound_apply"), 33);
  assert.equal(get("2026-12-05", "select_job"), 0);
  assert.equal(get("2026-12-06", "view_job"), 0);
  assert.ok(!ev.some((r) => r.metric === "page_view"), "solo los eventos comparados");

  // People who clicked «postular»: per day, zero-filled inside the range, never summed into the monthly table.
  const usersBody = m.ga4DailyApplyUsersBody("2026-12-05", "2026-12-06") as { metrics: { name: string }[]; dimensionFilter: { filter: { stringFilter: { value: string } } } };
  assert.equal(usersBody.metrics[0].name, "totalUsers");
  assert.equal(usersBody.dimensionFilter.filter.stringFilter.value, "outbound_apply");
  assert.deepEqual(
    m.parseGa4DailyApplyUsers({ rows: [{ dimensionValues: [{ value: "20261205" }], metricValues: [{ value: "9" }] }, { dimensionValues: [{ value: "x" }], metricValues: [{ value: "5" }] }] }, "2026-12-05", "2026-12-06").map((r) => [r.period, r.metric, r.value]),
    [["2026-12-05", "outbound_apply_users", 9], ["2026-12-06", "outbound_apply_users", 0]]
  );
  assert.match(read("src/db/admin-panel-repository.ts"), /IN \(\('gsc', 'clicks'\), \('gsc', 'impressions'\), \('ga4', 'outbound_apply'\)\)\)/, "personas nunca se suman al mes");
  assert.match(read("src/sections/AdminPanel.tsx"), /d\.serverApply < d\.ga4ApplyUsers/, "⚠ solo contra personas, no contra clics repetidos");

  const sessions = m.parseGa4MonthlySessions({ rows: [{ dimensionValues: [{ value: "202611" }], metricValues: [{ value: "7096" }] }, { dimensionValues: [{ value: "bad" }], metricValues: [{ value: "1" }] }] });
  assert.deepEqual(sessions, [{ periodType: "month", period: "2026-11-01", source: "ga4", metric: "sessions", value: 7096 }]);

  const err = m.googleErrorSummary(403, JSON.stringify({ error: { message: "Google Analytics Data API has not been used" } }));
  assert.equal(err, "HTTP 403: Google Analytics Data API has not been used");
  assert.equal(m.googleErrorSummary(500, "<html>"), "HTTP 500");
  assert.deepEqual(m.daysBetween("2026-11-30", "2026-12-02"), ["2026-11-30", "2026-12-01", "2026-12-02"]);
});

test("measurement sync stays out of the web server and writes only on --execute", () => {
  const server = read("src/server.ts") + read("src/server/routes/admin-panel.ts") + read("src/db/admin-panel-repository.ts");
  assert.ok(!server.includes("measurement-repository"), "el servidor web no importa el módulo que escribe");
  assert.ok(!/googleapis\.com/.test(server), "el servidor web nunca llama a Google");
  const script = read("scripts/sync-measurements.ts");
  assert.match(script, /const execute = process\.argv\.includes\("--execute"\)/);
  assert.match(script, /if \(!execute\) \{[\s\S]*?return;/, "sin --execute no escribe");
  assert.match(read("src/db/measurement-repository.ts"), /DO UPDATE SET value = EXCLUDED\.value/, "reemplaza, nunca suma");
  const block = /-- BEGIN measurement-snapshots\r?\n([\s\S]*?)-- END measurement-snapshots/.exec(read("src/db/schema.sql"))?.[1] ?? "";
  assert.match(block, /ENABLE ROW LEVEL SECURITY[\s\S]*REVOKE ALL ON measurement_snapshots FROM anon, authenticated/);
  assert.match(block, /REVOKE ALL ON measurement_sources FROM anon, authenticated/);
  assert.ok(!/ALTER TABLE (?!measurement_)|DROP |DELETE |UPDATE /i.test(block), "solo aditivo");
});

// POST /api/panel/feedback-reply body (the panel's only write).

test("feedback reply body: uuid id and a bounded string only", () => {
  const id = "b93d436f-124b-4cc9-841a-67a48d39f6cc";
  assert.deepEqual(parseReplyBody(JSON.stringify({ id, reply: "Gracias" })), { id, reply: "Gracias", public: false });
  assert.deepEqual(parseReplyBody(JSON.stringify({ id, reply: "" })), { id, reply: "", public: false });
  assert.deepEqual(parseReplyBody(JSON.stringify({ id, reply: "Sí", public: true })), { id, reply: "Sí", public: true });
  assert.ok("error" in parseReplyBody(JSON.stringify({ id, reply: "x", public: "true" })), "public must be a boolean");
  for (const bad of ["{", JSON.stringify({ id: "1 OR 1=1", reply: "x" }), JSON.stringify({ id }), JSON.stringify({ id, reply: 5 }), JSON.stringify({ id, reply: "x".repeat(1001) })]) {
    assert.ok("error" in parseReplyBody(bad), bad);
  }
});

test("opinion decision body: uuid, publish|reject and an optional bounded reply", () => {
  const id = "b93d436f-124b-4cc9-841a-67a48d39f6cc";
  assert.deepEqual(parseOpinionBody(JSON.stringify({ id, decision: "publish" })), { id, decision: "publish", reply: "" });
  assert.deepEqual(parseOpinionBody(JSON.stringify({ id, decision: "reject", reply: "No" })), { id, decision: "reject", reply: "No" });
  for (const bad of ["{", JSON.stringify({ id, decision: "delete" }), JSON.stringify({ id: "x", decision: "publish" }), JSON.stringify({ id, decision: "publish", reply: 3 }), JSON.stringify({ id, decision: "publish", reply: "x".repeat(1001) })]) {
    assert.ok("error" in parseOpinionBody(bad), bad);
  }
});
