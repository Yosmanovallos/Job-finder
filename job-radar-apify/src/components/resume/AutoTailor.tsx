import { useCallback, useEffect, useMemo, useState } from "react";
import type { ResumeFacts, ResumeTemplateId } from "../../lib/resume-studio.js";
import { guardOps, replayOps, type AutoAnswer, type AutoOp, type AutoQuestion } from "../../lib/resume-tailor/auto-ops.js";
import { computeEvidence, type Citation } from "../../lib/resume-tailor/evidence.js";
import type { JobAnalysis } from "../../lib/resume-tailor/requirements.js";
import { compatibilityScore } from "../../lib/resume-tailor/score.js";
import { ResumeViewer } from "./ResumeViewer.js";
import { useSheetEditing } from "./SheetEditing.js";
import { applyEdits, type ResumeEdit } from "../../lib/resume-tailor/edits.js";
import type { Density } from "../../lib/resume-designs.js";
import { TailorAgent, type TailorJob } from "./TailorAgent.js";
import { once, Steps, useStagedSteps } from "./ui.js";

// AI Resume Studio R4f — the AUTOMATIC flow, minimal (owner, 2026-11-29: «súper
// sencillo, un clic»). Same pattern as Kickresume / Aplyr / Huntr: the adapted CV
// IS the screen, changes highlighted inside it, the score on top, ONE primary
// button (Descargar). Everything else is optional and folded: a few quick
// questions to raise the score (one at a time), the list of changes to undo.

const primary = "inline-flex items-center justify-center gap-2 rounded-xl border-2 border-foreground bg-primary text-white font-semibold ink-lift rs-btn-main";
// rs-quiet: 44 px touch target (UI UX Pro Max / WCAG 2.5.5), the look stays a quiet link.
const quiet = "inline-flex items-center justify-center gap-1 rounded-xl px-2 py-1 text-sm font-semibold underline rs-quiet";
const chip = (on: boolean) =>
  `inline-flex items-center rounded-full border-2 text-sm font-semibold rs-chip ${on ? "border-foreground bg-primary text-white" : "border-border bg-white"}`;

interface StartAuto {
  adaptationId: string;
  job: JobAnalysis;
  citations: Record<string, Citation[]>;
  aiAvailable: boolean;
  aiMessage: string | null;
  auto: { ops: AutoOp[]; questions: AutoQuestion[]; before: number; after: number } | null;
}

const OP_LABEL: Record<AutoOp["kind"], string> = {
  headline: "Título",
  summary: "Perfil",
  bullet: "Experiencia",
  confirmed: "Lo que nos contaste",
  skill: "Habilidad",
  order: "Orden"
};

type Props = Parameters<typeof TailorAgent>[0] & {
  /** R4g: the viewer changes the design and spacing for the whole page (preview, PDF). */
  onTemplate?: (id: ResumeTemplateId) => void;
  density?: Density;
  onDensity?: (d: Density) => void;
};

export function AutoTailor(props: Props) {
  const { accessToken, baseFacts, templateId, job, clientKey, onClose, onDownload, onUse, onSeePasses, onTemplate, density = "normal", onDensity } = props;

  const [start, setStart] = useState<StartAuto | null>(null);
  const [error, setError] = useState<{ text: string; quota: boolean } | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [ops, setOps] = useState<AutoOp[]>([]);
  const [off, setOff] = useState<Set<string>>(new Set());
  const [questions, setQuestions] = useState<AutoQuestion[]>([]);
  const [qOpen, setQOpen] = useState(false);
  const [qIndex, setQIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, AutoAnswer & { no?: boolean }>>({});
  const [sending, setSending] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [showChanges, setShowChanges] = useState(false);
  const [downloaded, setDownloaded] = useState(false);
  const download = (f: ResumeFacts) => {
    setDownloaded(true);
    onDownload(f);
  };

  const post = useCallback(
    async (path: string, body: unknown) => {
      const res = await fetch(`/api/resume${path}`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${accessToken}` },
        body: JSON.stringify(body)
      });
      return { res, data: await res.json().catch(() => null) };
    },
    [accessToken]
  );

  useEffect(() => {

    let cancelled = false;
    setError(null);
    void (async () => {
      try {
        const { res, data } = await once(`auto:${clientKey}:${attempt}`, () =>
          post("/tailor/start", { facts: baseFacts, job: { title: job.title, description: job.description }, clientKey, mode: "auto" })
        );
        if (cancelled) return;
        if (!res.ok) return setError({ text: data?.error ?? "No pudimos adaptar tu hoja de vida.", quota: res.status === 402 });
        setStart(data);
        setOps(data.auto?.ops ?? []);
        setQuestions(data.auto?.questions ?? []);
      } catch {
        if (!cancelled) setError({ text: "Se perdió la conexión mientras adaptábamos tu hoja de vida.", quota: false });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [attempt]);

  const loadingStep = useStagedSteps(3, !start && !error, 9000);
  // R4g: what the person edits on the sheet is a layer on top of the automatic changes (undoable, item by item).
  const [edits, setEdits] = useState<ResumeEdit[]>([]);
  const tailored = useMemo(() => replayOps(baseFacts, ops, off), [baseFacts, ops, off]);
  const facts = useMemo(() => applyEdits(tailored, edits), [tailored, edits]);
  const onEdit = useCallback((edit: ResumeEdit) => setEdits((list) => [...list, edit]), []);
  const onAi = useCallback(
    async ({ experienceId, text }: { experienceId: string; text: string }) => {
      if (!start) return;
      setNotice(null);
      try {
        const { res, data } = await post("/tailor/card", {
          adaptationId: start.adaptationId,
          card: "chat",
          cardType: "rewrite",
          current: text,
          instruction: "Reescribe solo esta viñeta, más clara y con las palabras de la vacante cuando la hoja de vida lo respalde. Conserva sus herramientas, cifras y resultados; no traigas frases de otras viñetas; no inventes nada.",
          facts,
          experienceId,
          answer: ""
        });
        if (!res.ok) return setNotice(data?.error ?? "La IA no pudo mejorar esa viñeta ahora.");
        if (data?.status === "proposal" && typeof data.text === "string" && data.text.trim() !== text.trim()) {
          setEdits((list) => [...list, { type: "bullet", experienceId, from: text, text: data.text }]);
          setNotice("Listo: mejoramos esa viñeta sin inventar. Puedes deshacerlo en «Ver qué cambió».");
        } else setNotice("La IA no encontró cómo mejorarla sin inventar datos; la dejamos igual.");
      } catch {
        setNotice("Se perdió la conexión. Inténtalo de nuevo.");
      }
    },
    [start, facts, post]
  );
  const editing = useSheetEditing({ onEdit, onAi: start?.auto ? onAi : undefined });
  const scoreOf = useCallback(
    (f: ResumeFacts) => (start ? compatibilityScore(start.job, computeEvidence(start.job.requirements, f, start.citations), f).total : 0),
    [start]
  );
  const before = useMemo(() => scoreOf(baseFacts), [scoreOf, baseFacts]);
  const now = useMemo(() => scoreOf(facts), [scoreOf, facts]);
  const changed = useMemo(() => new Set(ops.flatMap((o) => (!off.has(o.id) && o.kind !== "skill" && o.kind !== "order" ? [o.text.trim()] : []))), [ops, off]);



  // ATS legal names come with internal codes («1083 Amadeus IT Group Colombia, S.A.S.»): show the plain name.
  const company = (job.company ?? "").replace(/^\d+\s+/, "").replace(/,?\s*S\.?A\.?S\.?$/i, "").trim();
  const box = "max-w-xl mx-auto rounded-2xl border-2 border-foreground bg-white p-5 ink-card-sm space-y-3";

  if (error) {
    return (
      <div className={box}>
        <h2 className="text-lg font-bold">{error.quota ? "No te quedan adaptaciones" : "No pudimos adaptar tu hoja de vida"}</h2>
        <p role="alert" className="text-sm" style={{ color: error.quota ? "#3d413e" : "#b42318" }}>{error.text}</p>
        <div className="flex flex-wrap gap-2">
          {error.quota ? <button className={primary} onClick={onSeePasses}>Ver pases</button> : <button className={primary} onClick={() => setAttempt((a) => a + 1)}>Reintentar</button>}
          <button className={quiet} onClick={onClose}>Volver</button>
        </div>
      </div>
    );
  }

  if (!start) {
    return (
      <div className={box} aria-busy="true">
        <h2 className="text-lg font-bold">Adaptando tu hoja de vida…</h2>
        <p className="text-sm" style={{ color: "#3d413e" }}>{company ? `${job.title} · ${company}` : job.title}</p>
        <div className="rs-skel" style={{ height: 8, borderRadius: 999 }} aria-hidden="true" />
        <Steps labels={["Leyendo la vacante", "Mejorando tu hoja de vida", "Revisando que todo sea cierto"]} current={loadingStep} done={false} />
        <p className="text-xs" style={{ color: "#5a605b" }}>Unos 30 segundos. Solo usamos lo que dice tu hoja de vida.</p>
      </div>
    );
  }

  if (!start.auto) {
    return (
      <div className={box}>
        <h2 className="text-lg font-bold">La IA no está disponible ahora</h2>
        <p className="text-sm">{start.aiMessage ?? "Inténtalo de nuevo en unos minutos."}</p>
        <div className="flex flex-wrap gap-2">
          <button className={primary} onClick={() => setAttempt((a) => a + 1)}>Reintentar</button>
          <button className={quiet} onClick={onClose}>Volver</button>
        </div>
      </div>
    );
  }

  const setAnswer = (q: AutoQuestion, patch: Partial<AutoAnswer & { no?: boolean }>) =>
    setAnswers((all) => ({ ...all, [q.id]: { ...all[q.id], ...patch, id: q.id, experienceId: patch.experienceId !== undefined ? patch.experienceId : all[q.id]?.experienceId ?? q.suggested } }));

  const sendAnswers = async (all: Record<string, AutoAnswer & { no?: boolean }>) => {
    const items = questions
      .map((q) => ({ question: q, answer: all[q.id] }))
      .filter((x) => x.answer && !x.answer.no && (x.question.kind === "requirement" ? (x.answer.text ?? "").trim().length >= 3 : x.question.kind === "tool" || Boolean(x.answer.tool)));
    setQOpen(false);
    if (!items.length) return setNotice("Listo. No había nada que agregar con tus respuestas.");
    setSending(true);
    setNotice(null);
    try {
      const { res, data } = await post("/tailor/answers", {
        adaptationId: start.adaptationId,
        facts,
        items: items.map(({ question, answer }) => ({ question, answer: { id: answer!.id, tool: answer!.tool, experienceId: answer!.experienceId ?? null, text: answer!.text } }))
      });
      if (!res.ok) return setNotice(data?.error ?? "No pudimos aplicar tus respuestas.");
      // An answer never lowers the compatibility (replace → add → drop): same guard as the evaluation.
      const added = guardOps(facts, data.ops ?? [], scoreOf);
      setOps((list) => [...list, ...added]);
      setQuestions([]);
      setNotice(added.length ? "Listo: agregamos lo que nos contaste." : "Listo. No había nada que agregar con tus respuestas.");
    } catch {
      setNotice("Se perdió la conexión. Inténtalo de nuevo.");
    } finally {
      setSending(false);
    }
  };

  // One question at a time; the last answer sends them all.
  const next = (all: Record<string, AutoAnswer & { no?: boolean }>) => {
    if (qIndex + 1 < questions.length) setQIndex(qIndex + 1);
    else void sendAnswers(all);
  };
  const answerAndNext = (q: AutoQuestion, patch: Partial<AutoAnswer & { no?: boolean }>) => {
    const merged = { ...answers, [q.id]: { ...answers[q.id], ...patch, id: q.id, experienceId: answers[q.id]?.experienceId ?? q.suggested } };
    setAnswers(merged);
    next(merged);
  };
  const q = questions[qIndex];
  const visibleOps = ops.filter((o) => o.kind !== "skill");
  const rewritten = visibleOps.filter((o) => o.kind !== "order" && !off.has(o.id)).length;
  const reordered = visibleOps.some((o) => o.kind === "order" && !off.has(o.id));
  // One plain sentence of what happened (Kickresume-style report, not a to-do list).
  const doneLine =
    rewritten && reordered
      ? `Listo. Pusimos primero lo que pide la vacante y mejoramos ${rewritten} ${rewritten === 1 ? "parte" : "partes"} (en verde). Nada inventado.`
      : reordered
        ? "Listo. Pusimos primero lo que pide la vacante. No cambiamos ninguna palabra."
        : rewritten
          ? `Listo. Mejoramos ${rewritten} ${rewritten === 1 ? "parte" : "partes"} (en verde). Nada inventado.`
          : "Tu hoja de vida ya está lista para esta vacante.";

  return (
    <div className="mx-auto" style={{ maxWidth: 1024 }}>
      {/* Top: what this is, and the one number that matters. */}
      <div className="flex flex-wrap items-end justify-between gap-3 mb-4">
        <div style={{ minWidth: 0 }}>
          <p className="text-sm" style={{ color: "#5a605b" }}>Tu hoja de vida para</p>
          <h2 className="font-bold rs-title" style={{ overflowWrap: "anywhere" }}>
            {job.title}
            {company ? <span style={{ color: "#5a605b", fontWeight: 600 }}> · {company}</span> : null}
          </h2>
        </div>
        {/* Only a rise is news; a flat number is noise on this screen. */}
        {now > before ? (
          <div className="rounded-full border-2 border-foreground bg-white px-3 py-1 text-sm font-semibold" aria-label={`Compatibilidad de ${before} a ${now}`}>
            Compatibilidad <span className="rs-num">{before}%</span> → <span className="rs-num" style={{ color: "#0f6b4f" }}>{now}%</span>
          </div>
        ) : null}
      </div>

      <div className="rs-result">
        {/* The CV itself: the result IS the screen. */}
        <ResumeViewer
          facts={facts}
          templateId={templateId as ResumeTemplateId}
          onTemplate={onTemplate}
          density={density}
          onDensity={onDensity}
          highlight={changed}
          wrap={editing.wrap}
          frozen={editing.frozen}
          hint="Toca un texto para editarlo. En cada viñeta: ↑ ↓ mover, ✨ mejorar con IA, ✕ quitar."
        />

        {/* Side: one primary action; the rest is optional. Sticky on desktop. */}
        <div className="space-y-3 rs-result-side">
          <div className="rounded-2xl border-2 border-foreground bg-white p-4 ink-card-sm space-y-3">
            <button className={`${primary} w-full rs-desktop-only`} onClick={() => download(facts)}>Descargar</button>
            <p className="text-sm" style={{ color: "#3d413e" }}>{doneLine}</p>
            {/* Everything else is optional and behind quiet links. */}
            <div className="flex flex-wrap gap-1" style={{ marginLeft: -8 }}>
              {visibleOps.length || edits.length ? (
                <button className={quiet} onClick={() => setShowChanges((v) => !v)}>{showChanges ? "Ocultar cambios" : "Ver qué cambió"}</button>
              ) : null}
              {/* Only after the download: the main path is ONE button (owner, 2026-11-29). */}
              {downloaded && questions.length && !qOpen ? (
                <button className={quiet} disabled={sending} aria-busy={sending} onClick={() => { setQIndex(0); setQOpen(true); }}>
                  {sending ? "Aplicando…" : "Mejorar más (opcional)"}
                </button>
              ) : null}
            </div>
          </div>

          {notice ? <p role="status" className="text-sm font-semibold" style={{ color: "#074a3a", padding: "0 4px" }}>{notice}</p> : null}

          {qOpen && q ? (
            <div className="rounded-2xl border-2 border-foreground bg-white p-4 ink-card-sm space-y-3" role="group" aria-label={`Pregunta ${qIndex + 1} de ${questions.length}`}>
              <p className="text-xs font-semibold" style={{ color: "#5a605b" }}>{qIndex + 1} de {questions.length}</p>
              <p className="font-semibold">{q.question}</p>
              {q.kind === "requirement" ? <p className="text-xs" style={{ color: "#5a605b" }}>La vacante pide: {q.requirement}</p> : null}
              <div className="flex flex-wrap gap-2">
                {q.kind === "tool" ? (
                  <>
                    <button className={chip(false)} onClick={() => answerAndNext(q, { no: false, tool: q.skill })}>Sí</button>
                    <button className={chip(false)} onClick={() => answerAndNext(q, { no: true })}>No</button>
                  </>
                ) : q.kind === "activity" ? (
                  <>
                    {q.options.map((t) => (
                      <button key={t} className={chip(false)} onClick={() => answerAndNext(q, { no: false, tool: t })}>{t}</button>
                    ))}
                    <button className={chip(false)} onClick={() => answerAndNext(q, { no: true, tool: undefined })}>Ninguna</button>
                  </>
                ) : (
                  <div className="w-full space-y-2">
                    <textarea
                      className="rs-input"
                      rows={3}
                      maxLength={600}
                      placeholder="Qué hiciste, con qué y dónde"
                      value={answers[q.id]?.text ?? ""}
                      onChange={(e) => setAnswer(q, { text: e.target.value, no: false })}
                    />
                    <div className="flex gap-2">
                      <button className={chip(true)} disabled={(answers[q.id]?.text ?? "").trim().length < 3} onClick={() => next(answers)}>Siguiente</button>
                      <button className={chip(false)} onClick={() => answerAndNext(q, { no: true })}>No lo he hecho</button>
                    </div>
                  </div>
                )}
              </div>
              <button className={quiet} onClick={() => setQOpen(false)}>Ahora no</button>
            </div>
          ) : null}

          {showChanges ? (
            <div className="rounded-2xl border-2 border-foreground bg-white p-4 ink-card-sm">
              <ul className="space-y-3">
                {visibleOps.map((op) => {
                  const undone = off.has(op.id);
                  return (
                    <li key={op.id} style={{ opacity: undone ? 0.5 : 1 }}>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold" style={{ color: "#5a605b" }}>{OP_LABEL[op.kind]}</span>
                        <button
                          className={quiet}
                          onClick={() => setOff((s) => { const n = new Set(s); if (n.has(op.id)) n.delete(op.id); else n.add(op.id); return n; })}
                        >
                          {undone ? "Rehacer" : "Deshacer"}
                        </button>
                      </div>
                      {op.kind === "order" ? (
                        <p className="text-sm">{op.why}</p>
                      ) : (
                        <>
                          {op.before ? <p className="text-xs" style={{ color: "#8a1c1c" }}><s>{op.before}</s></p> : null}
                          <p className="text-sm">{op.text}</p>
                        </>
                      )}
                    </li>
                  );
                })}
                {edits.map((edit, i) => (
                  <li key={`edit-${i}`}>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold" style={{ color: "#5a605b" }}>Editado por ti</span>
                      <button className={quiet} onClick={() => setEdits((list) => list.filter((_, j) => j !== i))}>Deshacer</button>
                    </div>
                    <p className="text-sm">
                      {edit.type === "move"
                        ? `Moviste una viñeta ${edit.dir < 0 ? "hacia arriba" : "hacia abajo"}.`
                        : edit.type === "place"
                          ? `Moviste de lugar: ${edit.bullet}`
                        : edit.type === "bullet" && !edit.text.trim()
                          ? <s>{edit.from}</s>
                          : edit.text}
                    </p>
                  </li>
                ))}
              </ul>
              <button className={quiet} style={{ marginLeft: -8, marginTop: 8 }} onClick={() => onUse(facts)}>Editar a mano</button>
            </div>
          ) : null}
        </div>
      </div>

      {/* Mobile: the one action always at hand. */}
      <div className="rs-mobile-only rs-sticky-dl" style={{ padding: "12px 0", background: "linear-gradient(transparent, #f6f6f1 30%)" }}>
        <button className={`${primary} w-full`} onClick={() => download(facts)}>Descargar</button>
      </div>
    </div>
  );
}

export type { TailorJob };
