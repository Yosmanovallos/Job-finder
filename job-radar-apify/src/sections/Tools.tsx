import { Fragment, useId, useMemo, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { usePageMeta } from "../lib/use-page-meta.js";
import { ContentCta, ContentSection, PageHero } from "../components/ContentPage.js";
import { DirectAnswerBlock } from "../components/DirectAnswerBlock.js";
import RelatedGuides from "../components/RelatedGuides.js";
import {
  computeLiquidation,
  computeNetSalary,
  computePrimaServicios,
  nextColombiaHoliday,
  type ContractType,
  parseIsoDate,
  type SalaryType,
  type Termination
} from "../lib/labor-calculators.js";
import { COLOMBIA_HOLIDAYS_2027, LABOR_SOURCES, LABOR_VALUES, LABOR_VALUES_BY_YEAR, LABOR_VALUES_YEAR, formatPesos, isLaborYear, type LaborYear } from "../lib/labor-values.js";
import {
  HOLIDAYS_2027_TOOL,
  LIQUIDATION_TOOL,
  NET_SALARY_TOOL,
  PRIMA_TOOL,
  TOOLS_INDEX,
  TOOL_PAGES,
  TOOLS_PRIVACY_NOTE,
  type ToolPage
} from "../lib/tools-content.js";

// /herramientas and its calculators (adsense-readiness F5, ADS-060). The
// explanation is the same text the server put in the raw HTML
// (tools-content.ts). The numbers live only in this component's state:
// nothing is sent, stored, logged or put in the URL.

export const inputClass =
  "mt-1.5 block w-full rounded-xl border-2 border-foreground bg-white px-3.5 py-3 text-[16px] text-foreground focus:outline-none focus:ring-4 focus:ring-primary/30";
const labelClass = "block text-[14px] md:text-[15px] font-semibold text-foreground";
const hintClass = "mt-1 text-[13px] leading-snug text-[#5b605c]";

export function parsePesos(value: string): number {
  const digits = value.replace(/\D/g, "");
  return digits ? Number(digits) : Number.NaN;
}

export function formatTyped(value: string): string {
  const digits = value.replace(/\D/g, "").replace(/^0+(?=\d)/, "").slice(0, 12);
  return digits.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
}

export function Field({ label, hint, children }: { label: string; hint?: string; children: (id: string) => ReactNode }) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className={labelClass}>
        {label}
      </label>
      {children(id)}
      {hint ? <p className={hintClass}>{hint}</p> : null}
    </div>
  );
}

export function MoneyInput({ value, onChange, id }: { value: string; onChange: (value: string) => void; id: string }) {
  return (
    <div className="relative">
      <span aria-hidden="true" className="pointer-events-none absolute left-3.5 top-1/2 mt-[3px] -translate-y-1/2 font-semibold text-[#5b605c]">
        $
      </span>
      <input
        id={id}
        type="text"
        inputMode="numeric"
        autoComplete="off"
        value={value}
        onChange={(event) => onChange(formatTyped(event.target.value))}
        className={`${inputClass} pl-7`}
      />
    </div>
  );
}

export function Choice<T extends string>({ legend, value, options, onChange }: { legend: string; value: T; options: Array<{ value: T; label: string }>; onChange: (value: T) => void }) {
  const name = useId();
  return (
    <fieldset>
      <legend className={labelClass}>{legend}</legend>
      <div className="mt-1.5 flex flex-wrap gap-2">
        {options.map((option) => (
          <label
            key={option.value}
            className={`cursor-pointer rounded-full border-2 border-foreground px-3.5 py-2 text-[14px] font-semibold ${value === option.value ? "bg-foreground text-white" : "bg-white text-foreground"}`}
          >
            <input type="radio" name={name} value={option.value} checked={value === option.value} onChange={() => onChange(option.value)} className="sr-only" />
            {option.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function YearChoice({ value, onChange }: { value: LaborYear; onChange: (value: LaborYear) => void }) {
  return (
    <Choice
      legend="Año"
      value={value === 2027 ? "2027" : "2026"}
      onChange={(next) => onChange(next === "2027" ? 2027 : 2026)}
      options={[{ value: "2027", label: "2027" }, { value: "2026", label: "2026" }]}
    />
  );
}

/** Year and salary together: a salary left at one year's minimum follows the year. */
function useYearAndSalary() {
  const [year, setYearState] = useState<LaborYear>(2027);
  const [salary, setSalary] = useState(formatTyped(String(LABOR_VALUES_BY_YEAR[2027].minimumWage)));
  const setYear = (next: LaborYear) => {
    if (parsePesos(salary) === LABOR_VALUES_BY_YEAR[year].minimumWage) setSalary(formatTyped(String(LABOR_VALUES_BY_YEAR[next].minimumWage)));
    setYearState(next);
  };
  return { year, setYear, salary, setSalary };
}

export function Checkbox({ checked, onChange, label, hint }: { checked: boolean; onChange: (value: boolean) => void; label: string; hint?: string }) {
  const id = useId();
  return (
    <div className="flex items-start gap-3">
      <input id={id} type="checkbox" checked={checked} onChange={(event) => onChange(event.target.checked)} className="mt-1 h-5 w-5 shrink-0 accent-[#16704f]" />
      <div>
        <label htmlFor={id} className={labelClass}>
          {label}
        </label>
        {hint ? <p className={hintClass}>{hint}</p> : null}
      </div>
    </div>
  );
}

export function ResultRow({ label, amount, formula, emphasis = false, negative = false }: { label: string; amount: number; formula?: string; emphasis?: boolean; negative?: boolean }) {
  return (
    <div className={`py-3 ${emphasis ? "" : "border-b border-foreground/15"}`}>
      <div className="flex items-baseline justify-between gap-3">
        <dt className={emphasis ? "font-heading font-bold text-[18px] md:text-[20px]" : "text-[15px] font-semibold"}>{label}</dt>
        <dd className={`shrink-0 tabular-nums ${emphasis ? "font-heading font-bold text-[24px] md:text-[30px]" : "text-[16px] font-semibold"}`}>
          {negative && amount > 0 ? "−" : ""}
          {formatPesos(amount)}
        </dd>
      </div>
      {formula ? <p className="mt-1 font-mono text-[12px] md:text-[13px] text-[#5b605c] break-words">{formula}</p> : null}
    </div>
  );
}

export function ResultPanel({ children, error, year = LABOR_VALUES_YEAR }: { children?: ReactNode; error?: string; year?: LaborYear }) {
  return (
    <div aria-live="polite" className="ink-card-sm rounded-2xl bg-[#eef7f2] p-5 md:p-7">
      <p className="font-mono text-xs font-semibold uppercase tracking-wider text-[#16704f]">Resultado estimado · valores {year}</p>
      {error ? <p className="mt-3 text-[15px] leading-relaxed text-[#7a2e12]">{error}</p> : children}
      <p className="mt-4 text-[13px] leading-snug text-[#5b605c]">{TOOLS_PRIVACY_NOTE}</p>
    </div>
  );
}

export function SourceNote({ keys, year = LABOR_VALUES_YEAR }: { keys: Array<keyof typeof LABOR_SOURCES>; year?: LaborYear }) {
  return (
    <p className="mt-3 text-[13px] leading-snug text-[#3d413e]">
      Norma aplicada:{" "}
      {keys.map((key, index) => (
        <span key={key}>
          {index > 0 ? "; " : ""}
          <a href={LABOR_SOURCES[key].url} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">
            {LABOR_SOURCES[key].label.split(",")[0]}
          </a>
        </span>
      ))}
      . Salario mínimo {formatPesos(LABOR_VALUES_BY_YEAR[year].minimumWage)} y auxilio de transporte {formatPesos(LABOR_VALUES_BY_YEAR[year].transportAllowance)}, vigentes en {year}.
    </p>
  );
}

const YEAR_SOURCES: Record<LaborYear, Array<keyof typeof LABOR_SOURCES>> = {
  2026: ["minimumWage", "transportAllowance"],
  2027: ["minimumWage2027", "transportAllowance2027"]
};

function LiquidationCalculator() {
  const [salary, setSalary] = useState(formatTyped(String(LABOR_VALUES.minimumWage)));
  const [salaryType, setSalaryType] = useState<SalaryType>("ordinario");
  const [transport, setTransport] = useState(true);
  const [contractType, setContractType] = useState<ContractType>("indefinido");
  const [startDate, setStartDate] = useState(`${LABOR_VALUES_YEAR}-01-01`);
  const [endDate, setEndDate] = useState(`${LABOR_VALUES_YEAR}-06-30`);
  const [agreedEndDate, setAgreedEndDate] = useState(`${LABOR_VALUES_YEAR}-12-31`);
  const [remainingObra, setRemainingObra] = useState("0");
  const [termination, setTermination] = useState<Termination>("renuncia");
  const [taken, setTaken] = useState("0");
  const endYear = parseIsoDate(endDate)?.y ?? LABOR_VALUES_YEAR;
  const year: LaborYear = isLaborYear(endYear) ? endYear : LABOR_VALUES_YEAR;
  // A salary left at one year's minimum follows the year of the end date.
  const changeEndDate = (value: string) => {
    const next = parseIsoDate(value)?.y ?? 0;
    if (isLaborYear(next) && parsePesos(salary) === LABOR_VALUES_BY_YEAR[year].minimumWage) setSalary(formatTyped(String(LABOR_VALUES_BY_YEAR[next].minimumWage)));
    setEndDate(value);
  };

  const result = useMemo(
    () =>
      computeLiquidation({
        salary: parsePesos(salary),
        salaryType,
        transportAllowance: transport,
        contractType,
        startDate,
        endDate,
        termination,
        vacationDaysTaken: taken.trim() === "" ? 0 : Number(taken.replace(",", ".")),
        agreedEndDate: contractType === "fijo" ? agreedEndDate : undefined,
        remainingDaysObra: contractType === "obra" ? (remainingObra.trim() === "" ? 0 : Number(remainingObra)) : undefined
      }),
    [salary, salaryType, transport, contractType, startDate, endDate, agreedEndDate, remainingObra, termination, taken]
  );

  const terminationOptions: Array<{ value: Termination; label: string }> = [
    { value: "renuncia", label: "Renuncié" },
    { value: "despido_sin_justa_causa", label: "Me despidieron sin justa causa" },
    { value: "justa_causa", label: "Despido con justa causa" },
    ...(contractType === "fijo" ? [{ value: "vencimiento" as Termination, label: "Se cumplió el plazo" }] : [])
  ];

  return (
    <div className="grid grid-cols-1 gap-6 md:gap-8 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]">
      <form className="ink-card-sm md:ink-card rounded-2xl md:rounded-3xl bg-white p-5 md:p-8 space-y-5" onSubmit={(event) => event.preventDefault()} aria-label="Datos de la liquidación">
        <Field label="Salario mensual" hint="El último salario, sin auxilio de transporte.">
          {(id) => <MoneyInput id={id} value={salary} onChange={setSalary} />}
        </Field>
        <Choice legend="Tipo de salario" value={salaryType} onChange={setSalaryType} options={[{ value: "ordinario", label: "Ordinario" }, { value: "integral", label: "Integral" }]} />
        {salaryType === "ordinario" ? (
          <Checkbox
            checked={transport}
            onChange={setTransport}
            label="Recibo auxilio de transporte"
            hint={`Solo aplica si ganas hasta ${formatPesos(2 * LABOR_VALUES_BY_YEAR[year].minimumWage)}. Desmárcalo si haces teletrabajo o el empleador te da el transporte.`}
          />
        ) : null}
        <Choice
          legend="Tipo de contrato"
          value={contractType}
          onChange={(value) => {
            setContractType(value);
            if (value !== "fijo" && termination === "vencimiento") setTermination("renuncia");
          }}
          options={[
            { value: "indefinido", label: "Indefinido" },
            { value: "fijo", label: "Término fijo" },
            { value: "obra", label: "Obra o labor" }
          ]}
        />
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <Field label="Fecha de inicio">{(id) => <input id={id} type="date" value={startDate} onChange={(event) => setStartDate(event.target.value)} className={inputClass} />}</Field>
          <Field label="Fecha de terminación" hint="En 2026 o 2027. Usamos los valores de ese año.">
            {(id) => <input id={id} type="date" value={endDate} min={`${LABOR_VALUES_YEAR}-01-01`} max="2027-12-31" onChange={(event) => changeEndDate(event.target.value)} className={inputClass} />}
          </Field>
        </div>
        <Choice legend="¿Cómo terminó el contrato?" value={termination} onChange={setTermination} options={terminationOptions} />
        {contractType === "fijo" && termination === "despido_sin_justa_causa" ? (
          <Field label="Fecha de terminación pactada en el contrato" hint="Se usa para contar los días que faltaban.">
            {(id) => <input id={id} type="date" value={agreedEndDate} onChange={(event) => setAgreedEndDate(event.target.value)} className={inputClass} />}
          </Field>
        ) : null}
        {contractType === "obra" && termination === "despido_sin_justa_causa" ? (
          <Field label="Días que faltaban para terminar la obra" hint="Si no lo sabes, deja 0: la ley garantiza al menos 15 días.">
            {(id) => <input id={id} type="number" min={0} inputMode="numeric" value={remainingObra} onChange={(event) => setRemainingObra(event.target.value)} className={inputClass} />}
          </Field>
        ) : null}
        <Field label="Días de vacaciones que ya disfrutaste" hint="En todo el contrato. Escribe 0 si no tomaste ninguno.">
          {(id) => <input id={id} type="number" min={0} step="0.5" inputMode="decimal" value={taken} onChange={(event) => setTaken(event.target.value)} className={inputClass} />}
        </Field>
      </form>

      <ResultPanel year={year} error={"error" in result ? result.error : undefined}>
        {"error" in result ? null : (
          <>
            <p className="mt-2 text-[14px] text-[#3d413e]">
              {result.days.total} días trabajados
              {result.prestacionesBase ? ` · base de prima y cesantías ${formatPesos(result.prestacionesBase)}${result.transportApplied ? " (con auxilio)" : ""}` : ""}
            </p>
            <dl className="mt-2">
              {result.lines.map((line) => (
                <ResultRow key={line.key} label={line.label} amount={line.amount} formula={line.formula} />
              ))}
              {result.indemnization ? (
                <ResultRow label="Indemnización por despido sin justa causa" amount={result.indemnization.amount} formula={result.indemnization.formula} />
              ) : null}
              <ResultRow label="Total estimado" amount={result.total} emphasis />
            </dl>
            {result.notes.length ? (
              <ul className="mt-2 list-disc space-y-1.5 pl-5 text-[14px] leading-snug text-[#3d413e]">
                {result.notes.map((note) => (
                  <li key={note}>{note}</li>
                ))}
              </ul>
            ) : null}
            <p className="mt-3 text-[13px] leading-snug text-[#3d413e]">Suma también el salario de los días trabajados que aún no te hayan pagado.</p>
            <SourceNote year={year} keys={["laborCode", "severanceInterest", "proportionalVacation", ...YEAR_SOURCES[year]]} />
          </>
        )}
      </ResultPanel>
    </div>
  );
}

function NetSalaryCalculator() {
  const { year, setYear, salary, setSalary } = useYearAndSalary();
  const [salaryType, setSalaryType] = useState<SalaryType>("ordinario");
  const [transport, setTransport] = useState(true);
  const result = useMemo(() => computeNetSalary({ salary: parsePesos(salary), salaryType, transportAllowance: transport, year }), [salary, salaryType, transport, year]);

  return (
    <div className="grid grid-cols-1 gap-6 md:gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <form className="ink-card-sm md:ink-card rounded-2xl md:rounded-3xl bg-white p-5 md:p-8 space-y-5" onSubmit={(event) => event.preventDefault()} aria-label="Datos del salario">
        <YearChoice value={year} onChange={setYear} />
        <Field label="Salario mensual" hint="Lo que dice tu contrato, sin auxilio de transporte.">
          {(id) => <MoneyInput id={id} value={salary} onChange={setSalary} />}
        </Field>
        <Choice legend="Tipo de salario" value={salaryType} onChange={setSalaryType} options={[{ value: "ordinario", label: "Ordinario" }, { value: "integral", label: "Integral" }]} />
        {salaryType === "ordinario" ? (
          <Checkbox
            checked={transport}
            onChange={setTransport}
            label="Recibo auxilio de transporte"
            hint={`Solo aplica si ganas hasta ${formatPesos(2 * LABOR_VALUES_BY_YEAR[year].minimumWage)}. Desmárcalo si haces teletrabajo o el empleador te da el transporte.`}
          />
        ) : null}
      </form>
      <ResultPanel year={year} error={"error" in result ? result.error : undefined}>
        {"error" in result ? null : (
          <>
            <p className="mt-2 text-[14px] text-[#3d413e]">
              Base de cotización {formatPesos(result.ibc)} ({result.ibcInWages.toLocaleString("es-CO", { maximumFractionDigits: 2 })} salarios mínimos)
            </p>
            <dl className="mt-2">
              <ResultRow label="Salario" amount={parsePesos(salary)} />
              <ResultRow label="Salud (4 %)" amount={result.health} negative />
              <ResultRow label="Pensión (4 %)" amount={result.pension} negative />
              <ResultRow
                label={`Fondo de solidaridad pensional (${(result.solidarityRate * 100).toLocaleString("es-CO", { maximumFractionDigits: 1 })} %)`}
                amount={result.solidarity}
                negative
              />
              {result.transport ? <ResultRow label="Auxilio de transporte" amount={result.transport} /> : null}
              <ResultRow label="Neto antes de retención en la fuente" amount={result.net} emphasis />
            </dl>
            <p className="mt-2 text-[13px] leading-snug text-[#3d413e]">No incluye la retención en la fuente ni descuentos como libranzas o aportes voluntarios.</p>
            <SourceNote year={year} keys={["health", "pensionRate", "pension", ...YEAR_SOURCES[year]]} />
          </>
        )}
      </ResultPanel>
    </div>
  );
}

const MONTH_LABELS: ReadonlyArray<{ value: number; label: string }> = [
  { value: 0, label: "Todos los meses" },
  { value: 1, label: "Enero" },
  { value: 3, label: "Marzo" },
  { value: 5, label: "Mayo" },
  { value: 6, label: "Junio" },
  { value: 7, label: "Julio" },
  { value: 8, label: "Agosto" },
  { value: 10, label: "Octubre" },
  { value: 11, label: "Noviembre" },
  { value: 12, label: "Diciembre" }
];

function PrimaServiciosCalculator() {
  const { year, setYear, salary, setSalary } = useYearAndSalary();
  const [salaryType, setSalaryType] = useState<SalaryType>("ordinario");
  const [transport, setTransport] = useState(true);
  const [daysWorked, setDaysWorked] = useState("180");

  const result = useMemo(
    () =>
      computePrimaServicios({
        salary: parsePesos(salary),
        salaryType,
        transportAllowance: transport,
        daysWorked: daysWorked.trim() === "" ? 0 : Number(daysWorked),
        year
      }),
    [salary, salaryType, transport, daysWorked, year]
  );

  return (
    <div className="grid grid-cols-1 gap-6 md:gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <form className="ink-card-sm md:ink-card rounded-2xl md:rounded-3xl bg-white p-5 md:p-8 space-y-5" onSubmit={(event) => event.preventDefault()} aria-label="Datos de la prima de servicios">
        <YearChoice value={year} onChange={setYear} />
        <Field label="Salario mensual" hint="El salario base mensual, sin auxilio de transporte.">
          {(id) => <MoneyInput id={id} value={salary} onChange={setSalary} />}
        </Field>
        <Choice legend="Tipo de salario" value={salaryType} onChange={setSalaryType} options={[{ value: "ordinario", label: "Ordinario" }, { value: "integral", label: "Integral" }]} />
        {salaryType === "ordinario" ? (
          <Checkbox
            checked={transport}
            onChange={setTransport}
            label="Recibo auxilio de transporte"
            hint={`Solo aplica si ganas hasta ${formatPesos(2 * LABOR_VALUES_BY_YEAR[year].minimumWage)}. Desmárcalo si haces teletrabajo o el empleador te da el transporte.`}
          />
        ) : null}
        <Field label="Días trabajados en el semestre" hint="Semestre completo = 180 días (6 meses de 30 días, CST art. 306).">
          {(id) => (
            <input
              id={id}
              type="number"
              min={1}
              max={180}
              inputMode="numeric"
              value={daysWorked}
              onChange={(event) => setDaysWorked(event.target.value)}
              className={inputClass}
            />
          )}
        </Field>
      </form>
      <ResultPanel year={year} error={"error" in result ? result.error : undefined}>
        {"error" in result ? null : (
          <>
            <p className="mt-2 text-[14px] text-[#3d413e]">
              Base de liquidación {formatPesos(result.base)} ({result.daysWorked} días en el semestre)
            </p>
            <dl className="mt-2">
              <ResultRow label="Salario mensual" amount={parsePesos(salary)} />
              {result.transport ? <ResultRow label="Auxilio de transporte" amount={result.transport} /> : null}
              <ResultRow label="Prima de servicios estimada" amount={result.amount} formula={result.formula} emphasis />
            </dl>
            <p className="mt-2 text-[13px] leading-snug text-[#3d413e]">Se paga sin descuentos de salud ni pensión, a más tardar el 30 de junio y el 20 de diciembre.</p>
            <SourceNote year={year} keys={["laborCode", "laborReform", ...YEAR_SOURCES[year]]} />
          </>
        )}
      </ResultPanel>
    </div>
  );
}

function FestivosColombia2027View() {
  const [selectedMonth, setSelectedMonth] = useState(0);
  const [onlyBridges, setOnlyBridges] = useState(false);
  const upcoming = useMemo(() => {
    const todayIso = new Date().toISOString().slice(0, 10);
    return nextColombiaHoliday(todayIso);
  }, []);
  const filtered = useMemo(
    () =>
      COLOMBIA_HOLIDAYS_2027.filter(
        (holiday) => (selectedMonth === 0 || holiday.month === selectedMonth) && (!onlyBridges || holiday.isMondayBridge)
      ),
    [selectedMonth, onlyBridges]
  );
  const bridgeCount = COLOMBIA_HOLIDAYS_2027.filter((holiday) => holiday.isMondayBridge).length;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <div className="ink-card-sm rounded-2xl bg-[#fdf1d3] p-5">
          <p className="font-mono text-xs font-semibold uppercase tracking-wider text-[#5b605c]">Total oficial 2027</p>
          <p className="mt-1 font-heading font-bold text-[28px]">{COLOMBIA_HOLIDAYS_2027.length} festivos</p>
          <p className="mt-1 text-[13px] text-[#3d413e]">18 de Ley 51 de 1983 + 1 nuevo por Ley 2578 de 2026.</p>
        </div>
        <div className="ink-card-sm rounded-2xl bg-[#eef7f2] p-5">
          <p className="font-mono text-xs font-semibold uppercase tracking-wider text-[#16704f]">Puentes festivos</p>
          <p className="mt-1 font-heading font-bold text-[28px]">{bridgeCount} lunes</p>
          <p className="mt-1 text-[13px] text-[#3d413e]">Incluye el nuevo puente del 12 de julio (Virgen de Chiquinquirá).</p>
        </div>
        <div className="ink-card-sm rounded-2xl bg-[#e3f1fb] p-5">
          <p className="font-mono text-xs font-semibold uppercase tracking-wider text-[#3d413e]">Próximo festivo 2027</p>
          {upcoming ? (
            <>
              <p className="mt-1 font-heading font-bold text-[20px] leading-snug">{upcoming.holiday.displayDate} · {upcoming.holiday.weekday}</p>
              <p className="mt-1 text-[13px] text-[#3d413e]">{upcoming.holiday.name} (en {upcoming.daysRemaining} días).</p>
            </>
          ) : (
            <p className="mt-1 text-[14px] text-[#3d413e]">Todos los festivos de 2027 figuran en el calendario abajo.</p>
          )}
        </div>
      </div>

      <div className="ink-card-sm md:ink-card rounded-2xl md:rounded-3xl bg-white p-5 md:p-8 space-y-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="sm:w-64">
            <Field label="Filtrar por mes">
              {(id) => (
                <select
                  id={id}
                  value={selectedMonth}
                  onChange={(event) => setSelectedMonth(Number(event.target.value))}
                  className={inputClass}
                >
                  {MONTH_LABELS.map((month) => (
                    <option key={month.value} value={month.value}>
                      {month.label}
                    </option>
                  ))}
                </select>
              )}
            </Field>
          </div>
          <Checkbox
            checked={onlyBridges}
            onChange={setOnlyBridges}
            label="Mostrar solo lunes festivos (puentes)"
          />
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-[15px]">
            <thead>
              <tr className="border-b-2 border-foreground text-[13px] uppercase tracking-wide text-[#5b605c]">
                <th className="py-3 pr-4">Fecha</th>
                <th className="py-3 pr-4">Día</th>
                <th className="py-3 pr-4">Festivo</th>
                <th className="py-3">Norma</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((holiday) => (
                <tr key={holiday.isoDate} className="border-b border-foreground/15">
                  <td className="py-3 pr-4 font-semibold whitespace-nowrap">{holiday.displayDate}</td>
                  <td className="py-3 pr-4 whitespace-nowrap">
                    <span className={holiday.isMondayBridge ? "inline-flex rounded-full bg-[#eef7f2] px-2.5 py-0.5 text-[13px] font-semibold text-[#16704f]" : ""}>
                      {holiday.weekday}
                    </span>
                  </td>
                  <td className="py-3 pr-4">{holiday.name}</td>
                  <td className="py-3 text-[13px] text-[#5b605c]">{holiday.rule}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {filtered.length === 0 ? <p className="py-4 text-[14px] text-[#5b605c]">No hay festivos para el filtro seleccionado en ese mes.</p> : null}
        </div>
      </div>
    </div>
  );
}

type ToolSection = ToolPage["sections"][number];

function SectionBody({ section }: { section: ToolSection }) {
  return (
    <>
      <div className="mt-3 space-y-3.5 text-[16px] md:text-[18px] leading-relaxed text-[#2b2f2c]">
        {section.paragraphs.map((paragraph) => (
          <p key={paragraph}>{paragraph}</p>
        ))}
      </div>
      {section.table ? (
        <div className="ink-card-sm mt-5 overflow-x-auto rounded-2xl bg-white" role="region" aria-label={section.heading} tabIndex={0}>
          <table className={`w-full border-collapse text-left md:text-[16px] tabular-nums ${section.table.headers.length > 3 ? "text-[12px] tracking-tight" : "text-[13px]"}`}>
            <thead>
              <tr className="border-b-2 border-foreground bg-[#eef7f2]">
                {section.table.headers.map((header) => (
                  <th key={header} scope="col" className="px-1.5 first:pl-3 py-3 md:px-5 md:first:pl-5 font-heading font-bold align-bottom">{header}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {section.table.rows.map((row) => (
                <tr key={row[0]} className="border-b border-foreground/15 last:border-b-0">
                  {row.map((cell, index) =>
                    index === 0 ? (
                      <th key={index} scope="row" className="pl-3 pr-1.5 py-3 md:px-5 font-semibold">{cell}</th>
                    ) : (
                      <td key={index} className={`px-1.5 py-3 md:px-5 ${/^([−+]?\$[\d.]+|Sin cambio)$/.test(cell) ? "whitespace-nowrap" : ""}`}>{cell}</td>
                    )
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
      {section.links?.length ? (
        <ul className="mt-4 space-y-2 text-[15px] leading-snug">
          {section.links.map((link) => (
            <li key={link.href}>
              {link.href.startsWith("/") ? (
                <Link to={link.href} className="font-semibold text-foreground underline decoration-foreground/30 underline-offset-4 break-words">
                  {link.label}
                </Link>
              ) : (
                <a href={link.href} target="_blank" rel="noopener noreferrer" className="font-semibold text-foreground underline decoration-foreground/30 underline-offset-4 break-words">
                  {link.label}
                </a>
              )}
            </li>
          ))}
        </ul>
      ) : null}
    </>
  );
}

function ToolExplanation({ tool }: { tool: ToolPage }) {
  const folded = tool.collapsedSections ?? [];
  const h2 = "font-heading font-bold text-[24px] md:text-[32px] leading-tight tracking-[-0.02em] text-foreground";
  return (
    <div className="max-w-[820px] space-y-10 md:space-y-12">
      {tool.sections.filter((section) => !folded.includes(section.heading)).map((section) => (
        <section key={section.heading}>
          <h2 className={h2}>{section.heading}</h2>
          <SectionBody section={section} />
        </section>
      ))}
      <section>
        <h2 className={h2}>Preguntas frecuentes</h2>
        <dl className="mt-4 space-y-5">
          {tool.faqs.map((item) => (
            <div key={item.question} className="border-b border-foreground/15 pb-4">
              <dt className="font-heading font-bold text-[18px] md:text-[20px] text-foreground">{item.question}</dt>
              <dd className="mt-1.5 text-[16px] md:text-[17px] leading-relaxed text-[#2b2f2c]">{item.answer}</dd>
            </div>
          ))}
        </dl>
      </section>
      {folded.length ? (
        <div className="space-y-4">
          {tool.sections.filter((section) => folded.includes(section.heading)).map((section) => (
            <details key={section.heading} className="ink-card-sm rounded-2xl bg-white p-4 md:p-6">
              <summary className="cursor-pointer">
                <h2 className="inline font-heading font-bold text-[18px] md:text-[22px] text-foreground">{section.heading}</h2>
              </summary>
              <SectionBody section={section} />
            </details>
          ))}
        </div>
      ) : null}
    </div>
  );
}

/** `status` replaces the disclaimer under the H1; the disclaimer then goes below the calculator. */
export function ToolPageFrame({ tool, status, children }: { tool: ToolPage; status?: ReactNode; children: ReactNode }) {
  usePageMeta({ title: tool.title, description: tool.description });
  const [lead, , disclaimer] = tool.introduction;
  const others = TOOL_PAGES.filter((item) => item.slug !== tool.slug);
  return (
    <div className="bg-white">
      <PageHero eyebrow="Herramienta" heading={tool.heading}>
        <p>{lead}</p>
        {status ?? <p className="text-[14px] md:text-[15px]">{disclaimer}</p>}
      </PageHero>
      <section className={`max-w-[1240px] w-full mx-auto px-4 md:px-6 pb-4 md:pb-8 ${status ? "relative -mt-6 md:-mt-14" : ""}`}>
        <nav aria-label="Ruta" className="mb-5 text-sm">
          <Link to="/herramientas" className="font-semibold underline underline-offset-4">
            ← Todas las herramientas
          </Link>
        </nav>
        <div className="mb-8 max-w-[820px] text-[16px] leading-relaxed text-[#2b2f2c] [&_h2]:font-heading [&_h2]:text-[24px] [&_h2]:font-bold [&_h2]:text-foreground [&_p]:mt-3 [&_table]:mt-4 [&_table]:w-full [&_th]:py-1 [&_th]:pr-4 [&_th]:text-left [&_th]:font-semibold [&_td]:py-1">
          <DirectAnswerBlock answer={tool.directAnswer} />
        </div>
        {children}
        {status ? <p className="mt-6 max-w-[820px] text-[14px] leading-snug text-[#5b605c]">{disclaimer}</p> : null}
      </section>
      <ContentSection>
        <ToolExplanation tool={tool} />
        <RelatedGuides className="ink-card-sm mt-12 max-w-[820px] rounded-2xl bg-white p-5 md:p-7" />
        <p className="mt-10 max-w-[820px] text-[16px] leading-relaxed">
          Otras herramientas:{" "}
          {others.map((item, index) => (
            <Fragment key={item.slug}>
              {index > 0 ? " · " : ""}
              <Link to={item.path} className="font-semibold underline underline-offset-4">
                {item.name}
              </Link>
            </Fragment>
          ))}
        </p>
      </ContentSection>
      <ContentCta />
    </div>
  );
}

export function LiquidationToolPage() {
  return (
    <ToolPageFrame tool={LIQUIDATION_TOOL}>
      <LiquidationCalculator />
    </ToolPageFrame>
  );
}

export function NetSalaryToolPage() {
  return (
    <ToolPageFrame tool={NET_SALARY_TOOL}>
      <NetSalaryCalculator />
    </ToolPageFrame>
  );
}

export function PrimaToolPage() {
  return (
    <ToolPageFrame tool={PRIMA_TOOL}>
      <PrimaServiciosCalculator />
    </ToolPageFrame>
  );
}

export function Festivos2027ToolPage() {
  return (
    <ToolPageFrame tool={HOLIDAYS_2027_TOOL}>
      <FestivosColombia2027View />
    </ToolPageFrame>
  );
}

const TOOL_CARD_COLORS = ["#fdf1d3", "#e3f1fb", "#eef7f2", "#fdf1d3"] as const;

export function ToolsIndex() {
  usePageMeta({ title: TOOLS_INDEX.title, description: TOOLS_INDEX.description });
  return (
    <div className="bg-white">
      <PageHero eyebrow="Herramientas" heading={TOOLS_INDEX.heading}>
        {TOOLS_INDEX.introduction.map((paragraph) => (
          <p key={paragraph}>{paragraph}</p>
        ))}
      </PageHero>
      <ContentSection>
        <ul className="grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-6">
          {TOOL_PAGES.map((tool, index) => (
            <li key={tool.slug} className="ink-card-sm md:ink-card rounded-2xl md:rounded-3xl p-5 md:p-8" style={{ backgroundColor: TOOL_CARD_COLORS[index % TOOL_CARD_COLORS.length] }}>
              <h2 className="font-heading font-bold text-[22px] md:text-[28px] leading-tight">
                <Link to={tool.path} className="text-foreground no-underline hover:underline">
                  {tool.name}
                </Link>
              </h2>
              <p className="mt-2 text-[15px] md:text-[16px] leading-relaxed text-[#3d413e]">{tool.summary}</p>
              <Link
                to={tool.path}
                className="mt-5 inline-flex h-[48px] items-center rounded-xl border-2 border-foreground bg-white px-5 font-bold text-foreground no-underline"
              >
                {tool.ctaLabel}
              </Link>
            </li>
          ))}
        </ul>
      </ContentSection>
      <ContentCta />
    </div>
  );
}
