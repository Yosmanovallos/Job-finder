/**
 * Newsletter contacts and drafts in Resend. Resend owns the opt-out: this
 * code never writes `unsubscribed` on an existing contact, and it only
 * creates DRAFT broadcasts. The owner reviews and sends each one in Resend.
 */
import { NEWSLETTER_COUNTRIES, newsletterSubject } from "./content.js";
import { NEWSLETTER_METADATA_KEY, type NewsletterCountry } from "../lib/newsletter-consent.js";

/** Free plan; over it Resend refuses to send. */
export const NEWSLETTER_CONTACT_LIMIT = 1000;
const COUNTRIES: NewsletterCountry[] = ["CO", "VE"];

export interface Subscriber {
  email: string;
  country: NewsletterCountry;
}

interface Contact {
  id: string;
  email: string;
  unsubscribed: boolean;
}

/** Accounts that ticked the box AND confirmed the address. */
export async function loadSubscribers(db: { query(sql: string, values: unknown[]): Promise<{ rows: unknown[] }> }): Promise<Subscriber[]> {
  const result = await db.query(
    `SELECT lower(email) AS email, raw_user_meta_data->$1::text->>'country' AS country
     FROM auth.users
     WHERE email IS NOT NULL AND email_confirmed_at IS NOT NULL AND deleted_at IS NULL
       AND raw_user_meta_data->$1::text->>'version' IS NOT NULL
       AND raw_user_meta_data->$1::text->>'country' IN ('CO', 'VE')`,
    [NEWSLETTER_METADATA_KEY]
  );
  return result.rows as Subscriber[];
}

export interface SyncPlan {
  create: Subscriber[];
  addToSegment: Array<{ contactId: string; country: NewsletterCountry }>;
  removeFromSegment: Array<{ contactId: string; country: NewsletterCountry }>;
  /** Will receive the next broadcast, per country. */
  recipients: Record<NewsletterCountry, number>;
}

export function planSync(subscribers: Subscriber[], contacts: Contact[], members: Record<NewsletterCountry, Contact[]>): SyncPlan {
  const byEmail = new Map(contacts.map((contact) => [contact.email.toLowerCase(), contact]));
  const wanted = new Map(subscribers.map((subscriber) => [subscriber.email.toLowerCase(), subscriber.country]));
  const plan: SyncPlan = { create: [], addToSegment: [], removeFromSegment: [], recipients: { CO: 0, VE: 0 } };
  const inSegment = { CO: new Set(members.CO.map((c) => c.id)), VE: new Set(members.VE.map((c) => c.id)) };
  for (const [email, country] of wanted) {
    const contact = byEmail.get(email);
    if (!contact) plan.create.push({ email, country });
    else if (contact.unsubscribed) continue;
    else if (!inSegment[country].has(contact.id)) plan.addToSegment.push({ contactId: contact.id, country });
    plan.recipients[country] += 1;
  }
  // Deleted accounts, or anyone without a recorded consent, stop receiving it.
  for (const country of COUNTRIES) {
    for (const contact of members[country]) {
      if (wanted.get(contact.email.toLowerCase()) !== country) plan.removeFromSegment.push({ contactId: contact.id, country });
    }
  }
  if (contacts.length + plan.create.length > NEWSLETTER_CONTACT_LIMIT) {
    throw new Error(`El boletín pasaría de ${NEWSLETTER_CONTACT_LIMIT} contactos, el tope gratis de Resend.`);
  }
  return plan;
}

export class ResendClient {
  constructor(
    private readonly apiKey: string,
    private readonly fetcher: typeof fetch = fetch,
    private readonly pauseMs = 150
  ) {}

  /** Errors name the operation and status only: logs are public. */
  private async request<T>(method: "GET" | "POST" | "DELETE", path: string, operation: string, body?: unknown): Promise<T> {
    await new Promise((resolve) => setTimeout(resolve, this.pauseMs));
    const response = await this.fetcher(`https://api.resend.com${path}`, {
      method,
      headers: { Authorization: `Bearer ${this.apiKey}`, "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(20_000)
    });
    if (!response.ok) throw new Error(`Resend respondió ${response.status} al ${operation}.`);
    return (await response.json()) as T;
  }

  private async listAll<T extends { id: string }>(path: string, operation: string): Promise<T[]> {
    const items: T[] = [];
    let after = "";
    for (let page = 0; page < 50; page++) {
      const separator = path.includes("?") ? "&" : "?";
      const result = await this.request<{ data: T[]; has_more?: boolean }>("GET", `${path}${separator}limit=100${after}`, operation);
      items.push(...result.data);
      if (!result.has_more || result.data.length === 0) return items;
      after = `&after=${encodeURIComponent(result.data[result.data.length - 1]!.id)}`;
    }
    throw new Error(`Demasiadas páginas al ${operation}.`);
  }

  contacts(segmentId?: string): Promise<Contact[]> {
    return this.listAll(segmentId ? `/contacts?segment_id=${encodeURIComponent(segmentId)}` : "/contacts", "leer los contactos");
  }
  segments(): Promise<Array<{ id: string; name: string }>> {
    return this.listAll("/segments", "leer los segmentos");
  }
  broadcasts(): Promise<Array<{ id: string; name: string | null }>> {
    return this.listAll("/broadcasts", "leer los boletines");
  }
  createSegment(name: string): Promise<{ id: string }> {
    return this.request("POST", "/segments", "crear un segmento", { name });
  }
  createContact(email: string, segmentId: string): Promise<unknown> {
    return this.request("POST", "/contacts", "crear un contacto", { email, unsubscribed: false, segments: [{ id: segmentId }] });
  }
  addToSegment(contactId: string, segmentId: string): Promise<unknown> {
    return this.request("POST", `/contacts/${contactId}/segments/${segmentId}`, "añadir a un segmento");
  }
  removeFromSegment(contactId: string, segmentId: string): Promise<unknown> {
    return this.request("DELETE", `/contacts/${contactId}/segments/${segmentId}`, "quitar de un segmento");
  }
  createDraft(country: NewsletterCountry, segmentId: string, name: string, html: string): Promise<{ id: string }> {
    return this.request("POST", "/broadcasts", "crear el borrador", {
      name,
      segment_id: segmentId,
      from: "BuscoTrabajo <noreply@buscotrabajo.co>",
      reply_to: "contacto@buscotrabajo.co",
      subject: newsletterSubject(country),
      html
    });
  }
}

/** Makes Resend match the consents. With execute=false it only reads. */
export async function syncContacts(
  client: ResendClient,
  subscribers: Subscriber[],
  execute: boolean
): Promise<{ plan: SyncPlan; segmentIds: Partial<Record<NewsletterCountry, string>> }> {
  const existing = await client.segments();
  const segmentIds: Partial<Record<NewsletterCountry, string>> = {};
  const members: Record<NewsletterCountry, Contact[]> = { CO: [], VE: [] };
  for (const country of COUNTRIES) {
    const id = existing.find((segment) => segment.name === NEWSLETTER_COUNTRIES[country].segment)?.id;
    if (!id) continue;
    segmentIds[country] = id;
    members[country] = await client.contacts(id);
  }
  const plan = planSync(subscribers, await client.contacts(), members);
  if (!execute) return { plan, segmentIds };

  for (const country of COUNTRIES) {
    if (!segmentIds[country] && plan.recipients[country] > 0) {
      segmentIds[country] = (await client.createSegment(NEWSLETTER_COUNTRIES[country].segment)).id;
    }
  }
  for (const item of plan.removeFromSegment) await client.removeFromSegment(item.contactId, segmentIds[item.country]!);
  for (const item of plan.addToSegment) await client.addToSegment(item.contactId, segmentIds[item.country]!);
  for (const item of plan.create) await client.createContact(item.email, segmentIds[item.country]!);
  for (const country of COUNTRIES) {
    if (!segmentIds[country]) continue;
    const active = (await client.contacts(segmentIds[country])).filter((contact) => !contact.unsubscribed).length;
    if (active !== plan.recipients[country]) {
      throw new Error(`${country}: Resend tiene ${active} destinatarios y se esperaban ${plan.recipients[country]}. No se crea el borrador.`);
    }
  }
  return { plan, segmentIds };
}
