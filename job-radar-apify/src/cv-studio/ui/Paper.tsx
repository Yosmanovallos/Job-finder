import { memo, useEffect, useRef } from "react";
import type { Trace } from "../../cv-tailor/pipeline.js";
import { markTerms } from "./marks.js";
import type { PaperJob, Scene } from "./scene.js";

/** Un texto nuevo: la línea de antes se tacha y se cierra mientras entra la nueva. */
export const Written = memo(function Written({ t, fresh, caret = fresh }: { t: Trace; fresh: boolean; caret?: boolean }) {
  let i = 0;
  const words = (text: string) => (fresh ? text.split(/(?<=\s)/).map((w) => <span key={i} className="cvs-word" style={{ "--i": Math.min(i++, 26) } as React.CSSProperties}>{w}</span>) : text);
  return (
    <span className={fresh ? "cvs-fresh" : undefined}>
      {fresh && t.from.length > 0 && t.how !== "original" && (
        <span className="cvs-was text-[13px]" aria-hidden="true"><span><s>{t.from.map((f) => f.text).join(" / ")}</s></span></span>
      )}
      {markTerms(t.text, t.terms).map((m, k) => (m.term ? <mark key={k} className="cvs-term">{words(m.t)}</mark> : <span key={k}>{words(m.t)}</span>))}
      {caret && <span className="cvs-caret" aria-hidden="true" />}
    </span>
  );
});

function Raw({ l, on }: { l: { id: number; text: string }; on: boolean }) {
  return <p data-line={l.id} data-on={on || undefined} className="cvs-raw py-[3px] text-[14px] leading-snug">{l.text}</p>;
}

function JobBlock({ job, index, scene }: { job: PaperJob; index: number; scene: Scene }) {
  const used = new Set(job.bullets.flatMap((b) => b.from.map((f) => f.line)));
  const left = job.state === "done" ? [] : job.lines.filter((l) => !used.has(l.id) && (!job.uses || job.uses.includes(l.id)));
  const started = job.bullets.length > 0 || job.state === "done";
  return (
    <section className={`mt-5 ${job.state === "writing" ? "cvs-writing" : ""}`} data-job={index} aria-label={job.role || job.company}>
      {started && (
        <div className="cvs-in mb-1.5">
          <h3 className="text-[17px] font-bold leading-tight">{job.role || job.company}</h3>
          {job.role && job.company && <p className="text-[13px] text-muted-foreground">{job.company}</p>}
        </div>
      )}
      {job.bullets.length > 0 && (
        <ul className="space-y-1.5">
          {job.bullets.map((b) => (
            <li key={b.id} data-piece={b.id} className="relative pl-3.5 text-[15px] leading-snug before:absolute before:left-0 before:top-[0.55em] before:h-[5px] before:w-[5px] before:bg-foreground">
              <Written t={b} fresh={scene.fresh === b.id} />
            </li>
          ))}
        </ul>
      )}
      {left.length > 0 && <div className={started ? "mt-1.5" : ""}>{left.map((l) => <Raw key={l.id} l={l} on={scene.line === l.id} />)}</div>}
    </section>
  );
}

/** La hoja viva: empieza con las líneas de la persona, tal cual, y termina con el CV nuevo. */
export function Paper({ scene, reading }: { scene: Scene; reading: boolean }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (box.current) box.current.style.setProperty("--cvs-tall", `${Math.min(box.current.offsetHeight, window.innerHeight * 0.7) - 90}px`);
  }, [reading]);
  const profile = scene.sentences.length > 0 || Boolean(scene.headline);
  const about = new Set(scene.sentences.flatMap((s) => s.from.map((f) => f.line)));
  return (
    <div ref={box} className="cvs-paper ink-card cvs-in overflow-hidden rounded-md px-5 py-6 sm:px-10 sm:py-10">
      {reading && <div className="cvs-sweep" aria-hidden="true" />}
      {scene.name && <h2 className="text-[26px] font-bold leading-tight tracking-tight">{scene.name}</h2>}
      {profile && (
        <div data-piece="headline" className="cvs-in">
          <p className="mt-1 text-[15px] font-semibold text-primary">{scene.headline}</p>
          <p className="mt-3 text-[15px] leading-snug">{scene.sentences.map((s, i) => <span key={s.id}><Written t={s} fresh={scene.fresh === "headline"} caret={scene.fresh === "headline" && i === scene.sentences.length - 1} />{/[.!?]$/.test(s.text) ? " " : ". "}</span>)}</p>
        </div>
      )}
      <div className="mt-2">{scene.top.filter((l) => !(profile && about.has(l.id))).map((l) => <Raw key={l.id} l={l} on={scene.line === l.id} />)}</div>
      {scene.jobs.map((j, i) => <JobBlock key={i} job={j} index={i} scene={scene} />)}
      {scene.rest.length > 0 && <div className="mt-5">{scene.rest.map((l) => <Raw key={l.id} l={l} on={scene.line === l.id} />)}</div>}
    </div>
  );
}
