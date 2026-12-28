## ADDED Requirements

### Requirement: Valores por año
Las calculadoras SHALL aplicar los valores oficiales del año elegido y rechazar los años sin decreto cargado.

#### Scenario: Liquidación que termina en 2027
- **WHEN** la fecha de terminación está en 2027
- **THEN** se usan $1.927.746 y $294.254

#### Scenario: Salario neto alto en 2027
- **WHEN** la base supera 3 salarios mínimos de 2027
- **THEN** no se da una cifra y se remite a la calculadora de la reforma

### Requirement: Enlaces a herramientas
Las vacantes y listados de Colombia SHALL enlazar a las herramientas en el HTML del servidor, sin consultas nuevas.

#### Scenario: Página de Venezuela
- **WHEN** el país es VE
- **THEN** el bloque no aparece
