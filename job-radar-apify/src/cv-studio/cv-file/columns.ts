// Un CV en dos columnas, copiado y pegado, deja en cada renglón un pedazo de cada
// columna: «Fileteadora          2011 - 2014». Leído de corrido, una habilidad
// parece un cargo. Aquí se vuelve a separar, solo cuando los espacios no dejan duda.
import { normalizeExtractedText } from "./cv-file-types.js";

const GUTTER = / {3,}/g;
const DATE = String.raw`(?:(?:\p{L}{3,10}\.?|\d{1,2})[\s/.-]*(?:de\s+|del\s+)?)?(?:19|20)\d\d`;
const DATES = new RegExp(String.raw`^\s*${DATE}(?:\s*(?:[-–—/]|al?|to|hasta)\s*(?:${DATE}|presente|actual(?:idad|mente)?|present|current|hoy|now|la fecha))?\.?\s*$`, "iu");
/** «Excel      Avanzado», «Inglés     B1»: una tabla de niveles se lee renglón por renglón. */
const LEVEL = /^\s*(?:b[aá]sic[oa]|intermedi[oa]|avanzad[oa]|alto|medio|bajo|nativ[oa]|fluid[oa]|basic|intermediate|advanced|native|fluent|expert[oa]?|[abc][12]|\d{1,3} ?%|[●○★☆■□•]+)\s*$/iu;
/** «Cargo      Auxiliar», «Nombre:    Juana»: es una etiqueta con su dato. */
const LABEL = /:\s*$|^\s*(?:nombres?|apellidos?|cargo|empresa|per[ií]odo|tiempo|fechas?|funciones|tel[eé]fono|celular|correo|direcci[oó]n|ciudad|name|company|role|position|period|dates?|phone|e-?mail|address|city)\s*$/iu;
const PERSON = /^\s*\p{Lu}[\p{L}'’.-]+(?: (?:de |del |la )*\p{Lu}[\p{L}'’.-]+){1,4}\s*$/u;

/** «Universidad Llanos de» y debajo «Portuguesa Alta»: en una columna angosta, el nombre no cupo en el renglón. */
const OPEN = /(?<!\p{L})(?:y|e|de|del|la|el|los|las|en|con|para|and|of|the|in|with|for)\s*$/iu;
const FOLLOWS = /^\s*(?:y|e|de|del|en|con|para|and|of|in|with|for)\s/;
const joined = (lines: string[]): string[] => lines.reduce<string[]>((out, l) => {
  const last = out[out.length - 1] ?? "";
  if (last.trim() && l.trim() && (OPEN.test(last) || FOLLOWS.test(l))) out[out.length - 1] = `${last.trimEnd()} ${l.trim()}`;
  else out.push(l);
  return out;
}, []);

interface Row { left: string; right: string }

/** Dónde empieza la segunda columna: la posición que más se repite después de un hueco. */
function edges(lines: string[]): number[] {
  const count = new Map<number, number>();
  for (const l of lines) for (const m of l.matchAll(GUTTER)) {
    const at = m.index + m[0].length;
    if (at >= 12 && at < l.length) count.set(at, (count.get(at) ?? 0) + 1);
  }
  return [...count].filter(([, n]) => n >= 3).sort((a, b) => b[1] - a[1] || a[0] - b[0]).map(([at]) => at);
}

const fits = (line: string, at: number) => line.length <= at - 2 || line.slice(at - 2, at) === "  ";

function apart(rows: Row[], opens: boolean): string[] | null {
  const cells = rows.filter((r) => r.left.trim() && r.right.trim());
  const rights = rows.filter((r) => r.right.trim());
  const most = (list: Row[], test: (r: Row) => boolean) => list.length > 0 && list.filter(test).length >= list.length * 0.6;
  if (rights.length < 3 || cells.length < 2 || most(rights, (r) => DATES.test(r.right) || LEVEL.test(r.right)) || most(cells, (r) => LABEL.test(r.left))) return null;
  // «2021 - Actualidad» al lado del nombre de la persona: esas fechas son de otro lado, y el nombre va primero.
  const dated = opens && cells.length > 0 && DATES.test(cells[0].left) && PERSON.test(cells[0].right);
  // Una línea de tiempo («2020 - 2022      Empresa X») ya se lee bien: la fecha va con lo que tiene al lado.
  if (!dated && most(cells, (r) => DATES.test(r.left))) return null;
  const [left, right]: [string[], string[]] = [[], []];
  for (const r of rows) {
    // La fecha que quedó a la izquierda de su empresa, en una hoja que por lo demás tiene dos columnas.
    const own = !dated && DATES.test(r.left) && Boolean(r.right.trim());
    left.push(own ? "" : r.left.trimEnd());
    right.push(own ? `${r.left.trim()} ${r.right.trim()}` : r.right.trim().replace(GUTTER, " "));
  }
  return dated ? [...joined(right), "", ...joined(left)] : [...joined(left), "", ...joined(right)];
}

/** El texto pegado, con las dos columnas una después de la otra. Si no hay columnas claras, queda igual. */
export function splitColumns(text: string): string {
  const lines = text.replace(/\r\n?/g, "\n").replace(/\t/g, "    ").replace(/\u00a0/g, " ").split("\n");
  const found = edges(lines);
  if (!found.length) return text;
  const out: string[] = [];
  let changed = false;
  for (let i = 0; i < lines.length; ) {
    // Desde aquí, hasta dónde llega cada columna posible sin que un renglón la cruce.
    const at = found.map((x) => {
      let end = i;
      while (end < lines.length && fits(lines[end], x)) end++;
      while (end > i && !lines[end - 1].slice(x).trim()) end--;
      return { x, end };
    }).filter((c) => c.end > i && lines[i].trim()).sort((a, b) => b.end - a.end || a.x - b.x)[0];
    const rows = at ? lines.slice(i, at.end).map((l) => ({ left: l.slice(0, at.x), right: l.slice(at.x) })) : [];
    const block = at ? apart(rows, !out.some((l) => l.trim())) : null;
    if (block) {
      out.push(...block);
      changed = true;
      i = at.end;
    } else out.push(lines[i++]);
  }
  return changed ? out.join("\n") : text;
}

/** Lo que la persona pega, listo para leer: columnas aparte y sin signos invisibles. */
export const pastedCv = (raw: string): string => normalizeExtractedText(splitColumns(raw)).text;
