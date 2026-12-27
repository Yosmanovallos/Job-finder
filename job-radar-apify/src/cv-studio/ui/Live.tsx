import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowDown, Check, Eye, Hand, PenLine, Search, WifiOff } from "lucide-react";
import type { Step } from "../service/runner.js";
import { listen, type JobDraft, type RunState } from "./api.js";
import { markTerms } from "./marks.js";
import { Paper } from "./Paper.js";
import { beatsOf, opening, pace, STEPS, waiting, type Beat, type Dock, type Scene } from "./scene.js";

const settle = (steps: Step[]) => steps.flatMap((s) => beatsOf(s.e)).reduce((s, b) => b.apply(s), opening);

/** Reproduce los pasos reales a un ritmo que se alcanza a leer. Lo ya vivido (al recargar) entra de una. */
function useScene(run: RunState, on: { ready: () => void; gone: () => void }) {
  const [scene, setScene] = useState<Scene>(() => settle(run.steps ?? []));
  const [linked, setLinked] = useState(true);
  const handlers = useRef(on);
  handlers.current = on;
  const shown = useRef(scene);
  shown.current = scene;
  useEffect(() => {
    const line: Beat[] = [];
    let timer = 0;
    let finished = false;
    let live = true;
    let idle = false;
    let turn = 0;
    const next = () => {
      const beat = line.shift();
      if (!beat) {
        timer = 0;
        const wait = finished ? null : waiting(shown.current, turn);
        idle = wait !== null;
        if (wait) {
          turn += 1;
          setScene((s) => wait.apply(s));
          timer = window.setTimeout(next, wait.ms);
        } else if (finished) handlers.current.ready();
        return;
      }
      idle = false;
      // Con la pestaña oculta no hay a quién mostrarle: se pone al día.
      const speed = document.hidden ? 0 : pace([beat, ...line], finished);
      setScene((s) => beat.apply(s));
      timer = window.setTimeout(next, beat.ms * speed);
    };
    const stop = listen(run.id, run.steps?.length ?? 0, {
      step: (s) => {
        if (!live) return;
        line.push(...beatsOf(s.e));
        if (s.e.type === "done") finished = true;
        // Una noticia de verdad no espera a que termine el relleno.
        if (idle) {
          window.clearTimeout(timer);
          idle = false;
          timer = 0;
        }
        if (!timer) next();
      },
      restart: () => {
        line.length = 0;
        setScene(opening);
      },
      link: setLinked,
      gone: () => handlers.current.gone()
    });
    // Al recargar a mitad de la comparación también se ve movimiento.
    if (!timer) next();
    return () => {
      live = false;
      stop();
      window.clearTimeout(timer);
    };
  }, [run.id]);
  return { scene, linked };
}

/** Lleva la vista a lo que se está escribiendo, salvo que la persona esté mirando otra cosa. */
function useFollow(scene: Scene) {
  const [away, setAway] = useState(false);
  useEffect(() => {
    const leave = () => setAway(true);
    const key = (e: KeyboardEvent) => ["ArrowUp", "ArrowDown", "PageUp", "PageDown", "Home", "End", " "].includes(e.key) && setAway(true);
    window.addEventListener("wheel", leave, { passive: true });
    window.addEventListener("touchmove", leave, { passive: true });
    window.addEventListener("keydown", key);
    return () => {
      window.removeEventListener("wheel", leave);
      window.removeEventListener("touchmove", leave);
      window.removeEventListener("keydown", key);
    };
  }, []);
  const target = scene.fresh ? `[data-piece="${scene.fresh}"]` : scene.line !== null ? `[data-line="${scene.line}"]` : "";
  useEffect(() => {
    if (away || !target) return;
    const el = document.querySelector(target);
    if (!el) return;
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const top = el.getBoundingClientRect().top;
    // Solo si quedó fuera de la zona cómoda: la hoja no debe bailar.
    if (top < 150 || top > window.innerHeight * 0.52) window.scrollTo({ top: window.scrollY + top - window.innerHeight * 0.32, behavior: calm ? "auto" : "smooth" });
  }, [target, away]);
  return { away, back: () => setAway(false) };
}

const ICON = { read: Eye, find: Search, write: PenLine, stop: Hand, done: Check };

function DockCard({ dock, scene, seconds, linked, onCancel }: { dock: Dock; scene: Scene; seconds: number; linked: boolean; onCancel: () => void }) {
  const Icon = ICON[dock.tone];
  return (
    <aside className="cvs-dock rounded-t-2xl px-5 pb-[calc(1rem+env(safe-area-inset-bottom))] pt-4 lg:rounded-lg lg:p-6" aria-label="Lo que hace el agente">
      <div className="flex items-center gap-1.5" role="progressbar" aria-label="Avance de tu CV" aria-valuemin={0} aria-valuemax={5} aria-valuenow={scene.phase} aria-valuetext={STEPS[Math.min(scene.phase, 4)]}>
        {STEPS.map((name, i) => (
          <span key={name} className="cvs-seg h-1.5 flex-1 overflow-hidden rounded-full bg-white/20" data-now={i === scene.phase || undefined}>
            <i className={`block h-full rounded-full ${i <= scene.phase ? "bg-accent" : ""}`} style={{ transform: `scaleX(${i < scene.phase ? 1 : 0})` }} />
          </span>
        ))}
      </div>
      <div className="mt-2 flex justify-between font-mono text-[11px] text-white/70">
        <span>{linked ? STEPS[Math.min(scene.phase, 4)] : <span className="inline-flex items-center gap-1.5"><WifiOff size={12} aria-hidden="true" />Sin conexión. Tu CV sigue en marcha.</span>}</span>
        <span aria-hidden="true">{Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")}</span>
      </div>
      <div className="mt-2.5 min-h-[104px]" key={dock.title + (dock.quote ?? "")}>
        <div className="cvs-dock-line flex items-start gap-3">
          <span className={`mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-full ${dock.tone === "stop" ? "cvs-stamp bg-destructive text-white" : dock.tone === "done" ? "bg-primary text-white" : "bg-accent text-accent-foreground"}`}><Icon size={16} strokeWidth={2.5} aria-hidden="true" /></span>
          <p className="font-heading text-[19px] font-bold leading-tight" aria-live={dock.filler ? "off" : "polite"}>{dock.title}</p>
        </div>
        {dock.quote && (
          <div className="cvs-dock-line mt-2 border-l-[3px] border-accent pl-3 lg:ml-10" style={{ animationDelay: "90ms" }}>
            <p className={`text-[14px] leading-snug text-white/90 ${dock.tone === "stop" ? "line-through decoration-destructive decoration-2" : ""}`}>{dock.quote}</p>
            {dock.tone !== "stop" && <p className="mt-0.5 font-mono text-[10.5px] text-white/60">De tu CV</p>}
          </div>
        )}
        {dock.note && <p className="cvs-dock-line mt-2 text-[14px] leading-snug text-white/75 lg:ml-10">{dock.note}</p>}
      </div>
      <button type="button" onClick={onCancel} className="-mb-2 min-h-11 text-[13px] font-semibold text-white/80 underline underline-offset-4 lg:hidden">Cancelar y borrar</button>
    </aside>
  );
}

const STATE = { new: "por revisar", yes: "está en tu CV", near: "hay algo cercano", no: "no está en tu CV", ask: "confírmalo tú" };
export function Needs({ needs }: { needs: Scene["needs"] }) {
  const rail = useRef<HTMLUListElement>(null);
  const last = needs.filter((n) => n.state !== "new").length;
  useEffect(() => {
    // En celular la fila se desliza hasta el requisito que se acaba de resolver.
    const el = rail.current;
    const changed = el?.querySelector<HTMLElement>("[data-last]");
    if (el && changed && el.scrollWidth > el.clientWidth) el.scrollTo({ left: changed.offsetLeft - 20, behavior: "smooth" });
  }, [last]);
  const order = needs.filter((n) => n.state !== "new");
  return (
    <ul ref={rail} tabIndex={0} aria-label="Lo que pide la vacante" className="cvs-rail relative flex gap-2 overflow-x-auto px-5 py-1 [scrollbar-width:none] lg:flex-wrap lg:overflow-visible lg:px-0">
      {needs.map((n, i) => (
        <li key={n.term} data-state={n.state} data-last={n === order[order.length - 1] || undefined} style={{ animationDelay: `${i * 55}ms` }} className={`cvs-need flex shrink-0 items-center lg:max-w-full lg:shrink gap-1.5 rounded-md px-2.5 py-1 text-[13px] font-semibold ${n.state === "yes" || n.state === "near" ? "cvs-pop" : ""}`}>
          {n.state === "yes" && <Check size={13} strokeWidth={3} className="shrink-0" aria-hidden="true" />}
          <span className="inline-block first-letter:uppercase">{n.term}</span>
          <span className="sr-only">: {STATE[n.state]}</span>
        </li>
      ))}
    </ul>
  );
}

/** Al terminar de comparar, en celular la fila se resume: si no, solo se ven los últimos puntos, casi siempre los que faltan. */
function Counts({ needs }: { needs: Scene["needs"] }) {
  const of = (...states: string[]) => needs.filter((n) => states.includes(n.state)).length;
  const rows = [{ n: of("yes"), say: of("yes") === 1 ? "coincide" : "coinciden", state: "yes" }, { n: of("near", "ask"), say: "por confirmar", state: "near" }, { n: of("no"), say: of("no") === 1 ? "no aparece" : "no aparecen", state: "no" }].filter((x) => x.n > 0);
  return <p className="flex flex-wrap gap-2 px-5 py-1">{rows.map((x) => <span key={x.state} data-state={x.state} className="cvs-need rounded-md px-2.5 py-1 text-[13px] font-semibold">{x.n} {x.say}</span>)}</p>;
}

/** Mientras llega la primera lectura, se ve el texto real de la vacante. */
function JobSheet({ job, terms }: { job: JobDraft; terms: string[] }) {
  return (
    <div className="cvs-paper ink-card cvs-in relative overflow-hidden rounded-md px-5 py-6 sm:px-10" style={{ "--cvs-tall": "300px" } as React.CSSProperties}>
      <div className="cvs-sweep" aria-hidden="true" />
      <p className="font-mono text-[11px] text-muted-foreground">La vacante</p>
      <h2 className="mt-1 text-[22px] font-bold leading-tight">{job.title}</h2>
      {job.company && <p className="text-[14px] text-muted-foreground">{job.company}</p>}
      <p className="mt-3 max-h-[300px] overflow-hidden whitespace-pre-line text-[14px] leading-relaxed text-muted-foreground cvs-fresh">
        {markTerms(job.text.slice(0, 1400), terms).map((m, i) => (m.term ? <mark key={i} className="cvs-term text-foreground">{m.t}</mark> : m.t))}
      </p>
    </div>
  );
}

export function Live({ run, startedAt, onReady, onFailed, onGone, onCancel }: { run: RunState; startedAt: number; onReady: () => void; onFailed: (why: Scene["failed"]) => void; onGone: () => void; onCancel: () => void }) {
  const { scene, linked } = useScene(run, { ready: onReady, gone: onGone });
  const { away, back } = useFollow(scene);
  const [seconds, setSeconds] = useState(() => Math.max(0, Math.round((Date.now() - startedAt) / 1000)));
  useEffect(() => {
    const t = window.setInterval(() => setSeconds(Math.max(0, Math.round((Date.now() - startedAt) / 1000))), 1000);
    return () => window.clearInterval(t);
  }, [startedAt]);
  useEffect(() => {
    if (scene.failed) onFailed(scene.failed);
  }, [scene.failed]);
  const terms = useMemo(() => scene.needs.map((n) => n.term), [scene.needs]);
  const title = scene.title || run.job.title;
  const compared = scene.phase >= 3 && scene.needs.every((n) => n.state !== "new");
  return (
    <div className="mx-auto max-w-[1240px] pb-[290px] lg:grid lg:grid-cols-[270px_minmax(0,1fr)_330px] lg:items-start lg:gap-10 lg:px-8 lg:pb-20 lg:pt-8">
      <header className="sticky top-0 z-20 border-b-2 border-foreground bg-background pb-2.5 pt-3 lg:top-8 lg:border-0 lg:bg-transparent lg:p-0">
        <div className="px-5 lg:px-0">
          <h1 className="line-clamp-2 text-[19px] font-bold leading-tight lg:text-[24px]">{title}</h1>
          {(scene.company || run.job.company) && <p className="truncate text-[13px] text-muted-foreground">{scene.company || run.job.company}</p>}
        </div>
        <div className="mt-2 min-h-[38px]">{scene.needs.length > 0 && (compared ? <><div className="lg:hidden"><Counts needs={scene.needs} /></div><div className="hidden lg:block"><Needs needs={scene.needs} /></div></> : <Needs needs={scene.needs} />)}</div>
        <button type="button" onClick={onCancel} className="mt-6 hidden text-[13px] font-semibold text-muted-foreground underline underline-offset-4 hover:text-foreground lg:inline">Cancelar y borrar</button>
      </header>
      <div className="px-4 pt-4 lg:p-0">
        {scene.name || scene.jobs.length ? <Paper scene={scene} reading={scene.phase < 3 && scene.line === null} /> : <JobSheet job={run.job} terms={terms} />}
      </div>
      <div className="fixed inset-x-0 bottom-0 z-30 lg:sticky lg:top-8">
        {away && scene.phase === 3 && (
          <button type="button" onClick={back} className="cvs-in ink-card-sm mx-auto mb-3 flex min-h-11 items-center gap-1.5 rounded-full bg-card px-4 text-[13px] font-semibold"><ArrowDown size={15} aria-hidden="true" />Seguir lo que escribe</button>
        )}
        <DockCard dock={scene.dock} scene={scene} seconds={seconds} linked={linked} onCancel={onCancel} />
      </div>
    </div>
  );
}
