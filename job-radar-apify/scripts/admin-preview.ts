/**
 * LOCAL PREVIEW of the whole site, and of the owner admin panel, with
 * SYNTHETIC data. Touches
 * nothing real: a throwaway PostgreSQL 16 in local Docker (tmpfs, random
 * password, loopback port), invented companies/users ("Demo ..."/
 * example.com), a frontend built with a fake Supabase, and the server under
 * NODE_ENV=test with a one-run preview token instead of a login.
 *
 *   npx tsx scripts/admin-preview.ts            # then open the printed URL
 *
 * Ctrl+C stops the server and removes the container. It ignores .env: the
 * server gets an explicit environment and runs from an empty temporary
 * directory, because `dotenv.config()` reads the .env of the working
 * directory and would fill in every variable not set here.
 *
 * The run-job-radar-apify driver starts it in the background; for that,
 * PREVIEW_STATE_FILE receives the URLs, the process id and the container.
 */
import { execFileSync, spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import pg from "pg";
import { refreshPartnerData } from "../src/partner-api/refresh.js";
import { startFakeSupabase } from "../tests/fake-supabase.js";
import { startFakeBridge } from "../tests/fixtures/cv-fake-bridge.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
// Same pinned image as the isolated test runner (scripts/run-isolated-tests.ts).
const IMAGE = "postgres@sha256:cf78e76683b9ca8c5733cbbdce6c9262b45b6767934dd0a95e671f9a0fc20685";
const PORT = Number(process.env.ADMIN_PREVIEW_PORT || 4517);

function docker(args: string[], env: NodeJS.ProcessEnv = process.env): string {
  return execFileSync("docker", args, { encoding: "utf8", env, timeout: 120000 }).trim();
}

async function portIsFree(port: number): Promise<boolean> {
  return new Promise((resolve) => {
    const probe = createServer().once("error", () => resolve(false)).once("listening", () => probe.close(() => resolve(true)));
    probe.listen(port, "127.0.0.1");
  });
}

const BLOCKS = [
  "p2-run-observability",
  "job-archive",
  "job-seo-v2",
  "company-identity",
  "direct-projection",
  "purged-lookup",
  "search-words",
  "site-feedback",
  "saved-jobs",
  "signup-attribution",
  "employer-stats",
  "employer-leads",
  "measurement-snapshots",
  "partner-api",
  "cv-studio"
];

// Obviously invented names: nothing here may look like a real company's figures.
const COMPANIES = [
  ["demo-alimentos-s-a-s", 46],
  ["demo-logistica-andina", 38],
  ["demo-salud-integral", 31],
  ["demo-tecnologia-sas", 27],
  ["demo-retail-colombia", 22],
  ["demo-banca-ejemplo", 18],
  ["demo-energia-del-caribe", 12],
  ["demo-educacion-plus", 9]
] as const;
const CITIES = [["bogota", 60], ["medellin", 30], ["cali", 18], ["barranquilla", 14], ["bucaramanga", 8], ["sin-ciudad", 10]] as const;
const CATEGORIES = [["asesor-comercial", 30], ["auxiliar-administrativo", 22], ["desarrollador-python", 12], ["contador-publico", 10], ["otros", 40]] as const;

function noise(seed: number): number {
  const x = Math.sin(seed * 9301 + 49297) * 233280;
  return x - Math.floor(x);
}

async function seed(client: pg.Client): Promise<void> {
  const days = 45;
  const rows: Array<[string, string, string, string, string, number]> = [];
  const today = new Date();
  for (let i = 0; i < days; i++) {
    const day = new Date(today.getTime() - i * 86400000).toISOString().slice(0, 10);
    const ramp = 0.4 + 0.6 * ((days - i) / days);
    const weekday = new Date(`${day}T12:00:00Z`).getUTCDay();
    const weekly = weekday === 0 || weekday === 6 ? 0.6 : 1;
    let totalViews = 0;
    let totalApplies = 0;
    COMPANIES.forEach(([slug, base], k) => {
      const views = Math.round(base * ramp * weekly * (0.6 + noise(i * 31 + k)));
      const applies = Math.round(views * (0.08 + 0.1 * noise(i * 17 + k)));
      const pages = Math.round(views * (0.15 + 0.2 * noise(i * 7 + k)));
      totalViews += views;
      totalApplies += applies;
      rows.push([day, "CO", "company", slug, "job_view", views]);
      rows.push([day, "CO", "company", slug, "outbound_apply", applies]);
      rows.push([day, "CO", "company", slug, "company_page_view", pages]);
    });
    for (const [key, base] of CITIES) {
      rows.push([day, "CO", "city", key, "job_view", Math.round(base * ramp * weekly * (0.7 + noise(i + base)))]);
      rows.push([day, "CO", "city", key, "outbound_apply", Math.round(base * 0.12 * ramp * (0.6 + noise(i * 3 + base)))]);
    }
    for (const [key, base] of CATEGORIES) {
      rows.push([day, "CO", "category", key, "job_view", Math.round(base * ramp * weekly * (0.7 + noise(i * 5 + base)))]);
      rows.push([day, "CO", "category", key, "outbound_apply", Math.round(base * 0.1 * ramp * (0.6 + noise(i * 11 + base)))]);
    }
    rows.push([day, "CO", "total", "total", "job_view", totalViews + 40]);
    rows.push([day, "CO", "total", "total", "outbound_apply", totalApplies + 4]);
    rows.push([day, "CO", "total", "total", "company_page_view", Math.round(totalViews * 0.25)]);
    rows.push([day, "VE", "total", "total", "job_view", Math.round(30 * ramp * (0.6 + noise(i * 13)))]);
    rows.push([day, "VE", "total", "total", "outbound_apply", Math.round(3 * ramp * (0.6 + noise(i * 19)))]);
    rows.push([day, "VE", "total", "total", "company_page_view", Math.round(6 * ramp * (0.6 + noise(i * 23)))]);
  }
  await client.query(
    `INSERT INTO employer_daily_stats (day, country, dim_type, dim_key, metric, count)
     SELECT * FROM unnest($1::date[], $2::varchar[], $3::varchar[], $4::varchar[], $5::varchar[], $6::int[])`,
    [0, 1, 2, 3, 4, 5].map((c) => rows.map((r) => r[c]))
  );

  // Historial: synthetic GA4 rows for the last complete days, so the daily
  // comparison renders. The last day has the own counter below the GA4
  // people (⚠); the others have more GA4 clicks than the counter (repeated
  // clicks) but not more people (✓).
  const totals = new Map<string, number>();
  for (const r of rows) if (r[2] === "total" && r[4] === "outbound_apply") totals.set(r[0], (totals.get(r[0]) ?? 0) + r[5]);
  const snapshots: Array<[string, string, string, number]> = [];
  for (let i = 1; i <= 10; i++) {
    const day = new Date(today.getTime() - i * 86400000).toISOString().slice(0, 10);
    const server = totals.get(day) ?? 0;
    const people = i === 1 ? server + 3 : Math.max(0, server - 2 - (i % 3));
    snapshots.push([day, "ga4", "outbound_apply", server + 5 + (i % 4)], [day, "ga4", "outbound_apply_users", people], [day, "ga4", "view_job", server * 9]);
  }
  await client.query(
    `INSERT INTO measurement_snapshots (period_type, period, source, metric, value)
     SELECT 'day', * FROM unnest($1::date[], $2::varchar[], $3::varchar[], $4::bigint[])`,
    [0, 1, 2, 3].map((c) => snapshots.map((r) => r[c]))
  );
  await client.query(
    `INSERT INTO measurement_sources (source, ok, message, data_through, checked_at)
     VALUES ('ga4', true, 'ok', CURRENT_DATE - 1, NOW())`
  );

  // [utm_source, referrer host]; null/null with a path = direct, no path = no first touch.
  const touches: Array<[string | null, string | null, boolean]> = [
    ["google_jobs_apply", null, true], [null, "www.google.com", true], [null, "google.com", true], [null, "chatgpt.com", true],
    [null, null, true], ["tiktok", null, true], [null, "l.facebook.com", true], [null, null, false]
  ];
  for (let i = 0; i < 260; i++) {
    // More accounts in recent weeks, a few as far back as ~4 months.
    const daysAgo = Math.floor(Math.pow(noise(i * 3), 2) * 120);
    const [utm, host, known] = touches[i % touches.length];
    await client.query(
      `INSERT INTO users (email, name, subscription_tier, created_at, first_touch_utm_source, first_touch_referrer_host, first_touch_path, first_touch_at)
       VALUES ($1, $2, 'free', NOW() - make_interval(days => $3::int, hours => $4::int), $5, $6, $7, CASE WHEN $8 THEN NOW() - make_interval(days => $3::int) END)`,
      [`persona${i + 1}@example.com`, `Persona de prueba ${i + 1}`, daysAgo, i % 20, utm, host, known ? "/empleos/bogota" : null, known]
    );
  }

  await client.query(
    `INSERT INTO employer_leads (company, contact_name, contact_role, email, phone, interest, message, consent_version, created_at) VALUES
     ('Demo Alimentos S.A.S.', 'Contacto de prueba', 'Talento humano', 'rrhh@example.com', NULL, 'informe', 'Queremos ver cuántas personas vieron nuestras vacantes.', '2026-12', NOW() - INTERVAL '1 day'),
     ('Demo Logística Andina', 'Otra persona de prueba', NULL, 'seleccion@example.com', '3000000000', 'portal-oficial', '', '2026-12', NOW() - INTERVAL '3 days')`
  );
  await client.query(
    `INSERT INTO site_feedback (kind, category, message, page_path, status, created_at) VALUES
     ('problem', 'busqueda', 'Mensaje de prueba: la búsqueda no encontró resultados para mi ciudad.', '/dashboard', 'pending', NOW() - INTERVAL '5 hours'),
     ('problem', 'vacante', 'Mensaje de prueba: el enlace de una vacante estaba caído.', '/empleos/demo', 'resolved', NOW() - INTERVAL '4 days')`
  );
  // A pending opinion from an account: the panel offers «Publicar».
  await client.query(
    `INSERT INTO site_feedback (kind, category, message, rating, display_name, status, created_at, user_id)
     SELECT 'opinion', 'me-sirvio', 'Opinión de prueba: encontré entrevistas en una semana.', 5, 'Demo P.', 'pending', NOW() - INTERVAL '3 hours', id
       FROM users ORDER BY created_at ASC LIMIT 1`
  );
  // A report sent from a signed-in account: the panel offers «Responder».
  await client.query(
    `INSERT INTO site_feedback (kind, category, message, status, created_at, user_id)
     SELECT 'problem', 'otro', 'Mensaje de prueba: ¿pueden agregar un filtro de experiencia?', 'pending', NOW() - INTERVAL '2 hours', id
       FROM users ORDER BY created_at DESC LIMIT 1`
  );
  await client.query(
    `INSERT INTO scrape_runs (workflow, trigger, status, reason, started_at, country) VALUES
     ('scrape-tick', 'test-preview', 'success', NULL, NOW() - INTERVAL '1 hour', 'CO'),
     ('scrape-tick', 'test-preview', 'success', NULL, NOW() - INTERVAL '2 hours', 'CO'),
     ('scrape-tick', 'test-preview', 'partial', 'una fuente lenta', NOW() - INTERVAL '3 hours', 'VE'),
     ('browser-tick', 'test-preview', 'failed', 'ejemplo de fallo', NOW() - INTERVAL '2 days', NULL)`
  );
}

async function main(): Promise<void> {
  const endpoint = docker(["context", "inspect", "--format", "{{.Endpoints.docker.Host}}"]);
  if (!endpoint.startsWith("npipe://") && !endpoint.startsWith("unix://")) throw new Error("Solo Docker local.");
  if (!(await portIsFree(PORT))) throw new Error(`El puerto ${PORT} está ocupado.`);

  const runId = randomBytes(8).toString("hex");
  const password = randomBytes(24).toString("hex");
  const token = randomBytes(24).toString("hex");
  const database = `admin_preview_${runId}`;
  const container = docker(
    ["run", "--detach", "--rm", "--name", `job-radar-admin-preview-${runId}`, "--memory", "256m", "--cpus", "1",
      "--publish", "127.0.0.1::5432", "--tmpfs", "/var/lib/postgresql/data",
      "--env", "POSTGRES_USER=admin_preview", "--env", `POSTGRES_DB=${database}`, "--env", "POSTGRES_PASSWORD", IMAGE],
    { ...process.env, POSTGRES_PASSWORD: password }
  );
  let server: ReturnType<typeof spawn> | null = null;
  const workDir = await mkdtemp(path.join(tmpdir(), "job-radar-preview-"));
  if (process.env.PREVIEW_STATE_FILE) {
    await writeFile(process.env.PREVIEW_STATE_FILE, JSON.stringify({ pid: process.pid, container, workDir, url: `http://127.0.0.1:${PORT}`, adminUrl: `http://127.0.0.1:${PORT}/admin?preview=${token}` }));
  }
  // Sign-in for /cuenta: any e-mail and password work, only on this computer.
  const supabase = await startFakeSupabase();
  // /adaptar-cv: un modelo de mentira que responde despacio. Con CV_AI_BRIDGE_FILE usa el puente que esté abierto en este computador.
  const bridgeFile = process.env.CV_AI_BRIDGE_FILE || path.join(workDir, "bridge.json");
  const bridge = process.env.CV_AI_BRIDGE_FILE ? null : await startFakeBridge(bridgeFile, { delayMs: Number(process.env.CV_PREVIEW_DELAY_MS || 1800) });
  const stop = () => {
    bridge?.close();
    try {
      server?.kill("SIGTERM");
    } catch {
      // already gone
    }
    try {
      docker(["stop", "--time", "3", container]);
    } catch {
      // already gone
    }
    void rm(workDir, { recursive: true, force: true }).catch(() => undefined).finally(() => process.exit(process.exitCode ?? 0));
  };
  process.on("SIGINT", stop);
  process.on("SIGTERM", stop);

  try {
    const dbPort = docker(["port", container, "5432/tcp"]).match(/^127\.0\.0\.1:(\d+)$/)?.[1];
    if (!dbPort) throw new Error("Docker no publicó un puerto local.");
    const databaseUrl = `postgresql://admin_preview:${password}@127.0.0.1:${dbPort}/${database}`;
    let client = new pg.Client({ connectionString: databaseUrl });
    for (let attempt = 0; ; attempt++) {
      try {
        await client.connect();
        break;
      } catch (error) {
        if (attempt > 60) throw error;
        await client.end().catch(() => undefined);
        client = new pg.Client({ connectionString: databaseUrl });
        await new Promise((r) => setTimeout(r, 500));
      }
    }
    await client.query(await readFile(path.join(root, "tests/fixtures/production-baseline.sql"), "utf8"));
    const schema = await readFile(path.join(root, "src/db/schema.sql"), "utf8");
    // users is not in the baseline fixture: its CREATE and its additive columns.
    const usersTable = /CREATE TABLE IF NOT EXISTS users \([\s\S]*?\);/.exec(schema)?.[0];
    if (!usersTable) throw new Error("Falta CREATE TABLE users en schema.sql");
    await client.query(usersTable);
    for (const alter of schema.match(/ALTER TABLE users ADD COLUMN IF NOT EXISTS [^;]+;/g) ?? []) await client.query(alter);
    for (const name of BLOCKS) {
      const block = new RegExp(`-- BEGIN ${name}\\r?\\n([\\s\\S]*?)-- END ${name}`).exec(schema)?.[1];
      if (!block) throw new Error(`Falta el bloque ${name} en schema.sql`);
      await client.query(block.replace(/REVOKE[^;]*FROM anon, authenticated;/g, ""));
    }
    const circuit = /CREATE TABLE IF NOT EXISTS source_circuit_state \([\s\S]*?\);/.exec(schema)?.[0];
    if (circuit) await client.query(circuit);
    await client.query(`INSERT INTO source_circuit_state (source_name, failures, open_until) VALUES ('fuente-demo', 3, NOW() + INTERVAL '2 hours')`);
    await seed(client);
    // /admin/api and /partner/v1, over the synthetic vacancies.
    await refreshPartnerData(client as unknown as pg.PoolClient);
    await client.query(`INSERT INTO partner_clients (name, plan, notes) VALUES ('Demo Consultores', 'pro', 'Cliente inventado')`);
    await client.query(`INSERT INTO partner_usage_daily (client_id, day, requests, jobs, exports) SELECT 1, CURRENT_DATE - i, 40 + i * 3, 0, i % 2 FROM generate_series(0, 12) i`);
    await client.end();

    // Frontend with a fake Supabase: the preview never talks to the real one.
    const buildOptions = {
      root,
      envDir: false,
      logLevel: "warn",
      build: { outDir: "public" },
      define: {
        "import.meta.env.VITE_SUPABASE_URL": JSON.stringify(supabase.url),
        "import.meta.env.VITE_SUPABASE_ANON_KEY": JSON.stringify("admin-preview-synthetic-key")
      }
    };
    execFileSync(
      process.execPath,
      ["--import", import.meta.resolve("tsx"), "--input-type=module", "--eval",
        `const { build } = await import(${JSON.stringify(import.meta.resolve("vite"))}); await build(${JSON.stringify(buildOptions)});`],
      { cwd: root, env: { ...process.env, NODE_ENV: "production" }, stdio: "inherit", timeout: 180000 }
    );

    const keep = new Set(["path", "systemroot", "windir", "comspec", "pathext", "temp", "tmp", "tmpdir", "lang"]);
    const env: NodeJS.ProcessEnv = {};
    for (const [key, value] of Object.entries(process.env)) if (keep.has(key.toLowerCase())) env[key] = value;
    server = spawn(process.execPath, ["--import", import.meta.resolve("tsx"), path.join(root, "src", "server.ts")], {
      cwd: workDir,
      stdio: "inherit",
      env: {
        ...env,
        NODE_ENV: "test",
        PORT: String(PORT),
        ENABLE_CRON: "false",
        DATABASE_URL: databaseUrl,
        VITE_SUPABASE_URL: supabase.url,
        VITE_SUPABASE_ANON_KEY: "admin-preview-synthetic-key",
        WOMPI_EVENTS_SECRET: "admin-preview-synthetic",
        WOMPI_INTEGRITY_SECRET: "admin-preview-synthetic",
        MARKET_REPORTS_DIR: path.join(workDir, "no-market-reports"),
        ADMIN_PREVIEW_TOKEN: token,
        PARTNER_API_ENABLED: "true",
        CV_STUDIO_ENABLED: "true",
        CV_STUDIO_SECRET: randomBytes(32).toString("hex"),
        CV_AI_BRIDGE_FILE: bridgeFile,
        CV_FREE_RUNS: process.env.CV_FREE_RUNS || "1",
        CV_FREE_PER_IP_DAY: "500",
        // Los 40 recorridos seguidos caben en el tope del día; la IA de aquí es de mentira.
        CV_DAILY_BUDGET_USD: process.env.CV_DAILY_BUDGET_USD || "1",
        // Un precio cualquiera, solo para ver la pantalla de compra.
        CV_PASS_PRICE_COP: "10000",
        WOMPI_PUBLIC_KEY: "pub_test_admin_preview_synthetic"
      }
    });
    server.on("exit", (code) => {
      console.log(`[admin-preview] el servidor terminó (${code}).`);
      stop();
    });
    console.log(`\n[admin-preview] Vista previa con DATOS DE PRUEBA:\n  http://127.0.0.1:${PORT}/admin?preview=${token}\n  http://127.0.0.1:${PORT}/login  (cuenta de usuario: cualquier correo y contraseña)\n`);
  } catch (error) {
    console.error(error);
    process.exitCode = 1;
    stop();
  }
}

main();
