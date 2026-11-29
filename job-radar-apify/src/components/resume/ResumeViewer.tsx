import { useEffect, useRef, useState, type ReactNode } from "react";
import { RESUME_TEMPLATES, type ResumeFacts, type ResumeTemplateId } from "../../lib/resume-studio.js";
import type { Density } from "../../lib/resume-designs.js";
import { ResumePages, ResumeTemplate, SHEET_H, SHEET_W, type TemplateOptions } from "./ResumeTemplate.js";

// R4g — the CV as a document viewer (owner, 2026-11-29: «que se vea como un
// editor: las hojas, cuántas hojas, interlineado, varios diseños»). Sheets on a
// grey desk, one small toolbar: design, spacing, sheets. Everything else
// (editing a text, moving a bullet) appears on the sheet itself, on hover/focus.

const DENSITIES: { id: Density; label: string }[] = [
  { id: "compacto", label: "Compacto" },
  { id: "normal", label: "Normal" },
  { id: "amplio", label: "Amplio" }
];

const LAYOUT_KEY = "rs-layout-v1";

/** Spacing per browser (a convenience, never required): survives reloads, not devices. */
export function useResumeDensity(): [Density, (d: Density) => void] {
  const [density, setDensity] = useState<Density>(() => {
    try {
      const v = window.localStorage.getItem(LAYOUT_KEY);
      return v === "compacto" || v === "amplio" ? v : "normal";
    } catch {
      return "normal";
    }
  });
  const set = (d: Density) => {
    setDensity(d);
    try {
      window.localStorage.setItem(LAYOUT_KEY, d);
    } catch {
      /* private mode: the choice just isn't remembered */
    }
  };
  return [density, set];
}

const seg = (on: boolean) => ({
  padding: "6px 10px",
  minHeight: 36,
  fontSize: 13,
  fontWeight: 600,
  borderRadius: 999,
  border: "none",
  background: on ? "#0e1011" : "transparent",
  color: on ? "#fff" : "#2b2f2c",
  cursor: "pointer"
});

export function ResumeViewer({
  facts,
  templateId,
  onTemplate,
  density,
  onDensity,
  highlight,
  overlay,
  wrap,
  frozen,
  maxHeight,
  hint
}: {
  facts: ResumeFacts;
  templateId: ResumeTemplateId;
  onTemplate?: (id: ResumeTemplateId) => void;
  density: Density;
  onDensity?: (d: Density) => void;
  highlight?: ReadonlySet<string>;
  overlay?: ReactNode;
  wrap?: TemplateOptions["wrap"];
  frozen?: boolean;
  /** Scroll the desk inside this height (editor column); otherwise it grows. */
  maxHeight?: string;
  /** One line under the toolbar when the sheet is editable. */
  hint?: string;
}) {
  const [pages, setPages] = useState(1);
  const [picker, setPicker] = useState(false);
  const [fitNote, setFitNote] = useState<string | null>(null);
  const current = RESUME_TEMPLATES.find((t) => t.id === templateId) ?? RESUME_TEMPLATES[0];

  // «Ajustar a 1 hoja»: one bounded step (compact spacing). If it still needs more, say so.
  // The count may not change at all, so read it once the sheets were re-split.
  const pagesRef = useRef(pages);
  pagesRef.current = pages;
  const [fitting, setFitting] = useState(false);
  useEffect(() => {
    if (!fitting) return;
    const timer = window.setTimeout(() => {
      setFitting(false);
      const n = pagesRef.current;
      setFitNote(n > 1 ? `Aún ocupa ${n} hojas. Prueba el diseño Compacta o quita viñetas que no sumen.` : "Listo: cabe en 1 hoja.");
    }, 500);
    return () => window.clearTimeout(timer);
  }, [fitting]);

  return (
    <div className="rs-viewer" style={{ borderRadius: 16, border: "2px solid #0e1011", background: "#e9ebe7", overflow: "hidden" }}>
      <div className="rs-viewer-bar" style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8, padding: "8px 10px", background: "#fff", borderBottom: "2px solid #0e1011" }}>
        {onTemplate ? (
          <button type="button" onClick={() => setPicker((v) => !v)} aria-expanded={picker} style={{ ...seg(false), border: "2px solid #0e1011", background: "#fff" }}>
            Diseño: {current.label} ▾
          </button>
        ) : null}
        {onDensity ? (
          <div role="radiogroup" aria-label="Espaciado" style={{ display: "inline-flex", gap: 2, padding: 2, borderRadius: 999, background: "#f1f2ef" }}>
            {DENSITIES.map((d) => (
              <button key={d.id} type="button" role="radio" aria-checked={density === d.id} style={seg(density === d.id)} onClick={() => { setFitNote(null); onDensity(d.id); }}>
                {d.label}
              </button>
            ))}
          </div>
        ) : null}
        <span style={{ marginLeft: "auto", fontSize: 13, fontWeight: 600, color: pages > 1 ? "#8a4b00" : "#2b2f2c" }} aria-live="polite">
          {pages === 1 ? "1 hoja" : `${pages} hojas`} · A4
        </span>
        {onDensity && pages > 1 && density !== "compacto" ? (
          <button type="button" style={{ ...seg(false), textDecoration: "underline" }} onClick={() => { setFitting(true); onDensity("compacto"); }}>
            Ajustar a 1 hoja
          </button>
        ) : null}
      </div>
      {hint && wrap ? <p style={{ margin: 0, padding: "6px 12px", fontSize: 12.5, color: "#3d413e", background: "#f7f8f5", borderBottom: "1px solid #dfe3dc" }}>{hint}</p> : null}
      {fitNote ? <p role="status" style={{ margin: 0, padding: "6px 12px", fontSize: 13, background: "#fff8e6", borderBottom: "1px solid #e7d9b0" }}>{fitNote}</p> : null}

      {picker && onTemplate ? (
        <div style={{ padding: 12, background: "#fff", borderBottom: "2px solid #0e1011" }}>
          <div className="rs-design-grid">
            {RESUME_TEMPLATES.map((t) => (
              <button
                key={t.id}
                type="button"
                aria-pressed={t.id === templateId}
                title={t.description}
                onClick={() => { onTemplate(t.id); setPicker(false); setFitNote(null); }}
                style={{ display: "grid", gap: 6, padding: 6, borderRadius: 12, border: `2px solid ${t.id === templateId ? "#0f6b4f" : "#d9ddd6"}`, background: t.id === templateId ? "#e2f4ec" : "#fff", cursor: "pointer", textAlign: "left" }}
              >
                {/* The person's own CV, first sheet, scaled: what they'd really get. */}
                <div aria-hidden="true" style={{ height: Math.round(SHEET_H * 0.16), overflow: "hidden", borderRadius: 6, boxShadow: "0 1px 3px rgba(0,0,0,.2)", background: "#fff" }}>
                  <div style={{ width: SHEET_W, transform: "scale(0.16)", transformOrigin: "top left", pointerEvents: "none" }}>
                    <ResumeTemplate facts={facts} templateId={t.id} />
                  </div>
                </div>
                <span style={{ fontSize: 13, fontWeight: 700 }}>{t.label}</span>
              </button>
            ))}
          </div>
          <p style={{ margin: "8px 0 0", fontSize: 12, color: "#5a605b" }}>Todos los diseños son de una columna: los sistemas ATS los leen bien.</p>
        </div>
      ) : null}

      <div style={{ padding: 16, maxHeight, overflowY: maxHeight ? "auto" : undefined }}>
        <ResumePages facts={facts} templateId={templateId} density={density} highlight={highlight} overlay={overlay} wrap={wrap} frozen={frozen} onPages={setPages} />
      </div>
    </div>
  );
}
