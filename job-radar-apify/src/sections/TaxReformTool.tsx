import { useMemo, useState } from "react";
import { formatPesos } from "../lib/labor-values.js";
import { compareReform, type WorkerType, type YearResult } from "../lib/tax-reform-calculator.js";
import { REFORM_DEFAULT_PAY, TAX_REFORM_TOOL, formatChange, formatRate } from "../lib/tax-reform-content.js";
import { REFORM_STATUS, RULES_2026, RULES_2027, SOLIDARITY_CURRENT, SOLIDARITY_FROM_APRIL_2027 } from "../lib/tax-reform-values.js";
import { Choice, Field, MoneyInput, ToolPageFrame, formatTyped, parsePesos } from "./Tools.js";

// /herramientas/reforma-tributaria-2027. Like the other calculators, what is
// typed stays in this component: not sent, stored, logged or put in the URL.

const TYPES: Array<{ value: WorkerType; label: string }> = [
  { value: "empleado", label: "Empleado" },
  { value: "independiente", label: "Independiente" },
  { value: "integral", label: "Salario integral" }
];

const PAY_LABEL: Record<WorkerType, string> = {
  empleado: "¿Cuánto ganas al mes?",
  independiente: "¿Cuánto cobras al mes, sin IVA?",
  integral: "¿Cuál es tu salario integral?"
};

const QUICK_PAYS: Record<WorkerType, number[]> = {
  empleado: [3_000_000, 6_000_000, 10_000_000],
  independiente: [4_000_000, 8_000_000, 16_000_000],
  integral: [26_000_000, 35_000_000, 50_000_000]
};

const PARTS = [
  { key: "net", label: "Te queda", color: "#1fa37a" },
  { key: "contributions", label: "Salud y pensión", color: "#d4a537" },
  { key: "monthlyTax", label: "Renta", color: "#1d211e" }
] as const;

function YearBar({ year, tag, result }: { year: string; tag: string; result: YearResult }) {
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3">
        <p className="text-[15px] font-semibold">
          {year} <span className="font-normal text-[#5b605c]">{tag}</span>
        </p>
        <p className="font-heading text-[22px] md:text-[28px] font-bold tabular-nums">{formatPesos(result.net)}</p>
      </div>
      <div aria-hidden="true" className="mt-1.5 flex h-7 overflow-hidden rounded-lg border-2 border-foreground bg-white">
        {PARTS.map((part) => (
          <span key={part.key} className="h-full transition-[width] duration-300 motion-reduce:transition-none" style={{ width: `${(result[part.key] / result.pay) * 100}%`, backgroundColor: part.color }} />
        ))}
      </div>
    </div>
  );
}

function Calculator() {
  const [type, setType] = useState<WorkerType>("empleado");
  const [pay, setPay] = useState(formatTyped(String(REFORM_DEFAULT_PAY)));
  const [uvt, setUvt] = useState(formatTyped(String(RULES_2027.uvt)));
  const [minimumWage, setMinimumWage] = useState(formatTyped(String(RULES_2027.minimumWage)));
  const [solidarity, setSolidarity] = useState<"abril" | "actual">("abril");

  const result = useMemo(
    () =>
      compareReform(parsePesos(pay), type, {
        ...RULES_2027,
        uvt: parsePesos(uvt),
        minimumWage: parsePesos(minimumWage),
        solidarity: solidarity === "abril" ? SOLIDARITY_FROM_APRIL_2027 : SOLIDARITY_CURRENT
      }),
    [pay, type, uvt, minimumWage, solidarity]
  );
  const failed = "error" in result;

  const rows = failed
    ? []
    : ([
        ["Salud", result.current.health, result.reform.health, `${formatRate(result.current.healthRate)} → ${formatRate(result.reform.healthRate)}`],
        ["Pensión", result.current.pension, result.reform.pension, ""],
        ...(result.current.solidarity || result.reform.solidarity
          ? [["Fondo de solidaridad", result.current.solidarity, result.reform.solidarity, `${formatRate(result.current.solidarityRate)} → ${formatRate(result.reform.solidarityRate)}`]]
          : []),
        ["Renta del año ÷ 12", result.current.monthlyTax, result.reform.monthlyTax, `Al año: ${formatPesos(result.current.annualTax)} → ${formatPesos(result.reform.annualTax)}`]
      ] as Array<[string, number, number, string]>);

  return (
    <div className="grid grid-cols-1 items-start gap-6 md:gap-8 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)]">
      <form className="ink-card-sm md:ink-card space-y-5 rounded-2xl bg-white p-5 md:rounded-3xl md:p-8" onSubmit={(event) => event.preventDefault()} aria-label="Datos para comparar el sueldo">
        <Choice
          legend="¿Cómo trabajas?"
          value={type}
          options={TYPES}
          onChange={(value) => {
            setType(value);
            setPay(formatTyped(String(QUICK_PAYS[value][value === "integral" ? 0 : 1])));
          }}
        />
        <div>
          <Field label={PAY_LABEL[type]}>{(id) => <MoneyInput id={id} value={pay} onChange={setPay} />}</Field>
          <div className="mt-3 flex flex-wrap gap-2">
            {QUICK_PAYS[type].map((amount) => (
              <button
                key={amount}
                type="button"
                onClick={() => setPay(formatTyped(String(amount)))}
                className="min-h-[40px] rounded-full border-2 border-foreground/25 bg-white px-3 text-[14px] font-semibold tabular-nums hover:border-foreground"
              >
                {amount / 1_000_000} millones
              </button>
            ))}
          </div>
        </div>
        <details className="border-t border-foreground/15 pt-4">
          <summary className="cursor-pointer text-[14px] font-semibold underline underline-offset-4">Cambiar los valores de 2027</summary>
          <div className="mt-4 space-y-4">
            <Field label="UVT 2027">{(id) => <MoneyInput id={id} value={uvt} onChange={setUvt} />}</Field>
            <Field label="Salario mínimo 2027">{(id) => <MoneyInput id={id} value={minimumWage} onChange={setMinimumWage} />}</Field>
            <Choice legend="Fondo de solidaridad" value={solidarity} onChange={setSolidarity} options={[{ value: "abril", label: "Desde abril" }, { value: "actual", label: "Enero a marzo" }]} />
            <div className="flex flex-wrap gap-x-5 gap-y-2 text-[14px]">
              <button type="button" className="py-1 font-semibold underline underline-offset-4" onClick={() => { setUvt(formatTyped(String(RULES_2026.uvt))); setMinimumWage(formatTyped(String(RULES_2026.minimumWage))); }}>
                Usar los de 2026
              </button>
              <button type="button" className="py-1 font-semibold underline underline-offset-4" onClick={() => { setUvt(formatTyped(String(RULES_2027.uvt))); setMinimumWage(formatTyped(String(RULES_2027.minimumWage))); setSolidarity("abril"); }}>
                Restablecer
              </button>
            </div>
          </div>
        </details>
      </form>

      <div className="ink-card-sm md:ink-card rounded-2xl bg-[#eef7f2] p-5 md:rounded-3xl md:p-8">
        {failed ? (
          <p role="status" className="text-[16px] leading-relaxed text-[#7a2e12]">{result.error}</p>
        ) : (
          <>
            <div role="status">
              <p className="text-[16px] md:text-[18px] font-semibold">
                {result.monthlyChange < 0 ? "En 2027 recibirías menos cada mes" : result.monthlyChange > 0 ? "En 2027 recibirías más cada mes" : "En 2027 recibirías lo mismo"}
              </p>
              <p data-reform-change className={`mt-1 font-heading text-[40px] md:text-[60px] font-bold leading-none tracking-[-0.03em] tabular-nums ${result.monthlyChange < 0 ? "text-[#a3341b]" : "text-[#16704f]"}`}>
                {formatChange(result.monthlyChange)}
              </p>
              {result.annualChange !== 0 ? <p className="mt-2 text-[15px] text-[#3d413e]">En todo el año: {formatChange(result.annualChange)}</p> : null}
            </div>

            <div className="mt-6 space-y-4">
              <YearBar year="2026" tag="hoy" result={result.current} />
              <YearBar year="2027" tag="con la reforma" result={result.reform} />
              <ul aria-hidden="true" className="flex flex-wrap gap-x-4 gap-y-1 text-[13px]">
                {PARTS.map((part) => (
                  <li key={part.key} className="flex items-center gap-1.5">
                    <span className="h-3 w-3 rounded-sm border border-foreground" style={{ backgroundColor: part.color }} />
                    {part.label}
                  </li>
                ))}
              </ul>
            </div>

            <table className="mt-6 w-full border-collapse text-left text-[14px] md:text-[16px] tabular-nums">
              <thead>
                <tr className="border-b-2 border-foreground">
                  <th scope="col" className="py-2 pr-2 font-semibold">Cada mes</th>
                  <th scope="col" className="py-2 pr-2 text-right font-semibold">2026</th>
                  <th scope="col" className="py-2 text-right font-semibold">2027</th>
                </tr>
              </thead>
              <tbody>
                {rows.map(([label, before, after, detail]) => (
                  <tr key={label} className="border-b border-foreground/15">
                    <th scope="row" className="py-2.5 pr-2 font-semibold">
                      {label}
                      {detail ? <span className="block text-[12px] md:text-[13px] font-normal text-[#5b605c]">{detail}</span> : null}
                    </th>
                    <td className="py-2.5 pr-2 text-right align-top">{formatPesos(before)}</td>
                    <td className={`py-2.5 text-right align-top ${after > before ? "font-bold text-[#a3341b]" : ""}`}>{formatPesos(after)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {result.raisedToMinimum ? (
              <p className="mt-4 text-[14px] leading-snug">Para 2027 usamos {formatPesos(result.reform.pay)}, porque tu sueldo quedaría por debajo del mínimo legal de ese año.</p>
            ) : null}
          </>
        )}
        <a
          href={`https://wa.me/?text=${encodeURIComponent(`Calcula cómo cambia tu sueldo con la reforma tributaria 2027: https://buscotrabajo.co${TAX_REFORM_TOOL.path}`)}`}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-6 inline-flex min-h-[48px] items-center rounded-xl border-2 border-foreground bg-gold-2 px-5 font-bold text-[#2a1d06] no-underline"
        >
          Compartir por WhatsApp
        </a>
        <p className="mt-3 text-[13px] leading-snug text-[#5b605c]">{TAX_REFORM_TOOL.introduction[1]}</p>
      </div>
    </div>
  );
}

export default function TaxReformToolPage() {
  return (
    <ToolPageFrame
      tool={TAX_REFORM_TOOL}
      status={<p className="inline-block rounded-xl border-2 border-foreground bg-[#fdf1d3] px-3.5 py-2 text-[14px] md:text-[15px] font-semibold text-foreground">{REFORM_STATUS.short}.</p>}
    >
      <Calculator />
    </ToolPageFrame>
  );
}
