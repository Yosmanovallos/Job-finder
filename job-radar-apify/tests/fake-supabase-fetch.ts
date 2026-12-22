import { fakeUserFromAuthorization } from "./fake-supabase.js";

// Preloaded into the isolated test server: answers Supabase's "who is this
// token" in memory. The isolated runs cannot open a second port.
const realFetch = globalThis.fetch;
globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
  const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
  if (!url.includes("/auth/v1/user")) return realFetch(input, init);
  const user = fakeUserFromAuthorization(new Headers(init?.headers).get("authorization"));
  return new Response(JSON.stringify(user ?? { code: 401, error_code: "bad_jwt", msg: "invalid JWT" }), {
    status: user ? 200 : 401,
    headers: { "Content-Type": "application/json" }
  });
}) as typeof fetch;
