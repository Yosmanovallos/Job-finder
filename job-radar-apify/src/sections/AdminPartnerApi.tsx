import { useCallback, useEffect, useState, type FormEvent, type ReactNode } from "react";
import { FeedbackReply, type ReplyRow } from "./AdminFeedbackReply.js";

// /admin/api: clients, keys and sources of the partner API. Every action is a
// POST to /api/panel/partner, which re-checks the owner and applies the rules
// (src/partner-api/clients.ts). A new key is shown once and never stored here.

interface Plan {
  id: string;
  label: string;
  period: "month" | "trial";
  duration_days: number | null;
}
interface Key {
  id: number;
  label: string;
  hint: string;
  created_at: string;
  expires_at: string | null;
  revoked_at: string | null;
  last_used_on: string | null;
}
interface Client {
  id: number;
  name: string;
  plan: string;
  status: "active" | "suspended";
  ends_at: string | null;
  overrides: Record<string, number>;
  notes: string | null;
  self_service: boolean;
  limits: Record<string, number>;
  usage: { vacancies: number; requests_today: number; requests_30d: number; exports_30d: number };
  keys: Key[];
}
interface Payload {
  enabled: boolean;
  plans: Plan[];
  limit_names: string[];
  data: {
    refresh: { finished_at: string; catalog_total: number } | null;
    clients: Client[];
    sources: { source: string; open_jobs: number; disabled: boolean }[];
    requests: (ReplyRow & { created_at: string; status: string; name: string | null; email: string; client_plan: string | null })[];
  } | null;
}

const LIMIT_LABEL: Record<string, string> = {
  jobs_per_period: "Vacantes por periodo",
  requests_per_day: "Consultas por día",
  requests_per_second: "Consultas por segundo",
  concurrent_requests: "Consultas a la vez",
  max_keys: "Claves activas",
  exports_per_day: "Archivos por día"
};

const numberFmt = new Intl.NumberFormat("es-CO");
const dateFmt = new Intl.DateTimeFormat("es-CO", { day: "numeric", month: "short", year: "numeric", timeZone: "America/Bogota" });
const timeFmt = new Intl.DateTimeFormat("es-CO", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "America/Bogota" });
const fmtDate = (iso: string) => dateFmt.format(new Date(iso));
const fmtDay = (day: string) => dateFmt.format(new Date(`${day}T12:00:00Z`));
/** AAAA-MM-DD in Bogotá, for a date input. */
const inputDay = (iso: string | null) => (iso ? new Intl.DateTimeFormat("en-CA", { timeZone: "America/Bogota" }).format(new Date(iso)) : "");

const FIELD = "mt-1 block w-full rounded-lg border border-border bg-white px-2.5 py-1.5 text-sm text-foreground";
const PRIMARY = "rounded-md bg-foreground px-3 py-1.5 text-sm font-semibold text-white disabled:opacity-50";
const LINK = "text-sm font-semibold text-primary hover:underline disabled:opacity-50";

type Act = (body: Record<string, unknown>) => Promise<{ key?: string } | null>;

function Box({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <section className="rounded-xl border border-border bg-card p-5">
      {title && <h2 className="mb-3 font-heading text-base font-semibold text-foreground">{title}</h2>}
      {children}
    </section>
  );
}

function Label({ text, children }: { text: string; children: ReactNode }) {
  return <label className="block text-xs font-medium text-muted-foreground">{text}{children}</label>;
}

function NewClient({ plans, act }: { plans: Plan[]; act: Act }) {
  const [name, setName] = useState("");
  const [plan, setPlan] = useState(plans[0]?.id ?? "");
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (await act({ action: "create-client", name, plan })) setName("");
  };
  const days = plans.find((item) => item.id === plan)?.duration_days;
  return (
    <Box title="Nuevo cliente">
      <form onSubmit={submit} className="flex flex-wrap items-end gap-3">
        <div className="min-w-56 flex-1"><Label text="Nombre de la empresa"><input required maxLength={120} value={name} onChange={(e) => setName(e.target.value)} className={FIELD} /></Label></div>
        <div className="w-40"><Label text="Plan"><select value={plan} onChange={(e) => setPlan(e.target.value)} className={FIELD}>{plans.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}</select></Label></div>
        <button type="submit" className={PRIMARY}>Crear cliente</button>
      </form>
      {days ? <p className="mt-2 text-xs text-muted-foreground">El acceso termina solo a los {days} días.</p> : null}
    </Box>
  );
}

/** Users who started the trial by themselves: kept apart from the paying ones. */
const isTrial = (client: Client) => client.self_service && client.plan === "prueba";

function RequestPlan({ item, plans, act }: { item: { id: string; email: string; client_plan: string | null }; plans: Plan[]; act: Act }) {
  const [plan, setPlan] = useState("");
  if (item.client_plan) {
    const label = plans.find((entry) => entry.id === item.client_plan)?.label ?? item.client_plan;
    return <p className="mt-1 text-xs text-muted-foreground">Ya tiene acceso: {label}. Cambia su plan más abajo.</p>;
  }
  return (
    <div className="mt-2 flex flex-wrap items-center gap-2">
      <select aria-label={`Plan para ${item.email}`} value={plan} onChange={(event) => setPlan(event.target.value)} className="rounded-lg border border-border bg-white px-2.5 py-1.5 text-sm text-foreground">
        <option value="">Dar un plan…</option>
        {plans.map((entry) => <option key={entry.id} value={entry.id}>{entry.label}</option>)}
      </select>
      <button type="button" disabled={!plan} onClick={() => void act({ action: "activate-request", request: item.id, plan })} className={PRIMARY}>Activar</button>
      <span className="text-xs text-muted-foreground">La persona crea su token en Mi cuenta.</span>
    </div>
  );
}

function NewKey({ value, onClose }: { value: string; onClose: () => void }) {
  const [copied, setCopied] = useState(false);
  const copy = () =>
    navigator.clipboard.writeText(value).then(
      () => setCopied(true),
      () => setCopied(false)
    );
  return (
    <div role="alert" className="mt-3 rounded-lg border border-border bg-muted p-3">
      <p className="text-sm font-semibold text-foreground">Copia la clave ahora. No se vuelve a mostrar.</p>
      <code className="mt-2 block select-all break-all rounded bg-white px-2 py-1.5 text-xs text-foreground">{value}</code>
      <div className="mt-2 flex gap-4">
        <button type="button" onClick={copy} className={LINK}>{copied ? "Copiada" : "Copiar"}</button>
        <button type="button" onClick={onClose} className={LINK}>Ya la guardé</button>
      </div>
    </div>
  );
}

function ClientCard({ client, payload, act }: { client: Client; payload: Payload; act: Act }) {
  const [editing, setEditing] = useState(false);
  const [newKey, setNewKey] = useState<string | null>(null);
  const [label, setLabel] = useState("");
  const [plan, setPlan] = useState(client.plan);
  const [endsOn, setEndsOn] = useState(inputDay(client.ends_at));
  const [notes, setNotes] = useState(client.notes ?? "");
  const [limits, setLimits] = useState<Record<string, string>>(() => Object.fromEntries(Object.entries(client.overrides).map(([name, value]) => [name, String(value)])));
  const planInfo = payload.plans.find((item) => item.id === client.plan);
  const live = (key: Key) => !key.revoked_at && (!key.expires_at || new Date(key.expires_at) > new Date());
  const expired = client.ends_at !== null && new Date(client.ends_at) <= new Date();
  const state = client.status === "suspended" ? "Suspendido" : expired ? "Vencido" : "Activo";

  const save = async (event: FormEvent) => {
    event.preventDefault();
    const overrides = Object.fromEntries(Object.entries(limits).filter(([, value]) => value.trim() !== "").map(([name, value]) => [name, Number(value)]));
    const done = await act({
      action: "update-client",
      client: client.id,
      plan,
      // Untouched date: the server decides (leaving the trial removes it).
      ...(endsOn === inputDay(client.ends_at) ? {} : { ends_on: endsOn || null }),
      notes: notes || null,
      overrides
    });
    if (done) setEditing(false);
  };
  const issue = async (event: FormEvent) => {
    event.preventDefault();
    const result = await act({ action: "issue-key", client: client.id, label });
    if (result?.key) {
      setNewKey(result.key);
      setLabel("");
    }
  };

  return (
    <Box>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="font-heading text-base font-semibold text-foreground">{client.name}</h3>
          <p className="text-sm text-muted-foreground">
            {client.self_service ? "Desde Mi cuenta · " : ""}{planInfo?.label ?? client.plan} · {state}{client.ends_at ? ` · ${expired ? "terminó" : "hasta"} el ${fmtDate(client.ends_at)}` : ""}
          </p>
          {client.notes && <p className="mt-1 whitespace-pre-wrap text-sm text-foreground/80">{client.notes}</p>}
        </div>
        <div className="flex gap-4">
          <button type="button" className={LINK} onClick={() => setEditing(!editing)}>{editing ? "Cerrar" : "Editar"}</button>
          <button
            type="button"
            className={LINK}
            onClick={() => {
              const next = client.status === "active" ? "suspended" : "active";
              if (next === "active" || window.confirm(`¿Suspender a ${client.name}? Sus claves dejarán de funcionar.`)) void act({ action: "update-client", client: client.id, status: next });
            }}
          >
            {client.status === "active" ? "Suspender" : "Reactivar"}
          </button>
        </div>
      </div>

      <dl className="mt-4 grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
        {[
          [planInfo?.period === "trial" ? "Vacantes en la prueba" : "Vacantes este mes", `${numberFmt.format(client.usage.vacancies)} de ${numberFmt.format(client.limits.jobs_per_period ?? 0)}`],
          ["Consultas hoy", `${numberFmt.format(client.usage.requests_today)} de ${numberFmt.format(client.limits.requests_per_day ?? 0)}`],
          ["Consultas en 30 días", numberFmt.format(client.usage.requests_30d)],
          ["Archivos en 30 días", numberFmt.format(client.usage.exports_30d)]
        ].map(([name, value]) => (
          <div key={name}><dt className="text-xs text-muted-foreground">{name}</dt><dd className="tabular-nums text-foreground">{value}</dd></div>
        ))}
      </dl>

      {editing && (
        <form onSubmit={save} className="mt-4 space-y-3 border-t border-border pt-4">
          <div className="grid gap-3 sm:grid-cols-3">
            <Label text="Plan"><select value={plan} onChange={(e) => setPlan(e.target.value)} className={FIELD}>{payload.plans.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}</select></Label>
            <Label text="Último día de acceso"><input type="date" value={endsOn} onChange={(e) => setEndsOn(e.target.value)} className={FIELD} /></Label>
            <Label text="Nota privada"><input maxLength={500} value={notes} onChange={(e) => setNotes(e.target.value)} className={FIELD} /></Label>
          </div>
          <p className="text-xs text-muted-foreground">Límites solo para este cliente. Vacío usa el del plan.</p>
          <div className="grid gap-3 sm:grid-cols-3">
            {payload.limit_names.map((name) => (
              <Label key={name} text={LIMIT_LABEL[name] ?? name}>
                <input type="number" min={0} step={1} value={limits[name] ?? ""} placeholder={client.overrides[name] === undefined ? String(client.limits[name] ?? "") : ""} onChange={(e) => setLimits({ ...limits, [name]: e.target.value })} className={FIELD} />
              </Label>
            ))}
          </div>
          <button type="submit" className={PRIMARY}>Guardar cambios</button>
        </form>
      )}

      <div className="mt-4 border-t border-border pt-4">
        <h4 className="text-sm font-semibold text-foreground">Claves</h4>
        {client.keys.length === 0 && <p className="mt-1 text-sm text-muted-foreground">Todavía no tiene claves.</p>}
        <ul className="mt-2 space-y-2">
          {client.keys.map((key) => (
            <li key={key.id} className="flex flex-wrap items-center justify-between gap-2 text-sm">
              <span className={live(key) ? "text-foreground" : "text-muted-foreground line-through"}>
                {key.label} <code className="text-xs">{key.hint}</code>
              </span>
              <span className="flex items-center gap-4 text-xs text-muted-foreground">
                {key.revoked_at ? `Revocada el ${fmtDate(key.revoked_at)}` : key.last_used_on ? `Usada el ${fmtDay(key.last_used_on)}` : "Sin uso"}
                {live(key) && (
                  <button type="button" className={LINK} onClick={() => window.confirm(`¿Revocar la clave «${key.label}»? No se puede deshacer.`) && void act({ action: "revoke-key", key: key.id })}>
                    Revocar
                  </button>
                )}
              </span>
            </li>
          ))}
        </ul>
        {newKey ? (
          <NewKey value={newKey} onClose={() => setNewKey(null)} />
        ) : (
          client.status === "active" && client.keys.filter(live).length < (client.limits.max_keys ?? 0) && (
            <form onSubmit={issue} className="mt-3 flex flex-wrap items-end gap-3">
              <div className="w-64"><Label text="Nombre de la clave"><input required maxLength={80} placeholder="Servidor de producción" value={label} onChange={(e) => setLabel(e.target.value)} className={FIELD} /></Label></div>
              <button type="submit" className={PRIMARY}>Crear clave</button>
            </form>
          )
        )}
      </div>
    </Box>
  );
}

export function PartnerApiSection({ token }: { token: string }) {
  const [payload, setPayload] = useState<Payload | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/panel/partner", { headers: { Authorization: `Bearer ${token}` }, cache: "no-store" });
      if (!res.ok) throw new Error(String(res.status));
      setPayload((await res.json()) as Payload);
    } catch {
      setError("No se pudieron cargar los datos. Intenta de nuevo.");
    }
  }, [token]);
  useEffect(() => void load(), [load]);

  const act: Act = async (body) => {
    setError(null);
    try {
      const res = await fetch("/api/panel/partner", {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify(body)
      });
      const result = (await res.json().catch(() => ({}))) as { error?: string; key?: string };
      if (!res.ok) {
        setError(result.error ?? "No se pudo guardar. Intenta de nuevo.");
        return null;
      }
      await load();
      return result;
    } catch {
      setError("No se pudo guardar. Revisa tu conexión.");
      return null;
    }
  };

  const alert = error && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">{error}</p>;
  if (!payload) return alert || <p className="text-sm text-muted-foreground">Cargando…</p>;
  if (!payload.data) return <Box title="API de clientes"><p className="text-sm text-muted-foreground">Las tablas de la API aún no existen en esta base. Sigue docs/PARTNER-API.md para crearlas.</p></Box>;
  const { refresh, clients, sources, requests } = payload.data;
  const trials = clients.filter(isTrial);
  return (
    <div className="space-y-4">
      {alert}
      <Box title="API de clientes">
        <p className="text-sm text-foreground/80">
          {payload.enabled ? "Encendida." : "Apagada: los clientes todavía no pueden usarla."}{" "}
          {refresh ? `${numberFmt.format(refresh.catalog_total)} vacantes. Última actualización: ${timeFmt.format(new Date(refresh.finished_at))}` : "Aún no se han cargado los datos."}
          {payload.enabled && <> · <a className="text-primary hover:underline" href="/partner/docs">Ver la documentación</a></>}
        </p>
      </Box>
      {requests.length > 0 && (
        <Box title="Solicitudes">
          <p className="mb-3 text-sm text-muted-foreground">Llegan desde Mi cuenta. Tu respuesta le aparece a la persona en «Mensajes»; no se envía por correo.</p>
          <ul className="divide-y divide-border">
            {requests.map((item) => (
              <li key={item.id} className="py-3 first:pt-0 last:pb-0">
                <p className="text-xs text-muted-foreground">
                  {item.created_at} · {item.name ? `${item.name} · ` : ""}<a className="text-primary hover:underline" href={`mailto:${item.email}`}>{item.email}</a> · {item.status === "pending" ? "Pendiente" : "Respondida"}
                </p>
                <p className="mt-1 whitespace-pre-wrap break-words text-sm text-foreground">{item.message}</p>
                <RequestPlan item={item} plans={payload.plans} act={act} />
                <FeedbackReply token={token} row={item} />
              </li>
            ))}
          </ul>
        </Box>
      )}
      <NewClient plans={payload.plans} act={act} />
      {clients.filter((client) => !isTrial(client)).map((client) => <ClientCard key={client.id} client={client} payload={payload} act={act} />)}
      {trials.length > 0 && (
        <details>
          <summary className="cursor-pointer rounded-xl border border-border bg-white px-4 py-3 text-sm font-semibold text-foreground">Pruebas desde Mi cuenta ({numberFmt.format(trials.length)})</summary>
          <div className="mt-4 space-y-4">
            {trials.map((client) => <ClientCard key={client.id} client={client} payload={payload} act={act} />)}
          </div>
        </details>
      )}
      {sources.length > 0 && (
        <Box title="Fuentes">
          <p className="mb-3 text-sm text-muted-foreground">Quitar una fuente la oculta a todos los clientes. El sitio no cambia.</p>
          <ul className="grid gap-x-8 gap-y-2 sm:grid-cols-2">
            {sources.map((item) => (
              <li key={item.source} className="flex items-center justify-between gap-3 text-sm">
                <span className="text-foreground">{item.source} <span className="text-muted-foreground">{item.disabled ? "· quitada" : `· ${numberFmt.format(item.open_jobs)}`}</span></span>
                <button
                  type="button"
                  className={LINK}
                  onClick={() => (item.disabled || window.confirm(`¿Quitar ${item.source} de la API?`)) && void act({ action: "set-source", source: item.source, enabled: item.disabled })}
                >
                  {item.disabled ? "Volver a incluir" : "Quitar"}
                </button>
              </li>
            ))}
          </ul>
        </Box>
      )}
    </div>
  );
}
