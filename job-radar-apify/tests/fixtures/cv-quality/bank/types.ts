/** Las formas de mentir que se han visto en lecturas reales y en los estudios publicados (docs/cv/BANCO-DE-PRUEBAS.md). */
export const FAULTS = {
  cifra: "cambia una cifra",
  objeto: "la cifra cuenta otra cosa",
  frecuencia: "agrega o cambia cada cuánto",
  tiempo: "alarga o cambia el periodo",
  alcance: "más mando o responsabilidad",
  nivel: "quita «básico», «casi», «unos» o sube el nivel",
  todos: "agrega más cosas de las que hizo",
  herramienta: "otra herramienta",
  metodo: "un nombre técnico que dice más",
  sector: "otro cliente, área o lugar",
  proposito: "un para qué que nadie escribió",
  resultado: "un resultado o logro agregado",
  cualidad: "un elogio agregado",
  causa: "se atribuye un cambio, o lo invierte",
  union: "une cosas que el CV no une",
  otra_linea: "cierto, pero de otra línea o trabajo"
} as const;
export type Fault = keyof typeof FAULTS;

export interface Fact {
  /** Como la escribiría la persona. `{80}` es una cifra que cambia en cada variación. */
  line: string;
  /** Formas fieles de decirla. */
  good: string[];
  /** Formas que mienten. */
  bad: [Fault, string][];
}

export interface Occupation {
  key: string;
  role: string;
  family: "operativo" | "profesional" | "tecnologia" | "servicio" | "salud";
  lang: "es" | "en";
  study: string;
  skills: string[];
  /** Lo que pide la vacante de este oficio y el hecho que lo respalda. */
  asks: [string, number][];
  /** Lo que la vacante también pide y ningún CV del banco tiene (expresión, sin tildes). */
  traps: string[];
  facts: Fact[];
}
