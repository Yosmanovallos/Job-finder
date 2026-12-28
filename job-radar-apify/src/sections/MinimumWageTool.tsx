import { useMemo, useState } from "react";
import { computeMinimumWagePay } from "../lib/labor-calculators.js";
import type { LaborYear } from "../lib/labor-values.js";
import { MINIMUM_WAGE_TOOL } from "../lib/minimum-wage-content.js";
import { Checkbox, Field, ResultPanel, ResultRow, SourceNote, ToolPageFrame, YearChoice, inputClass } from "./Tools.js";

// /herramientas/salario-minimo-2027. What is typed stays in this component.
function Calculator() {
  const [year, setYear] = useState<LaborYear>(2027);
  const [days, setDays] = useState("30");
  const [transport, setTransport] = useState(true);
  const result = useMemo(
    () => computeMinimumWagePay({ days: days.trim() === "" ? 0 : Number(days), transportAllowance: transport, year }),
    [days, transport, year]
  );

  return (
    <div className="grid grid-cols-1 gap-6 md:gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <form className="ink-card-sm md:ink-card rounded-2xl md:rounded-3xl bg-white p-5 md:p-8 space-y-5" onSubmit={(event) => event.preventDefault()} aria-label="Datos del salario mínimo">
        <YearChoice value={year} onChange={setYear} />
        <Field label="Días trabajados en el mes" hint="Mes completo = 30. Si entraste a mitad de mes, escribe tus días.">
          {(id) => <input id={id} type="number" min={1} max={30} inputMode="numeric" value={days} onChange={(event) => setDays(event.target.value)} className={inputClass} />}
        </Field>
        <Checkbox checked={transport} onChange={setTransport} label="Recibo auxilio de transporte" hint="Desmárcalo si haces teletrabajo o el empleador te da el transporte." />
      </form>
      <ResultPanel year={year} error={"error" in result ? result.error : undefined}>
        {"error" in result ? null : (
          <>
            <dl className="mt-2">
              <ResultRow label={result.days === 30 ? "Salario mínimo" : `Salario de ${result.days} ${result.days === 1 ? "día" : "días"}`} amount={result.salary} />
              {result.transport ? <ResultRow label="Auxilio de transporte" amount={result.transport} /> : null}
              <ResultRow label="Salud (4 %)" amount={result.health} negative />
              <ResultRow label="Pensión (4 %)" amount={result.pension} negative />
              <ResultRow label="Te llega" amount={result.net} emphasis />
            </dl>
            <SourceNote year={year} keys={year === 2027 ? ["minimumWage2027", "transportAllowance2027", "health", "pension"] : ["minimumWage", "transportAllowance", "health", "pension"]} />
          </>
        )}
      </ResultPanel>
    </div>
  );
}

export default function MinimumWageToolPage() {
  return (
    <ToolPageFrame
      tool={MINIMUM_WAGE_TOOL}
      status={<p className="inline-block rounded-xl border-2 border-foreground bg-[#fdf1d3] px-3.5 py-2 text-[14px] md:text-[15px] font-semibold text-foreground">Oficial: Decretos 1985 y 1986 del 23 de diciembre de 2026.</p>}
    >
      <Calculator />
    </ToolPageFrame>
  );
}
