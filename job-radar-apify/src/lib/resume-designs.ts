// AI Resume Studio R4g — the designs as ONE table of tokens. The screen /
// PDF renderer (ResumeTemplate.tsx) and the Word export (resume-studio/docx.ts)
// both read it, so a design looks the same in every format.
//
// All designs are one column, real text, no tables, no icons, no photos:
// ATS parsers read two-column layouts across the columns (Jobscan formats
// guide) and drop text inside images. Letter spacing stays <= 0.1em: wider
// spacing came out of the PDF letter by letter (R4g check, 3 of 12 designs). Colour is accent only (headings,
// rules); body text stays near-black for contrast and photocopies.

export type Density = "compacto" | "normal" | "amplio";

export interface Design {
  label: string;
  description: string;
  /** CSS font stacks (screen/PDF) and the Word font name. */
  font: string;
  nameFont?: string;
  titleFont?: string;
  wordFont: string;
  ink: string;
  muted: string;
  accent: string;
  accentSoft: string;
  /** Body size in px and line height. */
  base: number;
  lh: number;
  /** Sheet padding (top, right, bottom, left) in px at 96 dpi. */
  pad: [number, number, number, number];
  align: "left" | "center";
  headerRule?: boolean;
  nameSize: number;
  nameWeight: number;
  nameSpacing?: string;
  nameUpper?: boolean;
  nameColor?: string;
  headlineColor?: string;
  headlineWeight?: number;
  title: {
    size: number;
    weight: number;
    upper?: boolean;
    smallCaps?: boolean;
    spacing?: string;
    color?: string;
    rule: "none" | "line" | "double" | "bar" | "band" | "top";
    ruleColor?: string;
    gapTop: number;
    gapBottom: number;
    center?: boolean;
  };
  itemColor?: string;
  companyColor?: string;
  companyItalic?: boolean;
  itemGap: number;
  bulletGap: number;
}

const SERIF = 'Georgia, "Times New Roman", serif';
const TIMES = '"Times New Roman", Times, serif';
const GARAMOND = '"EB Garamond", Garamond, "Palatino Linotype", Palatino, Georgia, serif';
const SANS = '"Inter", "Helvetica Neue", Arial, sans-serif';
const HELV = '"Helvetica Neue", Helvetica, Arial, sans-serif';
const CALIBRI = 'Calibri, Carlito, "Segoe UI", Arial, sans-serif';

const INK = "#1d1f1e";
const MUTED = "#4a4f4b";

export const DESIGN_ORDER = [
  "clasica",
  "moderna",
  "compacta",
  "ejecutiva",
  "minimalista",
  "harvard",
  "tecnica",
  "elegante",
  "profesional",
  "creativa",
  "academica",
  "impacto"
] as const;
export type DesignId = (typeof DESIGN_ORDER)[number];

export const DESIGNS: Record<DesignId, Design> = {
  clasica: {
    label: "Clásica",
    description: "Serif sobria, nombre centrado y secciones con línea. Sirve para cualquier cargo.",
    font: SERIF, wordFont: "Georgia", ink: INK, muted: MUTED, accent: INK, accentSoft: "#eeeeec",
    base: 13, lh: 1.45, pad: [44, 52, 44, 52], align: "center",
    nameSize: 26, nameWeight: 700,
    title: { size: 13, weight: 700, upper: true, spacing: "0.08em", rule: "line", gapTop: 18, gapBottom: 8 },
    itemGap: 10, bulletGap: 2
  },
  moderna: {
    label: "Moderna",
    description: "Sans serif con acento verde. Para perfiles comerciales y tecnológicos.",
    font: SANS, wordFont: "Arial", ink: INK, muted: "#5b605c", accent: "#1f7a4d", accentSoft: "#e3f2ea",
    base: 13, lh: 1.5, pad: [44, 52, 44, 52], align: "left",
    nameSize: 28, nameWeight: 800, headlineColor: "#1f7a4d", headlineWeight: 600,
    title: { size: 12, weight: 800, upper: true, spacing: "0.1em", color: "#1f7a4d", rule: "none", gapTop: 20, gapBottom: 8 },
    itemGap: 11, bulletGap: 2
  },
  compacta: {
    label: "Compacta",
    description: "Letra menor y márgenes cortos. Para mucha experiencia en una hoja.",
    font: SANS, wordFont: "Arial", ink: INK, muted: "#5b605c", accent: INK, accentSoft: "#eeeeec",
    base: 11.5, lh: 1.38, pad: [30, 36, 30, 36], align: "left",
    nameSize: 20, nameWeight: 800, headlineWeight: 600,
    title: { size: 11, weight: 800, upper: true, spacing: "0.08em", rule: "line", ruleColor: "#c9ccc9", gapTop: 12, gapBottom: 5 },
    itemGap: 7, bulletGap: 1
  },
  ejecutiva: {
    label: "Ejecutiva",
    description: "Serif con azul marino y doble línea. Para gerencia y cargos directivos.",
    font: SERIF, wordFont: "Georgia", ink: INK, muted: MUTED, accent: "#1c3d6e", accentSoft: "#e6ecf5",
    base: 13, lh: 1.45, pad: [48, 56, 48, 56], align: "center", headerRule: true,
    nameSize: 25, nameWeight: 700, nameUpper: true, nameSpacing: "0.04em", nameColor: "#1c3d6e",
    title: { size: 12.5, weight: 700, upper: true, spacing: "0.08em", color: "#1c3d6e", rule: "double", ruleColor: "#1c3d6e", gapTop: 20, gapBottom: 8 },
    itemGap: 11, bulletGap: 2
  },
  minimalista: {
    label: "Minimalista",
    description: "Mucho aire, sin líneas ni color. Se lee rápido.",
    font: HELV, wordFont: "Arial", ink: "#222", muted: "#6b706c", accent: "#222", accentSoft: "#f2f2f2",
    base: 12.5, lh: 1.6, pad: [56, 64, 56, 64], align: "left",
    nameSize: 30, nameWeight: 300, nameSpacing: "-0.02em",
    title: { size: 11.5, weight: 600, upper: true, spacing: "0.08em", color: "#6b706c", rule: "none", gapTop: 24, gapBottom: 8 },
    itemGap: 12, bulletGap: 3
  },
  harvard: {
    label: "Harvard",
    description: "El formato universitario clásico: Times, centrado y denso. Muy legible para ATS.",
    font: TIMES, wordFont: "Times New Roman", ink: "#111", muted: "#333", accent: "#111", accentSoft: "#eee",
    base: 12.5, lh: 1.35, pad: [42, 48, 42, 48], align: "center",
    nameSize: 22, nameWeight: 700,
    title: { size: 13, weight: 700, smallCaps: true, spacing: "0.04em", rule: "line", gapTop: 14, gapBottom: 6 },
    companyItalic: true,
    itemGap: 8, bulletGap: 1
  },
  tecnica: {
    label: "Técnica",
    description: "Sans con barra azul en los títulos. Para ingeniería, datos y TI.",
    font: SANS, wordFont: "Arial", ink: INK, muted: "#5b605c", accent: "#1d5fbf", accentSoft: "#e4eefb",
    base: 12.5, lh: 1.48, pad: [42, 50, 42, 50], align: "left",
    nameSize: 26, nameWeight: 800, headlineColor: "#1d5fbf", headlineWeight: 600,
    title: { size: 12.5, weight: 800, upper: true, spacing: "0.06em", rule: "bar", gapTop: 18, gapBottom: 8 },
    itemGap: 10, bulletGap: 2
  },
  elegante: {
    label: "Elegante",
    description: "Garamond con detalles vino tinto. Para derecho, consultoría y servicios.",
    font: GARAMOND, wordFont: "Garamond", ink: INK, muted: MUTED, accent: "#7a1f3d", accentSoft: "#f6e8ed",
    base: 13.5, lh: 1.45, pad: [50, 58, 50, 58], align: "center",
    nameSize: 30, nameWeight: 500, nameSpacing: "0.02em", nameColor: "#7a1f3d",
    title: { size: 13, weight: 600, upper: true, spacing: "0.08em", color: "#7a1f3d", rule: "top", ruleColor: "#d9b8c4", gapTop: 20, gapBottom: 8, center: true },
    companyItalic: true,
    itemGap: 11, bulletGap: 2
  },
  profesional: {
    label: "Profesional",
    description: "Títulos con franja gris suave. Ordenada y fácil de escanear.",
    font: CALIBRI, wordFont: "Calibri", ink: INK, muted: "#555b57", accent: "#37474f", accentSoft: "#eceff1",
    base: 13, lh: 1.45, pad: [44, 50, 44, 50], align: "left", headerRule: true,
    nameSize: 27, nameWeight: 700, nameColor: "#263238", headlineColor: "#37474f", headlineWeight: 600,
    title: { size: 12, weight: 700, upper: true, spacing: "0.08em", color: "#263238", rule: "band", gapTop: 16, gapBottom: 8 },
    itemGap: 10, bulletGap: 2
  },
  creativa: {
    label: "Creativa",
    description: "Acento turquesa y nombre grande. Para marketing, diseño y contenido.",
    font: SANS, wordFont: "Arial", ink: INK, muted: "#5b605c", accent: "#0f8b8d", accentSoft: "#e0f4f4",
    base: 13, lh: 1.5, pad: [44, 52, 44, 52], align: "left",
    nameSize: 34, nameWeight: 800, nameSpacing: "-0.03em", nameColor: "#0f8b8d", headlineWeight: 600,
    title: { size: 15, weight: 800, spacing: "-0.01em", color: "#0f8b8d", rule: "none", gapTop: 18, gapBottom: 6 },
    itemColor: "#0f4c4d",
    itemGap: 11, bulletGap: 2
  },
  academica: {
    label: "Académica",
    description: "Serif alineada a la izquierda, títulos subrayados. Para docencia e investigación.",
    font: SERIF, wordFont: "Georgia", ink: INK, muted: MUTED, accent: INK, accentSoft: "#eee",
    base: 12.5, lh: 1.5, pad: [48, 56, 48, 56], align: "left",
    nameSize: 24, nameWeight: 700,
    title: { size: 13.5, weight: 700, spacing: "0.01em", rule: "line", gapTop: 18, gapBottom: 7 },
    companyItalic: true,
    itemGap: 10, bulletGap: 2
  },
  impacto: {
    label: "Impacto",
    description: "Nombre y títulos en negrita fuerte con acento naranja. Para ventas y atención.",
    font: HELV, wordFont: "Arial", ink: "#111", muted: "#555", accent: "#c2410c", accentSoft: "#fdeee6",
    base: 13, lh: 1.45, pad: [42, 50, 42, 50], align: "left", headerRule: true,
    nameSize: 32, nameWeight: 900, nameUpper: true, nameSpacing: "0.01em",
    headlineColor: "#c2410c", headlineWeight: 700,
    title: { size: 13, weight: 900, upper: true, spacing: "0.06em", rule: "line", ruleColor: "#c2410c", gapTop: 18, gapBottom: 7 },
    itemGap: 10, bulletGap: 2
  }
};
