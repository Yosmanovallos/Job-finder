import {
  AUTH_CACHE_MS,
  CLOSED_RETENTION_DAYS,
  PAGE_SIZE_MAX,
  PARTNER_API_PREFIX,
  PARTNER_API_VERSION,
  PARTNER_BASE_PATH,
  PARTNER_CONTACT,
  PARTNER_PUBLIC_ORIGIN,
  SANDBOX_REQUESTS_PER_MINUTE
} from "./config.js";
import { ENDPOINTS, type Endpoint } from "./endpoints.js";
import { PARTNER_ERRORS } from "./errors.js";
import { SANDBOX_KEY } from "./keys.js";
import type { ParamSpec } from "./params.js";
import { COMPONENT_SCHEMAS, type Schema } from "./schemas.js";

// The documentation page. Routes, parameters, fields and errors come from the
// code; only the explanations are written here.

const BASE = `${PARTNER_PUBLIC_ORIGIN}${PARTNER_API_PREFIX}`;
const esc = (value: unknown) => String(value).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const code = (value: unknown) => `<code>${esc(value)}</code>`;
const pre = (label: string, body: string) => `<figure><figcaption>${esc(label)}</figcaption><pre tabindex="0"><code>${esc(body)}</code></pre></figure>`;
const slug = (endpoint: Endpoint) => endpoint.operationId;

const TYPE_NAMES: Record<string, string> = { string: "texto", integer: "entero", boolean: "true o false", date: "fecha" };

function paramRow([name, spec]: [string, ParamSpec]): string {
  const notes = [
    spec.description,
    spec.values && !spec.valuesFrom ? `Valores: ${spec.values.join(", ")}.` : "",
    spec.valuesFrom ? `Valores en ${spec.valuesFrom}.` : "",
    spec.default !== undefined ? `Por defecto ${spec.default}.` : ""
  ];
  return `<tr><td>${code(name)}${spec.required ? " <b>obligatorio</b>" : ""}</td><td>${TYPE_NAMES[spec.type]}</td><td>${esc(notes.filter(Boolean).join(" "))}${spec.example !== undefined ? ` Ej.: ${code(spec.example)}` : ""}</td></tr>`;
}

function exampleUrl(endpoint: Endpoint): string {
  const path = endpoint.path.replace("{id}", endpoint.idParam?.example ?? "");
  if (endpoint.path === "/jobs") return `${BASE}/jobs?country=CO&limit=2`;
  if (endpoint.path === "/changes") return `${BASE}/changes?cursor=TU_CURSOR`;
  return `${BASE}${path}`;
}

function endpointBlock(endpoint: Endpoint): string {
  const params = Object.entries(endpoint.params);
  const isFile = !endpoint.schema;
  return `<article id="${slug(endpoint)}"><h3><span class="get">GET</span> ${esc(endpoint.path)}</h3>
<p>${esc(endpoint.summary)}${endpoint.description ? ` ${esc(endpoint.description)}` : ""}</p>
<p class="meta">${endpoint.metered ? "Gasta cupo de vacantes." : "No gasta cupo de vacantes."}</p>
${params.length ? `<div class="scroll"><table><thead><tr><th>Parámetro</th><th>Tipo</th><th>Descripción</th></tr></thead><tbody>${params.map(paramRow).join("")}</tbody></table></div>` : ""}
${pre("Terminal", `curl "${exampleUrl(endpoint)}" \\\n  -H "Authorization: Bearer ${SANDBOX_KEY}"${isFile ? " \\\n  -o vacantes.jsonl.gz" : ""}`)}</article>`;
}

function typeName(schema: Schema): string {
  if (typeof schema.$ref === "string") return schema.$ref.split("/").pop()!;
  const types = (Array.isArray(schema.type) ? schema.type : [schema.type]) as string[];
  const main = types.find((type) => type !== "null") ?? "";
  const names: Record<string, string> = { string: "texto", integer: "entero", number: "número", boolean: "true o false", object: "objeto", array: "lista" };
  return `${names[main] ?? main}${types.includes("null") ? " o null" : ""}`;
}

function fieldRows(schema: Schema, prefix = ""): string {
  return Object.entries((schema.properties ?? {}) as Record<string, Schema>)
    .map(([name, field]) => {
      const nested = field.properties ? fieldRows(field, `${prefix}${name}.`) : "";
      const values = Array.isArray(field.enum) ? `Valores: ${field.enum.map(String).join(", ")}.` : "";
      return `<tr><td>${code(prefix + name)}</td><td>${typeName(field)}</td><td>${esc([field.description, values].filter(Boolean).join(" "))}</td></tr>${nested}`;
    })
    .join("");
}

const fieldTable = (name: string) =>
  `<div class="scroll"><table><thead><tr><th>Campo</th><th>Tipo</th><th>Descripción</th></tr></thead><tbody>${fieldRows(COMPONENT_SCHEMAS[name]!)}</tbody></table></div>`;

const JS_EXAMPLE = `// Node.js 18 o superior. Guarda la clave en una variable de entorno.
const BASE = "${BASE}";
const headers = { Authorization: \`Bearer \${process.env.BUSCOTRABAJO_API_KEY}\` };

async function get(path, attempt = 1) {
  const res = await fetch(BASE + path, { headers });
  if (res.ok) return res.json();
  const { error } = await res.json();
  const wait = Number(res.headers.get("retry-after"));
  if ((res.status === 429 || res.status === 503) && wait > 0 && wait <= 60 && attempt < 5) {
    await new Promise((resolve) => setTimeout(resolve, wait * 1000));
    return get(path, attempt + 1);
  }
  throw new Error(\`\${error.code}: \${error.message} (\${error.request_id})\`);
}

// Recorre todas las vacantes de Bogotá.
let cursor = null;
do {
  const query = new URLSearchParams({ city: "Bogotá", limit: "500", ...(cursor && { cursor }) });
  const page = await get("/jobs?" + query);
  for (const job of page.data) console.log(job.title, job.company.name, job.links.original);
  cursor = page.meta.next_cursor;
} while (cursor);`;

const PY_EXAMPLE = `# pip install requests
import os, time, requests

BASE = "${BASE}"
session = requests.Session()
session.headers["Authorization"] = f"Bearer {os.environ['BUSCOTRABAJO_API_KEY']}"

def get(path, **params):
    for attempt in range(5):
        res = session.get(BASE + path, params=params, timeout=30)
        wait = int(res.headers.get("Retry-After", 0))
        if res.status_code in (429, 503) and 0 < wait <= 60:
            time.sleep(wait)
            continue
        if not res.ok:
            raise RuntimeError(res.json()["error"])
        return res.json()
    raise RuntimeError("Servicio ocupado")

# Aplica los cambios desde la última vez. Antes de la primera ejecución,
# guarda en cursor.txt el cursor de tu carga inicial.
cursor = open("cursor.txt").read().strip()
while True:
    page = get("/changes", cursor=cursor, limit=500)
    for change in page["data"]:
        if change["type"] == "closed":
            print("retirar", change["id"])
        else:
            print("guardar", change["job"]["id"], change["job"]["title"])
    cursor = page["meta"]["next_cursor"]
    open("cursor.txt", "w").write(cursor)
    if not page["meta"]["has_more"]:
        break`;

const CSV_EXAMPLE = `# Convierte el archivo diario en una tabla para Excel.
import csv, gzip, json

with gzip.open("vacantes.jsonl.gz", "rt", encoding="utf-8") as source, \\
     open("vacantes.csv", "w", newline="", encoding="utf-8-sig") as target:
    table = csv.writer(target)
    table.writerow(["cargo", "empresa", "ciudad", "país", "publicada", "enlace"])
    for line in source:
        job = json.loads(line)
        table.writerow([job["title"], job["company"]["name"], job["location"]["city"],
                        job["location"]["country"], job["dates"]["published"], job["links"]["original"]])`;

const STYLE = `:root{color-scheme:light dark;--bg:#fff;--fg:#1d2320;--soft:#5b6460;--line:#dfe4e1;--box:#f4f6f5;--accent:#0b6b4f}
@media(prefers-color-scheme:dark){:root{--bg:#131715;--fg:#e6ebe8;--soft:#a3ada8;--line:#2c3431;--box:#1b211e;--accent:#6fd0ae}}
*{box-sizing:border-box}
body{margin:0;background:var(--bg);color:var(--fg);font:16px/1.6 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
.wrap{display:grid;grid-template-columns:230px minmax(0,1fr);gap:32px 48px;max-width:1120px;margin:0 auto;padding:32px 24px 96px}
nav{position:sticky;top:24px;align-self:start;max-height:calc(100vh - 48px);overflow:auto;font-size:14px}nav b{display:block;margin:16px 0 4px}nav a{display:block;padding:3px 0;color:var(--soft);text-decoration:none}nav a:hover{color:var(--accent)}
a{color:var(--accent)}h1{font-size:32px;line-height:1.2;margin:0 0 8px}header{grid-column:1/-1}main>h2:first-child{margin-top:0;padding-top:0;border-top:0}h2{font-size:23px;margin:56px 0 12px;padding-top:24px;border-top:1px solid var(--line)}h3{font-size:17px;margin:36px 0 8px;overflow-wrap:anywhere}
h2,h3,article{scroll-margin-top:16px}.get{color:var(--accent);font-size:13px;margin-right:4px}.meta{color:var(--soft);font-size:14px;margin:4px 0}
code{font:13px/1.55 ui-monospace,SFMono-Regular,Consolas,monospace;background:var(--box);padding:1px 5px;border-radius:4px;overflow-wrap:anywhere}
figure{margin:14px 0}figcaption{font-size:13px;color:var(--soft);margin-bottom:4px}pre{margin:0;background:var(--box);border:1px solid var(--line);border-radius:8px;padding:14px 16px;overflow:auto}pre code{background:none;padding:0;overflow-wrap:normal}
.scroll{overflow-x:auto}table{border-collapse:collapse;width:100%;font-size:14px;margin:12px 0}th,td{text-align:left;vertical-align:top;padding:8px 12px 8px 0;border-bottom:1px solid var(--line)}th{color:var(--soft);font-weight:600}td:first-child{white-space:nowrap}
@media(max-width:820px){.wrap{display:block;padding:20px 16px 64px}nav{position:static;max-height:none;columns:2;margin-bottom:32px;border-bottom:1px solid var(--line);padding-bottom:16px}nav b{break-after:avoid}}`;

export function renderDocsPage(): string {
  const groups = [...new Set(ENDPOINTS.map((endpoint) => endpoint.group))];
  const errors = Object.entries(PARTNER_ERRORS)
    .map(([name, [status, message]]) => `<tr><td>${code(name)}</td><td>${status}</td><td>${esc(message)}</td></tr>`)
    .join("");
  return `<!doctype html>
<html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex">
<title>API de clientes · BuscoTrabajo.co</title><style>${STYLE}</style></head><body><div class="wrap"><header><h1>API de clientes</h1>
<p>Vacantes, empresas y mercado laboral de Colombia y Venezuela. Versión ${PARTNER_API_VERSION}. También en <a href="${PARTNER_BASE_PATH}/openapi.json">OpenAPI</a>, para importarla en Postman o generar un cliente.</p></header>
<nav aria-label="Contenido"><b>Guía</b><a href="#empezar">Empezar</a><a href="#clave">Tu clave</a><a href="#mantener">Mantener los datos al día</a><a href="#ejemplos">Ejemplos de código</a><a href="#limites">Límites y consumo</a><a href="#errores">Errores</a><a href="#datos">Sobre los datos</a><a href="#versiones">Versiones</a>
${groups.map((group) => `<b>${group}</b>${ENDPOINTS.filter((endpoint) => endpoint.group === group).map((endpoint) => `<a href="#${slug(endpoint)}">${esc(endpoint.path)}</a>`).join("")}`).join("")}
<b>Campos</b><a href="#campos-vacante">Vacante</a><a href="#campos-empresa">Empresa</a></nav>
<main><h2 id="empezar">Empezar</h2>
<p>No hay nada que instalar: son consultas web que devuelven JSON. Prueba ahora con la clave pública ${code(SANDBOX_KEY)}. Entrega datos ficticios con el formato real.</p>
${pre("Terminal", `curl "${BASE}/jobs?limit=2" \\\n  -H "Authorization: Bearer ${SANDBOX_KEY}"`)}
<p>En PowerShell escribe ${code("curl.exe")} y todo en una línea. Cuando funcione, cambia la clave por <a href="/cuenta#api">la tuya</a>.</p>

<h2 id="clave">Tu clave</h2>
<p>Créala en <a href="/cuenta#api">Mi cuenta → API</a>, donde se llama token. Ahí también ves tu consumo y puedes pedir más capacidad. ¿Dudas? <a href="mailto:${PARTNER_CONTACT}">${PARTNER_CONTACT}</a>.</p>
<p>Envíala siempre en el encabezado ${code("Authorization: Bearer TU_CLAVE")}. No funciona en la dirección web.</p>
<ul><li>Guárdala en tu servidor, en una variable de entorno. No la pongas en una página, una app móvil ni un repositorio.</li>
<li>Se muestra una sola vez. Si la pierdes o se filtra, revócala y crea otra en tu cuenta.</li>
<li>Una clave revocada deja de funcionar en ${AUTH_CACHE_MS / 1000} segundos como máximo.</li></ul>

<h2 id="mantener">Mantener los datos al día</h2>
<ol><li><b>Carga inicial.</b> Descarga el <a href="#downloadJobs">archivo diario</a>, si tu plan lo incluye. Si no, recorre <a href="#listJobs">/jobs</a> con tus filtros hasta que ${code("next_cursor")} sea null.</li>
<li><b>Guarda el punto de partida.</b> Es ${code("X-Change-Cursor")} en el archivo, o ${code("meta.change_cursor")} en la primera página de /jobs.</li>
<li><b>Pide los cambios.</b> Llama a <a href="#listChanges">/changes</a> con ese cursor: guarda las nuevas y modificadas, retira las cerradas y conserva el último ${code("next_cursor")}.</li></ol>
<p>/changes trae todo el catálogo, sin filtros. Si solo sigues una ciudad o unos cargos, repite /jobs con tus filtros: las vacantes que ya recibiste en el mes no vuelven a gastar cupo.</p>
<p>El registro guarda las vacantes cerradas ${CLOSED_RETENTION_DAYS} días. Con un cursor más antiguo recibes ${code("cursor_expired")} y debes repetir la carga inicial.</p>

<h2 id="ejemplos">Ejemplos de código</h2>
${pre("JavaScript: recorrer las vacantes de una ciudad", JS_EXAMPLE)}
${pre("Python: aplicar los cambios del día", PY_EXAMPLE)}
${pre("Python: pasar el archivo diario a Excel", CSV_EXAMPLE)}

<h2 id="limites">Límites y consumo</h2>
<ul><li><b>Vacantes.</b> Cada vacante cuenta una vez por mes calendario, aunque la pidas varias veces. En la prueba, una vez en todo el periodo.</li>
<li><b>Cupo agotado.</b> La página se corta donde termina el cupo. La siguiente consulta responde ${code("vacancy_quota_exceeded")}. No hay cobros automáticos.</li>
<li><b>Sin gasto de cupo.</b> Empresas, mercado, catálogos, vacantes cerradas y el archivo diario. Cuentan como consultas.</li>
<li><b>Consultas.</b> Hay un límite por segundo, por día y al mismo tiempo. El día termina a medianoche en Bogotá.</li>
<li><b>Clave de prueba.</b> ${SANDBOX_REQUESTS_PER_MINUTE} consultas por minuto.</li></ul>
<p>Consulta tu consumo en <a href="#getUsage">/usage</a>. Las respuestas también traen ${code("X-RateLimit-Remaining")} (consultas de hoy) y ${code("X-Vacancies-Remaining")} (vacantes del periodo).</p>
<p>Pide hasta ${PAGE_SIZE_MAX} elementos por página: gastas menos consultas y es más rápido.</p>

<h2 id="errores">Errores</h2>
<p>Todos tienen el mismo formato. Si nos escribes, incluye ${code("request_id")}.</p>
${pre("Ejemplo", JSON.stringify({ error: { code: "invalid_parameter", message: PARTNER_ERRORS.invalid_parameter[1], hint: "limit debe ser un número entero entre 1 y 500.", request_id: "…", docs: `${PARTNER_PUBLIC_ORIGIN}${PARTNER_BASE_PATH}/docs#errores` } }, null, 2))}
<p>Con 429 o 503, espera los segundos de ${code("Retry-After")} antes de repetir. Si no viene, no repitas: cambia la consulta o el plan.</p>
<div class="scroll"><table><thead><tr><th>Código</th><th>HTTP</th><th>Significado</th></tr></thead><tbody>${errors}</tbody></table></div>

<h2 id="datos">Sobre los datos</h2>
<ul><li>Entregamos todo el catálogo activo de BuscoTrabajo.co. No son todas las vacantes que existen ni es un servicio en tiempo real. La hora de la última actualización está en <a href="#getStatus">/status</a>.</li>
<li>Las vacantes son de terceros. Cada una indica su portal y su enlace original; consérvalos y retira las cerradas.</li>
<li>Una vacante publicada en varios portales sale una vez, con todas sus fuentes.</li>
<li>Lo que la fuente no publica llega como null y aparece en ${code("missing_fields")}. No estimamos salarios ni completamos textos.</li>
<li>Ciudad, cargo y, a veces, modalidad se clasifican con reglas sobre el texto. El original siempre está en ${code("title")} y ${code("location.raw")}.</li>
<li>Quitamos correos y teléfonos de los textos.</li></ul>

<h2 id="versiones">Versiones</h2>
<p>Dentro de ${code("/v1")} podemos agregar rutas, parámetros y campos: tu programa debe ignorar los campos que no conozca. Quitar o cambiar uno existente sería una versión nueva, con aviso previo.</p>

${groups.map((group) => `<h2>${group}</h2>${ENDPOINTS.filter((endpoint) => endpoint.group === group).map(endpointBlock).join("")}`).join("")}

<h2 id="campos-vacante">Campos de una vacante</h2>${fieldTable("Job")}
<h2 id="campos-empresa">Campos de una empresa</h2>${fieldTable("Company")}
</main></div></body></html>`;
}
