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

/** La línea de la persona sin la viñeta con que la escribió: «• Cierre contable» → «Cierre contable». */
export const bare = (line: string) => line.replace(/^[\s•·*▪●○◦–—-]+(?=\S)/u, "");

/** Lo que se le dice al redactor («Quítalo», «Usa el verbo de la línea») no se le dice a la persona: solo por qué se frenó. */
export function plainReason(problem: string): string {
  const said = problem.split(/(?<=\.)\s+(?=(?:Usa|Di|Dilo|Quita|Quítalo|Júntalos|Conserva|Consérvalo|Deja|Déjalo|Nómbralo|Haz|La cifra va)\b)/u)[0];
  return said
    .replace(/ es otra acción/, " cambia lo que hiciste")
    .replace(/(?:en )?las líneas citadas no lo dicen/, "tu CV no lo dice").replace(/que las líneas citadas no dicen/, "que tu CV no dice").replace(/en las líneas citadas/, "en esa parte de tu CV")
    .replace(/que la persona lo logró/, "que fue gracias a ti").replace(/que lo hizo la persona/, "que lo hiciste tú")
    .replace(/\bla línea\b/g, "tu CV").replace(/\bLa línea\b/g, "Tu CV").replace(/\bel CV\b/g, "tu CV").replace(/\bEl CV\b/g, "Tu CV");
}
