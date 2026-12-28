import { createHash } from "node:crypto";
import { createServer, type Server } from "node:http";

// The few Supabase Auth routes the site uses, on loopback, for the isolated
// tests and scripts/admin-preview.ts. Any e-mail and password sign in, so it
// must never be reachable from outside: it only listens on 127.0.0.1.

const encode = (value: unknown) => Buffer.from(JSON.stringify(value)).toString("base64url");

/** Shaped like a JWT, unsigned: the e-mail is the whole session. */
export const fakeToken = (email: string) =>
  `${encode({ alg: "none", typ: "JWT" })}.${encode({ sub: fakeUserId(email), email, exp: Math.floor(Date.now() / 1000) + 86_400 })}.fake`;

export function fakeUserId(email: string): string {
  const hex = createHash("sha256").update(email).digest("hex");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-4${hex.slice(13, 16)}-8${hex.slice(17, 20)}-${hex.slice(20, 32)}`;
}

const fakeUser = (email: string) => ({
  id: fakeUserId(email),
  aud: "authenticated",
  role: "authenticated",
  email,
  user_metadata: { full_name: email.split("@")[0] },
  app_metadata: { provider: "email" },
  created_at: "2026-12-01T00:00:00Z"
});

/** The account of a bearer token made by fakeToken, or null. */
export function fakeUserFromAuthorization(header: string | null | undefined) {
  try {
    const { email } = JSON.parse(Buffer.from((header ?? "").split(".")[1] ?? "", "base64url").toString("utf8")) as { email: string };
    return email ? fakeUser(email) : null;
  } catch {
    return null;
  }
}

export async function startFakeSupabase(port = 0): Promise<{ url: string; server: Server }> {
  const server = createServer(async (req, res) => {
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.setHeader("Access-Control-Allow-Headers", "*, authorization");
    res.setHeader("Access-Control-Allow-Methods", "GET, POST, PUT, OPTIONS");
    const json = (status: number, body: unknown) => {
      res.writeHead(status, { "Content-Type": "application/json" });
      res.end(JSON.stringify(body));
    };
    if (req.method === "OPTIONS") return void res.writeHead(204).end();
    const { pathname } = new URL(req.url ?? "/", "http://127.0.0.1");
    try {
      if (pathname === "/auth/v1/user") {
        const user = fakeUserFromAuthorization(req.headers.authorization);
        return user ? json(200, user) : json(401, { code: 401, error_code: "bad_jwt", msg: "invalid JWT" });
      }
      if (pathname === "/auth/v1/token") {
        const chunks: Buffer[] = [];
        for await (const chunk of req) chunks.push(chunk as Buffer);
        const body = JSON.parse(Buffer.concat(chunks).toString("utf8")) as { email?: string; refresh_token?: string };
        const email = body.email ?? body.refresh_token ?? "";
        return json(200, { access_token: fakeToken(email), token_type: "bearer", expires_in: 86_400, expires_at: Math.floor(Date.now() / 1000) + 86_400, refresh_token: email, user: fakeUser(email) });
      }
      if (pathname === "/auth/v1/logout") return void res.writeHead(204).end();
      return json(404, { msg: "not found" });
    } catch {
      return json(400, { msg: "invalid request" });
    }
  });
  await new Promise<void>((resolve, reject) => server.once("error", reject).listen(port, "127.0.0.1", resolve));
  const address = server.address();
  if (!address || typeof address === "string") throw new Error("Sin puerto.");
  return { url: `http://127.0.0.1:${address.port}`, server };
}
