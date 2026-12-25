import { storedZip } from "../../cv-tailor/export.js";
import { PAGE, type Block, type Run, type Sheet } from "./blocks.js";

// El mismo CV como Word: párrafos y estilos de verdad (Título, Título 1,
// Título 2, viñetas), sin tablas ni cuadros de texto. Se puede editar y
// cualquier lector lo recorre en orden.

// eslint-disable-next-line no-control-regex
const FORBIDDEN = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g;
const xml = (v: string) => v.replace(FORBIDDEN, "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const tw = (points: number) => Math.round(points * 20);
const hex = (c: string) => c.replace("#", "").toUpperCase();
const GUTTER = 118;

interface Place {
  width: number;
  rail?: string;
  band?: string;
}

function paragraph(b: Block, sheet: Sheet, at: Place): string {
  const run = (r: Run, size = b.size) => {
    const font = r.head ? sheet.word.head : sheet.word.body;
    return `<w:r><w:rPr><w:rFonts w:ascii="${font}" w:hAnsi="${font}" w:cs="${font}"/>${r.bold ? "<w:b/>" : ""}<w:color w:val="${hex(r.color ?? b.color ?? sheet.ink)}"/><w:sz w:val="${Math.round((r.size ?? size) * 2)}"/></w:rPr><w:t xml:space="preserve">${xml(r.t)}</w:t></w:r>`;
  };
  const tab = `<w:r><w:tab/></w:r>`;
  const style = { H1: "Title", H2: "Heading1", H3: "Heading2", P: "", LI: "" }[b.tag];
  const side = b.gutter ? GUTTER : 0;
  const rail = at.rail ? 16 : 0;
  const real = b.bullet && !b.gutter;
  const borders = [
    b.rule ? `<w:${b.rule.side === "below" ? "bottom" : "top"} w:val="single" w:sz="${Math.max(4, Math.round(b.rule.width * 8))}" w:space="${b.rule.side === "below" ? 2 : 5}" w:color="${hex(b.rule.color)}"/>` : "",
    at.rail ? `<w:left w:val="single" w:sz="12" w:space="10" w:color="${hex(at.rail)}"/>` : ""
  ];
  // El orden de los elementos dentro de pPr lo fija el formato.
  const props = [
    style ? `<w:pStyle w:val="${style}"/>` : "",
    b.keep ? "<w:keepNext/>" : "",
    real ? `<w:numPr><w:ilvl w:val="0"/><w:numId w:val="1"/></w:numPr>` : "",
    borders.some(Boolean) ? `<w:pBdr>${borders[0].startsWith("<w:top") ? borders[0] : ""}${borders[1]}${borders[0].startsWith("<w:bottom") ? borders[0] : ""}</w:pBdr>` : "",
    at.band ? `<w:shd w:val="clear" w:color="auto" w:fill="${hex(at.band)}"/>` : "",
    b.right || b.gutter?.length ? `<w:tabs>${b.gutter?.length ? `<w:tab w:val="left" w:pos="${tw(GUTTER)}"/>` : ""}${b.right ? `<w:tab w:val="right" w:pos="${tw(at.width)}"/>` : ""}</w:tabs>` : "",
    `<w:spacing w:before="${tw(b.before ?? 0)}" w:after="${tw(b.after ?? 0)}" w:line="${Math.round(240 * Math.min(1.2, (b.lead ?? 1.34) / 1.2))}" w:lineRule="auto"/>`,
    b.gutter?.length ? `<w:ind w:left="${tw(side)}" w:hanging="${tw(side)}"/>` : `<w:ind w:left="${tw(side + rail + (b.indent ?? 0))}"${real ? ` w:hanging="${tw(b.indent ?? 0)}"` : ""}/>`,
    b.align ? `<w:jc w:val="center"/>` : ""
  ].join("");
  const lead = b.gutter?.length ? b.gutter.map((r) => run(r)).join("") + tab : "";
  return `<w:p><w:pPr>${props}</w:pPr>${lead}${b.runs.map((r) => run(r)).join("")}${b.right ? tab + b.right.map((r) => run(r, b.size * 0.93)).join("") : ""}</w:p>`;
}

const XML = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>`;
const W = `xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"`;
const TYPE = "application/vnd.openxmlformats-officedocument.wordprocessingml";
const REL = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";

export function docxOf(sheet: Sheet, info: { title: string; lang: "es" | "en" }): Buffer {
  const inner = PAGE.width - sheet.margin.x * 2;
  const page = `<w:pgSz w:w="${tw(PAGE.width)}" w:h="${tw(PAGE.height)}"/><w:pgMar w:top="${tw(sheet.margin.top)}" w:right="${tw(sheet.margin.x)}" w:bottom="${tw(sheet.margin.bottom)}" w:left="${tw(sheet.margin.x)}" w:header="0" w:footer="0" w:gutter="0"/>`;
  const end = (cols = "", kind = "") => `<w:sectPr>${kind ? `<w:type w:val="${kind}"/>` : ""}${page}${cols}</w:sectPr>`;
  const close = (sect: string) => `<w:p><w:pPr><w:spacing w:before="0" w:after="0" w:line="20" w:lineRule="exact"/>${sect}</w:pPr></w:p>`;
  let body = "";
  let split = false;
  for (const node of sheet.nodes) {
    if ("tag" in node) body += paragraph(node, sheet, { width: inner });
    else if ("band" in node) body += node.band.map((b) => paragraph(b, sheet, { width: inner, band: node.fill })).join("");
    else if ("rail" in node) body += node.rail.map((b) => paragraph(b, sheet, { width: inner, rail: node.color })).join("");
    else {
      const wide = node.widths.map((f) => f * (inner - node.gap));
      body += close(end("", split ? "continuous" : ""));
      body += node.cols[0].map((b) => paragraph(b, sheet, { width: wide[0] })).join("");
      body += `<w:p><w:pPr><w:spacing w:before="0" w:after="0" w:line="20" w:lineRule="exact"/></w:pPr><w:r><w:br w:type="column"/></w:r></w:p>`;
      body += node.cols[1].map((b) => paragraph(b, sheet, { width: wide[1] })).join("");
      body += close(end(`<w:cols w:num="2" w:equalWidth="0"><w:col w:w="${tw(wide[0])}" w:space="${tw(node.gap)}"/><w:col w:w="${tw(wide[1])}"/></w:cols>`, "continuous"));
      split = true;
    }
  }
  const outline = (id: string, name: string, level: number) => `<w:style w:type="paragraph" w:styleId="${id}"><w:name w:val="${name}"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:qFormat/>${level >= 0 ? `<w:pPr><w:outlineLvl w:val="${level}"/></w:pPr>` : ""}</w:style>`;
  const files: [string, string][] = [
    ["[Content_Types].xml", `${XML}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="${TYPE}.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="${TYPE}.styles+xml"/><Override PartName="/word/numbering.xml" ContentType="${TYPE}.numbering+xml"/><Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/></Types>`],
    ["_rels/.rels", `${XML}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${REL}/officeDocument" Target="word/document.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/></Relationships>`],
    ["docProps/core.xml", `${XML}<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:title>${xml(info.title)}</dc:title><dc:language>${info.lang === "es" ? "es-CO" : "en-US"}</dc:language></cp:coreProperties>`],
    ["word/document.xml", `${XML}<w:document ${W}><w:body>${body}${end("", split ? "continuous" : "")}</w:body></w:document>`],
    ["word/_rels/document.xml.rels", `${XML}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${REL}/styles" Target="styles.xml"/><Relationship Id="rId2" Type="${REL}/numbering" Target="numbering.xml"/></Relationships>`],
    ["word/styles.xml", `${XML}<w:styles ${W}><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="${sheet.word.body}" w:hAnsi="${sheet.word.body}" w:cs="${sheet.word.body}"/><w:sz w:val="21"/><w:lang w:val="${info.lang === "es" ? "es-CO" : "en-US"}"/></w:rPr></w:rPrDefault></w:docDefaults><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:qFormat/></w:style>${outline("Title", "Title", -1)}${outline("Heading1", "heading 1", 0)}${outline("Heading2", "heading 2", 1)}</w:styles>`],
    ["word/numbering.xml", `${XML}<w:numbering ${W}><w:abstractNum w:abstractNumId="0"><w:lvl w:ilvl="0"><w:start w:val="1"/><w:numFmt w:val="bullet"/><w:lvlText w:val="•"/><w:lvlJc w:val="left"/><w:pPr><w:ind w:left="220" w:hanging="220"/></w:pPr></w:lvl></w:abstractNum><w:num w:numId="1"><w:abstractNumId w:val="0"/></w:num></w:numbering>`]
  ];
  return storedZip(files.map(([name, data]) => ({ name, data: Buffer.from(data, "utf8") })));
}
