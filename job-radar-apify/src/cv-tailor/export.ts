import type { TailoredCv } from "./schema.js";

// Una sola hoja neutra de una columna, sin tablas, cuadros ni encabezados de
// página: es la prueba de lectura de la Fase 1, no un diseño (eso es Fase 3).
// PDF y DOCX salen de los mismos bloques, así dicen siempre lo mismo.
// El ZIP sin compresión y el escape XML vienen del exportador de r4f.

export type Block =
  | { kind: "name" | "headline" | "contact" | "section" | "text" | "meta" | "bullet"; text: string }
  | { kind: "entry"; text: string; rest: string };

const TITLES = {
  es: { summary: "Perfil", strengths: "Experiencia clave para el cargo", experience: "Experiencia", projects: "Proyectos", education: "Educación", credentials: "Cursos y certificaciones", skills: "Habilidades", languages: "Idiomas", extra: "Información adicional" },
  en: { summary: "Summary", strengths: "Relevant experience for this role", experience: "Experience", projects: "Projects", education: "Education", credentials: "Courses and certifications", skills: "Skills", languages: "Languages", extra: "Additional information" }
};

const join = (parts: string[], by: string) => parts.map((p) => p.trim()).filter(Boolean).join(by);

export function cvBlocks(cv: TailoredCv): Block[] {
  const t = TITLES[cv.lang];
  const out: Block[] = [{ kind: "name", text: cv.name }];
  if (cv.headline) out.push({ kind: "headline", text: cv.headline });
  if (cv.contact.length) out.push({ kind: "contact", text: join(cv.contact, " | ") });
  if (cv.summary) out.push({ kind: "section", text: t.summary }, { kind: "text", text: cv.summary });
  if (cv.strengths?.length) out.push({ kind: "section", text: t.strengths }, ...cv.strengths.filter((x) => x.text).map((x) => ({ kind: "bullet" as const, text: x.where ? `${x.text}: ${x.where}` : x.text })));
  const projects = cv.experience.filter((e) => e.kind === "project");
  for (const e of [...cv.experience.filter((x) => x.kind !== "project"), ...projects]) {
    if (e === projects[0]) out.push({ kind: "section", text: t.projects });
    else if (!out.some((b) => b.text === t.experience)) out.push({ kind: "section", text: t.experience });
    out.push({ kind: "entry", text: e.role || e.company, rest: e.role ? e.company : "" });
    const meta = join([e.dates, e.city], " | ");
    if (meta) out.push({ kind: "meta", text: meta });
    for (const b of e.bullets) out.push({ kind: "bullet", text: b });
  }
  for (const key of ["education", "credentials"] as const) {
    if (!cv[key].length) continue;
    out.push({ kind: "section", text: t[key] });
    for (const e of cv[key]) {
      out.push({ kind: "entry", text: e.name, rest: join([e.place, e.date], ", ") });
      if ("detail" in e && e.detail) out.push({ kind: "text", text: e.detail });
    }
  }
  if (cv.skills.length) out.push({ kind: "section", text: t.skills }, { kind: "text", text: cv.skills.join(", ") });
  if (cv.languages.length) out.push({ kind: "section", text: t.languages }, { kind: "text", text: cv.languages.join(", ") });
  if (cv.extra?.length) out.push({ kind: "section", text: t.extra }, ...cv.extra.map((text) => ({ kind: "bullet" as const, text })));
  return out.filter((b) => b.text);
}

export const blockText = (b: Block) => (b.kind === "entry" && b.rest ? `${b.text}, ${b.rest}` : b.text);

export function plainText(cv: TailoredCv): string {
  return cvBlocks(cv).map((b) => (b.kind === "bullet" ? `• ${b.text}` : blockText(b))).join("\n");
}

// eslint-disable-next-line no-control-regex
const FORBIDDEN = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g;
const escape = (v: string) => v.replace(FORBIDDEN, "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

// «S7-1200» partido en el guion se lee «S71200» en algunos lectores de PDF.
const unbroken = (html: string) => html.replace(/(?<![\w-])[\w.]{1,12}-\d[\w.-]{0,12}/g, '<span class="k">$&</span>');

export function cvHtml(cv: TailoredCv): string {
  const body: string[] = [];
  let open = false;
  for (const b of cvBlocks(cv)) {
    if (open && b.kind !== "bullet") {
      body.push("</ul>");
      open = false;
    }
    if (b.kind === "bullet") {
      if (!open) body.push("<ul>");
      open = true;
      body.push(`<li>${unbroken(escape(b.text))}</li>`);
    } else if (b.kind === "entry") body.push(`<p class="entry"><strong>${escape(b.text)}</strong>${b.rest ? `, ${escape(b.rest)}` : ""}</p>`);
    else body.push(`<${{ name: "h1", section: "h2" }[b.kind as string] ?? "p"} class="${b.kind}">${unbroken(escape(b.text))}</${{ name: "h1", section: "h2" }[b.kind as string] ?? "p"}>`);
  }
  if (open) body.push("</ul>");
  return `<!doctype html><html lang="${cv.lang}"><head><meta charset="utf-8"><title>${escape(cv.name)}</title><style>
@page{size:A4;margin:16mm 17mm}body{font:10.5pt/1.42 Arial,Helvetica,sans-serif;color:#111;margin:0}h1{font-size:19pt;margin:0 0 2pt}p{margin:0 0 3pt}
.headline{font-size:11.5pt}.contact,.meta{color:#444;font-size:9.5pt}h2{font-size:11pt;margin:12pt 0 5pt;border-bottom:1px solid #888;padding-bottom:2pt;break-after:avoid}
.entry{margin-top:7pt;break-after:avoid}ul{margin:2pt 0 4pt;padding-left:14pt}.k{white-space:nowrap}li{margin:0 0 2.5pt;break-inside:avoid}</style></head><body>${body.join("\n")}</body></html>`;
}

function docParagraph(b: Block): string {
  const size: Record<Block["kind"], number> = { name: 38, headline: 23, contact: 19, section: 22, text: 21, meta: 19, bullet: 21, entry: 21 };
  const run = (text: string, bold = false) => `<w:r><w:rPr>${bold ? "<w:b/>" : ""}<w:sz w:val="${size[b.kind]}"/></w:rPr><w:t xml:space="preserve">${escape(text)}</w:t></w:r>`;
  const style = b.kind === "section" ? `<w:pStyle w:val="Heading1"/><w:keepNext/>` : b.kind === "name" ? `<w:pStyle w:val="Title"/>` : b.kind === "entry" ? "<w:keepNext/>" : "";
  const list = b.kind === "bullet" ? `<w:numPr><w:ilvl w:val="0"/><w:numId w:val="1"/></w:numPr>` : "";
  const before = b.kind === "section" ? 220 : b.kind === "entry" ? 110 : 0;
  const runs = b.kind === "entry" ? run(b.text, true) + (b.rest ? run(`, ${b.rest}`) : "") : run(b.text, b.kind === "name" || b.kind === "section");
  return `<w:p><w:pPr>${style}${list}<w:spacing w:before="${before}" w:after="50"/></w:pPr>${runs}</w:p>`;
}

const XML = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>`;
const W = `xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"`;
const TYPE = "application/vnd.openxmlformats-officedocument.wordprocessingml";
const REL = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";

export function cvDocx(cv: TailoredCv): Buffer {
  const files: [string, string][] = [
    ["[Content_Types].xml", `${XML}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="${TYPE}.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="${TYPE}.styles+xml"/><Override PartName="/word/numbering.xml" ContentType="${TYPE}.numbering+xml"/></Types>`],
    ["_rels/.rels", `${XML}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${REL}/officeDocument" Target="word/document.xml"/></Relationships>`],
    ["word/document.xml", `${XML}<w:document ${W}><w:body>${cvBlocks(cv).map(docParagraph).join("")}<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="900" w:right="960" w:bottom="900" w:left="960" w:header="0" w:footer="0" w:gutter="0"/></w:sectPr></w:body></w:document>`],
    ["word/_rels/document.xml.rels", `${XML}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${REL}/styles" Target="styles.xml"/><Relationship Id="rId2" Type="${REL}/numbering" Target="numbering.xml"/></Relationships>`],
    ["word/styles.xml", `${XML}<w:styles ${W}><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Arial" w:hAnsi="Arial" w:cs="Arial"/><w:sz w:val="21"/><w:lang w:val="${cv.lang === "es" ? "es-CO" : "en-US"}"/></w:rPr></w:rPrDefault></w:docDefaults><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/></w:style><w:style w:type="paragraph" w:styleId="Title"><w:name w:val="Title"/><w:basedOn w:val="Normal"/></w:style><w:style w:type="paragraph" w:styleId="Heading1"><w:name w:val="heading 1"/><w:basedOn w:val="Normal"/><w:pPr><w:outlineLvl w:val="0"/></w:pPr></w:style></w:styles>`],
    ["word/numbering.xml", `${XML}<w:numbering ${W}><w:abstractNum w:abstractNumId="0"><w:lvl w:ilvl="0"><w:start w:val="1"/><w:numFmt w:val="bullet"/><w:lvlText w:val="•"/><w:lvlJc w:val="left"/><w:pPr><w:ind w:left="340" w:hanging="220"/></w:pPr></w:lvl></w:abstractNum><w:num w:numId="1"><w:abstractNumId w:val="0"/></w:num></w:numbering>`]
  ];
  return storedZip(files.map(([name, data]) => ({ name, data: Buffer.from(data, "utf8") })));
}

const CRC = Uint32Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});

function crc32(data: Uint8Array): number {
  let crc = 0xffffffff;
  for (const byte of data) crc = CRC[(crc ^ byte) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

export function storedZip(files: { name: string; data: Buffer }[]): Buffer {
  const locals: Buffer[] = [];
  const centrals: Buffer[] = [];
  let offset = 0;
  for (const { name: fileName, data } of files) {
    const name = Buffer.from(fileName, "utf8");
    // Campos comunes al encabezado local y al central.
    const common = Buffer.alloc(26);
    common.writeUInt16LE(20, 0);
    common.writeUInt16LE(0x0800, 2);
    common.writeUInt16LE(0x21, 8);
    common.writeUInt32LE(crc32(data), 10);
    common.writeUInt32LE(data.length, 14);
    common.writeUInt32LE(data.length, 18);
    common.writeUInt16LE(name.length, 22);
    const local = Buffer.concat([Buffer.from([0x50, 0x4b, 3, 4]), common]);
    const tail = Buffer.alloc(14);
    tail.writeUInt32LE(offset, 10);
    centrals.push(Buffer.from([0x50, 0x4b, 1, 2, 20, 0]), common, tail, name);
    locals.push(local, name, data);
    offset += local.length + name.length + data.length;
  }
  const central = Buffer.concat(centrals);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(files.length, 8);
  end.writeUInt16LE(files.length, 10);
  end.writeUInt32LE(central.length, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...locals, central, end]);
}
