# Spec · Recuperación de conectores y aislamiento de pods/hosts (F4)

## Requisitos
1. **REC-F4-001 Afinidad de shard sin colisión entre pods/hosts:** Con `--shard i/N`, todos los tableros de un mismo pod Workday (`wd1`, `wd3`, `wd5`, etc.) caen en el mismo shard, y todos los tableros de `magneto` caen en un único shard, manteniendo partición disjunta y completa.
2. **REC-F4-002 Serialización y reintento transitorio de Magneto:** `runDirectTick` ejecuta como máximo 1 tablero `magneto` simultáneo en el carril lento con pausa configurable (`magnetoHostPauseMs`), y `listMagneto` reintenta una sola vez ante `502`, `503`, `504` o excepción de red/timeout (sin reintentar `500` ni `4xx`).
3. **REC-F4-003 Espaciado de pods Workday en sondeo y aprobación curada:** `runInventoryProbe` y `approve-curated` serializan lecturas del mismo pod Workday con pausa configurable (`workdayPodPauseMs`).
4. **REC-F4-004 Desbloqueo de `HTTP 429` y reevaluación curada:** `pickDueInventory` con `--reprobe-ats` incluye filas `blocked` cuyo motivo sea `HTTP 429`; `approve-curated` evalúa `ambiguous`, `blocked`, `error`, `pending` (y `no_colombia` bajo `--include-no-colombia`).
5. **REC-F4-005 Backoff adaptativo acotado:** En `pickDueSources` con `adaptiveCadence`, los tableros con `last_colombia_total > 0` limitan su espera máxima por fallos a `48` horas (`72` horas cuando `last_colombia_total <= 0`).
