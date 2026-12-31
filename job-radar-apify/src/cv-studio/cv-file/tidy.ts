// Marcas de cómo se hizo el archivo, no de lo que la persona escribió.

const LOOSE: Record<string, string> = { "´": "\u0301", "`": "\u0300", "¨": "\u0308", "˜": "\u0303" };
const FOOT = /^\s*(?:p[áa]g(?:ina|\.)?|page)\s*\d{1,2}(?:\s*(?:de|of|\/)\s*\d{1,2})?\s*$/iu;

/** «E X P E R I E N C I A   L A B O R A L»: dos espacios o más separan las palabras. */
const spaced = (line: string) => {
  const t = line.trim();
  if (!/^\p{L}(?: \p{L}){3,}(?: {2,}\p{L}(?: \p{L})*)*$/u.test(t)) return line;
  return t.split(/ {2,}/).map((w) => w.replace(/ /g, "")).join(" ");
};

export function tidyText(raw: string): string {
  return raw
    .replace(/\u00ad\s*/g, "")
    // LaTeX antiguo: «facturaci´on», «a˜nos», «M´ıa».
    .replace(/([´`¨˜])\s?(\p{L})/gu, (all, mark: string, letter: string) => {
      const one = `${letter === "ı" ? "i" : letter}${LOOSE[mark]}`.normalize("NFC");
      return one.length === 1 && (mark === "˜" ? /[ñãõ]/i : /[aeiouáéíóúàèìòùäëïöü]/i).test(one) ? one : all;
    })
    // Un link que no cupo: «linkedin.com/in/daniel-» y «ospina-19a».
    .replace(/((?:https?:\/\/|www\.|linkedin\.com|github\.com)\S*[-/])\n(?=[\w-]+\/?(?:\s|$))/giu, "$1")
    .split("\n")
    .filter((l) => !FOOT.test(l))
    .map(spaced)
    .join("\n");
}
