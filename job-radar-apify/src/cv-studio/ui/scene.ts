import type { Trace } from "../../cv-tailor/pipeline.js";
import { bare, clearStops, plainReason } from "./marks.js";
import type { Failure, RunEvent } from "../service/runner.js";

// Lo que se ve mientras el agente trabaja. Cada paso real del servidor se
// parte en momentos cortos; nada se muestra si el servidor no lo contó antes.

export type NeedState = "new" | "yes" | "near" | "no" | "ask";
export interface PaperJob {
  role: string;
  company: string;
  lines: { id: number; text: string }[];
  /** Líneas que todavía van a cambiar; las demás (empresa, fechas) ya están en el título. */
  uses: number[] | null;
  /** Los textos nuevos que ya se ven. */
  bullets: Trace[];
  state: "raw" | "writing" | "done";
}
export interface Dock {
  tone: "read" | "find" | "write" | "stop" | "done";
  title: string;
  quote?: string;
  note?: string;
  /** Se repite mientras llega una noticia: no se lee en voz alta. */
  filler?: boolean;
}
export interface Scene {
  /** 0 vacante, 1 tu CV, 2 comparar, 3 escribir, 4 revisar, 5 listo. */
  phase: 0 | 1 | 2 | 3 | 4 | 5;
  dock: Dock;
  title: string;
  company: string;
  needs: { term: string; must: boolean; state: NeedState }[];
  name: string;
  /** Líneas que no son de ningún trabajo: antes y después de la experiencia. */
  top: { id: number; text: string }[];
  rest: { id: number; text: string }[];
  jobs: PaperJob[];
  headline: string;
  sentences: Trace[];
  /** Línea original que se está usando, y la pieza que se acaba de escribir. */
  line: number | null;
  fresh: string | null;
  caught: { text: string; problem: string }[];
  failed: Failure | null;
}

export const opening: Scene = {
  phase: 0, dock: { tone: "read", title: "Leo la vacante completa" }, title: "", company: "", needs: [], name: "", top: [], rest: [], jobs: [],
  headline: "", sentences: [], line: null, fresh: null, caught: [], failed: null
};

export interface Beat {
  /** Cuánto se queda en pantalla antes del siguiente. */
  ms: number;
  apply: (s: Scene) => Scene;
}

const short = (text: string, max = 130) => (text.length > max ? `${text.slice(0, max).replace(/\s+\S*$/, "")}…` : text);
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
const setNeed = (s: Scene, term: string, state: NeedState) => s.needs.map((n) => (n.term === term ? { ...n, state } : n));

/** Mientras se compara la vacante con el CV (lo más largo sin noticias), se ve qué punto se busca. */
export function waiting(s: Scene, turn: number): Beat | null {
  if (!s.name || !s.needs.length || s.phase > 2 || s.needs.some((n) => n.state !== "new")) return null;
  const { term } = s.needs[turn % s.needs.length];
  return { ms: 1700, apply: (now) => ({ ...now, phase: 2, dock: { tone: "find", title: `Busco en tu CV: ${short(term, 60)}`, filler: true } }) };
}

/** Los puntos como los va a leer en el resultado: lo que el informe ya no pregunta (vive en la misma ciudad) sale, y lo que agrega entra. */
const settled = (needs: Scene["needs"], e: Extract<RunEvent, { type: "match" }>): Scene["needs"] => {
  const state = (term: string): NeedState | null => (e.covered.some((c) => c.term === term) ? "yes" : e.near.some((c) => c.term === term) ? "near" : e.missing.includes(term) ? "no" : !e.confirm || e.confirm.includes(term) ? "ask" : null);
  return [
    ...needs.flatMap((n) => { const now = state(n.term); return now ? [{ ...n, state: now }] : []; }),
    // Lo que el informe separó o nombró de otra forma también entra: la suma es la misma que en el resultado.
    ...[...new Set([...e.covered.map((c) => c.term), ...e.near.map((c) => c.term), ...e.missing, ...(e.confirm ?? [])])].filter((term) => !needs.some((n) => n.term === term)).map((term) => ({ term, must: true, state: state(term)! }))
  ];
};

export function beatsOf(e: RunEvent): Beat[] {
  const one = (ms: number, apply: Beat["apply"]): Beat[] => [{ ms, apply }];
  switch (e.type) {
    case "queued":
      return one(300, (s) => ({ ...s, dock: { tone: "read", title: e.ahead > 1 ? `Hay ${e.ahead - 1} antes que tú. Empiezo en un momento.` : "Empiezo en un momento." } }));
    case "started":
      return one(300, (s) => ({ ...s, dock: opening.dock }));
    case "job":
      return one(1500, (s) => ({
        ...s, phase: 1, title: e.title, company: e.company, needs: e.needs.map((n) => ({ ...n, state: "new" as const })),
        dock: { tone: "read", title: "Ya sé qué pide la vacante", note: s.name ? undefined : "Ahora leo tu CV, línea por línea." }
      }));
    case "cv":
      return one(1500, (s) => {
        const own = new Set(e.jobs.flatMap((j) => j.lines));
        const first = Math.min(...own, Infinity);
        const loose = e.lines.filter((l) => !own.has(l.id));
        return {
          ...s, phase: s.needs.length ? 2 : 1, name: e.name, top: loose.filter((l) => l.id < first), rest: loose.filter((l) => l.id > first),
          jobs: e.jobs.map((j) => ({ role: j.role, company: j.company, lines: e.lines.filter((l) => j.lines.includes(l.id)), uses: null, bullets: [], state: "raw" as const })),
          dock: {
            tone: "read", title: `Entendí tu CV: ${plural(e.jobs.length, "experiencia", "experiencias")}${e.education ? ` y ${plural(e.education, "estudio o curso", "estudios y cursos")}` : ""}`,
            note: e.removed.includes("texto dirigido a la IA") ? "Quité un texto dirigido a una IA: a ti no te ayuda y no sale en tu CV." : e.removed.length ? "Dejé por fuera datos que no deben ir en un CV, como la cédula o la edad." : "Ahora busco en tus líneas lo que pide la vacante."
          }
        };
      });
    case "match": {
      // La última lectura del informe: los puntos quedan como los va a leer en el resultado, sin otra animación.
      if (e.final) return one(0, (s) => ({ ...s, needs: settled(s.needs, e) }));
      return [
        ...e.covered.slice(0, 7).map((c): Beat => ({
          ms: 850, apply: (s) => ({ ...s, phase: 2, needs: setNeed(s, c.term, "yes"), line: c.line, dock: { tone: "find", title: `«${c.term}»: mira esta línea`, quote: short(bare(c.quote)) } })
        })),
        ...e.near.slice(0, 2).map((c): Beat => ({
          ms: 850, apply: (s) => ({ ...s, phase: 2, needs: setNeed(s, c.term, "near"), line: null, dock: { tone: "find", title: `«${c.term}»: compáralo con esta línea`, quote: c.note ? undefined : short(bare(c.quote)), note: c.note }  })
        })),
        {
          ms: 1500,
          apply: (s) => ({
            ...s, phase: 3, line: null, needs: settled(s.needs, e),
            dock: { tone: "find", title: "Ya comparé tu CV con la vacante", note: e.fit === "no" ? "Esta vacante pide otra experiencia. Igual ordeno lo tuyo, sin inventar." : e.missing.length ? "Lo que no está en tu CV no lo voy a escribir." : "Ahora lo escribo con las palabras de la vacante." }
          })
        }
      ];
    }
    case "writing":
      return one(350, (s) => ({
        ...s, phase: 3, jobs: s.jobs.map((j, i) => (i === e.job && j.state === "raw" ? { ...j, state: "writing" } : j)),
        dock: s.dock.tone === "write" ? s.dock : { tone: "write", title: `Escribo tu experiencia${e.role ? ` como ${e.role}` : ""}` }
      }));
    case "caught":
      // Un ajuste menor de palabras no es una frase inventada: mostrarlo tachado confunde.
      if (!clearStops([e]).length) return [];
      return one(1500, (s) => ({ ...s, caught: [...s.caught, { text: e.text, problem: e.problem }], fresh: null, line: null, dock: { tone: "stop", title: "Frené una frase", quote: short(e.text), note: short(plainReason(e.problem), 110) } }));
    case "bullets":
      return [
        ...e.bullets.map((b, k): Beat => ({
          ms: 1050,
          apply: (s) => ({
            ...s, phase: Math.max(3, s.phase) as Scene["phase"], line: null, fresh: b.id,
            jobs: s.jobs.map((j, i) => (i === e.job ? { ...j, role: e.role || j.role, bullets: e.bullets.slice(0, k + 1), uses: e.bullets.flatMap((x) => x.from.map((f) => f.line)), state: "writing" } : j)),
            dock: { tone: "write", title: b.terms.length ? `Ahora dice «${b.terms[0]}»` : b.how === "original" ? "Esta línea queda con tus palabras" : "Más claro, con lo mismo que hiciste", quote: short(b.from.map((f) => bare(f.text)).join(" / ")) }
          })
        })),
        { ms: 250, apply: (s) => ({ ...s, fresh: null, jobs: s.jobs.map((j, i) => (i === e.job ? { ...j, state: "done", bullets: e.bullets } : j)) }) }
      ];
    case "summary":
      return one(1700, (s) => ({ ...s, headline: e.headline, sentences: e.sentences, line: null, fresh: "headline", dock: { tone: "write", title: "Tu perfil abre con lo que más pesa", quote: short(e.sentences.filter((t) => t.how === "adapted").flatMap((t) => t.from.map((f) => bare(f.text)))[0] ?? "") || undefined } }));
    case "checked":
      return one(1500, (s) => ({ ...s, phase: 4, fresh: null, line: null, dock: { tone: "done", title: `Revisé ${plural(e.texts, "texto", "textos")} contra tu CV`, note: clearStops(s.caught).length ? `No puse ${plural(clearStops(s.caught).length, "frase", "frases")}: tu CV no ${clearStops(s.caught).length === 1 ? "la respalda" : "las respalda"}.` : "Todo tiene de dónde salir." } }));
    case "done":
      return one(700, (s) => ({ ...s, phase: 5, dock: { tone: "done", title: "Tu CV está listo" } }));
    case "failed":
      return one(0, (s) => ({ ...s, failed: e.why }));
  }
}

/** Si el agente va más rápido que la pantalla, los momentos se acortan: nunca se espera por la animación. */
export function pace(waiting: Beat[], finished: boolean): number {
  const left = waiting.reduce((n, b) => n + b.ms, 0);
  const room = finished ? 5_000 : 9_000;
  return left > room ? Math.max(0.16, room / left) : 1;
}

export const STEPS = ["Vacante", "Tu CV", "Comparar", "Escribir", "Revisar"] as const;
