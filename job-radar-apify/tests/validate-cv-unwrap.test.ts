import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { extractPdfText } from "../src/cv-studio/cv-file/cv-pdf.js";
import { parseCvFile } from "../src/cv-studio/cv-file/cv-file-import.js";
import { readingOf } from "../src/cv-studio/cv-file/doubt.js";
import { tidyText } from "../src/cv-studio/cv-file/tidy.js";
import { canLead, titleFirst, unwrapPdf, unwrapText } from "../src/cv-studio/cv-file/unwrap.js";
import { readCv } from "../src/cv-tailor/source.js";
import { bankCase } from "../scripts/cv-quality/bank.js";
import { documentXml, makeDocx, makePdf, SAMPLE_CV_LINES } from "./fixtures/cv-files.js";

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

test("con más de 4 páginas se leen las primeras 4 y se sabe cuántas faltaron", async () => {
  const five = Array.from({ length: 6 }, (_, i) => [...SAMPLE_CV_LINES, `Hoja numero ${i + 1}`]);
  const pdf = await parseCvFile(makePdf({ pages: five }), { firstPages: true });
  assert.deepEqual([pdf.pages, pdf.pagesRead], [6, 4]);
  assert.ok(pdf.text.includes("Hoja numero 4") && !pdf.text.includes("Hoja numero 5"));
  const paged = documentXml(["uno", "dos", "tres", "cuatro", "cinco", "seis"].map((x) => `pagina ${x}`)).replace(/<w:p><w:r>(?=<w:t[^>]*>pagina (?!uno))/g, "<w:p><w:r><w:lastRenderedPageBreak/>");
  const docx = await parseCvFile(makeDocx({ documentXml: paged, pages: 6 }), { firstPages: true });
  assert.deepEqual([docx.pages, docx.pagesRead], [6, 4]);
  assert.ok(docx.text.includes("pagina cuatro") && !docx.text.includes("pagina cinco"));
  assert.equal((await parseCvFile(makePdf(), { firstPages: true })).pagesRead, undefined);
});

test("un Word antiguo o con contraseña dice qué hacer", async () => {
  await assert.rejects(parseCvFile(Buffer.concat([Buffer.from("d0cf11e0a1b11ae1", "hex"), Buffer.alloc(600)])), { code: "old_word" });
});

test("letras separadas, tildes sueltas, links partidos y números de página", () => {
  const raw = "E X P E R I E N C I A  L A B O R A L\nfacturaci´on de 3 a˜nos con M´ıa\nlinkedin.com/in/laura-\nprueba-19a\nPágina 1 de 2\nPágina web de la empresa\nauto\u00admatización";
  assert.equal(tidyText(raw), "EXPERIENCIA LABORAL\nfacturación de 3 años con Mía\nlinkedin.com/in/laura-prueba-19a\nPágina web de la empresa\nautomatización");
  assert.equal(tidyText("Nivel A B C en inglés"), "Nivel A B C en inglés");
});

test("el nombre en letra grande va primero aunque la barra lateral se haya guardado antes", () => {
  const row = (str: string, size: number, y: number) => ({ str, size, y, x: 40, width: str.length * 5, font: "f", eol: true });
  const page = [row("Contacto", 10, 700), row("Bogotá, Colombia", 10, 680), row("Idiomas", 10, 660), row("Español", 10, 640), row("Laura Prueba Inventada", 24, 700), row("Analista de datos", 11, 670)];
  assert.equal(unwrapPdf(titleFirst([page]))[0], "Laura Prueba Inventada");
  const usual = [page[4], page[5], ...page.slice(0, 4)];
  assert.deepEqual(titleFirst([usual]), [usual]);
});

test("lo que se leyó se muestra, y solo se duda de una lectura rara", () => {
  const good = readingOf(["Laura Prueba Inventada", "Bogotá | 300 000 00 00 | laura@ejemplo.test", "EXPERIENCIA", "Analista de datos, Empresa Inventada, 2020 - 2024", "Preparé tableros de ventas para 22 tiendas y los actualicé cada lunes"].join("\n"), 1);
  assert.deepEqual([good.name, good.email, good.phone], ["Laura Prueba Inventada", "laura@ejemplo.test", "300 000 00 00"]);
  assert.equal(readingOf("Bogotá, Colombia\nLaura Prueba Inventada", null).name, "Laura Prueba Inventada");
  for (let i = 0; i < 300; i++) assert.equal(readingOf(bankCase(i, 7).pair.cv, null).doubt, "", `caso ${i}`);
  assert.equal(readingOf(Array.from({ length: 4 }, () => "•\nTarea de la persona").join("\n"), null).doubt, "viñetas sin texto");
  assert.equal(readingOf("Laura Prueba", 1).doubt, "casi sin letras");
});

test("en Word, el nombre en letra grande va primero aunque su cuadro se haya guardado después", async () => {
  const p = (text: string, size: number) => `<w:p><w:r><w:rPr><w:sz w:val="${size}"/></w:rPr><w:t>${text}</w:t></w:r></w:p>`;
  const xml = documentXml([]).replace("</w:body>", `${["Contacto", "300 000 00 00", "Idiomas", "Inglés B2"].map((t) => p(t, 20)).join("")}${p("Laura Prueba Inventada", 48)}${p("Analista de datos", 22)}</w:body>`);
  const { text } = await parseCvFile(makeDocx({ documentXml: xml }));
  assert.equal(text.split("\n")[0], "Laura Prueba Inventada");
  assert.equal(text.match(/Laura/g)?.length, 1);
});

test("una hoja que es solo una foto se avisa; una en blanco, no", async () => {
  assert.deepEqual((await parseCvFile(makePdf({ pages: [SAMPLE_CV_LINES, []], photoPages: [2] }))).photoPages, [2]);
  assert.equal((await parseCvFile(makePdf({ pages: [SAMPLE_CV_LINES, []] }))).photoPages, undefined);
  await assert.rejects(parseCvFile(makePdf({ pages: [[]], photoPages: [1] })), { code: "no_text" });
});

test("un título en letra grande no pasa por nombre, ni reemplaza al que ya está arriba", () => {
  for (const title of ["Professional Experience", "Cover Letter", "Hoja de Vida", "Datos Personales"]) assert.equal(canLead(title, ["Bogotá", "300 000 00 00"]), false, title);
  assert.equal(canLead("Laura Prueba Inventada", ["Datos de contacto", "Bogotá", "laura@ejemplo.test"]), true);
  assert.equal(canLead("Quality Analyst", ["Laura Prueba Inventada", "Bogotá"]), false);
});

test("banco 51: un CV en párrafos y sin viñetas no se parte en la mitad de una frase", () => {
  const en = "EXPERIENCE\nVirtual Assistant\nCompañía La Ceiba Azul | May 2020 - Present\nBooked flights and hotels for 11 trips in 2024. Type receipts into a Google Sheet every\nFriday. Keep the calendars of 2 founders and move meetings when they clash.\n\nVirtual Assistant\nSoluciones Puerto Nuevo | Jan 2018 - Jan 2020\nBasic Canva for birthday cards. Worked with clients in 2 time zones. Move cards in\nTrello when a task is done.";
  const out = unwrapText(en).split("\n");
  assert.ok(out.some((l) => l.includes("every Friday. Keep the calendars")), out.join("\n"));
  assert.ok(out.some((l) => l.includes("Move cards in Trello when")));
  assert.equal(out[1], "Virtual Assistant");
  const es = "Comercial Tres Esquinas | enero 2018 - enero 2020\nAseo de 3 pisos de oficinas y 14 baños. Servía los tintos y organizaba la sala de\njuntas. Avisaba cuando se estaban acabando los productos de aseo.\n\nEDUCACIÓN";
  assert.ok(unwrapText(es).includes("la sala de juntas. Avisaba"));
  // Cada renglón terminado es otra cosa.
  const done = "Hacía el aseo de los pisos. Servía los tintos y organizaba la sala de juntas del lugar.\nAvisaba cuando se acababan los productos.";
  assert.equal(unwrapText(done), done);
});

test("sin punto final, el cargo que sigue no se mete dentro de la tarea anterior", () => {
  const cv = [
    "EXPERIENCIA",
    "Asesora comercial",
    "Comercial Tres Esquinas | enero 2022 - actualidad",
    "Llevo 98 clientes activos en mi cartera. Respondo por teléfono y WhatsApp",
    "Auxiliar contable",
    "Central Campo Abierto | enero 2018 - enero 2020",
    "Digitaba facturas de proveedores en World Office. Reunía los papeles de IVA",
    "Archivaba los soportes de pago de cada mes y los entregaba a la contadora",
    "Auxiliar de archivo",
    "Industrias Valle Sereno | enero 2016 - enero 2018",
    "Organizaba las carpetas de 200 empleados. Escaneaba los contratos nuevos"
  ].join("\n");
  assert.equal(unwrapText(cv), cv);
});

test("banco 52: en un CV todo en mayúsculas, la frase que sigue en otro renglón no se parte", () => {
  const cv = "EXPERIENCIA\nANALISTA DE SELECCIÓN\nCENTRAL CAMPO ABIERTO | DICIEMBRE 2020 - ACTUALIDAD\n• LLENÉ 66 VACANTES EN 2025\n• TRABAJO CON ENTREVISTA POR COMPETENCIAS, COMPUTRABAJO, Y EXCEL INTERMEDIO, EN LA SEDE\nPRINCIPAL Y EN LAS OTRAS DOS SEDES DE LA EMPRESA CUANDO HACE FALTA\n• PUBLICO LAS VACANTES EN COMPUTRABAJO Y EN GRUPOS DE FACEBOOK\n\nEDUCACIÓN\nPSICOLOGÍA, UNIVERSIDAD COSTA SERENA, 2015";
  const out = unwrapText(cv).split("\n");
  assert.ok(out.some((l) => l.includes("EN LA SEDE PRINCIPAL Y EN LAS OTRAS DOS SEDES")), out.join("\n"));
  assert.equal(out.length, cv.split("\n").length - 1);
});

test("con un paréntesis abierto el renglón no se corta", () => {
  const cv = "EXPERIENCE\nQA Analyst\nPrepared the monthly reports for the finance team and the main office (6\n/ Month)\nChecked the invoices of all the suppliers before the payment of each week\nAnswered the questions of the clients about their orders and deliveries";
  assert.ok(unwrapText(cv).includes("(6 / Month)"));
});
