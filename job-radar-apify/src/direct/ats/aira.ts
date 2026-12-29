import { z } from "zod";
import { matchColombia, normalizeCountryCode, workplaceFromText } from "../colombia-location.js";
import { decodeEntities, isoDate, safeJson, text } from "../text.js";
import type { BoardListing, HttpGet, ListOptions, RawAtsPosting, Workplace } from "../types.js";
import { extractJsonLdPostingsFromHtml } from "./jsonld-site.js";
import { allowedUrl, readRobots } from "./site.js";

/**
 * Aira corporate career portals (`https://jobs.airavirtual.com/{slug}`).
 * - Portal HTML embeds `:data-endpoint="'https://gcs-files.airavirtual.com/public/feeds/aira_{slug}.json?...'"`.
 * - Feed JSON contains the complete offer list (`offers[]`) and employer dictionary (`companies`).
 * - Detail page (`https://login.airavirtual.com/postula/{token}`) publishes `Schema.org/JobPosting`
 *   JSON-LD (`description`, `datePosted`, `validThrough`), read under `options.detailBudget`
 *   for unseen Colombian offers.
 */

export const AIRA_REF = /^[a-z0-9][a-z0-9_-]{0,80}$/;

const AiraOffer = z
  .object({
    id: z.union([z.string(), z.number()]),
    name: z.string(),
    owner_company: z.union([z.string(), z.number()]).nullable().optional(),
    confidential: z.union([z.number(), z.boolean()]).nullable().optional(),
    city: z.string().nullable().optional(),
    region: z.string().nullable().optional(),
    country: z.string().nullable().optional(),
    hire_mode: z.string().nullable().optional(),
    remote_work: z.string().nullable().optional(),
    area: z.string().nullable().optional(),
    link: z.string().nullable().optional(),
    published_at: z.string().nullable().optional()
  })
  .passthrough();

const AiraFeed = z
  .object({
    offers: z.array(AiraOffer),
    companies: z.record(z.string(), z.union([z.string(), z.object({ name: z.string().nullable().optional() }).passthrough()])).nullable().optional()
  })
  .passthrough();

const HIRE_MODES: Record<string, string> = {
  FULL_TIME: "Tiempo completo",
  PART_TIME: "Medio tiempo",
  INTERN: "Prácticas",
  INTERNSHIP: "Prácticas",
  TEMPORARY: "Temporal",
  FREELANCE: "Contrato"
};

function humanizeSlugPart(raw: string): string {
  return raw
    .trim()
    .replace(/_/g, " ")
    .replace(/\s+/g, " ")
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
}

function parseAiraLocation(cityField: string | null | undefined, regionField: string | null | undefined, countryField: string | null | undefined) {
  const rawToken = text(cityField) ?? text(regionField) ?? "";
  const segments = rawToken
    .split("##")
    .map((s) => humanizeSlugPart(s))
    .filter(Boolean);
  const countryRaw = text(countryField) ? humanizeSlugPart(countryField!) : segments[0] ?? null;
  const city = segments.length >= 3 ? segments[2] : null;
  const region = segments.length >= 2 ? segments[1] : null;

  const parts = [city, region, countryRaw].filter((v): v is string => Boolean(v));
  const locationTexts = parts.length > 0 ? [parts.join(", ")] : [];
  const countryCodes: string[] = [];
  let structuredCity: string | null = null;
  if (countryRaw) {
    const norm = normalizeCountryCode(countryRaw);
    if (norm === "CO") {
      countryCodes.push("CO");
      structuredCity = city;
    } else if (/^[A-Z]{2,3}$/.test(norm)) {
      countryCodes.push(norm);
    }
  }
  return { locationTexts, countryCodes, structuredCity };
}

function resolveAiraWorkplace(remoteWork: string | null | undefined): Workplace | null {
  const code = (remoteWork ?? "").trim().toUpperCase();
  if (code === "NO_REMOTE" || code === "ONSITE" || code === "ON_SITE") return "onsite";
  if (code === "HYBRID" || code === "PARTIAL_REMOTE" || code === "MIXED") return "hybrid";
  if (code === "REMOTE" || code === "FULL_REMOTE" || code === "TELEWORK") return "remote";
  return remoteWork ? workplaceFromText([remoteWork]) : null;
}

function resolveAiraCompanyName(
  companies: z.infer<typeof AiraFeed>["companies"],
  ownerCompany: string | number | null | undefined,
  confidential: number | boolean | null | undefined
): string | null {
  if (confidential === 1 || confidential === true) return null;
  if (ownerCompany === null || ownerCompany === undefined || !companies) return null;
  const entry = companies[String(ownerCompany)];
  if (typeof entry === "string") return text(entry);
  if (entry && typeof entry === "object") return text(entry.name);
  return null;
}

export async function listAira(ref: string, http: HttpGet, options: ListOptions = {}): Promise<BoardListing> {
  if (!AIRA_REF.test(ref)) return { kind: "error", detail: "ats_ref con formato inválido" };
  const origin = "https://jobs.airavirtual.com";
  const pageUrl = `${origin}/${ref}`;
  const policy = await readRobots(origin, http);
  if (!allowedUrl(policy, pageUrl)) {
    return { kind: "error", detail: "bloqueado por robots.txt" };
  }

  const pageResp = await http(pageUrl, {
    accept: "text/html",
    ifNoneMatch: options.ifNoneMatch ?? undefined,
    ifModifiedSince: options.ifModifiedSince ?? undefined
  });
  if (pageResp.status === 304) {
    return {
      kind: "not_modified",
      detail: "HTTP 304 Not Modified",
      etag: pageResp.headers?.etag ?? options.ifNoneMatch ?? null,
      lastModified: pageResp.headers?.["last-modified"] ?? options.ifModifiedSince ?? null
    };
  }
  if (pageResp.status === 404) return { kind: "not_found", detail: "Aira respondió 404 para este portal" };
  if (pageResp.status !== 200) return { kind: "error", detail: `HTTP ${pageResp.status}` };

  const endpointMatch = /:data-endpoint\s*=\s*"'?(https:\/\/gcs-files\.airavirtual\.com\/public\/feeds\/[^"']+?)'?"/i.exec(
    pageResp.body
  );
  if (!endpointMatch) {
    return { kind: "error", detail: "Aira no expuso data-endpoint del feed público" };
  }
  const feedUrl = decodeEntities(endpointMatch[1]);
  const feedResp = await http(feedUrl);
  if (feedResp.status === 404) return { kind: "not_found", detail: "feed público de Aira respondió 404" };
  if (feedResp.status !== 200) return { kind: "error", detail: `HTTP ${feedResp.status} en feed de Aira` };

  const parsed = AiraFeed.safeParse(safeJson(feedResp.body));
  if (!parsed.success) return { kind: "error", detail: "feed de Aira con forma inesperada" };

  const known = options.knownIds ?? new Set<string>();
  let budget = options.detailBudget ?? 0;
  let detailOriginPolicyChecked = false;
  let detailPolicy = policy;
  const postings: RawAtsPosting[] = [];

  for (const offer of parsed.data.offers) {
    const externalId = String(offer.id);
    const { locationTexts, countryCodes, structuredCity } = parseAiraLocation(offer.city, offer.region, offer.country);
    const rawLink = text(offer.link);
    const applyUrl = rawLink && /^https:\/\/[a-z0-9.-]*airavirtual\.com\//i.test(rawLink) ? rawLink : pageUrl;
    const hireKey = (offer.hire_mode ?? "").trim().toUpperCase();
    const employmentType = HIRE_MODES[hireKey] ?? text(offer.hire_mode);
    const department = text(offer.area) ? humanizeSlugPart(offer.area!) : null;
    const companyName = resolveAiraCompanyName(parsed.data.companies, offer.owner_company, offer.confidential);

    let descriptionText: string | null = null;
    let publishedAt = isoDate(offer.published_at);
    let validThrough: string | null = null;

    const isColombia = matchColombia({ locationTexts, countryCodes, structuredCity }) !== null;
    if (isColombia && !known.has(externalId) && budget > 0 && applyUrl !== pageUrl) {
      const detailOrigin = new URL(applyUrl).origin;
      if (!detailOriginPolicyChecked) {
        detailOriginPolicyChecked = true;
        detailPolicy = detailOrigin === origin ? policy : await readRobots(detailOrigin, http);
      }
      if (allowedUrl(detailPolicy, applyUrl)) {
        budget--;
        let detailResp = await http(applyUrl, { accept: "text/html" }).catch(() => null);
        if (detailResp && (detailResp.status === 301 || detailResp.status === 302) && detailResp.headers?.location) {
          try {
            const redir = new URL(detailResp.headers.location, detailOrigin);
            if (redir.origin === detailOrigin && allowedUrl(detailPolicy, redir.toString())) {
              detailResp = await http(redir.toString(), { accept: "text/html" }).catch(() => null);
            }
          } catch {
            // keep initial response
          }
        }
        if (detailResp && detailResp.status === 200) {
          const jsonLd = extractJsonLdPostingsFromHtml(detailResp.body, applyUrl, detailOrigin)[0];
          if (jsonLd) {
            descriptionText = jsonLd.descriptionText;
            publishedAt = jsonLd.publishedAt ?? publishedAt;
            validThrough = jsonLd.validThrough;
          }
        }
      }
    }

    postings.push({
      externalId,
      title: offer.name.trim(),
      applyUrl,
      locationTexts,
      countryCodes,
      structuredCity,
      workplace: resolveAiraWorkplace(offer.remote_work),
      descriptionText,
      department,
      employmentType,
      publishedAt,
      validThrough,
      companyName,
      partial: descriptionText === null
    });
  }

  return {
    kind: "complete",
    boardTotal: postings.length,
    postings,
    etag: pageResp.headers?.etag ?? null,
    lastModified: pageResp.headers?.["last-modified"] ?? null
  };
}
