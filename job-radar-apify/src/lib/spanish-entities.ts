// Some ATS feeds leave named accents in plain text. Never expand markup.
const letters: Record<string, string> = {
  aacute: "á", eacute: "é", iacute: "í", oacute: "ó", uacute: "ú",
  ntilde: "ñ", uuml: "ü", iquest: "¿", iexcl: "¡"
};

export function decodeSpanishEntities(value: string): string {
  return value.replace(/&([aAeEiIoOuU]acute|[nN]tilde|[uU]uml|iquest|iexcl);/g, (_, name: string) => {
    const letter = letters[name.toLowerCase()]!;
    return /^[A-Z]/.test(name) ? letter.toUpperCase() : letter;
  });
}
