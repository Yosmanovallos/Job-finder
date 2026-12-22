import { useState, type FormEvent, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { ArrowUpRight, Building2, Check, Copy, KeyRound, LineChart, Play, RefreshCw, Trash2, BriefcaseBusiness } from "lucide-react";

// /cuenta#api: what a registered user sees and does with the partner API.
// Data and actions come from /api/me/api (src/partner-api/self-service.ts).
// No prices here (owner decision): a bigger plan starts with a message.

interface Limits {
  jobs_per_period: number;
  requests_per_day: number;
  requests_per_second: number;
  max_keys: number;
  exports_per_day: number;
}
interface Plan extends Limits {
  id: string;
  label: string;
  period: "month" | "trial";
  freshness: "daily" | "every_refresh";
  duration_days: number | null;
}
interface Token {
  id: number;
  label: string;
  hint: string;
  created_at: string;
  expires_at: string | null;
  revoked_at: string | null;
  last_used_on: string | null;
}
export interface ApiOverview {
  enabled: true;
  base_path: string;
  docs_path: string;
  openapi_path: string;
  contact: string;
  test_key: string;
  plans: Plan[];
  account: {
    plan: string;
    status: "active" | "suspended" | "expired";
    ends_at: string | null;
    limits: Limits;
    usage: { vacancies: number; requests_today: number };
    keys: Token[];
  } | null;
}

const numberFmt = new Intl.NumberFormat("es-CO");
const dateFmt = new Intl.DateTimeFormat("es-CO", { day: "numeric", month: "short", year: "numeric", timeZone: "America/Bogota" });
const day = (iso: string) => dateFmt.format(new Date(iso));

const TABS = [
  { id: "resumen", label: "Resumen" },
  { id: "tokens", label: "Tokens" },
  { id: "probar", label: "Probar" },
  { id: "planes", label: "Planes" }
] as const;
type Tab = (typeof TABS)[number]["id"];

const CONTENTS = [
  { Icon: BriefcaseBusiness, title: "Vacantes", text: "Cargo, empresa, ciudad, salario si se publica, portal y enlace original." },
  { Icon: Building2, title: "Empresas", text: "Vacantes abiertas, ciudades, portal oficial de empleo y reputación." },
  { Icon: LineChart, title: "Mercado", text: "Totales por ciudad y cargo, y salarios publicados." },
  { Icon: RefreshCw, title: "Cambios", text: "Solo lo nuevo, lo modificado y lo cerrado desde tu última consulta." }
];

const EXAMPLES = [
  { label: "Vacantes en Bogotá", path: "/jobs?city=Bogotá&limit=2" },
  { label: "Vacantes con salario", path: "/jobs?has_salary=true&limit=2" },
  { label: "Empresas", path: "/companies?limit=2" },
  { label: "Salarios publicados", path: "/market/salaries?country=CO" },
  { label: "Tu consumo", path: "/usage" }
];

const primary =
  "ink-card-sm ink-lift inline-flex h-11 items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-gold-2 px-4 text-sm font-bold text-[#2a1d06] no-underline disabled:opacity-60";
const secondary =
  "inline-flex h-10 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border-2 border-foreground bg-white px-3 text-sm font-bold text-foreground no-underline hover:bg-[#fbfaf6] disabled:opacity-60";
const field = "mt-1 w-full rounded-xl border-2 border-foreground bg-[#fbfaf6] px-3 text-base focus:outline-none focus:ring-4 focus:ring-gold-1/60";
const heading = "font-heading text-lg font-bold tracking-[-0.02em] text-foreground";
const soft = "text-sm text-[#3d413e]";
const box = "rounded-xl border-2 border-foreground/10 p-4";

function CopyButton({ text, label = "Copiar" }: { text: string; label?: string }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2_000);
    } catch {
      // The text stays selectable on screen.
    }
  };
  return (
    <button type="button" onClick={copy} className={secondary}>
      {copied ? <Check className="h-4 w-4" aria-hidden="true" /> : <Copy className="h-4 w-4" aria-hidden="true" />}
      <span aria-live="polite">{copied ? "Copiado" : label}</span>
    </button>
  );
}

function Code({ children }: { children: string }) {
  return (
    <pre tabIndex={0} aria-label="Código" className="max-h-[420px] overflow-auto rounded-xl bg-foreground p-4 font-mono text-[12.5px] leading-relaxed text-white">
      <code>{children}</code>
    </pre>
  );
}

function Meter({ label, used, limit, note }: { label: string; used: number; limit: number; note: string }) {
  const share = limit > 0 ? Math.min(100, (used / limit) * 100) : 0;
  return (
    <div className={box}>
      <p className="text-sm font-semibold text-foreground">{label}</p>
      <p className="mt-1 text-foreground">
        <span className="font-heading text-2xl font-bold tabular-nums">{numberFmt.format(used)}</span>
        <span className="text-sm text-[#3d413e]"> de {numberFmt.format(limit)}</span>
      </p>
      <div role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={limit} aria-valuenow={Math.min(used, limit)} className="mt-2 h-2.5 overflow-hidden rounded-full bg-[#e9ebe7]">
        <div className={`h-full rounded-full ${share >= 90 ? "bg-destructive" : "bg-primary"}`} style={{ width: `${share}%` }} />
      </div>
      <p className="mt-2 text-xs text-[#3d413e]">{note}</p>
    </div>
  );
}

const STATUS = {
  active: { label: "Activo", className: "bg-green-soft text-primary" },
  expired: { label: "Terminado", className: "bg-[#f1f2f0] text-foreground" },
  suspended: { label: "Suspendido", className: "bg-destructive/10 text-destructive" }
} as const;

export default function AccountApi({
  data,
  accessToken,
  reload,
  panelHeader,
  panelTitle
}: {
  data: ApiOverview;
  accessToken: string | null;
  reload: () => Promise<void>;
  panelHeader: string;
  panelTitle: string;
}) {
  const [tab, setTab] = useState<Tab>("resumen");
  const [newToken, setNewToken] = useState<string | null>(null);
  const [wanted, setWanted] = useState("");
  const { account } = data;
  const trial = data.plans.find((plan) => plan.id === "prueba")!;
  const plan = account ? data.plans.find((item) => item.id === account.plan) : undefined;

  const act = async (body: Record<string, unknown>): Promise<{ key?: string; error?: string }> => {
    try {
      const res = await fetch("/api/me/api", {
        method: "POST",
        headers: { Authorization: `Bearer ${accessToken}`, "Content-Type": "application/json" },
        body: JSON.stringify(body)
      });
      const result = (await res.json().catch(() => ({}))) as { key?: string; error?: string };
      if (!res.ok) return { error: result.error ?? "No se pudo completar. Inténtalo de nuevo." };
      return result;
    } catch {
      return { error: "No se pudo completar. Revisa tu conexión." };
    }
  };

  const askFor = (planId: string) => {
    setWanted(planId);
    setTab("planes");
    window.setTimeout(() => document.getElementById("api-contacto")?.scrollIntoView({ block: "start" }), 0);
  };

  return (
    <section aria-labelledby="api-title" className="ink-card-sm rounded-2xl bg-white">
      <header className={`${panelHeader} flex flex-wrap items-center justify-between gap-3`}>
        <div>
          <h1 id="api-title" className={panelTitle}>API</h1>
          <p className={soft}>Usa las vacantes y empresas de BuscoTrabajo en tu propio sistema.</p>
        </div>
        <a href={data.docs_path} target="_blank" rel="noopener" className={secondary}>
          Documentación <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
        </a>
      </header>

      <div className="overflow-x-auto overflow-y-hidden border-b-2 border-foreground/10 px-2 md:px-4">
        <div role="tablist" aria-label="Secciones de la API" className="flex">
          {TABS.map((item, index) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              id={`api-tab-${item.id}`}
              aria-selected={tab === item.id}
              aria-controls="api-panel"
              tabIndex={tab === item.id ? 0 : -1}
              onClick={() => setTab(item.id)}
              onKeyDown={(event) => {
                const step = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
                if (!step) return;
                const next = TABS[(index + step + TABS.length) % TABS.length]!;
                setTab(next.id);
                document.getElementById(`api-tab-${next.id}`)?.focus();
              }}
              className={`h-12 whitespace-nowrap border-b-4 px-3 text-sm font-bold ${
                tab === item.id ? "border-primary text-foreground" : "border-transparent text-[#3d413e] hover:text-foreground"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      <div id="api-panel" role="tabpanel" aria-labelledby={`api-tab-${tab}`} className="space-y-6 p-4 md:p-5">
        {tab === "resumen" && (
          <>
            {!account ? (
              <div className="rounded-xl bg-green-soft p-4 md:p-5">
                <h2 className={heading}>Pruébala gratis {trial.duration_days} días</h2>
                <p className="mt-1 max-w-xl text-sm text-foreground">
                  Hasta {numberFmt.format(trial.jobs_per_period)} vacantes reales y {numberFmt.format(trial.requests_per_day)} consultas al día. Sin tarjeta. Empieza cuando creas tu token.
                </p>
                <button type="button" onClick={() => setTab("tokens")} className={`${primary} mt-4`}>
                  <KeyRound className="h-4 w-4" aria-hidden="true" /> Crear mi token
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <h2 className={heading}>Plan {plan?.label ?? account.plan}</h2>
                  <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${STATUS[account.status].className}`}>{STATUS[account.status].label}</span>
                  {account.ends_at && <span className={soft}>{account.status === "expired" ? "Terminó" : "Hasta"} el {day(account.ends_at)}</span>}
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <Meter
                    label={plan?.period === "trial" ? "Vacantes de la prueba" : "Vacantes este mes"}
                    used={account.usage.vacancies}
                    limit={account.limits.jobs_per_period}
                    note="Una vacante repetida cuenta una sola vez."
                  />
                  <Meter label="Consultas hoy" used={account.usage.requests_today} limit={account.limits.requests_per_day} note="Puede tardar un minuto en actualizarse." />
                </div>
                {account.status !== "active" ? (
                  <button type="button" onClick={() => askFor("")} className={primary}>Escribirnos para continuar</button>
                ) : (
                  <button type="button" onClick={() => setTab("planes")} className={secondary}>Necesito más</button>
                )}
              </div>
            )}

            <div>
              <h2 className={heading}>Qué puedes consultar</h2>
              <ul className="mt-3 grid gap-3 sm:grid-cols-2">
                {CONTENTS.map(({ Icon, title, text }) => (
                  <li key={title} className={`${box} flex gap-3`}>
                    <Icon className="mt-0.5 h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
                    <div>
                      <p className="text-sm font-bold text-foreground">{title}</p>
                      <p className={soft}>{text}</p>
                    </div>
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <h2 className={heading}>Cómo empezar</h2>
              <ol className="mt-2 list-decimal space-y-1.5 pl-5 text-sm text-foreground">
                <li><TabLink onClick={() => setTab("probar")}>Prueba una consulta</TabLink> aquí mismo, con datos ficticios.</li>
                <li><TabLink onClick={() => setTab("tokens")}>Crea tu token</TabLink> para recibir datos reales.</li>
                <li>Copia el ejemplo en tu programa. La documentación trae JavaScript y Python.</li>
              </ol>
            </div>
          </>
        )}

        {tab === "tokens" && <Tokens data={data} act={act} reload={reload} newToken={newToken} setNewToken={setNewToken} askFor={askFor} />}
        {tab === "probar" && <Playground data={data} />}
        {tab === "planes" && <Plans data={data} act={act} wanted={wanted} setWanted={setWanted} askFor={askFor} />}
      </div>
    </section>
  );
}

function TabLink({ onClick, children }: { onClick: () => void; children: ReactNode }) {
  return <button type="button" onClick={onClick} className="font-semibold text-primary underline">{children}</button>;
}

type Act = (body: Record<string, unknown>) => Promise<{ key?: string; error?: string }>;

function Tokens({
  data,
  act,
  reload,
  newToken,
  setNewToken,
  askFor
}: {
  data: ApiOverview;
  act: Act;
  reload: () => Promise<void>;
  newToken: string | null;
  setNewToken: (value: string | null) => void;
  askFor: (plan: string) => void;
}) {
  const { account } = data;
  const [label, setLabel] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const isLive = (token: Token) => !token.revoked_at && (!token.expires_at || new Date(token.expires_at) > new Date());
  const live = account?.keys.filter(isLive) ?? [];
  const old = account?.keys.filter((token) => !isLive(token)) ?? [];
  const max = account?.limits.max_keys ?? 1;
  const canCreate = !account || (account.status === "active" && live.length < max);

  const run = async (body: Record<string, unknown>) => {
    setBusy(true);
    setError(null);
    const result = await act(body);
    if (result.error) setError(result.error);
    else await reload();
    setBusy(false);
    return result;
  };
  const create = async (event: FormEvent) => {
    event.preventDefault();
    const result = await run({ action: "create-key", label });
    if (result.key) {
      setNewToken(result.key);
      setLabel("");
    }
  };
  const revoke = async (token: Token) => {
    if (!window.confirm(`¿Revocar «${token.label}»? Dejará de funcionar y no se puede deshacer.`)) return;
    const result = await run({ action: "revoke-key", key: token.id });
    if (!result.error) setNewToken(null);
  };

  return (
    <>
      <div>
        <h2 className={heading}>Tus tokens</h2>
        <p className={`${soft} mt-1 max-w-xl`}>
          Un token es la clave secreta que identifica a tu programa. Guárdalo en tu servidor: no lo pongas en una página web, una app ni un repositorio.
        </p>
      </div>

      {error && <p role="alert" className="rounded-xl bg-destructive/10 px-4 py-3 text-sm font-semibold text-destructive">{error}</p>}

      {newToken && (
        <div role="status" className="rounded-xl border-2 border-foreground bg-[#fdf1d3] p-4">
          <p className="text-sm font-bold text-foreground">Copia tu token ahora. No lo volveremos a mostrar.</p>
          <code className="mt-2 block select-all break-all rounded-lg bg-white px-3 py-2 font-mono text-[13px] text-foreground">{newToken}</code>
          <div className="mt-3 flex flex-wrap gap-2">
            <CopyButton text={newToken} label="Copiar token" />
            <button type="button" onClick={() => setNewToken(null)} className={secondary}>Ya lo guardé</button>
          </div>
        </div>
      )}

      {live.length > 0 && (
        <ul className="divide-y-2 divide-foreground/10 rounded-xl border-2 border-foreground/10">
          {live.map((token) => (
            <li key={token.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
              <div className="min-w-0">
                <p className="break-words text-sm font-bold text-foreground">{token.label}</p>
                <p className="font-mono text-xs text-[#3d413e]">{token.hint}</p>
                <p className="mt-0.5 text-xs text-[#3d413e]">
                  Creado el {day(token.created_at)} · {token.last_used_on ? `usado el ${day(`${token.last_used_on}T12:00:00Z`)}` : "sin uso"}
                </p>
              </div>
              <button type="button" disabled={busy} onClick={() => void revoke(token)} className={secondary}>
                <Trash2 className="h-4 w-4" aria-hidden="true" /> Revocar
              </button>
            </li>
          ))}
        </ul>
      )}

      {canCreate ? (
        <form onSubmit={create} className="flex max-w-xl flex-wrap items-end gap-3">
          <label className="min-w-[200px] flex-1 text-sm font-semibold text-foreground">
            Nombre del token
            <input required maxLength={80} value={label} onChange={(event) => setLabel(event.target.value)} placeholder="Mi servidor" className={`${field} h-11`} />
          </label>
          <button type="submit" disabled={busy} className={primary}>
            <KeyRound className="h-4 w-4" aria-hidden="true" /> {busy ? "Creando…" : "Crear token"}
          </button>
          {!account && (
            <p className="basis-full text-xs text-[#3d413e]">
              Al crearlo empieza tu prueba de {data.plans.find((plan) => plan.id === "prueba")?.duration_days} días. Es para evaluar los datos: no los publiques ni los revendas.
            </p>
          )}
        </form>
      ) : account?.status !== "active" ? (
        <p className="text-sm text-foreground">
          {account?.status === "expired" ? "Tu acceso terminó" : "Tu acceso está suspendido"} y tus tokens no funcionan. <TabLink onClick={() => askFor("")}>Escríbenos para continuar</TabLink>.
        </p>
      ) : (
        <p className={soft}>
          Usas {live.length} de {max} {max === 1 ? "token" : "tokens"} de tu plan. Para cambiarlo, revoca {max === 1 ? "el actual" : "uno"} y crea otro.
        </p>
      )}

      {live.length > 0 && (
        <div>
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <h2 className={heading}>Tu primera consulta</h2>
            <CopyButton text={curl(data, newToken ?? "TU_TOKEN")} />
          </div>
          <Code>{curl(data, newToken ?? "TU_TOKEN")}</Code>
        </div>
      )}

      {old.length > 0 && (
        <details className="text-sm text-[#3d413e]">
          <summary className="cursor-pointer font-semibold text-foreground">Tokens anteriores ({old.length})</summary>
          <ul className="mt-2 space-y-1">
            {old.map((token) => (
              <li key={token.id} className="break-words">
                {token.label} <span className="font-mono text-xs">{token.hint}</span> · {token.revoked_at ? `revocado el ${day(token.revoked_at)}` : "vencido"}
              </li>
            ))}
          </ul>
        </details>
      )}
    </>
  );
}

const curl = (data: ApiOverview, token: string) => `curl "${window.location.origin}${data.base_path}/jobs?limit=10" \\\n  -H "Authorization: Bearer ${token}"`;

function Playground({ data }: { data: ApiOverview }) {
  const [current, setCurrent] = useState(EXAMPLES[0]!);
  const [result, setResult] = useState<{ status: number; ms: number; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const run = async (example: (typeof EXAMPLES)[number]) => {
    setCurrent(example);
    setBusy(true);
    const started = performance.now();
    try {
      const res = await fetch(encodeURI(data.base_path + example.path), { headers: { Authorization: `Bearer ${data.test_key}` } });
      const body: unknown = await res.json();
      setResult({ status: res.status, ms: Math.round(performance.now() - started), text: JSON.stringify(body, null, 2) });
    } catch {
      setResult({ status: 0, ms: 0, text: "No hubo respuesta. Revisa tu conexión." });
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <div>
        <h2 className={heading}>Prueba una consulta</h2>
        <p className={`${soft} mt-1 max-w-xl`}>
          Datos ficticios con el formato real. No gasta tu cupo ni necesita tu token: usa la clave pública <code className="rounded bg-[#f1f2f0] px-1.5 py-0.5 font-mono text-xs">{data.test_key}</code>.
        </p>
      </div>
      <div className="flex flex-wrap gap-2">
        {EXAMPLES.map((example) => (
          <button
            key={example.path}
            type="button"
            disabled={busy}
            aria-pressed={result !== null && current.path === example.path}
            onClick={() => void run(example)}
            className={`inline-flex h-10 items-center gap-1.5 rounded-full border-2 border-foreground px-4 text-sm font-bold ${
              result && current.path === example.path ? "bg-foreground text-white" : "bg-white text-foreground hover:bg-green-soft"
            }`}
          >
            <Play className="h-3.5 w-3.5" aria-hidden="true" /> {example.label}
          </button>
        ))}
      </div>
      {result ? (
        <div>
          <p className="mb-2 break-all font-mono text-xs text-[#3d413e]" aria-live="polite">
            GET {data.base_path}{current.path} · {result.status === 200 ? "200 correcto" : result.status || "sin respuesta"} · {result.ms} ms
          </p>
          <Code>{result.text}</Code>
        </div>
      ) : (
        <p className={soft}>Elige una consulta para ver la respuesta.</p>
      )}
    </>
  );
}

function Plans({ data, act, wanted, setWanted, askFor }: { data: ApiOverview; act: Act; wanted: string; setWanted: (plan: string) => void; askFor: (plan: string) => void }) {
  const [company, setCompany] = useState("");
  const [message, setMessage] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "sent">("idle");
  const [error, setError] = useState<string | null>(null);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setState("sending");
    setError(null);
    const result = await act({ action: "contact", plan: wanted, company, message });
    if (result.error) {
      setError(result.error);
      setState("idle");
      return;
    }
    setMessage("");
    setState("sent");
  };

  return (
    <>
      <div>
        <h2 className={heading}>Planes</h2>
        <p className={`${soft} mt-1`}>Todos entregan los mismos datos. Cambia cuánto puedes consultar.</p>
        <ul className="mt-3 grid gap-3 sm:grid-cols-2">
          {data.plans.map((plan) => {
            const mine = data.account?.plan === plan.id;
            const custom = plan.id === "empresa";
            return (
              <li key={plan.id} className={`flex flex-col rounded-xl border-2 p-4 ${mine ? "border-primary bg-green-soft" : "border-foreground/15"}`}>
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-heading text-base font-bold text-foreground">{plan.label}</h3>
                  {mine && <span className="text-xs font-bold text-primary">Tu plan</span>}
                </div>
                <ul className="mt-2 flex-1 space-y-1 text-sm text-foreground">
                  <li>
                    {custom ? "Desde " : ""}
                    {numberFmt.format(plan.jobs_per_period)} vacantes {plan.period === "trial" ? `en ${plan.duration_days} días` : "al mes"}
                  </li>
                  <li>{custom ? "Desde " : ""}{numberFmt.format(plan.requests_per_day)} consultas al día</li>
                  <li>{plan.max_keys === 1 ? "1 token" : `Hasta ${plan.max_keys} tokens`}</li>
                  <li>{plan.freshness === "daily" ? "Datos nuevos una vez al día" : "Datos nuevos varias veces al día"}</li>
                  {plan.exports_per_day > 0 && <li>Archivo diario con todo el catálogo</li>}
                </ul>
                {plan.id !== "prueba" && !mine && (
                  <button type="button" onClick={() => askFor(plan.id)} className={`${secondary} mt-4 self-start`} aria-label={`Consultar por el plan ${plan.label}`}>
                    Consultar
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      </div>

      <div id="api-contacto" className="scroll-mt-24">
        <h2 className={heading}>Escríbenos</h2>
        <p className={`${soft} mt-1 max-w-xl`}>
          Te respondemos en <Link to={{ hash: "#mensajes" }} className="font-semibold text-primary underline">Mensajes</Link>. También puedes escribir a{" "}
          <a href={`mailto:${data.contact}?subject=${encodeURIComponent("API de BuscoTrabajo")}`} className="font-semibold text-primary underline">{data.contact}</a>.
        </p>
        {state === "sent" ? (
          <div role="status" className="mt-3 rounded-xl bg-green-soft p-4">
            <p className="text-sm font-bold text-foreground">Recibimos tu mensaje.</p>
            <button type="button" onClick={() => setState("idle")} className="mt-1 text-sm font-semibold text-primary underline">Enviar otro</button>
          </div>
        ) : (
          <form onSubmit={submit} className="mt-3 max-w-xl space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="text-sm font-semibold text-foreground">
                Plan
                <select value={wanted} onChange={(event) => setWanted(event.target.value)} className={`${field} h-11`}>
                  <option value="">Aún no sé</option>
                  {data.plans.filter((plan) => plan.id !== "prueba").map((plan) => <option key={plan.id} value={plan.id}>{plan.label}</option>)}
                </select>
              </label>
              <label className="text-sm font-semibold text-foreground">
                Empresa (opcional)
                <input value={company} maxLength={120} autoComplete="organization" onChange={(event) => setCompany(event.target.value)} className={`${field} h-11`} />
              </label>
            </div>
            <label className="block text-sm font-semibold text-foreground">
              ¿Para qué usarías la API?
              <textarea required minLength={10} maxLength={1500} rows={4} value={message} onChange={(event) => setMessage(event.target.value)} className={`${field} py-2`} />
            </label>
            {error && <p role="alert" className="text-sm font-semibold text-destructive">{error}</p>}
            <button type="submit" disabled={state === "sending"} className={primary}>{state === "sending" ? "Enviando…" : "Enviar mensaje"}</button>
          </form>
        )}
      </div>
    </>
  );
}
