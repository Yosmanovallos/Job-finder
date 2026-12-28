import { findApiRequestUser, insertApiRequest } from "../db/site-feedback-repository.js";
import { AdminInputError, issueKey, listClients, type AdminClient } from "./clients.js";
import { PARTNER_API_PREFIX, PARTNER_BASE_PATH, PARTNER_CONTACT, SELF_SERVICE_KEYS_PER_DAY, SELF_SERVICE_TRIALS_PER_DAY, SELF_SERVICE_TRIALS_PER_IP } from "./config.js";
import { partnerPool } from "./db.js";
import { IpWindow } from "./limits.js";
import { SANDBOX_KEY } from "./keys.js";
import { isPlanId, PLANS } from "./plans.js";

// What a registered user can do with the API from /cuenta#api: start the free
// trial by creating a token, manage their own tokens and ask for a bigger
// plan. Plans are changed only by the owner, in /admin/api. No prices here.

export interface ApiUser {
  id: string;
  email: string;
  name: string | null;
}

/** The user's own view: no private notes, no internal ids beyond the keys'. */
function ownAccount(client: AdminClient) {
  const expired = client.ends_at !== null && Date.parse(client.ends_at) <= Date.now();
  return {
    plan: client.plan,
    status: client.status === "suspended" ? "suspended" : expired ? "expired" : "active",
    ends_at: client.ends_at,
    limits: client.limits,
    usage: client.usage,
    keys: client.keys
  };
}

const accountOf = async (userId: string): Promise<AdminClient | null> => (await listClients(userId))[0] ?? null;

export async function getApiOverview(userId: string) {
  const account = await accountOf(userId);
  return {
    enabled: true,
    base_path: PARTNER_API_PREFIX,
    docs_path: `${PARTNER_BASE_PATH}/docs`,
    openapi_path: `${PARTNER_BASE_PATH}/openapi.json`,
    contact: PARTNER_CONTACT,
    test_key: SANDBOX_KEY,
    plans: Object.entries(PLANS).map(([id, plan]) => ({ id, ...plan })),
    account: account && ownAccount(account)
  };
}
export type ApiOverview = Awaited<ReturnType<typeof getApiOverview>>;

/** Links a new client to the user. Names are unique, so a taken one gets the id. */
async function insertForUser(user: ApiUser, insert: (name: string) => Promise<{ rowCount: number | null }>): Promise<boolean> {
  const label = `${user.name?.trim().slice(0, 60) || "Usuario"} · ${user.email}`.slice(0, 120);
  try {
    return (await insert(label)).rowCount === 1;
  } catch (error) {
    if ((error as { code?: string }).code !== "23505") throw error;
    return (await insert(`${label.slice(0, 80)} · ${user.id}`)).rowCount === 1;
  }
}

/** One trial per user, ever: coming back later does not restart it. */
async function startTrial(user: ApiUser): Promise<void> {
  await insertForUser(user, (name) =>
    partnerPool().query(
      `INSERT INTO partner_clients (name, plan, ends_at, user_id)
       SELECT $1, 'prueba', NOW() + make_interval(days => $2), $3::uuid
       WHERE (SELECT count(*) FROM partner_clients WHERE user_id IS NOT NULL AND created_at > NOW() - INTERVAL '1 day') < $4
       ON CONFLICT (user_id) DO NOTHING`,
      [name, PLANS.prueba.duration_days, user.id, SELF_SERVICE_TRIALS_PER_DAY]
    )
  );
}

/**
 * The owner gives a plan to whoever wrote a request and has no access yet.
 * The user then creates the token in /cuenta#api, so no key is ever sent.
 */
export async function activateRequest(requestId: unknown, plan: unknown): Promise<void> {
  if (!isPlanId(plan)) throw new AdminInputError("Elige un plan de la lista.");
  const user = typeof requestId === "string" ? await findApiRequestUser(requestId) : null;
  if (!user) throw new AdminInputError("Esa solicitud no existe.");
  const created = await insertForUser(user, (name) =>
    partnerPool().query(
      `INSERT INTO partner_clients (name, plan, ends_at, user_id) VALUES ($1, $2, NOW() + make_interval(days => $3::int), $4::uuid)
       ON CONFLICT (user_id) DO NOTHING`,
      [name, plan, PLANS[plan].duration_days, user.id]
    )
  );
  if (!created) throw new AdminInputError("Esa persona ya tiene acceso: cambia su plan más abajo.");
}

const trialsPerIp = new IpWindow(SELF_SERVICE_TRIALS_PER_IP, 86_400_000);

export async function createOwnKey(user: ApiUser, label: unknown, ip: string) {
  if (typeof label !== "string" || !label.trim()) throw new AdminInputError("Ponle un nombre al token.");
  if (label.trim().length > 80) throw new AdminInputError("El nombre admite hasta 80 caracteres.");
  let account = await accountOf(user.id);
  if (!account) {
    if (trialsPerIp.blocked(ip)) throw new AdminInputError("Hoy ya se activaron varias pruebas desde tu red. Inténtalo mañana o escríbenos.");
    await startTrial(user);
    account = await accountOf(user.id);
    if (account) trialsPerIp.add(ip);
    if (!account) throw new AdminInputError("Hoy se activaron todas las pruebas disponibles. Inténtalo mañana o escríbenos.");
  }
  const { status } = ownAccount(account);
  if (status === "suspended") throw new AdminInputError("Tu acceso está suspendido. Escríbenos para reactivarlo.");
  if (status === "expired") throw new AdminInputError("Tu acceso terminó. Escríbenos para continuar.");
  const live = account.keys.filter((key) => !key.revoked_at && (!key.expires_at || Date.parse(key.expires_at) > Date.now())).length;
  const max = account.limits.max_keys;
  if (live >= max) throw new AdminInputError(`Ya usas ${live} de ${max} ${max === 1 ? "token" : "tokens"}. Revoca uno para crear otro.`);
  const recent = account.keys.filter((key) => Date.parse(key.created_at) > Date.now() - 86_400_000).length;
  if (recent >= SELF_SERVICE_KEYS_PER_DAY) throw new AdminInputError("Creaste muchos tokens hoy. Inténtalo mañana.");
  return issueKey(account.id, { label });
}

/** True when a working token stopped now; revoking it again changes nothing. */
export async function revokeOwnKey(userId: string, keyId: unknown): Promise<boolean> {
  if (typeof keyId !== "number" || !Number.isInteger(keyId) || keyId < 1 || keyId > 2_147_483_647) throw new AdminInputError("Token inválido.");
  const { rows } = await partnerPool().query<{ was_live: boolean }>(
    `UPDATE partner_api_keys k SET revoked_at = COALESCE(k.revoked_at, NOW())
     FROM (SELECT k.id, k.revoked_at IS NULL AS was_live FROM partner_api_keys k JOIN partner_clients c ON c.id = k.client_id
           WHERE k.id = $1 AND c.user_id = $2::uuid) own
     WHERE k.id = own.id RETURNING own.was_live`,
    [keyId, userId]
  );
  if (rows[0]) return rows[0].was_live;
  throw new AdminInputError("Ese token no existe.");
}

const MESSAGE_MIN = 10;
const MESSAGE_MAX = 1_500;
const COMPANY_MAX = 120;

function clean(value: unknown): string {
  // eslint-disable-next-line no-control-regex
  return typeof value === "string" ? value.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, "").trim() : "";
}

/** Goes to the owner's inbox in /admin; the reply shows in /cuenta#mensajes. */
export async function requestApiAccess(userId: string, input: { plan?: unknown; company?: unknown; message?: unknown }): Promise<void> {
  const company = clean(input.company).replace(/\s+/g, " ");
  const message = clean(input.message);
  if (input.plan !== undefined && input.plan !== "" && !isPlanId(input.plan)) throw new AdminInputError("Elige un plan de la lista.");
  if (company.length > COMPANY_MAX) throw new AdminInputError(`La empresa admite hasta ${COMPANY_MAX} caracteres.`);
  if (message.length < MESSAGE_MIN) throw new AdminInputError("Cuéntanos un poco más sobre lo que necesitas.");
  if (message.length > MESSAGE_MAX) throw new AdminInputError(`El mensaje admite hasta ${MESSAGE_MAX} caracteres.`);
  const text = [`Solicitud sobre la API`, isPlanId(input.plan) ? `Plan: ${PLANS[input.plan].label}` : "", company ? `Empresa: ${company}` : "", "", message]
    .filter((line, index) => line || index === 3)
    .join("\n");
  if (!(await insertApiRequest(userId, text))) throw new AdminInputError("Ya recibimos varios mensajes tuyos hoy. Te responderemos en Mensajes.");
}
