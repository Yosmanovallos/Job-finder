import {
  findAlike,
  findJobIdByPosting,
  findJobIdByUrl,
  findSameJob,
  getCachedSnapshot,
  ourJobDraft,
  putCachedSnapshot
} from "./repository.js";
import { readAtsPosting } from "./ats.js";
import type { ResolverDeps } from "./resolve.js";
import { safeFetchHtml } from "./safe-fetch.js";

/** Production wiring of the resolver: real database, real ATS APIs, SSRF-safe fetch. */
export function jobLinkDeps(): ResolverDeps {
  return {
    ourJobDraft,
    findJobIdByUrl,
    findJobIdByPosting,
    findAlike,
    findSameJob,
    getCached: (key) => getCachedSnapshot(key),
    putCached: (key, snapshot) => putCachedSnapshot(key, snapshot),
    readAts: (ref) => readAtsPosting(ref),
    fetchHtml: (url) => safeFetchHtml(url)
  };
}
