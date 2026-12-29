import { z } from "zod";
import { matchColombia, normalizeCountryCode, workplaceFromText } from "../colombia-location.js";
import { htmlToText, isoDate, safeJson, text } from "../text.js";
import type { BoardListing, HttpGet, ListOptions, RawAtsPosting } from "../types.js";
import { allowedUrl, readRobots } from "./site.js";

/**
 * UKG Pro Recruiting / UltiPro JobBoard public endpoints:
 * - ats_ref = `{host}/{tenant}/{boardId}` where host is `recruiting.ultipro.com` or `recruiting2.ultipro.com`.
 * - Listing: `POST https://{host}/{tenant}/JobBoard/{boardId}/JobBoardView/LoadSearchResults`
 * - Detail:  `GET  https://{host}/{tenant}/JobBoard/{boardId}/OpportunityDetail?opportunityId={Id}`
 *   embeds `CandidateOpportunityDetail({...})` with the full HTML `Description`.
 */

export const ULTIPRO_REF =
  /^(recruiting2?\.ultipro\.com)\/([A-Za-z0-9_-]{3,40})\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i;

const PAGE_SIZE = 50;
const MAX_PAGES = 10;

const UltiProOpportunity = z
  .object({
    Id: z.string(),
    Title: z.string(),
    PostedDate: z.string().nullable().optional(),
    FullTime: z.boolean().nullable().optional(),
    JobCategoryName: z.string().nullable().optional(),
    BriefDescription: z.string().nullable().optional(),
    Locations: z
      .array(
        z
          .object({
            LocalizedDescription: z.string().nullable().optional(),
            LocalizedName: z.string().nullable().optional(),
            Address: z
              .object({
                City: z.string().nullable().optional(),
                State: z.union([z.string(), z.object({ Name: z.string().nullable().optional(), Code: z.string().nullable().optional() }).passthrough()]).nullable().optional(),
                Country: z
                  .object({
                    Name: z.string().nullable().optional(),
                    Code: z.string().nullable().optional()
                  })
                  .passthrough()
                  .nullable()
                  .optional()
              })
              .passthrough()
              .nullable()
              .optional()
          })
          .passthrough()
      )
      .nullable()
      .optional()
  })
  .passthrough();

const UltiProSearchResponse = z
  .object({
    totalCount: z.number().nullable().optional(),
    opportunities: z.array(UltiProOpportunity)
  })
  .passthrough();

function extractCandidateOpportunityJson(html: string): Record<string, unknown> | null {
  const marker = "CandidateOpportunityDetail(";
  const idx = html.indexOf(marker);
  if (idx < 0) return null;
  const start = html.indexOf("{", idx + marker.length);
  if (start < 0) return null;
  let depth = 0;
  let inString = false;
  let escaped = false;
  const maxEnd = Math.min(html.length, start + 300_000);
  for (let i = start; i < maxEnd; i++) {
    const ch = html[i];
    if (inString) {
      if (escaped) escaped = false;
      else if (ch === "\\") escaped = true;
      else if (ch === '"') inString = false;
      continue;
    }
    if (ch === '"') {
      inString = true;
    } else if (ch === "{") {
      depth++;
    } else if (ch === "}") {
      depth--;
      if (depth === 0) {
        const parsed = safeJson(html.slice(start, i + 1));
        return parsed && typeof parsed === "object" ? (parsed as Record<string, unknown>) : null;
      }
    }
  }
  return null;
}

export async function listUltiPro(ref: string, http: HttpGet, options: ListOptions = {}): Promise<BoardListing> {
  const match = ULTIPRO_REF.exec(ref);
  if (!match) return { kind: "error", detail: "ats_ref con formato inválido" };
  const [, rawHost, tenant, boardId] = match;
  const host = rawHost.toLowerCase();
  const origin = `https://${host}`;
  const boardBase = `${origin}/${tenant}/JobBoard/${boardId}`;
  const searchUrl = `${boardBase}/JobBoardView/LoadSearchResults`;

  const policy = await readRobots(origin, http);
  if (!allowedUrl(policy, searchUrl)) {
    return { kind: "error", detail: "bloqueado por robots.txt" };
  }

  const allOpps: z.infer<typeof UltiProOpportunity>[] = [];
  let totalExpected: number | null = null;

  for (let page = 0; page < MAX_PAGES; page++) {
    const resp = await http(searchUrl, {
      json: {
        opportunitySearch: { Top: PAGE_SIZE, Skip: page * PAGE_SIZE, QueryString: "", Filters: [] },
        matchCriteria: {
          PreferredJobs: [],
          Educations: [],
          LicenseAndCertifications: [],
          Skills: [],
          hasNoLicenses: false,
          SkippedSkills: []
        }
      }
    });
    if (resp.status === 404) return { kind: "not_found", detail: "UltiPro respondió 404 para este tablero" };
    if (resp.status !== 200) return { kind: "error", detail: `HTTP ${resp.status} en página ${page + 1}` };

    const parsed = UltiProSearchResponse.safeParse(safeJson(resp.body));
    if (!parsed.success) return { kind: "error", detail: "UltiPro devolvió JSON inesperado" };
    const batch = parsed.data.opportunities;
    if (totalExpected === null) totalExpected = parsed.data.totalCount ?? batch.length;
    allOpps.push(...batch);
    if (batch.length < PAGE_SIZE || allOpps.length >= totalExpected) break;
  }

  const known = options.knownIds ?? new Set<string>();
  let budget = options.detailBudget ?? 0;
  const postings: RawAtsPosting[] = [];
  const seen = new Set<string>();

  for (const opp of allOpps) {
    const externalId = opp.Id;
    if (seen.has(externalId)) continue;
    seen.add(externalId);

    const locationTexts: string[] = [];
    const countryCodes: string[] = [];
    let structuredCity: string | null = null;
    const locs = opp.Locations ?? [];
    let locsWithCountry = 0;

    for (const loc of locs) {
      const city = text(loc.Address?.City);
      const rawState = loc.Address?.State;
      const state =
        typeof rawState === "string"
          ? text(rawState)
          : rawState && typeof rawState === "object"
            ? text(rawState.Name) ?? text(rawState.Code)
            : null;
      const countryName = text(loc.Address?.Country?.Name);
      const countryCodeRaw = text(loc.Address?.Country?.Code);
      const parts = [city, state, countryName ?? countryCodeRaw].filter((v): v is string => v !== null);
      if (parts.length > 0) {
        const joined = parts.join(", ");
        if (!locationTexts.includes(joined)) locationTexts.push(joined);
      }
      const descLabel = text(loc.LocalizedName) ?? text(loc.LocalizedDescription);
      if (descLabel && !locationTexts.includes(descLabel)) locationTexts.push(descLabel);

      const rawCountry = countryCodeRaw ?? countryName;
      if (rawCountry) {
        locsWithCountry++;
        const norm = normalizeCountryCode(rawCountry);
        if (norm === "CO") {
          if (!countryCodes.includes("CO")) countryCodes.push("CO");
          structuredCity ??= city;
        } else if (/^[A-Z]{2,3}$/.test(norm) && !countryCodes.includes(norm)) {
          countryCodes.push(norm);
        }
      }
    }
    const effectiveCountries =
      countryCodes.includes("CO") || (locs.length > 0 && locsWithCountry === locs.length) ? countryCodes : [];

    const applyUrl = `${boardBase}/OpportunityDetail?opportunityId=${encodeURIComponent(externalId)}`;
    let descriptionText = opp.BriefDescription ? text(htmlToText(opp.BriefDescription)) : null;
    let publishedAt = isoDate(opp.PostedDate);
    let partial = true;

    const isColombia =
      matchColombia({ locationTexts, countryCodes: effectiveCountries, structuredCity }) !== null;
    if (isColombia && !known.has(externalId) && budget > 0 && allowedUrl(policy, applyUrl)) {
      budget--;
      const detailResp = await http(applyUrl, { accept: "text/html" }).catch(() => null);
      if (detailResp && detailResp.status === 200) {
        const detailObj = extractCandidateOpportunityJson(detailResp.body);
        if (detailObj) {
          if (typeof detailObj.Description === "string") {
            const fullDesc = text(htmlToText(detailObj.Description));
            if (fullDesc) {
              descriptionText = fullDesc;
              partial = false;
            }
          }
          if (typeof detailObj.PostedDate === "string") {
            publishedAt = isoDate(detailObj.PostedDate) ?? publishedAt;
          }
        }
      }
    }

    postings.push({
      externalId,
      title: opp.Title.trim(),
      applyUrl,
      locationTexts,
      countryCodes: effectiveCountries,
      structuredCity,
      workplace: workplaceFromText([opp.Title, ...locationTexts]),
      descriptionText,
      department: text(opp.JobCategoryName),
      employmentType: opp.FullTime === true ? "Tiempo completo" : opp.FullTime === false ? "Medio tiempo" : null,
      publishedAt,
      validThrough: null,
      companyName: null,
      partial
    });
  }

  return {
    kind: "complete",
    boardTotal: postings.length,
    postings
  };
}
