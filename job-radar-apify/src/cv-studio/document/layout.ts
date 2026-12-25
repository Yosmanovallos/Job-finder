import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import * as fontkit from "fontkit";
import { PAGE, type Block, type Family, type Node, type Run, type Sheet } from "./blocks.js";

// Pone cada texto en su lugar con las medidas reales de la letra. El PDF y la
// vista en pantalla dibujan estas mismas posiciones: lo que se ve es lo que
// se descarga.

export interface TextOp {
  page: number;
  x: number;
  /** Línea base. */
  y: number;
  w: number;
  t: string;
  font: string;
  size: number;
  color: string;
}
export type ShapeOp = { page: number; kind: "rect"; x: number; y: number; w: number; h: number; color: string } | { page: number; kind: "dot"; x: number; y: number; r: number; color: string };
/** Un bloque ya puesto: conserva su etiqueta para el PDF accesible y su pieza de origen. */
export interface Placed {
  tag: Block["tag"];
  id?: string;
  ops: TextOp[];
}
export interface Laid {
  pages: number;
  shapes: ShapeOp[];
  blocks: Placed[];
}

const FILES = new URL("../../../static/fonts/cv/", import.meta.url);
export const fontFile = (key: string) => fileURLToPath(new URL(`${key}.woff`, FILES));
const FONTS = new Map<string, any>();
export function fontOf(key: string): any {
  let font = FONTS.get(key);
  if (!font) FONTS.set(key, (font = (fontkit as any).create(readFileSync(fontFile(key)))));
  return font;
}
const key = (family: Family, bold?: boolean) => `${family}-${bold ? 700 : 400}`;
/** Sin ligaduras: «fi» unida se lee mal en algunos lectores. */
export const FEATURES = { liga: false, clig: false, dlig: false, calt: false };

/** Un signo que la letra no tiene sale como su letra base, nunca como un cuadro. */
export function drawable(text: string, font: any): string {
  return [...text.replace(/[\u00a0\u2007\u202f\t]/g, " ").replace(/\u2011/g, "-")]
    .map((c) => {
      if (font.hasGlyphForCodePoint(c.codePointAt(0)!)) return c;
      const base = c.normalize("NFD")[0];
      return font.hasGlyphForCodePoint(base.codePointAt(0)!) ? base : "";
    })
    .join("");
}

const widths = new Map<string, number>();
export function measure(text: string, fontKey: string, size: number): number {
  const id = `${fontKey}|${text}`;
  let units = widths.get(id);
  if (units === undefined) {
    const font = fontOf(fontKey);
    units = (font.layout(text, FEATURES).advanceWidth as number) / font.unitsPerEm;
    if (widths.size > 20_000) widths.clear();
    widths.set(id, units);
  }
  return units * size;
}

interface Piece {
  t: string;
  font: string;
  size: number;
  color: string;
}

export function layout(sheet: Sheet, scale = 1): Laid {
  const { margin } = sheet;
  const inner = PAGE.width - margin.x * 2;
  const bottom = PAGE.height - margin.bottom;
  const shapes: ShapeOp[] = [];
  const blocks: Placed[] = [];
  let page = 0;
  let y = margin.top;

  const piece = (r: Run, b: Block): Piece => {
    const font = key(r.head ? sheet.head : sheet.body, r.bold);
    return { t: drawable(r.t, fontOf(font)), font, size: (r.size ?? b.size) * scale, color: r.color ?? b.color ?? sheet.ink };
  };
  /** Parte en renglones por espacios; nunca parte una palabra con guion («S7-1200»). */
  const wrap = (runs: Piece[], width: number, first = width): Piece[][] => {
    const lines: Piece[][] = [[]];
    let used = 0;
    for (const run of runs)
      for (const word of run.t.split(/(?<=\s)/)) {
        const w = measure(word.trimEnd(), run.font, run.size);
        const room = lines.length === 1 ? first : width;
        if (used + w > room && lines[lines.length - 1].length) {
          lines.push([]);
          used = 0;
        }
        const row = lines[lines.length - 1];
        const last = row[row.length - 1];
        if (last && last.font === run.font && last.size === run.size && last.color === run.color) last.t += word;
        else row.push({ ...run, t: word });
        used += measure(word, run.font, run.size);
      }
    return lines;
  };
  const rowWidth = (row: Piece[]) => row.reduce((n, r, i) => n + measure(i === row.length - 1 ? r.t.trimEnd() : r.t, r.font, r.size), 0);
  const GUTTER = 118;

  interface Shape {
    lines: Piece[][];
    step: number;
    before: number;
    after: number;
    height: number;
    right: Piece[];
    gutter: Piece[][];
    x: number;
    width: number;
  }
  const shape = (b: Block, x0: number, width0: number): Shape => {
    const side = b.gutter ? GUTTER : 0;
    const x = x0 + side + (b.indent ?? 0);
    const width = width0 - side - (b.indent ?? 0);
    const right = (b.right ?? []).map((r) => piece(r, { ...b, size: b.size * 0.93 }));
    const lines = wrap(b.runs.map((r) => piece(r, b)), width, right.length ? width - rowWidth(right) - 14 : width);
    const step = b.size * scale * (b.lead ?? (b.tag === "H1" ? 1.16 : 1.34));
    const rule = b.rule ? 5 * scale : 0;
    const gutter = b.gutter?.length ? wrap(b.gutter.map((r) => piece(r, b)), GUTTER - 14) : [];
    return { lines, step, right, gutter, x, width, before: (b.before ?? 0) * scale, after: (b.after ?? 0) * scale + (b.rule?.side === "below" ? rule : 0), height: Math.max(lines.length, gutter.length) * step + (b.rule?.side === "above" ? rule * 1.6 : 0) };
  };
  const turn = () => {
    page++;
    y = margin.top;
  };

  const put = (b: Block, s: Shape, x0: number, width0: number) => {
    const atTop = y <= margin.top + 0.01;
    y += atTop ? 0 : s.before;
    const ops: TextOp[] = [];
    if (b.rule?.side === "above") {
      shapes.push({ page, kind: "rect", x: x0, y, w: width0, h: b.rule.width, color: b.rule.color });
      y += 8 * scale;
    }
    const row = (pieces: Piece[], x: number, base: number) => {
      let at = x;
      pieces.forEach((r, i) => {
        const t = i === pieces.length - 1 ? r.t.trimEnd() : r.t;
        const w = measure(t, r.font, r.size);
        if (t.trim()) ops.push({ page, x: at, y: base, w, t, font: r.font, size: r.size, color: r.color });
        at += w;
      });
    };
    const start = { page, y };
    const base = (i: number) => start.y + s.step * i + s.step * 0.5 + b.size * scale * 0.35;
    s.gutter.forEach((g, i) => row(g, x0, base(i)));
    if (b.bullet) row([piece({ t: b.bullet }, b)], s.x - (b.indent ?? 0) + 1, base(0));
    s.lines.forEach((l, i) => {
      // Un bloque muy largo puede seguir en la otra hoja.
      if (start.y + s.step * (i + 1) > bottom + 0.5) {
        start.y = margin.top - s.step * i;
        page++;
      }
      const w = rowWidth(l);
      row(l, b.align === "center" ? s.x + (s.width - w) / 2 : s.x, base(i));
      if (i === 0 && s.right.length) row(s.right, x0 + width0 - rowWidth(s.right), base(0));
    });
    y = Math.max(start.y + s.lines.length * s.step, start.y + s.gutter.length * s.step);
    if (b.rule?.side === "below") shapes.push({ page, kind: "rect", x: x0, y: y + 1.6 * scale, w: width0, h: b.rule.width, color: b.rule.color });
    y += s.after;
    blocks.push({ tag: b.tag, id: b.id, ops });
    return ops;
  };

  /** Bloques seguidos, cuidando que un título no quede solo al final de la hoja. */
  const flow = (list: Block[], x0: number, width0: number, each?: (b: Block, ops: TextOp[]) => void) => {
    list.forEach((b, i) => {
      let need = 0;
      for (let k = i; k < list.length; k++) {
        const s = shape(list[k], x0, width0);
        const some = Math.min(s.lines.length, list[k].keep ? 99 : 3);
        need += s.before + s.step * some + (s.height - s.step * Math.max(s.lines.length, s.gutter.length));
        if (!list[k].keep) break;
        need += s.after;
      }
      if (y + need > bottom && y > margin.top) turn();
      const ops = put(b, shape(b, x0, width0), x0, width0);
      each?.(b, ops);
    });
  };

  const run: Block[] = [];
  const flush = () => flow(run.splice(0), margin.x, inner);
  for (const node of sheet.nodes as Node[]) {
    if ("tag" in node) {
      run.push(node);
      continue;
    }
    // El título anterior viaja con lo que sigue.
    const lead = run.length && run[run.length - 1].keep ? run.pop()! : null;
    flush();
    if ("band" in node) {
      const top = y;
      y = node.pad * scale;
      const at = shapes.length;
      const height = node.band.reduce((n, b, i) => {
        const s = shape(b, margin.x, inner);
        return n + (i ? s.before : 0) + s.height + s.after;
      }, 0);
      shapes.splice(at, 0, { page, kind: "rect", x: 0, y: 0, w: PAGE.width, h: height + node.pad * 2 * scale, color: node.fill });
      node.band.forEach((b, i) => put(i ? b : { ...b, before: 0 }, shape(i ? b : { ...b, before: 0 }, margin.x, inner), margin.x, inner));
      y = Math.max(top, height + node.pad * 2 * scale);
    } else if ("cols" in node) {
      y += node.before * scale;
      const wide = inner - node.gap;
      const w = node.widths.map((f) => f * wide);
      const high = node.cols.map((c, i) => c.reduce((n, b) => {
        const s = shape(b, 0, w[i]);
        return n + s.before + s.height + s.after;
      }, 0));
      if (y + Math.max(...high) > bottom && Math.max(...high) < bottom - margin.top) turn();
      const from = { page, y };
      flow(node.cols[0], margin.x, w[0]);
      const end = { page, y };
      page = from.page;
      y = from.y;
      flow(node.cols[1], margin.x + w[0] + node.gap, w[1]);
      if (end.page > page || (end.page === page && end.y > y)) [page, y] = [end.page, end.y];
    } else {
      const x = margin.x + 16;
      const spans = new Map<number, [number, number]>();
      const list = lead ? [lead, ...node.rail] : node.rail;
      const track = (b: Block, ops: TextOp[]) => {
        if (b === lead) return;
        for (const o of ops) {
          const s = spans.get(o.page) ?? [o.y - o.size * 0.8, o.y];
          spans.set(o.page, [Math.min(s[0], o.y - o.size * 0.8), Math.max(s[1], o.y + o.size * 0.2)]);
        }
        if (b.dot && ops[0]) shapes.push({ page: ops[0].page, kind: "dot", x: margin.x + 4, y: ops[0].y - ops[0].size * 0.34, r: 3.4, color: node.color });
      };
      const shifted = list.map((b) => (b === lead ? { ...b } : b));
      const first = lead ? shifted.shift()! : null;
      if (first) {
        // Se mide con el primer bloque para no dejar el título solo.
        const s = shape(first, margin.x, inner);
        const next = shifted.slice(0, 3).reduce((n, b) => n + shape(b, x, inner - 16).height + shape(b, x, inner - 16).before, 0);
        if (y + s.before + s.height + s.after + next > bottom && y > margin.top) turn();
        put(first, s, margin.x, inner);
      }
      flow(shifted, x, inner - 16, track);
      for (const [pg, [a, b]] of spans) shapes.push({ page: pg, kind: "rect", x: margin.x + 3.4, y: a, w: 1.2, h: b - a, color: node.color });
      continue;
    }
    if (lead) run.push(lead);
  }
  flush();
  return { pages: page + 1, shapes, blocks };
}

/** Evita una última hoja con dos renglones: aprieta un poco la letra si con eso cabe. */
export function fitted(sheet: Sheet): Laid {
  const normal = layout(sheet);
  if (normal.pages === 1) return normal;
  const last = Math.max(...normal.blocks.flatMap((b) => b.ops.filter((o) => o.page === normal.pages - 1).map((o) => o.y)));
  if (last > PAGE.height * 0.36) return normal;
  for (const scale of [0.97, 0.94, 0.91]) {
    const tight = layout(sheet, scale);
    if (tight.pages < normal.pages) return tight;
  }
  return normal;
}
