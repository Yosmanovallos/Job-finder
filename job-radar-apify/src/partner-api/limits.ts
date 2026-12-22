import type { ServerResponse } from "node:http";
import { PartnerError } from "./errors.js";

// In-memory limits of one process. The vacancy quota is not here: it is exact
// and lives in the database (metering.ts).

/** Token bucket: `perSecond` sustained, bursts of twice that. */
export class RateLimiter {
  private readonly buckets = new Map<number, { tokens: number; at: number }>();

  take(clientId: number, perSecond: number, now = Date.now()): void {
    const capacity = perSecond * 2;
    const bucket = this.buckets.get(clientId) ?? { tokens: capacity, at: now };
    bucket.tokens = Math.min(capacity, bucket.tokens + ((now - bucket.at) / 1000) * perSecond);
    bucket.at = now;
    this.buckets.set(clientId, bucket);
    if (bucket.tokens < 1) throw new PartnerError("rate_limit_exceeded", `Tu plan admite ${perSecond} por segundo. Espera y reintenta.`, 1);
    bucket.tokens -= 1;
  }
}

export class ClientConcurrency {
  private readonly active = new Map<number, number>();

  enter(clientId: number, max: number): () => void {
    const current = this.active.get(clientId) ?? 0;
    if (current >= max) throw new PartnerError("too_many_concurrent_requests", `Tu plan admite ${max} a la vez. Espera a que termine la anterior.`, 1);
    this.active.set(clientId, current + 1);
    let done = false;
    return () => {
      if (done) return;
      done = true;
      const left = (this.active.get(clientId) ?? 1) - 1;
      if (left > 0) this.active.set(clientId, left);
      else this.active.delete(clientId);
    };
  }
}

/** At most `max` tasks at once; the rest wait in a short queue or get 503. */
export class Gate {
  private active = 0;
  private readonly waiting: Array<() => void> = [];

  constructor(
    private readonly max: number,
    private readonly queueMax: number,
    private readonly waitMs: number
  ) {}

  async enter(): Promise<() => void> {
    if (this.active < this.max) this.active += 1;
    else {
      if (this.waiting.length >= this.queueMax) throw new PartnerError("server_busy", undefined, 5);
      await new Promise<void>((resolve, reject) => {
        const timer = setTimeout(() => {
          this.waiting.splice(this.waiting.indexOf(admit), 1);
          reject(new PartnerError("server_busy", undefined, 5));
        }, this.waitMs);
        const admit = () => {
          clearTimeout(timer);
          resolve();
        };
        this.waiting.push(admit);
      });
    }
    let done = false;
    return () => {
      if (done) return;
      done = true;
      const next = this.waiting.shift();
      // The slot passes straight to the next one in line.
      if (next) next();
      else this.active -= 1;
    };
  }
}

/** Counts events per IP in fixed windows, with bounded memory. */
export class IpWindow {
  private readonly hits = new Map<string, { count: number; until: number }>();

  constructor(
    private readonly limit: number,
    private readonly windowMs: number,
    private readonly maxIps = 10_000
  ) {}

  blocked(ip: string, now = Date.now()): boolean {
    const entry = this.hits.get(ip);
    return entry !== undefined && entry.until > now && entry.count >= this.limit;
  }

  /** Takes back one event. */
  undo(ip: string): void {
    const entry = this.hits.get(ip);
    if (entry && entry.count > 0) entry.count -= 1;
  }

  add(ip: string, now = Date.now()): void {
    const entry = this.hits.get(ip);
    if (entry && entry.until > now) {
      entry.count += 1;
      return;
    }
    this.hits.delete(ip);
    if (this.hits.size >= this.maxIps) {
      for (const [key, value] of this.hits) if (value.until <= now) this.hits.delete(key);
      if (this.hits.size >= this.maxIps) this.hits.delete(this.hits.keys().next().value!);
    }
    this.hits.set(ip, { count: 1, until: now + this.windowMs });
  }
}

/** Resolves when the answer has left, so a client that does not read keeps its own slot. */
export function delivered(res: ServerResponse, maxMs: number): Promise<void> {
  return new Promise((resolve) => {
    if (res.writableFinished || res.destroyed) return resolve();
    const deadline = setTimeout(() => res.destroy(), maxMs);
    const done = () => {
      clearTimeout(deadline);
      res.off("finish", done);
      res.off("close", done);
      resolve();
    };
    res.once("finish", done);
    res.once("close", done);
  });
}
