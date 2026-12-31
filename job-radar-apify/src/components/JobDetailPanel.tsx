import React from "react";
import { decodeSpanishEntities } from "../lib/spanish-entities.js";
import { Link } from "react-router-dom";
import { ArrowUpRight, Search, Share2 } from "lucide-react";
import { Job } from "../sources/types.js";
import { getSourceColor } from "../lib/source-colors.js";
import { getJobModalityLabel } from "../lib/job-filters.js";
import { extractTechnologies } from "../lib/extract-technologies.js";
import { buildCompanyPath, buildJobPath, officialCareersLink, officialEmployerSource } from "../lib/job-seo.js";
import type { FeedbackLinkState } from "../lib/site-feedback.js";
import { isPlaceholderEmployer } from "../lib/company-key.js";
import { buildLocationLabel } from "../countries/index.js";
import { useAuth } from "../auth/auth-provider.js";
import { jobAnalyticsParams, trackEvent } from "../lib/analytics.js";
import { Button } from "./ui/button.js";
import { Badge } from "./ui/badge.js";
import { ReputationBadges, ReputationEntryProps } from "./ReputationBadges.js";
import { buildJobWhatsAppHref } from "../lib/job-share.js";
import { jobDateLabel } from "../lib/job-date-label.js";
import { isAvailabilityUnverified } from "../lib/job-availability.js";
import { JobMarkButtons } from "./JobMarkButtons.js";

export interface JobDetailPanelProps {
  job:
    | (Job & {
        alsoIn?: string[];
        isSaved?: boolean;
        isApplied?: boolean;
        salary?: string;
        reputation?: ReputationEntryProps[];
        // Poblados hoy solo para un subconjunto pequeño de vacantes (las
        // fuentes cuya respuesta original ya trae el dato — ver
        // job-repository.ts's getJobs()) — la mayoría siguen sin esto,
        // así que cada campo es opcional a propósito y cada sección de
        // abajo solo renderiza cuando el dato realmente existe.
        description?: string;
        requirements?: string[];
        technologies?: string[];
        employmentType?: string;
        applicantCount?: number;
      })
    | null;
  onSaveToggle?: (jobId: string) => void;
  onAppliedToggle?: (jobId: string) => void;
  onApplyClick?: (job: NonNullable<JobDetailPanelProps["job"]>) => void;
  // Dashboard context ("CO"/"VE") — see JobCard.tsx's identical prop for why
  // this, not job.country, decides the company link's prefix.
  country?: string;
  // This panel is shared between Dashboard.tsx (a side pane next to a list
  // of other jobs — must never be an <h1>, or the page would have several)
  // and JobLanding.tsx (the dedicated /empleos/:id page, where the job
  // title IS the page's one real heading). Defaults to "h2" — the
  // pre-existing tag, unchanged for the Dashboard case — so only
  // JobLanding.tsx needs to opt in.
  headingLevel?: "h1" | "h2";
  // "ink": the dashboard's homepage-style card. /empleos/:id (JobLanding)
  // keeps the default look until its own redesign phase.
  variant?: "default" | "ink";
}

const MODALITY_VARIANT: Record<string, "remote" | "hybrid" | "default" | "primary" | "outline"> = {
  Remoto: "remote",
  Híbrido: "hybrid",
  Presencial: "default",
  "Freelance · proyecto remoto": "primary",
  "Sin especificar": "outline"
};

function initialFor(job: { company?: string; source?: string }): string {
  const source = (job.company || job.source || "?").trim();
  return source.charAt(0).toUpperCase() || "?";
}

// Right-hand pane of the desktop split-pane dashboard — shows everything we
// actually know about the selected job. Descripción/Requisitos/Habilidades/
// Tipo de empleo/Postulantes only render when the underlying field is
// present — most sources still don't return them (see job-repository.ts's
// getJobs()), so most jobs still fall back to the plain infoBlock. The
// footer note below still points to the source site as the place the full
// posting (and its application form) actually lives.
export const JobDetailPanel: React.FC<JobDetailPanelProps> = ({
  job,
  onSaveToggle,
  onAppliedToggle,
  onApplyClick,
  country,
  headingLevel = "h2",
  variant = "default"
}) => {
  const { isAuthenticated } = useAuth();
  const TitleTag = headingLevel;

  if (!job) {
    return (
      <div className={`hidden lg:flex h-full min-h-[400px] flex-col items-center justify-center text-center p-8 ${variant === "ink" ? "rounded-2xl border-2 border-foreground bg-green-soft" : "rounded-lg border border-border bg-card"}`}>
        <Search className="h-8 w-8 text-ink-faint mb-3" />
        <p className="text-sm text-muted-foreground">
          Selecciona una vacante de la lista para ver el detalle.
        </p>
      </div>
    );
  }

  const otherSources =
    job.alsoIn ||
    (Array.isArray(job.sources)
      ? job.sources.filter((s: string) => s !== job.source)
      : []);
  const modality = getJobModalityLabel(job);
  const sourceColor = getSourceColor(job.source);
  // Bug real encontrado 2026-08-12 (reporte directo del usuario, "Desarrollador
  // De Software AI First"): job.technologies es el campo `skills` que cada
  // fuente arma a su manera — en Magneto resultó ser una lista genérica de
  // CATEGORÍAS ("Desarrollo de software", "Arquitectura de software") que no
  // coincidía con NINGUNA tecnología concreta mencionada en la descripción
  // real (Node.js, Python, TypeScript, Cursor...), aunque sí venía poblado.
  // extractTechnologies() solo devuelve nombres del catálogo que aparecen
  // literalmente, palabra completa, en description/requirements — por
  // construcción SIEMPRE coincide con lo que la vacante realmente dice, así
  // que ahora es la fuente primaria; job.technologies (el campo crudo de la
  // fuente) solo se usa si el extractor no encontró nada ahí.
  const extractedTechnologies = extractTechnologies(
    [job.description, ...(job.requirements || [])].filter(Boolean).join("\n")
  );
  const technologies =
    extractedTechnologies.length > 0 ? extractedTechnologies : job.technologies || [];
  const officialSource = officialEmployerSource(job);
  const careers = officialCareersLink(job);

  // Reused as-is in both layouts below: standalone near the bottom of the
  // panel when there's no description (today's default for every real
  // job), or as the right column next to Habilidades once a source starts
  // populating job.description.
  const infoBlock = (
    <div className="space-y-3 text-sm">
      <div className="flex justify-between gap-4">
        <span className="text-muted-foreground">Fuente</span>
        {officialSource ? (
          // Same fact and link as the server-rendered page (buildJobPageBody).
          <span data-official-source className="text-foreground text-right">
            <a href={officialSource.href} target="_blank" rel="nofollow noopener" className="underline hover:text-primary">
              {officialSource.label}
            </a>
          </span>
        ) : (
          <span className="text-foreground text-right">{job.source}</span>
        )}
      </div>
      <div className="flex justify-between gap-4">
        <span className="text-muted-foreground">{isAvailabilityUnverified(job.source) ? "Fecha según fuente" : "Publicada"}</span>
        <span className="text-foreground text-right">
          {jobDateLabel(job)}
        </span>
      </div>
      {otherSources.length > 0 && (
        <div className="flex justify-between gap-4">
          <span className="text-muted-foreground">También en</span>
          <span className="text-foreground text-right">{otherSources.join(", ")}</span>
        </div>
      )}
      {typeof job.applicantCount === "number" && (
        <div className="flex justify-between gap-4">
          <span className="text-muted-foreground">Postulantes</span>
          <span className="text-foreground text-right">{job.applicantCount}</span>
        </div>
      )}
    </div>
  );

  const surface = headingLevel === "h1" ? "job_page" : "dashboard_detail";
  const trackOutboundApply = () => {
    trackEvent("outbound_apply", jobAnalyticsParams(job, surface));
  };
  const trackShare = () => {
    trackEvent("share", { ...jobAnalyticsParams(job, surface), method: "whatsapp" });
  };

  return (
    <div className={variant === "ink" ? "rounded-2xl border-2 border-foreground bg-white overflow-hidden shadow-[5px_5px_0_hsl(var(--foreground))]" : "hud-corners rounded-lg border border-border bg-card overflow-hidden"}>
      <div className="h-1.5 bg-gradient-to-r from-green-soft via-primary to-gold-2" />

      <div className="p-6">
        <div className="flex items-start justify-between gap-4 mb-4">
          <div className="flex items-start gap-3 min-w-0">
            <div className="shrink-0 w-11 h-11 rounded-lg bg-gradient-to-br from-gold-1 to-gold-2 text-gold-ink font-heading font-semibold text-lg flex items-center justify-center">
              {initialFor(job)}
            </div>
            <div className="min-w-0">
              <TitleTag className="font-heading font-semibold text-lg text-foreground leading-snug">
                {job.title}
              </TitleTag>
              <p className="text-sm text-foreground/80">
                {job.company && !isPlaceholderEmployer(job.company) ? (
                  // Every real company resolves — see JobCard.tsx's
                  // identical link for the reasoning.
                  <Link
                    to={buildCompanyPath(job.company, country)}
                    className="hover:underline hover:text-primary"
                  >
                    {job.company}
                  </Link>
                ) : (
                  job.company || "Confidencial"
                )}
                <span className="text-muted-foreground"> · {buildLocationLabel(job, country)}</span>
              </p>
            </div>
          </div>

        </div>

        {/* Labeled, under the title instead of two bare icons next to it. */}
        <JobMarkButtons
          className="mb-4"
          saved={!!job.isSaved}
          applied={!!job.isApplied}
          onSave={() => onSaveToggle?.(job.jobId)}
          onApplied={() => onAppliedToggle?.(job.jobId)}
        />

        <div className="flex flex-wrap items-center gap-1.5 mb-5">
          {modality && <Badge variant={MODALITY_VARIANT[modality]}>{modality}</Badge>}
          {job.employmentType && <Badge>{job.employmentType}</Badge>}
          {job.salary && <Badge>{job.salary}</Badge>}
          <Badge style={{ background: sourceColor.bg, color: sourceColor.text }}>
            {job.source}
          </Badge>
          {(job.dateText || job.publishedAt) && <Badge variant="outline">{jobDateLabel(job)}</Badge>}
        </div>

        {isAuthenticated ? (
          <Button asChild size="lg" className="w-full mb-5 font-mono">
            <a href={job.url} target="_blank" rel="noopener noreferrer" onClick={trackOutboundApply}>
              Aplicar en {job.source} <ArrowUpRight className="h-4 w-4" />
            </a>
          </Button>
        ) : (
          <Button type="button" size="lg" className="w-full mb-5 font-mono" onClick={() => onApplyClick?.(job)}>
            Aplicar en {job.source} <ArrowUpRight className="h-4 w-4" />
          </Button>
        )}
        {isAvailabilityUnverified(job.source) && (
          <p className="text-xs text-muted-foreground -mt-3 mb-5">
            La fecha no confirma que siga abierta. Podrás comprobar su disponibilidad en Computrabajo al aplicar.
          </p>
        )}

        <Button asChild variant="outline" size="lg" className="w-full mb-5 border-2 border-foreground">
          <a href={buildJobWhatsAppHref(job)} target="_blank" rel="nofollow noopener noreferrer" onClick={trackShare}>
            <Share2 className="h-4 w-4" aria-hidden="true" /> Compartir por WhatsApp
          </a>
        </Button>

        <div className="ticket-seam mb-5" />

        {job.description ? (
          <div className="grid sm:grid-cols-2 gap-x-6 gap-y-5 mb-5">
            <div className="min-w-0">
              <h3 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase mb-2">
                Descripción
              </h3>
              <p className="text-sm text-foreground/90 whitespace-pre-line">{decodeSpanishEntities(job.description)}</p>

              {job.requirements && job.requirements.length > 0 && (
                <>
                  <h3 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase mt-4 mb-2">
                    Requisitos
                  </h3>
                  <ul className="list-disc list-outside pl-4 space-y-1 text-sm text-foreground/90">
                    {job.requirements.map((requirement, i) => (
                      <li key={i}>{decodeSpanishEntities(requirement)}</li>
                    ))}
                  </ul>
                </>
              )}
            </div>

            <div className="min-w-0 space-y-5">
              {technologies.length > 0 && (
                <div>
                  <h3 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase mb-2">
                    Habilidades
                  </h3>
                  <div className="flex flex-wrap gap-1.5">
                    {technologies.map((tech) => (
                      <Badge key={tech} variant="outline">
                        {tech}
                      </Badge>
                    ))}
                  </div>
                </div>
              )}
              {infoBlock}
            </div>
          </div>
        ) : (
          infoBlock
        )}

        {job.reputation && job.reputation.length > 0 && (
          <div className="mt-5">
            <ReputationBadges entries={job.reputation} />
          </div>
        )}

        {careers && (
          <p data-official-careers className="text-sm mt-5">
            <a href={careers.href} target="_blank" rel="nofollow noopener" className="font-semibold underline hover:text-primary">
              {careers.label}
            </a>
          </p>
        )}

        <p className="text-xs text-muted-foreground mt-5">
          {job.description
            ? `La postulación se hace en ${job.source === "Portal oficial" ? `el portal oficial de ${job.company || "la empresa"}` : job.source} — el botón de arriba te lleva directo a la oferta original.`
            : `La fuente no publicó una descripción que podamos mostrar; el detalle completo y la postulación están en ${job.source === "Portal oficial" ? `el portal oficial de ${job.company || "la empresa"}` : job.source}.`}
        </p>
        <p data-report-job className="text-xs text-muted-foreground mt-2">
          ¿La oferta ya cerró, parece falsa o pide dinero?{" "}
          <Link
            to="/opiniones"
            state={{ feedback: { kind: "problem", category: "sospechosa", pagePath: buildJobPath(job) } } satisfies FeedbackLinkState}
            className="font-semibold underline hover:text-primary"
          >
            Reportar esta vacante
          </Link>
        </p>
      </div>
    </div>
  );
};
