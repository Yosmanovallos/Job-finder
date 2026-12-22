import "./require-isolated-database.js";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { pool } from "../src/db/client.js";
import { listAnsweredQuestions, setFeedbackReply } from "../src/db/site-feedback-repository.js";
import { listClients, updateClient } from "../src/partner-api/clients.js";
import { SELF_SERVICE_KEYS_PER_DAY, SELF_SERVICE_TRIALS_PER_DAY } from "../src/partner-api/config.js";
import { closePartnerPool } from "../src/partner-api/db.js";
import { RequestCounter } from "../src/partner-api/metering.js";
import { PLANS } from "../src/partner-api/plans.js";
import { fakeToken, fakeUserId } from "./fake-supabase.js";

// /api/me/api: what a registered user can do with the partner API, on the
// real server. Runs after validate-partner-api-http.ts, on its database.

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const ORIGIN = `http://127.0.0.1:${process.env.TEST_HTTP_PORT}`;
const PREVIEW = "p".repeat(40);
const ANA = "ana@example.com";
const LUIS = "luis@example.com";
const ok = (message: string) => console.log(`✅ ${message}`);
type Json = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

async function withServer(env: Record<string, string>, fn: () => Promise<void>): Promise<void> {
  const server = spawn(process.execPath, [...process.execArgv, "--import", pathToFileURL(path.join(root, "tests", "fake-supabase-fetch.ts")).href, path.join(root, "src", "server.ts")], {
    cwd: process.cwd(),
    stdio: ["ignore", "ignore", "inherit"],
    env: { ...process.env, PORT: String(process.env.TEST_HTTP_PORT), PARTNER_API_ENABLED: "", ADMIN_PREVIEW_TOKEN: PREVIEW, MARKET_REPORTS_DIR: path.join(root, "data", "market-reports"), ...env }
  });
  try {
    for (let attempt = 0; ; attempt++) {
      if (server.exitCode !== null || attempt > 120) throw new Error("El servidor no respondió.");
      if (await fetch(`${ORIGIN}/api/health`).then((res) => res.ok, () => false)) break;
      await new Promise((resolve) => setTimeout(resolve, 250));
    }
    await fn();
  } finally {
    if (server.exitCode === null) {
      const gone = new Promise((resolve) => server.once("exit", resolve));
      server.kill("SIGTERM");
      await gone;
    }
  }
}

async function me(email: string | null, body?: unknown): Promise<{ status: number; body: Json }> {
  const res = await fetch(`${ORIGIN}/api/me/api`, {
    method: body === undefined ? "GET" : "POST",
    headers: { "Content-Type": "application/json", ...(email ? { Authorization: `Bearer ${fakeToken(email)}` } : {}) },
    body: body === undefined ? undefined : typeof body === "string" ? body : JSON.stringify(body)
  });
  assert.equal(res.headers.get("cache-control"), "private, no-store");
  return { status: res.status, body: (await res.json()) as Json };
}
const partner = async (route: string, key: string) => {
  const res = await fetch(`${ORIGIN}/partner/v1${route}`, { headers: { Authorization: `Bearer ${key}` } });
  return { status: res.status, body: (await res.json()) as Json };
};
async function refused(email: string, body: unknown, message: RegExp): Promise<void> {
  const res = await me(email, body);
  assert.equal(res.status, 400, JSON.stringify(res.body));
  assert.match(res.body.error, message);
}

async function main() {
  console.log("\n🧪 SUITE: la API en Mi cuenta\n");
  const schema = fs.readFileSync(path.join(root, "src/db/schema.sql"), "utf8");
  await pool.query(/-- BEGIN site-feedback\r?\n([\s\S]*?)-- END site-feedback/.exec(schema)![1]!);
  const on = { PARTNER_API_ENABLED: "true" };

  await withServer({}, async () => {
    assert.equal((await me(null)).status, 401);
    assert.deepEqual((await me(ANA)).body, { enabled: false }, "apagada: la cuenta no muestra la sección");
    assert.equal((await me(ANA, { action: "create-key", label: "x" })).status, 503);
  });
  ok("Apagada: la sección no existe para nadie.");

  await withServer(on, async () => {
    assert.equal((await me(null)).status, 401);
    assert.equal((await me(null, { action: "create-key", label: "x" })).status, 401);
    const start = (await me(ANA)).body;
    assert.equal(start.enabled, true);
    assert.equal(start.account, null, "mirar la sección no activa la prueba");
    assert.equal((await partner("/jobs", start.test_key)).status, 200);
    assert.doesNotMatch(JSON.stringify(start), /precio|price|COP/i, "sin precios");
    await refused(ANA, { action: "create-key", label: " " }, /nombre/);
    assert.equal((await me(ANA)).body.account, null, "un error no gasta la prueba");
    assert.equal((await me(ANA, "{mal")).status, 400);
    assert.equal((await me(ANA, "null")).status, 400);
    assert.equal((await me(ANA, { action: "otra" })).status, 400);
    assert.equal((await me(ANA, { action: "contact", message: "x".repeat(9000) })).status, 413);

    // Two clicks at once: one trial and one token.
    const both = await Promise.all([1, 2].map(() => me(ANA, { action: "create-key", label: "Mi servidor" })));
    assert.deepEqual(both.map((res) => res.status).sort(), [201, 400]);
    const created = both.find((res) => res.status === 201)!.body;
    assert.match(created.key, /^bt_live_/);
    assert.equal((await partner("/jobs?limit=1", created.key)).status, 200, "funciona al momento");
    const mine = (await me(ANA)).body;
    assert.equal(mine.account.plan, "prueba");
    assert.equal(mine.account.usage.vacancies, 1);
    assert.equal(mine.account.keys.length, 1);
    assert.ok(!JSON.stringify(mine).includes(created.key), "el token completo no vuelve a salir");
    assert.ok(!("notes" in mine.account), "las notas del dueño no se muestran");
    const daysLeft = (Date.parse(mine.account.ends_at) - Date.now()) / 86_400_000;
    assert.ok(daysLeft > 13.9 && daysLeft <= 14);
    ok("Crear el token activa una sola prueba y se muestra una vez.");

    // Another user sees and touches only their own.
    assert.equal((await me(LUIS)).body.account, null);
    await refused(LUIS, { action: "revoke-key", key: created.id }, /no existe/);
    await refused(LUIS, { action: "revoke-key", key: "1" }, /inválido/);
    assert.equal((await partner("/status", created.key)).status, 200);
    await refused(ANA, { action: "create-key", label: "Otro" }, /1 de 1/);
    assert.equal((await me(ANA, { action: "revoke-key", key: created.id })).status, 200);
    assert.equal((await partner("/status", created.key)).status, 401, "deja de servir al momento");
    ok("Cada usuario ve y revoca solo lo suyo.");

    // Rotating does not restart the trial, and cannot be done without end.
    const again = await me(ANA, { action: "create-key", label: "Nuevo" });
    assert.equal(again.status, 201);
    const after = (await me(ANA)).body.account;
    assert.equal(after.ends_at, mine.account.ends_at);
    assert.equal(after.usage.vacancies, 1, "el consumo sigue");
    let last = again.body;
    for (let i = 2; i < SELF_SERVICE_KEYS_PER_DAY; i++) {
      await me(ANA, { action: "revoke-key", key: last.id });
      last = (await me(ANA, { action: "create-key", label: `n${i}` })).body;
    }
    await me(ANA, { action: "revoke-key", key: last.id });
    await refused(ANA, { action: "create-key", label: "uno más" }, /muchos tokens hoy/);

    // The owner changes the plan; the user sees it and never sets it.
    const client = (await listClients()).find((item) => item.self_service && item.name.includes(ANA))!;
    await updateClient(client.id, { plan: "pro" });
    await pool.query("UPDATE partner_api_keys SET created_at = NOW() - INTERVAL '2 days' WHERE client_id = $1", [client.id]);
    const upgraded = (await me(ANA)).body.account;
    assert.deepEqual([upgraded.plan, upgraded.limits.max_keys, upgraded.ends_at], ["pro", 3, null]);
    const live = await me(ANA, { action: "create-key", label: "Pro", plan: "empresa" });
    assert.equal(live.status, 201);
    assert.equal((await me(ANA)).body.account.plan, "pro");
    await updateClient(client.id, { status: "suspended" });
    assert.equal((await me(ANA)).body.account.status, "suspended");
    await refused(ANA, { action: "create-key", label: "x" }, /suspendido/);
    await updateClient(client.id, { status: "active" });
    await pool.query("UPDATE partner_clients SET ends_at = NOW() - INTERVAL '1 hour' WHERE id = $1", [client.id]);
    assert.equal((await me(ANA)).body.account.status, "expired");
    await refused(ANA, { action: "create-key", label: "x" }, /terminó/);
    ok("La prueba no se reinicia y solo el dueño cambia el plan.");

    // Contact: to the owner's panel, answered in «Mensajes», never public.
    await refused(LUIS, { action: "contact", message: "hola" }, /un poco más/);
    await refused(LUIS, { action: "contact", plan: "gratis", message: "Quiero usar la API en mi empresa." }, /plan de la lista/);
    assert.equal((await me(LUIS, { action: "contact", plan: "pro", company: "Demo SAS", message: "Quiero usar la API en mi empresa." })).status, 201);
    const panel = (await (await fetch(`${ORIGIN}/api/panel/partner`, { headers: { Authorization: `Bearer preview:${PREVIEW}` } })).json()) as Json;
    const request = panel.data.requests[0];
    assert.equal(request.email, LUIS);
    assert.match(request.message, /Plan: Pro\nEmpresa: Demo SAS\n\nQuiero usar/);
    await setFeedbackReply(request.id, "Hola, hablemos.", true);
    assert.ok(!(await listAnsweredQuestions()).some((item) => item.id === request.id), "nunca sale en /opiniones");
    const inbox = (await (await fetch(`${ORIGIN}/api/me/feedback`, { headers: { Authorization: `Bearer ${fakeToken(LUIS)}` } })).json()) as Json;
    assert.equal(inbox.messages[0].teamReply, "Hola, hablemos.");
    for (let i = 0; i < 4; i++) assert.equal((await me(LUIS, { action: "contact", message: `Mensaje número ${i} de prueba` })).status, 201);
    await refused(LUIS, { action: "contact", message: "Un mensaje de más hoy" }, /varios mensajes/);
    ok("El mensaje llega al panel y la respuesta a «Mensajes», nunca a la página pública.");

    // Deleting the account stops its token.
    await updateClient(client.id, { ends_on: null });
    assert.equal((await partner("/status", live.body.key)).status, 200);
    await pool.query("DELETE FROM users WHERE id = $1", [fakeUserId(ANA)]);
    assert.ok(!(await listClients()).some((item) => item.id === client.id));

    // The day's trials are limited for everybody together.
    await pool.query(
      `WITH u AS (INSERT INTO users (id, email) SELECT gen_random_uuid(), 'zz' || i || '@example.com' FROM generate_series(1, $1::int) i RETURNING id, email)
       INSERT INTO partner_clients (name, plan, user_id) SELECT email, 'prueba', id FROM u`,
      [SELF_SERVICE_TRIALS_PER_DAY]
    );
    await refused(LUIS, { action: "create-key", label: "x" }, /todas las pruebas/);
    await pool.query("DELETE FROM users WHERE email LIKE 'zz%'");
    // Usage of a deleted client does not hold back the others.
    const keep = Number((await pool.query("INSERT INTO partner_clients (name, plan) VALUES ('Sigue', 'pro') RETURNING id")).rows[0].id);
    const counter = new RequestCounter();
    await counter.count(client.id, 1, PLANS.pro);
    await counter.count(keep, 1, PLANS.pro);
    await counter.flush();
    assert.equal((await listClients()).find((item) => item.id === keep)!.usage.requests_today, 1);

    // The owner gives a plan to someone who only sent a message.
    const activate = async (body: Json) => {
      const res = await fetch(`${ORIGIN}/api/panel/partner`, {
        method: "POST",
        headers: { Authorization: `Bearer preview:${PREVIEW}`, "Content-Type": "application/json" },
        body: JSON.stringify({ action: "activate-request", ...body })
      });
      return { status: res.status, body: (await res.json()) as Json };
    };
    assert.equal(request.client_plan, null);
    assert.equal((await activate({ request: request.id, plan: "gratis" })).status, 400);
    assert.equal((await activate({ request: "nada", plan: "pro" })).status, 400);
    assert.equal((await activate({ request: request.id, plan: "pro" })).status, 200);
    const given = (await me(LUIS)).body.account;
    assert.deepEqual([given.plan, given.ends_at, given.keys.length], ["pro", null, 0]);
    const paid = await me(LUIS, { action: "create-key", label: "Producción" });
    assert.equal((await partner("/status", paid.body.key)).status, 200);
    assert.match((await activate({ request: request.id, plan: "empresa" })).body.error, /ya tiene acceso/);
    await pool.query("DELETE FROM partner_clients WHERE user_id = $1", [fakeUserId(LUIS)]);
    ok("Quien solo escribió recibe su plan y crea su propio token.");

    // A name already taken by one of the owner's clients does not block anyone.
    await pool.query("INSERT INTO partner_clients (name, plan) VALUES ($1, 'pro')", [`luis · ${LUIS}`]);
    assert.equal((await me(LUIS, { action: "create-key", label: "x" })).status, 201);
  });
  await withServer(on, async () => assert.equal((await fetch(`${ORIGIN}/partner/v1/status`, { headers: { Authorization: `Bearer bt_live_${"b".repeat(43)}` } })).status, 401));
  ok("Al borrar la cuenta se borra su acceso; las pruebas del día tienen tope.");

  await pool.query("ALTER TABLE partner_clients RENAME TO partner_clients_off");
  await withServer(on, async () => {
    assert.deepEqual((await me(LUIS)).body, { enabled: false }, "sin tablas no se muestra");
    assert.equal((await me(LUIS, { action: "create-key", label: "x" })).status, 503);
  });
  await pool.query("ALTER TABLE partner_clients_off RENAME TO partner_clients");
  ok("Sin tablas, la cuenta sigue sana y sin la sección.");
  console.log("\n🎉 La API en Mi cuenta: todo pasó.\n");
}

try {
  await main();
} finally {
  await closePartnerPool();
  await pool.end();
}
