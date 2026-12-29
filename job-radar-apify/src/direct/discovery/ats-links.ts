/**
 * ATS boards named by links on an employer's own site
 * (docs/source-catalog/site-probe-ats-links.md §2). Deterministic: a URL
 * either matches one known host pattern or yields nothing. The HTML is
 * untrusted data — only href/src attribute values are read, never text.
 */
import { SMARTRECRUITERS_NOT_A_COMPANY, workdayRefFromUrl } from "./cc-refs.js";

/** ATS types discovery can recognise; only some have a connector (src/direct/types.ts). */
export const ATS_URL_PATTERN = String.raw`https?://(?:[a-z0-9_-]+\.)*(?:greenhouse\.io|lever\.co|ashbyhq\.com|smartrecruiters\.com|myworkdayjobs\.com|myworkdaysite\.com|successfactors\.(?:com|eu)|gupy\.io|buk\.co|teamtailor\.com|icims\.com|eightfold\.ai|workable\.com|recruitee\.com|pinpointhq\.com|breezy\.hr|bamboohr\.com|rippling\.com|avature\.net|oraclecloud\.com|applytojob\.com|zohorecruit\.com|comeet\.com|airavirtual\.com|hiringroom\.com|jobvite\.com|hire\.trakstar\.com|jobs\.personio\.(?:com|de)|jobs\.gem\.com|freshteam\.com|workforcenow\.adp\.com|recruiting\.paylocity\.com|recruiting2?\.ultipro\.com|join\.com|careers-page\.com|careers\.jobscore\.com)[^][:space:]"'<>()]*`;

export const DETECTABLE_ATS_TYPES = [
  "greenhouse", "lever", "ashby", "smartrecruiters",
  "workday", "successfactors", "gupy", "buk", "teamtailor", "eightfold", "icims", "magneto", "phenom", "google", "tp", "workable",
  "avature", "recruitee", "pinpoint", "breezy", "bamboohr", "rippling", "jsonld_site",
  "oracle", "jazzhr", "zohorecruit", "comeet", "aira", "hiringroom", "jobvite", "trakstar",
  "personio", "gem", "freshteam", "adp", "paylocity", "ultipro", "join", "manatal", "jobscore"
] as const;
export type DetectableAtsType = (typeof DETECTABLE_ATS_TYPES)[number];

export interface AtsLink {
  atsType: DetectableAtsType;
  atsRef: string;
  /** The URL as found (trimmed), for the evidence record. */
  url: string;
}

const REF = /^[A-Za-z0-9][A-Za-z0-9._-]{0,99}$/;
// Path segments that are a page of the ATS itself, never a company.
const NOT_A_COMPANY = new Set(["embed", "jobs", "job", "careers", "api", "www", "static", "assets", "cdn", "v1", "v0", "search"]);

function firstSegment(url: URL): string | null {
  const segment = decodeURIComponent(url.pathname.split("/").filter(Boolean)[0] ?? "");
  return REF.test(segment) && !NOT_A_COMPANY.has(segment.toLowerCase()) ? segment : null;
}

function subdomain(host: string, suffix: string): string | null {
  if (!host.endsWith(suffix)) return null;
  const label = host.slice(0, -suffix.length);
  return /^[a-z0-9][a-z0-9-]{0,62}$/.test(label) && !NOT_A_COMPANY.has(label) ? label : null;
}

/** The ATS board a single URL points at, or null. */
export function atsLinkFromUrl(raw: string): AtsLink | null {
  let url: URL;
  try {
    url = new URL(raw.trim());
  } catch {
    return null;
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") return null;
  const host = url.hostname.toLowerCase();
  const found = (atsType: DetectableAtsType, atsRef: string | null): AtsLink | null =>
    atsRef ? { atsType, atsRef, url: raw.trim().slice(0, 500) } : null;

  if (/^(boards|job-boards)(\.eu)?\.greenhouse\.io$/.test(host)) {
    // Embed forms: /embed/job_board?for=X and /embed/job_board/js?for=X.
    if (url.pathname.startsWith("/embed/")) {
      const forRef = url.searchParams.get("for");
      return found("greenhouse", forRef && REF.test(forRef) ? forRef.toLowerCase() : null);
    }
    return found("greenhouse", firstSegment(url)?.toLowerCase() ?? null);
  }
  if (host === "jobs.lever.co" || host === "jobs.eu.lever.co") return found("lever", firstSegment(url)?.toLowerCase() ?? null);
  if (host === "jobs.ashbyhq.com") return found("ashby", firstSegment(url));
  if (host === "apply.workable.com") {
    const widget = /^\/api\/v1\/widget\/accounts\/([A-Za-z0-9][A-Za-z0-9-]{0,99})/.exec(url.pathname);
    if (widget) return found("workable", widget[1].toLowerCase());
    return found("workable", firstSegment(url)?.toLowerCase() ?? null);
  }
  if (host === "jobs.workable.com") {
    const companyHash = /^\/company\/([A-Za-z0-9]{10,40})(?:\/|$)/.exec(url.pathname);
    return found("workable", companyHash ? `company/${companyHash[1]}` : null);
  }
  if (host === "jobs.smartrecruiters.com" || host === "careers.smartrecruiters.com") {
    const id = firstSegment(url);
    return found("smartrecruiters", id && !SMARTRECRUITERS_NOT_A_COMPANY.has(id) ? id : null);
  }
  if (host.endsWith(".myworkdayjobs.com") || host.endsWith(".myworkdaysite.com")) {
    return found("workday", workdayRefFromUrl(url.toString()));
  }
  if (/^career\d*\.successfactors\.(com|eu)$/.test(host)) {
    const company = url.searchParams.get("company");
    return found("successfactors", company && REF.test(company) ? company : null);
  }
  if (host === "magneto365.com" || host === "www.magneto365.com") {
    const match = /^\/co\/empresas\/([A-Za-z0-9][A-Za-z0-9._-]{0,99})/.exec(url.pathname);
    return found("magneto", match?.[1] ?? null);
  }
  if (host === "www.tp.com" && /^\/es-co\/ubicaciones\/colombia\/carreras\/?$/.test(url.pathname)) {
    return found("tp", "colombia");
  }
  if (host === "ats.rippling.com") {
    const segs = url.pathname.split("/").filter(Boolean).map((s) => decodeURIComponent(s));
    const slug = segs[0] && /^[a-z]{2}-[A-Z]{2}$/i.test(segs[0]) ? segs[1] : segs[0];
    return found(
      "rippling",
      slug && /^[A-Za-z0-9][A-Za-z0-9_-]{0,99}$/.test(slug) && !NOT_A_COMPANY.has(slug.toLowerCase()) ? slug : null
    );
  }
  if (host === "api.rippling.com") {
    const m = /^\/platform\/api\/ats\/v1\/board\/([A-Za-z0-9][A-Za-z0-9_-]{0,99})(?:\/|$)/.exec(url.pathname);
    return found("rippling", m && !NOT_A_COMPANY.has(m[1].toLowerCase()) ? m[1] : null);
  }
  const bambooLabel = subdomain(host, ".bamboohr.com");
  if (bambooLabel) {
    return /^\/($|careers|jobs)(?:\/|$)/i.test(url.pathname) ? found("bamboohr", bambooLabel) : null;
  }
  const bySubdomain: [string, DetectableAtsType][] = [
    [".gupy.io", "gupy"],
    [".buk.co", "buk"],
    [".teamtailor.com", "teamtailor"],
    [".eightfold.ai", "eightfold"],
    [".recruitee.com", "recruitee"],
    [".pinpointhq.com", "pinpoint"],
    [".breezy.hr", "breezy"],
    [".applytojob.com", "jazzhr"],
    [".zohorecruit.com", "zohorecruit"],
    [".hiringroom.com", "hiringroom"],
    [".hire.trakstar.com", "trakstar"],
    [".freshteam.com", "freshteam"],
    [".careers-page.com", "manatal"]
  ];
  for (const [suffix, atsType] of bySubdomain) {
    const label = subdomain(host, suffix);
    if (label) return found(atsType, label);
  }
  const personioMatch = /^([a-z0-9](?:[a-z0-9-]{0,60}[a-z0-9])?)\.jobs\.personio\.(com|de)$/.exec(host);
  if (personioMatch && !NOT_A_COMPANY.has(personioMatch[1])) {
    return found("personio", `${personioMatch[1]}.${personioMatch[2]}`);
  }
  if (host.endsWith(".oraclecloud.com") && !/^\d+\.\d+\.\d+\.\d+$/.test(host)) {
    const orc = /^\/hcmUI\/CandidateExperience\/[a-z]{2}(?:-[A-Z]{2})?\/sites\/([A-Za-z0-9_-]{1,60})(?:\/|$)/i.exec(
      url.pathname
    );
    if (orc) return found("oracle", `${host}/${orc[1]}`);
  }
  if (host === "www.comeet.com" || host === "comeet.com") {
    const cm = /^\/jobs\/([a-z0-9][a-z0-9-]{0,80})\/([A-Za-z0-9]{2}\.[A-Za-z0-9]{3})(?:\/|$)/i.exec(url.pathname);
    return found("comeet", cm ? `${cm[1].toLowerCase()}/${cm[2].toUpperCase()}` : null);
  }
  if (host === "jobs.airavirtual.com") {
    const seg = decodeURIComponent(url.pathname.split("/").filter(Boolean)[0] ?? "").toLowerCase();
    return found("aira", /^[a-z0-9][a-z0-9_-]{0,80}$/.test(seg) && !NOT_A_COMPANY.has(seg) ? seg : null);
  }
  if (host === "jobs.jobvite.com") {
    const seg = decodeURIComponent(url.pathname.split("/").filter(Boolean)[0] ?? "").toLowerCase();
    return found("jobvite", /^[a-z0-9][a-z0-9_-]{0,80}$/.test(seg) && !NOT_A_COMPANY.has(seg) ? seg : null);
  }
  if (host === "jobs.gem.com") {
    const seg = decodeURIComponent(url.pathname.split("/").filter(Boolean)[0] ?? "").toLowerCase();
    return found("gem", /^[a-z0-9][a-z0-9_-]{0,80}$/.test(seg) && !NOT_A_COMPANY.has(seg) ? seg : null);
  }
  if (host === "api.gem.com") {
    const gm = /^\/job_board\/v0\/([a-z0-9][a-z0-9_-]{0,80})(?:\/|$)/i.exec(url.pathname);
    return found("gem", gm && !NOT_A_COMPANY.has(gm[1].toLowerCase()) ? gm[1].toLowerCase() : null);
  }
  if (host === "workforcenow.adp.com") {
    const cid = url.searchParams.get("cid")?.trim();
    const ccId = url.searchParams.get("ccId")?.trim();
    const adpRef = cid && ccId ? `${cid.toLowerCase()}/${ccId}` : null;
    return found(
      "adp",
      adpRef && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\/[0-9]{6,20}_[0-9]{1,10}$/.test(adpRef)
        ? adpRef
        : null
    );
  }
  if (host === "recruiting.paylocity.com") {
    const pl =
      /^\/recruiting\/jobs\/(?:All|List)\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})(?:\/([A-Za-z0-9][A-Za-z0-9_-]{0,99}))?(?:\/|$)/i.exec(
        url.pathname
      );
    return found("paylocity", pl ? (pl[2] ? `${pl[1].toLowerCase()}/${pl[2]}` : pl[1].toLowerCase()) : null);
  }
  if (host === "recruiting.ultipro.com" || host === "recruiting2.ultipro.com") {
    const up =
      /^\/([A-Za-z0-9_-]{3,40})\/JobBoard\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})(?:\/|$)/i.exec(
        url.pathname
      );
    return found("ultipro", up ? `${host}/${up[1]}/${up[2].toLowerCase()}` : null);
  }
  if (host === "join.com" || host === "www.join.com") {
    const jn = /^\/companies\/([a-z0-9][a-z0-9_-]{0,80})(?:\/|$)/i.exec(url.pathname);
    return found("join", jn && !NOT_A_COMPANY.has(jn[1].toLowerCase()) ? jn[1].toLowerCase() : null);
  }
  if (host === "careers.jobscore.com" || host === "www.jobscore.com") {
    const js = /^\/(?:careers|jobs)\/([a-z0-9][a-z0-9_-]{0,80})(?:\/|$)/i.exec(url.pathname);
    return found("jobscore", js && !NOT_A_COMPANY.has(js[1].toLowerCase()) ? js[1].toLowerCase() : null);
  }
  if (subdomain(host, ".avature.net")) {
    const avNet = /^\/([a-z]{2}(?:_[A-Z]{2})?)\/([A-Za-z0-9_-]{1,60})(?:\/([A-Za-z0-9_-]{1,60}))?(?:\/|$)/.exec(url.pathname);
    if (avNet && !/^(SearchJobs|JobDetail|Login|Register)$/i.test(avNet[2])) {
      const sub = avNet[3] && !/^(SearchJobs|JobDetail|ApplicationMethods|Login|Register|feed)$/i.test(avNet[3]) ? `/${avNet[3]}` : "";
      return found("avature", `${host}/${avNet[1]}/${avNet[2]}${sub}`);
    }
  }
  const avCustom =
    /^\/([a-z]{2}_[A-Z]{2})\/([A-Za-z0-9_-]{1,60})(?:\/([A-Za-z0-9_-]{1,60}))?\/(?:SearchJobs|JobDetail)(?:\/|$)/.exec(
      url.pathname
    );
  if (avCustom && !/^\d+\.\d+\.\d+\.\d+$/.test(host) && host.includes(".")) {
    const sub = avCustom[3] && !/^(SearchJobs|JobDetail|feed)$/i.test(avCustom[3]) ? `/${avCustom[3]}` : "";
    return found("avature", `${host}/${avCustom[1]}/${avCustom[2]}${sub}`);
  }
  const icims = /^careers-([a-z0-9-]+)\.icims\.com$/.exec(host) ?? /^([a-z0-9-]+)\.icims\.com$/.exec(host);
  if (icims && !NOT_A_COMPANY.has(icims[1])) return found("icims", icims[1]);
  return null;
}

/** href / src values of an HTML document, entity-decoded, resolved against `base`. */
export function linksInHtml(html: string, base: string): string[] {
  const links: string[] = [];
  const attribute = /\b(?:href|src)\s*=\s*(?:"([^"]*)"|'([^']*)')/gi;
  for (const match of html.matchAll(attribute)) {
    const value = (match[1] ?? match[2] ?? "").replace(/&amp;/g, "&").trim();
    if (!value || /^(javascript|mailto|tel|data):/i.test(value)) continue;
    try {
      links.push(new URL(value, base).toString());
    } catch {
      // Not a URL: ignored.
    }
  }
  return links;
}

/** Every distinct ATS board linked from the document. */
export function atsLinksInHtml(html: string, base: string): AtsLink[] {
  const boards = new Map<string, AtsLink>();
  for (const link of linksInHtml(html, base)) {
    const ats = atsLinkFromUrl(link);
    if (ats) boards.set(`${ats.atsType}:${ats.atsRef.toLowerCase()}`, boards.get(`${ats.atsType}:${ats.atsRef.toLowerCase()}`) ?? ats);
  }
  return [...boards.values()];
}

// Link text or path of a careers page ("Trabaja con nosotros", /empleos…).
const CAREERS_HINT = /trabaj|empleo|career|carrera|vacante|talento|jobs|unete|únete/i;

/**
 * Same-site pages that look like the careers page, in document order,
 * at most `limit`. `sameSite` decides what counts as the employer's own site.
 */
export function careersPagesInHtml(html: string, base: string, sameSite: (url: URL) => boolean, limit: number): string[] {
  const pages: string[] = [];
  const anchor = /<a\b[^>]*\bhref\s*=\s*(?:"([^"]*)"|'([^']*)')[^>]*>([\s\S]{0,300}?)<\/a>/gi;
  for (const match of html.matchAll(anchor)) {
    const href = (match[1] ?? match[2] ?? "").replace(/&amp;/g, "&").trim();
    const label = (match[3] ?? "").replace(/<[^>]+>/g, " ");
    let url: URL;
    try {
      url = new URL(href, base);
    } catch {
      continue;
    }
    if (!/^https?:$/.test(url.protocol) || !sameSite(url)) continue;
    if (!CAREERS_HINT.test(url.pathname) && !CAREERS_HINT.test(label)) continue;
    url.hash = "";
    const value = url.toString();
    if (!pages.includes(value)) pages.push(value);
    if (pages.length >= limit) break;
  }
  return pages;
}
