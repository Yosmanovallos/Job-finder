import { useEffect, useRef, useState } from "react";
import { ArrowRight, Check, ClipboardPaste, ExternalLink, FileText, Link2, Loader2, Upload } from "lucide-react";
import { api, ApiError, type Home, type JobDraft, type Reading } from "./api.js";
import { Demo } from "./Demo.js";
import { field, Notice, primary, quiet, secondary } from "./Sheet.js";

/** La primera línea con texto hace de título. */
const titleOf = (text: string) => (text.split("\n").find((l) => l.trim().length > 3)?.trim() ?? "").slice(0, 90);

export interface Draft {
  job: JobDraft | null;
  cv: string;
  file: string;
  /** Qué se leyó del archivo y si quedaron páginas sin leer. */
  read?: { who: Reading; note: string };
}
const KEY = "bt-cv-draft";
/** Solo en esta pestaña: sobrevive a una recarga y se va al cerrarla. */
export const loadDraft = (): Draft => {
  try {
    return { job: null, cv: "", file: "", ...JSON.parse(sessionStorage.getItem(KEY) ?? "{}") };
  } catch {
    return { job: null, cv: "", file: "" };
  }
};
export const saveDraft = (d: Draft | null) => {
  try {
    if (d) sessionStorage.setItem(KEY, JSON.stringify(d));
    else sessionStorage.removeItem(KEY);
  } catch {
    /* sin espacio o en modo privado: se pierde al recargar, nada más */
  }
};

const MAX_FILE = 5 * 1024 * 1024;
const isUrl = (text: string) => /^(https?:\/\/)?[\w-]+(\.[\w-]+)+(\/|\?|$)/i.test(text.trim()) && !/\s/.test(text.trim());

type JobState = { at: "empty" | "reading" } | { at: "paste"; why: string; url: string; alike?: { id: string; title: string; company: string | null; location: string | null }[] };
type FileState = { at: "empty" | "reading"; name?: string; error?: string } | { at: "paste" };

const Tile = ({ done, icon: Icon, title, detail, action, onAction }: { done: boolean; icon: typeof Check; title: string; detail: string; action: string; onAction: () => void }) => (
  <div className="cvs-in flex min-h-[72px] items-center gap-3 rounded-lg border-2 border-foreground bg-card px-3.5 py-3">
    <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-md border-2 border-foreground ${done ? "bg-primary text-primary-foreground" : "bg-secondary"}`}>{done ? <Check size={20} strokeWidth={3} aria-hidden="true" /> : <Icon size={18} className="animate-spin" aria-hidden="true" />}</span>
    <span className="min-w-0 flex-1" role="status">
      <span className="line-clamp-2 text-[15px] font-bold leading-tight">{title}</span>
      <span className="block truncate text-[13px] text-muted-foreground">{detail}</span>
    </span>
    <button type="button" onClick={onAction} className="min-h-11 shrink-0 px-1 text-[14px] font-semibold underline underline-offset-4">{action}</button>
  </div>
);

/** Nombre, correo y teléfono, como se leyeron: si algo salió mal, se ve aquí y no en el CV terminado. */
const Seen = ({ read: { who, note }, onFix }: { read: NonNullable<Draft["read"]>; onFix: () => void }) => {
  const lost = [!who.name && "tu nombre", !who.email && "tu correo", !who.phone && "tu teléfono"].filter(Boolean);
  const unseen = lost.length === 3 ? `${lost[0]}, ${lost[1]} ni ${lost[2]}` : lost.join(" ni ");
  return (
    <div className="mt-2 text-[14px] leading-snug">
      {note && <p className="mb-1.5 rounded-md bg-accent px-3 py-2 font-semibold text-accent-foreground" role="status">{note}</p>}
      <p className="text-muted-foreground">
        {[who.name, who.email, who.phone].filter(Boolean).map((x) => <span key={x} className="block break-words">{x}</span>)}
      </p>
      {lost.length > 0 && <p className="font-semibold">No vi {unseen}. Si está en tu archivo, agrégalo.</p>}
      <button type="button" onClick={onFix} className="min-h-11 font-semibold underline underline-offset-4">Corregir el texto</button>
    </div>
  );
};

export function Start({ home, draft, setDraft, onStart, busy, error, link, onPrivacy }: { home: Home; draft: Draft; setDraft: (d: Draft | ((d: Draft) => Draft)) => void; onStart: (d: Draft) => void; busy: boolean; error: string; link: string; onPrivacy: () => void }) {
  const [url, setUrl] = useState(link);
  const [job, setJob] = useState<JobState>({ at: "empty" });
  const [file, setFile] = useState<FileState>({ at: "empty" });
  const [jobText, setJobText] = useState("");
  const [cvText, setCvText] = useState("");
  const [say, setSay] = useState<{ where: "job" | "cv"; text: string } | null>(null);
  const [armed, setArmed] = useState(false);
  const [over, setOver] = useState(false);
  const turn = useRef(0);
  const fileTurn = useRef(0);
  const linkBox = useRef<HTMLInputElement>(null);
  const jobBox = useRef<HTMLTextAreaElement>(null);
  const cvBox = useRef<HTMLTextAreaElement>(null);
  const picker = useRef<HTMLInputElement>(null);

  const readLink = async (value: string) => {
    const mine = ++turn.current;
    setSay(null);
    setJob({ at: "reading" });
    try {
      const r = await api.readJob(value.trim());
      if (mine !== turn.current) return;
      if (r.ok) {
        setDraft((d) => ({ ...d, job: { title: r.job.title, company: r.job.company ?? "", text: r.job.text, url: r.job.url } }));
        setJob({ at: "empty" });
      } else {
        setArmed(false);
        setJob({ at: "paste", why: r.message, url: /^https?:/i.test(value) ? value.trim() : `https://${value.trim()}`, alike: r.alike });
      }
    } catch (e) {
      if (mine !== turn.current) return;
      setArmed(false);
      setJob({ at: "empty" });
      setSay({ where: "job", text: (e as ApiError).message });
    }
  };
  const typed = (value: string) => {
    // Pegó la vacante entera en vez del link: también sirve.
    if (value.length > 200 && /\s/.test(value.trim())) {
      setJobText(value);
      setJob({ at: "paste", why: "", url: "" });
      return;
    }
    setUrl(value);
    setSay(null);
  };
  const readFile = async (f: File | undefined) => {
    if (!f) return;
    setSay(null);
    if (f.size > MAX_FILE) return setSay({ where: "cv", text: "El archivo pesa más de 5 MB. Sube uno más liviano o pega el texto." });
    const mine = ++fileTurn.current;
    setFile({ at: "reading", name: f.name });
    try {
      const r = await api.readFile(f);
      if (mine !== fileTurn.current) return;
      const partial = r.pages && r.pagesRead && r.pages > r.pagesRead ? `Leí las primeras ${r.pagesRead} páginas de ${r.pages}. Lo demás no entra en este CV.` : r.truncated ? "Tu archivo es muy largo: leí solo el comienzo." : "";
      const photos = r.photoPages ?? [];
      const photo = photos.length ? `${photos.length > 1 ? `Las páginas ${photos.slice(0, -1).join(", ")} y ${photos[photos.length - 1]} son fotos y no pude leer lo que dicen` : `La página ${photos[0]} es una foto y no pude leer lo que dice`}. Si falta algo importante, agrégalo al texto.` : "";
      const note = [partial, photo].filter(Boolean).join(" ");
      if (r.read.doubt) {
        // La lectura salió rara: la persona la ve antes de gastar un CV. El botón sigue siendo el mismo.
        setArmed(false);
        setCvText(r.text);
        setFile({ at: "paste" });
        setSay({ where: "cv", text: `Revisa que «${f.name}» se leyó bien. Corrige aquí lo que veas raro.${note ? ` ${note}` : ""}` });
        return;
      }
      setDraft((d) => ({ ...d, cv: r.text, file: f.name, read: { who: r.read, note } }));
      setFile({ at: "empty" });
    } catch (e) {
      if (mine !== fileTurn.current) return;
      setArmed(false);
      // La salida queda abierta: pegar el texto, o subir otro archivo.
      setFile({ at: "paste" });
      setSay({ where: "cv", text: `${(e as ApiError).message} El archivo era «${f.name}».` });
    } finally {
      if (picker.current) picker.current.value = "";
    }
  };

  useEffect(() => {
    if (link && !draft.job) void readLink(link);
  }, []);

  const ready = (d: Draft) => Boolean(d.job && d.cv);
  // Tocó el botón mientras algo se leía: arranca apenas termine, sin tocar otra vez.
  useEffect(() => {
    if (armed && ready(draft) && !busy) {
      setArmed(false);
      onStart(draft);
    }
  }, [armed, draft]);

  const go = () => {
    let next = draft;
    if (!next.job && job.at === "paste" && jobText.trim().length >= 80) {
      next = { ...next, job: { title: titleOf(jobText), company: "", text: jobText, url: job.url || null } };
    }
    if (!next.cv && file.at === "paste" && cvText.trim().length >= 60) next = { ...next, cv: cvText, file: "Texto pegado", read: undefined };
    if (next !== draft) setDraft(next);
    if (ready(next)) return onStart(next);
    const reading = job.at === "reading" || file.at === "reading";
    if (!next.job && job.at !== "reading") {
      if (job.at === "paste") {
        setSay({ where: "job", text: jobText.trim() ? "Falta texto. Copia también las funciones y los requisitos." : "Pega aquí el texto de la vacante." });
        return jobBox.current?.focus();
      }
      if (isUrl(url)) {
        void readLink(url);
        if (next.cv || file.at === "reading") setArmed(true);
        else setSay({ where: "cv", text: "Sube tu CV para empezar." });
        return;
      }
      setSay({ where: "job", text: url.trim() ? "Ese link no está completo. Cópialo otra vez desde el navegador." : "Pega el link de la vacante." });
      return linkBox.current?.focus();
    }
    if (!next.cv && file.at !== "reading") {
      setSay({ where: "cv", text: file.at === "paste" ? "Falta texto. Pega tu CV completo." : "Sube tu CV para empezar." });
      return file.at === "paste" ? cvBox.current?.focus() : picker.current?.focus();
    }
    if (reading) setArmed(true);
  };
  const paste = async () => {
    try {
      const text = await navigator.clipboard.readText();
      typed(text);
      if (isUrl(text)) void readLink(text);
      else linkBox.current?.focus();
    } catch {
      linkBox.current?.focus();
    }
  };

  const { freeLeft, pass } = home.balance;
  const left = pass?.left ? `Te quedan ${pass.left} CV de tu pase.` : freeLeft > 0 ? (freeLeft === 1 ? "Tu primer CV es gratis. No pide cuenta ni tarjeta." : `Tienes ${freeLeft} CV gratis. No pide cuenta ni tarjeta.`) : "Ya usaste tu CV gratis.";
  return (
    <div className="mx-auto max-w-[1180px] px-5 pb-16 pt-6 lg:grid lg:grid-cols-[minmax(0,480px)_minmax(0,1fr)] lg:items-center lg:gap-20 lg:px-8 lg:pt-14">
      <div>
        <h1 className="text-[34px] font-bold leading-[1.04] tracking-tight sm:text-[46px]">Tu CV, con las palabras de esta vacante</h1>
        <p className="mt-3 text-[16px] leading-snug text-muted-foreground">Pega el link, sube tu hoja de vida y mira cómo lo reescribo con lo que ya hiciste. Sin inventar nada.</p>

        <form className="mt-6" onSubmit={(e) => { e.preventDefault(); go(); }}>
          <label htmlFor="cvs-link" className="mb-1.5 block font-heading text-[16px] font-bold">La vacante</label>
          {draft.job ? (
            <Tile done icon={Link2} title={draft.job.title || "Vacante lista"} detail={draft.job.company || "Texto completo leído"} action="Cambiar" onAction={() => { setDraft((d) => ({ ...d, job: null })); setJob({ at: "empty" }); setUrl(""); setJobText(""); }} />
          ) : job.at === "reading" ? (
            <Tile done={false} icon={Loader2} title="Leo la vacante" detail={url.replace(/^https?:\/\/(www\.)?/, "")} action="Cancelar" onAction={() => { turn.current++; setArmed(false); setJob({ at: "empty" }); }} />
          ) : job.at === "paste" ? (
            <div className="cvs-in">
              {job.alike && job.alike.length > 0 && (
                <div className="mb-4">
                  <p className="text-[14px] font-semibold" role="status">No pude abrir ese link, pero encontré esto. ¿Es alguna?</p>
                  <ul className="mt-2 space-y-2">{job.alike.map((a) => <li key={a.id}><button type="button" onClick={() => void readLink(`https://buscotrabajo.co/empleos/${a.id}`)} className="flex min-h-14 w-full items-center justify-between gap-3 rounded-lg border-2 border-foreground bg-card px-3.5 py-2.5 text-left hover:bg-secondary"><span className="min-w-0"><span className="block text-[15px] font-bold leading-tight">{a.title}</span><span className="block truncate text-[13px] text-muted-foreground">{[a.company, a.location].filter(Boolean).join(", ")}</span></span><span className="shrink-0 text-[14px] font-semibold underline underline-offset-4">Es esta</span></button></li>)}</ul>
                </div>
              )}
              {job.why && <p className="mb-2.5 text-[14px] leading-snug" role="status">{job.why}{job.url && <> <a href={job.url} target="_blank" rel="noopener noreferrer nofollow" className="inline-flex items-center gap-1 font-semibold text-primary underline underline-offset-4">Abrir la vacante<ExternalLink size={13} aria-hidden="true" /></a></>}</p>}
              <textarea id="cvs-link" ref={jobBox} autoFocus value={jobText} onBlur={() => jobText.trim().length >= 80 && api.pasted(titleOf(jobText), jobText)} onChange={(e) => { setJobText(e.target.value); setSay(null); }} rows={6} placeholder="Pega aquí el cargo, las funciones y los requisitos" className={field} />
              <button type="button" className={quiet} onClick={() => { setJob({ at: "empty" }); setSay(null); }}>Usar un link</button>
            </div>
          ) : (
            <div>
              <div className="relative">
                <input
                  id="cvs-link" ref={linkBox} type="text" inputMode="url" autoComplete="off" autoCapitalize="none" spellCheck={false} placeholder="https://…" value={url}
                  aria-invalid={say?.where === "job" || undefined} aria-describedby={say?.where === "job" ? "cvs-say" : undefined}
                  onChange={(e) => typed(e.target.value)}
                  onPaste={(e) => { const t = e.clipboardData.getData("text"); if (isUrl(t)) { e.preventDefault(); setUrl(t.trim()); void readLink(t); } else if (t.length > 200) { e.preventDefault(); typed(t); } }}
                  onBlur={() => isUrl(url) && url.length > 14 && job.at === "empty" && void readLink(url)}
                  className={`${field} h-[56px] pr-[104px]`}
                />
                <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => void paste()} className="absolute right-1.5 top-1.5 inline-flex h-11 items-center gap-1.5 rounded-md bg-secondary px-3 text-[14px] font-bold hover:bg-border"><ClipboardPaste size={16} aria-hidden="true" />Pegar</button>
              </div>
              <button type="button" className={quiet} onClick={() => { setJob({ at: "paste", why: "", url: "" }); setSay(null); }}>Pegar el texto de la vacante</button>
            </div>
          )}
          {say?.where === "job" && <div id="cvs-say"><Notice>{say.text}</Notice></div>}

          <p id="cvs-cv" className="mb-1.5 mt-4 font-heading text-[16px] font-bold">Tu CV</p>
          <input ref={picker} id="cvs-file" type="file" aria-labelledby="cvs-cv" accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document" className="peer sr-only" onChange={(e) => void readFile(e.target.files?.[0])} />
          {draft.cv ? (
            <div>
              <Tile done icon={FileText} title={draft.file || "Tu CV"} detail={draft.read?.note ? "Leído en parte" : "Leído completo"} action="Cambiar" onAction={() => { setDraft((d) => ({ ...d, cv: "", file: "", read: undefined })); setFile({ at: "empty" }); setCvText(""); }} />
              {draft.read && <Seen read={draft.read} onFix={() => { setCvText(draft.cv); setDraft((d) => ({ ...d, cv: "", file: "", read: undefined })); setFile({ at: "paste" }); setSay(null); }} />}
            </div>
          ) : file.at === "reading" ? (
            <Tile done={false} icon={Loader2} title="Leo tu CV" detail={file.name ?? ""} action="Cancelar" onAction={() => { fileTurn.current++; setArmed(false); setFile({ at: "empty" }); }} />
          ) : file.at === "paste" ? (
            <div className="cvs-in">
              {say?.where === "cv" && <Notice>{say.text}</Notice>}
              {say?.where === "cv" && <button type="button" className={`${secondary} mb-3 mt-2.5 w-full`} onClick={() => { setSay(null); picker.current?.click(); }}><Upload size={18} aria-hidden="true" />Subir otro archivo</button>}
              <textarea ref={cvBox} autoFocus={say?.where !== "cv"} aria-labelledby="cvs-cv" value={cvText} onChange={(e) => { setCvText(e.target.value); setSay(null); }} rows={7} placeholder={say?.where === "cv" ? "O pega aquí todo tu CV" : "Pega aquí todo tu CV"} className={field} />
              {say?.where !== "cv" && <button type="button" className={quiet} onClick={() => picker.current?.click()}>Subir un archivo</button>}
            </div>
          ) : (
            <div>
              <label
                htmlFor="cvs-file" onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)}
                onDrop={(e) => { e.preventDefault(); setOver(false); void readFile(e.dataTransfer.files[0]); }}
                className={`flex min-h-[84px] cursor-pointer items-center gap-3.5 rounded-lg border-2 border-dashed border-foreground px-4 transition-colors hover:bg-secondary ${over ? "bg-green-soft" : "bg-card"}`}
              >
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-md bg-accent text-accent-foreground"><Upload size={20} aria-hidden="true" /></span>
                <span><span className="block text-[16px] font-bold">Subir PDF o Word</span><span className="block text-[13px] text-muted-foreground">Como lo tengas, aunque esté desordenado</span></span>
              </label>
              <button type="button" className={quiet} onClick={() => { setFile({ at: "paste" }); setSay(null); }}>Pegar el texto de mi CV</button>
            </div>
          )}
          {say?.where === "cv" && (draft.cv || file.at !== "paste") && <Notice>{say.text}</Notice>}

          <button type="submit" disabled={busy || armed} className={`${primary} mt-4 w-full text-[18px]`}>
            {busy || armed ? <><Loader2 size={20} className="animate-spin" aria-hidden="true" />{armed ? "Termino de leer y empiezo" : "Empezando"}</> : <>Adaptar mi CV<ArrowRight size={20} aria-hidden="true" /></>}
          </button>
          {error && <Notice>{error}</Notice>}
          <p className="mt-3 text-[14px] font-semibold">{left}</p>
          <p className="mt-1.5 text-[13px] leading-snug text-muted-foreground">
            Al tocar el botón autorizas que BuscoTrabajo y su proveedor de inteligencia artificial, que está fuera de Colombia, lean tu CV solo para adaptarlo. Se borra automáticamente a las {home.hours} horas, o antes si tú quieres. <button type="button" onClick={onPrivacy} className="font-semibold underline underline-offset-2">Cómo cuidamos tus datos</button>
          </p>
        </form>
      </div>
      <Demo />
    </div>
  );
}
