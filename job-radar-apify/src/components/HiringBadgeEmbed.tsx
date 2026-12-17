import { useState } from "react";
import { buildHiringBadgeEmbed, HIRING_BADGE_HEIGHT, HIRING_BADGE_WIDTH } from "../lib/hiring-badge.js";

export default function HiringBadgeEmbed({
  companyName,
  country,
  activeJobs
}: {
  companyName: string;
  country: "CO" | "VE";
  activeJobs: number;
}) {
  const embed = buildHiringBadgeEmbed({ companyName, country, activeJobs });
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(embed.html);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };

  return (
    <section className="max-w-[1240px] w-full mx-auto px-4 md:px-6 pb-4">
      <details className="ink-card-sm rounded-2xl bg-[#fbfaf6] p-4 md:p-5">
        <summary className="cursor-pointer font-heading font-bold text-lg md:text-xl tracking-[-0.02em]">
          Insignia para tu sitio web
        </summary>
        <p className="mt-3 text-sm md:text-base leading-relaxed text-[#3d413e]">
          Muestra en tu sitio que {companyName} está contratando en BuscoTrabajo.co. El código enlaza a la página de la empresa.
        </p>
        <p className="mt-4">
          <img
            src={embed.imagePath}
            alt={embed.alt}
            width={HIRING_BADGE_WIDTH}
            height={HIRING_BADGE_HEIGHT}
          />
        </p>
        <label htmlFor="hiring-badge-snippet" className="mt-4 block text-sm font-semibold">
          Código para copiar
        </label>
        <textarea
          id="hiring-badge-snippet"
          readOnly
          rows={3}
          value={embed.html}
          className="mt-1 w-full rounded-xl border-2 border-foreground bg-white p-3 font-mono text-xs leading-relaxed"
          onFocus={(event) => event.currentTarget.select()}
        />
        <button
          type="button"
          onClick={() => void copy()}
          className="mt-3 rounded-xl border-2 border-foreground bg-white px-3.5 py-1.5 text-sm font-semibold"
        >
          {copied ? "Copiado" : "Copiar código"}
        </button>
        <p className="sr-only" aria-live="polite">
          {copied ? "Código copiado" : ""}
        </p>
      </details>
    </section>
  );
}
