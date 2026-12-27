# Tasks · F4

- [x] Actualizar `pickDueSources` (`src/db/direct-repository.ts`) con afinidad por pod/host y tope de backoff adaptativo 48h/72h.
- [x] Serializar `magneto` en `runDirectTick` (`src/direct/tick.ts`) y añadir reintento único transitorio `502/503/504`/timeout en `src/direct/ats/magneto.ts`.
- [x] Añadir espaciado por pod Workday en `src/direct/discovery/inventory-probe.ts`, `scripts/direct-ats-probe.ts` y `scripts/direct-ats-inventory-review.ts`, habilitando rescate de `blocked` (`HTTP 429`) y `--include-no-colombia`.
- [x] Añadir pruebas unitarias e integración en `tests/validate-connector-recovery.test.ts` y `tests/validate-direct-employers.ts` y verificar toda la suite `test:direct`.
