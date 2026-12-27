import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { extractPdfText } from "../src/cv-studio/cv-file/cv-pdf.js";
import { unwrapText } from "../src/cv-studio/cv-file/unwrap.js";
import { readCv } from "../src/cv-tailor/source.js";
import { bankCase } from "../scripts/cv-quality/bank.js";

// Un renglón cortado por el margen no es otro dato. Todo inventado; las hojas se hacen con fixtures/cv-layouts/make.mjs.
const at = (name: string) => new URL(`./fixtures/cv-layouts/${name}`, import.meta.url);
const flat = (s: string) => s.replace(/^[\s•\-*]+/, "").replace(/\s+/g, " ").trim();

for (const layout of ["ul", "just", "dash", "bare", "wide", "tight", "col"]) {
  test(`una tarea en dos renglones vuelve entera: hoja «${layout}»`, async () => {
    const want = JSON.parse(await readFile(at("want.json"), "utf8")) as string[];
    const { text } = await extractPdfText(new Uint8Array(await readFile(at(`${layout}.pdf`))));
    const lines = text.split("\n").map(flat);
    assert.deepEqual(want.filter((w) => !lines.includes(w)), []);
  });
}

test("lo mismo con el texto copiado de un PDF", () => {
  const cv = [
    "EXPERIENCIA", "Analista de procesos, Corporación Buen Rumbo, 2021 - 2024",
    "• Diseñé 14 flujos de conciliación de facturas construidos con UiPath y Power",
    "Automate para revisar los pagos a proveedores de las tres sedes y de la oficina",
    "principal",
    "• Capacité a 9 compañeros",
    "• Preparé los tableros de ventas, inventario y rotación por tienda para la",
    "gerencia comercial"
  ].join("\n");
  assert.deepEqual(unwrapText(cv).split("\n").slice(2), [
    "• Diseñé 14 flujos de conciliación de facturas construidos con UiPath y Power Automate para revisar los pagos a proveedores de las tres sedes y de la oficina principal",
    "• Capacité a 9 compañeros",
    "• Preparé los tableros de ventas, inventario y rotación por tienda para la gerencia comercial"
  ]);
});

test("un texto que no viene cortado queda igual", () => {
  // «…de 30 a 90 días» no termina en «as»: la tilde no parte la palabra.
  for (let i = 0; i < 300; i++) {
    const { cv } = bankCase(i, 7).pair;
    assert.equal(unwrapText(cv), cv, `caso ${i}`);
  }
});

test("una tarea con su lista de programas no se parte", () => {
  const task = "• Analicé datos de uso del sitio con Google Analytics, Microsoft Clarity, Looker Studio, y Tableau, identificando los pasos donde se iban las personas y proponiendo mejoras para el formulario de compra";
  const { lines } = readCv(`EXPERIENCIA\nAnalista, Empresa Inventada, 2021 - 2024\n${task}\n• Capacité a 9 compañeros`);
  assert.ok(lines.some((l) => l.text.includes("Google Analytics") && l.text.includes("formulario de compra")), JSON.stringify(lines));
});
