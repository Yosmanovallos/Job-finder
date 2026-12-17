/**
 * Concise Markdown for /empleos and /empleos/* hub pages.
 *
 * Same facts the HTML hub already renders (title, summary, jobs, links,
 * canonical URL). No extra query and no invented counts.
 *
 * Cloudflare on this zone ignores Vary: Accept (docs/AGENT-READINESS-RUNBOOK.md),
 * and hub HTML is otherwise cached at the edge for 300s. Both variants are
 * private/no-store so a cached HTML response cannot be reused as Markdown.
 */

export interface EmpleosMarkdownJob {
  href: string;
  title: string;
  company: string;
  location: string;
}

export interface EmpleosMarkdownLink {
  href: string;
  label: string;
}

export interface EmpleosMarkdownInput {
  heading: string;
  summary: string;
  canonicalUrl: string;
  jobs: EmpleosMarkdownJob[];
  links?: EmpleosMarkdownLink[];
  linksHeading?: string;
}

/** The HTML hub already caps the list (24 on the index, 60 on a category page). */
export const EMPLEOS_MARKDOWN_JOB_LIMIT = 60;
export const EMPLEOS_MARKDOWN_LINK_LIMIT = 40;

export const EMPLEOS_HUB_HTML_HEADERS: Record<string, string> = {
  "Content-Type": "text/html; charset=utf-8",
  "Cache-Control": "private, no-store",
  Vary: "Accept, Accept-Encoding"
};

export const EMPLEOS_HUB_MARKDOWN_HEADERS: Record<string, string> = {
  "Content-Type": "text/markdown; charset=utf-8",
  "Cache-Control": "private, no-store",
  Vary: "Accept, Accept-Encoding"
};

function markdownLabel(value: string): string {
  return value.replaceAll("[", " ").replaceAll("]", " ").replace(/\s+/g, " ").trim();
}

export function renderEmpleosHubMarkdown(input: EmpleosMarkdownInput): string {
  const jobs = input.jobs.slice(0, EMPLEOS_MARKDOWN_JOB_LIMIT);
  const links = (input.links ?? []).slice(0, EMPLEOS_MARKDOWN_LINK_LIMIT);
  const lines = [`# ${input.heading}`, "", input.summary.trim(), "", `Canónica: ${input.canonicalUrl}`, ""];
  if (jobs.length > 0) {
    lines.push("## Vacantes activas", "");
    for (const job of jobs) {
      const detail = [job.company, job.location].filter(Boolean).join(" · ");
      lines.push(`- [${markdownLabel(job.title)}](${job.href})${detail ? ` — ${detail}` : ""}`);
    }
    lines.push("");
  }
  if (links.length > 0) {
    lines.push(`## ${input.linksHeading || "Enlaces del hub"}`, "");
    for (const link of links) lines.push(`- [${markdownLabel(link.label)}](${link.href})`);
    lines.push("");
  }
  return lines.join("\n").replace(/\n{3,}/g, "\n\n").trimEnd() + "\n";
}
