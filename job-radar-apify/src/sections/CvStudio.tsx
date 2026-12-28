import { useCallback, useEffect, useRef, useState } from "react";
import { Loader2 } from "lucide-react";
import { useAuth } from "../auth/auth-provider.js";
import { PrivacyNote } from "../cv-studio/ui/Privacy.js";
import { api, ApiError, type Home, type RunState } from "../cv-studio/ui/api.js";
import { Live } from "../cv-studio/ui/Live.js";
import { MyPass, PassOffer } from "../cv-studio/ui/Pass.js";
import { Result } from "../cv-studio/ui/Result.js";
import { loadDraft, saveDraft, Start, type Draft } from "../cv-studio/ui/Start.js";
import { Dialog, Notice, primary, quiet, secondary } from "../cv-studio/ui/Sheet.js";
import type { Failure } from "../cv-studio/service/runner.js";
import "../cv-studio/ui/cv-studio.css";

// /adaptar-cv: link + CV + un botón → el agente trabaja a la vista → CV listo.

const UUID = /^#cv=([0-9a-f-]{36})$/;
const FAILED: Record<Failure, string> = {
  cv_unreadable: "No encontré texto en tu CV. Si es una foto o un escaneo, pega el texto.",
  too_long: "Tu CV o la vacante son demasiado largos. Prueba con una versión más corta.",
  busy: "No pude terminar tu CV esta vez. No te conté este intento: toca otra vez el botón.",
  interrupted: "Se interrumpió antes de terminar. No te conté este intento: toca otra vez el botón."
};
type View = { at: "loading" } | { at: "off" } | { at: "down"; message: string } | { at: "start" } | { at: "live"; run: RunState } | { at: "result"; run: RunState };
type Pay = { reference: string; state: "checking" | "approved" | "declined" | "slow" };

export default function CvStudio() {
  const token = useAuth().accessToken ?? undefined;
  const [home, setHome] = useState<Home | null>(null);
  const [view, setView] = useState<View>({ at: "loading" });
  const [draft, keepDraft] = useState<Draft>(loadDraft);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [sheet, setSheet] = useState<"offer" | "pass" | "privacy" | null>(null);
  const [pay, setPay] = useState<Pay | null>(() => {
    const reference = new URLSearchParams(location.search).get("pago");
    return reference ? { reference, state: "checking" } : null;
  });
  const [link, setLink] = useState(() => new URLSearchParams(location.search).get("vacante") ?? "");
  const starting = useRef(false);

  const setDraft = useCallback((d: Draft | ((d: Draft) => Draft)) => keepDraft((old) => {
    const next = typeof d === "function" ? d(old) : d;
    saveDraft(next);
    return next;
  }), []);
  const at = (hash: string) => history.replaceState(history.state, "", `/adaptar-cv${hash}`);
  const refresh = useCallback(async () => {
    const h = await api.home(token);
    setHome(h);
    return h;
  }, [token]);
  const openRun = useCallback(async (id: string) => {
    const run = await api.run(id);
    at(`#cv=${id}`);
    if (run.status === "failed") {
      const last = run.steps?.[run.steps.length - 1]?.e;
      setError(FAILED[last?.type === "failed" ? last.why : "interrupted"]);
      at("");
      setView({ at: "start" });
    } else setView(run.result && run.status === "done" ? { at: "result", run } : { at: "live", run });
  }, []);

  const load = useCallback(async () => {
    setView({ at: "loading" });
    try {
      const h = await refresh();
      const wanted = UUID.exec(location.hash)?.[1] ?? (pay ? undefined : h.runs.find((r) => r.status === "queued" || r.status === "running")?.id);
      if (wanted) {
        try {
          return await openRun(wanted);
        } catch (e) {
          if ((e as ApiError).status !== 404) throw e;
          setError("Ese CV ya no está: los borramos solos por tu privacidad.");
          at("");
        }
      }
      setView({ at: "start" });
    } catch (e) {
      setView((e as ApiError).code === "off" ? { at: "off" } : { at: "down", message: (e as ApiError).message });
    }
  }, [refresh, openRun]);
  useEffect(() => void load(), []);
  // Con sesión iniciada, el pase aparece también en los otros equipos de la cuenta.
  useEffect(() => {
    if (token && home) void refresh().catch(() => undefined);
  }, [token]);

  // Al volver de pagar: se espera el aviso del banco, sin pedir nada a la persona.
  useEffect(() => {
    if (pay?.state !== "checking") return;
    let live = true;
    let tries = 0;
    const ask = async () => {
      try {
        const o = await api.order(pay.reference);
        if (!live) return;
        if (o.status !== "pending") {
          await refresh().catch(() => undefined);
          at("");
          return setPay({ ...pay, state: o.status === "approved" ? "approved" : "declined" });
        }
      } catch (e) {
        if (!live) return;
        if ((e as ApiError).status === 404) {
          at("");
          return setPay(null);
        }
      }
      if (++tries > 20) return setPay({ ...pay, state: "slow" });
      window.setTimeout(() => live && void ask(), Math.min(5_000, 1_200 + tries * 300));
    };
    void ask();
    return () => {
      live = false;
    };
  }, [pay?.state, pay?.reference]);

  const start = async (d: Draft) => {
    if (starting.current || !home || !d.job || !d.cv) return;
    if (!home.balance.freeLeft && !home.balance.pass?.left) return setSheet("offer");
    starting.current = true;
    setBusy(true);
    setError("");
    setPay(null);
    try {
      const { id } = await api.start(d.cv, d.job, home.consent);
      await openRun(id);
      window.scrollTo({ top: 0 });
      void refresh().catch(() => undefined);
    } catch (e) {
      const problem = e as ApiError;
      if (problem.code === "already_running" && typeof problem.body.id === "string") await openRun(problem.body.id).catch(() => setError(problem.message));
      else if (problem.code === "no_runs") {
        await refresh().catch(() => undefined);
        setSheet("offer");
      } else if (problem.code === "consent") location.reload();
      else setError(problem.message);
    } finally {
      starting.current = false;
      setBusy(false);
    }
  };
  const again = (next = "") => {
    setLink(next);
    setDraft((d) => ({ ...d, job: null }));
    setError("");
    at("");
    setView({ at: "start" });
    window.scrollTo({ top: 0 });
  };
  const gone = (message = "") => {
    at("");
    setError(message);
    setView({ at: "start" });
    void refresh().catch(() => undefined);
  };
  const finish = async (id: string) => {
    try {
      await openRun(id);
      void refresh().catch(() => undefined);
    } catch (e) {
      const problem = e as ApiError;
      if (problem.status === 404) gone("Ese CV ya no está: los borramos solos por tu privacidad.");
      // Sin conexión justo al final: se intenta hasta que vuelva.
      else window.setTimeout(() => void finish(id), 2_500);
    }
  };

  const pass = home?.balance.pass;
  const done = home?.runs.filter((r) => r.status === "done") ?? [];
  return (
    <div className="cvs min-h-dvh">
      {view.at !== "live" && (
        <header className="flex h-16 items-center justify-between border-b border-border bg-card px-5 lg:px-8">
          <a href="/" aria-label="BuscoTrabajo, inicio" className="flex min-h-11 items-center"><img src="/BT.png" alt="" width={482} height={59} className="h-6 w-auto" /></a>
          {pass ? <button type="button" onClick={() => setSheet("pass")} className="min-h-11 rounded-md bg-gold-1 px-3 text-[14px] font-bold text-gold-ink">Te quedan {pass.left} CV</button> : home && view.at === "start" && <button type="button" onClick={() => setSheet("offer")} className="min-h-11 text-[14px] font-semibold underline underline-offset-4">Precio</button>}
        </header>
      )}
      {pay && view.at !== "live" && (
        <div className="mx-auto max-w-[1180px] px-5 pt-5 lg:px-8" role="status">
          <div className="ink-card-sm cvs-in rounded-lg bg-card p-4">
            {pay.state === "checking" && <p className="flex items-center gap-2.5 text-[16px] font-semibold"><Loader2 size={18} className="animate-spin" aria-hidden="true" />Confirmo tu pago con el banco</p>}
            {pay.state === "approved" && <p className="text-[16px] font-semibold">Pago aprobado. Ya tienes {pass?.left ?? ""} CV para usar{draft.job && draft.cv ? ": toca el botón y sigo con tu vacante." : "."}</p>}
            {pay.state === "declined" && <><p className="text-[16px] font-semibold">El pago no pasó y no te entregamos el pase.</p><p className="mt-1 text-[14px] text-muted-foreground">Puedes intentar con otro medio. Tu CV y la vacante siguen aquí.</p><button type="button" className={`${secondary} mt-3`} onClick={() => { setPay(null); setSheet("offer"); }}>Intentar otra vez</button></>}
            {pay.state === "slow" && <><p className="text-[16px] font-semibold">El banco todavía no confirma.</p><p className="mt-1 text-[14px] text-muted-foreground">No pagues otra vez. A veces tarda unos minutos.</p><button type="button" className={`${secondary} mt-3`} onClick={() => setPay({ ...pay, state: "checking" })}>Revisar ahora</button></>}
          </div>
        </div>
      )}
      {view.at === "loading" && <div className="grid min-h-[70dvh] place-items-center"><Loader2 size={26} className="animate-spin text-primary" aria-label="Cargando" /></div>}
      {view.at === "off" && <div className="mx-auto max-w-md px-5 py-20 text-center"><h1 className="text-[28px] font-bold">Esta página no está disponible</h1><a href="/dashboard" className={`${primary} mt-6`}>Buscar vacantes</a></div>}
      {view.at === "down" && <div className="mx-auto max-w-md px-5 py-20"><h1 className="text-[28px] font-bold leading-tight">No pude abrir la página</h1><Notice>{view.message}</Notice><button type="button" onClick={() => void load()} className={`${primary} mt-5`}>Intentar otra vez</button></div>}
      {view.at === "start" && home && (
        <>
          <Start home={home} draft={draft} setDraft={setDraft} onStart={(d) => void start(d)} busy={busy} error={error} link={link} onPrivacy={() => setSheet("privacy")} />
          {done.length > 0 && (
            <section className="mx-auto max-w-[1180px] px-5 pb-16 lg:px-8" aria-labelledby="cvs-mine">
              <h2 id="cvs-mine" className="text-[22px] font-bold">Tus CV de hoy</h2>
              <ul className="mt-3 max-w-[480px] divide-y divide-border border-y border-border">{done.map((r) => <li key={r.id}><button type="button" onClick={() => void openRun(r.id).catch((e: ApiError) => setError(e.message))} className="flex min-h-14 w-full items-center justify-between gap-3 py-2.5 text-left hover:bg-secondary"><span className="min-w-0"><span className="block truncate text-[15px] font-bold">{r.title || "CV adaptado"}</span><span className="block truncate text-[13px] text-muted-foreground">{r.company}</span></span><span className="shrink-0 text-[14px] font-semibold underline underline-offset-4">Abrir</span></button></li>)}</ul>
              <button type="button" className={quiet} onClick={() => void api.remove().then(() => { setDraft({ job: null, cv: "", file: "" }); return refresh(); }).catch((e: ApiError) => setError(e.message))}>Borrar todos mis CV</button>
            </section>
          )}
        </>
      )}
      {view.at === "live" && <Live key={view.run.id} run={view.run} startedAt={Date.parse(home?.runs.find((r) => r.id === view.run.id)?.createdAt ?? "") || Date.now()} onReady={() => void finish(view.run.id)} onFailed={(why) => gone(why ? FAILED[why] : "")} onGone={() => gone("Ese CV ya no está.")} onCancel={() => void api.remove(view.run.id).then(() => gone()).catch((e: ApiError) => setError(e.message))} />}
      {view.at === "result" && home && <Result key={view.run.id} run={view.run} home={home} onRun={(run) => setView({ at: "result", run })} onAgain={again} onGone={() => gone("Ese CV ya se borró.")} onPass={() => setSheet("offer")} />}
      {sheet === "privacy" && <PrivacyNote hours={home?.hours ?? 24} onClose={() => setSheet(null)} />}
      {sheet && sheet !== "privacy" && home && (
        <Dialog label={sheet === "pass" ? "Tu pase" : home.balance.freeLeft || pass?.left ? "El pase" : "Sigue con el pase"} onClose={() => setSheet(null)}>
          {sheet === "pass" && pass ? <MyPass balance={home.balance} /> : <PassOffer home={home} onBalance={(balance) => { setHome({ ...home, balance }); setSheet(null); }} />}
        </Dialog>
      )}
      {view.at !== "live" && <footer className="border-t border-border px-5 py-6 text-[13px] text-muted-foreground lg:px-8"><button type="button" onClick={() => setSheet("privacy")} className="mr-5 underline underline-offset-4">Privacidad</button><a href="/legal/terminos" className="mr-5 underline underline-offset-4">Términos</a><a href="/contact" className="underline underline-offset-4">Ayuda</a></footer>}
    </div>
  );
}
