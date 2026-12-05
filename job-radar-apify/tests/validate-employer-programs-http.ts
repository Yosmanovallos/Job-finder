import "./require-isolated-database.js";
import assert from "node:assert/strict";
import { spawn, type ChildProcess } from "child_process";
import { createHash } from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "path";
import { fileURLToPath } from "url";
import { saveJobs } from "../src/db/job-repository.js";
import { pool } from "../src/db/client.js";
import type { Job } from "../src/sources/types.js";

// B2B M4 against the real HTTP server: with the flag off, with the flag on
// and nothing to apply (empty file, another company's record, a broken
// file) the company page and its API are byte-identical; with a reviewed
// record the badge and the featured job appear, on this company only.

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const TEST_PORT = Number(process.env.TEST_HTTP_PORT);
const BASE_URL = `http://127.0.0.1:${TEST_PORT}`;
const URL_PREFIX = "https://www.example.com/job/employer-programs-";
const COMPANY = "ZzPrograma SAS";
const SLUG = "zzprograma-sas";
const OTHER = "ZzOtra Programa SAS";
const PATHS = [`/empresas/${SLUG}`, `/api/companies/${SLUG}?country=CO`, `/empresas/${slugOf(OTHER)}`];

function slugOf(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

function job(id: string, company: string, title: string): Job {
  return {
    jobId: id,
    title,
    company,
    location: "Bogotá, Colombia",
    url: `${URL_PREFIX}${id}`,
    dateText: "Hace 1 día",
    source: "LinkedIn",
    publishedAt: new Date(Date.now() - 24 * 3600000).toISOString()
  };
}

async function waitForServer(server: ChildProcess, maxAttempts = 80, delayMs = 250): Promise<void> {
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    if (server.exitCode !== null) throw new Error(`El servidor de prueba terminó con código ${server.exitCode}.`);
    try {
      if ((await fetch(`${BASE_URL}/api/health`)).ok) return;
    } catch {
      // not up yet
    }
    await new Promise((r) => setTimeout(r, delayMs));
  }
  throw new Error(`El servidor no respondió en ${maxAttempts * delayMs}ms`);
}

async function withServer<T>(env: Record<string, string>, fn: () => Promise<T>): Promise<T> {
  const server = spawn(process.execPath, [...process.execArgv, path.join(__dirname, "..", "src", "server.ts")], {
    cwd: process.cwd(),
    shell: false,
    stdio: "inherit",
    env: { ...process.env, PORT: String(TEST_PORT), ...env }
  });
  try {
    await waitForServer(server);
    return await fn();
  } finally {
    if (server.exitCode === null) {
      await new Promise<void>((resolve) => {
        server.once("exit", () => resolve());
        server.kill("SIGTERM");
      });
    }
  }
}

async function snapshot(): Promise<Record<string, { status: number; hash: string; body: string }>> {
  const out: Record<string, { status: number; hash: string; body: string }> = {};
  for (const p of PATHS) {
    const res = await fetch(`${BASE_URL}${p}`);
    const body = await res.text();
    out[p] = { status: res.status, hash: createHash("sha256").update(body).digest("hex"), body };
  }
  return out;
}

function assertSame(label: string, a: Awaited<ReturnType<typeof snapshot>>, b: Awaited<ReturnType<typeof snapshot>>) {
  for (const p of PATHS) {
    assert.equal(b[p].status, a[p].status, `${label}: status de ${p}`);
    assert.equal(b[p].hash, a[p].hash, `${label}: ${p} cambió (debe ser idéntico byte a byte)`);
  }
}

function todayBogota(offsetDays = 0): string {
  const d = new Date(Date.now() + offsetDays * 86400000);
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Bogota", year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
}

async function main() {
  console.log("\n🧪 SUITE: programas de empresa (M4, dormido por defecto)\n");
  await pool.query(`DELETE FROM jobs WHERE url LIKE $1`, [`${URL_PREFIX}%`]);
  await saveJobs(
    [
      job("prog_1", COMPANY, "Analista ZzPrograma Uno"),
      job("prog_2", COMPANY, "Analista ZzPrograma Dos"),
      job("prog_3", COMPANY, "Analista ZzPrograma Tres"),
      job("prog_other", OTHER, "Analista ZzOtra")
    ],
    "Test Employer Programs"
  );
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "employer-programs-"));
  const file = (name: string, content: string) => {
    const p = path.join(dir, name);
    fs.writeFileSync(p, content);
    return p;
  };

  try {
    // 1. Production default: flag unset, the repo's (empty) file.
    const base = await withServer({ EMPLOYER_PROGRAMS_ENABLED: "" }, snapshot);
    for (const p of PATHS) assert.equal(base[p].status, 200, `${p} responde 200`);
    const baseApi = JSON.parse(base[PATHS[1]].body) as { jobs: Array<{ jobId: string }> };
    assert.ok(!("program" in baseApi), "sin flag no hay campo program");
    assert.ok(baseApi.jobs.length >= 3);
    const lastJobId = baseApi.jobs[baseApi.jobs.length - 1].jobId;
    assert.ok(!base[PATHS[0]].body.includes("Empresa verificada"));
    assert.ok(!base[PATHS[0]].body.includes("Destacada por la empresa"));

    const record = {
      slug: SLUG,
      country: "CO",
      verified_at: todayBogota(),
      method: "Prueba de integración",
      verified_by: "Suite de pruebas",
      featured_job_id: lastJobId,
      featured_from: todayBogota(-1),
      featured_until: todayBogota(1)
    };

    // 2. Flag off with a full record on disk: still identical.
    const withRecord = file("record.json", JSON.stringify({ programs: [record] }));
    assertSame("flag off + registro", base, await withServer({ EMPLOYER_PROGRAMS_ENABLED: "false", EMPLOYER_PROGRAMS_FILE: withRecord }, snapshot));

    // 3. Flag on, nothing applies: empty file, another company's record, broken file.
    const empty = file("empty.json", '{"programs": []}');
    assertSame("flag on + vacío", base, await withServer({ EMPLOYER_PROGRAMS_ENABLED: "true", EMPLOYER_PROGRAMS_FILE: empty }, snapshot));
    const other = file("other.json", JSON.stringify({ programs: [{ ...record, slug: "zzninguna-sas", featured_job_id: undefined }] }));
    assertSame("flag on + otra empresa", base, await withServer({ EMPLOYER_PROGRAMS_ENABLED: "true", EMPLOYER_PROGRAMS_FILE: other }, snapshot));
    const broken = file("broken.json", "{ roto");
    assertSame("flag on + archivo roto", base, await withServer({ EMPLOYER_PROGRAMS_ENABLED: "true", EMPLOYER_PROGRAMS_FILE: broken }, snapshot));
    const incomplete = file("incomplete.json", JSON.stringify({ programs: [{ ...record, verified_by: "" }] }));
    assertSame("flag on + registro incompleto", base, await withServer({ EMPLOYER_PROGRAMS_ENABLED: "true", EMPLOYER_PROGRAMS_FILE: incomplete }, snapshot));
    console.log("✅ Sin programa aplicable, /empresas y /api/companies son idénticos byte a byte.");

    // 4. Flag on with the reviewed record: badge + featured first, this company only.
    const on = await withServer({ EMPLOYER_PROGRAMS_ENABLED: "true", EMPLOYER_PROGRAMS_FILE: withRecord }, snapshot);
    const api = JSON.parse(on[PATHS[1]].body) as { jobs: Array<{ jobId: string }>; total: number; program?: { verified: unknown; featuredJobId: string | null } };
    assert.deepEqual(api.program, { verified: { verifiedAt: record.verified_at, method: record.method }, featuredJobId: lastJobId });
    assert.equal(api.jobs[0].jobId, lastJobId, "la destacada va primero");
    assert.deepEqual(
      [...api.jobs.map((j) => j.jobId)].sort(),
      [...baseApi.jobs.map((j) => j.jobId)].sort(),
      "mismas vacantes, solo cambia el orden"
    );
    const html = on[PATHS[0]].body;
    assert.ok(html.includes("<p>Empresa verificada</p>"), "badge en el HTML del servidor");
    assert.ok(html.includes("(Destacada por la empresa)"), "etiqueta visible de destacada");
    assert.ok(html.includes('"program":{'), "el payload SSR lleva program");
    assert.equal(on[PATHS[2]].hash, base[PATHS[2]].hash, "otra empresa no cambia");
    for (const [label, marker] of [["title", /<title>[\s\S]*?<\/title>/], ["canonical", /<link rel="canonical"[^>]*>/], ["ld+json", /<script type="application\/ld\+json">[\s\S]*?<\/script>/]] as const) {
      assert.equal(html.match(marker)?.[0], base[PATHS[0]].body.match(marker)?.[0], `${label} no cambia`);
    }

    // 5. Featured job outside its dates: verified only, original order.
    const expired = file("expired.json", JSON.stringify({ programs: [{ ...record, featured_from: todayBogota(-10), featured_until: todayBogota(-2) }] }));
    const old = await withServer({ EMPLOYER_PROGRAMS_ENABLED: "true", EMPLOYER_PROGRAMS_FILE: expired }, snapshot);
    const oldApi = JSON.parse(old[PATHS[1]].body) as { jobs: Array<{ jobId: string }>; program?: { featuredJobId: string | null } };
    assert.equal(oldApi.program?.featuredJobId, null);
    assert.deepEqual(oldApi.jobs.map((j) => j.jobId), baseApi.jobs.map((j) => j.jobId));
    assert.ok(!old[PATHS[0]].body.includes("Destacada por la empresa"));
    console.log("✅ Con registro revisado: insignia + destacada primero; vencida = solo insignia.");
    console.log("\n🎉 [TEST SUITE PASSED] programas de empresa (M4).");
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
    await pool.query(`DELETE FROM jobs WHERE url LIKE $1`, [`${URL_PREFIX}%`]);
    await pool.end();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
