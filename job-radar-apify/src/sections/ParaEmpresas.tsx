import { useEffect, useState, type FormEvent } from "react";
import { ROUTE_META } from "../lib/page-meta.js";
import { TINTS } from "../lib/brand-tints.js";
import { CONTACT_EMAIL } from "../lib/agent-readiness.js";
import { PARTNER_DOCS_PATH } from "../config.js";
import { trackEvent } from "../lib/analytics.js";
import {
  EMPLOYERS_API_HEADING,
  EMPLOYERS_CONTACT_SUBJECT,
  EMPLOYERS_PATH,
  EMPLOYERS_SECTIONS,
  LEAD_INTERESTS,
  LEAD_LIMITS,
  employersContactParagraph
} from "../lib/employers-page.js";
import { ContentSection, InkPanel, PageHero, PillLink, SectionHeading } from "../components/ContentPage.js";

// /para-empresas (B2B M3). Text from employers-page.ts, the same module the
// server HTML uses, so raw HTML and hydrated DOM say the same thing. The
// lead form only renders when the server says it is on
// (EMPLOYER_LEADS_ENABLED); otherwise the contact email is the only channel.

const MAILTO = `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(EMPLOYERS_CONTACT_SUBJECT)}`;

type FormState = "idle" | "sending" | "sent" | "error";

function LeadForm() {
  const [state, setState] = useState<FormState>("idle");
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const body = {
      company: String(data.get("company") || ""),
      contactName: String(data.get("contactName") || ""),
      contactRole: String(data.get("contactRole") || ""),
      email: String(data.get("email") || ""),
      phone: String(data.get("phone") || ""),
      interest: String(data.get("interest") || ""),
      message: String(data.get("message") || ""),
      website: String(data.get("website") || ""),
      consent: data.get("consent") === "on"
    };
    setState("sending");
    setError(null);
    try {
      const res = await fetch("/api/employer-leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body)
      });
      const payload = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setError(payload.error || "No se pudo enviar. Escríbenos al correo.");
        setState("error");
        return;
      }
      trackEvent("employer_lead_submit", { interest: body.interest });
      setState("sent");
    } catch {
      setError("No se pudo enviar. Escríbenos al correo.");
      setState("error");
    }
  }

  if (state === "sent") {
    return <p className="text-[15px] md:text-base font-semibold">Recibimos tu mensaje. Te respondemos desde {CONTACT_EMAIL}.</p>;
  }

  const field = "w-full rounded-xl border-2 border-foreground bg-white px-3 py-2.5 text-[15px]";
  return (
    <form onSubmit={onSubmit} className="grid gap-4 md:grid-cols-2" noValidate>
      <label className="grid gap-1 text-sm font-semibold">
        Empresa
        <input name="company" required maxLength={LEAD_LIMITS.company} className={field} autoComplete="organization" />
      </label>
      <label className="grid gap-1 text-sm font-semibold">
        Tu nombre
        <input name="contactName" required maxLength={LEAD_LIMITS.name} className={field} autoComplete="name" />
      </label>
      <label className="grid gap-1 text-sm font-semibold">
        Cargo (opcional)
        <input name="contactRole" maxLength={LEAD_LIMITS.role} className={field} autoComplete="organization-title" />
      </label>
      <label className="grid gap-1 text-sm font-semibold">
        Correo de trabajo
        <input name="email" type="email" required maxLength={LEAD_LIMITS.email} className={field} autoComplete="email" />
      </label>
      <label className="grid gap-1 text-sm font-semibold">
        Teléfono (opcional)
        <input name="phone" type="tel" maxLength={LEAD_LIMITS.phone} className={field} autoComplete="tel" />
      </label>
      <label className="grid gap-1 text-sm font-semibold">
        ¿Qué necesitas?
        <select name="interest" required defaultValue="" className={field}>
          <option value="" disabled>
            Elige una opción
          </option>
          {LEAD_INTERESTS.map((item) => (
            <option key={item.id} value={item.id}>
              {item.label}
            </option>
          ))}
        </select>
      </label>
      <label className="grid gap-1 text-sm font-semibold md:col-span-2">
        Mensaje (opcional)
        <textarea name="message" rows={4} maxLength={LEAD_LIMITS.message} className={field} />
      </label>
      {/* Honeypot: hidden from people and screen readers. */}
      <div aria-hidden="true" className="absolute left-[-9999px] w-px h-px overflow-hidden">
        <label>
          Sitio web
          <input name="website" tabIndex={-1} autoComplete="off" />
        </label>
      </div>
      <label className="flex items-start gap-2 text-sm md:col-span-2">
        <input name="consent" type="checkbox" required className="mt-1 h-4 w-4" />
        <span>
          Autorizo a BuscoTrabajo a guardar estos datos solo para responder mi solicitud, según la{" "}
          <a href="/legal/privacidad" className="underline">
            política de privacidad
          </a>
          .
        </span>
      </label>
      {error ? (
        <p role="alert" className="text-sm font-semibold text-red-700 md:col-span-2">
          {error}
        </p>
      ) : null}
      <div className="md:col-span-2">
        <button
          type="submit"
          disabled={state === "sending"}
          className="inline-flex h-[52px] items-center justify-center rounded-xl border-2 border-foreground bg-gold-2 px-7 font-bold text-[#2a1d06] disabled:opacity-60"
        >
          {state === "sending" ? "Enviando…" : "Enviar"}
        </button>
      </div>
    </form>
  );
}

export default function ParaEmpresas() {
  const meta = ROUTE_META[EMPLOYERS_PATH]!;
  const [formEnabled, setFormEnabled] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/employer-leads", { signal: controller.signal })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { enabled?: boolean } | null) => setFormEnabled(data?.enabled === true))
      .catch(() => setFormEnabled(false));
    return () => controller.abort();
  }, []);

  return (
    <div className="bg-white">
      <PageHero eyebrow="Para empresas" heading={meta.heading!}>
        <p>{meta.introduction}</p>
      </PageHero>
      <ContentSection>
        <div className="sr-stagger grid gap-4 md:gap-6 md:grid-cols-2">
          {EMPLOYERS_SECTIONS.map((section, index) => (
            <InkPanel key={section.heading} tint={TINTS[index % TINTS.length]!.bg}>
              <h2 className="font-heading font-bold text-xl md:text-2xl leading-snug mb-3">{section.heading}</h2>
              <div className="space-y-3 text-[15px] md:text-base leading-relaxed text-[#3d413e]">
                {section.paragraphs.map((paragraph) => (
                  <p key={paragraph}>{paragraph}</p>
                ))}
                {section.heading === EMPLOYERS_API_HEADING ? (
                  <a href={PARTNER_DOCS_PATH} className="inline-block font-semibold text-primary underline">
                    Ver la documentación de la API
                  </a>
                ) : null}
              </div>
            </InkPanel>
          ))}
        </div>
        <p className="sr mt-6 md:mt-8 flex flex-wrap items-center gap-3 text-[15px] text-[#3d413e]">
          Mira cómo se ve hoy:
          <PillLink href="/empresas">Directorio de empresas</PillLink>
          <PillLink href="/como-funciona">Cómo funciona</PillLink>
        </p>
      </ContentSection>
      <ContentSection className="pt-0 md:pt-0">
        <SectionHeading>Cómo contactarnos</SectionHeading>
        <InkPanel>
          <p className="text-[15px] md:text-base leading-relaxed text-[#3d413e]">{employersContactParagraph(CONTACT_EMAIL)}</p>
          <a
            href={MAILTO}
            onClick={() => trackEvent("employer_contact_click", { surface: "employers_page" })}
            className="mt-5 inline-flex h-[52px] items-center justify-center rounded-xl border-2 border-foreground bg-gold-2 px-7 font-bold text-[#2a1d06] no-underline"
          >
            Escribir a {CONTACT_EMAIL}
          </a>
          {formEnabled ? (
            <div className="mt-8 border-t-2 border-dashed border-foreground/20 pt-6">
              <h3 className="font-heading font-bold text-lg md:text-xl mb-4">O déjanos tus datos y te escribimos</h3>
              <LeadForm />
            </div>
          ) : null}
        </InkPanel>
      </ContentSection>
    </div>
  );
}
