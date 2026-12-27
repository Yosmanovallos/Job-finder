# Spec · Rotación multi-bolsa y reserva de cola larga (F3)

## Requisitos
1. **DISC-F3-001 Cobertura de las 8 bolsas en rotación programada:** La secuencia determinista `SCHEDULED_ROTATION_SEQUENCE` cubre `Computrabajo`, `LinkedIn`, `Torre`, `Indeed`, `Glassdoor`, `Elempleo`, `Magneto`, `Jooble` y el directorio completo (`all`) en ventanas de 8 horas UTC.
2. **DISC-F3-002 Reversión sin redespliegue:** Si `DISCOVERY_SCHEDULE_FOCUS` vale `computrabajo` (o cualquier preset válido), `--focus-preset rotate` adopta ese foco inmediatamente.
3. **DISC-F3-003 Cuota intercalada para empresas pequeñas (`1–4` vacantes):** `allocateDiscoveryQueue` reserva por defecto el 20 % del presupuesto para candidatos con `<= 4` vacantes e intercala los lotes (4 cabeza : 1 cola) para garantizar avance incluso si la corrida termina antes por `--deadline-min`.
4. **DISC-F3-004 Compatibilidad y límites intactos:** `--focus-computrabajo` y `--focus-sources` mantienen exactamente su semántica y exclusión mutua con `--candidates-file`.
