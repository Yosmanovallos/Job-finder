import "./require-isolated-database.js";
import assert from "node:assert/strict";
import { pool } from "../src/db/client.js";
import { readCensus } from "../src/direct/discovery/read-census.js";
import { reconcile } from "../src/direct/discovery/employer-census.js";

// Runs after the direct inventory migration tests in the disposable database.
try {
  await pool.query(`
    INSERT INTO employer_discovery(company_key, company_name, directory_count, decision)
      VALUES ('censushistory','Census History',0,'not_found');
    INSERT INTO employers(slug, display_name, company_key)
      VALUES ('census-lab','Census Lab','censuslab');
    INSERT INTO employer_aliases(company_key, employer_id)
      SELECT 'censusalias', id FROM employers WHERE slug='census-lab';
    INSERT INTO employer_sources(employer_id,ats_type,ats_ref,portal_url)
      SELECT id,'lever','CensusLab','https://example.org' FROM employers WHERE slug='census-lab';
    INSERT INTO ats_board_inventory(ats_type,ats_ref,first_source,status)
      VALUES ('lever','censuslab','job_link','owned'), ('lever','censusblocked','job_link','blocked');
    INSERT INTO jobs(url_hash,title,company,url,source,sources,country)
      VALUES ('census1','One','Census Alias','https://example.org/a','LinkedIn','[]','CO'),
             ('census2','Two','Census Other','https://example.org/b','Indeed','["Computrabajo"]',NULL),
             ('census3','Three','Census Foreign','https://example.org/c','Indeed','[]','VE');
    INSERT INTO direct_jobs(employer_source_id,employer_id,external_id,title,apply_url,content_hash,published_at)
      SELECT id,employer_id,days::text,'Test','https://example.org','test',now()-days*interval '1 day'
      FROM employer_sources CROSS JOIN (VALUES (1),(35),(95)) v(days) WHERE ats_ref='CensusLab';
  `);
  const { candidates, boards } = await readCensus(pool);
  const report = reconcile(candidates, [], boards);
  const alias = report.directory.find(r => r.key === "censusalias");
  assert.equal(alias?.state, "check_projection");
  assert.equal(alias.discovery?.computrabajo, false);
  assert.equal(alias.ownedBoards?.length, 1);
  assert.equal(boards[alias.ownedBoards[0]].live, 2);
  assert.equal(boards[alias.ownedBoards[0]].inventory, "owned");
  assert.equal(candidates.find(c => c.key === "censushistory")?.co, 0);
  assert.equal(candidates.find(c => c.key === "censusother")?.discovery?.computrabajo, true);
  assert.equal(candidates.some(c => c.key === "censusforeign"), false);
  assert.equal(boards.find(b => b.ref === "censusblocked")?.enabled, null);
  assert.deepEqual(await readCensus(pool), { candidates, boards });
  console.log("OK employer census");
} finally {
  await pool.end();
}
