import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { formatResumeMonth, formatResumeRange, resumeSectionTitles, type ResumeFacts, type ResumeTemplateId } from "../../lib/resume-studio.js";
import { cvLanguage } from "../../lib/resume-tailor/language.js";
import { DESIGNS, type Density, type Design } from "../../lib/resume-designs.js";

// One component renders the screen preview, the paged viewer and the PDF
// (window.print of the same sheets), so what the person sees is what they get.
// Plain text and inline styles only (they survive print; no images). Every
// text is a React text node: user input is escaped, never HTML. All designs
// are ONE column: two-column layouts are read across by ATS parsers.

export type { Density };

interface TemplateStyle {
  page: CSSProperties;
  pad: [number, number, number, number];
  name: CSSProperties;
  headline: CSSProperties;
  contact: CSSProperties;
  header: CSSProperties;
  sectionTitle: CSSProperties;
  itemTitle: CSSProperties;
  company: CSSProperties;
  meta: CSSProperties;
  body: CSSProperties;
  itemGap: number;
  bulletGap: number;
}

const DENSITY: Record<Density, number> = { compacto: 0.82, normal: 1, amplio: 1.18 };

function styleOf(d: Design, density: Density): TemplateStyle {
  const k = DENSITY[density] ?? 1;
  const base = Math.round(d.base * (density === "compacto" ? 0.96 : density === "amplio" ? 1.02 : 1) * 10) / 10;
  const lh = Math.round(d.lh * (density === "compacto" ? 0.95 : density === "amplio" ? 1.05 : 1) * 100) / 100;
  const pad = d.pad.map((p) => Math.round(p * (density === "compacto" ? 0.8 : density === "amplio" ? 1.1 : 1))) as TemplateStyle["pad"];
  const center = d.align === "center";
  const t = d.title;
  const rule: CSSProperties =
    t.rule === "line"
      ? { borderBottom: `1px solid ${t.ruleColor ?? d.ink}`, paddingBottom: 2 }
      : t.rule === "double"
        ? { borderBottom: `3px double ${t.ruleColor ?? d.ink}`, paddingBottom: 3 }
        : t.rule === "bar"
          ? { borderLeft: `4px solid ${d.accent}`, paddingLeft: 8 }
          : t.rule === "band"
            ? { background: d.accentSoft, padding: "3px 8px", borderRadius: 3, WebkitPrintColorAdjust: "exact", printColorAdjust: "exact" }
            : t.rule === "top"
              ? { borderTop: `1px solid ${t.ruleColor ?? d.ink}`, paddingTop: 4 }
              : {};
  return {
    page: { fontFamily: d.font, color: d.ink, fontSize: base, lineHeight: lh },
    pad,
    header: {
      textAlign: center ? "center" : "left",
      ...(d.headerRule ? { borderBottom: `2px solid ${d.accent}`, paddingBottom: Math.round(10 * k) } : {})
    },
    name: {
      fontFamily: d.nameFont ?? d.font,
      fontSize: d.nameSize,
      fontWeight: d.nameWeight,
      margin: 0,
      lineHeight: 1.15,
      letterSpacing: d.nameSpacing ?? "-0.01em",
      textTransform: d.nameUpper ? "uppercase" : undefined,
      color: d.nameColor ?? d.ink
    },
    headline: { fontSize: Math.round(base * 1.08 * 10) / 10, margin: `${Math.round(4 * k)}px 0 0`, color: d.headlineColor ?? d.muted, fontWeight: d.headlineWeight ?? 400 },
    contact: { fontSize: Math.round((base - 1) * 10) / 10, margin: `${Math.round(6 * k)}px 0 0`, color: d.muted },
    sectionTitle: {
      fontFamily: d.titleFont ?? d.font,
      fontSize: t.size,
      fontWeight: t.weight,
      textTransform: t.upper ? "uppercase" : undefined,
      fontVariant: t.smallCaps ? "small-caps" : undefined,
      letterSpacing: t.spacing,
      color: t.color ?? d.ink,
      margin: `${Math.round(t.gapTop * k)}px 0 ${Math.round(t.gapBottom * k)}px`,
      textAlign: t.center ? "center" : undefined,
      ...rule
    },
    itemTitle: { fontWeight: 700, color: d.itemColor ?? d.ink },
    company: { color: d.companyColor ?? d.ink, fontStyle: d.companyItalic ? "oblique" : undefined },
    meta: { color: d.muted, fontSize: Math.round((base - 1) * 10) / 10 },
    body: { margin: `${Math.round(2 * k)}px 0 0` },
    itemGap: Math.round(d.itemGap * k),
    bulletGap: Math.round(d.bulletGap * k * 10) / 10
  };
}

const joined = (...parts: string[]) => parts.map((part) => part.trim()).filter(Boolean).join(" · ");

// R4f: on-screen only — texts the AI changed get a soft green mark (never in the print/PDF: the mark is a screen style).
const MARK = { background: "#d9f5e6", borderRadius: 3, boxDecorationBreak: "clone" as const, WebkitBoxDecorationBreak: "clone" as const };

export interface Block {
  key: string;
  node: ReactNode;
  /** Section titles and item headers stay on the same sheet as what follows. */
  keepWithNext?: boolean;
}

export interface TemplateOptions {
  templateId: ResumeTemplateId;
  density?: Density;
  highlight?: ReadonlySet<string>;
  /** Wraps an editable text (R4g editor); identity when absent. */
  wrap?: (target: EditTarget, text: string, node: ReactNode) => ReactNode;
}

/** What an on-page edit points at (the editor maps it to a change of the facts). */
export type EditTarget =
  | { kind: "name" }
  | { kind: "headline" }
  | { kind: "summary" }
  | { kind: "role"; experienceId: string }
  | { kind: "company"; experienceId: string }
  | { kind: "bullet"; experienceId: string; bulletId: string; index: number; count: number };

/** The CV as a list of blocks, in reading order (the paged viewer splits them into sheets). */
export function resumeBlocks(facts: ResumeFacts, opts: TemplateOptions): { blocks: Block[]; style: TemplateStyle } {
  const design = DESIGNS[opts.templateId] ?? DESIGNS.clasica;
  const s = styleOf(design, opts.density ?? "normal");
  const hl = (text: string) => (opts.highlight?.has(text.trim()) ? <mark className="rs-changed" style={MARK}>{text}</mark> : text);
  const w = (target: EditTarget, text: string, node: ReactNode) => (opts.wrap ? opts.wrap(target, text, node) : node);
  const { basics } = facts;
  const contact = joined(basics.email, basics.phone, basics.city, ...basics.links);
  const experience = facts.experience.filter((e) => e.role.trim() || e.company.trim());
  const education = facts.education.filter((e) => e.degree.trim() || e.institution.trim());
  const certifications = facts.certifications.filter((c) => c.name.trim());
  const skills = facts.skills.map((skill) => skill.name.trim()).filter(Boolean);
  const languages = facts.languages.filter((l) => l.name.trim());
  // R4d: headings and dates in the CV's own language (detected by code).
  const lang = cvLanguage(facts) ?? "es";
  const t = resumeSectionTitles(lang);
  const blocks: Block[] = [];
  const title = (key: string, text: string) => blocks.push({ key: `t-${key}`, keepWithNext: true, node: <h2 style={s.sectionTitle}>{text}</h2> });

  blocks.push({
    key: "header",
    node: (
      <header style={s.header}>
        <h1 style={s.name}>{w({ kind: "name" }, basics.fullName, basics.fullName.trim() || "Tu nombre")}</h1>
        {basics.headline.trim() ? <p style={s.headline}>{w({ kind: "headline" }, basics.headline, hl(basics.headline))}</p> : null}
        {contact ? <p style={s.contact}>{contact}</p> : null}
      </header>
    )
  });

  if (facts.summary.trim()) {
    title("summary", t.summary);
    blocks.push({ key: "summary", node: <p style={{ ...s.body, whiteSpace: "pre-line" }}>{w({ kind: "summary" }, facts.summary, hl(facts.summary))}</p> });
  }

  if (experience.length) {
    title("experience", t.experience);
    experience.forEach((item, i) => {
      const bullets = item.bullets.filter((b) => b.text.trim());
      blocks.push({
        key: `x-${item.id}`,
        keepWithNext: bullets.length > 0,
        node: (
          // R4e: cargo and empresa on their own lines. Inline («Cargo · Empresa») they came
          // out of the PDF glued («Cargo· Empresa») and ATS parsers filled one field with both.
          <div style={{ marginTop: i ? s.itemGap : 0 }}>
            <div style={s.itemTitle}>{w({ kind: "role", experienceId: item.id }, item.role, item.role || "Cargo")}</div>
            {item.company ? <div style={s.company}>{w({ kind: "company", experienceId: item.id }, item.company, item.company)}</div> : null}
            <div style={s.meta}>{joined(formatResumeRange(item.startDate, item.endDate, item.current, lang), item.city)}</div>
          </div>
        )
      });
      bullets.forEach((bullet, j) =>
        blocks.push({
          key: `b-${bullet.id}`,
          node: (
            <ul style={{ margin: `${j ? s.bulletGap : 3}px 0 0`, paddingLeft: 18 }}>
              <li style={{ position: "relative" }}>{w({ kind: "bullet", experienceId: item.id, bulletId: bullet.id, index: j, count: bullets.length }, bullet.text, hl(bullet.text))}</li>
            </ul>
          )
        })
      );
    });
  }

  if (education.length) {
    title("education", t.education);
    education.forEach((item, i) =>
      blocks.push({
        key: `e-${item.id}`,
        node: (
          <div style={{ marginTop: i ? Math.round(s.itemGap * 0.7) : 0 }}>
            <div style={s.itemTitle}>{item.degree || "Título"}</div>
            {item.institution ? <div style={s.company}>{item.institution}</div> : null}
            <div style={s.meta}>{joined(formatResumeRange(item.startDate, item.endDate, false, lang), item.city)}</div>
          </div>
        )
      })
    );
  }

  if (certifications.length) {
    title("certifications", t.certifications);
    certifications.forEach((item, i) => {
      // The issuer once: «Selenium - LinkedIn» already names it.
      const issuer = item.issuer.trim() && !item.name.toLowerCase().includes(item.issuer.trim().toLowerCase()) ? item.issuer : "";
      const meta = joined(issuer, formatResumeMonth(item.date, lang));
      blocks.push({
        key: `c-${item.id}`,
        node: (
          <div style={{ marginTop: i ? Math.round(s.itemGap * 0.5) : 0 }}>
            <div style={s.itemTitle}>{item.name}</div>
            {meta ? <div style={s.meta}>{meta}</div> : null}
          </div>
        )
      });
    });
  }

  if (skills.length) {
    title("skills", t.skills);
    blocks.push({ key: "skills", node: <p style={s.body}>{skills.join(" · ")}</p> });
  }

  if (languages.length) {
    title("languages", t.languages);
    blocks.push({ key: "languages", node: <p style={s.body}>{languages.map((l) => joined(l.name, l.level)).join(" — ")}</p> });
  }
  return { blocks, style: s };
}

/** The CV as one continuous sheet (thumbnails, tests, places without pages). */
export function ResumeTemplate({ facts, templateId, highlight, density }: { facts: ResumeFacts; templateId: ResumeTemplateId; highlight?: ReadonlySet<string>; density?: Density }) {
  const { blocks, style } = resumeBlocks(facts, { templateId, highlight, density });
  const [t, r, b, l] = style.pad;
  return (
    <article data-resume-template={templateId} style={{ ...style.page, padding: `${t}px ${r}px ${b}px ${l}px`, background: "#fff", wordBreak: "break-word" }}>
      {blocks.map((block) => <div key={block.key}>{block.node}</div>)}
    </article>
  );
}

// ---- Paged viewer (R4g): A4 sheets, like a document editor -----------------

export const SHEET_W = 794; // 210 mm at 96 dpi
export const SHEET_H = 1123; // 297 mm

/**
 * Splits measured block heights into sheets. A block with keepWithNext moves
 * to the next sheet together with what follows it; a block taller than a
 * sheet gets a sheet of its own (never an endless loop).
 */
export function paginate(heights: number[], keep: boolean[], available: number): number[][] {
  const pages: number[][] = [[]];
  let used = 0;
  for (let i = 0; i < heights.length; i++) {
    let chain = heights[i];
    for (let j = i; keep[j] && j + 1 < heights.length; j++) chain += heights[j + 1];
    if (used > 0 && used + Math.min(chain, available) > available) {
      pages.push([]);
      used = 0;
    }
    pages[pages.length - 1].push(i);
    used += heights[i];
  }
  return pages;
}

export function ResumePages({
  facts,
  templateId,
  highlight,
  density = "normal",
  overlay,
  wrap,
  frozen,
  fit = true,
  onPages
}: {
  facts: ResumeFacts;
  templateId: ResumeTemplateId;
  highlight?: ReadonlySet<string>;
  density?: Density;
  /** Drawn on every sheet (the «Vista previa» watermark). */
  overlay?: ReactNode;
  wrap?: TemplateOptions["wrap"];
  /** While a text is being edited the sheets don't re-split (the caret would jump). */
  frozen?: boolean;
  /** Scale the sheets down to the available width (screen); false for print. */
  fit?: boolean;
  onPages?: (count: number) => void;
}) {
  const { blocks, style } = resumeBlocks(facts, { templateId, highlight, density, wrap });
  // The measuring copy has no editable fields (screen readers would hear every text twice).
  const measured = wrap ? resumeBlocks(facts, { templateId, highlight, density }).blocks : blocks;
  const [pt, pr, pb, pl] = style.pad;
  const measureRef = useRef<HTMLDivElement>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  // The split belongs to the block list it was measured for: after a bullet is
  // deleted the old indices point past the end (R4g bug: the page went blank).
  const [paged, setPaged] = useState<{ sig: string; pages: number[][] } | null>(null);
  const [width, setWidth] = useState(SHEET_W);
  const [fontsReady, setFontsReady] = useState(false);
  const signature = blocks.map((b) => b.key).join("|");

  useEffect(() => {
    let alive = true;
    const done = () => alive && setFontsReady(true);
    if (typeof document !== "undefined" && document.fonts?.ready) void document.fonts.ready.then(done, done);
    else done();
    return () => {
      alive = false;
    };
  }, []);

  const measure = useCallback(() => {
    const root = measureRef.current;
    if (!root) return;
    const kids = Array.from(root.children) as HTMLElement[];
    const end = root.scrollHeight;
    const heights = kids.map((el, i) => (i + 1 < kids.length ? kids[i + 1].offsetTop : end) - el.offsetTop);
    const next = paginate(heights, blocks.map((b) => Boolean(b.keepWithNext)), SHEET_H - pt - pb);
    setPaged((prev) => (prev && prev.sig === signature && JSON.stringify(prev.pages) === JSON.stringify(next) ? prev : { sig: signature, pages: next }));
  }, [signature, pt, pb]);

  useLayoutEffect(() => {
    if (!frozen) measure();
  });
  useEffect(() => {
    if (fontsReady && !frozen) measure();
  }, [fontsReady, frozen, measure]);
  const pages = paged && paged.sig === signature ? paged.pages : null;
  useEffect(() => {
    if (pages) onPages?.(pages.length);
  }, [pages, onPages]);

  useEffect(() => {
    if (!fit || !boxRef.current || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    ro.observe(boxRef.current);
    return () => ro.disconnect();
  }, [fit]);

  const scale = fit ? Math.min(1, width / SHEET_W) : 1;
  const sheets = pages ?? [blocks.map((_, i) => i)];
  const byIndex = new Map(blocks.map((b, i) => [i, b]));
  const gap = 16;
  return (
    <div ref={boxRef} data-resume-template={templateId} className="rs-pages" style={{ width: "100%" }}>
      {/* Hidden measuring copy: same width and text, never scaled, never printed. */}
      <div
        ref={measureRef}
        aria-hidden="true"
        className="rs-measure"
        style={{ ...style.page, position: "absolute", left: -20000, top: 0, width: SHEET_W - pl - pr, visibility: "hidden", wordBreak: "break-word" }}
      >
        {measured.map((block) => <div key={block.key}>{block.node}</div>)}
      </div>
      <div style={{ height: fit ? sheets.length * (SHEET_H + gap) * scale - gap * scale : undefined, width: fit ? SHEET_W * scale : undefined, margin: "0 auto" }}>
        <div style={fit ? { width: SHEET_W, transform: `scale(${scale})`, transformOrigin: "top left" } : undefined}>
          {sheets.map((idx, n) => (
            <div
              key={n}
              className="rs-sheet"
              style={{
                ...style.page,
                position: "relative",
                width: SHEET_W,
                height: SHEET_H,
                padding: `${pt}px ${pr}px ${pb}px ${pl}px`,
                boxSizing: "border-box",
                background: "#fff",
                overflow: "hidden",
                wordBreak: "break-word",
                marginBottom: n + 1 < sheets.length ? gap : 0,
                boxShadow: fit ? "0 1px 3px rgba(0,0,0,.18), 0 6px 20px rgba(0,0,0,.08)" : undefined
              }}
            >
              {idx.map((i) => {
                const block = byIndex.get(i);
                return block ? <div key={block.key}>{block.node}</div> : null;
              })}
              {overlay}
              {fit && sheets.length > 1 ? (
                <span aria-hidden="true" className="rs-sheet-no" style={{ position: "absolute", right: 14, bottom: 10, fontSize: 11, color: "#8a908b", fontFamily: "Arial, sans-serif" }}>
                  {n + 1} / {sheets.length}
                </span>
              ) : null}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
