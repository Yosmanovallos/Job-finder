import type { IncomingMessage, ServerResponse } from "node:http";
import {
  HIRING_BADGE_CACHE_CONTROL,
  parseHiringBadgeCountry,
  parseHiringBadgePath,
  renderHiringBadgeSvg
} from "../../lib/hiring-badge.js";

export interface OfficialBadgeCompany {
  companyName: string;
  activeJobs: number;
}

export function isHiringBadgeRoute(pathname: string): boolean {
  return pathname.startsWith("/api/badge/empresa/");
}

function text(res: ServerResponse, status: number, body: string, cacheControl: string): void {
  res.writeHead(status, {
    "Content-Type": "text/plain; charset=utf-8",
    "Cache-Control": cacheControl,
    "X-Content-Type-Options": "nosniff"
  });
  res.end(body);
}

/**
 * GET /api/badge/empresa/:slug.svg
 * 200 only for an official employer with a positive live count. The body
 * never echoes the requested slug.
 */
export async function handleHiringBadgeRoute(
  _req: IncomingMessage,
  res: ServerResponse,
  options: {
    pathname: string;
    method: string;
    country: string | null;
    loadOfficialCompany: (slug: string, country: "CO" | "VE") => Promise<OfficialBadgeCompany | null>;
  }
): Promise<boolean> {
  const parsed = parseHiringBadgePath(options.pathname);
  if (!parsed) return false;
  if (options.method !== "GET" && options.method !== "HEAD") {
    res.writeHead(405, { Allow: "GET, HEAD", "Cache-Control": "no-store" });
    res.end();
    return true;
  }
  const country = parseHiringBadgeCountry(options.country);
  if (!country) {
    text(res, 404, options.method === "HEAD" ? "" : "Not found", "public, max-age=300");
    return true;
  }
  let company: OfficialBadgeCompany | null;
  try {
    company = await options.loadOfficialCompany(parsed.slug, country);
  } catch {
    text(res, 503, options.method === "HEAD" ? "" : "Unavailable", "no-store");
    return true;
  }
  if (
    !company ||
    typeof company.companyName !== "string" ||
    company.companyName.trim() === "" ||
    !Number.isInteger(company.activeJobs) ||
    company.activeJobs < 1
  ) {
    text(res, 404, options.method === "HEAD" ? "" : "Not found", "public, max-age=300");
    return true;
  }
  const svg = renderHiringBadgeSvg({ companyName: company.companyName, activeJobs: company.activeJobs });
  res.writeHead(200, {
    "Content-Type": "image/svg+xml",
    "Cache-Control": HIRING_BADGE_CACHE_CONTROL,
    "X-Content-Type-Options": "nosniff"
  });
  res.end(options.method === "HEAD" ? undefined : svg);
  return true;
}
