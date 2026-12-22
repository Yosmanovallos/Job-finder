import { useState } from "react";

export const REPLY_MAX = 1000;

export interface ReplyRow {
  id: string;
  category: string;
  message: string;
  team_reply: string | null;
  has_account: boolean;
  is_public: boolean;
}

// The owner's reply to one report (POST /api/panel/feedback-reply). Only a
// report sent from a signed-in account can be read back (/cuenta «Mis
// mensajes»); without one there is nobody to show it to, so no form.
export function FeedbackReply({ token, row }: { token: string; row: ReplyRow }) {
  const [saved, setSaved] = useState(row.team_reply || "");
  const [draft, setDraft] = useState(row.team_reply || "");
  const [editing, setEditing] = useState(false);
  const [savedPublic, setSavedPublic] = useState(row.is_public);
  const [publicDraft, setPublicDraft] = useState(row.is_public);
  const [state, setState] = useState<"idle" | "saving" | "error">("idle");
  if (!row.has_account) {
    return <p className="mt-1 text-xs text-muted-foreground">Enviado sin cuenta: no hay a quién responderle.</p>;
  }
  const save = async () => {
    setState("saving");
    try {
      const res = await fetch("/api/panel/feedback-reply", {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({ id: row.id, reply: draft, public: publicDraft })
      });
      if (!res.ok) throw new Error(String(res.status));
      setSaved(draft.trim());
      setSavedPublic(publicDraft && draft.trim().length > 0 && row.message.length > 0);
      setEditing(false);
      setState("idle");
    } catch {
      setState("error");
    }
  };
  if (!editing) {
    return (
      <div className="mt-1.5">
        {saved && (
          <p className="whitespace-pre-wrap rounded-lg bg-muted px-3 py-2 text-xs text-foreground">
            <span className="font-semibold">Tu respuesta: </span>{saved}
          </p>
        )}
        {saved && (
          <p className="mt-1 text-[11px] text-muted-foreground">
            {savedPublic ? "Publicada en /opiniones, sin nombre." : "Privada: solo la ve la persona en su cuenta."}
          </p>
        )}
        <button type="button" onClick={() => setEditing(true)} className="mt-1 text-xs font-semibold text-primary hover:underline">
          {saved ? "Editar respuesta" : "Responder"}
        </button>
      </div>
    );
  }
  return (
    <div className="mt-1.5 space-y-1.5">
      <textarea
        value={draft}
        maxLength={REPLY_MAX}
        onChange={(e) => setDraft(e.target.value)}
        rows={3}
        className="w-full rounded-lg border border-border bg-white p-2 text-sm"
        aria-label="Respuesta al usuario"
        placeholder="La persona la verá en su cuenta, en «Mis mensajes»."
      />
      <div className="flex items-center gap-3 text-xs">
        <button type="button" disabled={state === "saving"} onClick={save} className="rounded-md bg-foreground px-3 py-1 font-semibold text-white disabled:opacity-50">
          {state === "saving" ? "Guardando…" : "Guardar respuesta"}
        </button>
        <button type="button" onClick={() => { setDraft(saved); setPublicDraft(savedPublic); setEditing(false); setState("idle"); }} className="text-muted-foreground hover:underline">Cancelar</button>
        <span className="text-muted-foreground">{draft.trim().length}/{REPLY_MAX}</span>
        {state === "error" && <span className="text-red-700">No se pudo guardar. Intenta de nuevo.</span>}
      </div>
      {row.message && row.category !== "api" ? (
        <label className="flex items-start gap-2 text-xs text-foreground">
          <input type="checkbox" checked={publicDraft} onChange={(e) => setPublicDraft(e.target.checked)} className="mt-0.5" />
          <span>Mostrar la pregunta y esta respuesta en /opiniones, sin nombre ni datos de la persona.</span>
        </label>
      ) : null}
      <p className="text-[11px] text-muted-foreground">Guardar la marca como resuelta. Dejarla vacía la quita, la saca de /opiniones y vuelve a pendiente.</p>
    </div>
  );
}
