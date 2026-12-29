import { workplaceFromText } from "../colombia-location.js";
import { decodeEntities, htmlToText, isoDate, text } from "../text.js";
import type { BoardListing, HttpGet, ListOptions, RawAtsPosting } from "../types.js";
import { allowedUrl, readRobots } from "./site.js";

/**
 * Trakstar Hire (formerly Recruiterbox) public RSS 2.0 job feed:
 * - `GET https://{subdomain}.hire.trakstar.com/jobfeeds/{subdomain}`
 * Each `<item>` carries `<title>`, `<link>`, `<pubDate>`, and an HTML `<description>`
 * containing `Location: ...`, `data-test-company-name`, `data-test-location-workplace-type`,
 * and the full job description in a single HTTP request.
 */

export const TRAKSTAR_REF = /^[a-z0-9](?:[a-z0-9-]{0,62}[a-z0-9])?$/;

function xmlTag(block: string, tag: string): string | null {
  const match = new RegExp(`<${tag}\\b[^>]*>([\\s\\S]*?)<\\/${tag}>`, "i").exec(block);
  if (!match) return null;
  const raw = match[1].trim();
  const cdata = /^<!\[CDATA\[([\s\S]*?)\]\]>$/.exec(raw);
  return cdata ? cdata[1].trim() : decodeEntities(raw);
}

export async function listTrakstar(ref: string, http: HttpGet, options: ListOptions = {}): Promise<BoardListing> {
  if (!TRAKSTAR_REF.test(ref)) return { kind: "error", detail: "ats_ref con formato inválido" };
  const origin = `https://${ref}.hire.trakstar.com`;
  const feedUrl = `${origin}/jobfeeds/${ref}`;
  const policy = await readRobots(origin, http);
  if (!allowedUrl(policy, feedUrl)) {
    return { kind: "error", detail: "bloqueado por robots.txt" };
  }

  const resp = await http(feedUrl, {
    accept: "application/rss+xml, application/xml, text/xml",
    ifNoneMatch: options.ifNoneMatch ?? undefined,
    ifModifiedSince: options.ifModifiedSince ?? undefined
  });
  if (resp.status === 304) {
    return {
      kind: "not_modified",
      detail: "HTTP 304 Not Modified",
      etag: resp.headers?.etag ?? options.ifNoneMatch ?? null,
      lastModified: resp.headers?.["last-modified"] ?? options.ifModifiedSince ?? null
    };
  }
  if (resp.status === 404) return { kind: "not_found", detail: "Trakstar Hire respondió 404 para este tablero" };
  if (resp.status !== 200) return { kind: "error", detail: `HTTP ${resp.status}` };
  if (!/<rss[\s>]/i.test(resp.body) && !/<channel[\s>]/i.test(resp.body)) {
    return { kind: "error", detail: "Trakstar Hire devolvió XML inesperado" };
  }

  const postings: RawAtsPosting[] = [];
  const seen = new Set<string>();

  for (const chunk of resp.body.split(/<item[\s>]/i).slice(1)) {
    const end = chunk.search(/<\/item>/i);
    const itemXml = end >= 0 ? chunk.slice(0, end) : chunk;
    const title = text(xmlTag(itemXml, "title"));
    const rawLink = text(xmlTag(itemXml, "link")) ?? text(xmlTag(itemXml, "guid"));
    if (!title || !rawLink) continue;

    let applyUrl = rawLink;
    let externalId = rawLink;
    try {
      const parsedUrl = new URL(rawLink, origin);
      parsedUrl.protocol = "https:";
      parsedUrl.hash = "";
      applyUrl = parsedUrl.toString();
      const seg = parsedUrl.pathname.split("/").filter(Boolean).pop();
      if (seg) externalId = seg;
    } catch {
      continue;
    }
    if (seen.has(externalId)) continue;
    seen.add(externalId);

    const descHtml = xmlTag(itemXml, "description") ?? "";
    const companyMatch = /data-test-company-name[^>]*>([\s\S]*?)<\/[a-z0-9]+>/i.exec(descHtml);
    const workplaceMatch = /data-test-location-workplace-type[^>]*>([\s\S]*?)<\/[a-z0-9]+>/i.exec(descHtml);
    const plainDesc = text(htmlToText(descHtml));

    const locationTexts: string[] = [];
    const htmlLocMatch = /Location\s*:\s*([^<\r\n]+)/i.exec(descHtml);
    if (htmlLocMatch) {
      const cleaned = text(decodeEntities(htmlLocMatch[1]));
      if (cleaned) locationTexts.push(cleaned);
    }
    const locLineMatch = /(?:^|\n)\s*Location\s*:\s*([^\n]+)/i.exec(plainDesc ?? "");
    if (locLineMatch) {
      const cleaned = text(locLineMatch[1]);
      if (cleaned && !locationTexts.includes(cleaned)) locationTexts.push(cleaned);
    }
    const dataLocMatch = /data-test-location(?:-name)?[^>]*>([\s\S]*?)<\/[a-z0-9]+>/i.exec(descHtml);
    if (dataLocMatch) {
      const cleaned = text(htmlToText(dataLocMatch[1]));
      if (cleaned && !locationTexts.includes(cleaned)) locationTexts.push(cleaned);
    }

    const workplaceHint = workplaceMatch ? text(htmlToText(workplaceMatch[1])) : null;
    const companyName = companyMatch ? text(htmlToText(companyMatch[1])) : null;

    postings.push({
      externalId,
      title,
      applyUrl,
      locationTexts,
      countryCodes: [],
      structuredCity: null,
      workplace: workplaceFromText(
        [workplaceHint, title, ...locationTexts].filter((v): v is string => Boolean(v))
      ),
      descriptionText: plainDesc,
      department: null,
      employmentType: null,
      publishedAt: isoDate(xmlTag(itemXml, "pubDate")),
      validThrough: null,
      companyName,
      partial: plainDesc === null
    });
  }

  return {
    kind: "complete",
    boardTotal: postings.length,
    postings,
    etag: resp.headers?.etag ?? null,
    lastModified: resp.headers?.["last-modified"] ?? null
  };
}
