/**
 * Small text helpers shared by the ATS connectors (src/direct/) and the
 * Resume Studio link resolver. Lives in lib so the web server can use it
 * without importing src/direct/ (ADR 0006 §9).
 */

const NAMED_ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " "
};

export function decodeEntities(text: string): string {
  return text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (match, entity: string) => {
    if (entity[0] === "#") {
      const code = entity[1] === "x" || entity[1] === "X" ? parseInt(entity.slice(2), 16) : parseInt(entity.slice(1), 10);
      return Number.isFinite(code) && code > 0 && code < 0x110000 ? String.fromCodePoint(code) : match;
    }
    return NAMED_ENTITIES[entity.toLowerCase()] ?? match;
  });
}

export interface HtmlBlock {
  /** The opening tag, whole. */
  open: string;
  inner: string;
  start: number;
  end: number;
}

/**
 * Up to the last «>». A page is somebody else's text: «<x <x <x…» without a
 * «>» makes every `<tag[^>]*>` search read to the end again and again, and
 * that blocks the whole server for seconds. Cut there, each search is linear.
 */
export function closedTags(html: string): string {
  return html.slice(0, html.lastIndexOf(">") + 1);
}

/** Each `<name …>…</name>`, in one pass: with no closing tag ahead, it stops. */
export function* htmlBlocks(html: string, name: string): Generator<HtmlBlock> {
  const safe = closedTags(html);
  const open = new RegExp(`<${name}(?![\\w-])[^>]*>`, "gi");
  const close = new RegExp(`</${name}\\s{0,20}>`, "gi");
  for (let m = open.exec(safe); m; m = open.exec(safe)) {
    close.lastIndex = open.lastIndex;
    const end = close.exec(safe);
    if (!end) return;
    yield { open: m[0], inner: safe.slice(open.lastIndex, end.index), start: m.index, end: close.lastIndex };
    open.lastIndex = close.lastIndex;
  }
}

export function withoutBlocks(html: string, name: string): string {
  let out = "";
  let from = 0;
  for (const b of htmlBlocks(html, name)) {
    out += `${html.slice(from, b.start)} `;
    from = b.end;
  }
  return out + html.slice(from);
}

export function withoutComments(html: string): string {
  let out = "";
  let from = 0;
  for (let at = html.indexOf("<!--"); at >= 0; at = html.indexOf("<!--", from)) {
    const end = html.indexOf("-->", at + 4);
    if (end < 0) break;
    out += `${html.slice(from, at)} `;
    from = end + 3;
  }
  return out + html.slice(from);
}

/** HTML (possibly entity-encoded, as Greenhouse sends it) to plain text. */
export function htmlToText(html: string): string {
  const decoded = withoutBlocks(withoutBlocks((/&lt;\w/.test(html) ? decodeEntities(html) : html).replace(/\r/g, ""), "script"), "style");
  const tagged = closedTags(decoded);
  return decodeEntities(
    tagged
      // One pass for every tag: taking out «</div>» first would leave the «<» before it unclosed.
      .replace(/<[^>]+>/g, (tag) => (/^<(br\s*\/?|\/(p|div|li|h[1-6]|tr|ul|ol))>$/i.test(tag) ? "\n" : /^<li\b/i.test(tag) ? "- " : " ")) + decoded.slice(tagged.length)
  )
    .replace(/[ \t\u00a0]+/g, " ")
    .replace(/ *\n */g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/** Trimmed non-empty string, or null. */
export function text(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

/** ISO timestamp from an ISO string or epoch milliseconds; null when absent or unparseable. */
export function isoDate(value: unknown): string | null {
  if (value === null || value === undefined || value === "") return null;
  const date = typeof value === "number" ? new Date(value) : new Date(String(value));
  return Number.isFinite(date.getTime()) ? date.toISOString() : null;
}

export function safeJson(body: string): unknown {
  try {
    return JSON.parse(body) as unknown;
  } catch {
    return undefined;
  }
}
