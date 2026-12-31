import { useEffect, useRef, type ReactNode } from "react";
import { X } from "lucide-react";

/** Ventana del navegador: atrapa el foco, cierra con Esc y devuelve el foco al salir. */
export function Dialog({ label, onClose, full, children }: { label: string; onClose: () => void; full?: boolean; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current!;
    const back = document.activeElement as HTMLElement | null;
    if (!el.open) el.showModal();
    document.documentElement.style.overflow = "hidden";
    return () => {
      document.documentElement.style.overflow = "";
      el.close();
      back?.focus?.({ preventScroll: true });
    };
  }, []);
  return (
    <dialog
      ref={ref} aria-label={label} className={`cvs cvs-dialog text-foreground ${full ? "h-dvh w-screen" : "cvs-sheet"}`}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      {full ? children : (
        <div className="max-h-[88dvh] overflow-y-auto rounded-t-2xl border-2 border-foreground bg-card px-5 pb-[calc(1.5rem+env(safe-area-inset-bottom))] pt-4 sm:rounded-xl">
          <div className="mb-3 flex items-start justify-between gap-3">
            <h2 className="pt-1.5 text-[20px] font-bold leading-tight">{label}</h2>
            <button type="button" onClick={onClose} aria-label="Cerrar" className="-mr-2 grid h-11 w-11 shrink-0 place-items-center rounded-full hover:bg-muted"><X size={20} aria-hidden="true" /></button>
          </div>
          {children}
        </div>
      )}
    </dialog>
  );
}

export const primary = "ink-card-sm ink-lift inline-flex min-h-[52px] items-center justify-center gap-2 rounded-lg bg-primary px-5 text-[16px] font-bold text-primary-foreground disabled:bg-muted disabled:text-foreground disabled:shadow-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-foreground";
export const secondary = "inline-flex min-h-[52px] items-center justify-center gap-2 rounded-lg border-2 border-foreground bg-card px-4 text-[15px] font-bold hover:bg-muted disabled:opacity-60 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground";
export const quiet = "inline-flex min-h-11 items-center gap-1.5 text-[14px] font-semibold text-muted-foreground underline underline-offset-4 hover:text-foreground";
export const field = "w-full rounded-lg border-2 border-foreground bg-card px-3.5 py-3 text-[16px] placeholder:text-muted-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary";
export function Notice({ children, tone = "stop" }: { children: ReactNode; tone?: "stop" | "ok" }) {
  return <p role={tone === "stop" ? "alert" : "status"} className={`mt-2.5 border-l-4 py-1 pl-3 text-[14px] leading-snug ${tone === "stop" ? "border-destructive" : "border-primary"}`}>{children}</p>;
}
