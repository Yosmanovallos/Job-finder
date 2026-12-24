# Diseño — BuscoTrabajo

Resumen del estilo que ya usa el sitio. Los valores exactos viven en el código;
si este documento y el código no coinciden, manda el código.

## Carácter

Claro, directo y con energía: fondo casi blanco, contornos negros, sombras
duras sin difuminar y acentos verde y dorado. El producto real es lo que se
muestra; no se decora con cifras o testimonios inventados.

## Piezas

| Qué | Cómo | Dónde |
|---|---|---|
| Colores | Variables: `primary` (verde, acciones), `accent` y `gold-*` (dorado, identidad), `foreground` (tinta) | `src/index.css`, `tailwind.config.js` |
| Títulos | Space Grotesk | `font-heading` |
| Texto | Inter | `font-sans` |
| Etiquetas y fechas | JetBrains Mono | `font-mono`, `MonoLabel.tsx` |
| Tarjetas y botones | Borde de 2 px y sombra dura | `.ink-card`, `.ink-card-sm`, `.ink-lift` |
| Componentes base | Botón, campo, casilla, aviso | `src/components/ui/` |
| Iconos | Lucide y Phosphor | — |

Rutas dentro de `job-radar-apify/`.

## Reglas

1. **Primero el celular.** Se diseña y revisa a 390 px y luego a 1440 px. Sin
   scroll horizontal.
2. **Reutilizar antes de crear.** Usa las variables y clases existentes; no
   agregues colores sueltos ni otra familia de letra.
3. **La página no salta.** Reserva el espacio de lo que carga después. Las
   letras son propias y tienen reemplazos con la misma medida.
4. **Lo principal llega desde el servidor.** Portada, dashboard y páginas
   públicas muestran contenido antes de que cargue React.
5. **Accesible.** Contraste suficiente, foco visible, etiquetas en los campos,
   botones cómodos para el dedo y respeto a `prefers-reduced-motion`.
6. **Todos los estados.** Cargando, vacío, error y sin sesión también se diseñan.
7. **Textos en español sencillo.** Frases cortas, de tú, sin tecnicismos. Un
   dato que falta se dice («Sin especificar»), no se rellena.

## Antes de terminar

Captura escritorio y celular con la guía
[`verify`](.claude/skills/verify/SKILL.md) y mira las imágenes. Si tocas el
dashboard o la portada, lee antes el
[runbook de rendimiento](job-radar-apify/docs/DASHBOARD-PERFORMANCE-RUNBOOK.md).
