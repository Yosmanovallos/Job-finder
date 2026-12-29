import { z } from "zod";
import { matchColombia } from "./colombia-location.js";
import { ADP_REF, listAdp } from "./ats/adp.js";
import { AIRA_REF, listAira } from "./ats/aira.js";
import { listAltipal } from "./ats/altipal.js";
import { AVATURE_REF, listAvature } from "./ats/avature.js";
import { BAMBOOHR_REF, listBambooHr } from "./ats/bamboohr.js";
import { BREEZY_REF, listBreezy } from "./ats/breezy.js";
import { COMEET_REF, listComeet } from "./ats/comeet.js";
import { EIGHTFOLD_REF, listEightfold } from "./ats/eightfold.js";
import { FRESHTEAM_REF, listFreshteam } from "./ats/freshteam.js";
import { listFrisby } from "./ats/frisby.js";
import { GEM_REF, listGem } from "./ats/gem.js";
import { listGoogle } from "./ats/google.js";
import { HIRINGROOM_REF, listHiringRoom } from "./ats/hiringroom.js";
import { JAZZHR_REF, listJazzHr } from "./ats/jazzhr.js";
import { JOBSCORE_REF, listJobScore } from "./ats/jobscore.js";
import { JOBVITE_REF, listJobvite } from "./ats/jobvite.js";
import { JOIN_REF, listJoin } from "./ats/join.js";
import { JSONLD_SITE_REF, listJsonLdSite, splitJsonLdSiteRef } from "./ats/jsonld-site.js";
import { listMagneto, MAGNETO_REF } from "./ats/magneto.js";
import { listManatal, MANATAL_REF } from "./ats/manatal.js";
import { listOracle, ORACLE_REF } from "./ats/oracle.js";
import { listPaylocity, PAYLOCITY_REF } from "./ats/paylocity.js";
import { listPersonio, PERSONIO_REF } from "./ats/personio.js";
import { listPhenom, PHENOM_REF } from "./ats/phenom.js";
import { listPinpoint, PINPOINT_REF } from "./ats/pinpoint.js";
import { listRecruitee, RECRUITEE_REF } from "./ats/recruitee.js";
import { listRippling, RIPPLING_REF } from "./ats/rippling.js";
import { listSuccessFactors } from "./ats/successfactors.js";
import { listTeamtailor } from "./ats/teamtailor.js";
import { listTp } from "./ats/tp.js";
import { listTrakstar, TRAKSTAR_REF } from "./ats/trakstar.js";
import { listUltiPro, ULTIPRO_REF } from "./ats/ultipro.js";
import { listWorkable, WORKABLE_REF } from "./ats/workable.js";
import { listWorkeando } from "./ats/workeando.js";
import { listWorkday, WORKDAY_REF } from "./ats/workday.js";
import { listZohoRecruit, ZOHORECRUIT_REF } from "./ats/zohorecruit.js";
import { SITE_REF } from "./ats/site.js";
import { htmlToText, isoDate, safeJson, text } from "./text.js";
import type { BoardListing, DirectAtsType, EmployerSourceRef, HttpGet, ListOptions, RawAtsPosting, Workplace } from "./types.js";

/**
 * Public, documented job-board APIs (ADR 0006 §5, phase D1). Each connector
 * returns the WHOLE board as the ATS states it; the Colombia filter runs
 * afterwards (src/direct/ingest.ts). Schemas are tolerant: they validate only
 * the fields we read and ignore the rest, because the providers add fields
 * without notice. A field the ATS doesn't state stays null — never inferred.
 */

// Ref formats: a board token for Greenhouse/Lever/Ashby, the company
// identifier for SmartRecruiters. Each connector declares its own pattern;
// anything else is refused before any URL is built from it.
const TOKEN_REF = /^[A-Za-z0-9][A-Za-z0-9._-]{0,99}$/;

// Board pages read per run (SmartRecruiters is the only paginated API here):
// 20 x 100 = 2,000 postings for one country, far above any board measured.
const MAX_PAGES = 20;

// ---------- Greenhouse: GET /v1/boards/{token}/jobs?content=true ----------

const GreenhouseBoard = z.object({
  jobs: z.array(
    z.object({
      id: z.number(),
      title: z.string(),
      absolute_url: z.string(),
      location: z.object({ name: z.string().nullable().optional() }).nullable().optional(),
      offices: z.array(z.object({ name: z.string().nullable().optional() })).optional(),
      departments: z.array(z.object({ name: z.string().nullable().optional() })).optional(),
      first_published: z.string().nullable().optional(),
      application_deadline: z.string().nullable().optional(),
      content: z.string().nullable().optional(),
      company_name: z.string().nullable().optional()
    })
  )
});

function greenhouse(body: unknown): RawAtsPosting[] | null {
  const parsed = GreenhouseBoard.safeParse(body);
  if (!parsed.success) return null;
  return parsed.data.jobs.map((job) => {
    const locationTexts = [job.location?.name, ...(job.offices ?? []).map((office) => office.name)]
      .map(text)
      .filter((value): value is string => value !== null);
    return {
      externalId: String(job.id),
      title: job.title.trim(),
      applyUrl: job.absolute_url,
      locationTexts,
      countryCodes: [],
      structuredCity: null,
      workplace: null,
      descriptionText: job.content ? htmlToText(job.content) || null : null,
      department: text(job.departments?.[0]?.name),
      employmentType: null,
      publishedAt: isoDate(job.first_published),
      validThrough: isoDate(job.application_deadline),
      companyName: text(job.company_name)
    };
  });
}

// ---------- Lever: GET /v0/postings/{site}?mode=json ----------

const LeverBoard = z.array(
  z.object({
    id: z.string(),
    text: z.string(),
    hostedUrl: z.string(),
    country: z.string().nullable().optional(),
    workplaceType: z.string().nullable().optional(),
    createdAt: z.number().nullable().optional(),
    descriptionPlain: z.string().nullable().optional(),
    categories: z
      .object({
        location: z.string().nullable().optional(),
        allLocations: z.array(z.string()).nullable().optional(),
        commitment: z.string().nullable().optional(),
        department: z.string().nullable().optional(),
        team: z.string().nullable().optional()
      })
      .partial()
      .nullable()
      .optional()
  })
);

const LEVER_WORKPLACE: Record<string, Workplace> = { remote: "remote", hybrid: "hybrid", "on-site": "onsite", onsite: "onsite" };

function lever(body: unknown): RawAtsPosting[] | null {
  const parsed = LeverBoard.safeParse(body);
  if (!parsed.success) return null;
  return parsed.data.map((posting) => {
    const categories = posting.categories ?? {};
    const allLocations = categories.allLocations?.length ? categories.allLocations : [categories.location ?? ""];
    const locationTexts = allLocations.map(text).filter((value): value is string => value !== null);
    // `country` describes only the primary location; with several locations
    // it would wrongly veto a secondary Colombian one, so it's used alone.
    const countryCodes = locationTexts.length <= 1 && text(posting.country) ? [posting.country!.toUpperCase()] : [];
    return {
      externalId: posting.id,
      title: posting.text.trim(),
      applyUrl: posting.hostedUrl,
      locationTexts,
      countryCodes,
      structuredCity: null,
      workplace: LEVER_WORKPLACE[(posting.workplaceType ?? "").toLowerCase()] ?? null,
      descriptionText: text(posting.descriptionPlain),
      department: text(categories.department) ?? text(categories.team),
      employmentType: text(categories.commitment),
      publishedAt: isoDate(posting.createdAt),
      validThrough: null,
      companyName: null
    };
  });
}

// ---------- Ashby: GET /posting-api/job-board/{name} ----------

const AshbyAddress = z
  .object({
    postalAddress: z
      .object({
        addressCountry: z.string().nullable().optional(),
        addressLocality: z.string().nullable().optional()
      })
      .partial()
      .nullable()
      .optional()
  })
  .partial()
  .nullable()
  .optional();

const AshbyBoard = z.object({
  jobs: z.array(
    z.object({
      id: z.string(),
      title: z.string(),
      jobUrl: z.string(),
      location: z.string().nullable().optional(),
      secondaryLocations: z
        .array(z.object({ location: z.string().nullable().optional(), address: AshbyAddress }).partial())
        .nullable()
        .optional(),
      address: AshbyAddress,
      isListed: z.boolean().nullable().optional(),
      isRemote: z.boolean().nullable().optional(),
      workplaceType: z.string().nullable().optional(),
      publishedAt: z.string().nullable().optional(),
      descriptionPlain: z.string().nullable().optional(),
      employmentType: z.string().nullable().optional(),
      department: z.string().nullable().optional()
    })
  )
});

const ASHBY_WORKPLACE: Record<string, Workplace> = { remote: "remote", hybrid: "hybrid", onsite: "onsite" };

/** Ashby writes the country as a name ("Colombia"); only Colombia matters here. */
function ashbyCountryCode(country: string | null | undefined): string | null {
  const value = text(country);
  if (!value) return null;
  const folded = value.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
  return folded === "colombia" || folded === "co" ? "CO" : value.toUpperCase();
}

function ashby(body: unknown): RawAtsPosting[] | null {
  const parsed = AshbyBoard.safeParse(body);
  if (!parsed.success) return null;
  return parsed.data.jobs
    .filter((job) => job.isListed !== false)
    .map((job) => {
      const secondary = job.secondaryLocations ?? [];
      const locationTexts = [job.location, ...secondary.map((entry) => entry.location)]
        .map(text)
        .filter((value): value is string => value !== null);
      const countries = [job.address, ...secondary.map((entry) => entry.address)]
        .map((address) => ashbyCountryCode(address?.postalAddress?.addressCountry))
        .filter((value): value is string => value !== null);
      const primaryIsColombia = ashbyCountryCode(job.address?.postalAddress?.addressCountry) === "CO";
      return {
        externalId: job.id,
        title: job.title.trim(),
        applyUrl: job.jobUrl,
        locationTexts,
        // A board that leaves some addresses empty can't veto by country.
        countryCodes: countries.length === 1 + secondary.length ? [...new Set(countries)] : [],
        structuredCity: primaryIsColombia ? text(job.address?.postalAddress?.addressLocality) : null,
        workplace:
          ASHBY_WORKPLACE[(job.workplaceType ?? "").toLowerCase().replace(/[^a-z]/g, "")] ??
          (job.isRemote === true ? "remote" : null),
        descriptionText: text(job.descriptionPlain),
        department: text(job.department),
        employmentType: text(job.employmentType),
        publishedAt: isoDate(job.publishedAt),
        validThrough: null,
        companyName: null
      };
    });
}

// ---------- SmartRecruiters: GET /v1/companies/{id}/postings?country=co ----------
// Disabled by default per docs/adr/0002 (robots.txt vs documented public API).

const SmartRecruitersPage = z.object({
  totalFound: z.number(),
  content: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      releasedDate: z.string().nullable().optional(),
      company: z.object({ name: z.string().nullable().optional() }).partial().nullable().optional(),
      location: z
        .object({
          city: z.string().nullable().optional(),
          country: z.string().nullable().optional(),
          fullLocation: z.string().nullable().optional(),
          remote: z.boolean().nullable().optional(),
          hybrid: z.boolean().nullable().optional()
        })
        .partial()
        .nullable()
        .optional(),
      department: z.object({ label: z.string().nullable().optional() }).partial().nullable().optional(),
      typeOfEmployment: z.object({ label: z.string().nullable().optional() }).partial().nullable().optional()
    })
  )
});

const SmartRecruitersSection = z.object({ text: z.string().nullable().optional() }).partial();

const SmartRecruitersDetail = z
  .object({
    jobAd: z
      .object({
        sections: z
          .object({
            companyDescription: SmartRecruitersSection.nullable().optional(),
            jobDescription: SmartRecruitersSection.nullable().optional(),
            qualifications: SmartRecruitersSection.nullable().optional(),
            additionalInformation: SmartRecruitersSection.nullable().optional()
          })
          .partial()
          .nullable()
          .optional()
      })
      .partial()
      .nullable()
      .optional()
  })
  .passthrough();

function smartRecruitersDetailText(body: unknown): string | null {
  const parsed = SmartRecruitersDetail.safeParse(body);
  if (!parsed.success) return null;
  const sections = parsed.data.jobAd?.sections;
  if (!sections) return null;
  const ordered = [
    sections.companyDescription?.text,
    sections.jobDescription?.text,
    sections.qualifications?.text,
    sections.additionalInformation?.text
  ];
  const parts = ordered.map((html) => (html ? htmlToText(html) : "")).filter(Boolean);
  return parts.length > 0 ? parts.join("\n\n") : null;
}

function smartRecruitersPosting(
  identifier: string,
  posting: z.infer<typeof SmartRecruitersPage>["content"][number]
): RawAtsPosting {
  const location = posting.location ?? {};
  const workplace: Workplace | null =
    location.remote === true ? "remote" : location.hybrid === true ? "hybrid" : location.remote === false && location.hybrid === false ? "onsite" : null;
  return {
    externalId: posting.id,
    title: posting.name.trim(),
    applyUrl: `https://jobs.smartrecruiters.com/${identifier}/${posting.id}`,
    locationTexts: [text(location.fullLocation) ?? text(location.city)].filter((value): value is string => value !== null),
    countryCodes: text(location.country) ? [location.country!.toUpperCase()] : [],
    structuredCity: text(location.city),
    workplace,
    // The listing has no body; the detail call is left for a later phase.
    descriptionText: null,
    department: text(posting.department?.label),
    employmentType: text(posting.typeOfEmployment?.label),
    publishedAt: isoDate(posting.releasedDate),
    validThrough: null,
    companyName: text(posting.company?.name)
  };
}

// ---------- registry ----------

/**
 * One entry per ATS with a connector. `list` reads the whole board and never
 * throws (listBoard wraps it); `postingUrl` exists only where the ATS answers
 * a clean 404 once a posting is gone (measured 2026-10-19 with live and
 * nonexistent ids). Ashby has none and its public page is an SPA that
 * answers 200 for any id; SmartRecruiters answers 400 for an unknown id,
 * which is not proof of closure — those close on missing listings only.
 */
interface Connector {
  refPattern: RegExp;
  portalUrl(ref: string): string;
  list(ref: string, http: HttpGet, options: ListOptions): Promise<BoardListing>;
  postingUrl?(ref: string, id: string): string;
}

const GreenhouseDetail = z.object({
  content: z.string().nullable().optional()
});

async function listGreenhouse(ref: string, http: HttpGet, options: ListOptions): Promise<BoardListing> {
  const baseUrl = `https://boards-api.greenhouse.io/v1/boards/${ref}/jobs`;
  const response = await http(baseUrl, {
    ifNoneMatch: options.ifNoneMatch ?? undefined,
    ifModifiedSince: options.ifModifiedSince ?? undefined
  });
  if (response.status === 304) {
    return {
      kind: "not_modified",
      detail: "HTTP 304 Not Modified",
      etag: response.headers?.etag ?? options.ifNoneMatch ?? null,
      lastModified: response.headers?.["last-modified"] ?? options.ifModifiedSince ?? null
    };
  }
  if (response.status === 404) return { kind: "not_found", detail: "el ATS respondió 404 para este tablero" };
  if (response.status !== 200) return { kind: "error", detail: `HTTP ${response.status}` };

  const postings = greenhouse(safeJson(response.body));
  if (!postings) return { kind: "error", detail: "respuesta con forma inesperada" };

  const known = options.knownIds ?? new Set<string>();
  let budget = options.detailBudget ?? 0;

  for (const posting of postings) {
    if (posting.descriptionText !== null) continue;
    const isColombia =
      matchColombia({
        locationTexts: posting.locationTexts,
        countryCodes: posting.countryCodes,
        structuredCity: posting.structuredCity
      }) !== null;
    if (isColombia && budget > 0 && !known.has(posting.externalId)) {
      budget--;
      try {
        const detailResp = await http(`${baseUrl}/${posting.externalId}`);
        if (detailResp.status === 200) {
          const detailParsed = GreenhouseDetail.safeParse(safeJson(detailResp.body));
          if (detailParsed.success && detailParsed.data.content) {
            posting.descriptionText = htmlToText(detailParsed.data.content) || null;
            posting.partial = false;
            continue;
          }
        }
      } catch {
        // Detail enrichment stays best-effort; preserve partial=true below.
      }
    }
    posting.partial = true;
  }

  return {
    kind: "complete",
    boardTotal: postings.length,
    postings,
    etag: response.headers?.etag ?? null,
    lastModified: response.headers?.["last-modified"] ?? null
  };
}

function singlePage(url: (ref: string) => string, parse: (body: unknown) => RawAtsPosting[] | null) {
  return async (ref: string, http: HttpGet, options: ListOptions): Promise<BoardListing> => {
    const response = await http(url(ref), {
      ifNoneMatch: options.ifNoneMatch ?? undefined,
      ifModifiedSince: options.ifModifiedSince ?? undefined
    });
    if (response.status === 304) {
      return {
        kind: "not_modified",
        detail: "HTTP 304 Not Modified",
        etag: response.headers?.etag ?? options.ifNoneMatch ?? null,
        lastModified: response.headers?.["last-modified"] ?? options.ifModifiedSince ?? null
      };
    }
    if (response.status === 404) return { kind: "not_found", detail: "el ATS respondió 404 para este tablero" };
    if (response.status !== 200) return { kind: "error", detail: `HTTP ${response.status}` };
    const postings = parse(safeJson(response.body));
    if (!postings) return { kind: "error", detail: "respuesta con forma inesperada" };
    return {
      kind: "complete",
      boardTotal: postings.length,
      postings,
      etag: response.headers?.etag ?? null,
      lastModified: response.headers?.["last-modified"] ?? null
    };
  };
}

const CONNECTORS: Record<DirectAtsType, Connector> = {
  greenhouse: {
    refPattern: TOKEN_REF,
    portalUrl: (ref) => `https://job-boards.greenhouse.io/${ref}`,
    list: listGreenhouse,
    postingUrl: (ref, id) => `https://boards-api.greenhouse.io/v1/boards/${ref}/jobs/${id}`
  },
  lever: {
    refPattern: TOKEN_REF,
    portalUrl: (ref) => `https://jobs.lever.co/${ref}`,
    list: singlePage((ref) => `https://api.lever.co/v0/postings/${ref}?mode=json`, lever),
    postingUrl: (ref, id) => `https://api.lever.co/v0/postings/${ref}/${id}`
  },
  ashby: {
    refPattern: TOKEN_REF,
    portalUrl: (ref) => `https://jobs.ashbyhq.com/${ref}`,
    list: singlePage((ref) => `https://api.ashbyhq.com/posting-api/job-board/${ref}`, ashby)
  },
  smartrecruiters: {
    refPattern: TOKEN_REF,
    portalUrl: (ref) => `https://jobs.smartrecruiters.com/${ref}`,
    list: listSmartRecruiters
  },
  // Career site, not an API (docs/source-catalog/successfactors.md). An
  // unknown id redirects to a robots-forbidden error page: listings only.
  successfactors: {
    refPattern: SITE_REF,
    portalUrl: (ref) => `https://${ref}/`,
    list: listSuccessFactors
  },
  // Public RSS (docs/source-catalog/teamtailor.md). The ref is the
  // subdomain, with its region when it has one (connectassistance.na). An
  // unknown id answers 404, but no real closed posting was checked yet:
  // listings only.
  teamtailor: {
    refPattern: /^[a-z0-9](?:[a-z0-9-]{0,62}[a-z0-9])?(?:\.[a-z]{2})?$/,
    portalUrl: (ref) => `https://${ref}.teamtailor.com/jobs`,
    list: listTeamtailor
  },
  // Undocumented JSON endpoint of the public career site
  // (docs/source-catalog/workday.md). A nonexistent id answers 404, but no
  // real closed posting was checked: listings only.
  workday: {
    refPattern: WORKDAY_REF,
    portalUrl: (ref) => {
      const [, tenant, pod, site] = WORKDAY_REF.exec(ref)!;
      return `https://${tenant}.${pod}.myworkdayjobs.com/${site}`;
    },
    list: listWorkday
  },
  // The site's own search widget (docs/source-catalog/phenom.md). A missing
  // posting answers 410, but only under the right locale prefix: listings only.
  phenom: {
    refPattern: PHENOM_REF,
    portalUrl: (ref) => `https://${ref}/search-results`,
    list: listPhenom
  },
  // The public career page's JSON search, explicitly allowed by robots.txt
  // (docs/source-catalog/eightfold.md). Detail 404s are clean, but no real
  // closed posting was checked yet: listings only.
  eightfold: {
    refPattern: EIGHTFOLD_REF,
    portalUrl: (ref) => `https://${ref.split("@")[0]}/careers`,
    list: listEightfold
  },
  // A company's own Magneto page, only when its own site links to it (owner
  // decision 2026-10-20; docs/source-catalog/magneto-official.md). A missing
  // posting answers 500, not 404: listings only.
  magneto: {
    refPattern: MAGNETO_REF,
    portalUrl: (ref) => `https://www.magneto365.com/co/empresas/${ref}/empleos`,
    list: listMagneto
  },
  // Google Careers' results page (docs/source-catalog/google.md): one board,
  // page 1 only (robots.txt forbids ?page=). A missing posting answers 200
  // with a generic page: listings only.
  google: {
    refPattern: /^google$/,
    portalUrl: () => "https://www.google.com/about/careers/applications/jobs/results?location=Colombia",
    list: listGoogle
  },
  // TP's own Colombia career search has a bounded JSON listing with dates.
  tp: {
    refPattern: /^colombia$/,
    portalUrl: () => "https://www.tp.com/es-co/ubicaciones/colombia/carreras/",
    list: listTp
  },
  // NEXA links to Workeando from its corporate site; only its public WP
  // collection is read. A detail-page 200 is not proof a posting is open.
  workeando: {
    refPattern: /^nexa-bpo$/,
    portalUrl: () => "https://workeando.com/ofertas/",
    list: listWorkeando
  },
  // Static vacancies from Frisby's corporate careers page.
  frisby: {
    refPattern: /^colombia$/,
    portalUrl: () => "https://frisby.info/gente-frisby/",
    list: listFrisby
  },
  // Altipal's CreeSer public vacancies, linked by its corporate site.
  altipal: {
    refPattern: /^creeser$/,
    portalUrl: () => "https://creeser.hr-suite.app/vacantes.php",
    list: listAltipal
  },
  // Workable public widget API + jobs.workable.com company API (docs/source-catalog/workable.md).
  workable: {
    refPattern: WORKABLE_REF,
    portalUrl: (ref) => (/^company\//i.test(ref) ? `https://jobs.workable.com/${ref}` : `https://apply.workable.com/${ref}/`),
    list: listWorkable
  },
  // Avature corporate career portals (RSS + HTML fallback + JobDetail under detailBudget).
  avature: {
    refPattern: AVATURE_REF,
    portalUrl: (ref) => `https://${ref}/SearchJobs`,
    list: listAvature
  },
  // Recruitee public offers API (GET https://{slug}.recruitee.com/api/offers/).
  recruitee: {
    refPattern: RECRUITEE_REF,
    portalUrl: (ref) => `https://${ref}.recruitee.com/`,
    list: listRecruitee
  },
  // Pinpoint public postings feed (GET https://{slug}.pinpointhq.com/postings.json).
  pinpoint: {
    refPattern: PINPOINT_REF,
    portalUrl: (ref) => `https://${ref}.pinpointhq.com/`,
    list: listPinpoint
  },
  // BreezyHR public JSON feed (GET https://{slug}.breezy.hr/json).
  breezy: {
    refPattern: BREEZY_REF,
    portalUrl: (ref) => `https://${ref}.breezy.hr/`,
    list: listBreezy
  },
  // BambooHR public careers JSON API (GET https://{slug}.bamboohr.com/careers/list).
  bamboohr: {
    refPattern: BAMBOOHR_REF,
    portalUrl: (ref) => `https://${ref}.bamboohr.com/careers`,
    list: listBambooHr
  },
  // Rippling ATS public board API (GET https://api.rippling.com/platform/api/ats/v1/board/{slug}/jobs).
  rippling: {
    refPattern: RIPPLING_REF,
    portalUrl: (ref) => `https://ats.rippling.com/${ref}/jobs`,
    list: listRippling
  },
  // Generic official corporate career portals publishing Sitemap + Schema.org/JobPosting JSON-LD.
  jsonld_site: {
    refPattern: JSONLD_SITE_REF,
    portalUrl: (ref) => {
      const { origin, entryPath } = splitJsonLdSiteRef(ref);
      return `${origin}${entryPath}`;
    },
    list: listJsonLdSite
  },
  // Oracle Recruiting Cloud / HCM Candidate Experience (docs/source-catalog/oracle-recruiting-cloud.md).
  oracle: {
    refPattern: ORACLE_REF,
    portalUrl: (ref) => {
      const [host, site] = ref.split("/");
      return `https://${host}/hcmUI/CandidateExperience/en/sites/${site}`;
    },
    list: listOracle
  },
  // JazzHR public career boards (https://{sub}.applytojob.com/apply).
  jazzhr: {
    refPattern: JAZZHR_REF,
    portalUrl: (ref) => `https://${ref}.applytojob.com/apply`,
    list: listJazzHr
  },
  // Zoho Recruit public CareerSite API.
  zohorecruit: {
    refPattern: ZOHORECRUIT_REF,
    portalUrl: (ref) => `https://${ref}.zohorecruit.com/jobs/Careers`,
    list: listZohoRecruit
  },
  // Comeet hosted career boards (COMPANY_POSITIONS_DATA).
  comeet: {
    refPattern: COMEET_REF,
    portalUrl: (ref) => `https://www.comeet.com/jobs/${ref}`,
    list: listComeet
  },
  // Aira public career portals (signed GCS feed + postula JSON-LD).
  aira: {
    refPattern: AIRA_REF,
    portalUrl: (ref) => `https://jobs.airavirtual.com/${ref}`,
    list: listAira
  },
  // HiringRoom corporate portals (/{jobs|portal}/get_vacancy/{id}).
  hiringroom: {
    refPattern: HIRINGROOM_REF,
    portalUrl: (ref) => `https://${ref}.hiringroom.com/jobs`,
    list: listHiringRoom
  },
  // Jobvite hosted boards (listing + JobPosting JSON-LD).
  jobvite: {
    refPattern: JOBVITE_REF,
    portalUrl: (ref) => `https://jobs.jobvite.com/${ref}/jobs`,
    list: listJobvite
  },
  // Trakstar Hire (Recruiterbox) public RSS 2.0 feed.
  trakstar: {
    refPattern: TRAKSTAR_REF,
    portalUrl: (ref) => `https://${ref}.hire.trakstar.com/`,
    list: listTrakstar
  },
  // Personio search.json + detail JobPosting JSON-LD (.com / .de).
  personio: {
    refPattern: PERSONIO_REF,
    portalUrl: (ref) => {
      const [, sub, tld] = PERSONIO_REF.exec(ref)!;
      return `https://${sub}.jobs.personio.${tld}/`;
    },
    list: listPersonio
  },
  // Gem public job board v0 API.
  gem: {
    refPattern: GEM_REF,
    portalUrl: (ref) => `https://jobs.gem.com/${ref}`,
    list: listGem
  },
  // Freshteam hosted career portals (listing + JobPosting JSON-LD).
  freshteam: {
    refPattern: FRESHTEAM_REF,
    portalUrl: (ref) => `https://${ref}.freshteam.com/jobs`,
    list: listFreshteam
  },
  // ADP Workforce Now Career Center public job-requisitions API.
  adp: {
    refPattern: ADP_REF,
    portalUrl: (ref) => {
      const [cid, ccId] = ref.split("/");
      return `https://workforcenow.adp.com/mascsr/default/mdf/recruitment/recruitment.html?cid=${cid}&ccId=${ccId}`;
    },
    list: listAdp
  },
  // Paylocity Recruiting public boards (window.pageData + Details).
  paylocity: {
    refPattern: PAYLOCITY_REF,
    portalUrl: (ref) => `https://recruiting.paylocity.com/recruiting/jobs/All/${ref}`,
    list: listPaylocity
  },
  // UKG Pro Recruiting / UltiPro JobBoard public search + OpportunityDetail.
  ultipro: {
    refPattern: ULTIPRO_REF,
    portalUrl: (ref) => {
      const [host, tenant, boardId] = ref.split("/");
      return `https://${host}/${tenant}/JobBoard/${boardId}`;
    },
    list: listUltiPro
  },
  // JOIN corporate career profiles (listing + JobPosting JSON-LD).
  join: {
    refPattern: JOIN_REF,
    portalUrl: (ref) => `https://join.com/companies/${ref}`,
    list: listJoin
  },
  // Manatal hosted career portals (*.careers-page.com + JobPosting JSON-LD).
  manatal: {
    refPattern: MANATAL_REF,
    portalUrl: (ref) => `https://${ref}.careers-page.com/`,
    list: listManatal
  },
  // JobScore public Atom 1.0 feed.
  jobscore: {
    refPattern: JOBSCORE_REF,
    portalUrl: (ref) => `https://careers.jobscore.com/careers/${ref}`,
    list: listJobScore
  }
};

/** True when `ref` is a well-formed reference for that ATS. */
export function isValidRef(ref: EmployerSourceRef): boolean {
  return CONNECTORS[ref.atsType]?.refPattern.test(ref.atsRef) ?? false;
}

export function portalUrl(ref: EmployerSourceRef): string {
  return CONNECTORS[ref.atsType].portalUrl(ref.atsRef);
}

export function canConfirmClosure(atsType: EmployerSourceRef["atsType"]): boolean {
  return Boolean(CONNECTORS[atsType]?.postingUrl);
}

/**
 * True only when the ATS itself says the posting no longer exists (404/410).
 * Errors, timeouts and anything else are "not proven" — never a closure.
 */
export async function confirmPostingGone(ref: EmployerSourceRef, externalId: string, http: HttpGet): Promise<boolean> {
  const build = CONNECTORS[ref.atsType]?.postingUrl;
  if (!build || !isValidRef(ref) || !/^[A-Za-z0-9-]{1,100}$/.test(externalId)) return false;
  try {
    const response = await http(build(ref.atsRef, externalId));
    return response.status === 404 || response.status === 410;
  } catch {
    return false;
  }
}

function errorDetail(error: unknown): string {
  return (error instanceof Error ? error.message : String(error)).slice(0, 200);
}

/** Reads one employer board end to end. Never throws. */
export async function listBoard(ref: EmployerSourceRef, http: HttpGet, options: ListOptions = {}): Promise<BoardListing> {
  const connector = CONNECTORS[ref.atsType];
  if (!connector) return { kind: "error", detail: `ATS sin conector: ${ref.atsType}` };
  if (!connector.refPattern.test(ref.atsRef)) return { kind: "error", detail: "ats_ref con formato inválido" };
  try {
    return await connector.list(ref.atsRef, http, options);
  } catch (error) {
    return { kind: "error", detail: errorDetail(error) };
  }
}

async function listSmartRecruiters(identifier: string, http: HttpGet, options: ListOptions): Promise<BoardListing> {
  const postings: RawAtsPosting[] = [];
  const pageSize = 100;
  let firstEtag: string | null = null;
  let firstLastModified: string | null = null;
  for (let page = 0; page < MAX_PAGES; page++) {
    const url = `https://api.smartrecruiters.com/v1/companies/${identifier}/postings?country=co&limit=${pageSize}&offset=${page * pageSize}`;
    const response = await http(
      url,
      page === 0 ? { ifNoneMatch: options.ifNoneMatch ?? undefined, ifModifiedSince: options.ifModifiedSince ?? undefined } : undefined
    );
    if (page === 0 && response.status === 304) {
      return {
        kind: "not_modified",
        detail: "HTTP 304 Not Modified",
        etag: response.headers?.etag ?? options.ifNoneMatch ?? null,
        lastModified: response.headers?.["last-modified"] ?? options.ifModifiedSince ?? null
      };
    }
    if (page === 0) {
      firstEtag = response.headers?.etag ?? null;
      firstLastModified = response.headers?.["last-modified"] ?? null;
    }
    if (response.status === 404) return { kind: "not_found", detail: "el ATS respondió 404 para esta empresa" };
    if (response.status !== 200) return { kind: "error", detail: `HTTP ${response.status} en la página ${page + 1}` };
    const parsed = SmartRecruitersPage.safeParse(safeJson(response.body));
    if (!parsed.success) return { kind: "error", detail: `forma inesperada en la página ${page + 1}` };
    postings.push(...parsed.data.content.map((posting) => smartRecruitersPosting(identifier, posting)));
    if (parsed.data.content.length < pageSize || postings.length >= parsed.data.totalFound) {
      // totalFound is the Colombia count (country=co), so the board total
      // used for the mass-drop guard is the same subset.
      const known = options.knownIds ?? new Set<string>();
      let budget = options.detailBudget ?? 0;
      for (const posting of postings) {
        if (budget > 0 && !known.has(posting.externalId)) {
          budget--;
          try {
            const detailResp = await http(
              `https://api.smartrecruiters.com/v1/companies/${identifier}/postings/${posting.externalId}`
            );
            if (detailResp.status === 200) {
              const detailText = smartRecruitersDetailText(safeJson(detailResp.body));
              if (detailText) {
                posting.descriptionText = detailText;
                posting.partial = false;
                continue;
              }
            }
          } catch {
            // Detail enrichment is best-effort; preserve partial=true so existing text stays intact.
          }
        }
        if (posting.descriptionText === null) posting.partial = true;
      }
      return { kind: "complete", boardTotal: parsed.data.totalFound, postings, etag: firstEtag, lastModified: firstLastModified };
    }
  }
  return { kind: "error", detail: `más de ${MAX_PAGES} páginas: listado incompleto, no se cierra nada` };
}
