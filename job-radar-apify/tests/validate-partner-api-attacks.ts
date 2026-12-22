import "./require-isolated-database.js";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import net from "node:net";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { pool } from "../src/db/client.js";
import { createClient, issueKey } from "../src/partner-api/clients.js";
import { ANONYMOUS_REQUESTS_PER_MINUTE, AUTH_FAILURE_LIMIT, KEY_LIST_MS, RESPONSE_MAX_MS, SELF_SERVICE_REQUESTS_PER_MINUTE, SELF_SERVICE_TRIALS_PER_IP } from "../src/partner-api/config.js";
import { closePartnerPool } from "../src/partner-api/db.js";
import { SANDBOX_KEY } from "../src/partner-api/keys.js";
import { refreshPartnerData } from "../src/partner-api/refresh.js";
import { fakeToken } from "./fake-supabase.js";

// Mass requests and hostile input against the real server. What must hold:
// the site keeps answering, paying clients keep working and nothing leaks.

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const PORT = Number(process.env.TEST_HTTP_PORT);
const ORIGIN = `http://127.0.0.1:${PORT}`;
const ok = (message: string) => console.log(`✅ ${message}`);
type Json = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
type Answer = { status: number; code: string; text: string };

/** The edge sets this header in production; here it gives each attacker an IP. */
const from = (ip: string, key?: string) => ({ headers: { "cf-connecting-ip": ip, ...(key ? { Authorization: `Bearer ${key}` } : {}) } });
let resets = 0;
async function ask(route: string, init: RequestInit): Promise<Answer> {
  const read = async () => {
    const res = await fetch(ORIGIN + route, init);
    return { res, text: await res.text() };
  };
  // Hundreds of kept-alive sockets: fetch may pick one the server just closed.
  // One retry; a server that is really down still fails.
  const { res, text } = await read().catch(() => {
    resets += 1;
    return read();
  });
  let code = "";
  if (res.status >= 400) code = ((JSON.parse(text) as Json).error?.code as string) ?? "";
  return { status: res.status, code, text };
}
const many = (count: number, send: (i: number) => Promise<Answer>) => Promise.all(Array.from({ length: count }, (_, i) => send(i)));
const tally = (answers: Answer[]) => answers.reduce<Record<string, number>>((sum, { status }) => ({ ...sum, [status]: (sum[status] ?? 0) + 1 }), {});
const inventedKey = () => `bt_live_${randomBytes(32).toString("base64url")}`;

/** The site answers quickly while `attack` runs. */
async function siteHolds(name: string, attack: Promise<Answer[]>): Promise<Answer[]> {
  let running = true;
  let watched = 0;
  let slowest = 0;
  const watch = (async () => {
    while (running) {
      const started = Date.now();
      assert.equal((await ask("/api/jobs?country=CO&limit=5", from(`203.0.113.${100 + (watched++ % 100)}`))).status, 200, `${name}: el sitio responde`);
      slowest = Math.max(slowest, Date.now() - started);
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
  })();
  const answers = await attack;
  running = false;
  await watch;
  assert.ok(slowest < 3_000, `${name}: el sitio tardó ${slowest} ms`);
  assert.ok(answers.every(({ status }) => status !== 500), `${name}: ningún error interno`);
  ok(`${name}. Respuestas ${JSON.stringify(tally(answers))}; lo más lento del sitio: ${slowest} ms.`);
  return answers;
}

async function newClient(name: string, plan: string, overrides: Record<string, number> = {}): Promise<string> {
  return (await issueKey(await createClient({ name, plan, overrides }), { label: "x" })).key;
}

async function attacks() {
  const pro = await newClient("Ataque Pro", "pro");
  const fast = await newClient("Ataque Pro rápido", "pro", { requests_per_second: 50 });
  assert.equal((await ask("/partner/v1/status", from("198.51.100.1", pro))).status, 200);

  const docs = await siteHolds("600 pedidos de documentación desde una IP", many(600, () => ask("/partner/docs", from("203.0.113.1"))));
  assert.equal(docs.filter(({ status }) => status === 200).length, ANONYMOUS_REQUESTS_PER_MINUTE);
  assert.equal((await ask("/partner/docs", from("203.0.113.2"))).status, 200, "otra IP sigue entrando");
  assert.equal((await ask("/partner/v1/status", from("203.0.113.1", pro))).status, 200, "un cliente real en esa IP también");

  const guesses = await siteHolds("400 claves inventadas a la vez desde una IP", many(400, () => ask("/partner/v1/jobs", from("203.0.113.3", inventedKey()))));
  assert.ok(guesses.filter(({ status }) => status === 401).length <= AUTH_FAILURE_LIMIT, "solo las primeras llegan a la base");
  await siteHolds("300 claves inventadas desde 300 IP", (async () => {
    const attack = many(300, (i) => ask("/partner/v1/jobs", from(`198.18.${i >> 8}.${i & 255}`, inventedKey())));
    for (let i = 0; i < 5; i++) assert.equal((await ask("/partner/v1/status", from("198.51.100.1", fast))).status, 200, "el cliente que paga entra");
    return attack;
  })());

  await siteHolds("600 pedidos sin clave a rutas inventadas", many(600, (i) => ask(`/partner/v1/x${i}`, from("203.0.113.4"))));
  const demo = await siteHolds("300 pedidos con la clave pública", many(300, () => ask("/partner/v1/jobs", from("203.0.113.5", SANDBOX_KEY))));
  assert.equal(demo.filter(({ status }) => status === 200).length, 30);

  // Forty free trials at once, while a paying client works.
  const trials: string[] = [];
  for (let i = 0; i < 40; i++) trials.push(await newClient(`Ataque prueba ${i}`, "prueba"));
  const slow = await newClient("Ataque lento", "basico");
  // Keys made in another process are seen when the list is read again.
  await new Promise((resolve) => setTimeout(resolve, KEY_LIST_MS + 100));
  const crowd = await siteHolds("40 cuentas de prueba a la vez", (async () => {
    const attack = many(40, (i) => ask("/partner/v1/jobs?limit=200", from(`198.19.0.${i}`, trials[i])));
    for (let i = 0; i < 6; i++) assert.equal((await ask("/partner/v1/jobs?limit=50", from("198.51.100.1", fast))).status, 200, "el cliente que paga no espera turno detrás de ellas");
    return attack;
  })());
  assert.ok(crowd.some(({ status }) => status === 200) && crowd.every(({ status }) => status === 200 || status === 503));

  // A client that asks for a big page and does not read it.
  // Windows takes the whole answer into memory at once, so this needs Linux;
  // validate-partner-api.test.ts covers the same rule everywhere.
  if (process.platform !== "win32") {
    const stalled = net.connect({ port: PORT, host: "127.0.0.1" });
    stalled.on("error", () => undefined);
    stalled.pause();
    stalled.write(`GET /partner/v1/jobs?limit=500 HTTP/1.1\r\nHost: x\r\nAuthorization: Bearer ${slow}\r\n\r\n`);
    await new Promise((resolve) => setTimeout(resolve, 2_000));
    const second = net.connect({ port: PORT, host: "127.0.0.1" });
    second.on("error", () => undefined);
    second.pause();
    second.write(`GET /partner/v1/jobs?limit=500 HTTP/1.1\r\nHost: x\r\nAuthorization: Bearer ${slow}\r\n\r\n`);
    await new Promise((resolve) => setTimeout(resolve, 2_000));
    assert.equal((await ask("/partner/v1/status", from("198.51.100.9", slow))).code, "too_many_concurrent_requests", "lo no leído ocupa su propio lugar");
    assert.equal((await ask("/partner/v1/jobs?limit=50", from("198.51.100.1", fast))).status, 200, "los demás siguen");
    await new Promise((resolve) => setTimeout(resolve, RESPONSE_MAX_MS));
    assert.equal((await ask("/partner/v1/status", from("198.51.100.9", slow))).status, 200, "y se corta solo");
    stalled.destroy();
    second.destroy();
    ok("Quien no lee sus respuestas solo se bloquea a sí mismo y se corta a los 30 segundos.");
  }

  // Hostile input never reaches SQL, files or another client's data.
  const cursor = (...parts: unknown[]) => Buffer.from(JSON.stringify(parts)).toString("base64url");
  const real = JSON.parse(Buffer.from(JSON.parse((await ask("/partner/v1/jobs?limit=1", from("198.51.100.1", fast))).text).meta.next_cursor, "base64url").toString("utf8")) as unknown[];
  const hostile = [
    "/jobs?q=%27%20OR%201%3D1%20--", "/jobs?company_id=x%27%3BDROP%20TABLE%20jobs%3B--", "/jobs?source=%27%7C%7Cpg_sleep(5)%7C%7C%27", "/jobs?city=%27%20OR%20%271%27%3D%271",
    "/jobs?q=%25%25%25_%5C", "/jobs?limit=-1", "/jobs?limit=99999", "/jobs?limit=1e9", "/jobs?q=%00", `/jobs?q=${"a".repeat(3_000)}`, "/jobs?__proto__=1", "/jobs?constructor=1",
    "/jobs/..%2F..%2F.env", "/jobs/%27", "/jobs/%E0%A4%A", "/companies/..%2F..%2Fetc%2Fpasswd", "/companies/%3Cscript%3E", "/exports/jobs?country=..%2F",
    "/jobs?cursor=x", `/jobs?cursor=${cursor("jobs", real[1], Number.MAX_SAFE_INTEGER, Number.MAX_SAFE_INTEGER)}`, `/jobs?cursor=${cursor("jobs", real[1], 1, 1e15)}`,
    `/jobs?cursor=${cursor("changes", real[1], 1, 1)}`, `/changes?cursor=${cursor("changes", real[1], Number.MAX_SAFE_INTEGER)}`
  ];
  for (const route of hostile) {
    let answer = await ask(`/partner/v1${route}`, from("198.51.100.1", fast));
    while (answer.code === "rate_limit_exceeded") {
      await new Promise((resolve) => setTimeout(resolve, 250));
      answer = await ask(`/partner/v1${route}`, from("198.51.100.1", fast));
    }
    assert.ok([200, 400, 404, 410].includes(answer.status), `${route.slice(0, 80)}: ${answer.status} ${answer.text.slice(0, 200)}`);
    assert.doesNotMatch(answer.text, /syntax error|SELECT |node_modules|ECONN|pg_|at Object/i, "sin detalles internos");
  }
  assert.ok((await pool.query("SELECT 1 FROM jobs LIMIT 1")).rowCount, "las vacantes siguen ahí");
  ok(`${hostile.length} entradas maliciosas (inyección, rutas, cursores falsos): rechazadas sin error interno ni detalles.`);

  // The account route.
  const me = (email: string, ip: string, body?: unknown) =>
    ask("/api/me/api", { method: body ? "POST" : "GET", body: body ? JSON.stringify(body) : undefined, headers: { ...from(ip).headers, Authorization: `Bearer ${fakeToken(email)}` } }).then((answer) => ({ ...answer, error: String((JSON.parse(answer.text) as Json).error ?? "") }));
  await pool.query("DELETE FROM partner_clients WHERE user_id IS NOT NULL");
  for (let i = 0; i < SELF_SERVICE_TRIALS_PER_IP; i++) assert.equal((await me(`granja${i}@example.com`, "203.0.113.50", { action: "create-key", label: "x" })).status, 201);
  assert.match((await me("granja9@example.com", "203.0.113.50", { action: "create-key", label: "x" })).error, /desde tu red/);
  assert.equal((await me("vecino@example.com", "203.0.113.51", { action: "create-key", label: "x" })).status, 201);
  const spam = await many(SELF_SERVICE_REQUESTS_PER_MINUTE + 30, (i) => me("insistente@example.com", `198.18.200.${i}`));
  assert.equal(spam.filter(({ status }) => status === 429).length, 30, "el límite es por cuenta aunque cambie de IP");
  for (const token of ["", "x", "a.b.c", `${fakeToken("x@example.com").split(".")[0]}..`]) {
    assert.equal((await fetch(`${ORIGIN}/api/me/api`, { headers: { ...from("203.0.113.60").headers, Authorization: `Bearer ${token}` } })).status, 401);
    assert.notEqual((await fetch(`${ORIGIN}/api/panel/partner`, { headers: { ...from("203.0.113.60").headers, Authorization: `Bearer ${token}` } })).status, 200);
  }
  assert.notEqual((await ask("/api/panel/partner", { ...from("203.0.113.61", pro) })).status, 200, "una clave de cliente no abre el panel");
  assert.notEqual((await ask("/api/panel/partner", { ...from("203.0.113.61", fakeToken("ana@example.com")) })).status, 200, "ni una cuenta normal");
  ok("Cuentas en serie, sesiones falsas y accesos al panel: frenados.");
}

async function main() {
  console.log("\n🧪 SUITE: ataques y peticiones masivas\n");
  await pool.query(
    `INSERT INTO jobs (url_hash, title, company, location, country, url, source, sources, description, published_at)
     SELECT md5('zzataque' || i), 'Analista ataque ' || i, 'Ataque Empresa ' || i, 'Cali, Colombia', 'CO', 'https://example.com/zzataque' || i, 'Elempleo', '["Elempleo"]', repeat('Texto largo de la vacante. ', 600), NOW() - INTERVAL '10 minutes'
     FROM generate_series(1, 520) i`
  );
  const db = await pool.connect();
  try {
    await refreshPartnerData(db, { allowDrop: true, forceDaily: true });
  } finally {
    db.release();
  }
  const server = spawn(process.execPath, [...process.execArgv, "--import", pathToFileURL(path.join(root, "tests", "fake-supabase-fetch.ts")).href, path.join(root, "src", "server.ts")], {
    cwd: process.cwd(),
    stdio: ["ignore", "ignore", "inherit"],
    env: { ...process.env, PORT: String(PORT), PARTNER_API_ENABLED: "true", MARKET_REPORTS_DIR: path.join(root, "data", "market-reports") }
  });
  try {
    for (let attempt = 0; ; attempt++) {
      if (server.exitCode !== null || attempt > 120) throw new Error("El servidor no respondió.");
      if (await fetch(`${ORIGIN}/api/health`).then((res) => res.ok, () => false)) break;
      await new Promise((resolve) => setTimeout(resolve, 250));
    }
    await attacks();
    assert.equal(server.exitCode, null, "el servidor sigue en pie");
    assert.ok(resets <= 5, `${resets} conexiones cortadas`);
    console.log(`Conexiones repetidas por el cliente: ${resets}.`);
  } finally {
    if (server.exitCode === null) {
      const gone = new Promise((resolve) => server.once("exit", resolve));
      server.kill("SIGTERM");
      await gone;
    }
  }
  console.log("\n🎉 Ataques: todo pasó.\n");
}

try {
  await main();
} finally {
  await closePartnerPool();
  await pool.end();
}
