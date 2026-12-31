import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { ArrowDown, ArrowRight, Check, Download, FileText, Loader2, Maximize2, Pencil, Plus, SendHorizontal, Trash2, Undo2, X } from "lucide-react";
import type { EditedTrace } from "../../cv-tailor/edit.js";
import type { Laid } from "../document/layout.js";
import type { TemplateId } from "../document/templates.js";
import { LABELS } from "../document/blocks.js";
import { api, ApiError, type Home, type RunState } from "./api.js";
import { bare, clearStops, markTerms, plainReason } from "./marks.js";
import { Page, useFonts } from "./Page.js";
import { pesos } from "./Pass.js";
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
  if (/^s\d/.test(id) && own) return { title: "Esta frase de tu perfil", text: own.text, from: source(own), terms: own.terms, note: own.how === "yours" ? "Este texto lo escribiste tú." : "" };
  if (id === "summary") return { title: "Tu perfil", text: cv.summary, from: join(trace.filter((t) => /^s\d/.test(t.id))), terms: trace.filter((t) => /^s\d/.test(t.id)).flatMap((t) => t.terms), note: "" };
  if (id === "skills") return { title: "Tus habilidades", text: cv.skills.join(", "), from: join(trace.filter((t) => /^k\d/.test(t.id))), terms: [], note: "Sepáralas con comas." };
  if (id === "name") return { title: "Tu nombre", text: cv.name, from: "", terms: [], note: "" };
  if (id === "contact") return { title: "Tus datos de contacto", text: cv.contact.join("\n"), from: "", terms: [], note: "Un dato por renglón." };
  if (/^r\d+$/.test(id)) return { title: "Tu cargo", text: cv.experience[Number(id.slice(1))]?.role ?? "", from: "", terms: [], note: "Escribe el cargo que de verdad tuviste." };
  if (!own) return null;
  return { title: id === "headline" ? "Tu encabezado" : "Corregir esta línea", text: own.text, from: source(own), terms: own.terms, note: own.how === "yours" ? "Este texto lo escribiste tú." : own.how === "original" ? "Quedó con tus palabras: cambiarla era arriesgar la verdad." : "" };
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
          {/^[bs]\d/.test(id) && <button type="button" disabled={busy} onClick={() => void save("")} className={secondary}><Trash2 size={17} aria-hidden="true" />Quitar</button>}
        </div>
      </form>
    </Dialog>
  );
}

/** El motivo con que el agente dice «parecido, no igual»: eso se resuelve con un toque. */
const SIMILAR = /^Se parece a lo que hiciste/;

/** Lo que la persona va a contar: algo que pide la vacante, o qué hacía en un trabajo que quedó sin tareas. */
export type Ask = { term: string; quote?: string } | { job: number };

/** «Sí lo tengo»: la persona cuenta dónde lo hizo, con sus palabras, y queda como una línea suya. */
function HaveIt({ run, ask, onSaved, onClose }: { run: RunState; ask: Ask; onSaved: (r: RunState) => void; onClose: () => void }) {
  const jobs = run.result!.cv.experience;
  const term = "term" in ask ? ask.term : undefined;
  const [job, setJob] = useState("job" in ask ? ask.job : 0);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const name = (i: number) => jobs[i].company || jobs[i].role;
  const save = async () => {
    setBusy(true);
    setError("");
    try {
      onSaved(await api.edit(run.id, { id: `b${job}.${jobs[job].bullets.length}`, text, ...(term ? { term } : {}) }));
      onClose();
    } catch (e) {
      setError((e as ApiError).message);
      setBusy(false);
    }
  };
  return (
    <Dialog label={term ? term.charAt(0).toUpperCase() + term.slice(1) : `¿Qué hacías como ${jobs[job].role || name(job)}?`} onClose={onClose}>
      <p className="text-[15px] leading-snug">Cuenta qué hiciste, con tus palabras. Escríbelo solo si es cierto: te lo pueden preguntar en la entrevista.</p>
      {"term" in ask && ask.quote && <p className="mt-3 border-l-[3px] border-accent pl-3 text-[14px] leading-snug"><span className="block text-[13px] text-muted-foreground">Tu CV ya dice</span>{bare(ask.quote)}</p>}
      <form className="mt-3" onSubmit={(e) => { e.preventDefault(); void save(); }}>
        {term && jobs.length > 1 && <label className="mb-3 block text-[14px] font-semibold">Dónde lo hiciste
          <select value={job} onChange={(e) => setJob(Number(e.target.value))} className={`${field} mt-1 font-normal`}>{jobs.map((j, i) => <option key={i} value={i}>{jobs.some((_, k) => k !== i && name(k) === name(i)) ? [name(i), j.dates].filter(Boolean).join(", ") : name(i)}</option>)}</select>
        </label>}
        <label className="block text-[14px] font-semibold">Qué hiciste
          <textarea value={text} onChange={(e) => setText(e.target.value)} rows={3} maxLength={400} aria-describedby="cvs-have-hint" className={`${field} mt-1 font-normal`} />
        </label>
        <p id="cvs-have-hint" className="mt-1.5 text-[13px] leading-snug text-muted-foreground">Una frase basta: qué hacías, para quién y cada cuánto.</p>
        {error && <Notice>{error}</Notice>}
        <button disabled={busy || text.trim().length < 8} className={`${primary} mt-3 w-full`}>Agregar a mi CV</button>
      </form>
    </Dialog>
  );
}

/** Lo que mejoró, con su porqué. Cada punto sale de comparar el CV de antes con la hoja: si el cambio es poco, se dice. */
export function gains(run: Pick<RunState, "opening" | "result">): { text: ReactNode; why: string }[] {
  const { cv, trace, near } = run.result!;
  const has = (text: string, term: string) => markTerms(text, [term]).some((m) => m.term);
  // Lo que quedó por confirmar no se muestra también como probado.
  const doubtful = (t: string) => near.some((n) => has(n.term, t));
  const and = (list: string[]) => new Intl.ListFormat("es", { type: "conjunction" }).format(list.map((t) => `«${t}»`));
  const out: { text: ReactNode; why: string }[] = [];
  const topics = (cv.headline.split(" | ")[1] ?? "").split(", ").filter((t) => t && !has(run.opening, t) && !doubtful(t));
  if (topics.length) out.push({ text: `Subí al titular ${and(topics)}.`, why: "La vacante lo pide y antes no estaba al comienzo." });
  const papers = trace.find((t) => t.id === "s3" && /^(?:Tengo|Hold) /.test(t.text));
  if (papers) out.push({ text: `Puse en el perfil lo que tienes al día: «${papers.text.split(". ")[0].replace(/^(?:Tengo|Hold) |\.$/g, "")}».`, why: "Es de lo primero que revisan para esta vacante." });
  const moved = cv.experience.flatMap((e, i) => {
    const list = trace.filter((t) => t.id.startsWith(`b${i}.`) && t.text && t.from.length);
    const at = (t: EditedTrace) => Math.min(...t.from.map((f) => f.line));
    const place = list.length ? [...list].sort((a, b) => at(a) - at(b)).indexOf(list[0]) + 1 : 0;
    return place > 1 && list[0].how !== "yours" && list[0].terms.length > 0 ? [{ text: list[0].text, place, where: e.company || e.role }] : [];
  })[0];
  if (moved) out.push({ text: `En ${moved.where}, ahora va primero «${moved.text.replace(/\.$/, "")}».`, why: `Es lo que más se parece a la vacante. Era la línea ${moved.place}.` });
  const words = [...new Set(trace.filter((t) => /^b\d/.test(t.id) && t.how === "adapted" && t.text && !same(t)).flatMap((t) => t.terms.filter((x) => has(t.text, x) && !t.from.some((f) => has(f.text, x)))))].filter((t) => !doubtful(t)).slice(0, 4);
  if (words.length) out.push({ text: `Tus tareas ahora dicen ${and(words)}.`, why: "Es lo que hiciste, con las palabras de la vacante." });
  const redone = trace.filter((t) => /^b\d/.test(t.id) && t.how === "adapted" && t.text && !same(t)).length;
  if (out.length < 2 && redone > 1) out.push({ text: `Reescribí ${redone} tareas en frases completas.`, why: "Se entiende mejor qué hiciste tú." });
  return out.slice(0, 3);
}

/** Lo primero que lee la empresa: cómo empezaba el CV, cómo empieza ahora y por qué es mejor. */
function FirstLook({ run }: { run: RunState }) {
  const { cv, trace } = run.result!;
  if (!run.opening || !cv.headline) return null;
  const better = gains(run);
  const terms = trace.filter((t) => /^s\d/.test(t.id)).flatMap((t) => t.terms);
  return (
    <section aria-label="Lo primero que lee la empresa" className="cvs-in mt-4 overflow-hidden rounded-lg border-2 border-foreground bg-card">
      <div className="px-4 py-3">
        <p className="text-[13px] font-semibold text-muted-foreground">Tu CV empezaba así</p>
        <p className="mt-0.5 line-clamp-3 text-[14px] leading-snug text-muted-foreground">{run.opening}</p>
      </div>
      <div className="border-t-2 border-foreground bg-green-soft px-4 py-3">
        <p className="text-[13px] font-semibold text-primary">Ahora empieza así</p>
        <p className="mt-0.5 text-[16px] font-bold leading-snug">{cv.headline}</p>
        <p className="mt-0.5 line-clamp-6 text-[14px] leading-snug"><Marked text={cv.summary} terms={terms} /></p>
      </div>
      {better.length > 0 && (
        <ul className="divide-y divide-border border-t-2 border-foreground px-4" aria-label="Qué mejoré y por qué">
          {better.map((x, i) => <li key={i} className="flex gap-2.5 py-2.5"><Check size={17} strokeWidth={3} className="mt-0.5 shrink-0 text-primary" aria-hidden="true" /><span className="min-w-0 text-[15px] leading-snug">{x.text} <span className="text-muted-foreground">{x.why}</span></span></li>)}
        </ul>
      )}
    </section>
  );
}

/** Lo que solo la persona sabe: dos toques y su CV queda al día. */
function Confirm({ run, items, onRun, onTell }: { run: RunState; items: { term: string; quote?: string; like?: boolean }[]; onRun: (r: RunState) => void; onTell: (ask: Ask) => void }) {
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const answer = async (term: string, yes: boolean) => {
    setBusy(term);
    setError("");
    try {
      onRun(await api.edit(run.id, { confirm: term, yes }));
    } catch (e) {
      setError((e as ApiError).message);
    } finally {
      setBusy("");
    }
  };
  if (!items.length) return null;
  return (
    <section aria-label="Antes de enviarlo" className="cvs-in mt-3 rounded-lg border-2 border-foreground bg-gold-1 px-4 py-3 text-gold-ink">
      <p className="text-[15px] font-bold">{items.some((x) => x.quote) ? "Antes de enviarlo" : "Antes de enviarlo, ¿cumples esto?"}</p>
      <ul className="mt-1.5 space-y-2.5">
        {items.map(({ term: d, quote, like }) => (
          <li key={d} className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
            <span className={`${like ? "w-full" : "min-w-[180px] flex-1"} text-[15px] leading-snug first-letter:uppercase`}>{like ? <>Tu CV dice «{bare(quote ?? "")}». ¿Eso incluye <b>{d}</b>?</> : quote ? `Tu CV dice «${bare(quote)}». ¿Sigue vigente?` : items.some((x) => x.quote) ? `¿Cumples esto? ${d}` : d}</span>
            <span className="flex gap-2">{([["Sí", true], [quote && !like ? "No o no sé" : "No", false]] as const).map(([name, yes]) => <button key={name} type="button" disabled={busy !== ""} aria-label={`${name}: ${d}`} onClick={() => void answer(d, yes)} className="min-h-11 min-w-[56px] rounded-lg border-2 border-foreground bg-card px-3 text-[15px] font-bold text-foreground hover:bg-muted disabled:opacity-60 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground">{name}</button>)}{like && <button type="button" onClick={() => onTell({ term: d, quote })} aria-label={`Contarlo con mis palabras: ${d}`} className="min-h-11 px-1 text-[14px] font-semibold underline underline-offset-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-foreground">Contarlo yo</button>}</span>
          </li>
        ))}
      </ul>
      <p className="mt-2 text-[13px] leading-snug">Si dices que sí, lo agrego a tu CV. Di sí solo si es cierto: te lo pueden preguntar en la entrevista.</p>
      {error && <Notice>{error}</Notice>}
    </section>
  );
}

/** Cuántos puntos van a favor, cuáles hay que confirmar y cuáles no aparecen. Lleva al detalle. */
function Tally({ run }: { run: RunState }) {
  const r = run.result!;
  const rows = [
    { n: r.covered.length, say: r.covered.length === 1 ? "coincide" : "coinciden", state: "yes" },
    { n: r.near.length + r.confirm.length, say: "por confirmar", state: "near" },
    { n: r.missing.length, say: r.missing.length === 1 ? "no aparece" : "no aparecen", state: "no" }
  ].filter((x) => x.n > 0);
  const total = rows.reduce((n, x) => n + x.n, 0);
  return (
    <div className="mt-4">
      <p className="text-[16px] font-bold leading-snug">Tu CV muestra {r.covered.length} de {total} puntos que pide la vacante</p>
      {r.near.length + r.confirm.length > 0 && <p className="mt-1 text-[14px] leading-snug text-muted-foreground">Si confirmas lo que ya haces, puede mostrar hasta {r.covered.length + r.near.length + r.confirm.length}.</p>}
      <a href="#cvs-honest" aria-label={`Lo que pide la vacante: ${rows.map((x) => `${x.n} ${x.say}`).join(", ")}. Ver el detalle`} className="mt-2 flex flex-wrap gap-2 rounded-md focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground">{rows.map((x) => <span key={x.state} data-state={x.state} className="cvs-need inline-flex min-h-11 items-center gap-1.5 rounded-md px-3 text-[14px] font-semibold"><span className="text-[18px] font-bold">{x.n}</span>{x.say}</span>)}<span className="inline-flex min-h-11 items-center gap-1 text-[14px] font-semibold underline underline-offset-4" aria-hidden="true">Ver detalle<ArrowDown size={15} /></span></a>
    </div>
  );
}

function Changes({ run, onPiece }: { run: RunState; onPiece: (id: string) => void }) {
  const { cv, trace } = run.result!;
  const [all, setAll] = useState(false);
  const groups = [
    { key: "top", title: "Perfil", list: trace.filter((t) => /^(s\d)/.test(t.id) && t.text) },
    ...cv.experience.map((e, i) => ({ key: `j${i}`, title: [e.role, e.company].filter(Boolean).join(", "), list: trace.filter((t) => t.id.startsWith(`b${i}.`) && t.text) }))
  ].filter((g) => g.list.length);
  const shown = all ? groups : groups.slice(0, 2);
  // Cuando casi todas las tareas quedaron igual y la persona encaja, se le dice: no todo CV necesita cambios.
  const tasks = trace.filter((t) => /^b\d/.test(t.id) && t.text);
  const ready = run.result!.fit === "yes" && tasks.length > 3 && !tasks.some((t) => t.how === "yours") && tasks.filter((t) => t.how === "original" || same(t)).length >= tasks.length * 0.6;
  // Primero lo que acerca el CV a la vacante; pasar «entrega» a «entregué» queda plegado.
  const counts = (t: EditedTrace) => t.terms.length > 0 || t.how === "yours" || /^s/.test(t.id);
  // Lo que quedó igual no es un cambio: va plegado, con su nombre.
  const main = (list: EditedTrace[]) => { const moved = list.filter((t) => !same(t)); return moved.some(counts) ? moved.filter(counts) : moved; };
  const minor = (list: EditedTrace[]) => list.filter((t) => !main(list).includes(t));
  /** Una línea del CV nuevo, con la original encima. */
  const row = (t: EditedTrace) => (
    <li key={t.id}>
      <button type="button" onClick={() => onPiece(t.id)} className="group flex w-full items-start gap-3 py-3 text-left hover:bg-secondary focus-visible:outline focus-visible:outline-2 focus-visible:outline-foreground">
        <span className="min-w-0 flex-1">
          <span className="block text-[15px] leading-snug"><Marked text={t.text} terms={t.terms} /></span>
          {source(t) && !same(t) && <span className="mt-1 line-clamp-2 text-[13px] leading-snug text-muted-foreground"><span className="font-semibold">{t.how === "computed" || (/^s/.test(t.id) && !t.terms.length) ? "Sale de: " : "Antes: "}</span>{source(t)}</span>}
          {same(t) && <span className="mt-0.5 block text-[12.5px] text-muted-foreground">{!source(t) || bare(source(t)).replace(/\.$/, "") === t.text.replace(/\.$/, "") ? "Con tus palabras" : "Casi igual a tu CV"}</span>}
          {t.how === "yours" && <span className="mt-0.5 block text-[12.5px] font-semibold text-primary">Lo escribiste tú</span>}
        </span>
        <Pencil size={15} className="mt-1 shrink-0 text-muted-foreground group-hover:text-foreground" aria-hidden="true" />
      </button>
    </li>
  );
  const box = "mt-1 divide-y divide-border border-y border-border";
  return (
    <section aria-labelledby="cvs-changes">
      <h2 id="cvs-changes" className="text-[24px] font-bold tracking-tight">Qué cambié y de dónde salió</h2>
      <p className="mt-1 text-[14px] text-muted-foreground">Toca una línea para corregirla. Cambiar tu CV no gasta otro intento.</p>
      {ready && <p className="mt-3 rounded-lg border-2 border-foreground bg-green-soft px-4 py-3 text-[15px] leading-snug"><span className="font-bold">Tu CV ya estaba bien para esta vacante.</span> Dejé casi todo con tus palabras. Esto es lo que cambié.</p>}
      {shown.map((g) => (
        <div key={g.key} className="mt-5">
          <h3 className="text-[15px] font-bold">{g.title}</h3>
          {main(g.list).length > 0 && <ul className={box}>{main(g.list).map(row)}</ul>}
          {([["con cambios menores", minor(g.list).filter((t) => !same(t))], ["sin cambios", minor(g.list).filter(same)]] as const).map(([name, list]) => list.length > 0 && (
            <details key={name} className="text-[14px]">
              <summary className="min-h-11 cursor-pointer content-center font-semibold">{list.length === 1 ? `1 línea ${name}` : `${list.length} líneas ${name}`}</summary>
              <ul className={box}>{list.map(row)}</ul>
            </details>
          ))}
        </div>
      ))}
      {groups.length > 2 && !all && <button type="button" className={quiet} onClick={() => setAll(true)}>{groups.length === 3 ? "Ver el otro trabajo" : `Ver los otros ${groups.length - 2} trabajos`}</button>}
    </section>
  );
}

/** «Conductor de camión turbo» se busca como «conductor»; «Auxiliar de enfermería», completo. */
const tradeOf = (role: string) => {
  const words = role.toLowerCase().split(/[,|/(]/)[0].trim().split(/\s+/);
  return /^(?:auxiliar|asistente|analista|t[eé]cnic[oa]|tecn[oó]log[oa]|jef[ea]|coordinador[a]?|asesor[a]?|ingenier[oa]|gerente|director[a]?|operari[oa]|ayudante|practicante|senior|junior)$/.test(words[0]) ? words.slice(0, 3).join(" ").replace(/ (?:de|en|y)$/, "") : words[0] ?? "";
};

/** Punto por punto, lo que la vacante pide frente a lo que el CV dice. Honestidad, no regaño. */
function Honest({ run, above, onHave }: { run: RunState; above: string[]; onHave: (ask: Ask) => void }) {
  // Lo que ya se preguntó arriba no se pregunta otra vez.
  const fresh = <T,>(list: T[], term: (x: T) => string) => list.filter((x) => !above.includes(term(x)));
  const all = run.result!;
  const r = { ...all, missing: fresh(all.missing, (x) => x.term), near: fresh(all.near, (x) => x.term), confirm: fresh(all.confirm, (x) => x), caught: clearStops(all.caught, all.trace.map((t) => t.text)) };
  // Lo obligatorio va primero. «Deseable» solo se dice si la vacante lo dice, y entonces ya viene en el punto.
  const missing = [...r.missing].sort((a, b) => Number(b.must) - Number(a.must)).map((m) => ({ term: m.term, label: m.term }));
  const chip = (m: { term: string; label?: string; quote?: string }, state: string) => <button type="button" onClick={() => onHave({ term: m.term, quote: m.quote })} data-state={state} className="cvs-need inline-flex min-h-11 items-center gap-1.5 rounded-md px-2.5 py-1 text-left text-[13px] font-semibold hover:bg-secondary focus-visible:outline focus-visible:outline-2 focus-visible:outline-foreground"><Plus size={14} className="shrink-0" aria-hidden="true" /><span className="inline-block first-letter:uppercase">{m.label ?? m.term}</span><span className="sr-only">: lo tengo, agregarlo</span></button>;
  const still = (m: string) => <span data-state="no" className="cvs-need inline-block rounded-md px-2.5 py-1 text-[13px] font-semibold first-letter:uppercase">{m}</span>;
  const lacks = (list: typeof missing) => <ul className="mt-2 flex flex-wrap gap-2">{list.map((m) => <li key={m.term}>{r.cv.experience.length ? chip(m, "no") : still(m.label)}</li>)}</ul>;
  if (!r.covered.length && !missing.length && !r.near.length && !r.confirm.length && !r.caught.length && !r.unread?.length && !r.leftOut?.length) return null;
  return (
    <section aria-labelledby="cvs-honest">
      <h2 id="cvs-honest" className="scroll-mt-20 text-[24px] font-bold tracking-tight">Tú frente a la vacante</h2>
      {r.covered.length > 0 && (
        <details className="mt-3 text-[14px]">
          <summary className="min-h-11 cursor-pointer content-center text-[15px] font-semibold">{r.covered.length === 1 ? "1 punto coincide con tu CV" : `${r.covered.length} puntos coinciden con tu CV`}</summary>
          <ul className="mt-1 space-y-2">{r.covered.map((c) => <li key={c.term} className="leading-snug"><span data-state="yes" className="cvs-need mr-2 inline-block rounded-md px-2 py-0.5 text-[13px] font-semibold first-letter:uppercase">{c.term}</span>{c.quote && <span className="text-muted-foreground">Tu CV dice «{bare(c.quote)}»</span>}</li>)}</ul>
        </details>
      )}
      {missing.length > 0 && r.fit === "no" && (
        <details className="mt-1 text-[14px]">
          <summary className="min-h-11 cursor-pointer content-center text-[15px] font-semibold">Ver lo que pide la vacante y tu CV no menciona</summary>
          <p className="leading-snug text-muted-foreground">Si tienes algo de esto, tócalo y cuéntalo.</p>
          {lacks(missing)}
        </details>
      )}
      {missing.length > 0 && r.fit !== "no" && (
        <div className="mt-3">
          <p className="text-[15px] leading-snug">La vacante lo pide y tu CV no lo menciona. Si lo tienes, tócalo y cuéntalo.</p>
          {lacks(missing.slice(0, 5))}
          {missing.length > 5 && <details className="mt-1 text-[14px]"><summary className="min-h-11 cursor-pointer content-center font-semibold">{missing.length === 6 ? "Ver el otro" : `Ver los otros ${missing.length - 5}`}</summary>{lacks(missing.slice(5))}</details>}
        </div>
      )}
      {r.near.length > 0 && (
        <div className="mt-4">
          <p className="text-[15px] leading-snug">Por confirmar. Tu CV dice algo parecido, no lo mismo. Si lo haces, tócalo y cuéntalo.</p>
          <ul className="mt-2 space-y-2">{r.near.map((n) => <li key={n.term} className="text-[14px] leading-snug"><span className="mb-1 block w-fit">{r.cv.experience.length ? chip(n, "near") : <span data-state="near" className="cvs-need inline-block rounded-md px-2 py-0.5 text-[13px] font-semibold first-letter:uppercase">{n.term}</span>}</span><span className="text-muted-foreground">{n.quote && `Lo más cercano que vi: «${bare(n.quote)}». `}{n.note && `${n.note.replace(/\.$/, "")}.`}</span></li>)}</ul>
        </div>
      )}
      {r.confirm.length > 0 && <p className="mt-4 text-[15px] leading-snug"><span className="font-bold">Confirma que puedes: </span>{r.confirm.join(", ")}.</p>}
      {(r.unread?.length ?? 0) > 0 && (
        <div className="mt-4 text-[15px] leading-snug">
          <p>La vacante también pide esto y no pude compararlo bien con tu CV. Míralo tú.</p>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-[14px]">{r.unread!.map((t) => <li key={t}>{t}</li>)}</ul>
        </div>
      )}
      {r.leftOut?.length > 0 && (
        <details className="mt-4 text-[14px]">
          <summary className="min-h-11 cursor-pointer content-center font-semibold">Dejé por fuera {r.leftOut.length === 1 ? "una parte" : `${r.leftOut.length} partes`} de tu CV original</summary>
          <p className="leading-snug text-muted-foreground">No les encontré lugar en esta versión. Si quieres alguna, agrégala a una línea.</p>
          <ul className="mt-2 space-y-2 border-l-[3px] border-border pl-3">{r.leftOut.map((t) => <li key={t} className="leading-snug">{t}</li>)}</ul>
        </details>
      )}
      {r.caught.length > 0 && (
        <details className="mt-4 text-[14px]">
          <summary className="min-h-11 cursor-pointer content-center font-semibold">{r.caught.length === 1 ? "No puse 1 frase porque tu CV no la respalda" : `No puse ${r.caught.length} frases porque tu CV no las respalda`}</summary>
          <p className="mb-2 leading-snug text-muted-foreground">Las pensé mientras escribía y no pasaron la revisión. No están en tu hoja.</p>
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
        <label className="min-w-0 flex-1"><span className="sr-only">Qué quieres cambiar</span><input value={text} onChange={(e) => setText(e.target.value)} maxLength={400} placeholder="Ej.: usa frases más cortas" className={field} /></label>
        <button aria-label="Enviar" disabled={!text.trim() || Boolean(asking)} className={`${secondary} w-[54px] !px-0`}><SendHorizontal size={19} aria-hidden="true" /></button>
      </form>
      {!run.chat.length && !asking && <div className="mt-2 flex flex-wrap gap-2">{[...(run.result!.cv.summary.length > 220 ? ["Acorta el perfil"] : []), "Usa frases más sencillas"].map((s) => <button key={s} type="button" onClick={() => void ask(s)} className="min-h-11 rounded-md border-2 border-foreground bg-card px-3.5 text-[14px] font-semibold hover:bg-secondary">{s}</button>)}</div>}
      {error && <Notice>{error}</Notice>}
    </section>
  );
}

/** El CV entero en letra de celular, sin tener que arrastrar la hoja de lado. */
function Reader({ run, onPiece }: { run: RunState; onPiece: (id: string) => void }) {
  const { cv } = run.result!;
  const L = LABELS[cv.lang];
  const Tap = ({ id, className = "", children }: { id: string; className?: string; children: ReactNode }) => <button type="button" onClick={() => onPiece(id)} className={`block w-full rounded-sm text-left hover:bg-secondary focus-visible:outline focus-visible:outline-2 focus-visible:outline-foreground ${className}`}>{children}</button>;
  const title = "mt-6 border-b border-foreground pb-1 text-[17px] font-bold";
  const plain = (e: { name: string; place: string; date: string }) => [e.name, e.place, e.date].filter(Boolean).join(", ");
  return (
    <div className="mx-auto max-w-[640px] rounded-sm bg-white px-5 py-6 text-[16px] leading-relaxed text-foreground">
      <Tap id="name" className="text-[24px] font-bold leading-tight">{cv.name}</Tap>
      <Tap id="headline" className="mt-1 text-[16px] font-semibold leading-snug">{cv.headline}</Tap>
      <Tap id="contact" className="mt-1 break-words text-[14px] text-muted-foreground">{cv.contact.join(" · ")}</Tap>
      {cv.summary && <><h3 className={title}>{L.summary}</h3><Tap id="summary" className="mt-2">{cv.summary}</Tap></>}
      <h3 className={title}>{L.experience}</h3>
      {cv.experience.map((e, i) => (
        <div key={i} className="mt-3">
          <Tap id={`r${i}`} className="font-bold leading-snug">{e.role || e.company}</Tap>
          <p className="text-[14px] text-muted-foreground">{[e.role && e.company, e.city, e.dates].filter(Boolean).join(", ")}</p>
          <ul className="mt-1 list-disc space-y-1 pl-5">{e.bullets.map((b, k) => b && <li key={k}><Tap id={`b${i}.${k}`}>{b}</Tap></li>)}</ul>
        </div>
      ))}
      {cv.education.length > 0 && <><h3 className={title}>{L.education}</h3><ul className="mt-2 space-y-1">{cv.education.map((e, i) => <li key={i}>{plain(e)}</li>)}</ul></>}
      {cv.credentials.length > 0 && <><h3 className={title}>{L.credentials}</h3><ul className="mt-2 space-y-1">{cv.credentials.map((e, i) => <li key={i}>{plain(e)}</li>)}</ul></>}
      {cv.skills.length > 0 && <><h3 className={title}>{L.skills}</h3><Tap id="skills" className="mt-2">{cv.skills.join(", ")}</Tap></>}
      {cv.languages.length > 0 && <><h3 className={title}>{L.languages}</h3><p className="mt-2">{cv.languages.join(", ")}</p></>}
      {cv.extra?.length ? <><h3 className={title}>{L.extra}</h3><ul className="mt-2 list-disc pl-5">{cv.extra.map((x) => <li key={x}>{x}</li>)}</ul></> : null}
    </div>
  );
}

function Zoom({ run, laid, start, onPiece, onClose }: { run: RunState; laid: Laid; start: number; onPiece: (id: string) => void; onClose: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  const [sheet, setSheet] = useState(false);
  const [near, setNear] = useState(false);
  useEffect(() => {
    if (box.current) box.current.scrollTop = (box.current.scrollHeight / laid.pages) * start;
  }, []);
  return (
    <Dialog label="Tu CV en grande" onClose={onClose} full>
      <div className="flex h-full flex-col bg-foreground">
        <div className="flex items-center justify-between px-4 py-2 text-background"><div role="group" aria-label="Cómo verlo" className="flex gap-1 rounded-lg bg-white/15 p-1">{[["Leer", false], ["Hoja", true]].map(([name, on]) => <button key={String(name)} type="button" aria-pressed={sheet === on} onClick={() => setSheet(on as boolean)} className={`min-h-11 rounded-md px-4 text-[14px] font-semibold ${sheet === on ? "bg-white text-foreground" : ""}`}>{name}</button>)}</div><button type="button" autoFocus onClick={onClose} aria-label="Cerrar" className="grid h-11 w-11 place-items-center rounded-full hover:bg-white/15"><X size={22} aria-hidden="true" /></button></div>
        <div ref={box} className="flex-1 overflow-auto overscroll-contain px-3 pb-10">
          <div className="flex min-h-11 items-center justify-between gap-3 py-1 text-white/85"><p className="text-[13px]">Toca un texto para ver su origen o corregirlo.</p>{sheet && <button type="button" aria-pressed={near} onClick={() => setNear(!near)} className="min-h-11 shrink-0 text-[14px] font-semibold underline underline-offset-4 lg:hidden">{near ? "Ver completa" : "Acercar"}</button>}</div>
          {!sheet ? <Reader run={run} onPiece={onPiece} /> : <div className={`mx-auto space-y-3 ${near ? "w-[max(820px,96vw)] max-w-[980px]" : "w-full max-w-[980px]"}`}>{Array.from({ length: laid.pages }, (_, i) => <Page key={i} laid={laid} page={i} onPiece={onPiece} />)}</div>}
        </div>
      </div>
    </Dialog>
  );
}

export function Result({ run, home, onRun, onAgain, onGone, onPass }: { run: RunState; home: Home; onRun: (r: RunState) => void; onAgain: (link?: string) => void; onGone: () => void; onPass: () => void }) {
  const r = run.result!;
  const [template, setTemplate] = useState<TemplateId>(run.template ?? r.suggested);
  const [pages, setPages] = useState<Partial<Record<TemplateId, Laid>>>({});
  const [piece, setPiece] = useState<string | null>(null);
  const [have, setHave] = useState<Ask | null>(null);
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
  // Con llaves: en los Chrome nuevos scrollTo devuelve una promesa, y React la tomaría por su limpieza y dejaría la página en blanco al salir.
  useEffect(() => { window.scrollTo({ top: 0 }); }, []);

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
  const [similar, setSimilar] = useState<Awaited<ReturnType<typeof api.similar>>["jobs"]>([]);
  // Después de la hoja, para no estorbarle. Si no hay o falla, no se muestra nada.
  const ready = Boolean(laid);
  useEffect(() => {
    if (ready) void api.similar(run.id).then((x) => setSimilar(x.jobs)).catch(() => undefined);
  }, [ready, run.id]);
  const undo = () => void api.edit(run.id, { undo: true }).then(onRun).catch((e: ApiError) => setError(e.message));

  // «No vi pruebas» suena a acusación, y «vienes de «conductor»», a etiqueta.
  const reason = r.fitReason.replace(/^No vi pruebas de /, "Tu CV no menciona ").replace(/^Vienes de «(.)(.*?)» y esta/, (_, a: string, b: string) => `Tu experiencia es de ${a.toLowerCase()}${b} y esta`);
  const lacksKey = r.missing.filter((m) => m.must).length >= 3 || r.missing.length + r.near.length > r.covered.length * 1.5;
  const role = r.job.title || run.job.title;
  const [head, tail] = r.fit === "no"
    ? ["Esta vacante pide otra experiencia", `Es para ${role}. ${reason} Ordené tu CV con lo que sí has hecho, sin inventar. ${home.balance.pass ? "Este intento no gasta tu pase." : "Este intento no gasta tu CV gratis."}`]
    : [r.fit === "yes" ? "Tu CV está listo" : lacksKey ? "Tu CV está listo, pero no muestra cosas clave" : "Tu CV está listo, y hay algo que no muestra", `Lo adapté para ${role}. ${r.fit === "partial" ? reason : "Los datos son los tuyos: cambié el orden y las palabras."}`];
  // Lo obligatorio que el CV deja en duda va arriba, antes de descargar: enviarlo sin mirar le puede costar la entrevista.
  const doubts = r.fit === "no" ? [] : [...r.near.filter((n) => n.must && /vigente|valid|up to date/i.test(n.term)).map((n) => ({ term: n.term, quote: n.quote, like: false })), ...r.near.filter((n) => n.must && n.quote && SIMILAR.test(n.note ?? "")).slice(0, 2).map((n) => ({ term: n.term, quote: n.quote, like: true })), ...r.confirm.map((term) => ({ term }))].slice(0, 4);
  // Lo obligatorio que falta o quedó en duda se pregunta arriba: contarlo es lo que más mejora el CV. A quien encaja, solo lo parecido a algo que ya hizo.
  const askable = (t: string) => t.length <= 60 && !/\b(?:años|years)\b/i.test(t);
  const asks: Extract<Ask, { term: string }>[] = r.fit === "no" || !r.cv.experience.length ? [] : [...(r.fit === "partial" ? r.missing.filter((m) => m.must).map((m) => ({ term: m.term })) : []), ...r.near.filter((n) => n.must && !doubts.some((d) => d.term === n.term)).map((n) => ({ term: n.term, quote: n.quote }))].filter((x) => askable(x.term)).slice(0, 3);
  // Un trabajo sin una sola tarea no dice nada: solo la persona sabe qué hacía ahí.
  const empty = r.cv.experience.findIndex((e) => e.kind !== "project" && e.role && !e.bullets.some(Boolean));
  const past = tradeOf(r.cv.experience.find((e) => e.kind !== "project" && e.role)?.role ?? "");
  const until = new Date(run.expiresAt).toLocaleString("es-CO", { weekday: "long", hour: "numeric", minute: "2-digit" });
  const canMore = home.balance.freeLeft > 0 || Boolean(home.balance.pass?.left);
  const price = home.offer ? pesos(home.offer.amountInCents) : "";
  const other = canMore ? "Adaptarlo a otra vacante" : home.offer ? `Seguir con el pase: ${price}` : "Ver opciones";
  // «Por habilidades» sin habilidades sale igual a las demás.
  const designs = home.templates.filter((t) => t.id !== "habilidades" || r.cv.skills.length > 0 || t.id === template);
  const buttons = (
    <div className="flex gap-2.5">
      <button type="button" onClick={() => void download("pdf")} disabled={bringing !== null} className={`${r.fit === "no" ? secondary : primary} flex-1`}>{bringing === "pdf" ? <Loader2 size={19} className="animate-spin" aria-hidden="true" /> : <Download size={19} aria-hidden="true" />}Descargar PDF</button>
      <button type="button" onClick={() => void download("docx")} disabled={bringing !== null} className={secondary}>{bringing === "docx" ? <Loader2 size={18} className="animate-spin" aria-hidden="true" /> : <FileText size={18} aria-hidden="true" />}Word</button>
    </div>
  );
  // Quien ya lo descargó ve, ahí mismo, cómo seguir.
  const done = saved && (similar.length > 0 ? (
    <div className="cvs-in mb-2.5 flex items-center justify-between gap-3 lg:mt-4">
      <p className="min-w-0 text-[14px] font-bold leading-snug"><Check size={16} strokeWidth={3} className="mr-1.5 inline text-primary" aria-hidden="true" />Descargado. Hay {similar.length === 1 ? "otra vacante" : `${similar.length} vacantes más`}.</p>
      <a href="#cvs-more" className={`${quiet} shrink-0`}>Verlas</a>
    </div>
  ) : canMore || !home.offer ? (
    <div className="cvs-in mb-2.5 flex flex-wrap items-center justify-between gap-x-3 text-[14px]"><p className="min-w-0 truncate"><Check size={15} strokeWidth={3} className="mr-1.5 inline text-primary" aria-hidden="true" />Descargado</p><button type="button" className={quiet} onClick={() => (canMore ? onAgain() : onPass())}>{other}</button></div>
  ) : (
    <div className="cvs-in mb-3 lg:mt-4">
      <p className="text-[15px] font-bold leading-snug"><Check size={16} strokeWidth={3} className="mr-1.5 inline text-primary" aria-hidden="true" />Descargado. ¿Te postulas a otra vacante?</p>
      <p className="mt-0.5 text-[14px] leading-snug text-muted-foreground">Adapta {home.offer.runs} CV más por {price}. Un solo pago, sin renovación.</p>
      <button type="button" onClick={onPass} className={`${secondary} mt-2 w-full`}>Ver el pase<ArrowRight size={18} aria-hidden="true" /></button>
    </div>
  ));
  const more = (
    <section aria-labelledby="cvs-more" className="mt-8 rounded-lg border-2 border-foreground bg-card p-4">
      <h2 id="cvs-more" className="scroll-mt-6 text-[22px] font-bold leading-tight tracking-tight">{similar.length ? `Vacantes de ${tradeOf(r.fit === "yes" ? role : r.cv.experience.find((e) => e.kind !== "project" && e.role)?.role ?? role)} para ti` : "¿Vas por otra vacante?"}</h2>
      <p className="mt-1 text-[15px] leading-snug text-muted-foreground">{r.fit === "no" ? "Busca una que pida lo que ya sabes hacer y te lo adapto." : "Este CV es para una sola vacante. Cada empresa pide algo distinto."}{!canMore && home.offer && ` El pase trae ${home.offer.runs} CV para usar en ${home.offer.days} días. Un solo pago, sin renovación.`}</p>
      {similar.length > 0 && <ul className="mt-3 divide-y divide-border border-y border-border">{similar.map((j) => (
        <li key={j.id} className="flex items-center gap-3 py-2.5">
          <a href={`/empleos/${j.id}`} target="_blank" rel="noopener" className="min-h-11 min-w-0 flex-1 content-center rounded-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-foreground"><span className="line-clamp-2 text-[15px] font-bold leading-tight">{j.title}</span><span className="block truncate text-[13px] text-muted-foreground">{[j.company, j.location].filter(Boolean).join(", ")}</span></a>
          <button type="button" onClick={() => onAgain(`https://buscotrabajo.co/empleos/${j.id}`)} aria-label={`Adaptar mi CV a ${j.title}`} className="min-h-11 shrink-0 rounded-md border-2 border-foreground bg-card px-3 text-[14px] font-semibold hover:bg-secondary focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground">Adaptar</button>
        </li>
      ))}</ul>}
      <button type="button" onClick={() => (canMore ? onAgain() : onPass())} className={`${secondary} mt-4 w-full sm:w-auto`}>{other}<ArrowRight size={18} aria-hidden="true" /></button>
    </section>
  );
  return (
    <div className="mx-auto max-w-[1180px] px-5 pb-32 pt-6 lg:grid lg:grid-cols-[minmax(0,600px)_minmax(0,1fr)] lg:items-start lg:gap-16 lg:px-8 lg:pb-20 lg:pt-10">
      <div className="lg:col-start-2" aria-busy={!laid}>
        <h1 className="cvs-in text-[30px] font-bold leading-[1.06] tracking-tight sm:text-[40px]">{head}</h1>
        <p className="cvs-in mt-3 text-[16px] leading-snug text-muted-foreground">{tail}</p>
        {r.fit !== "no" && <Tally run={run} />}
        {r.fit !== "no" && <FirstLook run={run} />}
        {laid && <button type="button" onClick={() => setZoom(0)} className={`${quiet} lg:hidden`}><Maximize2 size={16} aria-hidden="true" />Ver la hoja completa</button>}
        <Confirm run={run} items={doubts} onRun={onRun} onTell={setHave} />
        {(asks.length > 0 || empty >= 0) && (
          <section aria-label="Lo que más pesa" className="cvs-in mt-3 rounded-lg border-2 border-foreground bg-card px-4 py-3">
            <p className="text-[15px] font-bold">{asks.length ? "¿Has hecho algo de esto?" : "Falta contar un trabajo"}</p>
            <div className="mt-2 flex flex-wrap gap-2">{[...asks.map((x) => ({ ask: x as Ask, label: x.term })), ...(empty >= 0 ? [{ ask: { job: empty }, label: `Qué hacía como ${r.cv.experience[empty].role}` }] : [])].map(({ ask, label }) => <button key={label} type="button" onClick={() => setHave(ask)} className="inline-flex min-h-11 items-center gap-1.5 rounded-md border-2 border-foreground bg-card px-3 text-left text-[14px] font-semibold hover:bg-secondary focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground"><Plus size={14} className="shrink-0" aria-hidden="true" /><span className="inline-block first-letter:uppercase">{label}</span></button>)}</div>
            <p className="mt-2 text-[13px] leading-snug text-muted-foreground">{asks.length ? "Si sí, tócalo y cuéntalo con tus palabras. Es lo que más mejora este CV." : "Quedó sin tareas en tu CV. Cuéntalo con tus palabras y lo agrego."}</p>
          </section>
        )}
        {r.fit === "no" && <div className="cvs-in mt-4 flex flex-wrap gap-2.5">{past && <a href={`/dashboard?search=${encodeURIComponent(past)}`} className={`${primary} text-center`}>Ver vacantes de {past}</a>}<button type="button" onClick={() => (canMore ? onAgain() : onPass())} className={secondary}>{other}<ArrowRight size={18} aria-hidden="true" /></button></div>}
        <div className="mt-6 hidden lg:block">{buttons}</div>
        <div aria-live="polite" className="hidden lg:block">{done}</div>
        {error && <Notice>{error} <button type="button" className="font-semibold underline underline-offset-2" onClick={() => void draw(template)}>Reintentar</button></Notice>}
      </div>

      <div className="mt-6 lg:sticky lg:top-6 lg:col-start-1 lg:row-span-3 lg:row-start-1 lg:mt-0 lg:max-h-[calc(100dvh-3rem)] lg:overflow-y-auto lg:pb-2 lg:pr-2">
        <div className="cvs-land ink-card relative overflow-hidden rounded-sm bg-white">
          {laid && fonts ? (
            <>
              <div className="hidden lg:block">{Array.from({ length: laid.pages }, (_, i) => <div key={i} className={i ? "border-t-2 border-foreground" : ""}><Page laid={laid} page={i} onPiece={setPiece} /></div>)}</div>
              <button type="button" onClick={() => setZoom(0)} aria-label="Ver tu CV en grande" className="block w-full lg:hidden"><Page laid={laid} page={0} /></button>
              <span className="pointer-events-none absolute bottom-2.5 right-2.5 inline-flex items-center gap-1.5 rounded-md bg-foreground px-2.5 py-1.5 text-[13px] font-semibold text-background lg:hidden" aria-hidden="true"><Maximize2 size={14} />{laid.pages > 1 ? `Ver las ${laid.pages} hojas` : "Ver en grande"}</span>
            </>
          ) : <div className="grid aspect-[612/792] place-items-center"><Loader2 size={24} className="animate-spin text-primary" aria-label="Dibujando la hoja" /></div>}
        </div>

      </div>

      <div className="mt-7 lg:col-start-2">
        <h2 className="text-[18px] font-bold">Elige el diseño</h2>
        <ul className="mt-2.5 grid grid-cols-3 gap-2.5 pb-3">
          {designs.map((t) => (
            <li key={t.id}>
              <button type="button" onClick={() => pick(t.id)} aria-pressed={t.id === template} title={t.hint} className={`block w-full rounded-md border-2 p-1 text-left transition-transform active:scale-[0.97] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground ${t.id === template ? "border-primary bg-primary text-primary-foreground" : "border-border-strong bg-card hover:border-foreground"}`}>
                <span className="block aspect-[612/792] overflow-hidden rounded-sm bg-white" aria-hidden="true">{pages[t.id] && <Page laid={pages[t.id]!} page={0} />}</span>
                <span className="mt-1 block min-h-[2.4em] text-[12.5px] font-semibold leading-tight">{t.name}</span>
              </button>
            </li>
          ))}
        </ul>
        <p className="text-[14px] text-muted-foreground"><span className="font-semibold text-foreground">{home.templates.find((t) => t.id === template)?.name}:</span> {(home.templates.find((t) => t.id === template)?.hint ?? "").replace(/^\p{Lu}(?=\p{Ll})/u, (c) => c.toLowerCase())}</p>
        {more}
      </div>

      <div className="mt-10 space-y-12 lg:col-start-2">
        {run.canUndo && <button type="button" onClick={undo} className={`${quiet} -mb-8`}><Undo2 size={16} aria-hidden="true" />Deshacer el último cambio</button>}
        <Honest run={run} above={[...doubts, ...asks].map((x) => x.term)} onHave={setHave} />
        <Changes run={run} onPiece={setPiece} />
        <Chat run={run} onRun={onRun} />
        <section aria-label="Cuándo se borra" className="border-t-2 border-foreground pt-6">
          <p className="text-[13px] leading-snug text-muted-foreground">Descárgalo pronto: tu CV se borra automáticamente el <span className="whitespace-nowrap">{until.replace(/(\d) ([ap])\. ?m\./, "$1\u00a0$2.\u00a0m.")}</span></p>
          <button type="button" onClick={() => setErase(true)} className={quiet}><Trash2 size={15} aria-hidden="true" />Borrar ahora</button>
        </section>
      </div>

      <div className="fixed inset-x-0 bottom-0 z-30 border-t-2 border-foreground bg-background px-4 pb-[calc(0.9rem+env(safe-area-inset-bottom))] pt-3 lg:hidden"><div aria-live="polite">{done}</div>{buttons}</div>
      {zoom !== null && laid && <Zoom run={run} laid={laid} start={zoom} onPiece={setPiece} onClose={() => setZoom(null)} />}
      {piece && <PieceSheet key={piece} run={run} id={piece} onSaved={onRun} onClose={() => setPiece(null)} />}
      {have && <HaveIt key={"term" in have ? have.term : have.job} run={run} ask={have} onSaved={onRun} onClose={() => setHave(null)} />}
      {erase && (
        <Dialog label="¿Borrar este CV?" onClose={() => setErase(false)}>
          <p className="text-[15px]">Se borra ya de nuestros servidores y no se puede recuperar.</p>
          <div className="mt-4 flex gap-2.5"><button type="button" autoFocus onClick={() => setErase(false)} className={`${secondary} flex-1`}>Conservar</button><button type="button" onClick={() => void api.remove(run.id).then(onGone).catch((e: ApiError) => { setErase(false); setError(e.message); })} className={`${secondary} flex-1 border-destructive text-destructive`}>Borrar</button></div>
        </Dialog>
      )}
    </div>
  );
}
