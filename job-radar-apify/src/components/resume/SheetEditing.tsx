import { useCallback, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import type { ResumeEdit } from "../../lib/resume-tailor/edits.js";
import type { EditTarget, TemplateOptions } from "./ResumeTemplate.js";

// R4g — editing ON the sheet (owner: «que se pueda editar, quitar, reescribir,
// mover, estilo I love PDF»). Texts are edited where they are; a bullet has
// small tools on hover/focus: up, down, ✨ (AI, only inside an adaptation),
// delete. The CV stays structured data (ATS and Word keep reading it), so there
// is no free positioning of words on the page.

function EditableText({
  text,
  label,
  multiline,
  onCommit,
  onEditing,
  children
}: {
  text: string;
  label: string;
  multiline?: boolean;
  onCommit: (value: string) => void;
  onEditing: (on: boolean) => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const keyDown = (e: KeyboardEvent<HTMLSpanElement>) => {
    if (e.key === "Escape") {
      if (ref.current) ref.current.innerText = text;
      ref.current?.blur();
    } else if (e.key === "Enter" && (!multiline || !e.shiftKey)) {
      e.preventDefault();
      ref.current?.blur();
    }
  };
  return (
    <span
      ref={ref}
      className="rs-editable"
      contentEditable
      suppressContentEditableWarning
      role="textbox"
      aria-label={label}
      aria-multiline={multiline || undefined}
      spellCheck
      onFocus={() => onEditing(true)}
      onBlur={() => {
        onEditing(false);
        const value = ref.current?.innerText ?? text;
        if (value.trim() !== text.trim()) onCommit(value);
      }}
      onKeyDown={keyDown}
    >
      {children}
    </span>
  );
}

const LABELS: Record<EditTarget["kind"], string> = {
  name: "Nombre",
  headline: "Título",
  summary: "Perfil",
  role: "Cargo",
  company: "Empresa",
  bullet: "Viñeta"
};

/**
 * The `wrap` for ResumePages plus `frozen` (true while a text has the caret, so
 * the sheets don't re-split under the person's fingers).
 */
export function useSheetEditing({
  onEdit,
  onAi
}: {
  onEdit: (edit: ResumeEdit) => void;
  /** ✨ for a bullet; absent outside an adaptation (no vacancy to aim at). */
  onAi?: (bullet: { experienceId: string; text: string }) => Promise<void>;
}): { wrap: NonNullable<TemplateOptions["wrap"]>; frozen: boolean; busy: string | null } {
  const [frozen, setFrozen] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const keep = (e: { preventDefault: () => void }) => e.preventDefault(); // a tool click must not blur first

  const wrap = useCallback<NonNullable<TemplateOptions["wrap"]>>(
    (target, text, node) => {
      const commit = (value: string) => {
        switch (target.kind) {
          case "name":
            return onEdit({ type: "field", field: "fullName", text: value });
          case "headline":
          case "summary":
            return onEdit({ type: "field", field: target.kind, text: value });
          case "role":
          case "company":
            return onEdit({ type: "item", field: target.kind, experienceId: target.experienceId, text: value });
          case "bullet":
            return onEdit({ type: "bullet", experienceId: target.experienceId, from: text, text: value });
        }
      };
      const editable = (
        // Remount when the text changes outside (undo, AI): React never fights the DOM the person typed in.
        <EditableText key={text} text={text} label={LABELS[target.kind]} multiline={target.kind === "summary"} onCommit={commit} onEditing={setFrozen}>
          {node}
        </EditableText>
      );
      if (target.kind !== "bullet") return editable;
      const id = `${target.experienceId}:${text}`;
      const DRAG = "application/x-rs-bullet";
      return (
        <span
          // Drop a dragged bullet here: it goes before this one (any job).
          onDragOver={(e) => {
            if (e.dataTransfer.types.includes(DRAG)) {
              e.preventDefault();
              e.currentTarget.classList.add("rs-drop-before");
            }
          }}
          onDragLeave={(e) => e.currentTarget.classList.remove("rs-drop-before")}
          onDrop={(e) => {
            e.currentTarget.classList.remove("rs-drop-before");
            const raw = e.dataTransfer.getData(DRAG);
            if (!raw) return;
            e.preventDefault();
            const from = JSON.parse(raw) as { experienceId: string; text: string };
            if (from.experienceId === target.experienceId && from.text === text) return;
            onEdit({ type: "place", experienceId: from.experienceId, bullet: from.text, toExperienceId: target.experienceId, toIndex: target.index });
          }}
        >
          {editable}
          <span className="rs-tools" contentEditable={false} aria-label="Acciones de la viñeta">
            <button type="button" title="Subir" aria-label="Subir viñeta" disabled={target.index === 0} onMouseDown={keep} onClick={() => onEdit({ type: "move", experienceId: target.experienceId, bullet: text, dir: -1 })}>↑</button>
            <button type="button" title="Bajar" aria-label="Bajar viñeta" disabled={target.index === target.count - 1} onMouseDown={keep} onClick={() => onEdit({ type: "move", experienceId: target.experienceId, bullet: text, dir: 1 })}>↓</button>
            {onAi ? (
              <button
                type="button"
                title="Mejorar con IA (sin inventar)"
                aria-label="Mejorar viñeta con IA"
                disabled={busy !== null}
                onMouseDown={keep}
                onClick={async () => {
                  setBusy(id);
                  try {
                    await onAi({ experienceId: target.experienceId, text });
                  } finally {
                    setBusy(null);
                  }
                }}
              >
                {busy === id ? "…" : "✨"}
              </button>
            ) : null}
            <button type="button" title="Quitar" aria-label="Quitar viñeta" onMouseDown={keep} onClick={() => onEdit({ type: "bullet", experienceId: target.experienceId, from: text, text: "" })}>✕</button>
            <span
              className="rs-drag"
              draggable
              title="Arrastra para moverla a otro lugar u otro trabajo"
              aria-label="Arrastrar viñeta"
              onDragStart={(e) => {
                e.dataTransfer.setData(DRAG, JSON.stringify({ experienceId: target.experienceId, text }));
                e.dataTransfer.effectAllowed = "move";
              }}
            >
              ⠿
            </span>
          </span>
        </span>
      );
    },
    [onEdit, onAi, busy]
  );
  return { wrap, frozen, busy };
}
