import type { Params } from "./params.js";
import type { CatalogState, PartnerCatalog, PartnerCompany, SalaryRow, StoredJob } from "./types.js";

export interface JobPosition {
  published_ms: number;
  num: number;
}

export interface CompanyPosition {
  open_jobs: number;
  id: string;
}

export interface ExportInfo {
  refresh_id: number;
  generated_at: string;
  max_seq: number;
  files: Array<{ country: string; parts: number; jobs: number; bytes: number }>;
}

/**
 * Where the endpoints read data. store-pg.ts serves clients; store-sandbox.ts
 * serves the public test key with fictitious records.
 */
export interface PartnerStore {
  /** null = no refresh has finished yet. */
  state(): Promise<CatalogState | null>;
  /** Active vacancies added up to `maxSeq`, newest first. */
  listJobs(filters: Params, maxSeq: number, after: JobPosition | null, limit: number): Promise<StoredJob[]>;
  countJobs(filters: Params, maxSeq: number): Promise<number>;
  getJob(id: string, maxSeq: number): Promise<StoredJob | null>;
  /** Vacancies whose latest change is in (after, maxSeq], oldest first. */
  listChanges(after: number, maxSeq: number, limit: number): Promise<StoredJob[]>;
  listCompanies(filters: Params, after: CompanyPosition | null, limit: number): Promise<PartnerCompany[]>;
  countCompanies(filters: Params): Promise<number>;
  getCompany(id: string): Promise<PartnerCompany | null>;
  catalog(country: string): Promise<PartnerCatalog | null>;
  salaries(country: string): Promise<SalaryRow[] | null>;
  market(country: string): Promise<{ period: string } | null>;
  exportInfo(): Promise<ExportInfo | null>;
  exportPart(refreshId: number, country: string, partNo: number): Promise<Buffer | null>;
}
