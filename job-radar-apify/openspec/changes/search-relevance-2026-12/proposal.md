# Búsqueda por cargo y área, nunca por letras

## Por qué

Medido en producción el 2026-12-23 (Colombia): «TI» devolvía 15.082 vacantes,
«IT» 9.990 y «TIC» 2.725, casi todas ajenas («Gestión», «Logística»). «arte»
traía «Cartera» y «guia» no encontraba «guía».

Causas:

1. Una consulta que no nombraba ninguna familia de cargos se buscaba como letras
   dentro de cualquier palabra del título, la empresa o la ciudad.
2. No existía el área: «TI» no sabía que incluye desarrollo, datos o soporte.
3. 2.219 de 11.082 títulos reales (20 %) no pertenecían a ninguna familia.
4. El filtro «Rol buscado» aceptaba cualquier palabra suelta del rol:
   «Especialista en Marketing Digital» traía médicos especialistas.

## Referencia

LinkedIn asigna cada título a un título estándar, agrupa los equivalentes en un
supertítulo y estos en una función (*Building The LinkedIn Knowledge Graph*).
Aquí: nombres intercambiables (grupo) -> familia -> área.

## Qué cambia

- Áreas `it-area` y `health-area`; unas 25 familias nuevas sacadas de títulos reales.
- Oficios distintos separados (`separateGroups`): soldador no lista plomeros.
- Quien vende o enseña tecnología aparece al final de «TI» (`demote`).
- Un cargo genérico solo («gerente») busca ese cargo en español e inglés.
- El resto de palabras se busca como palabra completa y sin tildes; desde 5
  letras también como comienzo de palabra, para buscar mientras se escribe.
- «Rol buscado» y el orden por preferencias usan los nombres exactos del rol.

## Qué no cambia

Páginas SEO por cargo, API pública (`roles`) y de socios: siguen con
`jobMatchesRole`. La portada del dashboard conserva su SQL. Sin migraciones,
sin LLM y sin servicios nuevos.

## Rollback

Revertir el PR; no hay datos ni esquema que deshacer.
