import assert from "node:assert/strict";
import { test } from "node:test";
import { emptyResumeFacts, type ResumeFacts } from "../src/lib/resume-studio.js";
import { activityQuestions } from "../src/lib/resume-tailor/activity-tools.js";
import { applyConfirmed, replayOps, type AutoOp } from "../src/lib/resume-tailor/auto-ops.js";
import { parseResumeAiConfig } from "../src/resume-studio/ai/config.js";
import { createGateway, type Transport } from "../src/resume-studio/ai/gateway.js";
import { MemoryLedger } from "../src/resume-studio/ai/ledger.js";
import { applyAnswers, autoTailor, relevanceOrder, summaryInVacancyOrder } from "../src/resume-studio/ai/auto-tailor.js";
import { analyzeJob } from "../src/lib/resume-tailor/requirements.js";
import { startTailor } from "../src/resume-studio/ai/tailor-service.js";
import { newClaims } from "../src/lib/resume-tailor/factuality.js";
import { factTexts } from "../src/lib/resume-tailor/evidence.js";

// R4f — the automatic adaptation: everything on the server with the R4e guards,
// questions at the end, every change undoable. Synthetic data only.

function cv(): ResumeFacts {
  const f = emptyResumeFacts();
  f.basics.fullName = "Ana Prueba";
  f.basics.email = "ana@example.com";
  f.basics.city = "Bogotá";
  f.basics.headline = "QA Analyst";
  f.summary = "QA analyst with experience in manual and automated testing of web applications.";
  f.experience = [
    {
      id: "e1", source: "user", sourceSpan: null, role: "QA Analyst", company: "Demo S.A.S.", city: "", startDate: "2021-01", endDate: "", current: true,
      bullets: [
        { id: "b1", source: "user", sourceSpan: null, text: "Executed performance testing of the payments API to find bottlenecks." },
        { id: "b2", source: "user", sourceSpan: null, text: "Designed test cases for the web checkout with Postman." }
      ]
    }
  ] as any;
  f.skills = [{ id: "s1", source: "user", sourceSpan: null, name: "Postman" }] as any;
  return f;
}

test("R4F-ACTIVITY «performance testing» without a tool asks «¿con qué?» with JMeter first when the vacancy asks it; a family the CV already names is not asked", () => {
  const qs = activityQuestions(cv(), "QA Engineer\nExperience with JMeter for load tests.");
  const perf = qs.find((q) => q.id === "act-performance");
  assert.ok(perf, "performance is asked");
  assert.equal(perf!.options[0], "JMeter");
  assert.equal(perf!.asked, true);
  assert.equal(perf!.experienceId, "e1");
  // Postman is already in the CV: no «¿con qué hiciste pruebas de API?».
  assert.equal(qs.find((q) => q.id === "act-api"), undefined);
});

test("R4F-OPS undo = not replaying: the CV with an op off is exactly the CV without it", () => {
  const base = cv();
  const ops: AutoOp[] = [
    { id: "h", kind: "headline", text: "QA Analyst · Performance Testing", before: base.basics.headline, why: "x" },
    { id: "s", kind: "skill", name: "SQL", why: "x" }
  ];
  const all = replayOps(base, ops);
  assert.equal(all.basics.headline, "QA Analyst · Performance Testing");
  assert.ok(all.skills.some((s) => s.name === "SQL"));
  const withoutTitle = replayOps(base, ops, new Set(["h"]));
  assert.equal(withoutTitle.basics.headline, "QA Analyst");
  assert.ok(withoutTitle.skills.some((s) => s.name === "SQL"));
});

test("R4F-CONFIRMED a confirmed tool goes INTO the bullet it rephrases; an unconfirmed new tool makes it a new bullet", () => {
  const base = cv();
  const withJmeter = applyConfirmed(base, "e1", "Executed performance testing of the payments API with JMeter to find bottlenecks.", ["JMeter"]);
  assert.equal(withJmeter.experience[0].bullets.length, 2, "replaced, not duplicated");
  assert.match(withJmeter.experience[0].bullets[0].text, /JMeter/);
  const sneaky = applyConfirmed(base, "e1", "Executed performance testing of the payments API with JMeter and Selenium to find bottlenecks.", ["JMeter"]);
  assert.equal(sneaky.experience[0].bullets.length, 3, "Selenium was not confirmed: added apart, the original stays");
});

const answer = (text: string, ids: string[] = []) => ({
  content: JSON.stringify({ text, supportingFactIds: ids, why: "Muestra el requisito.", question: "", reply: "" }),
  usage: { promptTokens: 100, completionTokens: 30, cachedTokens: 0 },
  finishReason: "stop"
});
function gatewayWith(transport: Transport) {
  return createGateway({ config: parseResumeAiConfig({ RESUME_AI_PROVIDER: "mock" }), ledger: new MemoryLedger(), transport });
}
const ctx = { userId: "c0000000-0000-4000-8000-000000000001", adaptationId: "c0000000-0000-4000-8000-000000000002" };

test("R4F-AUTO the whole adaptation runs on the server: every applied text is backed by the CV; the score never goes down; questions come at the end", async () => {
  const base = cv();
  const job = { title: "QA Engineer", description: "Requirements:\n- Experience with performance testing of APIs\n- Experience with Docker\n- Experience with JMeter\nResponsibilities:\n- Test web applications" };
  // A model that rewrites with the CV's own words (or tries to invent «Docker»).
  const g = gatewayWith(async (req) => {
    if (req.promptId === "card_draft") return answer("Executed performance testing of the payments API to find bottlenecks and validate response times.", ["b1"]);
    if (req.promptId === "card_headline") return answer("QA Analyst", ["headline"]);
    if (req.promptId === "card_summary") return answer("QA analyst with experience in performance testing of APIs and manual and automated testing of web applications.", ["summary", "b1"]);
    if (req.promptId === "job_requirements" || req.promptId === "evidence_map") return { content: "{}", usage: { promptTokens: 10, completionTokens: 5, cachedTokens: 0 }, finishReason: "stop" };
    return answer("", []);
  });
  const start = await startTailor(g, ctx, { facts: base, title: job.title, description: job.description });
  const r = await autoTailor(g, ctx, start, base, job);
  const finalFacts = replayOps(base, r.ops);
  const sources = [factTexts(base).map((f) => f.text).join("\n")];
  for (const op of r.ops) {
    if (op.kind === "skill" || op.kind === "order") continue;
    assert.deepEqual(newClaims(op.text, sources), [], `nothing new in «${op.text}»`);
  }
  assert.ok(r.after >= r.before, "never lower");
  assert.equal(replayOps(base, r.ops).experience[0].bullets.length, finalFacts.experience[0].bullets.length);
  assert.ok(r.questions.some((q) => q.kind === "tool" && q.skill === "Docker"), "Docker is ASKED, never written");
  assert.ok(!finalFacts.skills.some((s) => s.name === "Docker"));
  assert.ok(r.questions.length <= 7);
});

test("R4F-ANSWERS «No» writes nothing; «Sí, JMeter, en esa experiencia» adds the skill and a bullet backed by the answer", async () => {
  const base = cv();
  const g = gatewayWith(async (req) => (req.promptId === "card_rewrite" ? answer("Executed performance testing of the payments API with JMeter to find bottlenecks.", ["b1"]) : answer("")));
  const q = { id: "act-performance", kind: "activity" as const, question: "¿Con qué herramienta?", label: "pruebas de performance", options: ["JMeter", "k6"], suggested: "e1", asked: true };
  const none = await applyAnswers(g, ctx, base, []);
  assert.deepEqual(none.ops, []);
  const yes = await applyAnswers(g, ctx, base, [{ question: q, answer: { id: q.id, tool: "JMeter", experienceId: "e1" } }]);
  const after = replayOps(base, yes.ops);
  assert.ok(after.skills.some((s) => s.name === "JMeter"));
  assert.match(after.experience[0].bullets[0].text, /JMeter/);
  assert.equal(after.experience[0].bullets.length, 2, "the performance bullet was rewritten, not duplicated");
});

import { guardOps } from "../src/lib/resume-tailor/auto-ops.js";

test("R4F-GUARD an answer that would lower the score as a replacement goes in as a NEW bullet; if that still lowers it, it is dropped", () => {
  const base = cv();
  const replace: AutoOp = { id: "c", kind: "confirmed", experienceId: "e1", text: "Executed performance testing with JMeter.", before: null, why: "x", tools: ["JMeter"], place: "" };
  // A score that rewards «payments API» staying in the CV: replacing b1 loses it.
  const score = (f: ResumeFacts) => (f.experience[0].bullets.some((b) => /payments API/.test(b.text)) ? 10 : 5);
  const [kept] = guardOps(base, [replace], score);
  assert.equal(kept.kind === "confirmed" && kept.add, true);
  assert.equal(replayOps(base, [kept]).experience[0].bullets.length, 3);
  const strict = (f: ResumeFacts) => (f.experience[0].bullets.length > 2 ? 1 : score(f));
  assert.deepEqual(guardOps(base, [replace], strict), [], "still lower: dropped");
});

test("R4F-ORDER same words, the vacancy's order: the bullet that covers a requirement goes first; skills it names go first; nothing moves for an unrelated vacancy", () => {
  const base = cv();
  base.skills = [{ id: "s0", source: "user", sourceSpan: null, name: "Excel" }, ...base.skills] as any;
  const job = analyzeJob({ title: "QA Engineer", description: "Requirements:\n- Experience designing test cases with Postman for web checkout" });
  const op = relevanceOrder(base, job.requirements, "QA Engineer Postman web checkout", "order-1");
  assert.ok(op, "something moves");
  const out = replayOps(base, [op!]);
  assert.equal(out.experience[0].bullets[0].id, "b2", "the Postman bullet goes first");
  assert.equal(out.skills[0].name, "Postman");
  const words = (f: ResumeFacts) => f.experience.flatMap((e) => e.bullets.map((b) => b.text)).sort();
  assert.deepEqual(words(out), words(base), "not one word changes");
  assert.equal(relevanceOrder(base, analyzeJob({ title: "Chef", description: "Requirements:\n- Cook pasta" }).requirements, "Chef pasta", "order-2"), null);
});

test("R4F-SUMMARY-FALLBACK the profile's own sentences, the vacancy's first; same words; null when nothing moves", () => {
  const reqs = analyzeJob({ title: "Data Analyst", description: "Requirements:\n- Experience with SQL queries and Power BI reports" }).requirements;
  const out = summaryInVacancyOrder("QA engineer with 4 years in web testing. Proficient in SQL queries and Power BI reports.", reqs);
  assert.equal(out, "Proficient in SQL queries and Power BI reports. QA engineer with 4 years in web testing.");
  assert.equal(summaryInVacancyOrder("Proficient in SQL queries and Power BI reports. QA engineer.", reqs), null);
  assert.equal(summaryInVacancyOrder("One sentence only about SQL.", reqs), null);
});
