import { mentions } from "./checks.js";
import { checkClaim, unproven } from "./evidence.js";
import type { ModelClient } from "./model.js";
import { adjustPrompt, verifyPrompt } from "./prompts.js";
import type { TailoredCv } from "./schema.js";
import { asNoun, type TailorResult, type Trace } from "./pipeline.js";

// Cambios después de entregar: a mano (la persona responde por lo que
// escribe) o pedidos por chat (pasan por las mismas pruebas que el resto).

export type EditedTrace = Omit<Trace, "how"> & { how: Trace["how"] | "yours" };
export interface EditableCv {
  cv: TailoredCv;
  trace: EditedTrace[];
}

const EDITABLE = /^(headline|s\d+|summary|name|contact|skills|b\d+\.\d+|r\d+)$/;
export const canEdit = (id: string) => EDITABLE.test(id);

/** Devuelve otro CV con ese texto cambiado; vacío lo quita. null si la pieza no existe. */
export function setText(doc: EditableCv, id: string, value: string, how: "yours" | "adapted" = "yours"): EditableCv | null {
  const text = value.replace(/\s+/g, " ").trim().slice(0, 900);
  const cv: TailoredCv = { ...doc.cv, experience: doc.cv.experience.map((e) => ({ ...e, bullets: [...e.bullets] })) };
  let trace = doc.trace.map((t) => (t.id === id ? { ...t, text, how } : t));
  const bullet = /^b(\d+)\.(\d+)$/.exec(id);
  if (bullet) {
    const job = cv.experience[Number(bullet[1])];
    const at = Number(bullet[2]);
    if (!job || at > job.bullets.length || at > 14) return null;
    // La posición no se mueve al borrar: los identificadores siguen valiendo.
    job.bullets[at] = text;
    if (!trace.some((t) => t.id === id)) trace.push({ id, text, from: [], terms: [], how });
  } else if (id === "headline") cv.headline = text;
  else if (id === "name") {
    if (!text) return null;
    cv.name = text.slice(0, 90);
  } else if (id === "contact") cv.contact = value.split(/\n|·/).map((c) => c.trim().slice(0, 120)).filter(Boolean).slice(0, 8);
  else if (id === "skills") {
    cv.skills = value.split(/[,\n]/).map((s) => s.trim().slice(0, 70)).filter(Boolean).slice(0, 30);
    trace = trace.filter((t) => !/^k\d/.test(t.id) || cv.skills.includes(t.text));
  } else if (id === "summary") {
    cv.summary = text;
    trace = [...trace.filter((t) => !/^s\d/.test(t.id)), { id: "s0", text, from: doc.trace.filter((t) => /^s\d/.test(t.id)).flatMap((t) => t.from), terms: [], how }];
  } else if (/^s\d/.test(id)) {
    if (!doc.trace.some((t) => t.id === id)) return null;
    cv.summary = trace.filter((t) => /^s\d/.test(t.id) && t.text).map((s) => (/[.!?]$/.test(s.text) ? s.text : `${s.text}.`)).join(" ");
  } else if (/^r\d/.test(id)) {
    const job = cv.experience[Number(id.slice(1))];
    if (!job || !text) return null;
    job.role = text.slice(0, 120);
  } else return null;
  return { cv, trace };
}

/** Lo que la persona responde sobre un punto de la vacante, que solo ella sabe. */
export interface Standing extends Pick<TailorResult, "covered" | "near" | "missing" | "confirm"> {
  cv: TailoredCv;
}
const MAX_EXTRA = 12;

/** `proof`: la frase de la persona que ahora está en su CV; null si dijo que no lo tiene. null si ese punto no existe. */
export function settlePoint<T extends Standing>(doc: T, term: string, proof: string | null): T | null {
  const other = (x: { term: string }) => x.term !== term;
  const point = [...doc.near, ...doc.missing].find((x) => !other(x));
  if (!point && !doc.confirm.includes(term)) return null;
  const must = point?.must ?? true;
  const rest = { ...doc, near: doc.near.filter(other), missing: doc.missing.filter(other), confirm: doc.confirm.filter((c) => c !== term) };
  return proof === null
    ? { ...rest, missing: [...rest.missing, { term, must }] }
    : { ...rest, covered: [...rest.covered, { term, kind: "conocimiento" as const, must, src: [], quote: proof }] };
}

/** El CV cuenta una tarea parecida con otras palabras: solo la persona sabe si es lo mismo. */
export const SIMILAR = /^Se parece a lo que hiciste/;

/** «Sí, lo tengo vigente»: queda escrito en la información adicional, con las palabras de la vacante. Una tarea que ya contó con otras palabras queda en sus habilidades. */
export function confirmPoint<T extends Standing & { trace?: EditedTrace[] }>(doc: T, term: string, yes: boolean): T | null {
  if (!yes) return settlePoint(doc, term, null);
  const like = doc.near.find((n) => n.term === term && SIMILAR.test(n.note ?? ""));
  const skill = like ? asNoun(term.replace(/\s*\([^)]*\)/g, "").trim(), doc.cv.lang) : "";
  if (skill && skill.length <= 70 && doc.cv.skills.length < 30) {
    const name = skill.charAt(0).toUpperCase() + skill.slice(1);
    const has = doc.cv.skills.some((s) => s.toLowerCase() === name.toLowerCase());
    const next = has ? doc : { ...doc, cv: { ...doc.cv, skills: [name, ...doc.cv.skills] }, trace: [...(doc.trace ?? []), { id: `k9${(doc.trace ?? []).length}`, text: name, from: [], terms: [term], how: "yours" as const }] };
    return settlePoint(next, term, name);
  }
  const text = term.charAt(0).toUpperCase() + term.slice(1);
  const extra = doc.cv.extra ?? [];
  if (extra.length >= MAX_EXTRA) return null;
  return settlePoint({ ...doc, cv: { ...doc.cv, extra: [...extra.filter((x) => x !== text), text] } }, term, text);
}

export interface Adjusted {
  doc: EditableCv;
  changed: string[];
  reply: string;
  refused: string[];
}

/** Pedido por chat: el modelo propone, el código y el juez deciden texto por texto. */
export async function adjustCv(doc: EditableCv, request: string, client: ModelClient, models: { writer: string; judge: string }): Promise<Adjusted> {
  const items = doc.trace.filter((t) => /^(headline|s\d+|b\d+\.\d+)$/.test(t.id) && t.text).map((t) => ({ ...t, line: t.from.map((f) => f.text).join(" / ") || t.text }));
  const proposal = await client.complete(adjustPrompt(items, request, doc.cv.lang), models.writer);
  const lines = [...new Map(items.flatMap((i) => i.from).map((f) => [f.line, { id: f.line, text: f.text }])).values()];
  const clean: { id: string; text: string }[] = [];
  const refused: string[] = [];
  const doubt: { id: string; text: string; src: number[]; words: string[] }[] = [];
  for (const p of proposal.items) {
    const own = items.find((i) => i.id === p.id);
    if (!own || own.text === p.text) continue;
    // Lo que ya estaba aprobado, o lo que la persona escribió, también sirve de prueba.
    const proof = `${own.line}\n${own.text}`;
    if (!p.text) {
      if (p.id !== "headline") clean.push(p);
      continue;
    }
    const src = own.from.map((f) => f.line);
    const { facts, words } = checkClaim({ id: p.id, text: p.text, src }, proof, own.terms.filter((t) => mentions(proof, t)), proof);
    if (facts.length) refused.push(p.text);
    else doubt.push({ id: p.id, text: p.text, src, words });
  }
  if (doubt.length) {
    const given = [...lines, ...doubt.map((d, i) => ({ id: 900 + i, text: items.find((x) => x.id === d.id)!.text }))];
    const claims = doubt.map((d, i) => ({ ...d, src: [...d.src, 900 + i] }));
    const v = await client.complete(verifyPrompt(given, claims), models.judge);
    for (const d of claims) {
      const proof = given.filter((l) => d.src.includes(l.id)).map((l) => l.text).join("\n");
      const bad = v.bad.some((b) => b.id === d.id) || unproven(d.words, v.words.filter((w) => w.id === d.id), proof).length > 0;
      if (bad) refused.push(d.text);
      else clean.push(d);
    }
  }
  let next = doc;
  for (const c of clean) next = setText(next, c.id, c.text, "adapted") ?? next;
  const reply = clean.length ? proposal.reply || "Listo, hice el cambio." : refused.length ? "Ese cambio agrega algo que tu CV no dice, así que no lo escribí. Si es cierto, toca el texto y escríbelo tú." : proposal.reply || "No encontré qué cambiar. Dímelo con otras palabras.";
  return { doc: next, changed: clean.map((c) => c.id), reply: clean.length && refused.length ? `${reply} Dejé por fuera algo que tu CV no dice.` : reply, refused };
}
