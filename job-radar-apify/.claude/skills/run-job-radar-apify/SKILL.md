---
name: run-job-radar-apify
description: Abre job-radar-apify (la web de BuscoTrabajo.co) en local con datos inventados y toma capturas de escritorio y celular. Úsala para iniciar la app, ver una página (portada, dashboard, login, cuenta, panel) o confirmar que un cambio visual funciona.
---

# Abrir la app con datos inventados

Funciona en Windows, macOS y Linux. No lee `.env` ni se conecta a producción:
crea una base PostgreSQL desechable en Docker, un inicio de sesión falso y
datos inventados (`scripts/admin-preview.ts`).

Para comprobar un cambio completo, con pruebas incluidas, sigue la guía
`verify` (`.claude/skills/verify/SKILL.md`, en la raíz del repo).

Comandos desde `job-radar-apify/`. Antes, una vez por copia de trabajo:
`npm ci`, `npx playwright install chromium` y Docker Desktop abierto.

## Uso

```bash
node .claude/skills/run-job-radar-apify/driver.mjs start
node .claude/skills/run-job-radar-apify/driver.mjs shot portada dashboard
node .claude/skills/run-job-radar-apify/driver.mjs stop
```

| Comando | Qué hace |
|---|---|
| `start` | Compila, crea la base, abre el servidor en un puerto libre y vuelve cuando responde |
| `shot <ruta> [...]` | Captura cada ruta en 1440 px y en un celular de 390 px |
| `status` | Muestra las URL de la vista previa abierta |
| `stop` | Apaga solo lo que abrió `start` y borra su base |
| `smoke [ruta ...]` | `start`, `shot` y `stop` seguidos |

`shot` captura solo la primera pantalla. Opciones:

- `--ver <selector>`: baja hasta ese elemento antes de capturar (`--ver footer`).
- `--completa`: toda la página en una imagen. Las secciones que aparecen al
  bajar pueden salir vacías; para esas usa `--ver`.
- `--login`: entra con una cuenta inventada.
- `--out <carpeta>`: dónde guardar.

- Las rutas van sin la barra inicial (`empleos/bogota`) y la portada es
  `portada`: Git Bash convierte `/dashboard` en una ruta de Windows.
- `shot` falla si hay errores de consola, respuesta distinta de 2xx o scroll
  horizontal. No juzga el diseño: abre las imágenes.
- En `/login` sirve cualquier correo y contraseña.
- `start` también imprime la URL del panel del dueño, con datos de prueba.

## Si algo falla

- **«Docker no responde»**: abre Docker Desktop y espera a que inicie.
- **«Ya hay una vista previa»**: usa `stop`. No se actualiza sola al editar.
- **No inicia**: `start` muestra el final del registro y su ruta.
- **Falta Chromium**: `npx playwright install chromium`. En Linux, agrega
  `--with-deps`.
- **El panel de navegador o Chrome**: evítalos para la vista previa. La página
  carga Analytics desde cualquier dirección y contaría visitas falsas; `shot`
  bloquea todo lo que no sea este computador.

## Qué no usar para probar

`npm run server` y `npm start` abren el sitio con la base del `.env`, que es la
de producción. `npm run dev` solo muestra la interfaz, sin datos.
