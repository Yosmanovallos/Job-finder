import { AUTH_CACHE_MS, AUTH_FAILURE_LIMIT, AUTH_FAILURE_WINDOW_MS, KEY_LIST_MS } from "./config.js";
import { partnerPool } from "./db.js";
import { PartnerError } from "./errors.js";
import { hashKey, isLiveKeyShape } from "./keys.js";
import { IpWindow } from "./limits.js";
import { effectivePlan, isPlanId, type Plan, type PlanId, type PlanLimits } from "./plans.js";

export interface PartnerIdentity {
  clientId: number;
  keyId: number;
  name: string;
  planId: PlanId;
  plan: Plan;
  endsAt: string | null;
}

interface KeyRow {
  key_id: number;
  expires_at: Date | null;
  client_id: number;
  name: string;
  plan: string;
  status: string;
  ends_at: Date | null;
  overrides: Partial<PlanLimits>;
}

const CACHE_MAX = 1_000;

export class PartnerAuth {
  private readonly cache = new Map<string, { row: KeyRow; until: number }>();
  private readonly failures = new IpWindow(AUTH_FAILURE_LIMIT, AUTH_FAILURE_WINDOW_MS);
  /** Hashes of every key that exists: an invented one never reaches the database. */
  private keyList: { hashes: Promise<Set<string>>; until: number } | null = null;
  private readonly inFlight = new Map<string, Promise<KeyRow>>();

  /** Re-read every key, so a change made in this process applies at once. */
  clear(): void {
    for (const entry of this.cache.values()) entry.until = 0;
    this.keyList = null;
  }

  /** A key was just created here: it must work at once. */
  keyCreated(): void {
    this.keyList = null;
  }

  private async exists(hash: string): Promise<boolean> {
    if (!this.keyList || this.keyList.until <= Date.now()) {
      const hashes = partnerPool()
        .query<{ key_hash: string }>(`SELECT key_hash FROM partner_api_keys WHERE revoked_at IS NULL`)
        .then(({ rows }) => new Set(rows.map((row) => row.key_hash)));
      const list = { hashes, until: Date.now() + KEY_LIST_MS };
      this.keyList = list;
      // A failed read is not kept.
      hashes.catch(() => {
        if (this.keyList === list) this.keyList = null;
      });
    }
    return (await this.keyList.hashes).has(hash);
  }

  async identify(key: string, ip: string): Promise<PartnerIdentity> {
    const hash = hashKey(key);
    const cached = this.cache.get(hash);
    const row = cached && cached.until > Date.now() ? cached.row : await this.lookupOnce(key, hash, ip);
    if (row.expires_at && row.expires_at.getTime() <= Date.now()) throw new PartnerError("invalid_api_key");
    if (row.status !== "active") throw new PartnerError("account_suspended", "Escríbenos para reactivarlo.");
    if (row.ends_at && row.ends_at.getTime() <= Date.now()) throw new PartnerError("account_expired", "Escríbenos para renovarlo.");
    if (!isPlanId(row.plan)) throw new Error(`Plan desconocido en el cliente ${row.client_id}.`);
    return {
      clientId: row.client_id,
      keyId: row.key_id,
      name: row.name,
      planId: row.plan,
      plan: effectivePlan(row.plan, row.overrides),
      endsAt: row.ends_at?.toISOString() ?? null
    };
  }

  /** Parallel requests with the same key share one lookup. */
  private lookupOnce(key: string, hash: string, ip: string): Promise<KeyRow> {
    let pending = this.inFlight.get(hash);
    if (!pending) {
      pending = this.lookup(key, hash, ip).finally(() => this.inFlight.delete(hash));
      this.inFlight.set(hash, pending);
    }
    return pending;
  }

  private async lookup(key: string, hash: string, ip: string): Promise<KeyRow> {
    // A key that worked before is always re-read: a client who rotates keys
    // and leaves one old program running must not lose the new key too.
    const knownKey = this.cache.delete(hash);
    // Guessing costs nothing to the database: the IP is stopped first.
    if (!knownKey && this.failures.blocked(ip)) throw new PartnerError("rate_limit_exceeded", "Demasiadas claves incorrectas. Espera cinco minutos.", 300);
    // Counted before the query, so a parallel burst is stopped too.
    if (!knownKey) this.failures.add(ip);
    const row = await this.findKey(key, hash, knownKey).catch((error: unknown) => {
      if (!knownKey) this.failures.undo(ip);
      throw error;
    });
    if (!row) throw new PartnerError("invalid_api_key", "Revisa que esté completa o pide una nueva.");
    if (!knownKey) this.failures.undo(ip);
    if (this.cache.size >= CACHE_MAX) this.cache.clear();
    this.cache.set(hash, { row, until: Date.now() + AUTH_CACHE_MS });
    return row;
  }

  private async findKey(key: string, hash: string, knownKey: boolean): Promise<KeyRow | undefined> {
    if (!isLiveKeyShape(key) || (!knownKey && !(await this.exists(hash)))) return undefined;
    const { rows } = await partnerPool().query<KeyRow>(
      `SELECT k.id AS key_id, k.expires_at, c.id AS client_id, c.name, c.plan, c.status, c.ends_at, c.overrides
       FROM partner_api_keys k JOIN partner_clients c ON c.id = k.client_id
       WHERE k.key_hash = $1 AND k.revoked_at IS NULL`,
      [hash]
    );
    return rows[0];
  }
}
