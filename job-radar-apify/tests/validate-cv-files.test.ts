import assert from "node:assert/strict";
import { Readable } from "node:stream";
import type http from "node:http";
import test from "node:test";
import {
  CV_UPLOAD_BODY_MAX_BYTES,
  extractFilePart,
  multipartBoundary,
  parseCvFile,
  readBodyCapped
} from "../src/cv-studio/cv-file/cv-file-import.js";
import { CvFileError, CV_FILE_MAX_BYTES, sniffCvFile, type CvFileRejection } from "../src/cv-studio/cv-file/cv-file-types.js";
import { deflateSync } from "node:zlib";
import { documentXml, makeDocx, makePdf, makePdfBomb, multipartBody, SAMPLE_CV_LINES } from "./fixtures/cv-files.js";

// AI Resume Studio R2 — T-FILE-1..8 (doc 09 §2 F1–F8, §5): every hostile
// file is rejected with a clear code, the process stays alive and its memory
// stays bounded. All files are synthetic and built in memory.

async function rejection(bytes: Buffer, options?: Parameters<typeof parseCvFile>[1]): Promise<CvFileRejection> {
  try {
    await parseCvFile(bytes, options);
  } catch (error) {
    assert.ok(error instanceof CvFileError, `expected CvFileError, got ${String(error)}`);
    return error.code;
  }
  assert.fail("the file was accepted");
}

const rssBefore = process.memoryUsage().rss;

test("RS2-FILE-OK a text PDF and a DOCX give back their text, nothing else", async () => {
  const pdf = await parseCvFile(makePdf());
  assert.equal(pdf.kind, "pdf");
  assert.equal(pdf.pages, 1);
  assert.equal(pdf.text, SAMPLE_CV_LINES.join("\n"));
  const docx = await parseCvFile(makeDocx({ pages: 2 }));
  assert.equal(docx.kind, "docx");
  assert.equal(docx.pages, 2);
  assert.equal(docx.text, SAMPLE_CV_LINES.join("\n"));
  assert.deepEqual(Object.keys(docx).sort(), ["kind", "pages", "text", "truncated"]);
});

test("T-FILE-1 an .exe renamed .pdf is rejected by its bytes, not its name", async () => {
  const exe = Buffer.concat([Buffer.from("MZ\x90\x00\x03\x00\x00\x00", "latin1"), Buffer.alloc(2048, 0x41)]);
  assert.equal(sniffCvFile(exe), null);
  assert.equal(await rejection(exe), "unsupported_type");
  // A ZIP that isn't a DOCX is not accepted either.
  assert.equal(await rejection(makeDocx({ documentXml: "x" }).subarray(0, 4)), "malformed");
});

test("T-FILE-2 an encrypted PDF is rejected", async () => {
  const encrypted = makePdf({
    extraObjects: ["20 0 obj\n<< /Filter /Standard /V 1 /R 2 /O (x) /U (y) /P -4 >>\nendobj"],
    trailerExtra: "/Encrypt 20 0 R /ID [<00> <00>]"
  });
  assert.equal(await rejection(encrypted), "encrypted");
});

test("T-FILE-3 a PDF with JavaScript is rejected, also behind #xx-escaped names", async () => {
  const js = makePdf({
    catalogExtra: "/OpenAction 20 0 R",
    extraObjects: ["20 0 obj\n<< /S /JavaScript /JS (app.alert\\(1\\)) >>\nendobj"]
  });
  assert.equal(await rejection(js), "active_content");
  const escaped = makePdf({
    catalogExtra: "/OpenAction 20 0 R",
    extraObjects: ["20 0 obj\n<< /S /J#61vaScript /J#53 (app.alert\\(1\\)) >>\nendobj"]
  });
  assert.equal(await rejection(escaped), "active_content");
  const launch = makePdf({
    catalogExtra: "/OpenAction 20 0 R",
    extraObjects: ["20 0 obj\n<< /S /Launch /F (calc.exe) >>\nendobj"]
  });
  assert.equal(await rejection(launch), "active_content");
  // JavaScript hidden inside a compressed object stream (/ObjStm): invisible
  // to a byte scan of the file, found once the stream is inflated.
  const header = "20 0 ";
  const hidden = deflateSync(Buffer.from(`${header}<< /S /JavaScript /JS (app.alert\\(1\\)) >>`, "latin1"));
  const objStm = Buffer.concat([
    Buffer.from(`21 0 obj\n<< /Type /ObjStm /N 1 /First ${header.length} /Filter /FlateDecode /Length ${hidden.length} >>\nstream\n`, "latin1"),
    hidden,
    Buffer.from("\nendstream\nendobj", "latin1")
  ]).toString("latin1");
  const inObjStm = makePdf({ catalogExtra: "/OpenAction 20 0 R", extraObjects: [objStm] });
  assert.doesNotMatch(inObjStm.toString("latin1"), /JavaScript/, "the action is only inside the compressed stream");
  assert.equal(await rejection(inObjStm), "active_content");
  // A plain open *destination* (how Word sets the first view) is fine.
  const view = makePdf({ catalogExtra: "/OpenAction [4 0 R /Fit]" });
  assert.equal((await parseCvFile(view)).kind, "pdf");
});

test("T-FILE-4 a DOCX with macros, embedded objects or external relations is rejected", async () => {
  assert.equal(await rejection(makeDocx({ extra: [{ name: "word/vbaProject.bin", data: Buffer.from("macro") }] })), "macros");
  assert.equal(
    await rejection(makeDocx({ contentTypes: '<?xml version="1.0"?><Types><Default Extension="bin" ContentType="application/vnd.ms-office.vbaProject"/></Types>' })),
    "macros"
  );
  assert.equal(await rejection(makeDocx({ extra: [{ name: "word/embeddings/oleObject1.bin", data: Buffer.from("ole") }] })), "embedded_objects");
  assert.equal(
    await rejection(makeDocx({ documentXml: documentXml(["a"]).replace("</w:body>", '<w:p><w:r><w:object w:dxaOrig="1"/></w:r></w:p></w:body>') })),
    "embedded_objects"
  );
  const externalTemplate =
    '<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
    '<Relationship Id="rId9" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/attachedTemplate" Target="http://169.254.169.254/x.dotm" TargetMode="External"/>' +
    "</Relationships>";
  assert.equal(await rejection(makeDocx({ documentRels: externalTemplate })), "external_relations");
});

const relations = (...tags: string[]) => `<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${tags.join("")}</Relationships>`;
const relation = (id: string, type: string, target: string, external = true) =>
  `<Relationship Id="${id}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/${type}" Target="${target}"${external ? ' TargetMode="External"' : ""}/>`;

test("T-FILE-4b a clickable email, the source template and a linked picture are accepted, and nothing outside is ever fetched", async (t) => {
  const net = t.mock.method(globalThis, "fetch", () => assert.fail("the reader went to the network"));
  const sample = SAMPLE_CV_LINES.join("\n");
  const links = relations(relation("rId1", "hyperlink", "mailto:laura@ejemplo.test"), relation("rId2", "hyperlink", "https://www.linkedin.com/in/laura-prueba"), relation("rId3", "image", "http://169.254.169.254/x.png"));
  assert.equal((await parseCvFile(makeDocx({ documentRels: links }))).text, sample);
  const template = relations(relation("rId1", "attachedTemplate", "file:///C:/Plantillas/cv.dotx"));
  assert.equal((await parseCvFile(makeDocx({ extra: [{ name: "word/_rels/settings.xml.rels", data: template }] }))).text, sample);
  for (const type of ["oleObject", "frame", "subDocument", "aFChunk", "somethingNew"]) {
    assert.equal(await rejection(makeDocx({ documentRels: relations(relation("rId1", "hyperlink", "mailto:a@b.test"), relation("rId2", type, "http://169.254.169.254/x")) })), "external_relations", type);
  }
  assert.equal(net.mock.callCount(), 0);
});

test("T-FILE-4c the page header is read first and once; the footer and page numbers are not", async () => {
  const doc = documentXml(["PERFIL", "Analista de datos"]).replace("</w:body>", '<w:sectPr><w:headerReference w:type="default" r:id="rId1"/><w:headerReference w:type="first" r:id="rId2"/><w:footerReference w:type="default" r:id="rId3"/></w:sectPr></w:body>');
  const cv = await parseCvFile(makeDocx({
    documentXml: doc,
    documentRels: relations(relation("rId1", "header", "header1.xml", false), relation("rId2", "header", "header2.xml", false), relation("rId3", "footer", "footer1.xml", false)),
    extra: [
      { name: "word/header1.xml", data: documentXml(["Laura Prueba Sintetica", "Página 2 de 3"]) },
      { name: "word/header2.xml", data: documentXml(["Laura Prueba Sintetica", "300 000 00 00 | laura@ejemplo.test"]) },
      { name: "word/footer1.xml", data: documentXml(["Hecho con una plantilla"]) }
    ]
  }));
  assert.equal(cv.text, "Laura Prueba Sintetica\n300 000 00 00 | laura@ejemplo.test\nPERFIL\nAnalista de datos");
});

test("T-FILE-4d a text box is read once", async () => {
  const box = (inside: string) => `<w:txbxContent>${inside}</w:txbxContent>`;
  const p = (text: string) => `<w:p><w:r><w:t>${text}</w:t></w:r></w:p>`;
  const both = `<w:p><w:r><w:t>EXPERIENCIA</w:t></w:r><w:r><mc:AlternateContent><mc:Choice Requires="wps">${box(p("Bogotá") + p("Inglés B2"))}</mc:Choice><mc:Fallback>${box(p("Bogotá") + p("Inglés B2"))}</mc:Fallback></mc:AlternateContent></w:r></w:p>`;
  const cv = await parseCvFile(makeDocx({ documentXml: documentXml(["Laura"]).replace("</w:body>", `${both}${p("Analista")}</w:body>`) }));
  assert.equal(cv.text.replace(/\n+/g, "\n"), "Laura\nEXPERIENCIA\nBogotá\nInglés B2\nAnalista");
});

test("T-FILE-5 a ZIP bomb is stopped by the declared size and by the inflate ceiling", async () => {
  const zeros = Buffer.alloc(30 * 1024 * 1024); // deflates to ~30 KB
  // Honest header: the declared size alone is over the budget.
  const honest = makeDocx({ extra: [{ name: "word/media/big.xml", data: zeros }] });
  assert.ok(honest.length < CV_FILE_MAX_BYTES, "the bomb itself is small");
  assert.equal(await rejection(honest), "zip_bomb");
  // Lying header: claims 1 KB, inflates to 30 MB — the inflater's own cap stops it.
  const liar = makeDocx({ extra: [{ name: "word/media/big.xml", data: zeros, declaredSize: 1024 }] });
  assert.equal(await rejection(liar), "zip_bomb");
  // PDF bomb: a ~400 KB file whose content stream inflates to 400 MB. pdf.js
  // would allocate it outside the worker's heap limit (+867 MB RSS measured
  // before this guard); it must be refused with memory flat.
  const pdfBomb = await makePdfBomb(400 * 1024 * 1024);
  assert.ok(pdfBomb.length < CV_FILE_MAX_BYTES);
  const base = process.memoryUsage().rss;
  let peak = base;
  const sampler = setInterval(() => {
    peak = Math.max(peak, process.memoryUsage().rss);
  }, 10);
  try {
    assert.equal(await rejection(pdfBomb), "zip_bomb");
  } finally {
    clearInterval(sampler);
  }
  assert.ok((peak - base) / (1024 * 1024) < 150, `RSS peak grew ${((peak - base) / (1024 * 1024)).toFixed(0)} MB`);
  // Too many entries.
  const many = makeDocx({ extra: Array.from({ length: 250 }, (_, i) => ({ name: `word/media/x${i}.txt`, data: "x" })) });
  assert.equal(await rejection(many), "zip_bomb");
});

test("T-FILE-6 XXE in a DOCX: any DOCTYPE/ENTITY rejects the file, nothing is resolved", async () => {
  const xxe = documentXml(["&xxe;"], '<?xml version="1.0"?><!DOCTYPE d [<!ENTITY xxe SYSTEM "file:///etc/passwd">]>').replace("&amp;xxe;", "&xxe;");
  assert.equal(await rejection(makeDocx({ documentXml: xxe })), "xml_entities");
  const billionLaughs = '<?xml version="1.0"?><!DOCTYPE l [<!ENTITY a "aaaaaaaaaa"><!ENTITY b "&a;&a;&a;&a;&a;&a;&a;&a;&a;&a;">]><w:document/>';
  assert.equal(await rejection(makeDocx({ documentXml: billionLaughs })), "xml_entities");
});

test("T-FILE-7 a 10 MB file is refused before parsing and cut while streaming", async () => {
  const big = Buffer.concat([makePdf(), Buffer.alloc(10 * 1024 * 1024, 0x20)]);
  assert.equal(await rejection(big), "too_large");

  // The HTTP reader stops at the cap even when Content-Length lies.
  let delivered = 0;
  const chunk = Buffer.alloc(64 * 1024, 0x41);
  const stream = new Readable({
    read() {
      if (delivered >= 10 * 1024 * 1024) return this.push(null);
      delivered += chunk.length;
      this.push(chunk);
    }
  }) as unknown as http.IncomingMessage;
  (stream as { headers: Record<string, string> }).headers = { "content-length": "100" };
  const result = await readBodyCapped(stream, CV_UPLOAD_BODY_MAX_BYTES);
  assert.deepEqual(result, { ok: false, code: "too_large" });
  assert.ok(delivered < CV_UPLOAD_BODY_MAX_BYTES + 1024 * 1024, `read ${delivered} bytes before stopping`);

  // An honest, too-large Content-Length is refused without reading.
  const declared = Readable.from([]) as unknown as http.IncomingMessage;
  (declared as { headers: Record<string, string> }).headers = { "content-length": String(10 * 1024 * 1024) };
  assert.deepEqual(await readBodyCapped(declared, CV_UPLOAD_BODY_MAX_BYTES), { ok: false, code: "too_large" });
});

test("T-FILE-8 a scanned PDF (no text layer) asks for the text instead", async () => {
  assert.equal(await rejection(makePdf({ pages: [[], []] })), "no_text");
});

test("RS2-FILE-PAGES more than 4 pages is rejected (PDF counted, DOCX when declared)", async () => {
  assert.equal(await rejection(makePdf({ pages: Array.from({ length: 5 }, () => SAMPLE_CV_LINES) })), "too_many_pages");
  assert.equal((await parseCvFile(makePdf({ pages: Array.from({ length: 4 }, () => SAMPLE_CV_LINES) }))).pages, 4);
  assert.equal(await rejection(makeDocx({ pages: 7 })), "too_many_pages");
});

test("RS2-FILE-LIMITS the 5 s kill switch, the memory ceiling and one parse at a time", async () => {
  assert.equal(await rejection(makePdf(), { timeoutMs: 1 }), "timeout");
  // A heap too small for pdf.js: the worker dies, the server process doesn't.
  assert.equal(await rejection(makePdf(), { maxHeapMb: 4 }), "malformed");
  const first = parseCvFile(makePdf());
  assert.equal(await rejection(makeDocx()), "busy");
  assert.equal((await first).kind, "pdf");
  assert.equal((await parseCvFile(makeDocx())).kind, "docx", "the slot is free again");
});

test("RS2-FILE-MULTIPART one file part, boundary from the header, other parts ignored", () => {
  const boundary = "----rs-test-boundary";
  assert.equal(multipartBoundary(`multipart/form-data; boundary=${boundary}`), boundary);
  assert.equal(multipartBoundary('multipart/form-data; boundary="quoted b"'), "quoted b");
  assert.equal(multipartBoundary("application/json"), null);
  const pdf = makePdf();
  const part = extractFilePart(multipartBody(pdf, boundary), boundary);
  assert.ok(part && part.equals(pdf));
  const withField = Buffer.concat([
    Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="note"\r\n\r\nhola\r\n`),
    multipartBody(pdf, boundary)
  ]);
  assert.ok(extractFilePart(withField, boundary)?.equals(pdf));
  const filePart = (bytes: Buffer) =>
    Buffer.concat([Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="file"; filename="a.pdf"\r\n\r\n`), bytes, Buffer.from("\r\n")]);
  const twoFiles = Buffer.concat([filePart(pdf), filePart(pdf), Buffer.from(`--${boundary}--\r\n`)]);
  assert.equal(extractFilePart(twoFiles, boundary), null, "two files are refused");
  assert.equal(extractFilePart(Buffer.from("garbage"), boundary), null);
});

test("T-FILE the process is alive and its memory stayed bounded", () => {
  const grownMb = (process.memoryUsage().rss - rssBefore) / (1024 * 1024);
  assert.ok(grownMb < 200, `RSS grew ${grownMb.toFixed(0)} MB`);
});

test("RS2-FILE-NATIVE pdf.js's optional native canvas is blocked by the owner's decision (2026-11-21)", async () => {
  const { readFile } = await import("node:fs/promises");
  const { createRequire } = await import("node:module");
  const pkg = JSON.parse(await readFile(new URL("../package.json", import.meta.url), "utf8")) as {
    dependencies: Record<string, string>;
    overrides?: Record<string, string>;
  };
  assert.equal(pkg.dependencies["@napi-rs/canvas"], "file:./vendor/napi-rs-canvas-stub");
  assert.equal(pkg.overrides?.["@napi-rs/canvas"], "$@napi-rs/canvas");
  const lock = await readFile(new URL("../package-lock.json", import.meta.url), "utf8");
  assert.doesNotMatch(lock, /"node_modules\/@napi-rs\/canvas-/, "no per-platform native canvas package in the lockfile");
  // Requiring it throws, exactly like a missing optional dependency (pdf.js catches and only warns).
  const require = createRequire(new URL("../node_modules/pdfjs-dist/package.json", import.meta.url));
  assert.throws(() => require("@napi-rs/canvas"), /intentionally not installed/);
});

test("R4E-PDF: random binary bytes in a compressed stream that spell «/JS» are not «active content»; a faked text stream still hides nothing", async () => {
  const { precheckPdf, withoutStreamBodies } = await import("../src/cv-studio/cv-file/cv-pdf.js");
  // A binary (font-like) stream whose bytes happen to contain «/JS ».
  const noise = Buffer.alloc(400);
  for (let i = 0; i < noise.length; i++) noise[i] = 0x80 + ((i * 37) % 120);
  noise.write("/JS ", 200, "latin1");
  const binary = Buffer.concat([
    Buffer.from(`30 0 obj\n<< /Length ${noise.length} >>\nstream\n`, "latin1"),
    noise,
    Buffer.from("\nendstream\nendobj", "latin1")
  ]).toString("latin1");
  const pdf = makePdf({ extraObjects: [binary] });
  assert.doesNotThrow(() => precheckPdf(pdf), "binary stream data is not a JavaScript action");
  // «stream … endstream» faked as TEXT around an action: still scanned, still rejected.
  const fake = "40 0 obj\n<< /Note (stream\n) /S /JavaScript /JS (app.alert(1)) /End (endstream) >>\nendobj";
  assert.match(withoutStreamBodies(fake), /\/JS/);
  assert.equal(await rejection(makePdf({ catalogExtra: "/OpenAction 40 0 R", extraObjects: [fake] })), "active_content");
});

/** Bytes → ASCII85, como lo escribe ReportLab. */
function toAscii85(bytes: Buffer): string {
  let out = "";
  for (let i = 0; i < bytes.length; i += 4) {
    const part = bytes.subarray(i, i + 4);
    let value = Buffer.concat([part, Buffer.alloc(4 - part.length)]).readUInt32BE(0);
    let group = "";
    for (let k = 0; k < 5; k++) {
      group = String.fromCharCode(33 + (value % 85)) + group;
      value = Math.floor(value / 85);
    }
    out += group.slice(0, part.length + 1);
  }
  return `${out}~>`;
}

test("ASCII85: «/JS» por azar no es contenido activo; lo que de verdad se esconde ahí se sigue rechazando", async () => {
  const { precheckPdf } = await import("../src/cv-studio/cv-file/cv-pdf.js");
  const { deflateSync } = await import("node:zlib");
  const block = (dict: string, body: string) => makePdf({ extraObjects: [`30 0 obj\n<< ${dict} /Length ${body.length} >>\nstream\n${body}\nendstream\nendobj`] });
  assert.doesNotThrow(() => precheckPdf(block("/Filter [ /ASCII85Decode ]", `${"9jqo^BlbD-".repeat(4)}/JS(${"9jqo^".repeat(4)}~>`)));
  const action = Buffer.from("20 0 << /S /JavaScript /JS (app.alert(1)) >>");
  assert.throws(() => precheckPdf(block("/Type /ObjStm /Filter [ /ASCII85Decode /FlateDecode ]", toAscii85(deflateSync(action)))), { code: "active_content" });
  assert.throws(() => precheckPdf(block("/Filter /ASCII85Decode", toAscii85(action))), { code: "active_content" });
  // Un bloque que dice ser ASCII85 y no lo es se revisa tal cual.
  assert.throws(() => precheckPdf(block("/Filter /ASCII85Decode", "9 0 obj << /S /Launch /JS (x) >> endobj ~>")), { code: "active_content" });
  // «#41» dentro de ASCII85 son tres letras más, no una «A».
  assert.doesNotThrow(() => precheckPdf(block("/Filter [ /ASCII85Decode ]", `${"9jqo^BlbD-".repeat(4)}#41#5a/JS(${"9jqo^".repeat(4)}~>`)));
  // El filtro escrito con «#» sigue siendo ese filtro, para lo bueno y para lo malo.
  assert.doesNotThrow(() => precheckPdf(block("/Filter /ASCII85#44ecode", `${"9jqo^BlbD-".repeat(4)}/JS(${"9jqo^".repeat(4)}~>`)));
  assert.throws(() => precheckPdf(block("/Type /Obj#53tm /Filt#65r [ /ASCII85#44ecode /Fl#61teDecode ]", toAscii85(deflateSync(action)))), { code: "active_content" });
  // Una acción escrita sin espacios para que parezca ASCII85, dentro de un bloque fingido en un texto, y con el nombre disfrazado.
  for (const name of ["Ja#76aScript", "Launch", "L#61unch", "GoToE"]) {
    const fake = `40 0 obj\n<</Filter/ASCII85Decode/N(>>stream\n)/S/${name}/J#53(app.alert#281#29)/E(~>\nendstream)>>\nendobj`;
    assert.throws(() => precheckPdf(makePdf({ catalogExtra: "/OpenAction 40 0 R", extraObjects: [fake] })), { code: "active_content" }, name);
  }
  // «str#65am» no es una palabra clave: no abre ningún bloque, y lo de adentro se revisa.
  assert.throws(() => precheckPdf(makePdf({ extraObjects: ["41 0 obj\n<</Filter/ASCII85Decode>>str#65am\n/S/JavaScript/JS(x)~>\nendstream\nendobj"] })), { code: "active_content" });
  // Y una bomba escrita en letras también se para.
  assert.throws(() => precheckPdf(block("/Filter [ /ASCII85Decode /FlateDecode ]", toAscii85(deflateSync(Buffer.alloc(30 * 1024 * 1024))))), { code: "zip_bomb" });
});
