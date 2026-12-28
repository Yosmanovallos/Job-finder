// Un renglón que no cupo no es otro dato. En un PDF, «…con UiPath y Power» y
// «Automate para…» son la misma tarea en dos renglones. La hoja lo dice: el
// primero llega hasta el margen y la primera palabra del otro ya no cabía.

export interface PdfPiece {
  str: string;
  /** Dónde empieza, y qué tan alto va en la hoja (crece hacia arriba). */
  x: number;
  y: number;
  width: number;
  size: number;
  font: string;
  eol: boolean;
}

interface Row {
  text: string;
  x: number;
  right: number;
  y: number;
  size: number;
  font: string;
  /** Trae un hueco grande en medio: «Empresa          2020 – 2024». */
  gap: boolean;
  page: number;
  /** Las letras del pedazo más largo: su tamaño es el del renglón, no el de la viñeta. */
  widest: number;
}

const MARK = /^\s*(?:[•·●▪■◦○‣►▶➢➤✓✔*\u{F000}-\u{F0FF}–—-]|o(?=\s)|\d{1,2}[.)](?=\s))\s*/u;
const MARK_ONLY = /^\s*[•·●▪■◦○‣►▶➢➤✓✔*\u{F000}-\u{F0FF}–—-]\s*$/u;
const DATE_END = /(?:(?<![\p{L}\d])(?:(?:19|20)\d\d|presente|actual(?:idad|mente)?|present|current|a la fecha|hoy))\)?\s*$/iu;
const MONTH = String.raw`(?:(?:\p{L}{3,10}\.?|\d{1,2})[\s/.-]*(?:de\s+|del\s+)?)?`;
/** «2017-01 - 2018-01», «mar. 2019 – actualidad», «2020 a 2023»: un renglón con un rango de fechas es un título. */
const HEADER = new RegExp(String.raw`(?:19|20)\d\d(?:[-/.]\d{1,2})?\s*(?:[-–—]|al?\s|to\s|hasta\s)\s*(?:${MONTH}(?:19|20)\d\d|presente|actual|present|current|hoy)`, "iu");
const CONTACT = /@|https?:|www\.|linkedin\.com|^\s*(?:tel[ée]?f?o?n?o?|cel(?:ular)?|correo(?: electr[óo]nico)?|e-?mail|phone)\s*[.:]/i;
/** La frase quedó abierta: «…y», «…de la», «…para», una coma. */
const OPEN = /(?:,|\/|-|(?<![\p{L}\d])(?:y|e|o|u|de|del|la|el|los|las|un|una|en|con|por|para|a|al|que|su|sus|como|sobre|entre|sin|and|or|of|the|an|in|on|with|for|to|by|from|at|as|that))\s*$/iu;
/** «y en las otras sedes…», «de la empresa»: nadie empieza así una tarea. */
const FOLLOWS = /^\s*(?:y|e|o|de|del|al|que|and|or|of|Y|E|O|AND|OR)\s/;
const CLOSED = /[.;:!?]\s*$/;
/** «…for 11 trips in 2024. Type receipts into a Google Sheet every»: un párrafo con varias frases y la última sin terminar. */
const PROSE = /[\p{L}\d)][.!?] +\p{Lu}/u;
/**
 * Quien cierra sus párrafos con punto deja una línea abierta solo si la frase sigue. Quien no pone punto final puede
 * empezar ahí otra tarea u otro cargo: con mayúscula, eso no se une.
 */
const endsClosed = (next: string[]): boolean => {
  const stop = next.findIndex((l, i) => !l.trim() || (i > 0 && (isHeading(l) || HEADER.test(l) || MARK.test(l) || CONTACT.test(l))));
  return /[.!?]["”)]?\s*$/.test(next[(stop < 0 ? next.length : stop) - 1] ?? "");
};
/** «Auxiliar contable» y, debajo, «Empresa | enero 2020 – enero 2022»: ahí empieza otro trabajo. «Designation:» es una etiqueta. */
const opensAnother = (next: string[]): boolean => {
  const [line = "", ...rest] = next.map((l) => l.trim());
  if (/^\p{Lu}[\p{L} /]{2,30}:/u.test(line)) return true;
  if (!/^\p{Lu}/u.test(line) || CLOSED.test(line) || line.length > 70) return false;
  const blank = rest.findIndex((l) => !l);
  return rest.slice(0, blank < 0 ? 2 : Math.min(blank, 2)).some((l) => HEADER.test(l));
};
const isHeading = (t: string) => /^[\p{Lu}\s,&/|()-]{4,}:?$/u.test(t.trim()) && t.trim().split(/\s+/).length <= 6;

/** Une «compu-» con «tador», y el resto con un espacio. */
const glue = (a: string, b: string) => {
  const [one, two] = [a.trimEnd(), b.trimStart()];
  return /\p{Ll}-$/u.test(one) && /^\p{Ll}/u.test(two) && !/\s-$/.test(one) ? `${one.slice(0, -1)}${two}` : /[/]$/.test(one) ? `${one}${two}` : `${one} ${two}`;
};

/** «…reports (6» y, abajo, «/ Month)»: el paréntesis sigue abierto. */
const inside = (a: string, b: string): boolean => /\([^()]{0,40}$/.test(a) && /^[^()]{0,40}\)/.test(b.trimStart()) && !MARK.test(b);
/** Lo que se sabe solo con las letras: si dos renglones seguidos pueden ser la misma frase. */
function reads(a: string, b: string, marked: boolean): "yes" | "maybe" | "no" {
  const next = b.trimStart();
  if (inside(a, b)) return "yes";
  if (!next || !a.trim() || MARK.test(b) || CONTACT.test(a) || CONTACT.test(b) || HEADER.test(b) || isHeading(a) || (isHeading(b) && !(OPEN.test(a) && next.split(/\s+/).length >= 4))) return "no";
  if (OPEN.test(a) && !HEADER.test(a)) return "yes";
  if (CLOSED.test(a) || HEADER.test(a) || (!marked && DATE_END.test(a))) return "no";
  return /^\p{Ll}/u.test(next) || (marked && FOLLOWS.test(next)) ? "yes" : "maybe";
}

/** Quien escribe todo en minúscula empieza así cada tarea: ahí una minúscula no dice que la frase siga. */
const loose = (lines: string[]) => {
  const own = lines.map((l) => l.replace(MARK, "")).filter((l) => /^\p{L}/u.test(l));
  return own.filter((l) => /^\p{Ll}/u.test(l)).length > own.length * 0.5;
};

function rowsOf(pages: PdfPiece[][]): Row[] {
  const rows: Row[] = [];
  pages.forEach((pieces, page) => {
    let row: Row | null = null;
    const close = () => {
      if (row) rows.push(row);
      row = null;
    };
    for (const p of pieces) {
      // Otro renglón, aunque el archivo no lo avise: el nombre y el cargo quedaban pegados.
      if (row && row.text.trim() && p.str.trim() && Math.abs(p.y - row.y) > Math.min(p.size, row.size) * 0.7) close();
      if (!row) row = { text: "", x: p.x, right: p.x, y: p.y, size: p.size, font: p.font, gap: false, page, widest: 0 };
      const r: Row = row;
      if (p.str.trim()) {
        if (!r.text.trim()) Object.assign(r, { x: p.x, y: p.y, size: p.size, font: p.font });
        else if (p.x - r.right > Math.max(14, p.size * 1.6) && !MARK_ONLY.test(r.text)) r.gap = true;
        if (p.str.length > r.widest && !MARK_ONLY.test(p.str)) Object.assign(r, { size: p.size, font: p.font, widest: p.str.length });
        r.right = Math.max(r.right, p.x + p.width);
      }
      r.text += p.str;
      if (p.eol) close();
    }
    close();
  });
  return rows;
}

/** Un nombre: dos a cinco palabras, sin cifras. */
export const NAME = /^\p{Lu}[\p{L}'’.-]*(?: [\p{L}'’.-]+){1,4}$/u;
/** Títulos que también van en letra grande: «Professional Experience», «Hoja de vida». */
const NOT_NAME = /experien|detail|letter|highlight|project|profile|objective|summary|skill|educat|curr[ií]cul|r[eé]sum|personal|career|qualific|employ|history|contact|perfil|proyecto|formaci|habilidad|educaci|estudio|datos|hoja de vida|laboral|profesional|certific|idiomas|languages|referenc|truly|sincerely|regards|atentamente|cordialmente/i;
/** ¿Puede ir arriba? No, si es un título o si arriba ya hay un nombre. */
export const canLead = (top: string, before: string[]): boolean => !NOT_NAME.test(top) && !before.slice(0, 3).some((l) => NAME.test(l.trim().replace(/\*$/, "")) && !NOT_NAME.test(l));
/** Con la barra lateral guardada de primera, el nombre queda en la mitad: la letra más grande de la primera hoja va arriba. */
export function titleFirst(pages: PdfPiece[][]): PdfPiece[][] {
  const [first = [], ...rest] = pages;
  const rows: PdfPiece[][] = [[]];
  for (const p of first) {
    rows[rows.length - 1].push(p);
    if (p.eol) rows.push([]);
  }
  const text = (r: PdfPiece[]) => r.map((p) => p.str).join("").trim();
  const size = (r: PdfPiece[]) => Math.max(0, ...r.filter((p) => p.str.trim()).map((p) => p.size));
  const full = rows.filter((r) => text(r));
  const sizes = full.map(size).sort((a, b) => a - b);
  const top = full.reduce((best, r) => (size(r) > size(best) ? r : best), full[0] ?? []);
  const name = text(top);
  // Un nombre: dos a cinco palabras, sin cifras, claramente más grande que lo demás, y no ya entre los tres primeros renglones.
  const others = full.filter((r) => r !== top && size(r) > size(top) * 0.9).length;
  if (full.indexOf(top) < 3 || others || size(top) < (sizes[Math.floor(sizes.length / 2)] ?? 0) * 1.4 || !NAME.test(name) || !canLead(name, full.map(text))) return pages;
  return [[...top.map((p, i) => ({ ...p, eol: i === top.length - 1 })), ...rows.filter((r) => r !== top).flat()], ...rest];
}

/** Los renglones de un PDF, con cada frase entera. Una línea vacía separa las páginas. */
export function unwrapPdf(pages: PdfPiece[][]): string[] {
  const rows = rowsOf(pages);
  const out: string[] = [];
  let last: Row | null = null;
  let marked = false;
  let page = 0;
  const solid = rows.filter((r) => r.text.trim());
  const lower = loose(solid.map((r) => r.text));
  const spacing = (a: Row, b: Row) => (a.y - b.y) / Math.max(a.size, b.size, 1);
  for (const [at, row] of rows.entries()) {
    if (row.page !== page) {
      out.push("");
      page = row.page;
      last = null;
    }
    if (!row.text.trim()) {
      out.push(row.text);
      continue;
    }
    // La viñeta sola en su renglón, con el texto al lado.
    if (last && MARK_ONLY.test(last.text) && Math.abs(spacing(last, row)) < 0.6) {
      out[out.length - 1] = glue(out[out.length - 1], row.text);
      last = { ...row, x: last.x };
      marked = true;
      continue;
    }
    if (last && joins(last, row, at)) {
      out[out.length - 1] = glue(out[out.length - 1], row.text);
      // Lo que sigue se compara con el último renglón, no con el primero.
      last = { ...row, x: last.x };
      continue;
    }
    marked = MARK.test(row.text);
    out.push(row.text);
    last = row;
  }
  return [...out, ""];

  function joins(a: Row, b: Row, at: number): boolean {
    // Un párrafo justificado tiene huecos, y uno con sangría empieza más adentro: si sigue en minúscula, es el mismo.
    const goes = /^\p{Ll}{2}/u.test(b.text.trim()) && !lower && a.text.trim().length > 40;
    if ((a.gap && !(goes && !DATE_END.test(a.text))) || Math.abs(a.size - b.size) > 0.6 || out[out.length - 1].trim() === "") return false;
    const says = reads(a.text, b.text, marked);
    const after = rows.slice(at).filter((r, i, all) => r.page === b.page && (!i || spacing(all[i - 1], r) < 2.1)).map((r) => r.text);
    const far = spacing(a, b);
    // Otra columna, o un espacio de sección.
    if (says === "no" || far < 0.6 || far > 2.1 || (says === "maybe" && opensAnother(after))) return false;
    if (b.x < a.x - (goes ? 75 : 3) || b.x > a.x + 60) return false;
    if (inside(a.text, b.text)) return true;
    // El ancho de su columna: hasta dónde llegan los renglones que empiezan donde este.
    const column = solid.filter((r) => r.page === a.page && Math.abs(r.x - a.x) < 40 && !r.gap && Math.abs(r.size - a.size) < 1.5);
    const limit = Math.max(...column.map((r) => r.right));
    const wide = limit - a.x;
    const word = b.text.trim().split(/\s+/)[0].length * ((b.right - b.x) / Math.max(b.text.trim().length, 1));
    const open = OPEN.test(a.text);
    if (wide < 60 || (a.right + word * 1.15 + a.size * 0.25 < limit - 2 && !(open && a.right > limit - wide * 0.2))) return false;
    if (says === "yes" && (open || marked || FOLLOWS.test(b.text) || !lower)) return true;
    if (PROSE.test(out[out.length - 1]) && a.font === b.font && a.text.trim().length >= 60 && (says === "yes" || endsClosed(after))) return true;
    // Empieza con mayúscula («Automate», «SAP»): hace falta que la hoja no deje duda.
    if (marked) return b.x > a.x + 2 || column.filter((r) => MARK.test(r.text)).length > 1;
    return a.font === b.font && column.filter((r) => r.right > limit - wide * 0.1).length >= 3;
  }
}

/** Lo mismo cuando solo hay texto (un CV copiado de un PDF): el ancho se calcula por letras. */
export function unwrapText(text: string): string {
  const lines = text.split(/\r?\n/);
  const long = lines.map((l) => l.trim().length).filter((n) => n >= 55).sort((a, b) => b - a);
  // Una línea de 300 letras es un párrafo entero: ese texto no viene cortado.
  const limit = long[0] ?? 0;
  const full = long.filter((n) => n >= limit * 0.82).length;
  if (limit < 55 || limit > 150) return text;
  // Con uno o dos renglones largos no se sabe el ancho: solo se une una viñeta que quedó claramente abierta.
  const few = full < 3;
  const bullets = lines.filter((l) => MARK.test(l) && l.trim().length > 12).length;
  const lower = loose(lines);
  const worded = lines.filter((l) => /\p{L}{4}/u.test(l));
  const shouted = worded.filter((l) => !/\p{Ll}{3}/u.test(l)).length > worded.length * 0.7;
  const out: string[] = [];
  let marked = false;
  let last = "";
  for (const [i, line] of lines.entries()) {
    const read = last && line.trim() ? reads(last, line, marked) : "no";
    const says = read === "maybe" && opensAnother(lines.slice(i, i + 3)) ? "no" : read;
    const reached = last.trim().length + 1 + (line.trim().split(/\s+/)[0]?.length ?? 0) >= limit * 0.86;
    const open = marked && bullets >= 2 && last.trim().length >= 70 && says === "yes" && (OPEN.test(last) || FOLLOWS.test(line) || !lower || MARK.test(lines[i + 1] ?? ""));
    // Un CV en párrafos y sin viñetas: la frase que quedó abierta sigue en el otro renglón, aunque empiece con mayúscula.
    const prose = !marked && says !== "no" && reached && last.trim().length >= 65 && PROSE.test(out[out.length - 1]) && (says === "yes" || endsClosed(lines.slice(i)));
    // Con todo en mayúsculas, la mayúscula no dice que empiece otra frase: «…EN LA SEDE» y, sin viñeta, «PRINCIPAL Y EN LAS OTRAS DOS».
    const capped = shouted && marked && bullets >= 2 && reached && last.trim().length >= 60 && Boolean(line.trim()) && !MARK.test(line) && !CLOSED.test(last) && !HEADER.test(line) && !CONTACT.test(line) && !opensAnother(lines.slice(i, i + 3)) && (!lines[i + 1]?.trim() || MARK.test(lines[i + 1]));
    if (prose || (last && inside(last, line)) || capped || (few ? open : reached && ((says === "yes" && (OPEN.test(last) || marked || FOLLOWS.test(line) || !lower)) || (says === "maybe" && marked && bullets >= 2 && limit >= 75)))) out[out.length - 1] = glue(out[out.length - 1], line);
    else {
      marked = MARK.test(line);
      out.push(line);
    }
    last = line;
  }
  return out.join("\n");
}
