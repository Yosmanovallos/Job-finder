import "./require-isolated-database.js";
import assert from "node:assert/strict";
import { pool } from "../src/db/client.js";
import { loadSubscribers } from "../src/newsletter/resend.js";
import { newsletterSignupMetadata } from "../src/lib/newsletter-consent.js";

// The consent query against real PostgreSQL. auth.users belongs to Supabase,
// so only the columns it reads are created here, in the disposable database.
async function main() {
  await pool.query(`CREATE SCHEMA IF NOT EXISTS auth`);
  await pool.query(`CREATE TABLE IF NOT EXISTS auth.users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(), email TEXT, raw_user_meta_data JSONB,
    email_confirmed_at TIMESTAMPTZ, deleted_at TIMESTAMPTZ)`);
  const yes = newsletterSignupMetadata(true, "CO");
  const rows: Array<[string, unknown, boolean, boolean]> = [
    ["NL-Yes@example.test", yes, true, false],
    ["nl-ve@example.test", newsletterSignupMetadata(true, "VE"), true, false],
    ["nl-no@example.test", newsletterSignupMetadata(false, "CO"), true, false],
    ["nl-unconfirmed@example.test", yes, false, false],
    ["nl-deleted@example.test", yes, true, true],
    ["nl-null@example.test", null, true, false]
  ];
  for (const [email, metadata, confirmed, deleted] of rows) {
    await pool.query(
      `INSERT INTO auth.users (email, raw_user_meta_data, email_confirmed_at, deleted_at)
       VALUES ($1, $2, CASE WHEN $3 THEN NOW() END, CASE WHEN $4 THEN NOW() END)`,
      [email, metadata === null ? null : JSON.stringify(metadata), confirmed, deleted]
    );
  }
  const found = (await loadSubscribers(pool)).filter((row) => row.email.startsWith("nl-")).sort((a, b) => a.email.localeCompare(b.email));
  assert.deepEqual(found, [
    { email: "nl-ve@example.test", country: "VE" },
    { email: "nl-yes@example.test", country: "CO" }
  ]);
  await pool.query(`DELETE FROM auth.users WHERE lower(email) LIKE 'nl-%'`);
  console.log("✅ [PASSED] Solo cuentas confirmadas que marcaron la casilla reciben el boletín.");
  await pool.end();
}

main().catch((error) => {
  console.error("❌ [FAILED]", (error as Error)?.message || error);
  process.exit(1);
});
