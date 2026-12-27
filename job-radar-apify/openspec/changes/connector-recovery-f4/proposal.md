# F4 · Recuperación de conectores existentes: afinidad por pod/host entre shards, serialización de Magneto y rescate anti-429 de Workday

## Por qué
La auditoría F1 sobre 11.596 lecturas reales reveló tres fallas estructurales en conectores ya construidos:
1. **Colisión entre shards:** `pickDueSources` particionaba por `hashtext(s.id)`, haciendo que los dos shards paralelos de GitHub Actions golpearan simultáneamente el mismo pod de Workday (`wd1`, `wd3`, `wd5`) y `www.magneto365.com` (provocando 28 tableros Workday sin lectura exitosa por `HTTP 429` y 77,6 % de `HTTP 504 / Timeout` en Magneto).
2. **Ráfagas en Magneto y en el sondeo de inventario:** `runSlowLane` serializaba pods de Workday pero dejaba hasta 3 tableros de Magneto concurrentes por shard; por su parte, `runInventoryProbe` y `approve-curated` no espaciaban pods de Workday.
3. **Tableros `HTTP 429` atrapados en `blocked` y backoff de 7 días:** `failureStatus("HTTP 429")` clasifica el 429 como `blocked`, pero tanto `--reprobe-ats` como `approve-curated` filtraban solo `error`/`ambiguous`/`pending`, dejando fuera los 49 tableros bloqueados por 429 (DaVita, CrowdStrike, Thomson Reuters, Iron Mountain) y condenando tableros activos en Colombia hasta 168 horas de espera.

## Alcance
- Afinidad de shard determinista por pod de Workday (`workday:<wdN>`) y host de Magneto (`magneto:host`) en `pickDueSources`, con tope de backoff adaptativo reducido a 48 h para tableros con vacantes previas en Colombia (72 h para el resto).
- Serialización por host para `magneto` en `runSlowLane` (`tick.ts`) + un reintento acotado ante fallos transitorios de pasarela (`502/503/504`/timeout, nunca `500`) en `listMagneto`.
- Espaciado por pod de Workday en `runInventoryProbe` y `approve-curated`, más rescate de filas `blocked` por `HTTP 429` (y `--include-no-colombia` explícito en `approve-curated`).
