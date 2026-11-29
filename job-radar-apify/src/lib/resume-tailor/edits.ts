import type { ResumeFacts } from "../resume-studio.js";

// AI Resume Studio R4g — edits made ON the sheet (click a text, rewrite it,
// delete or move a bullet). Pure and replayable: a bullet is found by its
// experience and its CURRENT text, not by id, because the automatic flow
// re-creates bullets (new ids) every time its changes are replayed. An edit
// whose target is gone (its source change was undone) does nothing.

export type ResumeEdit =
  | { type: "field"; field: "fullName" | "headline" | "summary"; text: string }
  | { type: "item"; field: "role" | "company"; experienceId: string; text: string }
  /** Rewrite a bullet; empty text deletes it. */
  | { type: "bullet"; experienceId: string; from: string; text: string }
  | { type: "move"; experienceId: string; bullet: string; dir: -1 | 1 }
  /** Drag and drop: the bullet goes before position `toIndex` of `toExperienceId` (end when past it). */
  | { type: "place"; experienceId: string; bullet: string; toExperienceId: string; toIndex: number };

const LIMITS = { fullName: 120, headline: 120, summary: 1200, role: 120, company: 120, bullet: 300 } as const;
const clean = (text: string, max: number) => text.replace(/\s+/g, " ").trim().slice(0, max);

export function applyEdit(facts: ResumeFacts, edit: ResumeEdit): ResumeFacts {
  const next = structuredClone(facts);
  if (edit.type === "field") {
    if (edit.field === "summary") next.summary = edit.text.trim().slice(0, LIMITS.summary);
    else next.basics[edit.field] = clean(edit.text, LIMITS[edit.field]);
    return next;
  }
  const exp = next.experience.find((e) => e.id === edit.experienceId);
  if (!exp) return facts;
  if (edit.type === "item") {
    exp[edit.field] = clean(edit.text, LIMITS[edit.field]);
    return next;
  }
  const key = (edit.type === "bullet" ? edit.from : edit.bullet).trim();
  const i = exp.bullets.findIndex((b) => b.text.trim() === key);
  if (i < 0) return facts;
  if (edit.type === "place") {
    const dest = next.experience.find((e) => e.id === edit.toExperienceId);
    if (!dest) return facts;
    const [moved] = exp.bullets.splice(i, 1);
    // Same list and dropped below itself: the removal shifted the target one up.
    const at = Math.max(0, Math.min(dest === exp && edit.toIndex > i ? edit.toIndex - 1 : edit.toIndex, dest.bullets.length));
    dest.bullets.splice(at, 0, moved);
    return next;
  }
  if (edit.type === "bullet") {
    const text = clean(edit.text, LIMITS.bullet);
    if (!text) exp.bullets.splice(i, 1);
    else exp.bullets[i] = { ...exp.bullets[i], text, source: "user", sourceSpan: null };
    return next;
  }
  const j = i + edit.dir;
  if (j < 0 || j >= exp.bullets.length) return facts;
  [exp.bullets[i], exp.bullets[j]] = [exp.bullets[j], exp.bullets[i]];
  return next;
}

export const applyEdits = (facts: ResumeFacts, edits: readonly ResumeEdit[]): ResumeFacts => edits.reduce(applyEdit, facts);
