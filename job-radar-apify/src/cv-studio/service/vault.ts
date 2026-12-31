import { createCipheriv, createDecipheriv, createHash, createHmac, hkdfSync, randomBytes } from "node:crypto";

// Cada CV se cifra con una clave que sale de tres cosas: el secreto del
// servidor, la cookie de la persona y el identificador del CV. En la base no
// queda la cookie (solo su huella), así que una copia de la base no abre nada.

export const newToken = () => randomBytes(32).toString("base64url");
export const TOKEN = /^[A-Za-z0-9_-]{43}$/;
export const hashToken = (token: string) => createHash("sha256").update(`cvt:${token}`).digest("hex");
/** Huella que no se puede revertir probando direcciones: necesita el secreto. */
export const seal = (secret: string, value: string) => createHmac("sha256", secret).update(value).digest("hex");

const keyFor = (secret: string, token: string, runId: string) => Buffer.from(hkdfSync("sha256", `${secret}.${token}`, runId, "cv-studio", 32));

export function encrypt(value: unknown, secret: string, token: string, runId: string): Buffer {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", keyFor(secret, token, runId), iv);
  const body = Buffer.concat([cipher.update(JSON.stringify(value), "utf8"), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), body]);
}

export function decrypt<T>(data: Buffer, secret: string, token: string, runId: string): T {
  const decipher = createDecipheriv("aes-256-gcm", keyFor(secret, token, runId), data.subarray(0, 12));
  decipher.setAuthTag(data.subarray(12, 28));
  return JSON.parse(Buffer.concat([decipher.update(data.subarray(28)), decipher.final()]).toString("utf8")) as T;
}
