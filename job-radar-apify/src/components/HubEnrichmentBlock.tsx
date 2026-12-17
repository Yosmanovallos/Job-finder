import { renderHubEnrichmentHtml, type HubEnrichment } from "../lib/hub-enrichment.js";
import type { FactRow } from "../lib/aeo-direct-answer.js";

// Same HTML string the category and company SSR routes inject.
export function HubEnrichmentBlock({ hub, facts }: { hub: HubEnrichment; facts: ReadonlyArray<FactRow> }) {
  return <div dangerouslySetInnerHTML={{ __html: renderHubEnrichmentHtml(hub, facts) }} />;
}
