/**
 * Weekly newsletter consent (openspec/changes/weekly-newsletter). Asked in
 * one place only: the checkbox of the email signup form (owner decision
 * 2026-12-23). It travels in the signup metadata, so it survives a
 * confirmation link opened in another browser and needs no table of its own.
 * The date is the account's own created_at, set by Supabase.
 */
export const NEWSLETTER_CONSENT_TEXT =
  "Quiero recibir por correo vacantes nuevas cada semana. Puedo darme de baja cuando quiera.";
/** Change it whenever the text above changes. */
export const NEWSLETTER_CONSENT_VERSION = "2026-12-23";
export const NEWSLETTER_METADATA_KEY = "bt_newsletter";

export type NewsletterCountry = "CO" | "VE";

export function newsletterSignupMetadata(accepted: boolean, country: string): Record<string, unknown> {
  if (!accepted) return {};
  return { [NEWSLETTER_METADATA_KEY]: { version: NEWSLETTER_CONSENT_VERSION, country: country === "VE" ? "VE" : "CO" } };
}
