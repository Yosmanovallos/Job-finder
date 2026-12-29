import { workplaceFromText } from "../colombia-location.js";
import { decodeEntities, htmlToText, isoDate, text } from "../text.js";
import type { BoardListing, HttpGet, ListOptions, RawAtsPosting } from "../types.js";
import { allowedUrl, readRobots } from "./site.js";

/**
 * JobScore public Atom 1.0 feed:
 * - `GET https://careers.jobscore.com/jobs/{slug}/feed.atom`
 * Each `<entry>` carries `<id>tag:jobscore.com,YYYY-MM-DD:/{jobId}</id>`, `<title>`,
 * `<link rel="alternate" href="..."/>`, `<category scheme="...#location|#department|#job_type" term="..."/>`,
 * `<updated>` / `<published>`, and `<content type="html">` in a single request.
 */

export const JOBSCORE_REF = /^[a-z0-9][a-z0-9_-]{0,80}$/;

function xmlTag(block: string, tag: string): string | null {
  const match = new RegExp(`<${tag}\\b[^>]*>([\\s\\S]*?)<\\/${tag}>`, "i").exec(block);
  if (!match) return null;
  const raw = match[1].trim();
  const cdata = /^<!\[CDATA\[([\s\S]*?)\]\]>$/.exec(raw);
  return cdata ? cdata[1].trim() : decodeEntities(raw);
}

function categoryTerm(entryXml: string, fragment: string): string | null {
  const re = new RegExp(
    `<category\\b[^>]*scheme\\s*=\\s*["'][^"']*#${fragment}["'][^>]*term\\s*=\\s*["']([^"']*)["']|<category\\b[^>]*term\\s*=\\s*["']([^"']*)["'][^>]*scheme\\s*=\\s*["'][^"']*#${fragment}["']`,
    "i"
  );
  const m = re.exec(entryXml);
  const val = m?.[1] ?? m?.[2];
  return val ? text(decodeEntities(val)) : null;
}

export async function listJobScore(ref: string, http: HttpGet, options: ListOptions = {}): Promise<BoardListing> {
  if (!JOBSCORE_REF.test(ref)) return { kind: "error", detail: "ats_ref con formato inválido" };
  const origin = "https://careers.jobscore.com";
  const feedUrl = `${origin}/jobs/${ref}/feed.atom`;
  const policy = await readRobots(origin, http);
  if (!allowedUrl(policy, feedUrl)) {
    return { kind: "error", detail: "bloqueado por robots.txt" };
  }

  const resp = await http(feedUrl, {
    accept: "application/atom+xml, application/xml, text/xml",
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
  if (resp.status === 404) return { kind: "not_found", detail: "JobScore respondió 404 para este tablero" };
  if (resp.status !== 200) return { kind: "error", detail: `HTTP ${resp.status}` };
  if (!/<feed[\s>]/i.test(resp.body)) {
    return { kind: "error", detail: "JobScore devolvió XML inesperado" };
  }

  const headerPart = resp.body.split(/<entry[\s>]/i)[0] ?? "";
  const companyName = text(xmlTag(headerPart, "subtitle"));
  const postings: RawAtsPosting[] = [];
  const seen = new Set<string>();

  for (const chunk of resp.body.split(/<entry[\s>]/i).slice(1)) {
    const end = chunk.search(/<\/entry>/i);
    const entryXml = end >= 0 ? chunk.slice(0, end) : chunk;
    const title = text(xmlTag(entryXml, "title"));
    if (!title) continue;

    const rawId = text(xmlTag(entryXml, "id")) ?? "";
    const tagMatch = /^tag:jobscore\.com,(\d{4}-\d{2}-\d{2}):\/([A-Za-z0-9_-]{4,60})$/i.exec(rawId);
    const altLinkMatch =
      /<link\b[^>]*rel\s*=\s*["']alternate["'][^>]*href\s*=\s*["']([^"']+)["']|<link\b[^>]*href\s*=\s*["']([^"']+)["'][^>]*rel\s*=\s*["']alternate["']/i.exec(
        entryXml
      );
    const rawHref = decodeEntities(altLinkMatch?.[1] ?? altLinkMatch?.[2] ?? "").trim();
    if (!rawHref && !tagMatch) continue;

    let applyUrl = `${origin}/careers/${ref}`;
    if (rawHref) {
      try {
        const u = new URL(rawHref, origin);
        u.searchParams.delete("ref");
        u.searchParams.delete("sid");
        u.hash = "";
        applyUrl = u.toString();
      } catch {
        // keep default applyUrl
      }
    }

    const externalId =
      tagMatch?.[2] ?? applyUrl.split("/").filter(Boolean).pop()?.slice(0, 80) ?? rawId.slice(0, 80);
    if (!externalId || seen.has(externalId)) continue;
    seen.add(externalId);

    const loc = categoryTerm(entryXml, "location");
    const locationTexts = loc ? [loc] : [];
    const department = categoryTerm(entryXml, "department");
    const employmentType = categoryTerm(entryXml, "job_type");
    const contentHtml = xmlTag(entryXml, "content");
    const descriptionText = contentHtml ? text(htmlToText(contentHtml)) : null;
    const publishedAt =
      isoDate(xmlTag(entryXml, "published")) ??
      isoDate(tagMatch?.[1]) ??
      isoDate(xmlTag(entryXml, "updated"));

    postings.push({
      externalId,
      title,
      applyUrl,
      locationTexts,
      countryCodes: [],
      structuredCity: null,
      workplace: workplaceFromText([title, ...locationTexts]),
      descriptionText,
      department,
      employmentType,
      publishedAt,
      validThrough: null,
      companyName,
      partial: descriptionText === null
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
