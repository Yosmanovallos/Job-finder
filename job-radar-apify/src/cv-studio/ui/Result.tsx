import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowRight, Check, Download, FileText, Loader2, Maximize2, Pencil, SendHorizontal, Trash2, Undo2, X } from "lucide-react";
import type { EditedTrace } from "../../cv-tailor/edit.js";
import type { Laid } from "../document/layout.js";
import type { TemplateId } from "../document/templates.js";
import { api, ApiError, type Home, type RunState } from "./api.js";
import { bare, markTerms, plainReason } from "./marks.js";
import { Page, useFonts } from "./Page.js";
import { Dialog, field, Notice, primary, quiet, secondary } from "./Sheet.js";

const Marked = ({ text, terms }: { text: string; terms: string[] }) => <>{markTerms(text, terms).map((m, i) => (m.term ? <mark key={i} className="cvs-term">{m.t}</mark> : m.t))}</>;
const source = (t: { from: { text: string }[] }) => [...new Set(t.from.map((f) => bare(f.text)))].join(" / ");
/** Quedó igual a su línea, aunque haya pasado por la revisión: no hay un «antes» que mostrar. */
const same = (t: EditedTrace) => t.how === "original" || (t.how === "adapted" && bare(source(t)).replace(/\.$/, "") === t.text.replace(/\.$/, ""));

/** Lo que dice una pieza de la hoja y de dónde salió. */
function pieceOf(run: RunState, id: string): { title: string; text: string; from: string; terms: string[]; note: string } | null {
  const { cv, trace } = run.result!;
  const own = trace.find((t) => t.id === id);
  const join = (list: EditedTrace[]) => [...new Set(list.flatMap((t) => t.from.map((f) => bare(f.text))))].join(" / ");
  if (id === "summary") return { title: "Tu perfil", text: cv.summary, from: join(trace.filter((t) => /^s\d/.test(t.id))), terms: trace.filter((t) => /^s\d/.test(t.id)).flatMap((t) => t.terms), note: "" };
  if (id === "skills") return { title: "Tus habilidades", text: cv.skills.join(", "), from: join(trace.filter((t) => /^k\d/.test(t.id))), terms: [], note: "Sepáralas con comas." };
  if (/^q\d/.test(id) && own) return { title: "Lo que pide la vacante y ya hiciste", text: own.text, from: source(own), terms: own.terms, note: "" };
  if (id === "name") return { title: "Tu nombre", text: cv.name, from: "", terms: [], note: "" };
  if (id === "contact") return { title: "Tus datos de contacto", text: cv.contact.join("\n"), from: "", terms: [], note: "Un dato por renglón." };
  if (/^r\d+$/.test(id)) return { title: "Tu cargo", text: cv.experience[Number(id.slice(1))]?.role ?? "", from: "", terms: [], note: "Escribe el cargo que de verdad tuviste." };
  if (!own) return null;
  return { title: id === "headline" ? "Tu encabezado" : "Esta línea", text: own.text, from: source(own), terms: own.terms, note: own.how === "yours" ? "Este texto lo escribiste tú." : own.how === "original" ? "Quedó con tus palabras: cambiarla era arriesgar la verdad." : "" };
}

function PieceSheet({ run, id, onSaved, onClose }: { run: RunState; id: string; onSaved: (r: RunState) => void; onClose: () => void }) {
  const piece = pieceOf(run, id);
  const [text, setText] = useState(piece?.text ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  if (!piece) return null;
  const save = async (value: string) => {
    setBusy(true);
    setError("");
    try {
      onSaved(await api.edit(run.id, { id, text: value }));
      onClose();
    } catch (e) {
      setError((e as ApiError).message);
      setBusy(false);
    }
  };
  return (
    <Dialog label={piece.title} onClose={onClose}>
      {piece.from && (
        <div className="border-l-[3px] border-accent pl-3">
          <p className="font-mono text-[11px] text-muted-foreground">Salió de tu CV</p>
          <p className="text-[14px] leading-snug">{piece.from}</p>
        </div>
      )}
      {piece.note && <p className="mt-3 text-[14px] text-muted-foreground">{piece.note}</p>}
      <form className="mt-3" onSubmit={(e) => { e.preventDefault(); void save(text); }}>
        <textarea aria-label={piece.title} value={text} onChange={(e) => setText(e.target.value)} rows={Math.min(8, Math.max(2, Math.ceil(piece.text.length / 42)))} className={field} />
        {error && <Notice>{error}</Notice>}
        <div className="mt-3 flex flex-wrap gap-2.5">
          <button disabled={busy || text.trim() === piece.text.trim() || !text.trim()} className={`${primary} flex-1`}>Guardar</button>
          {/^b\d/.test(id) && <button type="button" disabled={busy} onClick={() => void save("")} className={secondary}><Trash2 size={17} aria-hidden="true" />Quitar</button>}
        </div>
      </form>
    </Dialog>
  );
}

function Changes({ run, onPiece }: { run: RunState; onPiece: (id: string) => void }) {
  const { cv, trace } = run.result!;
  const [all, setAll] = useState(false);
  const groups = [
    { key: "top", title: "Perfil", list: trace.filter((t) => /^(s\d)/.test(t.id) && t.text) },
    { key: "key", title: "Lo clave para el cargo", list: trace.filter((t) => /^q\d/.test(t.id) && t.text) },
    ...cv.experience.map((e, i) => ({ key: `j${i}`, title: [e.role, e.company].filter(Boolean).join(", "), list: trace.filter((t) => t.id.startsWith(`b${i}.`) && t.text) }))
  ].filter((g) => g.list.length);
  const shown = all ? groups : groups.slice(0, 2);
  return (
    <section aria-labelledby="cvs-changes">
      <h2 id="cvs-changes" className="text-[24px] font-bold tracking-tight">Qué cambié y de dónde salió</h2>
      <p className="mt-1 text-[14px] text-muted-foreground">Toca una línea para corregirla.</p>
      {shown.map((g) => (
        <div key={g.key} className="mt-5">
          <h3 className="text-[15px] font-bold">{g.title}</h3>
          <ul className="mt-1 divide-y divide-border border-y border-border">
            {g.list.map((t) => (
              <li key={t.id}>
                <button type="button" onClick={() => onPiece(/^s/.test(t.id) ? "summary" : t.id)} className="group flex w-full items-start gap-3 py-3 text-left hover:bg-secondary focus-visible:outline focus-visible:outline-2 focus-visible:outline-foreground">
                  <span className="min-w-0 flex-1">
                    {source(t) && !same(t) && <span className="block text-[13px] leading-snug text-muted-foreground"><span className="font-semibold">{t.how === "computed" ? "Con estos datos: " : "Antes: "}</span>{source(t)}</span>}
                    <span className="mt-0.5 block text-[15px] leading-snug"><Marked text={t.text} terms={t.terms} /></span>
                    {same(t) && <span className="mt-0.5 block text-[12.5px] text-muted-foreground">Con tus palabras</span>}
                    {t.how === "yours" && <span className="mt-0.5 block text-[12.5px] font-semibold text-primary">Lo escribiste tú</span>}
                  </span>
                  <Pencil size={15} className="mt-1 shrink-0 text-muted-foreground group-hover:text-foreground" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        </div>
      ))}
      {groups.length > 2 && !all && <button type="button" className={quiet} onClick={() => setAll(true)}>Ver los otros {groups.length - 2} trabajos</button>}
    </section>
  );
}

/** Punto por punto, lo que la vacante pide frente a lo que el CV dice. Honestidad, no regaño. */
function Honest({ run }: { run: RunState }) {
  const r = run.result!;
  const missing = r.missing.map((m) => m.term);
  if (!r.covered.length && !missing.length && !r.near.length && !r.confirm.length && !r.caught.length && !r.leftOut?.length) return null;
  return (
    <section aria-labelledby="cvs-honest">
      <h2 id="cvs-honest" className="text-[24px] font-bold tracking-tight">Tú frente a la vacante</h2>
      {r.covered.length > 0 && (
        <details className="mt-3 text-[14px]">
          <summary className="min-h-11 cursor-pointer content-center text-[15px] font-semibold">{r.covered.length === 1 ? "Cumples 1 punto" : `Cumples ${r.covered.length} puntos`} de lo que pide</summary>
          <ul className="mt-1 space-y-2">{r.covered.map((c) => <li key={c.term} className="leading-snug"><span data-state="yes" className="cvs-need mr-2 inline-block rounded-md px-2 py-0.5 text-[13px] font-semibold first-letter:uppercase">{c.term}</span>{c.quote && <span className="text-muted-foreground">Tu CV dice «{bare(c.quote)}»</span>}</li>)}</ul>
        </details>
      )}
      {missing.length > 0 && (
        <div className="mt-3">
          <p className="text-[15px] leading-snug">La vacante lo pide y no lo vi en tu CV. Si lo tienes, agrégalo tú a una línea.</p>
          <ul className="mt-2 flex flex-wrap gap-2">{missing.map((m) => <li key={m} data-state="no" className="cvs-need rounded-md px-2.5 py-1 text-[13px] font-semibold first-letter:uppercase">{m}</li>)}</ul>
        </div>
      )}
      {r.near.length > 0 && (
        <div className="mt-4">
          <p className="text-[15px] leading-snug">Lo cumples en parte. Prepáralo para la entrevista:</p>
          <ul className="mt-2 space-y-2">{r.near.map((n) => <li key={n.term} className="text-[14px] leading-snug"><span data-state="near" className="cvs-need mr-2 inline-block rounded-md px-2 py-0.5 text-[13px] font-semibold first-letter:uppercase">{n.term}</span><span className="text-muted-foreground">{n.quote && `Tu CV dice «${bare(n.quote)}». `}{n.note && `${n.note.replace(/\.$/, "")}.`}</span></li>)}</ul>
        </div>
      )}
      {r.confirm.length > 0 && <p className="mt-4 text-[15px] leading-snug"><span className="font-bold">Mira si cumples: </span>{r.confirm.join(", ")}.</p>}
      {r.leftOut?.length > 0 && (
        <details className="mt-4 text-[14px]">
          <summary className="min-h-11 cursor-pointer content-center font-semibold">Dejé por fuera {r.leftOut.length === 1 ? "una parte" : `${r.leftOut.length} partes`} de tu CV original</summary>
          <p className="leading-snug text-muted-foreground">No les encontré lugar en esta versión. Si quieres alguna, agrégala a una línea.</p>
          <ul className="mt-2 space-y-2 border-l-[3px] border-border pl-3">{r.leftOut.map((t) => <li key={t} className="leading-snug">{t}</li>)}</ul>
        </details>
      )}
      {r.caught.length > 0 && (
        <details className="mt-4 text-[14px]">
          <summary className="min-h-11 cursor-pointer content-center font-semibold">Frené {r.caught.length === 1 ? "una frase" : `${r.caught.length} frases`} sin pruebas</summary>
          <ul className="space-y-2 border-l-[3px] border-destructive pl-3">{r.caught.slice(0, 8).map((c, i) => <li key={i} className="leading-snug"><span className="line-through decoration-destructive">{c.text}</span><span className="block text-[13px] text-muted-foreground">{plainReason(c.problem)}</span></li>)}</ul>
        </details>
      )}
    </section>
  );
}

function Chat({ run, onRun }: { run: RunState; onRun: (r: RunState) => void }) {
  const [text, setText] = useState("");
  const [asking, setAsking] = useState("");
  const [error, setError] = useState("");
  const ask = async (message: string) => {
    if (!message.trim() || asking) return;
    setAsking(message);
    setError("");
    setText("");
    try {
      onRun(await api.adjust(run.id, message));
    } catch (e) {
      setError((e as ApiError).message);
      setText(message);
    } finally {
      setAsking("");
    }
  };
  const talk = [...run.chat, ...(asking ? [{ from: "you" as const, text: asking }] : [])].slice(-6);
  return (
    <section aria-labelledby="cvs-chat">
      <h2 id="cvs-chat" className="text-[24px] font-bold tracking-tight">Pídeme un cambio</h2>
      {talk.length > 0 && (
        <ul className="mt-3 space-y-2" aria-live="polite">
          {talk.map((m, i) => <li key={i} className={`cvs-in max-w-[88%] rounded-lg px-3.5 py-2 text-[15px] leading-snug ${m.from === "you" ? "ml-auto w-fit bg-foreground text-background" : "w-fit border-2 border-foreground bg-card"}`}>{m.text}</li>)}
          {asking && <li className="flex items-center gap-2 text-[14px] text-muted-foreground"><Loader2 size={15} className="animate-spin" aria-hidden="true" />Lo cambio y lo reviso contra tu CV</li>}
        </ul>
      )}
      <form className="mt-3 flex gap-2" onSubmit={(e) => { e.preventDefault(); void ask(text); }}>
        <label className="min-w-0 flex-1"><span className="sr-only">Qué quieres cambiar</span><input value={text} onChange={(e) => setText(e.target.value)} maxLength={400} placeholder="Por ejemplo: haz el perfil más corto" className={field} /></label>
        <button aria-label="Enviar" disabled={!text.trim() || Boolean(asking)} className={`${secondary} w-[54px] !px-0`}><SendHorizontal size={19} aria-hidden="true" /></button>
      </form>
      {!run.chat.length && !asking && <div className="mt-2 flex flex-wrap gap-2">{["Acorta el perfil", "Usa frases más sencillas"].map((s) => <button key={s} type="button" onClick={() => void ask(s)} className="min-h-11 rounded-full border border-border-strong bg-card px-3.5 text-[14px] font-medium hover:border-foreground">{s}</button>)}</div>}
      {error && <Notice>{error}</Notice>}
    </section>
  );
}

function Zoom({ laid, start, onPiece, onClose }: { laid: Laid; start: number; onPiece: (id: string) => void; onClose: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (box.current) box.current.scrollTop = (box.current.scrollHeight / laid.pages) * start;
  }, []);
  return (
    <Dialog label="Tu CV en grande" onClose={onClose} full>
      <div className="flex h-full flex-col bg-foreground">
        <div className="flex items-center justify-between px-4 py-2 text-background"><p className="text-[14px] font-semibold">Toca un texto para ver su origen o editarlo</p><button type="button" autoFocus onClick={onClose} aria-label="Cerrar" className="grid h-11 w-11 place-items-center rounded-full hover:bg-white/15"><X size={22} aria-hidden="true" /></button></div>
        <div ref={box} className="flex-1 overflow-auto overscroll-contain px-3 pb-10">
          <div className="mx-auto w-[max(820px,96vw)] max-w-[980px] space-y-3">{Array.from({ length: laid.pages }, (_, i) => <Page key={i} laid={laid} page={i} onPiece={onPiece} />)}</div>
        </div>
      </div>
    </Dialog>
  );
}

export function Result({ run, home, onRun, onAgain, onGone, onPass }: { run: RunState; home: Home; onRun: (r: RunState) => void; onAgain: () => void; onGone: () => void; onPass: () => void }) {
  const r = run.result!;
  const [template, setTemplate] = useState<TemplateId>(run.template ?? r.suggested);
  const [pages, setPages] = useState<Partial<Record<TemplateId, Laid>>>({});
  const [piece, setPiece] = useState<string | null>(null);
  const [zoom, setZoom] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState("");
  const [bringing, setBringing] = useState<"pdf" | "docx" | null>(null);
  const [erase, setErase] = useState(false);
  const laid = pages[template] ?? null;
  const fonts = useFonts(laid);
  // Cambia cuando cambia el CV: las hojas dibujadas antes ya no sirven.
  const version = useMemo(() => JSON.stringify(r.cv), [r.cv]);
  const drawn = useRef(version);

  const draw = async (id: TemplateId, of = version) => {
    try {
      const page = await api.page(run.id, id);
      if (drawn.current === of) setPages((p) => ({ ...p, [id]: page }));
      setError("");
    } catch (e) {
      if ((e as ApiError).status === 404) return onGone();
      setError((e as ApiError).message);
    }
  };
  useEffect(() => {
    drawn.current = version;
    void draw(template).then(async () => {
      // Las demás hojas, una por una y sin afán: son las miniaturas reales.
      for (const t of home.templates) if (t.id !== template && drawn.current === version) await draw(t.id);
    });
  }, [version]);
  useEffect(() => window.scrollTo({ top: 0 }), []);

  const pick = (id: TemplateId) => {
    setTemplate(id);
    if (!pages[id]) void draw(id);
    void api.edit(run.id, { template: id }).then(onRun).catch((e: ApiError) => setError(e.message));
  };
  const download = async (format: "pdf" | "docx") => {
    setBringing(format);
    setError("");
    try {
      const res = await fetch(api.fileUrl(run.id, format, template), { credentials: "same-origin", signal: AbortSignal.timeout(40_000) });
      if (res.status === 404) return onGone();
      if (!res.ok) throw new Error();
      const name = /filename="([^"]+)"/.exec(res.headers.get("content-disposition") ?? "")?.[1] ?? `CV.${format}`;
      const url = URL.createObjectURL(await res.blob());
      const a = Object.assign(document.createElement("a"), { href: url, download: name });
      document.body.append(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
      setSaved(name);
    } catch {
      setError("No se pudo descargar. Revisa tu internet y toca otra vez.");
    } finally {
      setBringing(null);
    }
  };
  const undo = () => void api.edit(run.id, { undo: true }).then(onRun).catch((e: ApiError) => setError(e.message));

  const total = r.covered.length + r.near.length + r.missing.length;
  const role = r.job.title || run.job.title;
  const [head, tail] = r.fit === "no"
    ? ["Esta vacante pide otra experiencia", `${r.fitReason} Ordené tu CV con lo que sí has hecho, sin inventar. Este intento no te lo cuento.`]
    : [r.fit === "yes" ? "Tu CV está listo para enviar" : "Tu CV está listo, y te falta algo que piden", total ? `Ya muestra ${r.covered.length} de ${total} cosas que pide ${role}. ${r.fit === "partial" ? r.fitReason : ""}` : role];
  const until = new Date(run.expiresAt).toLocaleString("es-CO", { weekday: "long", hour: "numeric", minute: "2-digit" });
  const canMore = home.balance.freeLeft > 0 || Boolean(home.balance.pass?.left);
  const buttons = (
    <div className="flex gap-2.5">
      <button type="button" onClick={() => void download("pdf")} disabled={bringing !== null} className={`${primary} flex-1`}>{bringing === "pdf" ? <Loader2 size={19} className="animate-spin" aria-hidden="true" /> : <Download size={19} aria-hidden="true" />}Descargar PDF</button>
      <button type="button" onClick={() => void download("docx")} disabled={bringing !== null} className={secondary}>{bringing === "docx" ? <Loader2 size={18} className="animate-spin" aria-hidden="true" /> : <FileText size={18} aria-hidden="true" />}Word</button>
    </div>
  );
  return (
    <div className="mx-auto max-w-[1180px] px-5 pb-32 pt-6 lg:grid lg:grid-cols-[minmax(0,600px)_minmax(0,1fr)] lg:items-start lg:gap-16 lg:px-8 lg:pb-20 lg:pt-10">
      <div className="lg:order-2">
        <h1 className="cvs-in text-[30px] font-bold leading-[1.06] tracking-tight sm:text-[40px]">{head}</h1>
        <p className="cvs-in mt-3 text-[16px] leading-snug text-muted-foreground">{tail}</p>
        <div className="mt-6 hidden lg:block">{buttons}</div>
        <div aria-live="polite">{saved && <Notice tone="ok"><Check size={15} strokeWidth={3} className="mr-1.5 inline text-primary" aria-hidden="true" />Descargado: {saved}</Notice>}</div>
        {error && <Notice>{error} <button type="button" className="font-semibold underline underline-offset-2" onClick={() => void draw(template)}>Reintentar</button></Notice>}
      </div>

      <div className="mt-6 lg:order-1 lg:row-span-2 lg:mt-0">
        <div className="cvs-land ink-card relative overflow-hidden rounded-sm bg-white">
          {laid && fonts ? (
            <>
              <div className="hidden lg:block">{Array.from({ length: laid.pages }, (_, i) => <div key={i} className={i ? "border-t-2 border-foreground" : ""}><Page laid={laid} page={i} onPiece={setPiece} /></div>)}</div>
              <button type="button" onClick={() => setZoom(0)} aria-label="Ver tu CV en grande" className="block w-full lg:hidden"><Page laid={laid} page={0} /></button>
              <span className="pointer-events-none absolute bottom-2.5 right-2.5 inline-flex items-center gap-1.5 rounded-md bg-foreground px-2.5 py-1.5 text-[13px] font-semibold text-background lg:hidden" aria-hidden="true"><Maximize2 size={14} />{laid.pages > 1 ? `Ver las ${laid.pages} hojas` : "Ver en grande"}</span>
            </>
          ) : <div className="grid aspect-[612/792] place-items-center"><Loader2 size={24} className="animate-spin text-primary" aria-label="Dibujando la hoja" /></div>}
        </div>

        <h2 className="mt-7 text-[18px] font-bold">Elige el diseño</h2>
        <ul className="-mx-5 mt-2.5 flex snap-x gap-3 overflow-x-auto px-5 pb-3 [scrollbar-width:thin] lg:mx-0 lg:grid lg:grid-cols-6 lg:gap-2.5 lg:overflow-visible lg:px-0">
          {home.templates.map((t) => (
            <li key={t.id} className="w-[112px] shrink-0 snap-start lg:w-auto">
              <button type="button" onClick={() => pick(t.id)} aria-pressed={t.id === template} title={t.hint} className={`block w-full rounded-md border-2 p-1 text-left transition-transform active:scale-[0.97] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground ${t.id === template ? "border-primary bg-primary text-primary-foreground" : "border-border-strong bg-card hover:border-foreground"}`}>
                <span className="block aspect-[612/792] overflow-hidden rounded-sm bg-white" aria-hidden="true">{pages[t.id] && <Page laid={pages[t.id]!} page={0} />}</span>
                <span className="mt-1 block min-h-[2.4em] text-[12.5px] font-semibold leading-tight">{t.name}</span>
              </button>
            </li>
          ))}
        </ul>
        <p className="text-[14px] text-muted-foreground">{home.templates.find((t) => t.id === template)?.hint}</p>
      </div>

      <div className="mt-10 space-y-12 lg:order-3">
        {run.canUndo && <button type="button" onClick={undo} className={`${quiet} -mb-8`}><Undo2 size={16} aria-hidden="true" />Deshacer el último cambio</button>}
        <Changes run={run} onPiece={setPiece} />
        <Honest run={run} />
        <Chat run={run} onRun={onRun} />
        <section aria-labelledby="cvs-more" className="border-t-2 border-foreground pt-6">
          <h2 id="cvs-more" className="text-[24px] font-bold tracking-tight">¿Vas por otra vacante?</h2>
          <p className="mt-1 text-[15px] leading-snug text-muted-foreground">Este CV sirve para {role}. Otra empresa busca otras palabras.</p>
          <button type="button" onClick={canMore ? onAgain : onPass} className={`${secondary} mt-4 w-full sm:w-auto`}>{canMore ? "Adaptarlo a otra vacante" : home.offer ? "Ver el pase" : "Ver opciones"}<ArrowRight size={18} aria-hidden="true" /></button>
          <p className="mt-6 text-[13px] leading-snug text-muted-foreground">Descárgalo pronto: tu CV se borra solo el {until}</p>
          <button type="button" onClick={() => setErase(true)} className={quiet}><Trash2 size={15} aria-hidden="true" />Borrar ahora</button>
        </section>
      </div>

      <div className="fixed inset-x-0 bottom-0 z-30 border-t-2 border-foreground bg-background px-4 pb-[calc(0.9rem+env(safe-area-inset-bottom))] pt-3 lg:hidden">{buttons}</div>
      {zoom !== null && laid && <Zoom laid={laid} start={zoom} onPiece={setPiece} onClose={() => setZoom(null)} />}
      {piece && <PieceSheet key={piece} run={run} id={piece} onSaved={onRun} onClose={() => setPiece(null)} />}
      {erase && (
        <Dialog label="¿Borrar este CV?" onClose={() => setErase(false)}>
          <p className="text-[15px]">Se borra ya de nuestros servidores y no se puede recuperar.</p>
          <div className="mt-4 flex gap-2.5"><button type="button" autoFocus onClick={() => setErase(false)} className={`${secondary} flex-1`}>Conservar</button><button type="button" onClick={() => void api.remove(run.id).then(onGone).catch((e: ApiError) => { setErase(false); setError(e.message); })} className={`${secondary} flex-1 border-destructive text-destructive`}>Borrar</button></div>
        </Dialog>
      )}
    </div>
  );
}
