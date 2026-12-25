-- =============================================================================
-- ESQUEMA DE BASE DE DATOS SQL (Job Radar PostgreSQL / Supabase)
-- =============================================================================

-- Extensiones necesarias
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 1. Tabla `jobs`: Almacenamiento central de vacantes deduplicadas
CREATE TABLE IF NOT EXISTS jobs (
    id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    url_hash      VARCHAR(64) UNIQUE NOT NULL,      -- SHA-256 de la URL normalizada
    content_fingerprint VARCHAR(64),                 -- SHA-256 de (title+company+location) normalizado, dedup secundaria
    title         VARCHAR(500) NOT NULL,
    company       VARCHAR(255) DEFAULT 'Confidencial',
    location      VARCHAR(255),
    url           TEXT NOT NULL,
    source        VARCHAR(100) NOT NULL,            -- Fuente primaria (ej. 'LinkedIn')
    sources       JSONB DEFAULT '[]'::jsonb,         -- Array de fuentes deduplicadas (ej. ["LinkedIn", "Computrabajo"])
    date_text     VARCHAR(100),
    published_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    -- Bumped on every re-scrape that still finds this URL (ON CONFLICT in
    -- saveJobs()). created_at never changes after first insert, so it can't
    -- tell "still live" from "first seen 29 days ago" — purgeOldJobs() uses
    -- this column instead, so a job that's still genuinely posted doesn't
    -- get deleted-and-reinserted-with-a-new-id every 30 days (see
    -- docs/SEO-PLAN.md §9.2 for the URL-churn bug this fixes).
    last_seen_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    role_origin   VARCHAR(255),                     -- Rol que la encontró (ej. "analista de datos")
    is_active     BOOLEAN DEFAULT TRUE
);

-- Country as a first-class data dimension (Venezuela expansion,
-- backlog/venezuela-expansion.md Día 1). ISO 3166-1 alpha-2, e.g. 'CO'/'VE'.
-- NULL means remote (mirrors the existing "Remoto" pseudo-city convention in
-- CITY_OPTIONS/job-filters.ts) — remote jobs are meant to surface for every
-- country, so NULL is a permanent value here, never a "not yet migrated"
-- placeholder. See scripts/migrate-country.ts for the one-time backfill of
-- pre-existing rows (must NOT blindly stamp every row 'CO' — that would
-- destroy the shared-remote behavior by mislabeling remote jobs as Colombia
-- only).
ALTER TABLE jobs ADD COLUMN IF NOT EXISTS country VARCHAR(2);
CREATE INDEX IF NOT EXISTS idx_jobs_country ON jobs (country);

-- Older deployments created this column with DEFAULT 'Colombia'. saveJobs()
-- always passes `location` explicitly (job-repository.ts), so the default
-- never actually fired from that path — but leaving it in place would let a
-- future direct INSERT silently mislabel a Venezuela row as Colombia. Drop
-- is idempotent (no-op if the column already has no default).
ALTER TABLE jobs ALTER COLUMN location DROP DEFAULT;

-- Detalle enriquecido de la vacante (docs/LINKEDIN-DESCRIPTION-PLAN.md —
-- SUPERSEDED, ver nota al inicio de ese doc). Aditivo, todo nullable:
-- NULL siempre significa "no capturado", nunca se sintetiza un valor.
-- description/requirements/employment_type/applicant_count las escribe
-- saveJobs() (job-repository.ts) SOLO en el INSERT de una fila nueva
-- (para las fuentes que ya traen el dato en su propia respuesta — Torre/
-- RemoteOK/Remotive/GetOnBoard) o el enriquecimiento post-insert de
-- ScrapeWorker vía recordDetailOutcome() (job-readiness-repository.ts; LinkedIn/Computrabajo/Magneto/Elempleo,
-- que necesitan un fetch aparte a la página de detalle) — nunca en el
-- UPDATE de una fila ya existente, así una vacante vieja jamás se
-- "completa" retroactivamente con datos que no vinieron con ella
-- originalmente.
ALTER TABLE jobs ADD COLUMN IF NOT EXISTS description TEXT;
ALTER TABLE jobs ADD COLUMN IF NOT EXISTS requirements JSONB DEFAULT '[]'::jsonb;
ALTER TABLE jobs ADD COLUMN IF NOT EXISTS technologies JSONB DEFAULT '[]'::jsonb;
ALTER TABLE jobs ADD COLUMN IF NOT EXISTS employment_type VARCHAR(50);
ALTER TABLE jobs ADD COLUMN IF NOT EXISTS salary_min NUMERIC;
ALTER TABLE jobs ADD COLUMN IF NOT EXISTS salary_max NUMERIC;
ALTER TABLE jobs ADD COLUMN IF NOT EXISTS salary_currency VARCHAR(10);
ALTER TABLE jobs ADD COLUMN IF NOT EXISTS salary_raw VARCHAR(255);
ALTER TABLE jobs ADD COLUMN IF NOT EXISTS applicant_count INTEGER;
-- Sin uso, a propósito (decisión 2026-08-12): reemplazadas por
-- salary_min/max/currency/raw arriba. No se borran hasta reconciliar
-- por completo con feat/vacantes-detalle — nullable, sin costo real.
ALTER TABLE jobs ADD COLUMN IF NOT EXISTS salary VARCHAR(100);
ALTER TABLE jobs ADD COLUMN IF NOT EXISTS description_fetched_at TIMESTAMPTZ;

-- Índices de alto rendimiento para Paywall y Consultas Instantáneas
CREATE INDEX IF NOT EXISTS idx_jobs_published_at ON jobs (published_at DESC);
CREATE INDEX IF NOT EXISTS idx_jobs_url_hash ON jobs (url_hash);
CREATE INDEX IF NOT EXISTS idx_jobs_sources ON jobs USING GIN (sources);
CREATE INDEX IF NOT EXISTS idx_jobs_created_at ON jobs (created_at DESC);
-- Predicate must match the index created by scripts/migrate-dedupe.ts
-- (also scoped to is_active = TRUE) — otherwise a deactivated row still
-- occupies the index and a later re-scrape of the same posting (new
-- url_hash, same fingerprint) hits an unhandled unique violation instead
-- of the intended ON CONFLICT (url_hash) merge path.
CREATE UNIQUE INDEX IF NOT EXISTS idx_jobs_content_fingerprint
  ON jobs (content_fingerprint) WHERE content_fingerprint IS NOT NULL AND is_active = TRUE;

-- 2. Tabla `search_roles`: Monitoreo de 200+ roles y sinónimos
CREATE TABLE IF NOT EXISTS search_roles (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name        VARCHAR(255) UNIQUE NOT NULL,
    synonyms    JSONB DEFAULT '[]'::jsonb,
    is_active   BOOLEAN DEFAULT TRUE,
    last_run_at TIMESTAMPTZ,
    created_at  TIMESTAMPTZ DEFAULT NOW()
);

-- 3. Tabla `users`: Gestión de cuentas y suscripciones (Freemium / Pro)
CREATE TABLE IF NOT EXISTS users (
    id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email             VARCHAR(255) UNIQUE NOT NULL,
    name              VARCHAR(255),
    subscription_tier VARCHAR(20) DEFAULT 'free',   -- 'free' | 'pro'
    subscription_end  TIMESTAMPTZ,
    created_at        TIMESTAMPTZ DEFAULT NOW()
);

-- Roles de interés recolectados en el paso de onboarding post-registro
-- (ver ¿Qué puestos estás buscando?). NULL = onboarding aún no completado;
-- un array (incluso vacío) = el usuario ya pasó por ese paso. ADD COLUMN IF
-- NOT EXISTS es idempotente, así que es seguro añadirlo aquí en vez de un
-- script de migración aparte.
ALTER TABLE users ADD COLUMN IF NOT EXISTS preferred_roles JSONB DEFAULT NULL;
ALTER TABLE users ALTER COLUMN preferred_roles SET DEFAULT NULL;

-- Fase 1 de docs/RESUME-STUDIO-PLAN.md — flag por-usuario para el beta del
-- Resume Studio (Pilares A/B). DEFAULT false: nadie ve el nuevo flujo hasta
-- que se lo habilite explícitamente por fila; el kill-switch de despliegue
-- (RESUME_STUDIO_ENABLED, variable de entorno) apaga la feature para todos
-- sin importar esta columna, mismo patrón que PAYWALL_ENABLED en config.ts.
ALTER TABLE users ADD COLUMN IF NOT EXISTS resume_studio_beta BOOLEAN NOT NULL DEFAULT false;

-- 4. Tabla `social_posts`: Historial y estado de publicaciones en redes sociales
CREATE TABLE IF NOT EXISTS social_posts (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    job_id      UUID REFERENCES jobs(id) ON DELETE CASCADE,
    platform    VARCHAR(50) NOT NULL,               -- 'twitter' | 'instagram' | 'facebook' | 'tiktok'
    post_id     VARCHAR(255),
    status      VARCHAR(20) DEFAULT 'pending',       -- 'pending' | 'posted' | 'failed'
    posted_at   TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_social_posts_status ON social_posts (status) WHERE status = 'pending';

-- 5. Tabla `transactions`: Historial de pagos Wompi, idempotencia de webhooks
CREATE TABLE IF NOT EXISTS transactions (
    id                   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id              UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    reference            VARCHAR(255) UNIQUE NOT NULL,     -- Referencia generada por nosotros
    wompi_transaction_id VARCHAR(255) UNIQUE,               -- ID de Wompi, llega en el webhook
    status               VARCHAR(20) DEFAULT 'pending',     -- 'pending' | 'approved' | 'declined' | 'error'
    amount_in_cents      BIGINT NOT NULL,
    currency              VARCHAR(10) NOT NULL,
    created_at            TIMESTAMPTZ DEFAULT NOW(),
    updated_at            TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_transactions_user_id ON transactions (user_id);
CREATE INDEX IF NOT EXISTS idx_transactions_reference ON transactions (reference);

-- Corrección aditiva (Fase 10, docs/CV-GENERATION-PLAN.md §10): la tabla
-- se creó pensando en un único plan pagado (Pro). Con Pro Max agregando
-- un segundo monto/tier, el webhook necesita saber CUÁL plan pagó cada
-- transacción para subir al usuario al tier correcto (nunca "pro" a
-- secas) — `amount_in_cents` por sí solo no basta como esa señal porque
-- es un valor libre, no una clave. Default 'pro': toda fila creada antes
-- de esta columna (o por el checkout viejo, sin tocar) sigue siendo
-- correctamente un pago de Pro.
ALTER TABLE transactions ADD COLUMN IF NOT EXISTS plan VARCHAR(20) NOT NULL DEFAULT 'pro';

-- 6. Tabla `role_source_runs`: última corrida por (rol, fuente) — permite
-- cadencia distinta por fuente en vez de por rol (search_roles.last_run_at
-- no alcanza para eso). También se reusa con role_name = '__global__' para
-- fuentes de catálogo completo (RemoteOK, GetOnBoard, WeRemoto, Jooble) que
-- ignoran el rol/keywords y se corren una sola vez por ventana, no una vez
-- por cada uno de los ~30 roles activos.
CREATE TABLE IF NOT EXISTS role_source_runs (
    role_name    VARCHAR(255) NOT NULL,
    source_name  VARCHAR(100) NOT NULL,
    last_run_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (role_name, source_name)
);

-- 7. Tabla `source_circuit_state`: circuit breaker persistido entre corridas.
-- Cada tick de GitHub Actions es un proceso Node nuevo — un breaker en
-- memoria (como el anterior) olvida cualquier bloqueo apenas termina el
-- proceso, así que una fuente con 403 real se reintenta desde cero en cada
-- tick de 15 min para siempre. Persistiendo aquí, 3 fallos consecutivos
-- abren el circuito por DEGRADED_TIMEOUT_MS real (ver resilient-fetch.ts),
-- across ticks, no solo dentro de uno.
CREATE TABLE IF NOT EXISTS source_circuit_state (
    source_name  VARCHAR(100) PRIMARY KEY,
    failures     INTEGER NOT NULL DEFAULT 0,
    open_until   TIMESTAMPTZ
);

-- 8. Tabla `indexing_queue`: cola de notificaciones a la Google Indexing API
-- (SEO Fase 3). Guarda la URL ya resuelta, no el job_id — para URL_DELETED,
-- la fila de `jobs` que le dio origen ya no existe para el momento en que se
-- envía (purgeOldJobs() la borró), así que no hay FK que recalcular la URL
-- a partir de un id. `status='sent'` en las últimas 24h es lo que
-- run-indexing-tick.ts usa para no exceder la cuota diaria de Google (200/día
-- por defecto) sin depender de un contador en memoria que un cron de 15 min
-- reiniciaría en cada corrida.
CREATE TABLE IF NOT EXISTS indexing_queue (
    id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    url                TEXT NOT NULL,
    notification_type  VARCHAR(20) NOT NULL,          -- 'URL_UPDATED' | 'URL_DELETED'
    status             VARCHAR(20) DEFAULT 'pending',  -- 'pending' | 'sent' | 'failed'
    error              TEXT,
    created_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    sent_at            TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_indexing_queue_status ON indexing_queue (status) WHERE status = 'pending';
CREATE INDEX IF NOT EXISTS idx_indexing_queue_sent_at ON indexing_queue (sent_at) WHERE status = 'sent';

-- 9. Tabla `company_reputation`: reputación de empresas como empleador,
-- agregada de varias fuentes (docs/COMPANY-REPUTATION-PLAN.md, Fase R1).
-- Poblada por scripts/run-reputation-tick.ts, un proceso batch aparte del
-- scraping de vacantes (cadencia semanal/mensual, no cada 15 min — estos
-- rankings cambian con frecuencia anual/semestral). `company_name` es el
-- nombre EXACTO tal como lo publica esa fuente (nunca normalizado/adivinado
-- contra `jobs.company` aquí — ese matching curado a mano vive en la tabla
-- de alias que introduce la Fase R2, junto con el primer fetcher real).
-- `score_scale` es obligatorio porque las escalas de distintas fuentes NO
-- son comparables entre sí (índice Merco 0-10000 vs. rating Computrabajo
-- 1-5 vs. insignia binaria de GPTW) — nunca normalizar a un solo número.
-- `source_url` es obligatorio: es el link real de atribución que el UI
-- muestra en vez de renderizar el logo de la fuente (ninguna de las fuentes
-- con dato real autoriza su reuso, ver el plan).
CREATE TABLE IF NOT EXISTS company_reputation (
    id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    company_name  VARCHAR(255) NOT NULL,
    source        VARCHAR(50) NOT NULL,
    score         NUMERIC,
    score_scale   VARCHAR(50) NOT NULL,
    review_count  INTEGER,
    source_url    TEXT NOT NULL,
    fetched_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (company_name, source)
);

-- 10. Tabla `company_reputation_alias`: mapeo curado a mano entre el
-- nombre crudo de una empresa tal como aparece en `jobs.company` y el
-- nombre canónico que usa cada fuente de reputación (docs/COMPANY-
-- REPUTATION-PLAN.md, Fase R2). Nunca poblada por fuzzy-match automático
-- — cada fila representa una coincidencia confirmada a mano (ver
-- scripts/seed-merco-aliases.ts). `canonical_name` debe coincidir con
-- `company_reputation.company_name` para esa misma `source`; una empresa
-- sin fila aquí simplemente no tiene reputación mostrable.
CREATE TABLE IF NOT EXISTS company_reputation_alias (
    id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    raw_company_name  VARCHAR(255) NOT NULL,
    source            VARCHAR(50) NOT NULL,
    canonical_name    VARCHAR(255) NOT NULL,
    UNIQUE (raw_company_name, source)
);

CREATE INDEX IF NOT EXISTS idx_company_reputation_alias_raw_name ON company_reputation_alias (raw_company_name);

-- 11. Tabla `cv_profiles`: la hoja de vida base de cada usuario Pro/Pro Max
-- (docs/CV-GENERATION-PLAN.md §3.1/§9.3, Fase 0). Un solo perfil por
-- usuario — subir un CV nuevo reemplaza (UPSERT), nunca acumula versiones
-- viejas (`UNIQUE (user_id)`). `raw_text` es el texto ya extraído del
-- PDF/DOCX subido, acotado a 6.000 caracteres ANTES de llegar aquí (§7,
-- anti-abuso) — el `CHECK` es una segunda capa, no la única. `facts_json`
-- es la bóveda de hechos estructurada (`CvFacts`, §3.1) que la Etapa A
-- produce — nunca escrita a mano por otra ruta. Nullable: la subida
-- (Fase 2a, Etapa 0) inserta la fila con `raw_text` y `facts_json = NULL`;
-- la extracción real contra un modelo vivo (Fase 2b, Etapa A) rellena
-- `facts_json` después, en un UPDATE aparte — son dos pasos con historias
-- de verificación distintas (uno es plumbing, el otro es fidelidad de un
-- LLM) y no tenía sentido fingir el segundo con un cliente falso solo para
-- poder insertar la fila. El texto crudo y los hechos se borran por la
-- política de retención (§8.3: 30 días de gracia tras vencer la
-- suscripción sin renovar) o a solicitud explícita del usuario — ninguna
-- de las dos cosas vive en el schema, son jobs/rutas aparte que operan
-- sobre esta tabla.
CREATE TABLE IF NOT EXISTS cv_profiles (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id     UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    raw_text    TEXT NOT NULL CHECK (char_length(raw_text) <= 6000),
    facts_json  JSONB,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (user_id)
);
-- Corrección aditiva (Fase 2a, 2026-08-07): la tabla se creó en Fase 0 con
-- `facts_json JSONB NOT NULL`; idempotente re-ejecutar aunque ya esté
-- nullable.
ALTER TABLE cv_profiles ALTER COLUMN facts_json DROP NOT NULL;
-- Corrección aditiva (Fase 9, docs/CV-GENERATION-PLAN.md §8.3): el job de
-- limpieza por retención pone `raw_text = NULL` 30 días después de que
-- vence la suscripción sin renovar (ver cv-retention-repository.ts) —
-- necesita poder ser NULL. El CHECK de longitud no se toca: en Postgres
-- un CHECK sobre una columna NULL evalúa a NULL, no a false, así que una
-- fila con `raw_text = NULL` sigue pasando la restricción sin cambiarla.
ALTER TABLE cv_profiles ALTER COLUMN raw_text DROP NOT NULL;

-- 12. Tabla `cv_generations`: un CV generado/editado para una vacante
-- específica (docs/CV-GENERATION-PLAN.md §3.2/§9.5, Fase 0). `job_id` usa
-- `ON DELETE SET NULL`, no CASCADE — `jobs` purga filas viejas
-- (purgeOldJobs()) independientemente de si un usuario ya pagó créditos
-- por generar un CV para esa vacante; perder esa vacante del corpus no
-- debe borrar el CV que el usuario ya generó y puede seguir editando/
-- descargando. `job_title`/`job_company` son una copia fija tomada al
-- momento de generar, precisamente para que el CV siga teniendo contexto
-- legible aun si `job_id` queda NULL después. `model_option`
-- ('standard'|'premium'|'compare') y `credits_charged` quedan siempre
-- poblados — la cuota de Pro Y Pro Max se verifica igual, sumando
-- `credits_charged` (Pro cobra 1 por generación/regeneración; ver
-- src/cv/quota.ts y la corrección de Fase 4 en §6.2 — `COUNT(*)` de filas
-- no sirve para Pro porque `UNIQUE (user_id, job_id)` limita a una fila
-- por vacante sin importar cuántas veces se regenere).
-- `generated_document_json` es inmutable (lo que salió del pipeline);
-- `document_json` es el estado actual, mutado por cada guardado del
-- editor — Etapa F siempre renderiza este último. `UNIQUE (user_id,
-- job_id)` — reabrir "Ajustar CV" en la misma vacante siempre resuelve a
-- la misma fila (§9.2); los NULL de `job_id` tras una purga no chocan
-- entre sí (comportamiento estándar de UNIQUE en Postgres). "Inmutable"
-- arriba es sobre el pipeline normal (nunca lo pisa un guardado del
-- editor) — el job de retención (Fase 9, §8.3, cv-retention-repository.ts)
-- SÍ pone ambos campos en NULL 30 días después de vencer la suscripción
-- sin renovar; el resto de la fila (metadata de auditoría/cuota ya
-- cobrada) se conserva.
CREATE TABLE IF NOT EXISTS cv_generations (
    id                       UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id                  UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    job_id                   UUID REFERENCES jobs(id) ON DELETE SET NULL,
    job_title                VARCHAR(500) NOT NULL,
    job_company              VARCHAR(255) NOT NULL,
    status                   VARCHAR(20) NOT NULL DEFAULT 'reserved', -- 'reserved' | 'completed' | 'failed'
    model_option             VARCHAR(20) NOT NULL,                   -- 'standard' | 'premium' | 'compare'
    credits_charged          INTEGER NOT NULL,
    generated_document_json  JSONB,
    document_json            JSONB,
    -- Fase 10 de docs/RESUME-STUDIO-PLAN.md — qué CvTemplateSpec usar al
    -- renderizar PDF/preview (src/cv/templates/*.ts). Nunca afecta
    -- document_json/generated_document_json ni dispara el pipeline de IA
    -- — cambiar de plantilla es puramente de presentación. Default
    -- explícito 'ats_classic' = el único layout que existía antes de
    -- esta fase, así que toda fila vieja renderiza EXACTAMENTE igual que
    -- siempre sin necesitar backfill.
    template_id              VARCHAR(50) NOT NULL DEFAULT 'ats_classic',
    edited_at                TIMESTAMPTZ,
    created_at               TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at               TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (user_id, job_id)
);

CREATE INDEX IF NOT EXISTS idx_cv_generations_user_created ON cv_generations (user_id, created_at DESC);

-- Fase 10 de docs/RESUME-STUDIO-PLAN.md — aditivo para despliegues donde
-- `cv_generations` ya existía antes de esta fase (mismo patrón que
-- `resume_studio_beta`/`preferred_roles` arriba: la definición de
-- CREATE TABLE de arriba ya la trae para un deploy nuevo desde cero,
-- esta línea es la que de verdad importa contra la BD real).
ALTER TABLE cv_generations ADD COLUMN IF NOT EXISTS template_id VARCHAR(50) NOT NULL DEFAULT 'ats_classic';

-- 13. Tabla `llm_response_cache`: cache por hash de cada llamada al
-- gateway nativo de este subproyecto (docs/CV-GENERATION-PLAN.md §6.1,
-- Fase 0/1) — puerto de `packages/models/src/gateway.ts` del proyecto
-- raíz, pero en Postgres en vez de `var/llm-cache/*.json` porque Render
-- free tier tiene disco efímero (se pierde en cada redeploy, y con él la
-- cuenta de qué ya se generó). `key` es el sha256 de
-- (prompt+version+model+system+user), igual que el gateway original.
CREATE TABLE IF NOT EXISTS llm_response_cache (
    key         VARCHAR(64) PRIMARY KEY,
    output_json JSONB NOT NULL,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Fase 2 de docs/RESUME-STUDIO-PLAN.md — fix de la cache key compartida,
-- hecho ANTES de que exista el primer proveedor BYOK, no después. `key`
-- (arriba) ya deja de ser puramente global desde que model-gateway.ts
-- empieza a incluir user_id/provider_id en el hash para llamadas
-- financiadas con la key propia de un usuario (nunca para el fallback del
-- operador, que sigue exactamente igual que hoy) — estas dos columnas son
-- la copia consultable/limpiable de esa misma decisión, no una fuente de
-- verdad alternativa. `user_id` con ON DELETE CASCADE es lo que hace que
-- borrar una cuenta también borre su cache scoped (nunca queda huérfano
-- reteniendo fragmentos de su CV/vacante indefinidamente — no hay TTL en
-- esta tabla, ver nota de la auditoría del plan aprobado). NULL en ambas
-- columnas = entrada compartida/global, exactamente el comportamiento
-- actual, cero regresión.
ALTER TABLE llm_response_cache ADD COLUMN IF NOT EXISTS user_id UUID REFERENCES users(id) ON DELETE CASCADE;
ALTER TABLE llm_response_cache ADD COLUMN IF NOT EXISTS provider_id VARCHAR(50);
CREATE INDEX IF NOT EXISTS idx_llm_response_cache_user ON llm_response_cache (user_id) WHERE user_id IS NOT NULL;

-- 14. Tabla `llm_usage_ledger`: costo real de cada llamada LLM del
-- pipeline de CV (docs/CV-GENERATION-PLAN.md §6.1/§6.2, Fase 0/1) — mismo
-- motivo que la tabla anterior, Postgres en vez de `var/llm-usage.jsonl`.
-- Es la fuente del circuit breaker diario (`SUM(cost_usd) WHERE ts >=
-- hoy AND cached = false`, §6.1) y del registro de costo real aunque una
-- generación termine en `status = 'failed'` y no se cobre en créditos al
-- usuario (§6.2 paso 5) — el gasto en dólares sí ocurrió y debe quedar
-- visible independientemente de si se cobró o no.
CREATE TABLE IF NOT EXISTS llm_usage_ledger (
    id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    ts                TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    user_id           UUID REFERENCES users(id) ON DELETE CASCADE,
    stage             VARCHAR(20) NOT NULL,   -- 'extract' | 'draft' | 'critique' | 'regenerate'
    model             VARCHAR(100) NOT NULL,
    input_tokens      INTEGER NOT NULL,
    output_tokens     INTEGER NOT NULL,
    cost_usd          NUMERIC NOT NULL,
    cached            BOOLEAN NOT NULL DEFAULT FALSE,
    cv_generation_id  UUID REFERENCES cv_generations(id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_llm_usage_ledger_ts ON llm_usage_ledger (ts);

-- 15. Tabla `user_ai_credentials`: credenciales BYOK cifradas (Fase 3 de
-- docs/RESUME-STUDIO-PLAN.md, plan aprobado 2026-08-09 en §3.2). Inerte —
-- nada la llama todavía; `credential-crypto.ts` (esta misma fase) trae el
-- módulo de cifrado, `credential-resolver.ts` (Fase 5) es quien la va a
-- leer de verdad. Es el dato más sensible que este proyecto va a guardar
-- jamás — más que el CV crudo de `cv_profiles` — así que RLS se habilita
-- en esta MISMA migración, nunca como follow-up (regla explícita del plan
-- aprobado, ver la nota "defense-in-depth" más abajo sobre qué pasa si no).
CREATE TABLE IF NOT EXISTS user_ai_credentials (
    id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id        UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    provider_id    VARCHAR(50) NOT NULL,
    label          VARCHAR(100),
    last4          VARCHAR(4) NOT NULL,       -- para mostrar "····3f2a", nunca la key completa
    ciphertext     BYTEA NOT NULL,
    iv             BYTEA NOT NULL,            -- 12 bytes aleatorios, único por fila, nunca reusado
    auth_tag       BYTEA NOT NULL,            -- tag de AES-256-GCM
    key_version    INTEGER NOT NULL DEFAULT 1, -- rotación futura de BYOK_ENCRYPTION_KEY sin migración big-bang
    validated_at   TIMESTAMPTZ,
    created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (user_id, provider_id)
);

-- =============================================================================
-- P2 — Observabilidad de ejecuciones (docs/PROD-IMPROVEMENTS-PLAN.md,
-- openspec/changes/archive/p2-run-observability). Aditivo: no altera tablas
-- existentes. `scrape_runs` = una fila por tick (scrape-tick CO/VE,
-- browser-tick); `source_attempts` = una fila por fuente × rol × etapa.
-- Escritas por src/observability/run-telemetry.ts vía src/db/run-repository.ts;
-- un fallo aquí nunca impide guardar vacantes. Nunca se guarda el mensaje de
-- error crudo (puede contener URLs con credenciales), solo `error_class`.
-- tests/validate-run-observability.ts aplica este bloque BEGIN/END tal cual.
-- =============================================================================
-- BEGIN p2-run-observability
CREATE TABLE IF NOT EXISTS scrape_runs (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    workflow        VARCHAR(50)  NOT NULL,               -- 'scrape-tick' | 'browser-tick'
    trigger         VARCHAR(30)  NOT NULL,               -- GITHUB_EVENT_NAME | 'manual' | 'test'
    is_test         BOOLEAN      NOT NULL DEFAULT FALSE,
    country         VARCHAR(2),                          -- NULL = tick multi-país (navegador)
    git_sha         VARCHAR(40),
    gh_repository   VARCHAR(200),
    gh_workflow     VARCHAR(200),
    gh_run_id       VARCHAR(20),
    gh_run_attempt  INTEGER,
    status          VARCHAR(20)  NOT NULL DEFAULT 'running'
                    CHECK (status IN ('running', 'success', 'empty', 'partial', 'failed', 'timeout', 'interrupted', 'skipped')),
    reason          VARCHAR(100),
    started_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    heartbeat_at    TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    finished_at     TIMESTAMPTZ,
    reconciled_at   TIMESTAMPTZ,
    attempts_total  INTEGER      NOT NULL DEFAULT 0,
    jobs_received   INTEGER      NOT NULL DEFAULT 0,
    jobs_new        INTEGER      NOT NULL DEFAULT 0,
    jobs_duplicate  INTEGER      NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_scrape_runs_started ON scrape_runs (started_at DESC, id DESC);
CREATE INDEX IF NOT EXISTS idx_scrape_runs_running_heartbeat ON scrape_runs (heartbeat_at) WHERE status = 'running';

CREATE TABLE IF NOT EXISTS source_attempts (
    id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    run_id           UUID NOT NULL REFERENCES scrape_runs(id) ON DELETE CASCADE,
    source_name      VARCHAR(100) NOT NULL,
    role_name        VARCHAR(255),                       -- NULL = catálogo global / navegador
    stage            VARCHAR(20)  NOT NULL CHECK (stage IN ('listing', 'detail', 'verification')),
    status           VARCHAR(20)  NOT NULL DEFAULT 'running'
                     CHECK (status IN ('running', 'success', 'empty', 'partial', 'failed', 'timeout', 'interrupted',
                                       'skipped', 'blocked', 'misconfigured', 'rate_limited', 'quota_exhausted',
                                       'schema_changed')),
    reason           VARCHAR(100),
    error_class      VARCHAR(100),
    started_at       TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    finished_at      TIMESTAMPTZ,
    duration_ms      INTEGER,
    received_count   INTEGER,
    valid_count      INTEGER,
    filtered_count   INTEGER,
    new_count        INTEGER,
    duplicate_count  INTEGER,
    failed_count     INTEGER,
    request_count    INTEGER,
    bytes_received   BIGINT,                             -- NULL = la fuente no lo reporta (nunca inventado)
    cost_usd         NUMERIC(12, 6)                      -- NULL = sin coste conocido
);
CREATE INDEX IF NOT EXISTS idx_source_attempts_run ON source_attempts (run_id, started_at, id);
CREATE INDEX IF NOT EXISTS idx_source_attempts_source ON source_attempts (source_name, started_at DESC);

ALTER TABLE scrape_runs ENABLE ROW LEVEL SECURITY;
ALTER TABLE source_attempts ENABLE ROW LEVEL SECURITY;
-- END p2-run-observability

-- BEGIN p3-execution-deadlines
-- 13. Tabla `scrape_leases` (P3, openspec/changes/p3-execution-deadlines):
-- reclamación atómica de un par (rol, fuente) para que dos ticks solapados
-- nunca scrapeen lo mismo a la vez.
--
-- Tabla propia y NO columnas en `role_source_runs`, por un motivo concreto:
-- markRoleForImmediateRescan() (src/server.ts, endpoint autenticado de
-- rescan) borra por completo las filas de `role_source_runs` de ese rol.
-- Un lease
-- guardado ahí desaparecería con un rescan manual en pleno scrape, dejando el par
-- reclamable por un segundo tick mientras el primero sigue trabajando —
-- exactamente la carrera que el lease existe para evitar. Además
-- `role_source_runs` aloja el centinela `__global__`, cuya semántica de
-- last_run_at no debe perturbarse al reclamar.
--
-- Un proceso muerto no libera nada: para eso está expires_at, refrescado por
-- el mismo latido de 60 s de scrape_runs (P2). No hace falta reconciliación
-- aparte.
CREATE TABLE IF NOT EXISTS scrape_leases (
    role_name    VARCHAR(255) NOT NULL,
    source_name  VARCHAR(100) NOT NULL,
    run_id       UUID NOT NULL REFERENCES scrape_runs(id) ON DELETE CASCADE,
    country      VARCHAR(8)  NOT NULL,
    acquired_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    heartbeat_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    expires_at   TIMESTAMPTZ NOT NULL,
    PRIMARY KEY (role_name, source_name)
);
CREATE INDEX IF NOT EXISTS idx_scrape_leases_expiry ON scrape_leases (expires_at);
CREATE INDEX IF NOT EXISTS idx_scrape_leases_run ON scrape_leases (run_id);

ALTER TABLE scrape_leases ENABLE ROW LEVEL SECURITY;
-- END p3-execution-deadlines

-- BEGIN job-seo-v2
-- Job SEO V2, fases B/C/D (docs/JOB-SEO-ARCHITECTURE-V2.md). Puramente
-- aditivo e idempotente; tests/validate-job-seo-v2.ts lo aplica dos veces.
--
-- Dos conceptos separados a propósito, nunca un único "publicado":
--   * visible para el usuario = is_active (sin cambios: toda vacante activa
--     conserva su página 200, su enlace a la fuente y su lugar en el dashboard);
--   * apta para Google = seo_ready, escrito SOLO por evaluateGoogleJobReadiness()
--     (src/lib/google-job-readiness.ts). robots, JobPosting, sitemap e Indexing
--     API leen esta misma decisión — no hay cuatro definiciones de "suficiente".
--
-- detail_status: 'pending' | 'retry' | 'no_detail' | 'failed' | 'unsupported'
--   | 'complete' | 'rejected' | 'backlog'. NULL = fila legada aún sin clasificar
--   (scripts/classify-job-readiness.ts). 'backlog' = legada sin descripción de
--   una fuente con fetchDetail: NUNCA la toma el drenaje del tick; solo el
--   backfill histórico, que requiere autorización aparte.
ALTER TABLE jobs ADD COLUMN IF NOT EXISTS detail_status VARCHAR(20);
ALTER TABLE jobs ADD COLUMN IF NOT EXISTS detail_attempts SMALLINT NOT NULL DEFAULT 0;
ALTER TABLE jobs ADD COLUMN IF NOT EXISTS detail_next_attempt_at TIMESTAMPTZ;
-- Clase de error o código de rechazo, nunca un mensaje crudo (regla de P4).
ALTER TABLE jobs ADD COLUMN IF NOT EXISTS detail_last_error VARCHAR(100);
-- Ya existe en producción (bloque de detalle, nunca escrita hasta ahora):
-- repetida aquí para que este bloque sea autosuficiente. Ahora = cuándo se
-- obtuvo el texto de la fuente.
ALTER TABLE jobs ADD COLUMN IF NOT EXISTS description_fetched_at TIMESTAMPTZ;
-- 'listing' | 'detail': de dónde salió el texto guardado en description.
ALTER TABLE jobs ADD COLUMN IF NOT EXISTS description_source VARCHAR(20);
-- 'full' | 'snippet': lo declara el adaptador (Torre tagline, Jooble snippet).
ALTER TABLE jobs ADD COLUMN IF NOT EXISTS description_kind VARCHAR(20);
-- 'fully_remote' | 'hybrid' | 'onsite'. NULL = la fuente no lo dijo. Nunca se
-- deduce del texto "Remoto" ni del tick que descubrió la vacante.
ALTER TABLE jobs ADD COLUMN IF NOT EXISTS remote_type VARCHAR(20);
-- ISO 3166-1 alpha-2 de los países que la FUENTE declara elegibles.
ALTER TABLE jobs ADD COLUMN IF NOT EXISTS applicant_countries JSONB;
-- Vencimiento publicado por la fuente. NULL = desconocido (se omite validThrough).
ALTER TABLE jobs ADD COLUMN IF NOT EXISTS valid_through TIMESTAMPTZ;
ALTER TABLE jobs ADD COLUMN IF NOT EXISTS seo_ready BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE jobs ADD COLUMN IF NOT EXISTS seo_reasons JSONB NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE jobs ADD COLUMN IF NOT EXISTS seo_evaluated_at TIMESTAMPTZ;
-- Primera transición a apta. `WHERE seo_ready_at IS NULL` = URL_UPDATED una sola vez.
ALTER TABLE jobs ADD COLUMN IF NOT EXISTS seo_ready_at TIMESTAMPTZ;
ALTER TABLE jobs ADD COLUMN IF NOT EXISTS content_hash VARCHAR(64);
-- Cambio real de contenido. NULL en filas legadas (fecha desconocida): el
-- sitemap omite <lastmod> en vez de inventarlo.
ALTER TABLE jobs ADD COLUMN IF NOT EXISTS content_updated_at TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS idx_jobs_detail_due
  ON jobs (detail_next_attempt_at) WHERE detail_status IN ('pending', 'retry');
CREATE INDEX IF NOT EXISTS idx_jobs_seo_ready
  ON jobs (published_at DESC, id DESC) WHERE seo_ready = TRUE AND is_active = TRUE;

-- indexing_queue: estados 'pending' | 'sent' | 'failed' | 'superseded'.
-- 'superseded' es terminal y no enviable: conserva el historial en vez de borrarlo.
-- priority: 1 = URL_DELETED legítimo, 2 = recién apta, 3 = cambio real de una
-- ya apta, 4 = reconciliación/histórico, 5 = fila anterior a este bloque.
ALTER TABLE indexing_queue ADD COLUMN IF NOT EXISTS job_id UUID;
ALTER TABLE indexing_queue ADD COLUMN IF NOT EXISTS priority SMALLINT NOT NULL DEFAULT 5;
ALTER TABLE indexing_queue ADD COLUMN IF NOT EXISTS content_hash VARCHAR(64);
ALTER TABLE indexing_queue ADD COLUMN IF NOT EXISTS superseded_at TIMESTAMPTZ;
ALTER TABLE indexing_queue ADD COLUMN IF NOT EXISTS superseded_reason VARCHAR(40);
CREATE INDEX IF NOT EXISTS idx_indexing_queue_send_order
  ON indexing_queue (priority, created_at) WHERE status = 'pending';
CREATE INDEX IF NOT EXISTS idx_indexing_queue_job ON indexing_queue (job_id) WHERE job_id IS NOT NULL;
-- Lookups by URL (idempotent enqueue, purge supersession, queue cleanup).
CREATE INDEX IF NOT EXISTS idx_indexing_queue_url_type ON indexing_queue (url, notification_type);

-- Idempotencia: una sola notificación pendiente por (url, tipo). Producción
-- tiene hoy duplicados pendientes, así que el índice único solo se crea cuando
-- ya no quedan (después de scripts/cleanup-indexing-queue.ts --apply); hasta
-- entonces el INSERT ... WHERE NOT EXISTS del código da la misma garantía
-- para las filas nuevas. Re-ejecutar este bloque es seguro en ambos estados.
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_indexes WHERE indexname = 'uq_indexing_queue_pending_url_type')
     AND NOT EXISTS (
       SELECT 1 FROM indexing_queue WHERE status = 'pending'
       GROUP BY url, notification_type HAVING COUNT(*) > 1
     ) THEN
    CREATE UNIQUE INDEX uq_indexing_queue_pending_url_type
      ON indexing_queue (url, notification_type) WHERE status = 'pending';
  END IF;
END $$;
-- END job-seo-v2

-- BEGIN source-closure
-- Cierre confirmado por la fuente (src/queue/source-closure.ts, 2026-10-04).
-- Aditivo e idempotente; lo aplica scripts/migrate-source-closure.ts.
-- source_checked_at = última vez que se le preguntó a la FUENTE si la vacante
-- sigue abierta. NULL = nunca. Es solo el cursor de rotación del chequeo: no
-- cambia visibilidad, SEO ni orden del dashboard.
ALTER TABLE jobs ADD COLUMN IF NOT EXISTS source_checked_at TIMESTAMPTZ;
CREATE INDEX IF NOT EXISTS idx_jobs_source_closure
  ON jobs (source, source_checked_at NULLS FIRST, published_at) WHERE is_active = TRUE;
-- END source-closure

-- BEGIN job-freshness
-- Vacantes vencidas no vuelven (src/lib/job-freshness.ts, 2026-10-04).
-- Aditivo e idempotente; lo aplica scripts/migrate-job-freshness.ts.
-- Una fila por URL (url_hash, mismo hash que jobs.url_hash) que se borró por
-- vencida: más de 30 días publicada, validThrough pasado o cerrada en la
-- fuente. saveJobs() no reinserta esas URLs: sin esto, una fuente que sigue
-- listando una oferta vieja sin fecha propia (Magneto, textos de fecha no
-- reconocidos → "ahora") la haría volver como nueva al tick siguiente.
-- purgeOldJobs() poda las filas de más de 180 días. RLS sin políticas, igual
-- que el resto (ver el bloque ROW LEVEL SECURITY y su REVOKE al final).
CREATE TABLE IF NOT EXISTS expired_job_urls (
    url_hash    TEXT PRIMARY KEY,
    expired_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    reason      TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_expired_job_urls_expired_at ON expired_job_urls (expired_at);
ALTER TABLE expired_job_urls ENABLE ROW LEVEL SECURITY;
-- END job-freshness

-- BEGIN job-archive
-- Private job facts only, never candidates/applications. No FK to the live
-- corpus: rows move here atomically when they leave jobs. Retain 180 days.
CREATE TABLE IF NOT EXISTS archived_jobs (
    job_id UUID PRIMARY KEY,
    url_hash TEXT NOT NULL,
    archived_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    reason TEXT NOT NULL CHECK (reason IN ('age_limit', 'source_deadline', 'unseen', 'source_closed')),
    snapshot JSONB NOT NULL CHECK (jsonb_typeof(snapshot) = 'object')
);
CREATE INDEX IF NOT EXISTS idx_archived_jobs_hash ON archived_jobs (url_hash);
CREATE INDEX IF NOT EXISTS idx_archived_jobs_date ON archived_jobs (archived_at, job_id);
ALTER TABLE archived_jobs ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON archived_jobs FROM PUBLIC;
DO $archive_revoke$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    REVOKE ALL ON archived_jobs FROM anon;
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    REVOKE ALL ON archived_jobs FROM authenticated;
  END IF;
END
$archive_revoke$;
-- END job-archive

-- BEGIN company-identity
-- Claves de identidad de empresa/vacante (src/lib/company-identity.ts,
-- 2026-10-05). Aditivo e idempotente; lo aplica
-- scripts/migrate-company-identity.ts (que además rellena las filas viejas).
-- GENERADO desde companyIdentitySchemaSql(): no editar a mano —
-- tests/validate-company-identity.test.ts exige que coincidan byte a byte.
ALTER TABLE jobs ADD COLUMN IF NOT EXISTS title_key TEXT;
ALTER TABLE jobs ADD COLUMN IF NOT EXISTS company_key TEXT;
ALTER TABLE jobs ADD COLUMN IF NOT EXISTS location_key TEXT;
CREATE OR REPLACE FUNCTION jobs_set_identity_keys() RETURNS trigger LANGUAGE plpgsql AS $fn$
BEGIN
  NEW.title_key := regexp_replace(translate(lower(COALESCE(NEW.title, '')), 'áàäâãåāéèëêēíìïîīóòöôõōúùüûūñç', 'aaaaaaaeeeeeiiiiioooooouuuuunc'), '[^a-z0-9]+', '', 'g');
  NEW.company_key := replace(regexp_replace(regexp_replace(regexp_replace(trim(regexp_replace(translate(lower(COALESCE(NEW.company, 'confidencial')), 'áàäâãåāéèëêēíìïîīóòöôõōúùüûūñç', 'aaaaaaaeeeeeiiiiioooooouuuuunc'), '[^a-z0-9]+', ' ', 'g')), '( (s a s|sas|s a|sa|ltda|limitada|e s p|esp|bic|inc|llc|ltd|corp|s de r l|srl|ca|c a))+$', ''), '(?<! de| del) (colombia|venezuela)$', ''), '( (s a s|sas|s a|sa|ltda|limitada|e s p|esp|bic|inc|llc|ltd|corp|s de r l|srl|ca|c a))+$', ''), ' ', '');
  NEW.location_key := replace(regexp_replace(trim(regexp_replace(split_part(translate(lower(COALESCE(NULLIF(trim(NEW.location), ''), CASE NEW.country WHEN 'VE' THEN 'venezuela' ELSE 'colombia' END)), 'áàäâãåāéèëêēíìïîīóòöôõōúùüûūñç', 'aaaaaaaeeeeeiiiiioooooouuuuunc'), ',', 1), '[^a-z0-9]+', ' ', 'g')), '^(greater |area metropolitana (de |del )?)| (metropolitan area|area metropolitana|d c)$', '', 'g'), ' ', '');
  RETURN NEW;
END
$fn$;
DROP TRIGGER IF EXISTS trg_jobs_identity_keys ON jobs;
CREATE TRIGGER trg_jobs_identity_keys
  BEFORE INSERT OR UPDATE OF title, company, location, country ON jobs
  FOR EACH ROW EXECUTE FUNCTION jobs_set_identity_keys();
-- END company-identity

-- Supabase Security Advisor "Function Search Path Mutable" (2026-10-25):
-- the trigger only calls pg_catalog built-ins, so an empty search_path is
-- behavior-neutral (verified on production with a rolled-back probe). Kept
-- outside the generated company-identity block, which must stay byte-equal.
ALTER FUNCTION jobs_set_identity_keys() SET search_path = '';

-- =============================================================================
-- ROW LEVEL SECURITY: every read/write from this app goes through the `pool`
-- (direct `pg` connection as the `postgres` role, which has BYPASSRLS — see
-- src/db/client.ts) or from GitHub Actions cron scripts using the same
-- connection string. The frontend's supabase-js client (anon key, browser)
-- is only ever used for supabase.auth.* (Supabase Auth/GoTrue), never to
-- query these tables directly. No table here has an anon/authenticated
-- PostgREST use case, so RLS is enabled with zero policies: PostgREST
-- (anon/authenticated roles) is denied by default, `postgres` is unaffected.
-- Without this, Supabase's PostgREST exposes every one of these tables —
-- including `users` and `transactions` — to anyone with the project URL and
-- the public anon key.
-- =============================================================================
ALTER TABLE jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE search_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE social_posts ENABLE ROW LEVEL SECURITY;
ALTER TABLE transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE role_source_runs ENABLE ROW LEVEL SECURITY;
ALTER TABLE source_circuit_state ENABLE ROW LEVEL SECURITY;
ALTER TABLE indexing_queue ENABLE ROW LEVEL SECURITY;
ALTER TABLE company_reputation ENABLE ROW LEVEL SECURITY;
ALTER TABLE company_reputation_alias ENABLE ROW LEVEL SECURITY;
ALTER TABLE cv_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE cv_generations ENABLE ROW LEVEL SECURITY;
ALTER TABLE llm_response_cache ENABLE ROW LEVEL SECURITY;
ALTER TABLE llm_usage_ledger ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_ai_credentials ENABLE ROW LEVEL SECURITY;

-- Defense-in-depth on top of the RLS-with-zero-policies block above: Supabase
-- grants anon/authenticated broad SELECT/INSERT/UPDATE/DELETE on every
-- `public` table by default (confirmed live via information_schema —
-- 2026-08-02 security audit). RLS alone already blocks all of that today
-- (verified with the real anon key: every table returns [] on SELECT, a
-- write attempt gets a clean 42501 RLS-violation, no schema leaked) — but it
-- is the ONLY thing blocking it. If anyone ever adds a single permissive RLS
-- policy to any one of these tables later (even by accident, e.g. via
-- Supabase Studio's "add policy" wizard while debugging something unrelated),
-- these pre-existing grants mean that table's data is immediately reachable
-- with the public anon key — no second gate catches the mistake. Explicitly
-- revoking removes that fallback exposure regardless of what RLS policies
-- exist later; `postgres` (this app's own connection, see src/db/client.ts)
-- has BYPASSRLS and is unaffected by any of this.
REVOKE ALL ON jobs, search_roles, users, social_posts, transactions,
  role_source_runs, source_circuit_state, indexing_queue, company_reputation,
  company_reputation_alias, cv_profiles, cv_generations, llm_response_cache,
  llm_usage_ledger, user_ai_credentials, scrape_runs, source_attempts,
  scrape_leases, expired_job_urls
  FROM anon, authenticated;

-- BEGIN direct-employers
-- Empresas y sus vacantes oficiales, leídas del ATS de cada empresa
-- (docs/adr/0006-direct-employers.md). Aditivo e idempotente; lo aplica
-- scripts/migrate-direct-employers.ts. Corpus separado: sin FK ni trigger
-- hacia jobs — las vacantes oficiales nunca se mezclan con las de bolsas.
-- Los valores de ats_type / status / discovery_origin se validan en la app
-- (src/direct/types.ts); la BD solo exige formato, para que sumar un ATS
-- (Workday, SuccessFactors… fase D5) nunca requiera DROP CONSTRAINT.
CREATE TABLE IF NOT EXISTS employers (
    id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    slug              VARCHAR(120) UNIQUE NOT NULL,
    display_name      VARCHAR(255) NOT NULL,
    company_key       TEXT NOT NULL,
    website_domain    VARCHAR(255),
    nit               VARCHAR(20),
    discovery_origin  VARCHAR(30) NOT NULL DEFAULT 'manual'
                      CHECK (discovery_origin ~ '^[a-z0-9_]{2,30}$'),
    created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_employers_company_key ON employers (company_key);
-- Cada forma en que las bolsas escriben a la empresa (company_key de jobs) →
-- la empresa. Curado, nunca fuzzy-match; una clave apunta a una sola empresa.
CREATE TABLE IF NOT EXISTS employer_aliases (
    company_key  TEXT PRIMARY KEY,
    employer_id  UUID NOT NULL REFERENCES employers(id) ON DELETE CASCADE,
    created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_employer_aliases_employer ON employer_aliases (employer_id);
CREATE TABLE IF NOT EXISTS employer_sources (
    id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    employer_id           UUID NOT NULL REFERENCES employers(id) ON DELETE CASCADE,
    ats_type              VARCHAR(30) NOT NULL
                          CHECK (ats_type ~ '^[a-z0-9_]{2,30}$'),
    ats_ref               VARCHAR(200) NOT NULL,
    portal_url            TEXT NOT NULL,
    enabled               BOOLEAN NOT NULL DEFAULT TRUE,
    status                VARCHAR(20) NOT NULL DEFAULT 'unverified'
                          CHECK (status ~ '^[a-z_]{2,20}$'),
    last_run_at           TIMESTAMPTZ,
    last_ok_at            TIMESTAMPTZ,
    last_board_total      INTEGER,
    last_colombia_total   INTEGER,
    consecutive_failures  INTEGER NOT NULL DEFAULT 0,
    consecutive_suspect   INTEGER NOT NULL DEFAULT 0,
    last_error            VARCHAR(300),
    created_at            TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (ats_type, ats_ref)
);
CREATE INDEX IF NOT EXISTS idx_employer_sources_due ON employer_sources (enabled, last_run_at);
CREATE TABLE IF NOT EXISTS direct_jobs (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    employer_source_id  UUID NOT NULL REFERENCES employer_sources(id) ON DELETE CASCADE,
    employer_id         UUID NOT NULL REFERENCES employers(id) ON DELETE CASCADE,
    external_id         VARCHAR(200) NOT NULL,
    title               VARCHAR(500) NOT NULL,
    location_raw        VARCHAR(500),
    city                VARCHAR(120),
    country             VARCHAR(2) NOT NULL DEFAULT 'CO',
    workplace           VARCHAR(10) CHECK (workplace IN ('onsite', 'hybrid', 'remote')),
    apply_url           TEXT NOT NULL,
    description_text    TEXT,
    department          VARCHAR(255),
    employment_type     VARCHAR(100),
    -- Solo la fecha que declara el ATS; NULL = desconocida (nunca inventada).
    published_at        TIMESTAMPTZ,
    valid_through       TIMESTAMPTZ,
    first_seen_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    last_seen_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    missing_count       SMALLINT NOT NULL DEFAULT 0,
    closed_at           TIMESTAMPTZ,
    content_hash        VARCHAR(64) NOT NULL,
    UNIQUE (employer_source_id, external_id)
);
CREATE INDEX IF NOT EXISTS idx_direct_jobs_employer_open ON direct_jobs (employer_id) WHERE closed_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_direct_jobs_closed ON direct_jobs (closed_at) WHERE closed_at IS NOT NULL;
ALTER TABLE employers ENABLE ROW LEVEL SECURITY;
ALTER TABLE employer_aliases ENABLE ROW LEVEL SECURITY;
ALTER TABLE employer_sources ENABLE ROW LEVEL SECURITY;
ALTER TABLE direct_jobs ENABLE ROW LEVEL SECURITY;
-- Mismo REVOKE defensivo que el resto (bloque ROW LEVEL SECURITY de arriba;
-- este bloque va al final porque esas tablas no existen antes). Los
-- roles anon/authenticated solo existen en Supabase; en el Postgres desechable
-- de las pruebas el bloque es un no-op.
DO $revoke$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon')
     AND EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    REVOKE ALL ON employers, employer_aliases, employer_sources, direct_jobs FROM anon, authenticated;
  END IF;
END
$revoke$;
-- END direct-employers

-- BEGIN direct-discovery
-- Descubrimiento de empresas con portal propio (docs/adr/0006-direct-employers.md
-- §7.1, fase D3). Aditivo e idempotente; lo aplica
-- scripts/migrate-direct-employers.ts junto al bloque direct-employers. Una
-- fila por candidato del directorio (company_key de jobs). Lo no verificado y
-- los ATS sin conector viven solo aquí: employers / employer_sources reciben
-- únicamente candidatos verified. Estados validados en la app
-- (src/direct/discovery/probe.ts); la BD solo exige formato.
CREATE TABLE IF NOT EXISTS employer_discovery (
    id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    company_key        TEXT UNIQUE NOT NULL,
    company_name       VARCHAR(255) NOT NULL,
    directory_count    INTEGER NOT NULL DEFAULT 0,
    website_domain     VARCHAR(255),
    -- De dónde salió el dominio; solo un origen con evidencia lo pone aquí.
    domain_origin      VARCHAR(30) CHECK (domain_origin ~ '^[a-z0-9_]{2,30}$'),
    name_probe_status  VARCHAR(20) NOT NULL DEFAULT 'pending' CHECK (name_probe_status ~ '^[a-z_]{2,20}$'),
    site_probe_status  VARCHAR(20) NOT NULL DEFAULT 'pending' CHECK (site_probe_status ~ '^[a-z_]{2,20}$'),
    decision           VARCHAR(20) NOT NULL DEFAULT 'pending' CHECK (decision ~ '^[a-z_]{2,20}$'),
    decision_reason    VARCHAR(300),
    decided_by         VARCHAR(10) CHECK (decided_by IN ('auto', 'human')),
    decided_at         TIMESTAMPTZ,
    rule_version       VARCHAR(20),
    employer_id        UUID REFERENCES employers(id) ON DELETE SET NULL,
    -- Última evidencia: {boards, site} — sin HTML, solo pares ATS, URLs y conteos.
    evidence           JSONB NOT NULL DEFAULT '{}'::jsonb,
    -- Bitácora de decisiones (append-only): nunca se reescribe una entrada.
    history            JSONB NOT NULL DEFAULT '[]'::jsonb,
    attempts           INTEGER NOT NULL DEFAULT 0,
    last_probed_at     TIMESTAMPTZ,
    next_probe_at      TIMESTAMPTZ,
    created_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at         TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_employer_discovery_due ON employer_discovery (decision, next_probe_at, directory_count DESC);
ALTER TABLE employer_discovery ENABLE ROW LEVEL SECURITY;
DO $revoke$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon')
     AND EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    REVOKE ALL ON employer_discovery FROM anon, authenticated;
  END IF;
END
$revoke$;
-- END direct-discovery

-- BEGIN direct-projection
-- Proyección de vacantes oficiales en `jobs` (docs/adr/0006-direct-employers.md
-- §10, fase D4). Aditivo: dos columnas nullable (ADD COLUMN nullable es solo
-- metadatos en PostgreSQL) e índices parciales que hoy no indexan ninguna
-- fila. direct_job_id marca la fila que escribe el tick oficial (= su id);
-- superseded_by marca una copia de bolsa reemplazada por esa fila (sin FK: la
-- proyección se borra y la reversión es explícita, nunca en cascada).
-- Lo aplica scripts/migrate-direct-employers.ts.
ALTER TABLE jobs ADD COLUMN IF NOT EXISTS direct_job_id UUID;
ALTER TABLE jobs ADD COLUMN IF NOT EXISTS superseded_by UUID;
CREATE INDEX IF NOT EXISTS idx_jobs_direct_job_id ON jobs (direct_job_id) WHERE direct_job_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_jobs_superseded_by ON jobs (superseded_by) WHERE superseded_by IS NOT NULL;
-- saveJobs() folds a re-scrape into a hidden copy by fingerprint (§10.6): the
-- copy branch of that lookup must not scan every hidden copy.
CREATE INDEX IF NOT EXISTS idx_jobs_superseded_fingerprint ON jobs (content_fingerprint) WHERE superseded_by IS NOT NULL;
-- END direct-projection

-- BEGIN direct-inventory
-- Inventario de tableros ATS hallados desde el lado del ATS
-- (openspec/changes/ats-inventory-co-2026-11, ADR 0006 §13, fase I1). Solo la
-- referencia normalizada y su procedencia: ninguna URL, texto ni vacante.
-- ref_key compara refs sin distinguir mayúsculas, así un mismo tablero visto
-- por dos fuentes es una sola fila. Insert-only salvo `sources` (se añade una
-- procedencia nueva); el estado y la evidencia los escribe el sondeo (I2).
-- Lo aplica scripts/migrate-direct-employers.ts.
CREATE TABLE IF NOT EXISTS ats_board_inventory (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    ats_type            VARCHAR(30) NOT NULL CHECK (ats_type ~ '^[a-z0-9_]{2,30}$'),
    ats_ref             VARCHAR(200) NOT NULL,
    ref_key             VARCHAR(200) GENERATED ALWAYS AS (lower(ats_ref)) STORED,
    first_source        VARCHAR(20) NOT NULL CHECK (first_source ~ '^[a-z_]{2,20}$'),
    sources             TEXT[] NOT NULL DEFAULT '{}',
    status              VARCHAR(20) NOT NULL DEFAULT 'pending' CHECK (status ~ '^[a-z_]{2,20}$'),
    status_reason       VARCHAR(300),
    declared_name       VARCHAR(255),
    colombia_count      INTEGER,
    total_count         INTEGER,
    probe_attempts      INTEGER NOT NULL DEFAULT 0,
    last_probed_at      TIMESTAMPTZ,
    next_probe_at       TIMESTAMPTZ,
    employer_source_id  UUID REFERENCES employer_sources(id) ON DELETE SET NULL,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (ats_type, ref_key)
);
CREATE INDEX IF NOT EXISTS idx_ats_board_inventory_due ON ats_board_inventory (status, next_probe_at);
ALTER TABLE ats_board_inventory ENABLE ROW LEVEL SECURITY;
DO $revoke$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon')
     AND EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    REVOKE ALL ON ats_board_inventory FROM anon, authenticated;
  END IF;
END
$revoke$;
-- END direct-inventory

-- BEGIN direct-perf
-- Cabeceras HTTP condicionales (ETag / Last-Modified), caché de robots.txt y
-- metadatos de configuración por tablero (Workable / Phenom / Greenhouse delta).
-- Aditivo e idempotente (nullable columns sobre employer_sources).
ALTER TABLE employer_sources ADD COLUMN IF NOT EXISTS last_etag TEXT;
ALTER TABLE employer_sources ADD COLUMN IF NOT EXISTS last_modified TEXT;
ALTER TABLE employer_sources ADD COLUMN IF NOT EXISTS robots_checked_at TIMESTAMPTZ;
ALTER TABLE employer_sources ADD COLUMN IF NOT EXISTS robots_allowed BOOLEAN;
ALTER TABLE employer_sources ADD COLUMN IF NOT EXISTS site_meta JSONB;
-- END direct-perf

-- BEGIN saved-jobs
-- Vacantes guardadas / postuladas por usuario ("Mi cuenta", 2026-10-27).
-- Aditivo e idempotente; lo aplica scripts/migrate-saved-jobs.ts. Sin FK
-- hacia jobs: las vacantes vencidas se purgan, pero una guardada debe seguir
-- apareciendo en "Mi cuenta" como "ya no disponible", así que guarda una
-- copia mínima (título, empresa, ciudad, fuente) tomada de jobs por el
-- servidor, nunca del cliente. Una fila = una vacante en "Mis vacantes";
-- applied_at marca la postulación.
CREATE TABLE IF NOT EXISTS user_saved_jobs (
    user_id     UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    job_id      UUID NOT NULL,
    title       VARCHAR(500) NOT NULL,
    company     VARCHAR(255),
    location    VARCHAR(255),
    source      VARCHAR(100),
    saved_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    applied_at  TIMESTAMPTZ,
    PRIMARY KEY (user_id, job_id)
);
CREATE INDEX IF NOT EXISTS idx_user_saved_jobs_user_saved
    ON user_saved_jobs (user_id, saved_at DESC);

-- Mismo blindaje que el resto de tablas: solo el servidor (rol postgres)
-- la lee y escribe; la anon key pública no ve nada.
ALTER TABLE user_saved_jobs ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON user_saved_jobs FROM anon, authenticated;
-- END saved-jobs

-- BEGIN site-feedback
-- "Opiniones y ayuda" (/opiniones, 2026-11-02). Aditivo e idempotente; lo
-- aplica scripts/migrate-site-feedback.ts. Una fila = un reporte privado
-- (kind 'problem') o una opinión (kind 'opinion'). Las opiniones entran como
-- 'pending' y solo se publican a mano (status 'published' + published_at).
-- Sin correo ni IP. page_path / search_text / user_agent solo si la persona
-- marcó "adjuntar datos técnicos".
CREATE TABLE IF NOT EXISTS site_feedback (
    id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    kind          VARCHAR(16) NOT NULL CHECK (kind IN ('problem', 'opinion')),
    category      VARCHAR(32) NOT NULL,
    message       VARCHAR(2000) NOT NULL DEFAULT '',
    rating        SMALLINT CHECK (rating BETWEEN 1 AND 5),
    display_name  VARCHAR(60),
    city          VARCHAR(60),
    page_path     VARCHAR(300),
    search_text   VARCHAR(200),
    user_agent    VARCHAR(300),
    status        VARCHAR(16) NOT NULL DEFAULT 'pending'
                  CHECK (status IN ('pending', 'published', 'rejected', 'resolved')),
    team_reply    VARCHAR(1000),
    created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    published_at  TIMESTAMPTZ,
    -- Una opinión publicada siempre tiene estrellas (la API las exige).
    CHECK (kind <> 'opinion' OR rating IS NOT NULL)
);
CREATE INDEX IF NOT EXISTS idx_site_feedback_created
    ON site_feedback (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_site_feedback_published
    ON site_feedback (published_at DESC)
    WHERE kind = 'opinion' AND status = 'published';

-- 2026-11-03: opiniones y estrellas solo de cuentas registradas. Aditivo:
-- user_id enlaza la fila con la cuenta (se borra con ella, Ley 1581); una
-- opinión por cuenta (volver a escribir reemplaza la anterior). La regla
-- "opinión ⇒ cuenta" es NOT VALID: no toca filas anónimas anteriores, que
-- además nunca se publican (el listado exige user_id). Reportes de errores
-- siguen abiertos a todos.
ALTER TABLE site_feedback ADD COLUMN IF NOT EXISTS user_id UUID REFERENCES users(id) ON DELETE CASCADE;
CREATE INDEX IF NOT EXISTS idx_site_feedback_user
    ON site_feedback (user_id) WHERE user_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS uq_site_feedback_opinion_per_user
    ON site_feedback (user_id) WHERE kind = 'opinion';
DO $$ BEGIN
    ALTER TABLE site_feedback ADD CONSTRAINT site_feedback_opinion_needs_user
        CHECK (kind <> 'opinion' OR user_id IS NOT NULL) NOT VALID;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

ALTER TABLE site_feedback ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON site_feedback FROM anon, authenticated;
-- END site-feedback

-- BEGIN purged-lookup
-- wasJobPurged() (src/db/indexing-repository.ts) busca la lápida 410 por
-- job_id (idx_indexing_queue_job) en vez de un LIKE '%/empleos/<id>/%' que
-- recorría toda indexing_queue en cada visita a una vacante vencida y agotaba
-- el presupuesto de Disk IO de Supabase (2026-11-03). Las filas URL_DELETED
-- anteriores a la columna job_id la reciben aquí, sacada de su propia URL.
-- Solo rellena NULLs; re-ejecutarlo no cambia nada. Lo aplica
-- scripts/migrate-purged-lookup.ts ANTES de desplegar el código que lo lee.
UPDATE indexing_queue
SET job_id = substring(url FROM '/empleos/([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12})/')::uuid
WHERE notification_type = 'URL_DELETED'
  AND job_id IS NULL
  AND url ~ '/empleos/[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}/';
-- END purged-lookup

-- BEGIN signup-attribution
-- Fase A de docs/seo-baseline/2026-11-06-checkpoint-y-plan-registros.md:
-- primer contacto de cada registro nuevo, sin PII. Solo la ruta de llegada
-- (sin query ni hash), el host del referrer (nunca la URL completa) y los
-- tres utm_*. Lo escribe una sola vez POST /api/me/first-touch, y solo para
-- cuentas de menos de 24 h; las cuentas anteriores quedan en NULL. Columnas
-- nuevas y nulas, sin índice (unas 600 filas): ninguna fila existente cambia.
-- Lo aplica scripts/migrate-signup-attribution.ts, con aprobación explícita.
ALTER TABLE users ADD COLUMN IF NOT EXISTS first_touch_path VARCHAR(200);
ALTER TABLE users ADD COLUMN IF NOT EXISTS first_touch_referrer_host VARCHAR(255);
ALTER TABLE users ADD COLUMN IF NOT EXISTS first_touch_utm_source VARCHAR(100);
ALTER TABLE users ADD COLUMN IF NOT EXISTS first_touch_utm_medium VARCHAR(100);
ALTER TABLE users ADD COLUMN IF NOT EXISTS first_touch_utm_campaign VARCHAR(100);
ALTER TABLE users ADD COLUMN IF NOT EXISTS first_touch_at TIMESTAMPTZ;
-- END signup-attribution

-- BEGIN employer-stats
-- B2B M2 (docs/comercial/DIAGNOSTICO-B2B-2026-12.md): contadores propios
-- por empresa, ciudad y categoría para el informe a empleadores. Aditivo e
-- idempotente; lo aplica scripts/migrate-employer-stats.ts. Una fila = un
-- día x país x dimensión x métrica con su contador; nunca una fila por
-- evento y nada de la persona (ni IP, ni usuario, ni user agent). El
-- servidor la escribe con UN upsert en lote cada 5 minutos, solo con
-- EMPLOYER_STATS_ENABLED=true.
CREATE TABLE IF NOT EXISTS employer_daily_stats (
    day        DATE NOT NULL,
    country    VARCHAR(2) NOT NULL CHECK (country IN ('CO', 'VE')),
    dim_type   VARCHAR(16) NOT NULL CHECK (dim_type IN ('total', 'company', 'city', 'category')),
    dim_key    VARCHAR(160) NOT NULL,
    metric     VARCHAR(32) NOT NULL CHECK (metric IN ('job_view', 'outbound_apply', 'company_page_view')),
    count      INTEGER NOT NULL DEFAULT 0 CHECK (count >= 0),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (day, country, dim_type, dim_key, metric)
);
CREATE INDEX IF NOT EXISTS idx_employer_daily_stats_dim
    ON employer_daily_stats (dim_type, dim_key, day DESC);
ALTER TABLE employer_daily_stats ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON employer_daily_stats FROM anon, authenticated;
-- END employer-stats

-- BEGIN employer-leads
-- B2B M3 (/para-empresas): contactos de empresas que piden sus cifras, una
-- corrección o enlazar su portal oficial. Aditivo e idempotente; lo aplica
-- scripts/migrate-employer-leads.ts. Solo se escribe con
-- EMPLOYER_LEADS_ENABLED=true, que se enciende cuando el dueño apruebe el
-- texto de privacidad para contactos de empresas (Ley 1581): cada fila
-- guarda la versión del consentimiento aceptado. Sin IP ni user agent.
CREATE TABLE IF NOT EXISTS employer_leads (
    id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    company          VARCHAR(120) NOT NULL,
    contact_name     VARCHAR(80) NOT NULL,
    contact_role     VARCHAR(80),
    email            VARCHAR(160) NOT NULL,
    phone            VARCHAR(30),
    interest         VARCHAR(32) NOT NULL
                     CHECK (interest IN ('informe', 'correccion', 'portal-oficial', 'otro')),
    message          VARCHAR(1000) NOT NULL DEFAULT '',
    consent_version  VARCHAR(20) NOT NULL,
    status           VARCHAR(16) NOT NULL DEFAULT 'new'
                     CHECK (status IN ('new', 'contacted', 'closed')),
    created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_employer_leads_created
    ON employer_leads (created_at DESC);
ALTER TABLE employer_leads ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON employer_leads FROM anon, authenticated;
-- END employer-leads

-- BEGIN measurement-snapshots
-- Panel del dueño, «Historial»: cifras de Search Console y GA4 leídas por
-- sus APIs oficiales (scripts/sync-measurements.ts, programado en
-- .github/workflows/measurement-sync.yml). Aditivo e idempotente; lo aplica
-- scripts/migrate-measurement-snapshots.ts. Solo totales del sitio por día o
-- por mes: nada de personas. Cada corrida reemplaza el valor del periodo
-- (nunca suma), así repetirla no duplica nada. El servidor web solo lee.
CREATE TABLE IF NOT EXISTS measurement_snapshots (
    period_type VARCHAR(5) NOT NULL CHECK (period_type IN ('day', 'month')),
    period      DATE NOT NULL,
    source      VARCHAR(8) NOT NULL CHECK (source IN ('gsc', 'ga4')),
    metric      VARCHAR(32) NOT NULL,
    value       BIGINT NOT NULL CHECK (value >= 0),
    fetched_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (period_type, period, source, metric)
);
ALTER TABLE measurement_snapshots ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON measurement_snapshots FROM anon, authenticated;
-- Estado de la última lectura de cada fuente: el panel muestra el error
-- (por ejemplo «GA4: sin acceso») junto a las cifras, nunca en silencio.
CREATE TABLE IF NOT EXISTS measurement_sources (
    source       VARCHAR(8) PRIMARY KEY CHECK (source IN ('gsc', 'ga4')),
    ok           BOOLEAN NOT NULL,
    message      VARCHAR(300) NOT NULL,
    data_through DATE,
    checked_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
ALTER TABLE measurement_sources ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON measurement_sources FROM anon, authenticated;
-- END measurement-snapshots

-- BEGIN partner-api
-- API de clientes (docs/adr/0017-partner-api.md). Tablas nuevas; no altera
-- ninguna existente. Las aplica scripts/migrate-partner-api.ts. Las llena
-- scripts/partner-api-refresh.ts (GitHub Actions), nunca el servidor web.
CREATE TABLE IF NOT EXISTS partner_clients (
    id         INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name       VARCHAR(120) NOT NULL UNIQUE,
    plan       VARCHAR(20) NOT NULL,
    status     VARCHAR(12) NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'suspended')),
    ends_at    TIMESTAMPTZ,
    overrides  JSONB NOT NULL DEFAULT '{}'::jsonb,
    notes      VARCHAR(500),
    -- Quien lo creó desde /cuenta#api; NULL si lo creó el dueño. Una prueba por
    -- usuario. Al borrar la cuenta se borran sus tokens y su consumo.
    user_id    UUID UNIQUE REFERENCES users(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
-- Solo el SHA-256 de la clave; la clave completa se muestra una vez.
CREATE TABLE IF NOT EXISTS partner_api_keys (
    id           INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    client_id    INTEGER NOT NULL REFERENCES partner_clients(id) ON DELETE CASCADE,
    label        VARCHAR(80) NOT NULL,
    key_hash     CHAR(64) NOT NULL UNIQUE,
    key_hint     VARCHAR(24) NOT NULL,
    created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    expires_at   TIMESTAMPTZ,
    revoked_at   TIMESTAMPTZ,
    last_used_on DATE
);
CREATE INDEX IF NOT EXISTS idx_partner_api_keys_client ON partner_api_keys (client_id);
-- Una fila por actualización correcta (las fallidas se deshacen enteras).
CREATE TABLE IF NOT EXISTS partner_refreshes (
    id            INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    finished_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    is_daily      BOOLEAN NOT NULL,
    max_seq       BIGINT NOT NULL,
    pruned_seq    BIGINT NOT NULL DEFAULT 0,
    catalog_total INTEGER NOT NULL,
    stats         JSONB NOT NULL DEFAULT '{}'::jsonb
);
-- payload va fuera de la fila (TOAST) y lo que se filtra queda dentro: así una
-- búsqueda lee filas cortas y no abre un segundo dato por cada una.
CREATE TABLE IF NOT EXISTS partner_jobs (
    num             INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    id              UUID NOT NULL UNIQUE,
    vacancy_key     CHAR(32) NOT NULL,
    content_hash    CHAR(32) NOT NULL,
    active          BOOLEAN NOT NULL DEFAULT TRUE,
    country         VARCHAR(2),
    search_text     TEXT NOT NULL,
    cities          TEXT[] NOT NULL DEFAULT '{}',
    roles           TEXT[] NOT NULL DEFAULT '{}',
    company_id      TEXT,
    company_name    VARCHAR(255),
    source          VARCHAR(100) NOT NULL,
    sources         TEXT[] NOT NULL DEFAULT '{}',
    workplace_type  VARCHAR(10),
    employment_type VARCHAR(50),
    salary_low      NUMERIC,
    salary_top      NUMERIC,
    salary_currency VARCHAR(10),
    has_salary      BOOLEAN NOT NULL,
    has_description BOOLEAN NOT NULL,
    published_at    TIMESTAMPTZ NOT NULL,
    added_seq       BIGINT NOT NULL,
    change_seq      BIGINT NOT NULL,
    closed_at       TIMESTAMPTZ,
    close_reason    VARCHAR(20),
    replaced_by     UUID,
    payload         JSONB NOT NULL
) WITH (toast_tuple_target = 128);
ALTER TABLE partner_jobs
    ALTER COLUMN search_text SET STORAGE MAIN,
    ALTER COLUMN cities SET STORAGE MAIN,
    ALTER COLUMN roles SET STORAGE MAIN,
    ALTER COLUMN sources SET STORAGE MAIN,
    ALTER COLUMN company_id SET STORAGE MAIN,
    ALTER COLUMN company_name SET STORAGE MAIN;
CREATE UNIQUE INDEX IF NOT EXISTS idx_partner_jobs_change ON partner_jobs (change_seq);
CREATE INDEX IF NOT EXISTS idx_partner_jobs_recent ON partner_jobs (published_at DESC, num DESC) WHERE active;
CREATE INDEX IF NOT EXISTS idx_partner_jobs_company ON partner_jobs (company_id, published_at DESC, num DESC) WHERE active;
CREATE INDEX IF NOT EXISTS idx_partner_jobs_vacancy ON partner_jobs (vacancy_key) WHERE active;
CREATE TABLE IF NOT EXISTS partner_companies (
    id           TEXT PRIMARY KEY,
    search_text  TEXT NOT NULL,
    open_jobs    INTEGER NOT NULL,
    open_jobs_co INTEGER NOT NULL,
    open_jobs_ve INTEGER NOT NULL,
    has_careers  BOOLEAN NOT NULL,
    has_reputation BOOLEAN NOT NULL,
    content_hash CHAR(64) NOT NULL,
    updated_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    payload      JSONB NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_partner_companies_order ON partner_companies (open_jobs DESC, id);
CREATE TABLE IF NOT EXISTS partner_documents (
    kind       VARCHAR(20) NOT NULL,
    country    VARCHAR(2) NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    payload    JSONB NOT NULL,
    PRIMARY KEY (kind, country)
);
CREATE TABLE IF NOT EXISTS partner_export_parts (
    refresh_id INTEGER NOT NULL REFERENCES partner_refreshes(id),
    country    VARCHAR(2) NOT NULL,
    part_no    INTEGER NOT NULL,
    jobs       INTEGER NOT NULL,
    bytes      INTEGER NOT NULL,
    body       BYTEA NOT NULL,
    PRIMARY KEY (refresh_id, country, part_no)
);
CREATE TABLE IF NOT EXISTS partner_disabled_sources (
    source      VARCHAR(100) PRIMARY KEY,
    disabled_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS partner_usage_daily (
    client_id INTEGER NOT NULL REFERENCES partner_clients(id) ON DELETE CASCADE,
    day       DATE NOT NULL,
    requests  INTEGER NOT NULL DEFAULT 0,
    jobs      INTEGER NOT NULL DEFAULT 0,
    exports   INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (client_id, day)
);
-- period: AAAAMM, o 0 para la prueba (un solo periodo).
CREATE TABLE IF NOT EXISTS partner_usage_periods (
    client_id INTEGER NOT NULL REFERENCES partner_clients(id) ON DELETE CASCADE,
    period    INTEGER NOT NULL,
    jobs      INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (client_id, period)
);
CREATE TABLE IF NOT EXISTS partner_deliveries (
    client_id INTEGER NOT NULL,
    period    INTEGER NOT NULL,
    job_num   INTEGER NOT NULL,
    PRIMARY KEY (client_id, period, job_num)
);
ALTER TABLE partner_clients ENABLE ROW LEVEL SECURITY;
ALTER TABLE partner_api_keys ENABLE ROW LEVEL SECURITY;
ALTER TABLE partner_refreshes ENABLE ROW LEVEL SECURITY;
ALTER TABLE partner_jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE partner_companies ENABLE ROW LEVEL SECURITY;
ALTER TABLE partner_documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE partner_export_parts ENABLE ROW LEVEL SECURITY;
ALTER TABLE partner_disabled_sources ENABLE ROW LEVEL SECURITY;
ALTER TABLE partner_usage_daily ENABLE ROW LEVEL SECURITY;
ALTER TABLE partner_usage_periods ENABLE ROW LEVEL SECURITY;
ALTER TABLE partner_deliveries ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON partner_clients, partner_api_keys, partner_refreshes, partner_jobs, partner_companies,
    partner_documents, partner_export_parts, partner_disabled_sources, partner_usage_daily,
    partner_usage_periods, partner_deliveries FROM anon, authenticated;
-- END partner-api

-- BEGIN search-words
-- Word index of the vacancy search (job-search-intent.ts sqlSearchWords()).
-- Applied to production by scripts/migrate-search-words.ts, never on startup.
CREATE OR REPLACE FUNCTION jobs_search_words(title text, company text, location text) RETURNS tsvector
LANGUAGE plpgsql IMMUTABLE COST 50 SET search_path = pg_catalog AS $fn$
BEGIN
  RETURN array_to_tsvector(array_remove(string_to_array((' ' || REGEXP_REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(LOWER(COALESCE(LEFT(COALESCE(title, '') || ' ' || COALESCE(company, '') || ' ' || COALESCE(location, ''), 2000), '')), 'á', 'a'), 'é', 'e'), 'í', 'i'), 'ó', 'o'), 'ú', 'u'), 'ü', 'u'), 'ñ', 'n'), '[^a-z0-9+#]+', ' ', 'g') || ' '), ' '), ''));
END
$fn$;
CREATE INDEX IF NOT EXISTS idx_jobs_search_words ON jobs USING GIN (jobs_search_words(title, company, location)) WITH (fastupdate = on, gin_pending_list_limit = 512);
-- END search-words

-- BEGIN cv-studio
-- CV adaptado (docs/adr/0018). Solo tablas nuevas; scripts/migrate-cv-studio.ts.
-- El CV nunca se guarda legible: `data` va cifrado con una clave que sale de la
-- cookie de la persona, así que ni la base de datos ni una copia la revelan.
CREATE TABLE IF NOT EXISTS cvt_owners (
    id            UUID PRIMARY KEY,
    token_hash    TEXT NOT NULL UNIQUE,
    user_id       TEXT,
    free_used     INTEGER NOT NULL DEFAULT 0,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    last_seen_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_cvt_owners_user ON cvt_owners (user_id) WHERE user_id IS NOT NULL;
CREATE TABLE IF NOT EXISTS cvt_consents (
    id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    owner_id    UUID NOT NULL,
    version     TEXT NOT NULL,
    accepted_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS cvt_runs (
    id          UUID PRIMARY KEY,
    owner_id    UUID NOT NULL REFERENCES cvt_owners(id) ON DELETE CASCADE,
    status      TEXT NOT NULL CHECK (status IN ('queued', 'running', 'done', 'failed')),
    attempts    INTEGER NOT NULL DEFAULT 0,
    paid_with   TEXT NOT NULL,
    data        BYTEA NOT NULL,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    beat_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    expires_at  TIMESTAMPTZ NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_cvt_runs_owner ON cvt_runs (owner_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_cvt_runs_expires ON cvt_runs (expires_at);
CREATE TABLE IF NOT EXISTS cvt_orders (
    reference        TEXT PRIMARY KEY,
    owner_id         UUID NOT NULL REFERENCES cvt_owners(id) ON DELETE RESTRICT,
    amount_in_cents  BIGINT NOT NULL CHECK (amount_in_cents > 0),
    currency         TEXT NOT NULL DEFAULT 'COP',
    pass_days        INTEGER NOT NULL,
    pass_runs        INTEGER NOT NULL,
    status           TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'declined', 'error')),
    provider_id      TEXT,
    created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_cvt_orders_owner ON cvt_orders (owner_id);
-- Un pase por pago aprobado: la referencia única impide entregarlo dos veces.
CREATE TABLE IF NOT EXISTS cvt_passes (
    id          UUID PRIMARY KEY,
    owner_id    UUID NOT NULL REFERENCES cvt_owners(id) ON DELETE RESTRICT,
    reference   TEXT NOT NULL UNIQUE REFERENCES cvt_orders(reference),
    code_hash   TEXT UNIQUE,
    runs_total  INTEGER NOT NULL,
    runs_used   INTEGER NOT NULL DEFAULT 0 CHECK (runs_used >= 0),
    starts_at   TIMESTAMPTZ NOT NULL,
    expires_at  TIMESTAMPTZ NOT NULL,
    CHECK (runs_used <= runs_total)
);
CREATE INDEX IF NOT EXISTS idx_cvt_passes_owner ON cvt_passes (owner_id);
-- Topes diarios y costo total: sin datos de nadie.
CREATE TABLE IF NOT EXISTS cvt_spend_daily (
    day        DATE PRIMARY KEY,
    usd_micro  BIGINT NOT NULL DEFAULT 0,
    runs       INTEGER NOT NULL DEFAULT 0,
    calls      INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS cvt_free_daily (
    day       DATE NOT NULL,
    ip_hash   TEXT NOT NULL,
    runs      INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (day, ip_hash)
);
CREATE TABLE IF NOT EXISTS cvt_job_cache (
    url_key        TEXT PRIMARY KEY,
    canonical_url  TEXT NOT NULL,
    via            TEXT NOT NULL,
    snapshot_json  JSONB NOT NULL,
    fetched_at     TIMESTAMPTZ NOT NULL,
    expires_at     TIMESTAMPTZ NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_cvt_job_cache_expires ON cvt_job_cache (expires_at);
CREATE TABLE IF NOT EXISTS cvt_link_outcomes (
    day      DATE NOT NULL,
    host     TEXT NOT NULL,
    outcome  TEXT NOT NULL,
    hits     INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (day, host, outcome)
);
ALTER TABLE cvt_owners ENABLE ROW LEVEL SECURITY;
ALTER TABLE cvt_consents ENABLE ROW LEVEL SECURITY;
ALTER TABLE cvt_runs ENABLE ROW LEVEL SECURITY;
ALTER TABLE cvt_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE cvt_passes ENABLE ROW LEVEL SECURITY;
ALTER TABLE cvt_spend_daily ENABLE ROW LEVEL SECURITY;
ALTER TABLE cvt_free_daily ENABLE ROW LEVEL SECURITY;
ALTER TABLE cvt_job_cache ENABLE ROW LEVEL SECURITY;
ALTER TABLE cvt_link_outcomes ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON cvt_owners, cvt_consents, cvt_runs, cvt_orders, cvt_passes, cvt_spend_daily, cvt_free_daily,
    cvt_job_cache, cvt_link_outcomes FROM anon, authenticated;
-- END cv-studio
