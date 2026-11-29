import type { ResumeFacts } from "../resume-studio.js";
import { applyBullet, applyDraft, applyHeadline, applySkills, applySummary, rephraseSource } from "./cards.js";
import { findSkills } from "./skills.js";

// AI Resume Studio R4f — the automatic adaptation as a list of OPS. The server
// decides them (every guard of R4e applied); the page replays them on the base
// CV with these same functions, so «Deshacer» is just «don't replay that one».

export type AutoOp =
  | { id: string; kind: "headline"; text: string; before: string; why: string }
  | { id: string; kind: "summary"; text: string; before: string; why: string }
  /** A drafted bullet: replaces the bullet it rephrases (applyDraft) or goes on top. */
  | { id: string; kind: "bullet"; experienceId: string; text: string; before: string | null; why: string; requirement: string }
  /** The person confirmed it (an answer): may name the confirmed tools, nothing else new. */
  | { id: string; kind: "confirmed"; experienceId: string | null; text: string; before: string | null; why: string; tools: string[]; place: string; /** Added as a new bullet (replacing would lower the score). */ add?: boolean }
  | { id: string; kind: "skill"; name: string; why: string }
  /** Same words, new order: per experience the bullet ids most relevant first; skills too. */
  | { id: string; kind: "order"; bullets: Record<string, string[]>; skills: string[]; moved: number; why: string };

/** Ids listed first, in that order; the rest keep their relative order after them. */
function byIds<T extends { id: string }>(items: T[], ids: string[]): T[] {
  const rank = new Map(ids.map((id, i) => [id, i]));
  return items
    .map((item, i) => ({ item, r: rank.get(item.id) ?? ids.length + i }))
    .sort((a, b) => a.r - b.r)
    .map((x) => x.item);
}

export function applyOrder(facts: ResumeFacts, bullets: Record<string, string[]>, skills: string[]): ResumeFacts {
  const next = structuredClone(facts);
  for (const e of next.experience) if (bullets[e.id]) e.bullets = byIds(e.bullets, bullets[e.id]);
  if (skills.length) next.skills = byIds(next.skills, skills);
  return next;
}

/** One question of the final «Mejóralo aún más» card (answered with chips). */
export type AutoQuestion =
  /** The vacancy asks for a tool the CV doesn't show: «¿Has usado Docker?» → Sí (en…) / No. */
  | { id: string; kind: "tool"; question: string; skill: string; requirement: string | null; suggested: string | null; asked: true }
  /** The CV says an activity without the tool: «¿Con qué herramienta?» → chips. */
  | { id: string; kind: "activity"; question: string; label: string; options: string[]; suggested: string | null; asked: boolean }
  /** A requirement nothing in the CV shows: optional free text («cuéntalo con tus palabras»). */
  | { id: string; kind: "requirement"; question: string; requirement: string; suggested: string | null; asked: true };

/** One answer: «yes» with a tool / an experience, or the person's own words. */
export interface AutoAnswer {
  id: string;
  /** activity: the chosen tool; tool: the skill itself. */
  tool?: string;
  experienceId: string | null;
  /** requirement: their words (3–600 chars). */
  text?: string;
}

/**
 * A text the person confirmed («Sí, con JMeter») goes into the bullet it
 * rephrases when it keeps that bullet's tools and numbers and adds only the
 * confirmed tools; otherwise it is a new bullet at the top. No experience →
 * a new «Otra experiencia» entry (applyBullet).
 */
export function applyConfirmed(facts: ResumeFacts, experienceId: string | null, text: string, tools: string[], place = ""): ResumeFacts {
  if (!experienceId) return applyBullet(facts, { elsewhere: place }, text);
  const source = rephraseSource(facts, experienceId, text);
  if (!source) return applyBullet(facts, { experienceId }, text);
  const src = new Set(findSkills(source.text));
  const out = new Set(findSkills(text));
  const allowed = new Set(tools);
  const lost = [...src].some((s) => !out.has(s));
  const extra = [...out].some((s) => !src.has(s) && !allowed.has(s));
  const nums = (v: string) => new Set(v.match(/\d+(?:[.,]\d+)?\s*%?/g) ?? []);
  const lostNumber = [...nums(source.text)].some((n) => !nums(text).has(n));
  if (lost || extra || lostNumber) return applyBullet(facts, { experienceId }, text);
  const next = structuredClone(facts);
  const exp = next.experience.find((e) => e.id === experienceId)!;
  const [kept] = exp.bullets.splice(source.index, 1);
  exp.bullets = [{ ...kept, text: text.trim().slice(0, 300), source: "user" as const, sourceSpan: null }, ...exp.bullets];
  return next;
}

export function applyOp(facts: ResumeFacts, op: AutoOp): ResumeFacts {
  switch (op.kind) {
    case "headline":
      return applyHeadline(facts, op.text);
    case "summary":
      return applySummary(facts, op.text);
    case "bullet":
      return applyDraft(facts, op.experienceId, op.text);
    case "confirmed":
      return op.add ? applyBullet(facts, op.experienceId ? { experienceId: op.experienceId } : { elsewhere: op.place }, op.text) : applyConfirmed(facts, op.experienceId, op.text, op.tools, op.place);
    case "skill":
      return applySkills(facts, [op.name], [op.name]);
    case "order":
      return applyOrder(facts, op.bullets, op.skills);
  }
}

/** The CV after the ops that are on, in order. */
export function replayOps(base: ResumeFacts, ops: AutoOp[], off: ReadonlySet<string> = new Set()): ResumeFacts {
  return ops.reduce((f, op) => (off.has(op.id) ? f : applyOp(f, op)), base);
}

/**
 * R4f: the answers' ops never lower the compatibility either (live eval: a
 * confirmed bullet replaced one the score was matched on, 9 → 6). A confirmed
 * text that would lower it as a replacement goes in as a NEW bullet; if even
 * that lowers it, the op is dropped. Same function on the page and in the eval.
 */
export function guardOps(base: ResumeFacts, ops: AutoOp[], score: (f: ResumeFacts) => number): AutoOp[] {
  const out: AutoOp[] = [];
  let current = base;
  for (const op of ops) {
    let next = applyOp(current, op);
    let kept: AutoOp = op;
    if (score(next) < score(current) && op.kind === "confirmed" && !op.add) {
      kept = { ...op, add: true, before: null };
      next = applyOp(current, kept);
    }
    if (score(next) < score(current)) continue;
    out.push(kept);
    current = next;
  }
  return out;
}
