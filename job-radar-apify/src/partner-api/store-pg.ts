import { foldSearchText } from "../lib/company-identity.js";
import { STATE_CACHE_MS } from "./config.js";
import { partnerPool } from "./db.js";
import { jobFilterSql, type Bind } from "./job-filters.js";
import type { Params } from "./params.js";
import { withLastSeen } from "./refresh.js";
import type { CompanyPosition, ExportInfo, JobPosition, PartnerStore } from "./store.js";
import type { CatalogState, CloseReason, PartnerCatalog, PartnerCompany, PartnerJob, SalaryRow, StoredJob } from "./types.js";

interface JobRow {
  num: number;
  added_seq: string;
  change_seq: string;
  active: boolean;
  published_at: Date;
  close_reason: CloseReason | null;
  replaced_by: string | null;
  payload: PartnerJob;
  last_seen_at: Date | null;
}

const JOB_COLUMNS = "p.num, p.added_seq, p.change_seq, p.active, p.published_at, p.close_reason, p.replaced_by, p.payload";

function binder(): { values: unknown[]; bind: Bind } {
  const values: unknown[] = [];
  return { values, bind: (value) => `$${values.push(value)}` };
}

export class PgPartnerStore implements PartnerStore {
  private cached: { state: CatalogState | null; until: number } | null = null;

  async state(): Promise<CatalogState | null> {
    if (this.cached && this.cached.until > Date.now()) return this.cached.state;
    const { rows } = await partnerPool().query<{
      finished_at: Date;
      max_seq: string;
      daily_seq: string | null;
      pruned_seq: string;
      catalog_total: number;
      disabled: string[];
    }>(
      `SELECT r.finished_at, r.max_seq, r.pruned_seq, r.catalog_total,
              (SELECT d.max_seq FROM partner_refreshes d WHERE d.is_daily ORDER BY d.id DESC LIMIT 1) AS daily_seq,
              ARRAY(SELECT source FROM partner_disabled_sources ORDER BY source)::text[] AS disabled
       FROM partner_refreshes r ORDER BY r.id DESC LIMIT 1`
    );
    const row = rows[0];
    const state = row
      ? {
          refreshed_at: row.finished_at.toISOString(),
          max_seq: Number(row.max_seq),
          daily_seq: Number(row.daily_seq ?? 0),
          pruned_seq: Number(row.pruned_seq),
          catalog_total: row.catalog_total,
          disabled_sources: row.disabled
        }
      : null;
    this.cached = { state, until: Date.now() + STATE_CACHE_MS };
    return state;
  }

  clearCache(): void {
    this.cached = null;
  }

  private async disabled(): Promise<string[]> {
    return (await this.state())?.disabled_sources ?? [];
  }

  private toStored(row: JobRow, disabled: readonly string[]): StoredJob {
    const payload = withLastSeen(row.payload, row.last_seen_at);
    if (disabled.length > 0) payload.source = { ...payload.source, all: payload.source.all.filter((name) => !disabled.includes(name)) };
    return {
      num: row.num,
      added_seq: Number(row.added_seq),
      change_seq: Number(row.change_seq),
      active: row.active,
      published_ms: row.published_at.getTime(),
      close_reason: row.close_reason,
      replaced_by: row.replaced_by,
      payload
    };
  }

  /** Conditions shared by the list and its total. A source switched off disappears at once. */
  private async jobWhere(filters: Params, maxSeq: number, bind: Bind): Promise<string[]> {
    const disabled = await this.disabled();
    return [
      "p.active",
      `p.added_seq <= ${bind(maxSeq)}`,
      ...(disabled.length ? [`NOT (p.source = ANY(${bind(disabled)}::text[]))`] : []),
      ...jobFilterSql(filters, bind)
    ];
  }

  async listJobs(filters: Params, maxSeq: number, after: JobPosition | null, limit: number): Promise<StoredJob[]> {
    const { values, bind } = binder();
    const where = await this.jobWhere(filters, maxSeq, bind);
    if (after) where.push(`(p.published_at, p.num) < (to_timestamp(${bind(after.published_ms)}::float8 / 1000), ${bind(after.num)}::int)`);
    // The page is cut first: only its rows open the payload and look up jobs.
    const { rows } = await partnerPool().query<JobRow>(
      `WITH page AS MATERIALIZED (
         SELECT p.num FROM partner_jobs p WHERE ${where.join(" AND ")} ORDER BY p.published_at DESC, p.num DESC LIMIT ${bind(limit)}
       )
       SELECT ${JOB_COLUMNS}, j.last_seen_at FROM page JOIN partner_jobs p ON p.num = page.num LEFT JOIN jobs j ON j.id = p.id
       ORDER BY p.published_at DESC, p.num DESC`,
      values
    );
    const disabled = await this.disabled();
    return rows.map((row) => this.toStored(row, disabled));
  }

  async countJobs(filters: Params, maxSeq: number): Promise<number> {
    const { values, bind } = binder();
    const where = await this.jobWhere(filters, maxSeq, bind);
    const { rows } = await partnerPool().query<{ n: number }>(`SELECT count(*)::int AS n FROM partner_jobs p WHERE ${where.join(" AND ")}`, values);
    return rows[0]!.n;
  }

  async getJob(id: string, maxSeq: number): Promise<StoredJob | null> {
    const disabled = await this.disabled();
    const { rows } = await partnerPool().query<JobRow>(
      `SELECT ${JOB_COLUMNS}, j.last_seen_at FROM partner_jobs p LEFT JOIN jobs j ON j.id = p.id
       WHERE p.id = $1::uuid AND p.added_seq <= $2 AND NOT (p.source = ANY($3::text[]))`,
      [id, maxSeq, disabled]
    );
    return rows[0] ? this.toStored(rows[0], disabled) : null;
  }

  async listChanges(after: number, maxSeq: number, limit: number): Promise<StoredJob[]> {
    const disabled = await this.disabled();
    const { rows } = await partnerPool().query<JobRow>(
      `SELECT ${JOB_COLUMNS}, j.last_seen_at FROM partner_jobs p LEFT JOIN jobs j ON j.id = p.id
       WHERE p.change_seq > $1 AND p.change_seq <= $2 AND NOT (p.active AND p.source = ANY($3::text[]))
       ORDER BY p.change_seq LIMIT $4`,
      [after, maxSeq, disabled, limit]
    );
    return rows.map((row) => this.toStored(row, disabled));
  }

  private companyWhere(filters: Params, bind: Bind): string[] {
    const where = ["TRUE"];
    for (const word of foldSearchText(String(filters.q ?? "")).split(/\s+/).filter(Boolean).slice(0, 8)) {
      where.push(`search_text LIKE ${bind(`%${word.replace(/[\\%_]/g, "\\$&")}%`)}`);
    }
    if (filters.country === "CO") where.push("open_jobs_co > 0");
    if (filters.country === "VE") where.push("open_jobs_ve > 0");
    if (filters.hiring === true) where.push("open_jobs > 0");
    if (filters.hiring === false) where.push("open_jobs = 0");
    if (typeof filters.has_careers_url === "boolean") where.push(`has_careers = ${bind(filters.has_careers_url)}`);
    if (typeof filters.has_reputation === "boolean") where.push(`has_reputation = ${bind(filters.has_reputation)}`);
    return where;
  }

  async listCompanies(filters: Params, after: CompanyPosition | null, limit: number): Promise<PartnerCompany[]> {
    const { values, bind } = binder();
    const where = this.companyWhere(filters, bind);
    if (after) {
      const count = bind(after.open_jobs);
      where.push(`(open_jobs < ${count}::int OR (open_jobs = ${count}::int AND id > ${bind(after.id)}))`);
    }
    const { rows } = await partnerPool().query<{ payload: PartnerCompany }>(
      `SELECT payload FROM partner_companies WHERE ${where.join(" AND ")} ORDER BY open_jobs DESC, id LIMIT ${bind(limit)}`,
      values
    );
    return rows.map((row) => row.payload);
  }

  async countCompanies(filters: Params): Promise<number> {
    const { values, bind } = binder();
    const where = this.companyWhere(filters, bind);
    const { rows } = await partnerPool().query<{ n: number }>(`SELECT count(*)::int AS n FROM partner_companies WHERE ${where.join(" AND ")}`, values);
    return rows[0]!.n;
  }

  async getCompany(id: string): Promise<PartnerCompany | null> {
    const { rows } = await partnerPool().query<{ payload: PartnerCompany }>(`SELECT payload FROM partner_companies WHERE id = $1`, [id]);
    return rows[0]?.payload ?? null;
  }

  private async document<T>(kind: string, country: string): Promise<T | null> {
    const { rows } = await partnerPool().query<{ payload: T }>(`SELECT payload FROM partner_documents WHERE kind = $1 AND country = $2`, [kind, country]);
    return rows[0]?.payload ?? null;
  }

  async catalog(country: string): Promise<PartnerCatalog | null> {
    const [catalog, disabled] = [await this.document<PartnerCatalog>("catalog", country), await this.disabled()];
    return catalog && { ...catalog, sources: catalog.sources.filter((source) => !disabled.includes(source.name)) };
  }

  salaries(country: string): Promise<SalaryRow[] | null> {
    return this.document("salaries", country);
  }

  market(country: string): Promise<{ period: string } | null> {
    return this.document("market", country);
  }

  async exportInfo(): Promise<ExportInfo | null> {
    // A file made before a source was switched off or on is not served: the
    // next daily refresh (or a forced one) makes a new one.
    const { rows } = await partnerPool().query<{ id: number; finished_at: Date; max_seq: string; files: ExportInfo["files"] | null }>(
      `SELECT r.id, r.finished_at, r.max_seq,
              (SELECT json_agg(f) FROM (SELECT country, count(*)::int AS parts, sum(jobs)::int AS jobs, sum(bytes)::int AS bytes
                                        FROM partner_export_parts WHERE refresh_id = r.id GROUP BY country ORDER BY country) f) AS files
       FROM partner_refreshes r
       WHERE r.is_daily AND NOT EXISTS (SELECT 1 FROM partner_disabled_sources d WHERE d.disabled_at > r.finished_at)
       ORDER BY r.id DESC LIMIT 1`
    );
    const row = rows[0];
    return row?.files ? { refresh_id: row.id, generated_at: row.finished_at.toISOString(), max_seq: Number(row.max_seq), files: row.files } : null;
  }

  async exportPart(refreshId: number, country: string, partNo: number): Promise<Buffer | null> {
    const { rows } = await partnerPool().query<{ body: Buffer }>(
      `SELECT body FROM partner_export_parts WHERE refresh_id = $1 AND country = $2 AND part_no = $3`,
      [refreshId, country, partNo]
    );
    return rows[0]?.body ?? null;
  }
}
