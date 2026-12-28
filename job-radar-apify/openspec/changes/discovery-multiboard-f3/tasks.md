# Tasks · F3

- [x] Ampliar `src/direct/discovery/source-focus.ts` con presets multi-bolsa, rotación determinista de 8 h, reversión por entorno e intercalado `allocateDiscoveryQueue`.
- [x] Integrar `--focus-preset` y `--tail-share` en `scripts/discover-direct-employers.ts`.
- [x] Actualizar `.github/workflows/direct-employers-discovery.yml` con rotación por defecto y override `vars.DISCOVERY_SCHEDULE_FOCUS`.
- [x] Ampliar `tests/validate-source-focus.test.ts` y verificar `tsc`, `eslint`, `test:unit` y `test:direct`.
