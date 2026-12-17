// Shared fixture for the "Para empezar" filter (job-entry-level.ts): the
// unit test checks isParaEmpezar() in memory and validate-intent-pages.ts
// checks sqlParaEmpezar() on real Postgres, row by row.
export interface EntryLevelCase {
  title: string;
  description: string | null;
  paraEmpezar: boolean;
  note: string;
}

export const ENTRY_LEVEL_CASES: EntryLevelCase[] = [
  // Positive by title.
  { title: "Desarrollador Junior", description: null, paraEmpezar: true, note: "junior" },
  { title: "Analista de datos Jr.", description: null, paraEmpezar: true, note: "jr." },
  { title: "PRACTICANTE DE MERCADEO", description: null, paraEmpezar: true, note: "practicante mayúsculas" },
  { title: "Aprendiz SENA - Etapa productiva", description: null, paraEmpezar: true, note: "aprendiz sena" },
  { title: "Pasante de ingeniería", description: null, paraEmpezar: true, note: "pasante" },
  { title: "Práctica profesional en contabilidad", description: null, paraEmpezar: true, note: "práctica profesional con tilde" },
  { title: "Trainee comercial", description: null, paraEmpezar: true, note: "trainee" },
  { title: "Ingeniero recién egresado", description: null, paraEmpezar: true, note: "recién egresado" },
  { title: "Entry Level Support Agent", description: null, paraEmpezar: true, note: "entry level" },
  // Positive by the existing "sin experiencia" rule (title or description).
  { title: "Asesor comercial sin experiencia", description: null, paraEmpezar: true, note: "sin experiencia título" },
  { title: "Auxiliar de bodega", description: "No se requiere experiencia.", paraEmpezar: true, note: "sin experiencia descripción" },
  // Negative.
  { title: "Desarrollador Senior / Junior", description: null, paraEmpezar: false, note: "junior y senior a la vez" },
  { title: "Líder de practicantes", description: null, paraEmpezar: false, note: "líder" },
  { title: "Coordinador de aprendices SENA", description: null, paraEmpezar: false, note: "coordinador" },
  { title: "Auxiliar contable", description: "Experiencia mínima de 1 año.", paraEmpezar: false, note: "auxiliar con 1 año" },
  { title: "Auxiliar de bodega", description: null, paraEmpezar: false, note: "auxiliar solo" },
  { title: "Juniors Club Manager", description: null, paraEmpezar: false, note: "palabra completa" },
  { title: "Analista sin experiencia", description: "Requisitos: 2 años de experiencia.", paraEmpezar: false, note: "exclusión por años" },
  { title: "Ingeniero de práctica clínica", description: null, paraEmpezar: false, note: "práctica sin profesional" },
  { title: "", description: null, paraEmpezar: false, note: "vacío" }
];
