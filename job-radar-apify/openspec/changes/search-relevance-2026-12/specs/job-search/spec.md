# job-search

## ADDED Requirements

### Requirement: Una consulta nunca coincide con letras dentro de una palabra
#### Scenario: sigla
- **WHEN** se busca «TI»
- **THEN** no aparece «Coordinador logístico» y sí «Líder de TI» y «Desarrollador Java»
#### Scenario: tildes
- **WHEN** se busca «guia»
- **THEN** aparece «Guía turístico»

### Requirement: Las formas de decir un área son equivalentes
#### Scenario: TI
- **WHEN** se busca «TI», «IT», «TIC», «tecnología», «informática» o «sistemas»
- **THEN** se lista la misma área, primero los títulos que la nombran

### Requirement: SQL y memoria devuelven lo mismo
#### Scenario: paridad
- **WHEN** se ejecuta una búsqueda en PostgreSQL y en `applyJobFilters`
- **THEN** coinciden las vacantes, el total y el orden
