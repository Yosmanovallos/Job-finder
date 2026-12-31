import { memo, useEffect, useState } from "react";
import type { Laid, TextOp } from "../document/layout.js";

const W = 612;
const H = 792;
const loaded = new Map<string, Promise<unknown>>();
/** Las mismas letras del PDF, solo cuando hacen falta. */
export function useFonts(laid: Laid | null): boolean {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    if (!laid) return;
    let live = true;
    const keys = [...new Set(laid.blocks.flatMap((b) => b.ops.map((o) => o.font)))];
    void Promise.all(keys.map((key) => {
      if (!loaded.has(key)) {
        const face = new FontFace(`cv-${key}`, `url(/fonts/cv/${key}.woff)`);
        loaded.set(key, face.load().then((f) => document.fonts.add(f)).catch(() => undefined));
      }
      return loaded.get(key);
    })).then(() => live && setReady(true));
    return () => {
      live = false;
    };
  }, [laid]);
  return ready;
}

const line = (o: TextOp, i: number) => <text key={i} x={o.x} y={o.y} fontSize={o.size} fill={o.color} fontFamily={`cv-${o.font}, sans-serif`} textLength={o.t.length > 3 ? o.w : undefined}>{o.t}</text>;

/** Una hoja carta con las posiciones exactas del PDF. Con `onPiece`, cada texto se puede tocar. */
export const Page = memo(function Page({ laid, page, onPiece, label }: { laid: Laid; page: number; onPiece?: (id: string) => void; label?: string }) {
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="cvs-page block w-full bg-white" role={onPiece ? "group" : "img"} aria-label={label ?? `Hoja ${page + 1} de ${laid.pages}`}>
      <rect width={W} height={H} fill="#fff" />
      {laid.shapes.filter((s) => s.page === page).map((s, i) => (s.kind === "rect" ? <rect key={i} x={s.x} y={s.y} width={s.w} height={s.h} fill={s.color} /> : <circle key={i} cx={s.x} cy={s.y} r={s.r} fill={s.color} />))}
      {laid.blocks.map((b, i) => {
        const ops = b.ops.filter((o) => o.page === page);
        if (!ops.length) return null;
        if (!onPiece || !b.id || /^[ecj]\d/.test(b.id)) return <g key={i}>{ops.map(line)}</g>;
        const x = Math.min(...ops.map((o) => o.x)) - 3;
        const y = Math.min(...ops.map((o) => o.y - o.size)) - 1;
        const w = Math.max(...ops.map((o) => o.x + o.w)) + 3 - x;
        const h = Math.max(...ops.map((o) => o.y + o.size * 0.35)) + 1 - y;
        const open = () => onPiece(b.id!);
        return (
          <g key={i} className="cvs-piece" role="button" tabIndex={0} aria-label={`Ver o editar: ${ops.map((o) => o.t).join(" ")}`} onClick={open} onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), open())}>
            <rect x={x} y={y} width={w} height={h} rx={2} />
            {ops.map(line)}
          </g>
        );
      })}
    </svg>
  );
});
