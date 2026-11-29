import { useCallback, useEffect, useMemo, useState } from "react";
import type { ResumeFacts, ResumeTemplateId } from "../../lib/resume-studio.js";
import { guardOps, replayOps, type AutoAnswer, type AutoOp, type AutoQuestion } from "../../lib/resume-tailor/auto-ops.js";
import { computeEvidence, type Citation } from "../../lib/resume-tailor/evidence.js";
import type { JobAnalysis } from "../../lib/resume-tailor/requirements.js";
import { compatibilityScore } from "../../lib/resume-tailor/score.js";
import { readsAsSpanish } from "../../lib/resume-tailor/language.js";
import { ResumeTemplate } from "./ResumeTemplate.js";
import { TailorAgent, type TailorJob } from "./TailorAgent.js";
import { once, Steps, useStagedSteps } from "./ui.js";

// AI Resume Studio R4f — the AUTOMATIC flow (owner, 2026-11-29): link + CV →
// «Adaptar» → the whole CV comes back adapted (every R4e guard applied on the
// server) → ONE card of questions only the person can answer → a box to ask
// the AI for a change → download. Each change can be undone. The card-by-card
// agent stays one click away («Revisar tarjeta por tarjeta»).

const card = "rounded-2xl border-2 border-foreground bg-white p-4 ink-card-sm";
const primary = "inline-flex items-center justify-center gap-2 rounded-xl border-2 border-foreground bg-primary text-white px-3 py-1.5 text-sm font-semibold ink-lift";
const button = "inline-flex items-center justify-center gap-2 rounded-xl border-2 border-foreground bg-white px-3 py-1.5 text-sm font-semibold ink-lift";
const chip = (on: boolean) =>
  `inline-flex items-center rounded-full border-2 px-3 py-1 text-sm font-semibold ${on ? "border-foreground bg-primary text-white" : "border-border bg-white"}`;

interface StartAuto {
  adaptationId: string;
  job: JobAnalysis;
  citations: Record<string, Citation[]>;
  aiAvailable: boolean;
  aiMessage: string | null;
  auto: { ops: AutoOp[]; questions: AutoQuestion[]; before: number; after: number } | null;
}

const OP_LABEL: Record<AutoOp["kind"], string> = {
  headline: "Título del perfil",
  summary: "Perfil",
  bullet: "Viñeta de experiencia",
  confirmed: "Con lo que nos contaste",
  skill: "Habilidad visible"
};

const CHAT_IDEAS = ["Hazlo más corto", "Destaca mis resultados con cifras", "Empieza por lo más relevante para la vacante"];

type Props = Parameters<typeof TailorAgent>[0];

export function AutoTailor(props: Props) {
  const { accessToken, baseFacts, templateId, job, clientKey, onClose, onDownload, onUse, onSeePasses } = props;
  const [mode, setMode] = useState<"auto" | "cards">("auto");
  const [start, setStart] = useState<StartAuto | null>(null);
  const [error, setError] = useState<{ text: string; quota: boolean } | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [ops, setOps] = useState<AutoOp[]>([]);
  const [off, setOff] = useState<Set<string>>(new Set());
  const [questions, setQuestions] = useState<AutoQuestion[]>([]);
  const [answers, setAnswers] = useState<Record<string, AutoAnswer & { no?: boolean }>>({});
  const [sending, setSending] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [ask, setAsk] = useState("");
  const [chat, setChat] = useState<{ text: string; why: string } | { error: string } | null>(null);
  const [chatBusy, setChatBusy] = useState(false);
  const [preview, setPreview] = useState(false);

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
    if (mode !== "auto") return;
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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [attempt, mode]);

  const loadingStep = useStagedSteps(4, !start && !error, 7000);
  const facts = useMemo(() => replayOps(baseFacts, ops, off), [baseFacts, ops, off]);
  const scoreOf = useCallback(
    (f: ResumeFacts) => (start ? compatibilityScore(start.job, computeEvidence(start.job.requirements, f, start.citations), f).total : 0),
    [start]
  );
  const before = useMemo(() => scoreOf(baseFacts), [scoreOf, baseFacts]);
  const now = useMemo(() => scoreOf(facts), [scoreOf, facts]);
  const places = baseFacts.experience.filter((e) => e.role.trim() || e.company.trim()).map((e) => ({ id: e.id, label: [e.role, e.company].filter(Boolean).join(" · ") }));

  if (mode === "cards") return <TailorAgent {...props} />;

  if (error) {
    return (
      <div className={`max-w-xl mx-auto ${card} space-y-3`}>
        <h2 className="text-lg font-bold">{error.quota ? "No te quedan adaptaciones con IA" : "No pudimos adaptar tu hoja de vida"}</h2>
        <p role="alert" className="text-sm" style={{ color: error.quota ? "#3d413e" : "#b42318" }}>{error.text}</p>
        <div className="flex flex-wrap gap-2">
          {error.quota ? <button className={primary} onClick={onSeePasses}>Ver pases</button> : <button className={primary} onClick={() => setAttempt((a) => a + 1)}>Reintentar</button>}
          <button className={button} onClick={onClose}>Volver</button>
        </div>
      </div>
    );
  }

  if (!start) {
    return (
      <div className={`max-w-xl mx-auto ${card} space-y-4`} aria-busy="true">
        <div>
          <p className="font-mono text-xs font-semibold uppercase tracking-wide" style={{ color: "#0f6b4f" }}>{job.company ? `${job.title} · ${job.company}` : job.title}</p>
          <h2 className="text-lg font-bold">Estamos adaptando tu hoja de vida</h2>
        </div>
        <Steps labels={["Leyendo la vacante", "Comparando con tu hoja de vida", "Reescribiendo lo que la vacante pide", "Revisando que todo sea cierto"]} current={loadingStep} done={false} />
        <p className="text-xs text-muted-foreground">Suele tardar entre 20 y 40 segundos. Solo usamos lo que dice tu hoja de vida: nada se inventa, y cada cambio lo puedes deshacer.</p>
      </div>
    );
  }

  if (!start.auto) {
    return (
      <div className={`max-w-xl mx-auto ${card} space-y-3`}>
        <h2 className="text-lg font-bold">La IA no está disponible ahora</h2>
        <p className="text-sm">{start.aiMessage ?? "Puedes adaptar tu hoja de vida tarjeta por tarjeta."}</p>
        <div className="flex flex-wrap gap-2">
          <button className={primary} onClick={() => setMode("cards")}>Revisar tarjeta por tarjeta</button>
          <button className={button} onClick={onClose}>Volver</button>
        </div>
      </div>
    );
  }

  const setAnswer = (q: AutoQuestion, patch: Partial<AutoAnswer & { no?: boolean }>) =>
    setAnswers((all) => ({ ...all, [q.id]: { ...all[q.id], ...patch, id: q.id, experienceId: patch.experienceId !== undefined ? patch.experienceId : all[q.id]?.experienceId ?? q.suggested } }));
  const ready = questions
    .map((q) => ({ question: q, answer: answers[q.id] }))
    .filter((x): x is { question: AutoQuestion; answer: AutoAnswer & { no?: boolean } } => Boolean(x.answer) && !x.answer.no && (x.question.kind === "requirement" ? (x.answer.text ?? "").trim().length >= 3 : x.question.kind === "tool" || Boolean(x.answer.tool)));
  const answered = questions.filter((q) => answers[q.id]).length;

  const sendAnswers = async () => {
    setSending(true);
    setNotice(null);
    try {
      const { res, data } = await post("/tailor/answers", { adaptationId: start.adaptationId, facts, items: ready.map(({ question, answer }) => ({ question, answer: { id: answer.id, tool: answer.tool, experienceId: answer.experienceId ?? null, text: answer.text } })) });
      if (!res.ok) return setNotice(data?.error ?? "No pudimos aplicar tus respuestas.");
      // R4f: an answer never lowers the compatibility (replace → add → drop), same guard as the evaluation.
      const added: AutoOp[] = guardOps(facts, data.ops ?? [], scoreOf);
      setOps((list) => [...list, ...added]);
      setQuestions((list) => list.filter((q) => !answers[q.id]));
      setNotice(added.length ? `Listo: ${added.length} cambio(s) con lo que nos contaste.${data.skipped ? " Alguna respuesta no se pudo redactar; cuéntala con más detalle." : ""}` : "No había nada que agregar con esas respuestas.");
    } catch {
      setNotice("Se perdió la conexión. Inténtalo de nuevo.");
    } finally {
      setSending(false);
    }
  };

  const sendChat = async (instruction: string) => {
    if (!instruction.trim() || !facts.summary.trim()) return;
    setChatBusy(true);
    setChat(null);
    try {
      const { res, data } = await post("/tailor/card", { adaptationId: start.adaptationId, card: "chat", cardType: "summary", current: facts.summary.slice(0, 1200), instruction: instruction.slice(0, 300), facts, experienceId: null, answer: "" });
      if (!res.ok) return setChat({ error: data?.error ?? "No pudimos hacer ese cambio." });
      if (data?.status === "proposal") return setChat({ text: data.text, why: data.reply || data.why || "" });
      setChat({ error: data?.question || data?.reply || "Ese cambio necesitaría datos que tu hoja de vida no tiene. Escríbelo con tus palabras en las preguntas de arriba." });
    } catch {
      setChat({ error: "Se perdió la conexión. Inténtalo de nuevo." });
    } finally {
      setChatBusy(false);
    }
  };

  const shown = ops;

  return (
    <div className="max-w-3xl mx-auto space-y-4">
      <div className={card}>
        <p className="font-mono text-xs font-semibold uppercase tracking-wide" style={{ color: "#0f6b4f" }}>{job.company ? `${job.title} · ${job.company}` : job.title}</p>
        <div className="flex flex-wrap items-center justify-between gap-3 mt-1">
          <h2 className="text-lg font-bold">Tu hoja de vida ya está adaptada</h2>
          <p className="text-sm">
            Compatibilidad: <b className="rs-num">{before} → {now}</b>
            {now > before ? <span style={{ color: "#074a3a" }}> (+{now - before})</span> : null}
          </p>
        </div>
        <p className="text-sm mt-1" style={{ color: "#3d413e" }}>
          Hicimos {ops.length} cambio(s) usando solo lo que dice tu hoja de vida. Revísalos abajo: puedes deshacer cualquiera.
        </p>
        <div className="flex flex-wrap gap-2 mt-3">
          <button className={primary} onClick={() => onDownload(facts)}>Descargar</button>
          <button className={button} onClick={() => onUse(facts)}>Usar en mi hoja de vida</button>
          <button className={button} onClick={() => setPreview((p) => !p)}>{preview ? "Ocultar vista previa" : "Ver vista previa"}</button>
        </div>
        {preview ? (
          <div className="mt-3 rounded-xl border border-border overflow-auto" style={{ maxHeight: 560 }}>
            <ResumeTemplate facts={facts} templateId={templateId as ResumeTemplateId} />
          </div>
        ) : null}
      </div>

      {questions.length ? (
        <div className={card}>
          <h3 className="text-base font-bold">Mejóralo aún más</h3>
          <p className="text-sm mb-3" style={{ color: "#3d413e" }}>Esto solo tú lo sabes. Responde lo que aplique: lo que digas que no, no se escribe.</p>
          <div className="space-y-4">
            {questions.map((q) => {
              const a = answers[q.id];
              return (
                <div key={q.id} className="space-y-2">
                  <p className="text-sm font-semibold">{q.question}</p>
                  {q.kind === "requirement" ? <p className="text-xs" style={{ color: "#5a605b" }}>La vacante pide: {q.requirement}</p> : null}
                  <div className="flex flex-wrap gap-2">
                    {q.kind === "tool" ? (
                      <>
                        <button className={chip(Boolean(a) && !a?.no)} onClick={() => setAnswer(q, { no: false, tool: q.skill })}>Sí</button>
                        <button className={chip(Boolean(a?.no))} onClick={() => setAnswer(q, { no: true })}>No</button>
                      </>
                    ) : q.kind === "activity" ? (
                      <>
                        {q.options.map((t) => (
                          <button key={t} className={chip(a?.tool === t && !a?.no)} onClick={() => setAnswer(q, { no: false, tool: t })}>{t}</button>
                        ))}
                        <button className={chip(Boolean(a?.no))} onClick={() => setAnswer(q, { no: true, tool: undefined })}>Ninguna</button>
                      </>
                    ) : (
                      <textarea
                        className="w-full rounded-xl border-2 border-foreground bg-white px-3 py-2 text-sm"
                        rows={2}
                        maxLength={600}
                        placeholder="Ej.: qué hiciste, con qué y en dónde (puedes dejarlo vacío)"
                        value={a?.text ?? ""}
                        onChange={(e) => setAnswer(q, { text: e.target.value, no: false })}
                      />
                    )}
                  </div>
                  {a && !a.no && places.length ? (
                    <label className="text-xs flex flex-wrap items-center gap-2">
                      ¿En qué experiencia?
                      <select className="rounded-lg border border-border bg-white px-2 py-1 text-sm" value={a.experienceId ?? ""} onChange={(e) => setAnswer(q, { experienceId: e.target.value || null })}>
                        <option value="">{q.kind === "requirement" ? "En otra experiencia" : "Solo en Habilidades"}</option>
                        {places.map((p) => (
                          <option key={p.id} value={p.id}>{p.label}</option>
                        ))}
                      </select>
                    </label>
                  ) : null}
                </div>
              );
            })}
          </div>
          <div className="flex flex-wrap items-center gap-2 mt-4">
            <button className={primary} disabled={!ready.length || sending} aria-busy={sending} onClick={() => void sendAnswers()}>
              {sending ? "Aplicando tus respuestas…" : `Aplicar mis respuestas${ready.length ? ` (${ready.length})` : ""}`}
            </button>
            <span className="text-xs" style={{ color: "#5a605b" }}>{answered} de {questions.length} respondidas</span>
          </div>
        </div>
      ) : null}
      {notice ? <p role="status" className="text-sm font-semibold" style={{ color: "#074a3a" }}>{notice}</p> : null}

      <div className={card}>
        <h3 className="text-base font-bold">Lo que cambiamos</h3>
        {shown.length ? (
          <ul className="space-y-3 mt-2">
            {shown.map((op) => {
              const undone = off.has(op.id);
              const text = op.kind === "skill" ? op.name : op.text;
              const prev = op.kind === "skill" ? null : op.before;
              return (
                <li key={op.id} className="rounded-xl border border-border p-3" style={{ opacity: undone ? 0.55 : 1 }}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono text-xs font-semibold uppercase tracking-wide text-muted-foreground">{OP_LABEL[op.kind]}</span>
                    <button className={button} onClick={() => setOff((s) => { const n = new Set(s); if (n.has(op.id)) n.delete(op.id); else n.add(op.id); return n; })}>
                      {undone ? "Rehacer" : "Deshacer"}
                    </button>
                  </div>
                  {op.kind === "bullet" ? <p className="text-xs mt-1" style={{ color: "#5a605b" }}>Para el requisito: {op.requirement}</p> : null}
                  {prev ? <p className="text-sm mt-1" style={{ color: "#b42318", textDecoration: "line-through" }}>{prev}</p> : null}
                  <p className="text-sm mt-1" style={{ color: "#0b5a3e" }}>{text}</p>
                  {op.why && readsAsSpanish(op.why) ? <p className="text-xs mt-1" style={{ color: "#3d413e" }}>Por qué: {op.why}</p> : null}
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="text-sm mt-2">Tu hoja de vida ya muestra lo que esta vacante pide con lo que tiene: no encontramos cambios ciertos que la mejoren. Responde las preguntas de arriba para sumar lo que solo tú sabes.</p>
        )}
      </div>

      <div className={card}>
        <h3 className="text-base font-bold">Pídele a la IA un cambio en tu perfil</h3>
        <div className="flex flex-wrap gap-2 mt-2">
          {CHAT_IDEAS.map((idea) => (
            <button key={idea} className={chip(false)} disabled={chatBusy} onClick={() => { setAsk(idea); void sendChat(idea); }}>{idea}</button>
          ))}
        </div>
        <div className="flex flex-wrap gap-2 mt-2">
          <input className="flex-1 rounded-xl border-2 border-foreground bg-white px-3 py-2 text-sm" maxLength={300} placeholder="Ej.: menciona primero mi experiencia con APIs" value={ask} onChange={(e) => setAsk(e.target.value)} />
          <button className={primary} disabled={chatBusy || !ask.trim()} aria-busy={chatBusy} onClick={() => void sendChat(ask)}>{chatBusy ? "Redactando…" : "Pedir cambio"}</button>
        </div>
        {chat && "error" in chat ? <p className="text-sm mt-2" role="status">{chat.error}</p> : null}
        {chat && "text" in chat ? (
          <div className="mt-3 rounded-xl border border-border p-3 space-y-2">
            <p className="text-sm" style={{ color: "#0b5a3e" }}>{chat.text}</p>
            <div className="flex flex-wrap gap-2">
              <button
                className={primary}
                onClick={() => {
                  setOps((list) => [...list, { id: `chat-${list.length + 1}`, kind: "summary", text: chat.text, before: facts.summary, why: "Lo pediste tú." }]);
                  setChat(null);
                  setAsk("");
                }}
              >
                Aplicar
              </button>
              <button className={button} onClick={() => setChat(null)}>Descartar</button>
            </div>
          </div>
        ) : null}
      </div>

      <div className="flex flex-wrap gap-2">
        <button className={button} onClick={() => setMode("cards")}>Revisar tarjeta por tarjeta</button>
        <button className={button} onClick={onClose}>Volver</button>
      </div>
    </div>
  );
}

export type { TailorJob };
