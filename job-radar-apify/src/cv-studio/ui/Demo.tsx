import { useEffect, useState } from "react";
import type { Trace } from "../../cv-tailor/pipeline.js";
import { Written } from "./Paper.js";

// Un ejemplo inventado, con la misma hoja que verá la persona.
const LINES: { was: string; now: string; term: string }[] = [
  { was: "sacar los pedidos de los clientes con la lista, 80 al dia", now: "Alisté unos 80 pedidos diarios con la lista (picking)", term: "picking" },
  { was: "recibir la mercancia y revisar contra la factura", now: "Hice la verificación de mercancía contra la factura", term: "verificación de mercancía" },
  { was: "cargue y descargue de camiones", now: "Apoyé el cargue y descargue de camiones", term: "cargue y descargue" }
];
const trace = (l: (typeof LINES)[number], i: number): Trace => ({ id: `x${i}`, text: l.now, terms: [l.term], from: [{ line: i, text: l.was }], how: "adapted" });

export function Demo() {
  const [n, setN] = useState(0);
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return setN(LINES.length);
    const t = window.setInterval(() => !document.hidden && setN((v) => (v >= LINES.length + 2 ? 0 : v + 1)), 2100);
    return () => window.clearInterval(t);
  }, []);
  return (
    <figure className="mx-auto mt-14 w-full max-w-[520px] lg:mt-0" aria-label="Ejemplo: tres líneas de un CV de bodega reescritas con las palabras de la vacante">
      <div aria-hidden="true">
        <div className="mb-3 flex flex-wrap gap-2">{LINES.map((l, i) => <span key={l.term} className="cvs-need rounded-md px-2.5 py-1 text-[13px] font-semibold" data-state={i < n ? "yes" : "new"}>{l.term}</span>)}</div>
        <div className="ink-card min-h-[300px] rounded-md bg-card px-6 py-6 sm:px-8 sm:py-8">
          <p className="font-heading text-[20px] font-bold leading-tight">Auxiliar de bodega</p>
          <p className="text-[13px] text-muted-foreground">Distribuciones El Ejemplo, 2020 a 2023</p>
          <div className="mt-4 space-y-3">
            {LINES.map((l, i) => (i < n
              ? <p key={i} className="relative pl-3.5 text-[16px] leading-snug before:absolute before:left-0 before:top-[0.55em] before:h-[5px] before:w-[5px] before:bg-foreground"><Written t={trace(l, i)} fresh={i === n - 1} /></p>
              : <p key={i} className="cvs-raw text-[15px] leading-snug">{l.was}</p>))}
          </div>
        </div>
      </div>
      <figcaption className="mt-4 text-[13px] text-muted-foreground">Ejemplo con una persona inventada.</figcaption>
    </figure>
  );
}
