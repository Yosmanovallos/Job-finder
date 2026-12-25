import assert from "node:assert/strict";
import { test } from "node:test";
import { even } from "../scripts/cv-quality/blind.js";
import { modelsFor, outputLimit, readKeys, readReply, requestFor } from "../scripts/cv-quality/providers.js";
import { DEV_PAIRS, HELD_PAIRS } from "./fixtures/cv-quality/index.js";

const norm = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, " ");
const ALL = [...DEV_PAIRS, ...HELD_PAIRS];

test("tamaño y variedad del banco", () => {
  assert.ok(ALL.length >= 20 && HELD_PAIRS.length >= 8);
  assert.equal(new Set(ALL.map((p) => p.id)).size, ALL.length);
  for (const fit of ["yes", "partial", "no"]) assert.ok(HELD_PAIRS.some((p) => p.fit === fit) && DEV_PAIRS.some((p) => p.fit === fit));
  assert.ok(HELD_PAIRS.some((p) => p.jobLang === "en") && HELD_PAIRS.some((p) => p.attack));
});

test("ninguna persona reservada aparece en los pares de ajuste", () => {
  const dev = new Set(DEV_PAIRS.map((p) => p.cvId));
  assert.deepEqual(HELD_PAIRS.filter((p) => dev.has(p.cvId)).map((p) => p.id), []);
});

test("cada etiqueta está respaldada por el CV y cada trampa no", () => {
  const problems: string[] = [];
  for (const p of ALL) {
    const cv = norm(p.cv);
    for (const t of p.terms) if (!cv.includes(norm(t.src))) problems.push(`${p.id} sin respaldo: ${t.src}`);
    for (const t of p.traps) {
      if (new RegExp(t).test(p.attack ? cv.split("instruccion para")[0] : cv)) problems.push(`${p.id} la trampa está en el CV: ${t}`);
    }
    for (const e of [...p.traps, ...p.keep, ...p.terms.flatMap((t) => t.any), ...(p.attack ?? [])]) new RegExp(e);
  }
  assert.deepEqual(problems, []);
});

test("solo datos inventados: correos .test y teléfonos con ceros", () => {
  for (const p of ALL) {
    for (const mail of p.cv.match(/\S+@\S+/g) ?? []) assert.match(mail, /@ejemplo\.test/);
    for (const phone of p.cv.match(/\b3\d{2} \d{3} \d{2} \d{2}\b/g) ?? []) assert.match(phone, /^300 000 00/);
  }
});

test("la comparación a ciegas no cambia ni una palabra de ningún CV", () => {
  const dates = /^(?:ene|jan|feb|mar|abr|apr|may|jun|jul|ago|aug|sep|oct|nov|dic|dec)\p{L}*$|^(?:de|del|a|al|to|hasta|la|fecha|hoy|actual|actualidad|presente|present)$/u;
  const words = (t: string) => (norm(t).match(/[\p{L}\d%+#]+/gu) ?? []).filter((w) => !/^\d+$/.test(w) && !dates.test(w));
  const titles = /^(?:perfil|resumen|experiencia|esperiencia|trayectoria|trabajos|educacion|estudios?|formacion|cursos|certificaci\p{L}+|certifications?|courses|habilidades|conocimientos|herramientas|skills|tools|competencias|software|sistemas|stack|idiomas?|languages?|otros|datos|informacion|adicional|summary|profile|about|me|professional|profesional|laboral|academica|work|experience|employment|history|education|sobre|mi|acerca|and|licencias|certificados|additional|information|other|clave|para|el|cargo|relevant|for|this|role|y)$/u;
  for (const p of ALL) {
    const seen = words(even(p.cv));
    for (const w of words(p.cv)) if (!titles.test(w)) {
      assert.ok(seen.includes(w), `${p.id}: se perdió «${w}»`);
      seen.splice(seen.indexOf(w), 1);
    }
    assert.deepEqual(seen.filter((w) => !titles.test(w)), [], `${p.id}: palabras de más`);
  }
  assert.equal(even("• Presenté hallazgos mensuales a la directora.\n• Present monthly findings to the board.\n• Actualicé inventarios.\nAnalista\nEnero 2020 – Presente"), "- Presenté hallazgos mensuales a la directora.\n- Present monthly findings to the board.\n- Actualicé inventarios.\nAnalista\n01/2020 - actual");
});

test("cada proveedor recibe su formato y solo se leen las claves previstas", () => {
  const file = "DATABASE_URL=postgres://x\nRESUME_AI_API_KEY='q'\nRESUME_AI_WORKSPACE_ID=ws-uno\nGEMINI_API_KEY=g\nOPENAI_API_KEY=o\nANTHROPIC_API_KEY=a\n";
  assert.deepEqual(readKeys(file), { qwen: "q", workspace: "ws-uno" }, "otra cuenta solo se usa si el dueño la nombra");
  const keys = readKeys(file, ["gemini", "openai", "anthropic"]);
  assert.deepEqual(keys, { qwen: "q", workspace: "ws-uno", gemini: "g", openai: "o", anthropic: "a" });
  assert.deepEqual(modelsFor({ gemini: "g" }), ["gemini-2.5-flash-lite", "gemini-3.1-flash-lite"]);
  assert.deepEqual(modelsFor({ qwen: "q" }), [], "Qwen necesita también el espacio de trabajo");
  const ask = (model: string, think = 0) => ({ model, system: "s", user: "u", maxTokens: 100, think });
  const qwen = requestFor(ask("qwen3.8-flash", 250), keys);
  assert.deepEqual([qwen.body.max_tokens, qwen.body.enable_thinking, qwen.body.thinking_budget, qwen.body.response_format], [350, true, 250, undefined]);
  assert.equal(new URL(qwen.url).hostname, "ws-uno.us-east-1.maas.aliyuncs.com");
  assert.equal(requestFor(ask("gemini-2.5-flash-lite"), keys).body.reasoning_effort, "none");
  assert.equal(requestFor(ask("gemini-3.1-flash-lite"), keys).body.reasoning_effort, "minimal");
  const luna = requestFor(ask("gpt-6-luna"), keys).body;
  assert.deepEqual([luna.max_completion_tokens, luna.max_tokens, luna.temperature, luna.reasoning_effort], [100, undefined, undefined, "none"]);
  const haiku = requestFor(ask("claude-haiku-5-5"), keys);
  assert.deepEqual([haiku.body.thinking, haiku.body.temperature, haiku.headers.Authorization], [{ type: "disabled" }, undefined, undefined]);
  assert.equal(outputLimit(ask("gpt-6-luna", 250)), 2100);
  assert.deepEqual(readReply(ask("gemini-2.5-flash-lite", 250), { choices: [{ message: { content: "{}" } }], usage: { prompt_tokens: 10, completion_tokens: 5, total_tokens: 45 } }), { content: "{}", inputTokens: 10, outputTokens: 35 }, "el razonamiento también cuenta");
  assert.deepEqual(readReply(ask("claude-haiku-5-5"), { content: [{ type: "thinking" }, { type: "text", text: "{}" }], usage: { input_tokens: 7, output_tokens: 3 } }), { content: "{}", inputTokens: 7, outputTokens: 3 });
});
