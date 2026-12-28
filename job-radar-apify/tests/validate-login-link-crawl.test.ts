import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (file: string) => fs.readFileSync(path.join(root, file), "utf8");

// Search Console 2026-12: ~2,200 «Bloqueada por robots.txt» and 4 «Se ha
// indexado aunque un archivo robots.txt la tenía bloqueada», all
// /login?return_to=<page>. The header rendered that href on every page.
test("GSC-2026-12 the header's crawlable login link is plain /login", () => {
  const header = read("src/sections/Header.tsx");
  assert.doesNotMatch(header, /to=\{loginHref\}/, "no per-page login href");
  assert.equal((header.match(/to="\/login"/g) || []).length, 2, "desktop and mobile links");
  assert.match(header, /navigate\(loginTarget\)/, "return_to is added on click");
  assert.match(header, /return_to=\$\{encodeURIComponent\(location\.pathname \+ location\.search\)\}/);
  // /login is crawlable so Google can read its noindex and drop the old
  // /login?return_to= URLs it already knows (robots.txt hid that noindex).
  // No new ones are linked, so the extra crawl is a one-off.
  const robots = read("static/robots.txt");
  assert.doesNotMatch(robots, /^Disallow: \/login\b/m);
  assert.match(robots, /^Disallow: \/cuenta$/m, "account pages stay disallowed");
  assert.match(read("src/lib/page-meta.ts"), /"\/login": \{[^}]*noindex: true/s, "/login is noindex");
});
