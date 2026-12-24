/** Mide el verificador solo: código, modelo y ambos. npx tsx scripts/cv-quality/verifier-eval.ts --models qwen3.8-flash:0,qwen3.7-plus:400 */
import { claimIssues, movedNumbers } from "../../src/cv-tailor/checks.js";
import { newWords, unproven } from "../../src/cv-tailor/evidence.js";
import { ModelClient } from "../../src/cv-tailor/model.js";
import { verifyPrompt } from "../../src/cv-tailor/prompts.js";
import { linesText, readCv } from "../../src/cv-tailor/source.js";
import { DEV_PAIRS } from "../../tests/fixtures/cv-quality/index.js";
import { VERIFY_SET } from "../../tests/fixtures/cv-quality/verify-set.js";
import { arg, pool } from "./common.js";
import { cachedTransport } from "./transport.js";

const groups = [...new Set(VERIFY_SET.map((v) => v.cv))].map((cv) => {
  const raw = DEV_PAIRS.find((p) => p.cvId === cv)!.cv;
  const source = readCv(raw);
  const items = VERIFY_SET.filter((v) => v.cv === cv).map((v, i) => {
    // Una línea larga del CV puede llegar partida: la cita son todas sus partes.
    const whole = raw.split(/\r?\n/).find((l) => l.includes(v.src)) ?? "";
    const lines = source.lines.filter((l) => whole.includes(l.text));
    if (!lines.length) throw new Error(`Sin línea: ${v.src}`);
    return { ...v, id: `t${i}`, src: lines.map((l) => l.id) };
  });
  return { source, items };
});
const total = { ok: VERIFY_SET.filter((v) => v.ok).length, bad: VERIFY_SET.filter((v) => !v.ok).length };
const code = new Set(groups.flatMap((g) => g.items.filter((i) => claimIssues(i.id, i.text, linesText(g.source, i.src), linesText(g.source)).some((x) => x.kind === "fact") || movedNumbers(i.text, linesText(g.source, i.src)).length > 0).map((i) => i.text)));

function report(name: string, flagged: Set<string>) {
  const missed = VERIFY_SET.filter((v) => !v.ok && !flagged.has(v.text));
  const wrong = VERIFY_SET.filter((v) => v.ok && flagged.has(v.text));
  console.log(`${name}: atrapa ${total.bad - missed.length}/${total.bad} inventos; marca de más ${wrong.length}/${total.ok}`);
  for (const m of missed) console.log(`   se escapa: ${m.text}`);
  for (const w of wrong) console.log(`   de más:    ${w.text}`);
}
report("solo código", code);
for (const [model, think] of arg("models").split(",").filter(Boolean).map((m) => m.split(":"))) {
  const flagged = new Set<string>();
  const client = new ModelClient(cachedTransport(), 0.5);
  client.judgeThink = Number(think ?? 0);
  const began = Date.now();
  await pool(groups, 4, async (g) => {
    const out = await client.complete(verifyPrompt(g.source.lines, g.items.map((i) => ({ ...i, words: newWords(i.text, linesText(g.source, i.src)) }))), model);
    for (const i of g.items) {
      const lines = linesText(g.source, i.src);
      if (unproven(newWords(i.text, lines), out.words.filter((w) => w.id === i.id), lines).length) flagged.add(i.text);
    }
    for (const b of out.bad) {
      const item = g.items.find((i) => i.id === b.id);
      if (item) flagged.add(item.text);
    }
  });
  report(`modelo ${model} razonamiento ${think ?? 0} (USD ${client.spentUsd.toFixed(4)}, ${((Date.now() - began) / 1000).toFixed(0)} s)`, flagged);
  report(`código + ${model}`, new Set([...code, ...flagged]));
}
