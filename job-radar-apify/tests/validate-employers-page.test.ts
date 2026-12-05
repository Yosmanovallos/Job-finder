import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { CONTACT_EMAIL, injectRouteMeta } from "../src/lib/agent-readiness.js";
import {
  EMPLOYERS_PATH,
  EMPLOYERS_SECTIONS,
  LEAD_INTERESTS,
  employerLeadsEnabled,
  validateLead
} from "../src/lib/employers-page.js";
import { ROUTE_META } from "../src/lib/page-meta.js";
import { withServerText } from "../src/lib/route-server-text.js";

// B2B M3: /para-empresas copy in the raw HTML, and the rules of its lead form.
const here = path.dirname(fileURLToPath(import.meta.url));
const indexHtml = fs.readFileSync(path.join(here, "..", "index.html"), "utf-8");
const words = (html: string) =>
  html.replace(/<script[\s\S]*?<\/script>/g, " ").replace(/<[^>]+>/g, " ").replace(/&[a-z#0-9]+;/g, " ").split(/\s+/).filter(Boolean).length;
const appHtml = (html: string) => /<div id="app">([\s\S]*?)<\/div>\s*<script/.exec(html)?.[1] ?? "";

const VALID = {
  company: "Ejemplo SAS",
  contactName: "Ana Pérez",
  contactRole: "Talento humano",
  email: "Ana@Ejemplo.com.co",
  phone: "+57 300 000 0000",
  interest: "informe",
  message: "Queremos las cifras de nuestra empresa.",
  website: "",
  consent: true
};

test("raw HTML of /para-empresas carries its own title, H1, canonical and every section", () => {
  const meta = ROUTE_META[EMPLOYERS_PATH]!;
  assert.ok(meta.title.length <= 60, meta.title);
  assert.ok(meta.description.length <= 155, meta.description);
  const html = injectRouteMeta(indexHtml, EMPLOYERS_PATH, withServerText(EMPLOYERS_PATH, meta));
  assert.ok(html.includes(`<title>${meta.title}</title>`));
  assert.match(html, /<link rel="canonical" href="https:\/\/buscotrabajo\.co\/para-empresas"/);
  const app = appHtml(html);
  assert.ok(app.includes(meta.heading!));
  for (const section of EMPLOYERS_SECTIONS) {
    assert.ok(app.includes(section.heading), section.heading);
    for (const paragraph of section.paragraphs) assert.ok(app.includes(paragraph.slice(0, 50)), paragraph.slice(0, 30));
  }
  assert.ok(app.includes(CONTACT_EMAIL));
  assert.ok(words(app) >= 150, `/para-empresas has ${words(app)} words`);
});

test("copy makes no claims the product can't back", () => {
  const text = [ROUTE_META[EMPLOYERS_PATH]!.description, ...EMPLOYERS_SECTIONS.flatMap((s) => [s.heading, ...s.paragraphs])].join(" ").toLowerCase();
  for (const banned of ["destacad", "verificad", "precio", "$", "cop ", "garantiz", "miles de", "millones"]) {
    assert.ok(!text.includes(banned), `copy says «${banned}»`);
  }
});

test("lead form is off unless explicitly on", () => {
  assert.equal(employerLeadsEnabled({}), false);
  assert.equal(employerLeadsEnabled({ EMPLOYER_LEADS_ENABLED: "false" }), false);
  assert.equal(employerLeadsEnabled({ EMPLOYER_LEADS_ENABLED: "true" }), true);
});

test("validateLead normalizes a valid lead", () => {
  const result = validateLead(VALID);
  assert.ok(result.ok && "value" in result);
  assert.equal(result.value.email, "ana@ejemplo.com.co");
  assert.equal(result.value.interest, "informe");
  assert.equal(result.value.contactRole, "Talento humano");
  const minimal = validateLead({ ...VALID, contactRole: "", phone: "", message: "" });
  assert.ok(minimal.ok && "value" in minimal);
  assert.equal(minimal.value.phone, null);
  assert.equal(minimal.value.contactRole, null);
});

test("validateLead rejects missing consent, bad fields and unknown interests; honeypot is silent", () => {
  for (const [patch, label] of [
    [{ consent: false }, "consent"],
    [{ consent: "true" }, "consent string"],
    [{ company: "A" }, "company"],
    [{ contactName: "" }, "name"],
    [{ email: "ana@" }, "email"],
    [{ email: "ana <x@y.co>" }, "email markup"],
    [{ phone: "llámame" }, "phone"],
    [{ interest: "precio" }, "interest"]
  ] as const) {
    const result = validateLead({ ...VALID, ...patch });
    assert.equal(result.ok, false, label);
  }
  assert.equal(validateLead(null).ok, false);
  assert.equal(validateLead([]).ok, false);
  const spam = validateLead({ ...VALID, website: "http://spam.example" });
  assert.ok(spam.ok && "spam" in spam);
  assert.deepEqual(LEAD_INTERESTS.map((i) => i.id), ["informe", "correccion", "portal-oficial", "otro"]);
});

test("validateLead strips control characters and clips lengths", () => {
  const result = validateLead({ ...VALID, company: `Emp\u0000resa${"x".repeat(300)}`, message: "a\u0007b" });
  assert.ok(result.ok && "value" in result);
  assert.ok(!result.value.company.includes("\u0000"));
  assert.equal(result.value.company.length, 120);
  assert.equal(result.value.message, "ab");
});
