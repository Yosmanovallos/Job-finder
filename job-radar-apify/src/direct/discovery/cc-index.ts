import { safeJson } from "../text.js";
import type { DirectAtsType } from "../types.js";

/**
 * Common Crawl CDX index reads (docs/adr/0006-direct-employers.md §7, §13).
 * The index is often overloaded (504): every request is retried a few times
 * with growing pauses, and an index that never answers is "no data" (null),
 * never "zero boards". Only URLs come back; no page is fetched.
 */

export const CDX = "https://index.commoncrawl.org";
const UA = "BuscoTrabajoBot/1.0 (+https://buscotrabajo.co)";
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** Body of a CDX response, "" for 404 (no captures), null when it never answered. */
export type CdxGet = (url: string) => Promise<string | null>;

/**
 * URL patterns per connector whose board ref is in the URL itself. Eightfold
 * (ref needs the employer's domain), SuccessFactors (career sites live on the
 * employer's host) and Magneto (also a job board) are left out.
 */
export const CC_PATTERNS: { atsType: DirectAtsType; pattern: string; sample: string }[] = [
  { atsType: "workday", pattern: "*.myworkdayjobs.com", sample: "https://rappi.wd12.myworkdayjobs.com/Rappi_jobs" },
  { atsType: "smartrecruiters", pattern: "jobs.smartrecruiters.com/*", sample: "https://jobs.smartrecruiters.com/BoschGroup/1" },
  { atsType: "greenhouse", pattern: "boards.greenhouse.io/*", sample: "https://boards.greenhouse.io/vtex/jobs/1" },
  { atsType: "greenhouse", pattern: "job-boards.greenhouse.io/*", sample: "https://job-boards.greenhouse.io/vtex/jobs/1" },
  { atsType: "lever", pattern: "jobs.lever.co/*", sample: "https://jobs.lever.co/yuno/1" },
  { atsType: "ashby", pattern: "jobs.ashbyhq.com/*", sample: "https://jobs.ashbyhq.com/addi/1" },
  { atsType: "teamtailor", pattern: "*.teamtailor.com", sample: "https://qualacompany.teamtailor.com/jobs" },
  { atsType: "workable", pattern: "apply.workable.com/*", sample: "https://apply.workable.com/nubank/" },
  { atsType: "recruitee", pattern: "*.recruitee.com", sample: "https://bitfinex.recruitee.com/" },
  { atsType: "pinpoint", pattern: "*.pinpointhq.com", sample: "https://indrive.pinpointhq.com/" },
  { atsType: "breezy", pattern: "*.breezy.hr", sample: "https://vald.breezy.hr/" },
  { atsType: "bamboohr", pattern: "*.bamboohr.com/careers*", sample: "https://bold.bamboohr.com/careers" },
  { atsType: "rippling", pattern: "ats.rippling.com/*", sample: "https://ats.rippling.com/fountain/jobs" },
  { atsType: "avature", pattern: "*.avature.net/*", sample: "https://acme.avature.net/en_US/careers/SearchJobs" },
  { atsType: "workday", pattern: "*.myworkdaysite.com/recruiting/*", sample: "https://wd1.myworkdaysite.com/recruiting/abinbev/COL" },
  { atsType: "oracle", pattern: "*.oraclecloud.com/hcmUI/CandidateExperience/*", sample: "https://hbcp.fa.us2.oraclecloud.com/hcmUI/CandidateExperience/en/sites/CX_1" },
  { atsType: "jazzhr", pattern: "*.applytojob.com", sample: "https://toolsgroup.applytojob.com/apply" },
  { atsType: "zohorecruit", pattern: "*.zohorecruit.com", sample: "https://cidenet.zohorecruit.com/jobs/Careers" },
  { atsType: "comeet", pattern: "www.comeet.com/jobs/*", sample: "https://www.comeet.com/jobs/rapyd/73.00E" },
  { atsType: "aira", pattern: "jobs.airavirtual.com/*", sample: "https://jobs.airavirtual.com/jaramillomora" },
  { atsType: "hiringroom", pattern: "*.hiringroom.com", sample: "https://alsea.hiringroom.com/jobs" },
  { atsType: "jobvite", pattern: "jobs.jobvite.com/*", sample: "https://jobs.jobvite.com/leantechio/jobs" },
  { atsType: "trakstar", pattern: "*.hire.trakstar.com", sample: "https://midea.hire.trakstar.com/" },
  { atsType: "personio", pattern: "*.jobs.personio.com", sample: "https://fintiba.jobs.personio.com/" },
  { atsType: "personio", pattern: "*.jobs.personio.de", sample: "https://expatrio1.jobs.personio.de/" },
  { atsType: "gem", pattern: "jobs.gem.com/*", sample: "https://jobs.gem.com/felix" },
  { atsType: "freshteam", pattern: "*.freshteam.com", sample: "https://aliaddo.freshteam.com/jobs" },
  { atsType: "paylocity", pattern: "recruiting.paylocity.com/recruiting/jobs/All/*", sample: "https://recruiting.paylocity.com/recruiting/jobs/All/67c76e24-da8b-4733-a8b3-9c1fe859c5b9/Peak-Support-LLC" },
  { atsType: "ultipro", pattern: "recruiting.ultipro.com/*", sample: "https://recruiting.ultipro.com/BER1010BERLA/JobBoard/e29139b4-d372-4d70-a3ff-bd197b49e894" },
  { atsType: "ultipro", pattern: "recruiting2.ultipro.com/*", sample: "https://recruiting2.ultipro.com/CRA1009CRWL/JobBoard/755fc3a5-077f-4395-ad9a-01ffdc6dea89" },
  { atsType: "join", pattern: "join.com/companies/*", sample: "https://join.com/companies/ocasa" },
  { atsType: "manatal", pattern: "*.careers-page.com", sample: "https://assistcard.careers-page.com/" },
  { atsType: "jobscore", pattern: "careers.jobscore.com/careers/*", sample: "https://careers.jobscore.com/careers/blossom" }
];

/** Retries stop at `deadline`: a slow index ends the read, it never outlives the run. */
export function httpCdxGet(deadline: number, timeoutMs = 120_000, pauseMs = 10_000): CdxGet {
  return async (url) => {
    for (let attempt = 0; attempt < 4; attempt++) {
      const left = deadline - Date.now();
      if (left < 5_000) return null;
      try {
        const response = await fetch(url, { headers: { "User-Agent": UA }, signal: AbortSignal.timeout(Math.min(timeoutMs, left)) });
        if (response.status === 200) return await response.text();
        if (response.status === 404) return "";
      } catch {
        // network error or timeout: same as a 5xx
      }
      await sleep(pauseMs * (attempt + 1));
    }
    return null;
  };
}

/** The newest crawls, newest first; [] when the index never answered. */
export async function latestCrawls(get: CdxGet, count = 3): Promise<string[]> {
  const body = await get(`${CDX}/collinfo.json`);
  const list = body ? (safeJson(body) as { id: string }[] | undefined) : undefined;
  return (Array.isArray(list) ? list : []).map((entry) => entry.id).slice(0, count);
}

/** URLs the index has for the pattern, page by page, bounded by pages and deadline. Null when it never answered. */
export async function cdxUrls(
  get: CdxGet,
  crawl: string,
  pattern: string,
  options: { deadline: number; maxPages: number; pauseMs: number }
): Promise<string[] | null> {
  const base = `${CDX}/${crawl}-index?url=${encodeURIComponent(pattern)}&output=json&fl=url&filter=status:200`;
  const pages = safeJson((await get(`${base}&showNumPages=true`)) ?? "") as { pages?: number } | undefined;
  if (!pages?.pages) return null;
  const urls: string[] = [];
  for (let page = 0; page < Math.min(pages.pages, options.maxPages) && Date.now() < options.deadline; page++) {
    const body = await get(`${base}&page=${page}`);
    if (body === null) return urls.length ? urls : null;
    for (const line of body.split("\n")) {
      const row = safeJson(line) as { url?: string } | undefined;
      if (typeof row?.url === "string") urls.push(row.url);
    }
    if (options.pauseMs > 0) await sleep(options.pauseMs);
  }
  return urls;
}
