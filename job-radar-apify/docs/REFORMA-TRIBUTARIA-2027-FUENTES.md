# Fuentes de `/herramientas/reforma-tributaria-2027` (leídas el 2026-12-22)

Los valores viven en `src/lib/tax-reform-values.ts`, el cálculo en
`src/lib/tax-reform-calculator.ts`, el texto en `src/lib/tax-reform-content.ts`
y los enlaces en `src/lib/labor-values.ts`.

La idea parte de una página de terceros que el dueño quería tener. Se tomó solo
la utilidad (comparar 2026 con 2027); el código, los textos y el diseño son
propios. Sus tres ejemplos dan las mismas cifras que nuestro cálculo.

## Qué se leyó

| Regla | Valor | Fuente |
|---|---|---|
| Estado de la reforma | Aprobada el 2026-12-21, sin sanción | Minhacienda (Gaceta 2041 de 2026) |
| Salud 2027, empleado | 4 / 4,5 / 5,5 / 6 / 6,5 %, cortes en 3, 4, 10 y 20 SMMLV («>3 y hasta 4») | Texto conciliado, art. 25 |
| Salud 2027, independiente | 12,5 / 13 / 13,5 / 14 %, cortes en 3, 4 y 10 SMMLV | Texto conciliado, art. 25 |
| Renta exenta del 25 % | tope 790 UVT hoy, 630 UVT con la reforma | ET art. 206 num. 10; texto conciliado, art. 47 |
| Tabla de renta 2026 | desde 1.090 UVT | Ley 2010 de 2019, art. 34 (el ET de la DIAN trae la tabla como imagen) |
| Tabla de renta 2027 | tramo nuevo del 9 % entre 720 y 1.090 UVT | Texto conciliado, art. 48 |
| Contratantes pagan los aportes de contratistas | desde el 2027-04-01 | Texto conciliado, art. 161 |
| UVT | 52.374 (2026); 55.673 (2027, **proyecto**) | Resolución DIAN 238 de 2025; proyecto del 2026-11-25 |
| Salario mínimo 2027 | 1.927.746, **acordado, sin decreto** | PwC Colombia y prensa; reemplazar por el decreto |
| Fondo de solidaridad desde abril de 2027 | 1,5 / 1,8 / 2,5 / 2,8 / 3 % | Ley 2381 de 2024, art. 20; Sentencia C-264 de 2026 |
| Base de independientes | 40 % del contrato, sin IVA; 25 % exento también aplica | Ley 2277 de 2022, art. 89; ET art. 206 par. 5 |
| Tope de la base | 25 SMMLV, también en salud | Decreto 1833 de 2016, art. 2.2.3.1.7 |
| Impuestos de período | rigen desde el período siguiente | Constitución, art. 338 |

## Decisiones

- El rango de salud se mide con la base de aportes (IBC). El texto dice
  «ingreso o salario base de cotización» y no aclara el salario integral.
- El 100 % del salario integral entra a renta: el par. 2 del art. 206 del ET
  reemplazó la exención del factor prestacional por la del 25 %.
- La tabla de solidaridad de abril se aplica a los 12 meses; la página lo dice
  y el usuario puede cambiarla.
- Si el sueldo escrito queda por debajo del mínimo de 2027, ese año se calcula
  con el mínimo.
- El límite general del 40 % (1.340 o 1.180 UVT) nunca se alcanza solo con la
  renta exenta del 25 %.

## Qué actualizar

1. Resolución definitiva de la UVT 2027 y decreto del salario mínimo.
2. Sanción: número de la ley, `REFORM_STATUS` y relectura de los artículos.
3. Si no se publica antes del 2026-12-31, la renta de 2027 sigue con las reglas
   de hoy: cambiar `RULES_2027` y los textos.
