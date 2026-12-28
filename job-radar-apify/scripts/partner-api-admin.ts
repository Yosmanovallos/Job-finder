/**
 * Clients, keys and sources of the partner API from a local terminal. The
 * same actions are in /admin/api, which is the easier way.
 * NEVER run it in GitHub Actions: it prints client names and new keys, and
 * the logs of this repository are public.
 *
 *   npx tsx scripts/partner-api-admin.ts list
 *   ... create-client --name "Empresa" --plan prueba [--ends-on AAAA-MM-DD] [--notes "..."]
 *   ... update-client --client 1 [--plan pro] [--status suspended] [--ends-on AAAA-MM-DD|none] [--limits '{"requests_per_day":2000}']
 *   ... issue-key --client 1 --label "Servidor" [--expires-on AAAA-MM-DD]
 *   ... revoke-key --key 3
 *   ... source --name "LinkedIn" --enabled false
 *
 * Add --dry-run to see what would change, and --allow-remote-db for production.
 */
import dotenv from "dotenv";
import { parseArgs } from "node:util";
import { assertDirectDatabaseAllowed } from "../src/direct/db-guard.js";

dotenv.config();

async function main() {
  if (process.env.GITHUB_ACTIONS) throw new Error("No se ejecuta en GitHub Actions: sus registros son públicos.");
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      name: { type: "string" },
      plan: { type: "string" },
      status: { type: "string" },
      "ends-on": { type: "string" },
      limits: { type: "string" },
      notes: { type: "string" },
      client: { type: "string" },
      label: { type: "string" },
      "expires-on": { type: "string" },
      key: { type: "string" },
      enabled: { type: "string" },
      "dry-run": { type: "boolean" },
      "allow-remote-db": { type: "boolean" }
    }
  });
  const command = positionals[0];
  assertDirectDatabaseAllowed(process.env.DATABASE_URL, process.argv);
  const admin = await import("../src/partner-api/clients.js");
  const { closePartnerPool } = await import("../src/partner-api/db.js");

  const input = {
    name: values.name,
    plan: values.plan,
    status: values.status,
    ends_on: values["ends-on"] === "none" ? null : values["ends-on"],
    overrides: values.limits === undefined ? undefined : JSON.parse(values.limits),
    notes: values.notes
  };
  const actions: Record<string, () => Promise<unknown>> = {
    list: async () => ({ refresh: await admin.lastRefresh(), clients: await admin.listClients(), sources: await admin.listSources() }),
    "create-client": async () => ({ client: await admin.createClient(input) }),
    "update-client": async () => (await admin.updateClient(Number(values.client), input), { ok: true }),
    "issue-key": () => admin.issueKey(Number(values.client), { label: values.label, expires_on: values["expires-on"] }),
    "revoke-key": async () => (await admin.revokeKey(Number(values.key)), { ok: true }),
    source: async () => {
      if (values.enabled !== "true" && values.enabled !== "false") throw new Error("--enabled debe ser true o false.");
      await admin.setSourceEnabled(values.name, values.enabled === "true");
      return { ok: true };
    }
  };
  const action = command ? actions[command] : undefined;
  if (!action) throw new Error(`Usa uno de: ${Object.keys(actions).join(", ")}.`);
  try {
    if (values["dry-run"] && command !== "list") {
      console.log(`[partner-api-admin] --dry-run: no se escribió nada. ${command}: ${JSON.stringify(values)}`);
      return;
    }
    console.log(JSON.stringify(await action(), null, 2));
    if (command === "issue-key") console.log("Guarda la clave ahora: no se vuelve a mostrar.");
  } finally {
    await closePartnerPool();
  }
}

main().catch((error) => {
  console.error("[partner-api-admin] Falló:", (error as Error)?.message || error);
  process.exit(1);
});
