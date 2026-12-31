import PDFDocument from "pdfkit";
import { PAGE, type Sheet } from "./blocks.js";
import { FEATURES, fitted, fontFile, type Laid } from "./layout.js";

/** Las funciones de etiquetado de pdfkit, que faltan en sus tipos. */
interface Tagged {
  struct(type: string, content?: () => void): { add(child: unknown): void; end(): void };
  addStructure(root: unknown): void;
  markContent(tag: string, options: { type: string }): void;
  endMarkedContent(): void;
}

/** PDF con texto real y etiquetado: títulos, párrafos y listas en orden de lectura. */
export function pdfOf(sheet: Sheet, info: { title: string; lang: "es" | "en" }, laid: Laid = fitted(sheet)): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: [PAGE.width, PAGE.height], margin: 0, autoFirstPage: false, tagged: true, pdfVersion: "1.7", lang: info.lang === "es" ? "es-CO" : "en-US", displayTitle: true, info: { Title: info.title, Creator: "BuscoTrabajo" } } as PDFKit.PDFDocumentOptions);
    const chunks: Buffer[] = [];
    doc.on("data", (c: Buffer) => chunks.push(c));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);
    for (const font of new Set(laid.blocks.flatMap((b) => b.ops.map((o) => o.font)))) doc.registerFont(font, fontFile(font));
    const tagged = doc as unknown as Tagged;
    const root = tagged.struct("Document");
    tagged.addStructure(root);
    for (let page = 0; page < laid.pages; page++) {
      doc.addPage();
      tagged.markContent("Artifact", { type: "Layout" });
      for (const s of laid.shapes) {
        if (s.page !== page) continue;
        if (s.kind === "rect") doc.rect(s.x, s.y, s.w, s.h).fill(s.color);
        else doc.circle(s.x, s.y, s.r).fill(s.color);
      }
      tagged.endMarkedContent();
      for (const block of laid.blocks) {
        const ops = block.ops.filter((o) => o.page === page);
        if (!ops.length) continue;
        root.add(tagged.struct(block.tag === "LI" ? "P" : block.tag, () => {
          for (const o of ops) doc.font(o.font).fontSize(o.size).fillColor(o.color).text(o.t, o.x, o.y, { lineBreak: false, baseline: "alphabetic", features: FEATURES as never });
        }));
      }
    }
    root.end();
    doc.end();
  });
}
