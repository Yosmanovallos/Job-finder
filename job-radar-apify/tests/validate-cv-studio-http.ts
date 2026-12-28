import "./require-isolated-database.js";
import assert from "node:assert/strict";
import { spawn, type ChildProcess } from "node:child_process";
import { createHash } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { pdfOf } from "../src/cv-studio/document/pdf.js";
import { sheetFor } from "../src/cv-studio/document/templates.js";
import { extractPdfText } from "../src/cv-studio/cv-file/cv-pdf.js";
import { extractDocxText } from "../src/cv-studio/cv-file/cv-docx.js";
import { pool } from "../src/db/client.js";
import { DEV_PAIRS } from "./fixtures/cv-quality/index.js";

// El recorrido completo contra el servidor real y una base desechable, con un
// modelo de mentira. Prueba la tubería, los pagos y la privacidad; no la
// calidad del texto.

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const PORT = Number(process.env.TEST_HTTP_PORT);
const ORIGIN = `http://127.0.0.1:${PORT}`;
const ok = (message: string) => console.log(`✅ ${message}`);
const D01 = DEV_PAIRS.find((p) => p.id === "D01")!;
const CONTROL = path.join(process.cwd(), "cv-control.json");
const BRIDGE = path.join(process.cwd(), "cv-bridge.json");
const EVENTS = "synthetic-events-secret";
const PRICE = 1_234_500;
type Json = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

const ENV = {
  CV_STUDIO_ENABLED: "true", CV_STUDIO_SECRET: "s".repeat(40), CV_AI_BRIDGE_FILE: BRIDGE, CV_FAKE_CONTROL: CONTROL,
  CV_PASS_PRICE_COP: "12345", CV_PASS_DAYS: "30", CV_PASS_RUNS: "3", CV_FREE_PER_IP_DAY: "50", CV_DAILY_BUDGET_USD: "40",
  WOMPI_PUBLIC_KEY: "pub_test_synthetic", WOMPI_INTEGRITY_SECRET: "synthetic-integrity", WOMPI_EVENTS_SECRET: EVENTS
};
let server: ChildProcess;
async function start(env: Record<string, string> = ENV) {
  server = spawn(process.execPath, [...process.execArgv, "--import", pathToFileURL(path.join(root, "tests/cv-fake-fetch.ts")).href, path.join(root, "src", "server.ts")], { cwd: process.cwd(), stdio: ["ignore", "ignore", "inherit"], env: { ...process.env, PORT: String(PORT), ...env } });
  for (let i = 0; ; i++) {
    if (server.exitCode !== null || i > 120) throw new Error("El servidor no respondió.");
    if (await fetch(`${ORIGIN}/api/health`).then((r) => r.ok, () => false)) return;
    await new Promise((r) => setTimeout(r, 250));
  }
}
async function stop(signal: NodeJS.Signals = "SIGKILL") {
  if (server.exitCode !== null) return;
  const gone = new Promise((r) => server.once("exit", r));
  server.kill(signal);
  await gone;
}
const control = (value: object) => writeFile(CONTROL, JSON.stringify(value));

let ip = 1;
/** Una persona: su cookie y su conexión. */
class Person {
  cookie = "";
  ip = `203.0.113.${ip++}`;
  async call(method: string, route: string, body?: unknown, headers: Record<string, string> = {}): Promise<{ status: number; body: Json; res: Response; raw: Buffer }> {
    const form = body instanceof FormData;
    const res = await fetch(`${ORIGIN}/api/cv${route}`, {
      method, body: body === undefined ? undefined : form ? (body as FormData) : JSON.stringify(body),
      headers: { ...(body !== undefined && !form ? { "Content-Type": "application/json" } : {}), ...(this.cookie ? { Cookie: this.cookie } : {}), "X-Forwarded-For": this.ip, "CF-Connecting-IP": this.ip, ...headers }
    });
    const set = res.headers.get("set-cookie");
    if (set) this.cookie = set.split(";")[0];
    assert.match(res.headers.get("cache-control") ?? "", /no-store/, `${route}: nunca en caché`);
    const raw = Buffer.from(await res.arrayBuffer());
    return { status: res.status, res, raw, body: res.headers.get("content-type")?.includes("application/json") ? JSON.parse(raw.toString() || "{}") : {} };
  }
  start(more: Json = {}) {
    return this.call("POST", "/runs", { cv: D01.cv, job: D01.job, consent: "2026-12", ...more });
  }
  async finish(id: string): Promise<Json> {
    for (let i = 0; i < 160; i++) {
      const { body } = await this.call("GET", `/runs/${id}`);
      if (body.status === "done" || body.status === "failed") return body;
      await new Promise((r) => setTimeout(r, 250));
    }
    throw new Error("No terminó.");
  }
}

function signed(reference: string, status: string, more: Json = {}, secret = EVENTS): Json {
  const transaction = { id: `tx-${reference.slice(-6)}`, status, reference, amount_in_cents: PRICE, currency: "COP", ...more };
  const properties = ["transaction.id", "transaction.status", "transaction.amount_in_cents"];
  const timestamp = 1_800_000_000;
  const checksum = createHash("sha256").update(`${transaction.id}${transaction.status}${transaction.amount_in_cents}${timestamp}${secret}`).digest("hex");
  return { event: "transaction.updated", data: { transaction }, environment: "test", signature: { properties, checksum }, timestamp };
}
const wompi = async (event: Json) => (await fetch(`${ORIGIN}/api/webhooks/wompi`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(event) })).status;
const count = async (sql: string, args: unknown[] = []) => Number((await pool.query(sql, args)).rows[0].n);

async function main() {
  const schema = await readFile(path.join(root, "src/db/schema.sql"), "utf8");
  const block = /-- BEGIN cv-studio\r?\n([\s\S]*?)-- END cv-studio/.exec(schema)![1];
  for (const role of ["anon", "authenticated"]) await pool.query(`DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = '${role}') THEN CREATE ROLE ${role}; END IF; END $$`);
  await pool.query(block);
  await pool.query(block);
  const open = await pool.query(`SELECT relname FROM pg_class WHERE relname LIKE 'cvt\\_%' AND relkind = 'r' AND NOT relrowsecurity`);
  assert.equal(open.rowCount, 0, "todas las tablas nuevas tienen RLS");
  ok("la migración se puede repetir y deja las tablas cerradas al público");

  await writeFile(BRIDGE, JSON.stringify({ port: 1, token: "x" }));
  await control({});
  await start({ ...ENV, CV_STUDIO_ENABLED: "" });
  assert.equal((await fetch(`${ORIGIN}/api/cv`)).status, 404);
  await stop();
  ok("apagado, la API no existe");

  await start();
  // ---------- Archivo, vacante y CV ----------
  const ana = new Person();
  const first = await ana.call("GET", "");
  assert.equal(first.body.balance.freeLeft, 1);
  assert.equal(first.body.offer.amountInCents, PRICE);
  assert.equal(ana.cookie, "", "mirar la página no deja cookie");

  const upload = new FormData();
  const cv = { lang: "es" as const, name: "Persona Inventada", contact: ["a@example.com"], headline: "Auxiliar", summary: "Trabajo con cuidado en bodega y surtido.", experience: [], education: [], credentials: [], skills: ["Inventario"], languages: [] };
  upload.append("file", new Blob([new Uint8Array(await pdfOf(sheetFor(cv, "clasica"), { title: "CV", lang: "es" }))]), "cv.pdf");
  const read = await ana.call("POST", "/file", upload);
  assert.equal(read.status, 200, JSON.stringify(read.body));
  assert.match(read.body.text, /Persona Inventada[\s\S]*bodega/);
  const broken = new FormData();
  broken.append("file", new Blob([Buffer.from("%PDF-1.7 basura")]), "cv.pdf");
  assert.equal((await ana.call("POST", "/file", broken)).status, 422);
  ok("lee un PDF; uno dañado se explica y no tumba nada");

  const linkedin = await ana.call("POST", "/job", { url: "https://www.linkedin.com/jobs/view/123" });
  assert.equal(linkedin.body.ok, false);
  assert.equal(linkedin.body.reason, "linkedin");
  assert.equal((await ana.call("POST", "/job", { url: "http://127.0.0.1:22/" })).status, 422);
  assert.equal((await ana.call("POST", "/job", { url: "no es un link" })).status, 422);
  ok("LinkedIn no se descarga y ofrece pegar; una dirección interna no se abre");

  assert.equal((await ana.start({ consent: "vieja" })).body.code, "consent");
  assert.equal((await ana.start({ cv: "corto" })).body.code, "cv_short");
  assert.equal((await ana.call("POST", "/runs", { cv: D01.cv, job: D01.job, consent: "2026-12" }, { Origin: "https://otra.example" })).status, 403);
  assert.equal((await ana.call("POST", "/runs", { cv: D01.cv, job: D01.job, consent: "2026-12" }, { Origin: "null" })).status, 403);
  assert.equal(await count("SELECT COUNT(*) n FROM cvt_runs"), 0);
  ok("sin permiso, sin CV o desde otra página no empieza nada");

  // Cinco toques seguidos al botón: un solo CV y un solo cobro.
  await control({ delayMs: 120 });
  const taps = [await ana.start(), ...(await Promise.all([1, 2, 3, 4].map(() => ana.start())))];
  assert.equal(taps.filter((t) => t.status === 202).length, 1);
  const id = taps[0].body.id;
  assert.ok(taps.slice(1).every((t) => t.body.code === "already_running" && t.body.id === id));
  // Dos lecturas del avance en vivo: una completa y otra que se conecta a mitad.
  const events = async (after: number) => (await ana.call("GET", `/runs/${id}/events?after=${after}`)).raw.toString().split("\n").filter((l) => l.startsWith("data: ")).map((l) => JSON.parse(l.slice(6)));
  const [all, late] = await Promise.all([events(0), new Promise<Json[]>((r) => setTimeout(() => void events(2).then(r), 400))]);
  assert.deepEqual(all.map((s) => s.n), all.map((_, i) => i + 1), "ningún paso se pierde ni se repite");
  assert.equal(late[0].n, 3);
  const kinds = all.map((s) => s.e.type);
  for (const k of ["started", "job", "cv", "match", "writing", "bullets", "summary", "checked", "done"]) assert.ok(kinds.includes(k), k);
  const done = await ana.finish(id);
  assert.equal(done.status, "done");
  assert.ok(done.result.trace.every((t: Json) => t.from.length > 0 || t.id.startsWith("k")), "cada texto dice de dónde salió");
  assert.deepEqual((await events(0)).map((s) => s.n), all.map((s) => s.n), "al recargar se ve lo mismo");
  ok("cinco toques hacen un solo CV; el avance se retoma sin perder pasos");

  const pdf = await ana.call("GET", `/runs/${id}/file?format=pdf&template=tiempo`);
  assert.match(pdf.res.headers.get("content-disposition")!, /attachment; filename="CV .+\.pdf"/);
  assert.match((await extractPdfText(new Uint8Array(pdf.raw))).text, /Distribuciones El Roble Andino/);
  assert.match(extractDocxText((await ana.call("GET", `/runs/${id}/file?format=docx`)).raw).text, /Distribuciones El Roble Andino/);
  assert.ok((await ana.call("GET", `/runs/${id}/page?template=logros`)).body.blocks.length > 5);
  ok("entrega PDF y Word con todo el texto");

  // ---------- Editar, deshacer y pedir por chat ----------
  const edited = await ana.call("PATCH", `/runs/${id}`, { id: "b0.0", text: "Lo que yo escribí" });
  assert.equal(edited.body.result.cv.experience[0].bullets[0], "Lo que yo escribí");
  assert.equal(edited.body.result.trace.find((t: Json) => t.id === "b0.0").how, "yours");
  const undone = await ana.call("PATCH", `/runs/${id}`, { undo: true });
  assert.deepEqual(undone.body.result.cv, done.result.cv);
  // «¿Cumples esto?»: el sí lo agrega, el no lo pasa a lo que falta, y los dos se deshacen.
  const point: string = [...done.result.near.map((x: Json) => x.term), ...done.result.missing.map((x: Json) => x.term ?? x)][0];
  assert.ok(point, "la vacante de prueba deja algo por confirmar");
  const others = await ana.call("GET", `/runs/${id}/similar`);
  assert.equal(others.status, 200);
  assert.ok(Array.isArray(others.body.jobs) && others.body.jobs.length <= 3, "otras vacantes de su oficio, si las hay");
  assert.equal((await new Person().call("GET", `/runs/${id}/similar`)).status, 404, "solo quien hizo el CV");
  const yes = await ana.call("PATCH", `/runs/${id}`, { confirm: point, yes: true });
  assert.equal(yes.status, 200);
  assert.ok(yes.body.result.cv.extra.some((x: string) => x.toLowerCase() === point.toLowerCase()));
  assert.ok(!JSON.stringify([yes.body.result.near, yes.body.result.missing]).includes(JSON.stringify(point)));
  const reverted = (await ana.call("PATCH", `/runs/${id}`, { undo: true })).body.result;
  assert.deepEqual([reverted.cv, reverted.covered, reverted.near, reverted.missing], [done.result.cv, done.result.covered, done.result.near, done.result.missing]);
  assert.equal((await ana.call("PATCH", `/runs/${id}`, { confirm: "esto no lo pide la vacante", yes: true })).status, 409);
  assert.equal((await ana.call("PATCH", `/runs/${id}`, { id: "__proto__", text: "x" })).status, 400);
  assert.equal((await ana.call("PATCH", `/runs/${id}`, { template: "banda" })).body.template, "banda");
  assert.equal((await ana.call("POST", `/runs/${id}/adjust`, { message: "más corto" })).body.chat.length, 2);
  ok("editar, deshacer, cambiar de plantilla y pedir por chat funcionan");

  // ---------- Privacidad ----------
  const row = (await pool.query(`SELECT data FROM cvt_runs WHERE id = $1`, [id])).rows[0].data as Buffer;
  assert.ok(!row.toString("latin1").includes("Roble") && !row.toString("latin1").includes("bodega"));
  const beto = new Person();
  await beto.start({ cv: "x".repeat(200) });
  for (const [method, route] of [["GET", ""], ["GET", "/file"], ["GET", "/events"], ["PATCH", ""], ["DELETE", ""]]) assert.equal((await beto.call(method, `/runs/${id}${route}`, method === "PATCH" ? { undo: true } : undefined)).status, 404);
  assert.equal(await count("SELECT COUNT(*) n FROM cvt_runs WHERE id = $1", [id]), 1);
  ok("el CV se guarda cifrado y nadie más lo ve, lo cambia ni lo borra");

  // ---------- Cupo ----------
  assert.equal((await ana.start()).status, 402);
  ok("la segunda vez pide el pase");

  // ---------- Pagos ----------
  const order = async (p: Person) => (await p.call("POST", "/checkout", {})).body;
  const paid = await order(ana);
  assert.equal(paid.signature, createHash("sha256").update(`${paid.reference}${PRICE}COPsynthetic-integrity`).digest("hex"));
  assert.equal(paid.test, true);
  const status = async (p: Person, ref: string) => (await p.call("GET", `/orders/${ref}`)).body;
  assert.equal((await status(ana, paid.reference)).status, "pending");
  assert.equal((await beto.call("GET", `/orders/${paid.reference}`)).status, 404);

  assert.equal(await wompi(signed(paid.reference, "APPROVED", {}, "otro-secreto")), 401);
  const bare = signed(paid.reference, "APPROVED");
  bare.signature = { properties: ["transaction.id"], checksum: createHash("sha256").update(`${bare.data.transaction.id}${bare.timestamp}${EVENTS}`).digest("hex") };
  assert.equal(await wompi(bare), 401, "una firma que no cubre el estado y el monto no vale");
  assert.equal(await wompi({ ...signed(paid.reference, "APPROVED"), environment: "prod" }), 401);
  assert.equal(await wompi(signed(paid.reference, "APPROVED", { amount_in_cents: 100 })), 200);
  assert.equal(await wompi(signed(paid.reference, "APPROVED", { currency: "USD" })), 200);
  assert.equal((await status(ana, paid.reference)).status, "pending", "otro monto u otra moneda no entrega nada");
  assert.equal(await wompi(signed(paid.reference, "PENDING")), 200);
  ok("firma falsa, firma incompleta, otro ambiente, otro monto y otra moneda: nada se entrega");

  const declined = await order(ana);
  assert.equal(await wompi(signed(declined.reference, "DECLINED")), 200);
  assert.equal((await status(ana, declined.reference)).status, "declined");
  assert.equal((await ana.start()).status, 402);
  ok("un pago rechazado se muestra como rechazado y no abre nada");

  const event = signed(paid.reference, "APPROVED");
  assert.deepEqual(await Promise.all([1, 2, 3, 4].map(() => wompi(event))), [200, 200, 200, 200]);
  assert.equal(await count("SELECT COUNT(*) n FROM cvt_passes"), 1, "un pago, un pase");
  assert.equal(await wompi(signed(paid.reference, "DECLINED")), 200);
  const after = await status(ana, paid.reference);
  assert.equal(after.status, "approved", "un rechazo tardío no quita lo pagado");
  assert.deepEqual([after.balance.pass.left, after.balance.pass.total], [3, 3]);
  ok("el aviso repetido entrega un solo pase");

  await control({});
  const second = await ana.start();
  assert.equal(second.status, 202);
  await ana.finish(second.body.id);
  assert.equal((await ana.call("GET", "")).body.balance.pass.left, 2);
  ok("el pase abre otro CV y descuenta uno");

  // ---------- Fallos: no se cobra ----------
  await control({ fail: true });
  const failed = await ana.start();
  const why = await ana.finish(failed.body.id);
  assert.equal(why.status, "failed");
  assert.equal(why.steps.at(-1).e.why, "busy");
  assert.equal((await ana.call("GET", "")).body.balance.pass.left, 2, "si la IA falla, el uso vuelve");
  ok("si la IA falla, se dice y el uso vuelve");

  // ---------- El servidor se reinicia a mitad ----------
  await control({ delayMs: 900 });
  const cut = await ana.start();
  await new Promise((r) => setTimeout(r, 1500));
  await stop();
  await control({});
  await pool.query(`UPDATE cvt_runs SET beat_at = NOW() - INTERVAL '60 seconds' WHERE id = $1`, [cut.body.id]);
  await start();
  const back = await ana.finish(cut.body.id);
  assert.equal(back.status, "done");
  assert.equal((await ana.call("GET", "")).body.balance.pass.left, 1, "se cobra una sola vez");
  ok("si el servidor se reinicia, el CV se retoma y se cobra una vez");

  // ---------- Otro celular ----------
  const { code } = (await ana.call("POST", "/code", {})).body;
  assert.match(code, /^([A-Z2-9]{4}-){3}[A-Z2-9]{4}$/);
  const phone = new Person();
  assert.equal((await phone.call("POST", "/redeem", { code: "AAAA-AAAA-AAAA-AAAA" })).status, 404);
  assert.equal((await phone.call("POST", "/redeem", { code: code.toLowerCase() })).body.balance.pass.left, 1);
  assert.equal((await phone.call("POST", "/redeem", { code })).status, 404, "el código se gasta");
  assert.equal((await ana.call("GET", "")).body.balance.pass, null);
  ok("el pase pasa a otro celular con un código de un solo uso");
  // Celular perdido: la referencia del pago trae el pase, y al anterior no le queda.
  const reference = (await phone.call("GET", "")).body.balance.pass.reference;
  assert.match(reference, /^cvpase_[a-f0-9]{32}$/);
  const nuevo = new Person();
  assert.equal((await nuevo.call("POST", "/redeem", { code: `cvpase_${"0".repeat(32)}` })).status, 404, "una referencia que no existe no da nada");
  assert.equal((await nuevo.call("POST", "/redeem", { code: ` ${reference.toUpperCase()} ` })).body.balance.pass.left, 1);
  assert.equal((await phone.call("GET", "")).body.balance.pass, null);
  ok("con la referencia del pago se recupera el pase si se pierde el celular");

  // ---------- La vacante de otro portal, buscada en nuestra base ----------
  const { findAlike, findJobIdByPosting, findSimilar } = await import("../src/cv-studio/job-link/repository.js");
  const sql = `INSERT INTO jobs (url_hash, title, company, location, country, url, source, sources, published_at, description, is_active)
    VALUES ($1, $2, $3, 'Medellín, Colombia', 'CO', $4, $5::text, jsonb_build_array($5::text), NOW() - $6::int * INTERVAL '1 day', repeat('Funciones y horario. ', 20), TRUE)`;
  await pool.query(sql, ["cv-link-1", "Auxiliar de Nómina", "Empresa Ejemplo SAS", "https://co.linkedin.com/jobs/view/auxiliar-de-nomina-4100000001", "LinkedIn", 2]);
  await pool.query(sql, ["cv-link-2", "Auxiliar de Nómina", "Empresa Vieja", "https://co.linkedin.com/jobs/view/auxiliar-de-nomina-4100000002", "LinkedIn", 45]);
  await pool.query(sql, ["cv-link-3", "Conductor", "Empresa Ejemplo SAS", "https://otra.invalid/4100000003", "Otra", 2]);
  assert.ok(await findJobIdByPosting("www.linkedin.com", "4100000001"), "el mismo número, en otro país del portal");
  assert.equal(await findJobIdByPosting("www.linkedin.com", "4100000002"), null, "una vacante vencida no se ofrece");
  assert.equal(await findJobIdByPosting("otra.invalid", "4100000003"), null, "solo portales conocidos");
  assert.equal(await findJobIdByPosting("www.linkedin.com", "41%"), null);
  const alike = await findAlike({ title: "auxiliar de nomina", company: "empresa ejemplo" } as never);
  assert.deepEqual(alike.map((j) => [j.title, j.company]), [["Auxiliar de Nómina", "Empresa Ejemplo SAS"]], "sin tildes también, y solo la vigente");
  assert.deepEqual(await findAlike({ title: "conductor", company: null } as never), [], "un cargo suelto no identifica nada");
  await pool.query(sql, ["cv-link-4", "Auxiliar de nómina senior", "Otra Empresa SAS", "https://otra.invalid/4", "Otra", 1]);
  const more = await findSimilar("Auxiliar de Nómina", "Medellín", { title: "Auxiliar de nomina", company: "Empresa Ejemplo SAS" });
  assert.deepEqual(more.map((j) => j.company), ["Otra Empresa SAS"], "ni la misma vacante ni la vencida");
  assert.deepEqual(await findSimilar("%_", "", { title: "", company: "" }), [], "sin un oficio no se ofrece nada");
  ok("un link de otro portal encuentra la misma vacante en nuestra base, si sigue vigente");
  // Leer el link ya adelanta la lectura de la vacante; con el botón no se paga dos veces.
  const asked = async () => (await readFile(`${CONTROL}.log`, "utf8")).split("\n").filter((x) => x === "cv_requirements").length;
  const before = await asked();
  const linked = await nuevo.call("POST", "/job", { url: "https://www.linkedin.com/jobs/view/4100000001" });
  assert.equal(linked.body.ok, true, JSON.stringify(linked.body));
  for (let i = 0; i < 40 && (await asked()) === before; i++) await new Promise((r) => setTimeout(r, 50));
  assert.equal(await asked(), before + 1);
  await nuevo.call("POST", "/job", { url: "https://www.linkedin.com/jobs/view/4100000001" });
  const begun = await nuevo.start({ job: linked.body.job });
  assert.equal((await nuevo.finish(begun.body.id)).status, "done");
  assert.equal(await asked(), before + 1);
  const pasted = { title: "Auxiliar de archivo", text: `Auxiliar de archivo\n${"Organizar carpetas y digitar documentos. ".repeat(5)}` };
  assert.equal((await nuevo.call("POST", "/job", pasted)).status, 200);
  for (let i = 0; i < 40 && (await asked()) === before + 1; i++) await new Promise((r) => setTimeout(r, 50));
  assert.equal(await asked(), before + 2, "el texto pegado también se adelanta");
  ok("la vacante se empieza a leer al pegar el link y no se lee dos veces");

  // ---------- Borrar ----------
  assert.equal((await ana.call("DELETE", `/runs/${id}`)).status, 200);
  assert.equal((await ana.call("GET", `/runs/${id}`)).status, 404);
  await ana.call("DELETE", "/runs");
  assert.equal(await count("SELECT COUNT(*) n FROM cvt_runs r JOIN cvt_owners o ON o.id = r.owner_id WHERE o.free_used > 0 AND r.id = ANY($1)", [[second.body.id, cut.body.id]]), 0);
  await pool.query(`UPDATE cvt_runs SET expires_at = NOW() - INTERVAL '1 minute'`);
  const { purgeExpired } = await import("../src/cv-studio/service/store.js");
  await purgeExpired();
  assert.equal((await ana.call("POST", "/runs", { cv: D01.cv, job: D01.job, consent: "2026-12" }, { Origin: "null" })).status, 403);
  assert.equal(await count("SELECT COUNT(*) n FROM cvt_runs"), 0);
  assert.ok((await count("SELECT usd_micro n FROM cvt_spend_daily")) > 0, "el costo queda, sin datos de nadie");
  ok("se borra lo pedido y lo vencido; solo queda el costo del día");
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await stop().catch(() => undefined);
    await pool.end();
  });
