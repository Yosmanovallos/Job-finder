# Spec · Identidad empresarial y dominios curados (F2)

## Requisitos
1. **ID-001 Dominios corporativos verificados sin inferencia:** `verifiedPortalDomains` solo acepta URLs `http/https` con hostname público registrable, excluye hosts compartidos (ATS, bolsas de empleo, redes sociales, creadores de sitios, direcciones IP/privadas) y elimina cualquier `companyKey` que apunte a dos dominios distintos o pertenezca a una agencia/clave débil.
2. **ID-002 Proveniencia explícita:** `mergeCuratedDomainSources` conserva `COMPANY_LOGO_DOMAINS` con origen `curated_logo_map` y añade únicamente claves nuevas sin colisión desde el catálogo verificado con origen `curated_verified_portal`.
3. **ID-003 Alias empresariales sin colisiones:** `parseCuratedEmployerAliases` rechaza claves vacías, placeholders, agencias conocidas y cualquier `companyKey` reclamada por dos tableros distintos.
4. **ID-004 Conciliación consciente de alias:** `reconcile` en `employer-census.ts` vincula `catalogHints` cuando una entrada del directorio coincide con un alias curado verificado hacia un tablero del catálogo, manteniendo intactos los resúmenes agregados seguros (`safe integers`).
5. **ID-005 Aislamiento del servidor web:** Ningún archivo de `src/server.ts` ni del bundle cliente importa `employer-identity.ts`.
