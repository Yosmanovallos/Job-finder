/**
 * Mide el lector de links con vacantes reales. Lo pidió el dueño el 2026-12-24
 * («mide al menos 10 vacantes por portal»). Condiciones, aplicadas aquí:
 * - los links salen de la API pública de BuscoTrabajo; un solo GET por link,
 *   uno tras otro y con pausa; robots.txt respetado; sin LinkedIn, sin inicio
 *   de sesión y sin reintentar un bloqueo;
 * - no se consulta nuestra base: es el peor caso. En el sitio, lo que ya
 *   tenemos guardado se lee sin tocar el portal.
 *
 *   npx tsx scripts/cv-quality/links.ts                        (solo muestra el plan)
 *   npx tsx scripts/cv-quality/links.ts --allow-live-sources   (en vivo)
 *   … --only "Portal oficial"                                  (una sola fuente)
 *   … --urls archivo.txt                                       (un link por línea, sin consultar la API)
 *
 * Deja en BT_CV_OUT/links.json el resultado y el texto leído, para revisarlo.
 */
import { createHash } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { boundedGet } from "../../src/direct/http.js";
import { readAtsPosting } from "../../src/cv-studio/job-link/ats.js";
import type { JobSnapshot } from "../../src/cv-studio/job-link/job-snapshot.js";
import { classifyLink } from "../../src/cv-studio/job-link/link-kind.js";
import { resolveJobLink, type JobLinkResult, type ResolverDeps } from "../../src/cv-studio/job-link/resolve.js";
import { arg, OUT_DIR } from "./common.js";
import { safeFetchHtml } from "../../src/cv-studio/job-link/safe-fetch.js";

const API = "https://buscotrabajo.co/api/v1/jobs";
const only = process.argv.includes("--only") ? process.argv[process.argv.indexOf("--only") + 1] : "";
const PLAN: { source: string; take: number }[] = [
  { source: "Computrabajo", take: 12 },
  { source: "Elempleo", take: 12 },
  { source: "Magneto", take: 12 },
  { source: "Portal oficial", take: 12 }
].filter((p) => !only || p.source === only);
const PAUSE_MS = 2_000;
const live = process.argv.includes("--allow-live-sources");
const outFile = join(OUT_DIR, arg("urls") ? "links-lista.json" : only ? `links-${only.toLowerCase().replace(/\W+/g, "-")}.json` : "links.json");

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

interface Candidate {
  source: string;
  url: string;
}

// The public API returns 3 vacancies per call, 5 calls/min and 25/day per
// client (src/lib/public-api-policy.ts): different searches, one call every
// 13 s, at most 16 calls (some of the day's quota went to checking the API).
const SEARCHES = ["", "auxiliar", "vendedor", "analista", "asesor", "operario", "ingeniero", "conductor", "enfermera", "contador", "tecnico", "coordinador", "practicante", "gerente"];
const MAX_API_CALLS = 22;
const API_PAUSE_MS = 13_000;

async function candidates(): Promise<Candidate[]> {
  const picked: Candidate[] = [];
  const seenUrls = new Set<string>();
  const seenHosts = new Map<string, number>();
  let calls = 0;
  for (const { source, take } of PLAN) {
    let count = 0;
    for (const search of SEARCHES) {
      if (count >= take || calls >= MAX_API_CALLS) break;
      const query = new URLSearchParams({ country: "CO", sources: source, limit: "3" });
      if (search) query.set("search", search);
      if (calls > 0) await sleep(API_PAUSE_MS);
      calls++;
      let response;
      try {
        response = await boundedGet(`${API}?${query}`);
      } catch (error) {
        // Nuestra API tiene un cupo diario: al primer «espera» se deja de pedir.
        if (/429/.test((error as Error).message)) return picked;
        console.warn(`[links] API ${source}/${search || "-"}: ${(error as Error).message}`);
        continue;
      }
      if (response.status === 429) return picked;
      if (response.status !== 200) {
        console.warn(`[links] API ${source}/${search || "-"}: HTTP ${response.status}`);
        continue;
      }
      const body = JSON.parse(response.body) as { jobs?: { applicationUrl?: string | null }[]; data?: { applicationUrl?: string | null }[] };
      for (const job of body.jobs ?? body.data ?? []) {
        const url = job.applicationUrl;
        if (!url || count >= take || seenUrls.has(url)) continue;
        const kind = classifyLink(url);
        if (!kind || kind.kind === "paste_only") continue; // never LinkedIn or login sites
        const host = new URL(url).hostname;
        // Spread "Portal oficial" across employers: at most 2 links per host.
        if (source === "Portal oficial" && /(^|\.)(magneto365|elempleo|computrabajo)\.com/.test(host)) continue;
        if (source === "Portal oficial" && (seenHosts.get(host) ?? 0) >= 2) continue;
        seenHosts.set(host, (seenHosts.get(host) ?? 0) + 1);
        seenUrls.add(url);
        picked.push({ source, url });
        count++;
      }
    }
  }
  return picked;
}

/** What the page GET answered, for the row (status and final host only). */
let lastFetch: { status: number | null; finalHost: string | null; error: string | null } | null = null;

function liveDeps(): ResolverDeps {
  let lastHost = "";
  const pace = async (url: string) => {
    const host = new URL(url).hostname;
    if (host === lastHost) await sleep(PAUSE_MS);
    lastHost = host;
  };
  return {
    // No database: the worst case, every link goes live.
    ourJobDraft: async () => null,
    findJobIdByUrl: async () => null,
    findJobIdByPosting: async () => null, findAlike: async () => [], findSameJob: async () => null,
    getCached: async () => null,
    putCached: async () => undefined,
    readAts: async (ref) => {
      await sleep(PAUSE_MS);
      return readAtsPosting(ref);
    },
    fetchHtml: async (url) => {
      await pace(url);
      try {
        const page = await safeFetchHtml(url);
        lastFetch = { status: page.status, finalHost: new URL(page.finalUrl).hostname, error: null };
        return page;
      } catch (error) {
        lastFetch = { status: null, finalHost: null, error: (error as { code?: string }).code ?? "error" };
        throw error;
      }
    }
  };
}

/** Lo leído, para revisar a mano que sea la vacante completa. Queda solo en este computador. */
function shape(snapshot: JobSnapshot) {
  return {
    via: snapshot.via,
    hasCompany: snapshot.company !== null,
    hasLocation: snapshot.location !== null,
    hasSalary: snapshot.salary !== null,
    hasDatePosted: snapshot.datePosted !== null,
    hasValidThrough: snapshot.validThrough !== null,
    descriptionChars: snapshot.description.length,
    title: snapshot.title,
    company: snapshot.company,
    description: snapshot.description
  };
}

async function main() {
  console.log(`[links] ${live ? "EN VIVO" : "--dry-run"}: ${arg("urls") ? `los de ${arg("urls")}` : PLAN.map((p) => `${p.take} ${p.source}`).join(", ")}.`);
  if (!live) {
    console.log("[links] Nada se descarga sin --allow-live-sources.");
    return;
  }
  const list = arg("urls");
  const picked = list ? (await readFile(list, "utf8")).split(/\s+/).filter((u) => /^https:/.test(u) && !["paste_only", undefined].includes(classifyLink(u)?.kind)).map((u) => ({ source: "Portal oficial", url: u })) : await candidates();
  console.log(`[links] ${picked.length} links elegidos.`);
  const rows: Record<string, unknown>[] = [];
  for (const candidate of picked) {
    const started = Date.now();
    let result: JobLinkResult;
    try {
      lastFetch = null;
      result = await resolveJobLink(candidate.url, liveDeps());
    } catch (error) {
      result = { status: "paste_required", reason: "fetch_failed", sourceUrl: candidate.url, canonicalUrl: null };
      console.warn(`[links] error inesperado: ${(error as Error).name}`);
    }
    const kind = classifyLink(candidate.url);
    const row = {
      source: candidate.source,
      host: new URL(candidate.url).hostname,
      // The path is hashed: the outcome is what matters, not the posting.
      pathHash: createHash("sha256").update(new URL(candidate.url).pathname).digest("hex").slice(0, 12),
      route: kind?.kind === "ats" ? `ats:${kind.ref.ats}` : (kind?.kind ?? "invalid"),
      status: result.status,
      ...(result.status === "resolved" ? shape(result.snapshot) : { reason: result.reason }),
      httpStatus: lastFetch?.status ?? null,
      finalHost: lastFetch?.finalHost ?? null,
      fetchError: lastFetch?.error ?? null,
      ms: Date.now() - started
    };
    rows.push(row);
    console.log(`  ${row.status === "resolved" ? "✔" : "·"} ${row.source.padEnd(14)} ${row.host.padEnd(34)} ${row.status}${"via" in row ? ` via ${row.via}` : ` (${row.reason})`} ${row.ms} ms`);
  }
  const done = rows.filter((row) => row.status === "resolved").length;
  const bySource: Record<string, { total: number; resolved: number }> = {};
  const reasons: Record<string, number> = {};
  for (const row of rows) {
    const entry = (bySource[row.source as string] ??= { total: 0, resolved: 0 });
    entry.total++;
    if (row.status === "resolved") entry.resolved++;
    else reasons[String(row.reason)] = (reasons[String(row.reason)] ?? 0) + 1;
  }
  const summary = {
    date: new Date().toISOString(),
    total: rows.length,
    resolved: done,
    percent: rows.length ? Math.round((done / rows.length) * 1000) / 10 : 0,
    bySource,
    pasteReasons: reasons,
    note: "Peor caso: sin consultar nuestra base (paso 1b). Solo lectura, robots.txt respetado, un GET por link."
  };
  console.log(JSON.stringify(summary, null, 2));
  await writeFile(outFile, `${JSON.stringify({ summary, rows }, null, 2)}\n`, "utf8");
}

main().catch((error) => {
  console.error(`[links] ${(error as Error).message}`);
  process.exit(1);
});
