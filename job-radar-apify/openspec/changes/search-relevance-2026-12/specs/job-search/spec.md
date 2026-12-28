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

### Requirement: Las palabras de relleno y las condiciones no son cargos
#### Scenario: relleno
- **WHEN** se busca «empleo ciberseguridad»
- **THEN** se lista lo mismo que con «ciberseguridad»
#### Scenario: condición
- **WHEN** se busca «community manager remoto», «... medio tiempo» o «... sin experiencia»
- **THEN** la condición se aplica como el filtro existente, salvo que la persona ya haya elegido otro valor

### Requirement: El índice de palabras solo acelera
#### Scenario: con y sin índice
- **WHEN** existe o no `idx_jobs_search_words`
- **THEN** las vacantes, el total y el orden son iguales
