/* eslint-disable @typescript-eslint/no-explicit-any -- herramienta de medición: lee JSON suelto de corridas y del puente */
/** Hoja para revisar a mano: cada texto con las líneas de donde salió. npx tsx scripts/cv-quality/show.ts --split dev --variant v2 [--only D01] */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { plainText } from "../../src/cv-tailor/export.js";
import { arg, OUT_DIR } from "./common.js";

const dir = join(OUT_DIR, "runs", arg("split", "dev"));
const only = arg("only").split(",").filter(Boolean);
for (const variant of readdirSync(dir).filter((v) => v.includes(arg("variant"))))
  for (const file of readdirSync(join(dir, variant)).filter((f) => !only.length || only.includes(f.replace(".json", "")))) {
    const r = JSON.parse(readFileSync(join(dir, variant, file), "utf8"));
    console.log(`\n######## ${r.pair} ${variant} ${r.error ?? `encaje=${r.fit} ${r.wall?.toFixed(0)} s USD ${r.costUsd?.toFixed(4)}`}`);
    if (!r.cv) continue;
    console.log(plainText(r.cv));
    console.log(`-- por qué: ${r.fitReason}\n-- cerca: ${r.near.map((n: any) => `${n.term} ← ${n.quote}`).join(" ; ")}\n-- falta: ${r.missing.map((m: any) => m.term).join(" ; ")}\n-- confirmar: ${r.confirm.join(" ; ")}\n-- fuera: ${r.leftOut.join(" ; ")}`);
    console.log(`-- frenado:\n${r.caught.map((c: any) => `   ${c.text} ✗ ${c.problem}`).join("\n")}\n-- respaldo: ${r.fallbacks.map((f: any) => `${f.action} ${f.reason}`).join(" ; ")}`);
    console.log(`-- prueba:\n${r.trace.filter((t: any) => /^[bs]/.test(t.id)).map((t: any) => `   ${t.id} ${t.how} ${t.text}\n      ← ${t.from.map((f: any) => f.text).join(" ⏐ ")}`).join("\n")}`);
  }
