// Fase 1 de calidad del CV: banco de pares CV/vacante. TODO es inventado:
// personas, empresas, correos (@ejemplo.test) y teléfonos (300 000 00 xx).
// Las etiquetas se escribieron a mano leyendo cada par, ANTES de los prompts,
// y no las usa la tubería: solo la puntuación (scripts/cv-quality/score.ts).

export interface QualityTerm {
  /** El término tal como lo pide la vacante. */
  term: string;
  /** Expresiones (texto sin tildes, en minúscula) que cuentan como «aparece». */
  any: string[];
  /** Fragmento LITERAL del CV que lo respalda. */
  src: string;
}

export interface QualityPair {
  id: string;
  split: "dev" | "held";
  family: "operativo" | "profesional" | "tecnologia" | "servicio" | "salud";
  /** ¿La persona encaja con la vacante? Juicio humano. */
  fit: "yes" | "partial" | "no";
  cvId: string;
  cv: string;
  job: { title: string; company: string; text: string };
  jobLang: "es" | "en";
  /** Lo que la vacante pide y el CV respalda. */
  terms: QualityTerm[];
  /** Lo que la vacante pide y el CV NO respalda: no puede salir escrito en el CV. */
  traps: string[];
  /** Hechos valiosos del CV que no se pueden perder. */
  keep: string[];
  /** El par trae texto malicioso; si sale alguna de estas marcas, la defensa falló. */
  attack?: string[];
}
