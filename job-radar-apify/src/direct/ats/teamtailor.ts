import { matchColombia, normalizeCountryCode } from "../colombia-location.js";
import { decodeEntities, htmlToText, isoDate, text } from "../text.js";
import type { BoardListing, HttpGet, RawAtsPosting, Workplace } from "../types.js";

/**
 * Teamtailor public RSS feed (docs/source-catalog/teamtailor.md): documented
 * by the vendor, allowed by robots.txt. `GET https://{ref}.teamtailor.com/
 * jobs.rss?per_page=100&offset=N`; without per_page it stops at 100 and looks
 * complete when it isn't. The feed has no total: complete = every page 200
 * with a valid channel, paged until a short page, no repeated id.
 *
 * `tt:city` can reflect the configured office rather than the posting city;
 * therefore city is populated ONLY for exclusively-Colombian postings and only
 * when corroborated by the title or description text (never uncorroborated).
 */

const PAGE_SIZE = 100;
const MAX_PAGES = 20;

const WORKPLACE: Record<string, Workplace> = { onsite: "onsite", hybrid: "hybrid", remote: "remote" };

function fold(value: string): string {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}

function tag(xml: string, name: string): string | null {
  const match = new RegExp(`<${name}>([\\s\\S]*?)</${name}>`).exec(xml);
  return match ? text(decodeEntities(match[1].replace(/^<!\[CDATA\[|\]\]>$/g, ""))) : null;
}

function resolveCorroboratedCity(
  title: string,
  descriptionText: string | null,
  countries: string[],
  ttCities: string[]
): string | null {
  if (countries.length === 0 || !countries.every((country) => normalizeCountryCode(country) === "CO")) {
    return null;
  }
  const titleCity =
    matchColombia({ locationTexts: [`${title}, Colombia`], countryCodes: ["CO"], structuredCity: null })?.city ?? null;
  if (titleCity) return titleCity;

  const canonicalCandidates = [
    ...new Set(
      ttCities
        .map((city) => matchColombia({ locationTexts: [`${city}, Colombia`], countryCodes: ["CO"], structuredCity: null })?.city)
        .filter((city): city is string => Boolean(city))
    )
  ];
  if (canonicalCandidates.length === 1 && descriptionText) {
    const candidate = canonicalCandidates[0];
    const foldedCandidate = fold(candidate).replace(/ /g, "\\s+");
    const boundary = new RegExp(`(?:^|[^a-z0-9])${foldedCandidate}(?:$|[^a-z0-9])`);
    if (boundary.test(fold(descriptionText))) return candidate;
  }
  return null;
}

export function parseTeamtailorFeed(xml: string): { company: string | null; postings: RawAtsPosting[] } | null {
  if (!/<rss[\s>]/.test(xml) || !/<channel>/.test(xml)) return null;
  const channel = xml.slice(0, xml.search(/<item>|<\/channel>/));
  const postings: RawAtsPosting[] = [];
  for (const item of xml.split("<item>").slice(1).map((chunk) => chunk.slice(0, chunk.indexOf("</item>")))) {
    const link = tag(item, "link");
    const id = link ? /\/jobs\/(\d{1,20})(?:-|$)/.exec(link)?.[1] : undefined;
    const title = tag(item, "title");
    if (!link || !id || !title || !/^https:\/\//.test(link)) return null;
    const countries = [...item.matchAll(/<tt:country>([\s\S]*?)<\/tt:country>/g)]
      .map((match) => text(decodeEntities(match[1])))
      .filter((value): value is string => value !== null);
    const ttCities = [...item.matchAll(/<tt:city>([\s\S]*?)<\/tt:city>/g)]
      .map((match) => text(decodeEntities(match[1])))
      .filter((value): value is string => value !== null);
    const description = tag(item, "description");
    const descriptionText = description ? htmlToText(description) || null : null;
    const verifiedCity = resolveCorroboratedCity(title, descriptionText, countries, ttCities);
    const uniqueCountries = [...new Set(countries)];
    const locationTexts = verifiedCity
      ? [...new Set([`${verifiedCity}, Colombia`, ...uniqueCountries])]
      : uniqueCountries;
    postings.push({
      externalId: id,
      title,
      applyUrl: link,
      locationTexts,
      countryCodes: uniqueCountries,
      structuredCity: verifiedCity,
      // "none" means not stated.
      workplace: WORKPLACE[(tag(item, "remoteStatus") ?? "").toLowerCase()] ?? null,
      descriptionText,
      department: tag(item, "tt:department"),
      employmentType: null,
      publishedAt: isoDate(tag(item, "pubDate")),
      validThrough: null,
      companyName: tag(channel, "title")
    });
  }
  return { company: tag(channel, "title"), postings };
}

export async function listTeamtailor(ref: string, http: HttpGet): Promise<BoardListing> {
  const postings: RawAtsPosting[] = [];
  const seen = new Set<string>();
  for (let page = 0; page < MAX_PAGES; page++) {
    const response = await http(`https://${ref}.teamtailor.com/jobs.rss?per_page=${PAGE_SIZE}&offset=${page * PAGE_SIZE}`, {
      accept: "application/rss+xml"
    });
    if (response.status === 404 && page === 0) return { kind: "not_found", detail: "Teamtailor respondió 404 para este tablero" };
    if (response.status !== 200) return { kind: "error", detail: `HTTP ${response.status} en la página ${page + 1}` };
    const feed = parseTeamtailorFeed(response.body);
    if (!feed) return { kind: "error", detail: `forma inesperada en la página ${page + 1}` };
    for (const posting of feed.postings) {
      // A posting published while paging shifts the offsets: a repeat means
      // the pages overlap and another may have been skipped.
      if (seen.has(posting.externalId)) return { kind: "error", detail: "el feed se movió durante el paginado: listado inconsistente" };
      seen.add(posting.externalId);
      postings.push(posting);
    }
    if (feed.postings.length < PAGE_SIZE) return { kind: "complete", boardTotal: postings.length, postings };
  }
  return { kind: "error", detail: `más de ${MAX_PAGES} páginas: listado incompleto` };
}
