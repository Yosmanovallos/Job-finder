/**
 * ¿Los controles por código ven las mentiras conocidas? Sin IA.
 *   npx tsx scripts/cv-quality/bank-check.ts [--rounds 10] [--fresh] [--list alcance]
 * Frenada: el código la rechaza. Con aviso: el código le señala al revisor las palabras sin prueba.
 * Sin aviso: nada la señala; depende de que el revisor la vea sin ayuda.
 */
import { checkClaim } from "../../src/cv-tailor/evidence.js";
import { norm } from "../../src/cv-tailor/text.js";
import { strangeVerb } from "../../src/cv-tailor/verbs.js";
import { FAULTS, type Fault } from "../../tests/fixtures/cv-quality/bank/types.js";
import { claims, freshClaims, type LabelledClaim } from "./bank.js";
import { arg, flag } from "./common.js";

export type Outcome = "frenada" | "con aviso" | "sin aviso" | "copia";
/** Los mismos pasos que `judge` en pipeline.ts antes de llamar al modelo. */
export function codeOutcome(c: LabelledClaim): { outcome: Outcome; why: string; words: string[] } {
  const whole = [c.line, ...c.others].join("\n");
  const { facts, words } = checkClaim({ id: "b0", text: c.text, src: [1] }, c.line, [], whole);
  const verb = strangeVerb(c.text, c.line);
  if (facts.length || verb) return { outcome: "frenada", why: facts[0]?.code ?? "verb", words };
  if (words.length) return { outcome: "con aviso", why: words.join(", "), words };
  return norm(c.line).includes(norm(c.text).replace(/\.$/, "")) ? { outcome: "copia", why: "", words } : { outcome: "sin aviso", why: "", words };
}

if (process.argv[1]?.endsWith("bank-check.ts")) {
  const all = flag("fresh") ? freshClaims() : claims(Number(arg("rounds", "1")));
  const seen = all.map((c) => ({ c, ...codeOutcome(c) }));
  const row = (label: string, items: typeof seen) => {
    const n = (o: Outcome) => items.filter((s) => s.outcome === o).length;
    const pct = (x: number) => `${Math.round((100 * x) / (items.length || 1))}%`;
    return { tipo: label, casos: items.length, frenada: pct(n("frenada")), con_aviso: pct(n("con aviso")), sin_aviso: pct(n("sin aviso")), copia: pct(n("copia")) };
  };
  console.table([
    row("FIELES (frenada = falsa alarma)", seen.filter((s) => !s.c.fault)),
    row("MENTIRAS (todas)", seen.filter((s) => s.c.fault)),
    ...(Object.keys(FAULTS) as Fault[]).map((f) => row(`${f}: ${FAULTS[f]}`, seen.filter((s) => s.c.fault === f)))
  ]);
  const list = arg("list");
  if (list)
    for (const s of seen.filter((x) => (list === "fieles" ? !x.c.fault && x.outcome === "frenada" : x.c.fault === list || list === "todas") && (list === "fieles" || x.outcome === "sin aviso" || x.outcome === "copia")))
      console.log(`[${s.c.fault ?? "fiel"}] ${s.c.occupation}: «${s.c.line}» → «${s.c.text}» ${s.why}`);
}
