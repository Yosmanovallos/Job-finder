import { PARTNER_API_PREFIX, PARTNER_PUBLIC_ORIGIN } from "./config.js";
import type { Context, Endpoint, FileResult } from "./endpoints.js";
import { SANDBOX_KEY } from "./keys.js";
import { encodeCursor, parseParams } from "./params.js";
import { SANDBOX_PLAN, SANDBOX_USAGE, SandboxStore } from "./store-sandbox.js";

// The examples of the docs page. The answers are not written by hand: each
// endpoint runs here with the fictitious data of the public test key.

const BASE = `${PARTNER_PUBLIC_ORIGIN}${PARTNER_API_PREFIX}`;
const MAX_ITEMS = 3;

export function exampleUrl(endpoint: Endpoint): string {
  const path = endpoint.path.replace("{id}", endpoint.idParam?.example ?? "");
  if (endpoint.path === "/changes") return `${BASE}/changes?cursor=TU_CURSOR`;
  if (endpoint.path === "/jobs") return `${BASE}/jobs?q=datos&limit=1`;
  return `${BASE}${path}${endpoint.params.limit ? "?limit=1" : ""}`;
}

export interface Snippet {
  label: string;
  lang: "shell" | "js" | "python";
  body: string;
}

export function snippets(endpoint: Endpoint): Snippet[] {
  const url = exampleUrl(endpoint);
  const isFile = !endpoint.schema;
  return [
    { label: "cURL", lang: "shell", body: `curl "${url}" \\\n  -H "Authorization: Bearer ${SANDBOX_KEY}"${isFile ? " \\\n  -o vacantes.jsonl.gz" : ""}` },
    {
      label: "JavaScript",
      lang: "js",
      body: `${isFile ? 'import { writeFile } from "node:fs/promises";\n\n' : ""}const res = await fetch("${url}", {
  headers: { Authorization: "Bearer ${SANDBOX_KEY}" }
});
${isFile ? 'await writeFile("vacantes.jsonl.gz", Buffer.from(await res.arrayBuffer()));' : "const { data } = await res.json();"}`
    },
    {
      label: "Python",
      lang: "python",
      body: `import requests

res = requests.get(
    "${url}",
    headers={"Authorization": "Bearer ${SANDBOX_KEY}"},
    timeout=30,
)
${isFile ? 'open("vacantes.jsonl.gz", "wb").write(res.content)' : 'data = res.json()["data"]'}`
    }
  ];
}

/** Keeps the first items of long lists. */
function shorten(value: unknown, onCut: () => void): unknown {
  if (Array.isArray(value)) {
    if (value.length > MAX_ITEMS) onCut();
    return value.slice(0, MAX_ITEMS).map((item) => shorten(item, onCut));
  }
  if (value && typeof value === "object") return Object.fromEntries(Object.entries(value).map(([name, item]) => [name, shorten(item, onCut)]));
  return value;
}

export async function exampleResponse(endpoint: Endpoint): Promise<{ body: string; cut: boolean; isFile: boolean }> {
  const store = new SandboxStore();
  // Its data has a fixed date; /status must not look delayed here.
  const state = { ...(await store.state()), refreshed_at: new Date().toISOString() };
  const search = new URL(exampleUrl(endpoint)).searchParams;
  // From here on the sandbox has one new and one closed vacancy.
  if (endpoint.path === "/changes") search.set("cursor", encodeCursor("changes", [state.max_seq - 2]));
  const context: Context = {
    store,
    state,
    plan: SANDBOX_PLAN,
    maxSeq: state.max_seq,
    params: parseParams(endpoint.params, search),
    id: endpoint.idParam?.example ?? "",
    charge: async (nums) => ({ allowed: nums.length, used: 0 }),
    usage: async () => SANDBOX_USAGE
  };
  const result = await endpoint.handler(context);
  if ("file" in result) {
    const { file } = result as FileResult;
    const headers = ["Content-Type: application/gzip", `Content-Disposition: attachment; filename="${file.name}"`, `X-Change-Cursor: ${file.changeCursor}`, `X-Total-Jobs: ${file.jobs}`];
    return { body: headers.join("\n"), cut: false, isFile: true };
  }
  let cut = false;
  const body = JSON.stringify(shorten(result, () => (cut = true)), null, 2);
  return { body, cut, isFile: false };
}
