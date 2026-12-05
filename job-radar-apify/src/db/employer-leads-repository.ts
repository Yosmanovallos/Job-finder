import { pool } from "./client.js";
import { LEAD_CONSENT_VERSION, type LeadInput } from "../lib/employers-page.js";

// schema.sql's employer-leads block. Inserts come only from
// POST /api/employer-leads after validateLead, with EMPLOYER_LEADS_ENABLED on.

export class EmployerLeadsUnavailableError extends Error {
  constructor() {
    super("Employer leads are not available yet.");
  }
}

export async function insertEmployerLead(input: LeadInput): Promise<void> {
  try {
    await pool.query(
      `INSERT INTO employer_leads (company, contact_name, contact_role, email, phone, interest, message, consent_version)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
      [input.company, input.contactName, input.contactRole, input.email, input.phone, input.interest, input.message, LEAD_CONSENT_VERSION]
    );
  } catch (error) {
    // 42P01 = undefined_table: the migration hasn't run.
    if ((error as { code?: string })?.code === "42P01") throw new EmployerLeadsUnavailableError();
    throw error;
  }
}

export interface LeadSummaryRow {
  created_at: Date;
  company: string;
  interest: string;
  status: string;
  email_domain: string;
}

/** Recent leads WITHOUT personal data (for workflow logs): company, interest, status, email domain. */
export async function listLeadSummaries(days: number, limit: number): Promise<LeadSummaryRow[]> {
  try {
    const { rows } = await pool.query<LeadSummaryRow>(
      `SELECT created_at, company, interest, status, split_part(email, '@', 2) AS email_domain
       FROM employer_leads WHERE created_at >= NOW() - ($1::int * INTERVAL '1 day')
       ORDER BY created_at DESC LIMIT $2`,
      [days, limit]
    );
    return rows;
  } catch (error) {
    if ((error as { code?: string })?.code === "42P01") throw new EmployerLeadsUnavailableError();
    throw error;
  }
}
