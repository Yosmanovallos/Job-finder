import { tidyText } from "./tidy.ts";
import { titleFirst, unwrapPdf, type PdfPiece } from "./unwrap.ts";
import { constants as zlibConstants, inflateSync } from "node:zlib";
import {
  CV_FILE_MAX_PAGES,
  CV_MIN_TEXT_LETTERS,
  CvFileError,
  countLetters,
  normalizeExtractedText,
  type CvFileText,
  type ReadLimits
} from "./cv-file-types.ts";

// PDF text with pdf.js (pdfjs-dist, Mozilla, Apache-2.0; audit in
// openspec/changes/archive/resume-studio-r2/validation.md). Runs ONLY inside
// the parse worker (cv-parse-worker.ts), never in the server's main thread.
//
// Before pdf.js runs:
// - Decompression bomb: pdf.js inflates /FlateDecode streams into typed
//   arrays, which the worker's heap limit does NOT cap (a 400 KB PDF reached
//   +867 MB RSS before the 5 s kill). Every non-image Flate stream is inflated
//   here first against a 20 MB total budget (doc 08), and the file is
//   rejected if it goes over. Images are skipped: text extraction never
//   decodes them.
// - Active content: a byte scan (names normalized for #xx escapes) over the
//   file AND over the inflated object streams (/ObjStm), where a JavaScript
//   action can hide compressed. Then pdf.js's own catalog API checks again.

// Names that mean the document can run something or carries a file.
// /OpenAction alone is NOT here: Word and LibreOffice exports use it to set
// the initial view; an open action that is an *action* is caught below.
const ACTIVE_NAMES = /\/(JavaScript|JS|Launch|EmbeddedFiles?|RichMedia|SubmitForm|ImportData|GoToE|XFA|AA)(?![A-Za-z0-9])/;

/** Total inflated bytes allowed across a PDF's non-image Flate streams. */
export const PDF_MAX_INFLATED_BYTES = 20 * 1024 * 1024;

function unescapeNames(text: string): string {
  return text.replace(/#([0-9a-fA-F]{2})/g, (_match, hex: string) => String.fromCharCode(parseInt(hex, 16)));
}

function normalizedLatin1(bytes: Uint8Array): string {
  return unescapeNames(Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength).toString("latin1"));
}

function inspectStreams(buf: Buffer): void {
  const raw = buf.toString("latin1");
  let budget = PDF_MAX_INFLATED_BYTES;
  const marker = /stream\r?\n/g;
  for (let m = marker.exec(raw); m; m = marker.exec(raw)) {
    if (raw.slice(Math.max(0, m.index - 3), m.index) === "end") continue; // "endstream"
    const dictStart = raw.lastIndexOf("obj", m.index);
    const dict = unescapeNames(raw.slice(dictStart < 0 ? Math.max(0, m.index - 2048) : dictStart, m.index));
    const start = m.index + m[0].length;
    const end = raw.indexOf("endstream", start);
    if (end < 0) break;
    marker.lastIndex = end + "endstream".length;
    if (!/\/(FlateDecode|Fl)(?![A-Za-z])/.test(dict) || /\/Subtype\s*\/Image(?![A-Za-z])/.test(dict)) continue;
    let out: Buffer;
    try {
      out = inflateSync(buf.subarray(start, end), { maxOutputLength: Math.max(1, budget), finishFlush: zlibConstants.Z_SYNC_FLUSH });
    } catch (error) {
      const code = (error as { code?: string }).code;
      if (error instanceof RangeError || code === "ERR_BUFFER_TOO_LARGE") throw new CvFileError("zip_bomb");
      continue; // a damaged stream: pdf.js tolerates those, and so do we
    }
    budget -= out.length;
    if (budget <= 0) throw new CvFileError("zip_bomb");
    if (/\/ObjStm(?![A-Za-z])/.test(dict) && ACTIVE_NAMES.test(unescapeNames(out.toString("latin1")))) {
      throw new CvFileError("active_content");
    }
  }
}

/**
 * The PDF without its stream bodies: dictionaries (where actions live) stay.
 * R4e: scanning compressed font/content bytes for «/JS» or «/AA» matched random
 * binary data (a PDF exported by our own template was rejected). Object streams,
 * where a JavaScript action CAN hide, are inflated and scanned in inspectStreams.
 */
export function withoutStreamBodies(raw: string): string {
  // Only BINARY bodies are dropped (compressed data: ~half its bytes ≥ 0x80). A
  // «stream … endstream» faked inside a string literal is plain text and stays
  // scanned, so it can't be used to hide an action from this check.
  return raw.replace(/stream\r?\n([\s\S]*?)endstream/g, (whole, body: string) => {
    if (body.length < 16) return whole;
    let binary = 0;
    for (let i = 0; i < body.length; i++) {
      const c = body.charCodeAt(i);
      if (c >= 0x80 || (c < 0x20 && c !== 0x0a && c !== 0x0d && c !== 0x09)) binary++;
    }
    return binary / body.length >= 0.25 ? "stream endstream" : whole;
  });
}

/** Structural checks before any parsing (encryption, active content, bombs). Exported for tests. */
export function precheckPdf(bytes: Uint8Array): void {
  const raw = normalizedLatin1(bytes);
  if (/\/Encrypt(?![A-Za-z0-9])/.test(raw)) throw new CvFileError("encrypted");
  if (ACTIVE_NAMES.test(withoutStreamBodies(raw))) throw new CvFileError("active_content");
  inspectStreams(Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength));
}

/** Cuánto de la hoja ocupan sus imágenes, en puntos cuadrados. Cada imagen llena un cuadro de 1 × 1 que las transformaciones agrandan. */
export function pictured(drawn: { fnArray: number[]; argsArray: unknown[] }, ops: Record<string, number>): number {
  const images = new Set([ops.paintImageXObject, ops.paintInlineImageXObject, ops.paintImageMaskXObject]);
  const size = (m: unknown) => { const [a, b, c, d] = Array.from((m ?? [1, 0, 0, 1]) as ArrayLike<number>); return Math.abs(a * d - b * c); };
  const before: number[] = [];
  let scale = 1;
  let area = 0;
  drawn.fnArray.forEach((op, i) => {
    const args = drawn.argsArray[i] as unknown[] | null;
    if (op === ops.save) before.push(scale);
    else if (op === ops.restore || op === ops.paintFormXObjectEnd) scale = before.pop() ?? 1;
    else if (op === ops.transform) scale *= size(args);
    else if (op === ops.paintFormXObjectBegin) {
      before.push(scale);
      scale *= size(args?.[0]);
    } else if (images.has(op)) area += scale;
  });
  return area;
}

export async function extractPdfText(bytes: Uint8Array, limits: ReadLimits = {}): Promise<CvFileText> {
  precheckPdf(bytes);
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  const task = pdfjs.getDocument({
    data: bytes,
    disableFontFace: true,
    useSystemFonts: false,
    enableXfa: false,
    stopAtErrors: false,
    verbosity: 0
  });
  let doc;
  try {
    doc = await task.promise;
  } catch (error) {
    const name = (error as { name?: string })?.name;
    if (name === "PasswordException") throw new CvFileError("encrypted");
    throw new CvFileError("malformed");
  }
  try {
    const reading = Math.min(doc.numPages, CV_FILE_MAX_PAGES);
    if (doc.numPages > reading && !limits.firstPages) throw new CvFileError("too_many_pages");
    if (doc.numPages < 1) throw new CvFileError("malformed");
    const [jsActions, attachments, openAction] = await Promise.all([doc.getJSActions(), doc.getAttachments(), doc.getOpenAction()]);
    if (jsActions || attachments || (openAction && (openAction as unknown as { action?: unknown }).action)) {
      throw new CvFileError("active_content");
    }
    const pages: PdfPiece[][] = [];
    const behind: string[] = [];
    for (let n = 1; n <= reading; n++) {
      const page = await doc.getPage(n);
      if (await page.getJSActions()) throw new CvFileError("active_content");
      // Un correo detrás de un ícono no está en el texto: solo se lee la dirección, nunca se abre.
      if (n === 1) for (const a of await page.getAnnotations()) {
        const at = /^(?:mailto|tel):([^?]{5,80})/i.exec(String((a as { url?: string }).url ?? ""))?.[1];
        if (at) behind.push(at.replace(/%20/g, " "));
      }
      const content = await page.getTextContent();
      pages.push(content.items.flatMap((item) => ("str" in item ? [{ str: item.str, x: item.transform[4], y: item.transform[5], width: item.width, size: Math.hypot(item.transform[2], item.transform[3]) || item.height, font: item.fontName, eol: item.hasEOL }] : [])));
    }
    // Una hoja escaneada dentro de un PDF con texto desaparecería sin que nadie lo note.
    const photoPages: number[] = [];
    for (const [i, page] of pages.entries()) {
      if (countLetters(page.map((p) => p.str).join(" ")) >= CV_MIN_TEXT_LETTERS) continue;
      const sheet = await doc.getPage(i + 1);
      const { width, height } = sheet.getViewport({ scale: 1 });
      // Una firma, un logo o un ícono no son una hoja escaneada: solo cuenta lo que ocupa casi media hoja.
      if (pictured(await sheet.getOperatorList(), pdfjs.OPS) >= 0.45 * width * height) photoPages.push(i + 1);
    }
    const lines = unwrapPdf(titleFirst(pages));
    const bare = (t: string) => t.toLowerCase().replace(/[\s().+-]/g, "");
    const seen = bare(lines.join(""));
    lines.push(...new Set(behind.filter((x) => !seen.includes(bare(x)))));
    const { text, truncated } = normalizeExtractedText(tidyText(lines.join("\n")));
    // F8: a scanned CV has pages but no text layer. OCR is out of scope.
    if (countLetters(text) < CV_MIN_TEXT_LETTERS) throw new CvFileError("no_text");
    return { kind: "pdf", pages: doc.numPages, text, truncated, ...(doc.numPages > reading ? { pagesRead: reading } : {}), ...(photoPages.length ? { photoPages } : {}) };
  } finally {
    await task.destroy().catch(() => undefined);
  }
}
