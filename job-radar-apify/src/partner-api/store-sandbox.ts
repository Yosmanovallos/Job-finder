import { gzipSync } from "node:zlib";
import { foldSearchText } from "../lib/company-identity.js";
import { companyKey } from "../lib/company-key.js";
import { jobMatches } from "./job-filters.js";
import type { Params } from "./params.js";
import { effectivePlan, type Plan } from "./plans.js";
import { transformJobs, type RawJob } from "./transform.js";
import type { CompanyPosition, ExportInfo, JobPosition, PartnerStore } from "./store.js";
import type { CatalogState, CountRow, JobRecord, PartnerCatalog, PartnerCompany, SalaryRow, StoredJob } from "./types.js";

// Fictitious data for the public test key. It goes through the same transform,
// filters and endpoints as the real data, so what an integration sees here has
// exactly the live format. No database.

const UPDATED = "2026-12-21T11:00:00.000Z";
const DAY = 86_400_000;

export const SANDBOX_PLAN: Plan = { ...effectivePlan("pro"), label: "Clave de prueba", requests_per_day: 1_000 };
export const SANDBOX_USAGE = { client: "Clave de prueba", plan: SANDBOX_PLAN.label, access_ends_at: null, vacancies: 0, requests_today: 0, exports_today: 0, history: [] };

type Sample = Pick<RawJob, "title" | "location" | "country" | "source"> & Partial<RawJob> & { days: number; closed?: boolean };

const SAMPLES: Sample[] = [
  { title: "Analista de Datos", company: "Empresa Ejemplo S.A.S.", location: "Bogotá, D.C.", country: "CO", source: "Elempleo", sources: ["Elempleo", "Computrabajo"], days: 1, salary_min: 3_500_000, salary_max: 4_500_000, salary_currency: "COP", description: "Vacante ficticia de prueba. Analizar indicadores comerciales y preparar informes semanales.", requirements: ["Dos años de experiencia", "Excel avanzado"], technologies: ["SQL", "Power BI"] },
  { title: "Auxiliar Administrativo", company: "Servicios Ficticios Ltda", location: "Medellín, Antioquia", country: "CO", source: "Computrabajo", days: 1, employment_type: "FULL_TIME" },
  { title: "Desarrollador React", company: "Tecnología Imaginaria", location: "Remoto", country: null, source: "GetOnBoard", days: 2, remote_type: "fully_remote", salary_min: 2_000, salary_max: 3_000, salary_currency: "USD", description: "Vacante ficticia de prueba. Construir interfaces web con un equipo distribuido.", technologies: ["React", "TypeScript"] },
  { title: "Contador Público", company: "Confidencial", location: "Cali, Valle del Cauca", country: "CO", source: "Magneto", days: 3, salary_raw: "A convenir", description: "Vacante ficticia de prueba. Preparar estados financieros." },
  { title: "Ingeniero Civil", company: "Constructora Inventada", location: "Barranquilla, Atlántico", country: "CO", source: "Portal oficial", sources: ["Portal oficial"], days: 4, remote_type: "onsite", description: "Vacante ficticia de prueba. Supervisar obras." },
  { title: "Community Manager", company: "Agencia de Mentira C.A.", location: "Caracas, Venezuela", country: "VE", source: "LinkedIn", days: 5 },
  { title: "Scrum Master", company: "Tecnología Imaginaria", location: "Bogotá, D.C.", country: "CO", source: "LinkedIn", days: 6, remote_type: "hybrid" },
  { title: "Auxiliar de Enfermería", company: "Clínica Ficticia", location: "Bucaramanga, Santander", country: "CO", source: "Computrabajo", days: 12, closed: true }
];

const uuid = (index: number) => `00000000-0000-4000-8000-${String(index + 1).padStart(12, "0")}`;

interface Row extends JobRecord {
  stored: StoredJob;
}

function buildRows(): Row[] {
  const raw = SAMPLES.map((sample, index): RawJob => {
    const published = new Date(Date.parse(UPDATED) - sample.days * DAY);
    return {
      company: null, company_key: companyKey(sample.company ?? null), url: `https://example.com/vacante-ficticia-${index + 1}`,
      sources: [sample.source], published_at: published, created_at: published, valid_through: null, description: null, requirements: [],
      technologies: [], employment_type: null, salary_min: null, salary_max: null, salary_currency: null, salary_raw: null, remote_type: null,
      ...sample, id: uuid(index), vacancy_key: "", content_hash: ""
    };
  });
  return transformJobs(raw).map((record, index) => {
    const closed = SAMPLES[index]!.closed === true;
    const seq = SAMPLES.length - index;
    const payload = {
      ...record.payload,
      status: closed ? ("closed" as const) : ("active" as const),
      dates: { ...record.payload.dates, last_seen: UPDATED, closed: closed ? UPDATED : null }
    };
    return {
      ...record,
      payload,
      stored: {
        num: index + 1, added_seq: closed ? 1 : seq, change_seq: closed ? SAMPLES.length + 1 : seq, active: !closed,
        published_ms: Date.parse(record.published_at), close_reason: closed ? "no_longer_listed" : null, replaced_by: null, payload
      }
    };
  });
}

const MAX_SEQ = SAMPLES.length + 1;

export class SandboxStore implements PartnerStore {
  private readonly rows = buildRows();
  private readonly active = this.rows.filter((row) => row.stored.active);
  private readonly companies = this.buildCompanies();

  private buildCompanies(): PartnerCompany[] {
    const ids = [...new Set(this.active.map((row) => row.company_id).filter((id): id is string => id !== null))];
    return ids
      .map((id): PartnerCompany => {
        const jobs = this.active.filter((row) => row.company_id === id);
        const official = jobs.some((row) => row.payload.source.official);
        return {
          id,
          name: jobs[0]!.company_name!,
          aliases: [],
          website: official ? "https://example.com" : null,
          careers_url: official ? "https://example.com/empleos" : null,
          careers_platform: null,
          open_jobs: { total: jobs.length, CO: jobs.filter((row) => row.country === "CO").length, VE: jobs.filter((row) => row.country === "VE").length },
          cities: this.count(jobs, (row) => row.cities.slice(0, 1)),
          roles: this.count(jobs, (row) => row.roles),
          sources: this.count(jobs, (row) => [row.source]),
          reputation: official ? [{ source: "Fuente ficticia", score: 4.2, scale: "1-5", reviews: 120, url: "https://example.com/reputacion" }] : [],
          links: { buscotrabajo: null }
        };
      })
      .sort((a, b) => b.open_jobs.total - a.open_jobs.total || (a.id < b.id ? -1 : 1));
  }

  private count(rows: readonly Row[], names: (row: Row) => string[]): CountRow[] {
    const counts = new Map<string, number>();
    for (const row of rows) for (const name of names(row)) counts.set(name, (counts.get(name) ?? 0) + 1);
    return [...counts.entries()].map(([name, open_jobs]) => ({ name, open_jobs })).sort((a, b) => b.open_jobs - a.open_jobs || a.name.localeCompare(b.name, "es"));
  }

  async state(): Promise<CatalogState> {
    return { refreshed_at: UPDATED, max_seq: MAX_SEQ, daily_seq: MAX_SEQ, pruned_seq: 0, catalog_total: this.active.length, disabled_sources: [] };
  }

  async listJobs(filters: Params, _maxSeq: number, after: JobPosition | null, limit: number): Promise<StoredJob[]> {
    return this.active
      .filter((row) => jobMatches(filters, row))
      .map((row) => row.stored)
      .sort((a, b) => b.published_ms - a.published_ms || b.num - a.num)
      .filter((row) => !after || row.published_ms < after.published_ms || (row.published_ms === after.published_ms && row.num < after.num))
      .slice(0, limit);
  }

  async countJobs(filters: Params): Promise<number> {
    return this.active.filter((row) => jobMatches(filters, row)).length;
  }

  async getJob(id: string): Promise<StoredJob | null> {
    return this.rows.find((row) => row.id === id.toLowerCase())?.stored ?? null;
  }

  async listChanges(after: number, maxSeq: number, limit: number): Promise<StoredJob[]> {
    return this.rows
      .map((row) => row.stored)
      .filter((row) => row.change_seq > after && row.change_seq <= maxSeq)
      .sort((a, b) => a.change_seq - b.change_seq)
      .slice(0, limit);
  }

  private filterCompanies(filters: Params): PartnerCompany[] {
    const words = foldSearchText(String(filters.q ?? "")).split(/\s+/).filter(Boolean);
    return this.companies.filter(
      (company) =>
        words.every((word) => foldSearchText(company.name).includes(word)) &&
        (filters.country === undefined || company.open_jobs[filters.country as "CO" | "VE"] > 0) &&
        (filters.hiring === undefined || filters.hiring === company.open_jobs.total > 0) &&
        (filters.has_careers_url === undefined || filters.has_careers_url === (company.careers_url !== null)) &&
        (filters.has_reputation === undefined || filters.has_reputation === company.reputation.length > 0)
    );
  }

  async listCompanies(filters: Params, after: CompanyPosition | null, limit: number): Promise<PartnerCompany[]> {
    return this.filterCompanies(filters)
      .filter((row) => !after || row.open_jobs.total < after.open_jobs || (row.open_jobs.total === after.open_jobs && row.id > after.id))
      .slice(0, limit);
  }

  async countCompanies(filters: Params): Promise<number> {
    return this.filterCompanies(filters).length;
  }

  async getCompany(id: string): Promise<PartnerCompany | null> {
    return this.companies.find((company) => company.id === id) ?? null;
  }

  async catalog(country: string): Promise<PartnerCatalog> {
    const rows = this.active.filter((row) => row.country === country || row.country === null);
    return {
      cities: this.count(rows, (row) => row.cities.slice(0, 1)),
      roles: this.count(rows, (row) => row.roles),
      sources: this.count(rows, (row) => [row.source]).map((row) => ({ ...row, last_seen: UPDATED })),
      employment_types: this.count(rows, (row) => (row.employment_type ? [row.employment_type] : [])),
      workplace_types: this.count(rows, (row) => (row.workplace_type ? [row.workplace_type] : []))
    };
  }

  async salaries(): Promise<SalaryRow[]> {
    return [
      { city: null, role: null, currency: "COP", sample: 120, p25: 2_000_000, median: 2_800_000, p75: 4_000_000 },
      { city: "Bogotá", role: "Analista de Datos", currency: "COP", sample: 35, p25: 3_000_000, median: 3_900_000, p75: 5_200_000 }
    ];
  }

  async market(country: string): Promise<{ period: string }> {
    const report = { version: 1, country, cutoff: UPDATED, period: "2026-12", note: "Datos ficticios de prueba.", total: this.active.length };
    return report;
  }

  private file(): Buffer {
    return gzipSync(this.active.map((row) => `${JSON.stringify(row.payload)}\n`).join(""));
  }

  async exportInfo(): Promise<ExportInfo> {
    // One group is enough to try the download.
    return { refresh_id: 1, generated_at: UPDATED, max_seq: MAX_SEQ, files: [{ country: "XX", parts: 1, jobs: this.active.length, bytes: this.file().length }] };
  }

  async exportPart(_refreshId: number, country: string, partNo: number): Promise<Buffer | null> {
    return country === "XX" && partNo === 1 ? this.file() : null;
  }
}
