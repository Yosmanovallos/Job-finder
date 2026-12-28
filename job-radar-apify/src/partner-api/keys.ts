import { createHash, randomBytes } from "node:crypto";

const LIVE_PREFIX = "bt_live_";
const LIVE_KEY = /^bt_live_[A-Za-z0-9_-]{43}$/;

/** Public on purpose: it only reads the fictitious data of the sandbox. */
export const SANDBOX_KEY = "bt_test_demo";

export function generateKey(): string {
  return LIVE_PREFIX + randomBytes(32).toString("base64url");
}

export function isLiveKeyShape(key: string): boolean {
  return LIVE_KEY.test(key);
}

/** 256 random bits need no salt or slow hash: they cannot be guessed. */
export function hashKey(key: string): string {
  return createHash("sha256").update(key).digest("hex");
}

/** Enough to recognise a key in a list, useless to use it. */
export function keyHint(key: string): string {
  return `${key.slice(0, LIVE_PREFIX.length + 4)}…${key.slice(-4)}`;
}
