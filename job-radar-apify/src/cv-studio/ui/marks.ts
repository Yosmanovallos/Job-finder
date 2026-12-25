export interface Mark {
  t: string;
  term?: string;
}

/** Sin tildes ni mayúsculas, letra por letra: las posiciones siguen siendo las mismas. */
const flat = (text: string) => Array.from(text, (c) => c.normalize("NFD")[0].toLowerCase()).join("");

/** Parte un texto para resaltar los términos que contiene, sin cambiar ni una letra. */
export function markTerms(text: string, terms: string[]): Mark[] {
  const chars = Array.from(text);
  const plain = flat(text);
  const owner: (string | undefined)[] = new Array(chars.length);
  for (const term of [...terms].sort((a, b) => b.length - a.length)) {
    const want = flat(term.trim());
    if (want.length < 2) continue;
    for (let at = plain.indexOf(want); at >= 0; at = plain.indexOf(want, at + want.length)) {
      const inWord = /[a-z0-9]/.test(plain[at - 1] ?? "") || /[a-z0-9]/.test(plain[at + want.length] ?? "");
      if (inWord || owner.slice(at, at + want.length).some(Boolean)) continue;
      owner.fill(term, at, at + want.length);
    }
  }
  const out: Mark[] = [];
  chars.forEach((c, i) => {
    const last = out[out.length - 1];
    if (last && last.term === owner[i]) last.t += c;
    else out.push({ t: c, term: owner[i] });
  });
  return out;
}
