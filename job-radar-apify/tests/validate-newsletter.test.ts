// openspec/changes/weekly-newsletter: pure, offline checks with a fake Resend.
import { test } from "node:test";
import assert from "node:assert/strict";
import { NEWSLETTER_JOBS, pickNewsletterJobs, renderNewsletterHtml, type NewsletterJob } from "../src/newsletter/content.js";
import { NEWSLETTER_CONTACT_LIMIT, ResendClient, planSync, syncContacts } from "../src/newsletter/resend.js";
import { NEWSLETTER_CONSENT_VERSION, newsletterSignupMetadata } from "../src/lib/newsletter-consent.js";

const NOW = new Date("2026-12-23T20:00:00.000Z");
const CITIES = ["Bogotá", "Medellín", "Cali", "Barranquilla", "Bucaramanga", "Cartagena"];
const job = (n: number, over: Partial<NewsletterJob> = {}): NewsletterJob =>
  ({
    jobId: `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`,
    title: `Cargo${n} Prueba${n}`,
    company: `Empresa Real ${n}`,
    location: CITIES[n % CITIES.length],
    country: "CO",
    source: "Elempleo",
    url: `https://example.com/${n}`,
    publishedAt: "2026-12-22T12:00:00.000Z",
    ...over
  }) as NewsletterJob;

test("NL-01 without the tick nothing about the newsletter is stored", () => {
  assert.deepEqual(newsletterSignupMetadata(false, "CO"), {});
  assert.deepEqual(newsletterSignupMetadata(true, "VE"), { bt_newsletter: { version: NEWSLETTER_CONSENT_VERSION, country: "VE" } });
});

test("NL-02 only recent vacancies of named employers in the country, varied", () => {
  const bad = [
    job(20, { publishedAt: "2026-12-10T12:00:00.000Z" }),
    job(21, { company: "Empresa confidencial" }),
    job(22, { company: "J. M." }),
    job(23, { company: "Computrabajo" }),
    job(24, { country: null as never }),
    job(25, { location: "Colombia" }),
    job(26, { publishedAt: "2027-01-10T12:00:00.000Z" })
  ];
  const picked = pickNewsletterJobs([...bad, job(0), job(6), job(1), job(1, { title: "Otro cargo" }), job(2), job(3), job(4)], "CO", NOW);
  assert.equal(picked.length, NEWSLETTER_JOBS);
  assert.equal(new Set(picked.map((item) => item.location)).size, NEWSLETTER_JOBS, "one per city first");
  assert.equal(new Set(picked.map((item) => item.company)).size, NEWSLETTER_JOBS);
  assert.ok(!picked.some((item) => bad.includes(item)));
});

test("NL-03 source text cannot inject HTML nor Resend variables", () => {
  const html = renderNewsletterHtml("CO", [job(1, { title: "<script>x</script> {{{contact.email}}}", company: "A & <b>" })]);
  assert.ok(!html.includes("<script>") && !html.includes("contact.email}") && !html.includes("<b>"));
  assert.equal(html.match(/\{\{\{/g)?.length, 1);
  assert.ok(html.includes("{{{RESEND_UNSUBSCRIBE_URL}}}"));
});

test("NL-04 an opt-out in Resend is final and a missing consent leaves the segment", () => {
  const out = { id: "out", email: "out@example.test", unsubscribed: true };
  const gone = { id: "gone", email: "gone@example.test", unsubscribed: false };
  const known = { id: "known", email: "Known@example.test", unsubscribed: false };
  const plan = planSync(
    [
      { email: "out@example.test", country: "CO" },
      { email: "known@example.test", country: "CO" },
      { email: "new@example.test", country: "VE" }
    ],
    [out, gone, known],
    { CO: [out, gone], VE: [] }
  );
  assert.deepEqual(plan, {
    create: [{ email: "new@example.test", country: "VE" }],
    addToSegment: [{ contactId: "known", country: "CO" }],
    removeFromSegment: [{ contactId: "gone", country: "CO" }],
    recipients: { CO: 1, VE: 1 }
  });
  const many = Array.from({ length: NEWSLETTER_CONTACT_LIMIT + 1 }, (_, n) => ({ email: `u${n}@example.test`, country: "CO" as const }));
  assert.throws(() => planSync(many, [], { CO: [], VE: [] }), /tope gratis/);
});

/** Minimal in-memory Resend that records every write. */
function fakeResend(contacts: Array<{ id: string; email: string; unsubscribed: boolean; segments: string[] }>) {
  const segments: Array<{ id: string; name: string }> = [];
  const writes: Array<{ method: string; path: string; body: Record<string, unknown> | undefined }> = [];
  const fetcher = (async (input: string, init: RequestInit) => {
    const url = new URL(input);
    const body = init.body ? JSON.parse(String(init.body)) : undefined;
    const reply = (value: unknown) => new Response(JSON.stringify(value), { status: 200 });
    if (init.method === "GET") {
      if (url.pathname === "/segments") return reply({ data: segments, has_more: false });
      const segment = url.searchParams.get("segment_id");
      const list = contacts.filter((contact) => !segment || contact.segments.includes(segment));
      const start = url.searchParams.get("after") ? list.findIndex((c) => c.id === url.searchParams.get("after")) + 1 : 0;
      return reply({ data: list.slice(start, start + 100), has_more: list.length > start + 100 });
    }
    writes.push({ method: init.method!, path: url.pathname, body });
    if (url.pathname === "/segments") {
      segments.push({ id: `seg-${segments.length}`, name: body.name });
      return reply({ id: segments[segments.length - 1]!.id });
    }
    if (url.pathname === "/contacts") contacts.push({ id: `c${contacts.length}`, email: body.email, unsubscribed: false, segments: body.segments.map((s: { id: string }) => s.id) });
    return reply({ id: "x" });
  }) as unknown as typeof fetch;
  return { client: new ResendClient("test-key", fetcher, 0), writes };
}

test("NL-05 check writes nothing; sync pages through contacts and never re-subscribes", async () => {
  const existing = Array.from({ length: 150 }, (_, n) => ({ id: `c${n}`, email: `old${n}@example.test`, unsubscribed: true, segments: [] }));
  const { client, writes } = fakeResend(existing);
  const subscribers = [{ email: "old149@example.test", country: "CO" as const }, { email: "new@example.test", country: "CO" as const }];
  const dry = await syncContacts(client, subscribers, false);
  assert.equal(writes.length, 0);
  assert.equal(dry.plan.recipients.CO, 1);
  await syncContacts(client, subscribers, true);
  assert.deepEqual(writes.map((write) => `${write.method} ${write.path}`), ["POST /segments", "POST /contacts"]);
  assert.equal(writes[1]!.body!.email, "new@example.test");
});

test("NL-06 the newsletter is only ever a draft", async () => {
  const { client, writes } = fakeResend([]);
  await client.createDraft("CO", "seg", "boletin-CO-2026-12-23", "<p></p>");
  assert.equal(writes.length, 1);
  assert.equal(writes[0]!.path, "/broadcasts");
  assert.ok(!("send" in writes[0]!.body!) && !("scheduled_at" in writes[0]!.body!));
});

test("NL-07 errors never carry an address", async () => {
  const client = new ResendClient("k", (async () => new Response("person@example.test", { status: 422 })) as unknown as typeof fetch, 0);
  await assert.rejects(client.createContact("person@example.test", "seg"), (error: Error) => /422/.test(error.message) && !/example\.test/.test(error.message));
});
