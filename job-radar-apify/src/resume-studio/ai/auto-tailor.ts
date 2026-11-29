import type { ResumeFacts } from "../../lib/resume-studio.js";
import { activityQuestions } from "../../lib/resume-tailor/activity-tools.js";
import { applyOp, type AutoAnswer, type AutoOp, type AutoQuestion } from "../../lib/resume-tailor/auto-ops.js";
import { applyDraft, bestExperienceFor, guardedDraft, KEPT_ORIGINAL_WHY, rephraseSource } from "../../lib/resume-tailor/cards.js";
import { computeEvidence, coverage, factTexts } from "../../lib/resume-tailor/evidence.js";
import type { Requirement } from "../../lib/resume-tailor/requirements.js";
import { compatibilityScore } from "../../lib/resume-tailor/score.js";
import { findSkills, textMentionsSkill } from "../../lib/resume-tailor/skills.js";
import type { CallContext, ResumeAiGateway } from "./gateway.js";
import { proposeCard, type TailorStart } from "./tailor-service.js";

// AI Resume Studio R4f — the AUTOMATIC adaptation (owner, 2026-11-29: «que la
// IA te acomode todo y al final te pregunte»). The same cards the person used
// to walk one by one now run here, in order, with every R4e guard:
//   - nothing invented (validator, years scope, vacancy echo);
//   - a rewrite that lowers the compatibility shows the original bullet;
//   - a title or profile that lowers it is not applied.
// What only the person knows becomes ONE list of questions at the end.

export const MAX_AUTO_QUESTIONS = 7;

export interface AutoResult {
  ops: AutoOp[];
  questions: AutoQuestion[];
  before: number;
  after: number;
  /** Content-free: what each step answered and why it wasn't applied (evals, logs). */
  notes: { step: string; status: string; reason?: string }[];
}

export async function autoTailor(
  gateway: ResumeAiGateway,
  ctx: Omit<CallContext, "purpose" | "maxTurns">,
  start: TailorStart,
  base: ResumeFacts,
  job: { title: string; description: string }
): Promise<AutoResult> {
  const score = (f: ResumeFacts) => compatibilityScore(start.job, computeEvidence(start.job.requirements, f, start.citations), f).total;
  const ops: AutoOp[] = [];
  const toolQs: AutoQuestion[] = [];
  const reqQs: AutoQuestion[] = [];
  let facts = base;
  let n = 0;
  const id = (kind: string) => `${kind}-${++n}`;
  const push = (op: AutoOp) => {
    ops.push(op);
    facts = applyOp(facts, op);
  };
  const cvText = factTexts(base).map((f) => f.text).join("\n");
  const notes: AutoResult["notes"] = [];
  // The reason, content-free: a discard reason, «lowers_score», or the KINDS of claims behind a question.
  const note = (step: string, r: { status: string; reason?: string; claims?: { kind: string }[] }, applied: boolean) =>
    notes.push({
      step,
      status: applied ? "applied" : r.status,
      ...(r.reason
        ? { reason: r.reason }
        : !applied && r.status === "proposal"
          ? { reason: "lowers_score" }
          : r.status === "question"
            ? { reason: [...new Set((r.claims ?? []).map((c) => c.kind))].sort().join("+") || "model_asked" }
            : {})
    });

  // 0. Same words, the vacancy's order (owner, 2026-11-29: «no hace nada» — the live
  // eval changed 0–1 of 26 bullets). Deterministic, invents nothing, visible.
  const order = relevanceOrder(base, start.job.requirements, `${job.title}\n${job.description}`, id("order"));
  if (order && score(applyOp(facts, order)) >= score(facts)) push(order);

  // 1. Tools: the CV already names it → just shown in Skills; otherwise a question.
  for (const card of start.queue) {
    if (card.type !== "tool") continue;
    if (textMentionsSkill(cvText, card.skill)) {
      push({ id: id("skill"), kind: "skill", name: card.skill, why: `La vacante lo pide y tu hoja de vida ya lo menciona: queda visible en Habilidades.` });
    } else if (card.kind !== "language") {
      toolQs.push({
        id: `tool-${card.skill}`,
        kind: "tool",
        question: card.question,
        skill: card.skill,
        requirement: card.requirement,
        suggested: bestExperienceFor(card.requirement ?? card.skill, facts)?.experienceId ?? null,
        asked: true
      });
    }
  }

  // 2. Each pending requirement: rewrite the bullet that proves it (never lower the score).
  for (const card of start.queue) {
    if (card.type !== "requirement_mapping") continue;
    const target = card.suggested;
    if (!target) {
      reqQs.push({ id: `req-${card.requirementId}`, kind: "requirement", question: "Tu hoja de vida no muestra esto. ¿Lo has hecho? Cuéntalo con tus palabras.", requirement: card.requirement, suggested: null, asked: true });
      continue;
    }
    const r = await proposeCard(gateway, ctx, { card: "draft", requirement: card.requirement, facts, experienceId: target });
    if (r.status === "proposal") {
      const g = guardedDraft(facts, target, r.text, score);
      const text = g.kept ? g.text : r.text;
      const source = rephraseSource(facts, target, text);
      const next = applyDraft(facts, target, text);
      if (score(next) >= score(facts)) {
        push({ id: id("bullet"), kind: "bullet", experienceId: target, text, before: source && source.text !== text ? source.text : null, why: g.kept ? KEPT_ORIGINAL_WHY : r.why, requirement: card.requirement });
      }
    } else if (r.status === "question") {
      reqQs.push({ id: `req-${card.requirementId}`, kind: "requirement", question: r.question, requirement: card.requirement, suggested: target, asked: true });
    }
  }

  // 3. Title, then profile (it sees the bullets above). Applied only if they don't lower the score.
  if (start.queue.some((c) => c.type === "headline")) {
    const r = await proposeCard(gateway, ctx, { card: "headline", jobTitle: job.title, facts });
    const ok = r.status === "proposal" && score({ ...facts, basics: { ...facts.basics, headline: r.text } }) >= score(facts);
    note("headline", r as { status: string; reason?: string; claims?: { kind: string }[] }, ok);
    if (ok && r.status === "proposal") push({ id: id("headline"), kind: "headline", text: r.text, before: facts.basics.headline, why: r.why });
  }
  if (start.queue.some((c) => c.type === "summary")) {
    const r = await proposeCard(gateway, ctx, {
      card: "summary",
      jobTitle: job.title,
      tasks: start.job.tasks,
      requirements: start.job.requirements.map((x) => x.text.slice(0, 400)).slice(0, 12),
      facts,
      // Nobody is there to answer: write with what the CV has (live eval: 22 of 35 profiles were questions).
      noAsk: true
    });
    const ok = r.status === "proposal" && score({ ...facts, summary: r.text }) >= score(facts);
    note("summary", r as { status: string; reason?: string; claims?: { kind: string }[] }, ok);
    if (ok && r.status === "proposal") push({ id: id("summary"), kind: "summary", text: r.text, before: facts.summary, why: r.why });
    else {
      // Live eval auto-5: 9 of 20 profiles came back as a question even with noAsk.
      // Fallback that cannot invent: the person's OWN sentences, the vacancy's first.
      const text = summaryInVacancyOrder(facts.summary, start.job.requirements);
      if (text && score({ ...facts, summary: text }) >= score(facts)) {
        notes.push({ step: "summary", status: "applied", reason: "own_sentences_reordered" });
        push({ id: id("summary"), kind: "summary", text, before: facts.summary, why: "Tu mismo perfil, con primero lo que pide la vacante. No cambiamos ninguna palabra." });
      }
    }
  }

  // 4. One list of questions: the vacancy's tools first, then «¿con qué lo hiciste?», then the rest.
  const acts = activityQuestions(facts, `${job.title}\n${job.description}`).map(
    (q): AutoQuestion => ({ id: q.id, kind: "activity", question: q.question, label: q.label, options: q.options, suggested: q.experienceId, asked: q.asked })
  );
  const questions = [...toolQs, ...acts.filter((q) => q.asked), ...reqQs, ...acts.filter((q) => !q.asked)].slice(0, MAX_AUTO_QUESTIONS);
  return { ops, questions, before: score(base), after: score(facts), notes };
}

/** The profile's own sentences, those covering a requirement (≥ 0.3) first; null when nothing moves. */
export function summaryInVacancyOrder(summary: string, requirements: Requirement[]): string | null {
  const sentences = summary.match(/[^.!?]+[.!?]+(\s+|$)|[^.!?]+$/g)?.map((s) => s.trim()).filter(Boolean) ?? [];
  if (sentences.length < 2) return null;
  const weight = (s: string) => requirements.reduce((sum, r) => {
    const c = coverage(r, s);
    return c >= 0.3 ? sum + c : sum;
  }, 0);
  const sorted = sentences.map((s, i) => ({ s, w: weight(s), i })).sort((a, b) => b.w - a.w || a.i - b.i);
  if (sorted.every((x, i) => x.i === i)) return null;
  return sorted.map((x) => x.s).join(" ");
}

/**
 * Per experience, the bullets that cover the vacancy's requirements go first
 * (stable for ties: an unrelated CV keeps its order); skills the vacancy
 * names go first in Habilidades. Null when nothing moves.
 */
export function relevanceOrder(facts: ResumeFacts, requirements: Requirement[], jobText: string, opId: string): Extract<AutoOp, { kind: "order" }> | null {
  // Only real evidence moves a bullet: the same ≥ 0.3 «parcial» line the score uses.
  const weight = (text: string) => requirements.reduce((sum, r) => {
    const c = coverage(r, text);
    return c >= 0.3 ? sum + c : sum;
  }, 0);
  const sortIds = <T extends { id: string }>(items: T[], w: (item: T) => number) =>
    items.map((item, i) => ({ id: item.id, w: w(item), i })).sort((a, b) => b.w - a.w || a.i - b.i).map((x) => x.id);
  let moved = 0;
  const bullets: Record<string, string[]> = {};
  for (const e of facts.experience) {
    const ids = sortIds(e.bullets, (b) => weight(b.text));
    const n = ids.filter((bid, i) => e.bullets[i]?.id !== bid).length;
    if (n) {
      bullets[e.id] = ids;
      moved += n;
    }
  }
  const skillIds = sortIds(facts.skills, (s) => (textMentionsSkill(jobText, s.name) ? 2 : 0) + weight(s.name));
  const skillsMoved = skillIds.some((sid, i) => facts.skills[i]?.id !== sid);
  if (!moved && !skillsMoved) return null;
  return {
    id: opId,
    kind: "order",
    bullets,
    skills: skillsMoved ? skillIds : [],
    moved,
    why: "Pusimos primero lo que pide la vacante, en tu experiencia y tus habilidades. No cambiamos ninguna palabra."
  };
}

/**
 * The answers of the final card, all at once. «No» writes nothing. A «Sí»
 * adds the tool to Skills and, with a place, rewrites that job's bullet with
 * the person's confirmation as the source (the validator still applies).
 */
export async function applyAnswers(
  gateway: ResumeAiGateway,
  ctx: Omit<CallContext, "purpose" | "maxTurns">,
  facts: ResumeFacts,
  items: { question: AutoQuestion; answer: AutoAnswer }[]
): Promise<{ ops: AutoOp[]; skipped: number }> {
  const ops: AutoOp[] = [];
  let current = facts;
  let skipped = 0;
  let n = 0;
  const push = (op: AutoOp) => {
    ops.push(op);
    current = applyOp(current, op);
  };
  for (const { question, answer } of items) {
    const tool = question.kind === "tool" ? question.skill : answer.tool?.trim();
    const words = answer.text?.trim() ?? "";
    if (question.kind === "requirement" && words.length < 3) continue;
    if (question.kind !== "requirement" && !tool) continue;
    if (tool) push({ id: `ans-skill-${++n}`, kind: "skill", name: tool, why: "Lo confirmaste tú." });
    if (!answer.experienceId && question.kind !== "requirement") continue;
    const said =
      question.kind === "activity"
        ? `Usé ${tool} para ${question.label}.`
        : question.kind === "tool"
          ? `Usé ${tool} en este trabajo.`
          : words;
    const r = await proposeCard(gateway, ctx, {
      card: "rewrite",
      requirement: (question.kind === "activity" ? question.label : question.requirement ?? tool ?? "").slice(0, 220),
      facts: current,
      experienceId: answer.experienceId,
      answer: said.slice(0, 600)
    });
    if (r.status !== "proposal") {
      skipped++;
      continue;
    }
    push({
      id: `ans-${++n}`,
      kind: "confirmed",
      experienceId: answer.experienceId,
      text: r.text,
      before: answer.experienceId ? (rephraseSource(current, answer.experienceId, r.text)?.text ?? null) : null,
      why: "Con lo que nos contaste.",
      tools: tool ? [tool] : findSkills(words),
      // Empty: applyBullet names the new entry in the CV's own language.
      place: ""
    });
  }
  return { ops, skipped };
}
