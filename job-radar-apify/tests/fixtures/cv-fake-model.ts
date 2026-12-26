import type { ModelReply, ModelRequest, Transport } from "../../src/cv-tailor/model.js";

// Un modelo de mentira para el CV de bodega (D01): comprueba la tubería y el
// recorrido sin IA ni gasto. No dice nada sobre la calidad de un modelo real.

const e = (name: string, place: string, date: string, src: number[], detail = "") => ({ name, place, date, detail, src });
const REPLIES: Record<string, unknown> = {
  cv_requirements: {
    title: "Auxiliar Logístico", company: "Operador Logístico Sabana Norte",
    requirements: [
      { term: "Verificación de mercancía", kind: "tarea", must: true, years: 0 }, { term: "Picking", kind: "tarea", must: true, years: 0 },
      { term: "cargue y descargue", kind: "tarea", must: true, years: 0 }, { term: "inventarios cíclicos", kind: "tarea", must: true, years: 0 },
      { term: "montacargas", kind: "licencia", must: false, years: 0 }, { term: "WMS", kind: "herramienta", must: false, years: 0 },
      { term: "turnos rotativos", kind: "condicion", must: true, years: 0 }
    ]
  },
  cv_structure: {
    title: { text: "", src: [] },
    jobs: [
      { kind: "job", role: "Auxiliar de bodega", company: "Distribuciones El Roble Andino SAS", city: "Funza", start: "2020-02", end: "2023-08", head: [12, 13, 14], body: [15, 16, 17, 18, 19] },
      { kind: "job", role: "Surtidor", company: "Supermercados La Cosecha del Sur", city: "", start: "2018-03", end: "2020-01", head: [20, 21, 22], body: [23, 24, 25, 26] },
      { kind: "job", role: "Ayudante", company: "Construcciones varias", city: "", start: "2014", end: "2017", head: [27, 28, 29], body: [30] }
    ],
    education: [e("Bachiller academico", "Colegio Distrital Los Cerezos", "2011", [8])],
    credentials: [e("Curso de manipulación de alimentos", "", "2022", [9]), e("Curso de trabajo en alturas nivel avanzado", "SENA", "2023", [10], "vigente")],
    skills: [], tools: [{ name: "pistola lectora", src: [19] }, { name: "SIIGO", src: [19] }, { name: "Kubernetes", src: [19] }], languages: [], about: [2, 3, 4, 5, 6]
  },
  cv_clean: { lines: [{ id: 8, text: "Bachiller académico - Colegio Distrital Los Cerezos 2011" }, { id: 16, text: "Recibir la mercancía y revisar contra la factura" }] },
  cv_match: {
    trade: "mismo", why: "Ya trabajaste en bodega alistando pedidos y recibiendo mercancía.",
    matches: [
      { id: "r0", status: "si", src: [16], quote: "recibir la mercancia y revisar contra la factura" },
      { id: "r1", status: "si", src: [17], quote: "sacar los pedidos de los clientes con la lista" },
      { id: "r2", status: "si", src: [15], quote: "cargue y descargue de camiones" },
      { id: "r3", status: "cerca", src: [18], quote: "contar la mercancia cada mes para el inventario" },
      { id: "r5", status: "si", src: [19], quote: "un programa que no está en el CV" }
    ]
  },
  // Sin informe ni orden propios: la tubería usa lo que comprobó el código.
  cv_report: { points: [] },
  cv_focus: { lines: [], cards: [] },
  cv_term_check: { results: [{ id: "r0", ok: "si" }, { id: "r1", ok: "si" }, { id: "r3", ok: "cerca" }] },
  cv_term_doubt: { results: [{ id: "r0", ok: "si" }, { id: "r1", ok: "si" }, { id: "r3", ok: "cerca" }] },
  cv_arbiter: { results: [{ id: "q0", state: "cumple", lines: [16], lacks: "" }, { id: "q1", state: "cumple", lines: [17], lacks: "" }, { id: "q2", state: "cumple", lines: [15], lacks: "" }, { id: "q3", state: "parte", lines: [18], lacks: "cíclicos" }, { id: "q4", state: "falta", lines: [], lacks: "montacargas" }, { id: "q5", state: "falta", lines: [], lacks: "WMS" }] },
  cv_summary: { sentences: [{ text: "Alisté unos 80 pedidos diarios (picking) para despacho.", src: [6] }] },
  cv_verify: { words: [], bad: [] },
  cv_repair: { bullets: [] },
  cv_versions: { bullets: [] },
  cv_compose: {
    headline: [{ text: "Verificación de mercancía", src: [16] }, { text: "Picking", src: [17] }],
    profile: [{ text: "Recibí la mercancía y la revisé contra la factura, y saqué los pedidos de los clientes con la lista", src: [16, 17] }],
    bullets: [{ label: "", text: "Hice la verificación de mercancía contra la factura al recibir", src: [16] }]
  },
  cv_adjust: { items: [], reply: "Listo." }
};

export const BODEGA_BULLETS = [
  { text: "Hice la verificación de mercancía contra la factura al recibir", src: [16] },
  { text: "Saqué unos 80 pedidos diarios con la lista (picking) y los dejé listos para el despacho", src: [17] },
  { text: "Conté la mercancía cada mes para el inventario", src: [18] },
  { text: "Manejé la pistola lectora y el programa SIIGO para dar entradas", src: [19] },
  { text: "Hice el cargue y descargue de camiones", src: [15] }
];

function bullets(user: string): unknown {
  if (user.includes("Roble Andino")) return { bullets: BODEGA_BULLETS };
  if (user.includes("Cosecha del Sur")) return { bullets: [{ text: "Surtí góndolas y roté producto por fecha de vencimiento", src: [23, 24] }, { text: "Ayudé a los clientes y mantuve el aseo del punto", src: [25, 26] }] };
  return { bullets: [{ text: "Ayudé en obra con mezcla y cargue de material", src: [30] }] };
}

/** El verificador de mentira respalda cada palabra nueva con la línea citada, como haría uno que está de acuerdo. */
export function agree(user: string): { words: { id: string; word: string; quote: string }[]; bad: { id: string; fragment: string; problem: string }[] } {
  const lines = new Map([...user.matchAll(/^L(\d+): (.+)$/gm)].map((m) => [m[1], m[2]]));
  const words = [...user.matchAll(/^(\w[\w.]*) \[([^\]]*)\]: .+\n {3}NUEVAS: (.+)$/gm)].flatMap((m) => m[3].split(", ").map((word) => ({ id: m[1], word, quote: lines.get((m[2].match(/\d+/) ?? [""])[0]) ?? "" })));
  return { words, bad: [] };
}

export type Override = (request: ModelRequest, call: number) => unknown;

export function fakeModel(overrides: Record<string, unknown | Override> = {}, delayMs = 0): { transport: Transport; seen: string[]; requests: ModelRequest[] } {
  const seen: string[] = [];
  const requests: ModelRequest[] = [];
  return {
    seen, requests,
    transport: async (r): Promise<ModelReply> => {
      const call = seen.filter((s) => s === r.promptId).length;
      seen.push(r.promptId);
      requests.push(r);
      if (delayMs) await new Promise((done) => setTimeout(done, delayMs));
      const own = overrides[r.promptId];
      let body = typeof own === "function" ? (own as Override)(r, call) : own;
      if (body === undefined) body = r.promptId === "cv_bullets" ? bullets(r.user) : r.promptId === "cv_verify" ? agree(r.user) : REPLIES[r.promptId];
      return { content: typeof body === "string" ? body : JSON.stringify(body), inputTokens: 100, outputTokens: 100, costUsd: 0.001, latencyMs: 1 };
    }
  };
}
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- cada prueba cambia la respuesta a su gusto
export const fakeReply = (id: string) => structuredClone(REPLIES[id]) as any;
