import { DEV_PAIRS } from "../../tests/fixtures/cv-quality/index.js";
import { readCv } from "../../src/cv-tailor/source.js";

// Muestra lo que vería el modelo de cada CV de ajuste (nunca de los reservados).
const seen = new Set<string>();
for (const p of DEV_PAIRS) {
  if (seen.has(p.cvId)) continue;
  seen.add(p.cvId);
  const s = readCv(p.cv);
  console.log(`\n== ${p.cvId} | ${s.name} | ${s.phone} | ${s.email} | ${s.city} | ${s.links} | quitado: ${s.removed}`);
  for (const l of s.lines) console.log(`L${l.id}: ${l.text}`);
}
