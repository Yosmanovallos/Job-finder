# F2 · Identidades empresariales verificadas, alias multi-denominación y dominios curados

## Por qué
El censo F1 demostró dos cuellos de botella de identidad:
1. `curatedDomains()` en `src/direct/discovery/candidates.ts` solo leía ~68 dominios de `COMPANY_LOGO_DOMAINS`, dejando más de 7.000 empresas sin dominio para `probeSite` pese a tener `website` verificado en `data/verified-official-portals-co.json`.
2. Varias corporaciones con tablero oficial activo o inventariado aparecían desvinculadas de sus ofertas en bolsas porque el estudio o el seed usó nombres compuestos/jurídicos (`GASEOSAS POSADA TOBON S.A.`, `SODIMAC COLOMBIA S.A.`, `Banco Davivienda (Grupo Bolívar)`, `Nubank (Ashby)`, `Crystal S.A.S. (GEF / Punto Blanco / Baby Fresh / Galax)`, `Jerónimo Martins Colombia (Tiendas Ara)`, `colombia-mastercard`).

## Alcance
- Módulo determinista `src/direct/discovery/employer-identity.ts` para extraer dominios corporativos propios desde el catálogo verificado (rechazando hosts compartidos de ATS/bolsas/redes/IPs y descartando colisiones) y validar alias curados sin colisiones ni agencias.
- Ampliación curada de `data/curated-employer-aliases.json` para los grupos empresariales verificados del censo F1.
- Integración en `candidates.ts`, `discover-direct-employers.ts`, `sync-employer-aliases.ts` y `employer-census.ts`.
- Cero cambios en el servidor web, SEO, caché o producción.
