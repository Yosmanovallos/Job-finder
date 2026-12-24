# tools-ranking-2027

- **Estado:** implementado en `codex/tools-ranking`, sin desplegar.
- **Pedido del dueño (2026-12-24):** mejorar las herramientas y enlazarlas mejor
  para que Google las muestre más arriba. No se promete una posición.

## Por qué

Las herramientas solo hablaban de 2026 y casi ninguna página interna las
enlazaba. El 23 de diciembre de 2026 salieron los decretos del salario mínimo y
del auxilio de transporte de 2027 (1985 y 1986), así que ya hay cifras oficiales.

## Qué cambia

- `labor-values.ts` guarda los valores por año (2026 y 2027).
- Liquidación, salario neto y prima calculan los dos años y traen tablas por sueldo.
- Página nueva `/herramientas/salario-minimo-2027`.
- Enlaces a las herramientas desde vacantes y listados de Colombia, el índice de
  guías y once guías más. Texto fijo, sin consultas a la base de datos.
- La página de la reforma cita el decreto en vez de una fuente privada.

## Qué no cambia

- El salario neto de 2027 se detiene en 3 salarios mínimos: por encima, la salud
  depende de una reforma sin sanción.
- Nada en `/dashboard`, en las páginas de Venezuela ni en la base de datos.
- El texto firmado de las guías queda igual; solo cambia el bloque de enlaces.

## Reversa

Revertir el PR. No hay migraciones.
