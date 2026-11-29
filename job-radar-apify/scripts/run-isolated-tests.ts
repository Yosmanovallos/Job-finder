import { execFileSync, spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { mkdtemp, readFile, writeFile } from "node:fs/promises";
import net from "node:net";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { setTimeout as delay } from "node:timers/promises";
import { Pool } from "pg";
import { buildTestEnvironment, validateTestEnvironment } from "../tests/test-safety.js";

const root = fileURLToPath(new URL("../", import.meta.url));
const postgresImage =
  "postgres@sha256:cf78e76683b9ca8c5733cbbdce6c9262b45b6767934dd0a95e671f9a0fc20685";
const suites: Record<string, string[]> = {
  "job-render": ["validate-job-render.test.ts"],
  unit: [
    "validate-google-readiness.test.ts",
    "validate-indexing-scheduler.test.ts",
    "validate-analytics.test.ts",
    "validate-test-safety.test.ts",
    "validate-stale-cache.test.ts",
    "validate-job-internal-links.test.ts",
    "validate-recent-jobs.test.ts",
    "validate-job-page-blocks.test.ts",
    "validate-ssr-dollar.test.ts",
    "validate-client-ip.test.ts",
    "validate-job-meta.test.ts",
    "validate-employment-type-trust.test.ts",
    "validate-city-hub-stats.test.ts",
    "validate-intent-pages.test.ts",
    "validate-intent-wave2.test.ts",
    "validate-empleos-coverage.test.ts",
    "validate-dashboard-filters.ts",
    "validate-role-matching.ts",
    "validate-job-search-intent.test.ts",
    "validate-job-modality.test.ts",
    "validate-search-suggestions.test.ts",
    "validate-run-telemetry.test.ts",
    "validate-tick-report.test.ts",
    "validate-source-pacing.test.ts",
    "validate-fetch-context.test.ts",
    "validate-source-contract.test.ts",
    "validate-agent-readiness.test.ts",
    "validate-public-api-limits.test.ts",
    "validate-page-meta.test.ts",
    "validate-adsense-readiness.test.ts",
    "validate-guides.test.ts",
    "validate-adsense-f2.test.ts",
    "validate-market-report.test.ts",
    "validate-source-closure.test.ts",
    "validate-job-freshness.test.ts",
    "validate-company-identity.test.ts",
    "validate-direct-employers.test.ts",
    "validate-direct-discovery.test.ts",
    "validate-direct-d5.test.ts",
    "validate-direct-d5-workday.test.ts",
    "validate-direct-d5-phenom.test.ts",
    "validate-direct-d5-eightfold.test.ts",
    "validate-direct-d5-magneto.test.ts",
    "validate-direct-d5-google.test.ts",
    "validate-direct-tp.test.ts",
    "validate-direct-frisby.test.ts",
    "validate-direct-altipal.test.ts",
      "validate-direct-workeando.test.ts",
    "validate-direct-inventory.test.ts",
    "validate-direct-inventory-probe.test.ts",
    "validate-computrabajo-backlog.test.ts",
    "validate-source-focus.test.ts",
    "validate-magneto-robots.test.ts",
    "validate-job-date-label.test.ts",
    "validate-source-scheduling.test.ts",
    "validate-varchar-clip.test.ts",
    "validate-official-careers-links.test.ts",
    "validate-detail-fault-classes.test.ts",
    "validate-detail-http.test.ts",
    "validate-detail-drain.test.ts",
    "validate-placeholder-employer.test.ts",
    "validate-auth-error-messages.test.ts",
    "validate-email-typo.test.ts",
    "validate-site-feedback.test.ts",
    "validate-first-touch.test.ts",
    "validate-resume-studio.test.ts",
    "validate-resume-studio-files.test.ts",
    "validate-resume-studio-ssrf.test.ts",
    "validate-resume-studio-job-link.test.ts",
    "validate-resume-studio-tailor.test.ts",
    "validate-resume-studio-ai.test.ts",
    "validate-resume-studio-injection.test.ts",
    "validate-resume-studio-evals.test.ts",
    "validate-resume-studio-pay.test.ts",
    "validate-resume-studio-applications.test.ts",
    "validate-resume-studio-dev-launcher.test.ts",
    "validate-resume-studio-dev-auth.test.ts",
    "validate-resume-studio-r4c.test.ts",
    "validate-resume-studio-r4d.test.ts",
    "validate-resume-studio-ats.test.ts",
    "validate-resume-studio-r4f.test.ts",
    "validate-resume-studio-r4g.test.ts"
  ],
  integration: [
    "validate-isolated-database.ts",
    "validate-job-pagination.ts",
    "validate-seo-job-pages.ts",
    "validate-job-page-blocks.ts",
    "validate-companies-search.ts",
    "validate-home-stats.ts",
    "validate-market-report.ts",
    "validate-sitemap-streaming.ts",
    "validate-run-observability.ts",
    "validate-execution-deadlines.ts",
    "validate-source-contract.ts",
    "validate-agent-readiness.ts",
    "validate-job-seo-v2.ts",
    "validate-source-closure.ts",
    "validate-job-freshness.ts",
    "validate-direct-employers.ts",
    "validate-direct-discovery.ts",
    "validate-direct-projection.ts",
    "validate-direct-inventory.ts",
    "validate-direct-inventory-probe.ts",
    "validate-saved-jobs.ts",
    "validate-site-feedback.ts",
    "validate-job-modality.ts",
    "validate-search-narrowing.ts",
    "validate-resume-studio.ts",
    "validate-resume-studio-r2.ts",
    "validate-resume-studio-r3.ts",
    "validate-resume-studio-r4.ts",
    "validate-resume-studio-r4b.ts",
    "validate-resume-studio-dev-auth.ts",
    "validate-resume-studio-free.ts"
  ],
    direct: ["validate-direct-employers.test.ts", "validate-direct-discovery.test.ts", "validate-direct-d5.test.ts", "validate-direct-d5-workday.test.ts", "validate-direct-d5-phenom.test.ts", "validate-direct-d5-eightfold.test.ts", "validate-direct-d5-magneto.test.ts", "validate-direct-d5-google.test.ts", "validate-direct-tp.test.ts", "validate-direct-frisby.test.ts", "validate-direct-altipal.test.ts", "validate-direct-workeando.test.ts", "validate-direct-inventory.test.ts", "validate-direct-inventory-probe.test.ts", "validate-computrabajo-backlog.test.ts", "validate-source-focus.test.ts", "validate-direct-employers.ts", "validate-direct-discovery.ts", "validate-direct-projection.ts", "validate-direct-inventory.ts", "validate-direct-inventory-probe.ts"],
  "source-closure": ["validate-source-closure.test.ts", "validate-source-closure.ts"],
  "job-freshness": ["validate-job-freshness.test.ts", "validate-job-freshness.ts"],
  sitemap: ["validate-sitemap-streaming.ts"],
  observability: ["validate-run-observability.ts"],
  pagination: ["validate-job-pagination.ts", "validate-search-narrowing.ts"],
  modality: ["validate-job-modality.test.ts", "validate-job-modality.ts", "validate-backfill-false-remote.ts"],
  seo: ["validate-seo-job-pages.ts", "validate-job-page-blocks.ts", "validate-intent-pages.ts", "validate-guides-http.ts", "validate-market-report.ts"],
  "intent-bench": ["bench-intent-pages.ts"],
  "home-cold": ["bench-home-cold.ts"],
  "intent-drift": ["drift-intent-pages.ts"],
  "adsense-drift": ["drift-adsense-f2.ts"],
  "job-page-blocks": ["validate-job-page-blocks.ts", "validate-job-page-blocks.test.ts"],
  companies: ["validate-company-identity.test.ts", "validate-companies-search.ts"],
  home: ["validate-home-stats.ts"],
  "market-report": ["validate-market-report.test.ts", "validate-market-report.ts"],
  "saved-jobs": ["validate-saved-jobs.ts"],
  "site-feedback": ["validate-site-feedback.test.ts", "validate-site-feedback.ts"],
  "resume-studio": [
    "validate-resume-studio.test.ts",
    "validate-resume-studio-files.test.ts",
    "validate-resume-studio-ssrf.test.ts",
    "validate-resume-studio-job-link.test.ts",
    "validate-resume-studio-tailor.test.ts",
    "validate-resume-studio-ai.test.ts",
    "validate-resume-studio-injection.test.ts",
    "validate-resume-studio-evals.test.ts",
    "validate-resume-studio-pay.test.ts",
    "validate-resume-studio-applications.test.ts",
    "validate-resume-studio-dev-launcher.test.ts",
    "validate-resume-studio-dev-auth.test.ts",
    "validate-resume-studio-r4c.test.ts",
    "validate-resume-studio-r4d.test.ts",
    "validate-resume-studio-ats.test.ts",
    "validate-resume-studio-r4f.test.ts",
    "validate-resume-studio-r4g.test.ts",
    "validate-resume-studio.ts",
    "validate-resume-studio-r2.ts",
    "validate-resume-studio-r3.ts",
    "validate-resume-studio-r4.ts",
    "validate-resume-studio-r4b.ts",
    "validate-resume-studio-dev-auth.ts",
    "validate-resume-studio-free.ts"
  ],
  baseline: ["validate-public-baseline.ts"],
  "agent-readiness": ["validate-agent-readiness.test.ts", "validate-agent-readiness.ts"],
  "job-seo": [
    "validate-google-readiness.test.ts",
    "validate-indexing-scheduler.test.ts",
    "validate-job-seo-v2.ts"
  ]
};
const selection = process.argv[2] || "unit";
const offline = selection === "unit" || selection === "job-render";
if (!Object.hasOwn(suites, selection) || process.argv.slice(3).some((arg) => arg !== "--dry-run")) {
  throw new Error(
    "[P0] Suite inválida. Usa unit, integration, intent-bench, intent-drift, adsense-drift, job-render, sitemap, observability, pagination, modality, seo, companies, home, baseline, agent-readiness, job-seo, job-page-blocks, source-closure, job-freshness, resume-studio o direct; --dry-run es opcional."
  );
}

function docker(args: string[], env: NodeJS.ProcessEnv): string {
  try {
    return execFileSync("docker", args, {
      env,
      encoding: "utf8",
      timeout: 120000,
      stdio: ["ignore", "pipe", "pipe"]
    }).trim();
  } catch {
    throw new Error(
      "[P0] Docker local falló. Verifica que esté iniciado y que la imagen de prueba esté disponible."
    );
  }
}

async function freePort(): Promise<number> {
  const server = net.createServer();
  return new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const address = server.address();
      server.close((error) => {
        if (error || !address || typeof address === "string")
          reject(error || new Error("No se pudo asignar el puerto."));
        else resolve(address.port);
      });
    });
  });
}

async function executeSuite(file: string, env: NodeJS.ProcessEnv, cwd: string): Promise<void> {
  const imports = [
    "--import",
    import.meta.resolve("tsx"),
    "--import",
    new URL("../tests/require-test-environment.ts", import.meta.url).href
  ];
  const child = spawn(
    process.execPath,
    [...imports, ...(file.endsWith(".test.ts") ? ["--test"] : []), path.join(root, "tests", file)],
    { cwd, env, detached: process.platform !== "win32", stdio: ["ignore", "pipe", "pipe"] }
  );
  const chunks: string[] = [];
  let outputBytes = 0;
  const consume = (chunk: Buffer) => {
    outputBytes += chunk.length;
    if (outputBytes > 4 * 1024 * 1024) {
      kill();
      return;
    }
    process.stdout.write(chunk);
    chunks.push(chunk.toString());
  };
  child.stdout.on("data", consume);
  child.stderr.on("data", consume);
  const kill = () => {
    if (child.pid && child.exitCode === null) {
      if (process.platform === "win32") {
        try {
          execFileSync("taskkill", ["/pid", String(child.pid), "/T", "/F"], {
            stdio: "ignore",
            timeout: 10000
          });
        } catch {
          child.kill();
        }
      } else if (child.pid) {
        try {
          process.kill(-child.pid, "SIGKILL");
        } catch {
          child.kill("SIGKILL");
        }
      }
    }
  };
  const timer = setTimeout(kill, 120000);
  const interrupt = () => kill();
  process.once("SIGINT", interrupt);
  process.once("SIGTERM", interrupt);
  try {
    await new Promise<void>((resolve, reject) => {
      child.once("error", reject);
      child.once("close", (code) =>
        code === 0 ? resolve() : reject(new Error(`[P0] ${file} falló (exit ${code}).`))
      );
    });
  } finally {
    clearTimeout(timer);
    process.off("SIGINT", interrupt);
    process.off("SIGTERM", interrupt);
    await writeFile(path.join(cwd, `${file}.log`), chunks.join(""));
  }
}

async function main(): Promise<void> {
  if (process.argv.includes("--dry-run")) {
    console.log(
      JSON.stringify(
        {
          selection,
          suites: suites[selection],
          postgresImage: offline ? null : postgresImage,
          externalSources: false
        },
        null,
        2
      )
    );
    return;
  }
  const runId = randomBytes(16).toString("hex");
  const directory = await mkdtemp(path.join(tmpdir(), `job-radar-test-${runId}-`));
  const database = `job_radar_test_${runId}`;
  const password = randomBytes(24).toString("hex");
  const httpPort = await freePort();
  const env = buildTestEnvironment(process.env, {
    runId,
    directory,
    databaseUrl: `postgresql://job_radar_test:${password}@127.0.0.1:55432/${database}`,
    httpPort,
    mode: offline ? "offline" : "integration"
  });
  let container: string | undefined;
  let pool: Pool | undefined;
  const sourceSha = execFileSync("git", ["rev-parse", "HEAD"], {
    cwd: root,
    encoding: "utf8",
    timeout: 10000
  }).trim();
  const results: { suite: string; status: string; durationMs: number }[] = [];
  console.log(`[P0] Entorno temporal: ${directory}`);
  try {
    if (selection === "baseline" || selection === "job-render") {
      const buildOptions = {
        root,
        envDir: false,
        build: { outDir: "public" },
        define: {
          "import.meta.env.VITE_SUPABASE_URL": JSON.stringify(env.VITE_SUPABASE_URL),
          "import.meta.env.VITE_SUPABASE_ANON_KEY": JSON.stringify(env.VITE_SUPABASE_ANON_KEY)
        }
      };
      execFileSync(
        process.execPath,
        [
          "--import",
          import.meta.resolve("tsx"),
          "--input-type=module",
          "--eval",
          `const { build } = await import(${JSON.stringify(import.meta.resolve("vite"))}); await build(${JSON.stringify(buildOptions)});`
        ],
        { cwd: root, env: { ...env, NODE_ENV: "production" }, stdio: "inherit", timeout: 120000 }
      );
    }
    if (!offline) {
      const endpoint = docker(
        ["context", "inspect", "--format", "{{.Endpoints.docker.Host}}"],
        env
      );
      if (!endpoint.startsWith("npipe://") && !endpoint.startsWith("unix://")) {
        throw new Error(
          "[P0] Solo se admite un motor Docker local; no se ejecutarán pruebas en un host remoto."
        );
      }
      container = docker(
        [
          "run",
          "--detach",
          "--rm",
          "--name",
          `job-radar-test-${runId}`,
          "--label",
          `job-radar-test=${runId}`,
          "--memory",
          "256m",
          "--cpus",
          "1",
          "--publish",
          "127.0.0.1::5432",
          "--tmpfs",
          "/var/lib/postgresql/data",
          "--env",
          "POSTGRES_USER=job_radar_test",
          "--env",
          `POSTGRES_DB=${database}`,
          "--env",
          "POSTGRES_PASSWORD",
          postgresImage
        ],
        { ...env, POSTGRES_PASSWORD: password }
      );
      const port = docker(["port", container, "5432/tcp"], env).match(/^127\.0\.0\.1:(\d+)$/)?.[1];
      if (!port) throw new Error("[P0] Docker no publicó un puerto exclusivamente local.");
      env.TEST_DATABASE_PORT = port;
      env.DATABASE_URL =
        env.TEST_DATABASE_URL = `postgresql://job_radar_test:${password}@127.0.0.1:${port}/${database}`;
      validateTestEnvironment(env, directory);
      pool = new Pool({
        connectionString: env.TEST_DATABASE_URL,
        max: 1,
        connectionTimeoutMillis: 1000
      });
      let ready = false;
      for (let attempt = 0; attempt < 60; attempt++) {
        try {
          await pool.query("SELECT 1");
          ready = true;
          break;
        } catch {
          await delay(500);
        }
      }
      if (!ready) throw new Error("[P0] PostgreSQL desechable no inició dentro del presupuesto.");
      await pool.query(
        await readFile(path.join(root, "tests/fixtures/production-baseline.sql"), "utf8")
      );
      // Job SEO V2: production runs with this additive block applied (it is
      // migrated before the code that reads it is deployed), so every suite
      // gets the same post-migration schema. Its own suite re-applies it to
      // prove idempotency.
      const schema = await readFile(path.join(root, "src/db/schema.sql"), "utf8");
      const archiveBlock = /-- BEGIN job-archive\r?\n([\s\S]*?)-- END job-archive/.exec(schema)?.[1];
      if (!archiveBlock) throw new Error("[P0] Missing job-archive schema block.");
      await pool.query(archiveBlock);
      const seoBlock = /-- BEGIN job-seo-v2\r?\n([\s\S]*?)-- END job-seo-v2/.exec(schema)?.[1];
      if (!seoBlock) throw new Error("[P0] schema.sql no contiene el bloque job-seo-v2.");
      await pool.query(seoBlock);
      // Company identity keys: same rule — production gets this block (via
      // scripts/migrate-company-identity.ts) before the code reading it ships.
      const identityBlock = /-- BEGIN company-identity\r?\n([\s\S]*?)-- END company-identity/.exec(schema)?.[1];
      if (!identityBlock) throw new Error("[P0] schema.sql no contiene el bloque company-identity.");
      await pool.query(identityBlock);
      // Official-vacancy projection columns (ADR 0006 §10): migrated before
      // the code that reads them ships, like the two blocks above.
      const projectionBlock = /-- BEGIN direct-projection\r?\n([\s\S]*?)-- END direct-projection/.exec(schema)?.[1];
      if (!projectionBlock) throw new Error("[P0] schema.sql no contiene el bloque direct-projection.");
      await pool.query(projectionBlock);
      // 410 tombstone lookup by job_id: backfilled before the code ships.
      const purgedBlock = /-- BEGIN purged-lookup\r?\n([\s\S]*?)-- END purged-lookup/.exec(schema)?.[1];
      if (!purgedBlock) throw new Error("[P0] schema.sql no contiene el bloque purged-lookup.");
      await pool.query(purgedBlock);
      await pool.query("INSERT INTO test_sandbox (run_id) VALUES ($1)", [runId]);
      await pool.end();
      pool = undefined;
    }
    for (const suite of suites[selection]) {
      const started = Date.now();
      try {
        await executeSuite(suite, env, directory);
        results.push({ suite, status: "passed", durationMs: Date.now() - started });
      } catch (error) {
        results.push({ suite, status: "failed", durationMs: Date.now() - started });
        throw error;
      }
    }
  } finally {
    await pool?.end();
    if (container) docker(["stop", "--time", "3", container], env);
    await writeFile(
      path.join(directory, "results.json"),
      JSON.stringify(
        {
          selection,
          baseCommit: sourceSha,
          status:
            results.length === suites[selection].length &&
            results.every((result) => result.status === "passed")
              ? "passed"
              : "failed",
          nodeVersion: process.version,
          postgresImage: offline ? null : postgresImage,
          capturedAt: new Date().toISOString(),
          results,
          syntheticFixture: "production-baseline.sql",
          externalSources: false
        },
        null,
        2
      )
    );
    console.log(`[P0] Evidencia local: ${path.join(directory, "results.json")}`);
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : "[P0] Falló la verificación aislada.");
  process.exitCode = 1;
});
