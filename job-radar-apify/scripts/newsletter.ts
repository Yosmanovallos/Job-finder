/**
 * Weekly newsletter (openspec/changes/weekly-newsletter).
 *
 *   npx tsx scripts/newsletter.ts preview [--out DIR]                 public site only: no database, no Resend
 *   npx tsx scripts/newsletter.ts check --allow-remote-db             reads consents and Resend, writes nothing
 *   npx tsx scripts/newsletter.ts draft --execute --allow-remote-db   syncs contacts and creates DRAFTS
 *
 * It cannot send: the owner opens the draft in Resend, tests it and presses
 * Send. Logs are public (GitHub Actions): totals only, never an address.
 */
import fs from "node:fs";
import path from "node:path";
import dotenv from "dotenv";
import { SITE_URL } from "../src/lib/job-seo.js";
import { NEWSLETTER_COUNTRIES, NEWSLETTER_JOBS, pickNewsletterJobs, renderNewsletterHtml, type NewsletterJob } from "../src/newsletter/content.js";
import { ResendClient, loadSubscribers, syncContacts } from "../src/newsletter/resend.js";
import type { NewsletterCountry } from "../src/lib/newsletter-consent.js";
import { assertDirectDatabaseAllowed } from "../src/direct/db-guard.js";

dotenv.config();

const COUNTRIES: NewsletterCountry[] = ["CO", "VE"];

async function buildEdition(country: NewsletterCountry): Promise<string> {
  const jobs: NewsletterJob[] = [];
  // The public listing, one city at a time: it is cached and bounded.
  for (const city of NEWSLETTER_COUNTRIES[country].cities) {
    const query = new URLSearchParams({ country, cities: city, freshness: "7d", limit: "40" });
    const response = await fetch(`${SITE_URL}/api/jobs?${query}`, { signal: AbortSignal.timeout(30_000) });
    if (!response.ok) throw new Error(`La web respondió ${response.status} al leer vacantes de ${city}.`);
    jobs.push(...((await response.json()) as { jobs: NewsletterJob[] }).jobs);
  }
  const picked = pickNewsletterJobs(jobs, country);
  if (picked.length < NEWSLETTER_JOBS) throw new Error(`${country}: solo ${picked.length} vacantes cumplen las reglas.`);
  for (const job of picked) console.log(`[boletín] ${country}: ${job.title} | ${job.company} | ${job.location}`);
  return renderNewsletterHtml(country, picked);
}

async function main(): Promise<void> {
  const [mode] = process.argv.slice(2);
  if (mode === "preview") {
    const index = process.argv.indexOf("--out");
    const out = index > 0 ? process.argv[index + 1] : undefined;
    for (const country of COUNTRIES) {
      const html = await buildEdition(country);
      if (out) {
        fs.mkdirSync(out, { recursive: true });
        fs.writeFileSync(path.join(out, `boletin-${country}.html`), html);
      }
    }
    return;
  }
  if (mode !== "check" && mode !== "draft") throw new Error("Usa preview, check o draft.");
  const execute = mode === "draft" && process.argv.includes("--execute");
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) throw new Error("Falta RESEND_API_KEY.");
  assertDirectDatabaseAllowed(process.env.DATABASE_URL, process.argv);

  const { pool } = await import("../src/db/client.js");
  let subscribers;
  try {
    subscribers = await loadSubscribers(pool);
  } finally {
    await pool.end();
  }
  // Editions first: a failure here leaves Resend untouched.
  const editions = new Map<NewsletterCountry, string>();
  if (mode === "draft") {
    for (const country of COUNTRIES) {
      if (subscribers.some((subscriber) => subscriber.country === country)) editions.set(country, await buildEdition(country));
    }
  }
  const client = new ResendClient(apiKey);
  const { plan, segmentIds } = await syncContacts(client, subscribers, execute);
  console.log(
    `[boletín] Destinatarios: CO ${plan.recipients.CO}, VE ${plan.recipients.VE}. ` +
      `Altas ${plan.create.length}, a segmento ${plan.addToSegment.length}, fuera ${plan.removeFromSegment.length}.${execute ? "" : " No se escribió nada."}`
  );
  if (!execute) return;
  const day = new Date().toISOString().slice(0, 10);
  const names = new Set((await client.broadcasts()).map((broadcast) => broadcast.name));
  for (const [country, html] of editions) {
    const name = `boletin-${country}-${day}`;
    if (plan.recipients[country] === 0) continue;
    if (names.has(name)) {
      console.log(`[boletín] ${name} ya existe; no se crea otro.`);
      continue;
    }
    await client.createDraft(country, segmentIds[country]!, name, html);
    console.log(`[boletín] Borrador ${name} creado. Revísalo y envíalo en Resend > Broadcasts.`);
  }
}

main().catch((error) => {
  console.error("[boletín] Falló:", (error as Error)?.message || "error desconocido");
  process.exit(1);
});
