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
import { exampleResponse, exampleUrl, snippets, type Snippet } from "./docs-examples.js";
import { esc, highlight, type Lang } from "./docs-highlight.js";
import { DOCS_HEADING, DOCS_PATH, DOCS_TRAIL, docsHead } from "./docs-seo.js";
import { DOCS_SCRIPT, DOCS_STYLE } from "./docs-style.js";
import { ENDPOINTS, type Endpoint } from "./endpoints.js";
import { PARTNER_ERRORS } from "./errors.js";
import { SANDBOX_KEY } from "./keys.js";
import type { ParamSpec } from "./params.js";
import { COMPONENT_SCHEMAS, type Schema } from "./schemas.js";

// The documentation page. Routes, parameters, fields, errors and example
// answers come from the code; only the explanations are written here.
// Look: docs-style.ts. Examples: docs-examples.ts.

const BASE = `${PARTNER_PUBLIC_ORIGIN}${PARTNER_API_PREFIX}`;
const code = (value: unknown) => `<code>${esc(value)}</code>`;
const slug = (endpoint: Endpoint) => endpoint.operationId;
const COPY = `<button type="button" class="js-only" data-copy>Copiar</button>`;

const TYPE_NAMES: Record<string, string> = { string: "texto", integer: "entero", boolean: "true o false", date: "fecha" };
const GROUP_INTRO: Record<Endpoint["group"], string> = {
  Vacantes: "El catálogo completo: consultarlo, seguir sus cambios o descargarlo.",
  Empresas: "Quién contrata, en qué ciudades y para qué cargos.",
  Mercado: "Totales, salarios publicados y los valores que admiten los filtros.",
  Cuenta: "Tu consumo y el estado del servicio."
};

/** One block of code with its title. */
function panel(title: string, body: string, lang: Lang, extra = ""): string {
  return `<figure class="panel ${extra}"><header><span>${title}</span>${COPY}</header><pre tabindex="0"><code>${highlight(body, lang)}</code></pre></figure>`;
}

/** The same request in several languages. */
function requestPanel(list: Snippet[]): string {
  const tabs = list.map(({ label }, index) => `<button type="button" data-lang="${label}" aria-pressed="${index === 0}">${label}</button>`).join("");
  const blocks = list.map(({ label, lang, body }, index) => `<pre tabindex="0" data-code="${label}"${index ? " hidden" : ""}><code>${highlight(body, lang)}</code></pre>`).join("");
  return `<figure class="panel" data-tabs><header><div class="tabs" role="group" aria-label="Lenguaje">${tabs}</div>${COPY}</header>${blocks}</figure>`;
}

async function responsePanel(endpoint: Endpoint, name?: string): Promise<string> {
  const { body, cut, isFile } = await exampleResponse(endpoint);
  const title = `${name ? esc(name) : isFile ? "Encabezados de la respuesta" : cut ? "Respuesta (listas recortadas)" : "Respuesta"} <b class="ok">200</b>`;
  return panel(title, body, isFile ? "http" : "json");
}

function paramRow(name: string, spec: Pick<ParamSpec, "type" | "description"> & Partial<ParamSpec>): string {
  const notes = [
    spec.description,
    spec.valuesFrom ? `Valores en ${spec.valuesFrom}.` : "",
    spec.default !== undefined ? `Por defecto ${spec.default}.` : ""
  ];
  const values = spec.values && !spec.valuesFrom ? `<div class="vals">${spec.values.map(code).join("")}</div>` : "";
  const example = spec.example !== undefined && !values ? ` Ejemplo: ${code(spec.example)}` : "";
  return `<div><dt>${code(name)}<span class="t">${TYPE_NAMES[spec.type]}</span>${spec.required ? `<span class="req">obligatorio</span>` : ""}</dt><dd>${esc(notes.filter(Boolean).join(" "))}${example}${values}</dd></div>`;
}

async function endpointBlock(endpoint: Endpoint): Promise<string> {
  const params = Object.entries(endpoint.params);
  const fields = /"#\/components\/schemas\/(Job|Company|Change)"/.exec(JSON.stringify(endpoint.schema ?? {}))?.[1];
  const link = fields ? `<p><a href="#campos-${fields === "Company" ? "empresa" : "vacante"}">Ver todos los campos de la ${fields === "Company" ? "empresa" : "vacante"}</a></p>` : "";
  return `<article class="sec two" id="${slug(endpoint)}"><div><h3>${esc(endpoint.summary.replace(/\.$/, ""))}</h3>
<p class="route"><span class="get">GET</span>${code(endpoint.path)}</p>
${endpoint.description ? `<p>${esc(endpoint.description)}</p>` : ""}${link}
<p class="note${endpoint.metered ? " uses" : ""}">${endpoint.metered ? "Gasta cupo de vacantes" : "No gasta cupo de vacantes"}</p>
${endpoint.idParam ? `<h4>En la ruta</h4><dl class="rows">${paramRow("id", { type: "string", required: true, ...endpoint.idParam })}</dl>` : ""}
${params.length ? `<h4>Parámetros</h4><dl class="rows">${params.map(([name, spec]) => paramRow(name, spec)).join("")}</dl>` : ""}</div>
<aside>${requestPanel(snippets(endpoint))}${await responsePanel(endpoint)}</aside></article>`;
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
      const values = Array.isArray(field.enum) ? `<div class="vals">${field.enum.map((value) => code(value)).join("")}</div>` : "";
      return `<div><dt>${code(prefix + name)}<span class="t">${typeName(field)}</span></dt><dd>${esc(field.description ?? "")}${values}</dd></div>${nested}`;
    })
    .join("");
}

const fieldList = (name: string) => `<dl class="rows">${fieldRows(COMPONENT_SCHEMAS[name]!)}</dl>`;
const facts = (items: Array<[string, string]>) => `<dl class="facts">${items.map(([title, text]) => `<div><dt>${title}</dt><dd>${text}</dd></div>`).join("")}</dl>`;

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

const GUIDE = [
  ["empezar", "Empezar"],
  ["clave", "Tu clave"],
  ["mantener", "Mantener los datos al día"],
  ["ejemplos", "Ejemplos de código"],
  ["limites", "Límites y consumo"],
  ["errores", "Errores"],
  ["datos", "Sobre los datos"],
  ["versiones", "Versiones"]
] as const;

export async function renderDocsPage(): Promise<string> {
  const groups = [...new Set(ENDPOINTS.map((endpoint) => endpoint.group))];
  const inGroup = (group: string) => ENDPOINTS.filter((endpoint) => endpoint.group === group);
  const first = ENDPOINTS[0]!;
  const reference = await Promise.all(
    groups.map(async (group) => `<div class="group"><h2>${group}</h2><p>${GROUP_INTRO[group]}</p></div>${(await Promise.all(inGroup(group).map(endpointBlock))).join("")}`)
  );
  const errors = Object.entries(PARTNER_ERRORS)
    .map(([name, [status, message]]) => `<tr><td><span class="st${status >= 500 ? " x5" : ""}">${status}</span></td><td>${code(name)}</td><td>${esc(message)}</td></tr>`)
    .join("");
  const errorExample = { error: { code: "invalid_parameter", message: PARTNER_ERRORS.invalid_parameter[1], hint: "limit debe ser un número entero entre 1 y 500.", request_id: "…", docs: `${PARTNER_PUBLIC_ORIGIN}${PARTNER_BASE_PATH}/docs#errores` } };

  return `<!doctype html>
<html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="theme-color" content="#073f2f">
${docsHead()}
<link rel="icon" type="image/png" href="/favicon.png"><style>${DOCS_STYLE}</style></head><body>
<a class="skip" href="#empezar">Ir al contenido</a>
<div class="top"><a href="/"><img src="/BT.png" alt="BuscoTrabajo.co" width="482" height="59"></a><span class="tag">API</span>
<nav aria-label="Principal"><a href="${PARTNER_BASE_PATH}/openapi.json">OpenAPI</a><a href="mailto:${PARTNER_CONTACT}">Contacto</a><a class="cta" href="/cuenta#api">Obtener mi clave</a><button type="button" class="menu" aria-expanded="false">Contenido</button></nav></div>

<section class="hero"><div><div><nav class="trail" aria-label="Ruta de navegación">${DOCS_TRAIL.map(({ name, path }) => (path === DOCS_PATH ? `<span aria-current="page">${name}</span>` : `<a href="${path}">${name}</a> / `)).join("")}</nav>
<h1>${DOCS_HEADING}</h1>
<p>Consulta vacantes, empresas y salarios publicados en JSON. Pruébala ahora mismo con datos ficticios, sin registrarte.</p>
<p><a class="cta" href="#empezar">Hacer la primera consulta</a><a class="ghost" href="#listJobs">Ver las rutas</a></p>
<dl><dt>Dirección base</dt><dd>${code(BASE)}</dd><dt>Clave de prueba</dt><dd>${code(SANDBOX_KEY)}</dd><dt>Versión</dt><dd>${PARTNER_API_VERSION}</dd></dl></div>
${await responsePanel(first, `GET ${exampleUrl(first).slice(BASE.length)}`)}</div></section>

<div class="wrap"><nav class="side" aria-label="Contenido"><b>Guía</b>${GUIDE.map(([id, title]) => `<a href="#${id}">${title}</a>`).join("")}
${groups.map((group) => `<b>${group}</b>${inGroup(group).map((endpoint) => `<a class="path" href="#${slug(endpoint)}">${esc(endpoint.path)}</a>`).join("")}`).join("")}
<b>Campos</b><a href="#campos-vacante">Vacante</a><a href="#campos-empresa">Empresa</a></nav>
<main>
<section class="sec" id="empezar"><div class="two"><div><h2>Empezar</h2>
<p>No hay nada que instalar: son consultas web que devuelven JSON. Prueba con la clave pública ${code(SANDBOX_KEY)}, que entrega datos ficticios con el formato real.</p>
<p>En PowerShell escribe ${code("curl.exe")} y todo en una línea. Si usas Postman, importa el archivo <a href="${PARTNER_BASE_PATH}/openapi.json">OpenAPI</a>.</p></div>
<aside>${requestPanel(snippets(first))}</aside></div>
<ol class="steps"><li><b>Copia la consulta</b>Ejecútala con la clave de prueba y revisa la respuesta.</li>
<li><b>Crea tu clave</b>En <a href="/cuenta#api">Mi cuenta → API</a>. Ponla en lugar de la de prueba.</li>
<li><b>Mantén tus datos al día</b>Haz una carga inicial y después <a href="#mantener">pide solo los cambios</a>.</li></ol></section>

<section class="sec two" id="clave"><div><h2>Tu clave</h2>
<p>Créala en <a href="/cuenta#api">Mi cuenta → API</a>, donde se llama token. Ahí también ves tu consumo y puedes pedir más capacidad. ¿Dudas? <a href="mailto:${PARTNER_CONTACT}">${PARTNER_CONTACT}</a>.</p>
<ul><li>Guárdala en tu servidor, en una variable de entorno. No la pongas en una página, una app móvil ni un repositorio.</li>
<li>Se muestra una sola vez. Si la pierdes o se filtra, revócala y crea otra en tu cuenta.</li>
<li>Una clave revocada deja de funcionar en ${AUTH_CACHE_MS / 1000} segundos como máximo.</li></ul></div>
<aside>${panel("Encabezado de cada consulta", "Authorization: Bearer TU_CLAVE", "http")}<p>No funciona en la dirección web.</p></aside></section>

<section class="sec" id="mantener"><h2>Mantener los datos al día</h2>
<ol class="steps"><li><b>Carga inicial</b>Descarga el <a href="#downloadJobs">archivo diario</a>, si tu plan lo incluye. Si no, recorre <a href="#listJobs">/jobs</a> con tus filtros hasta que ${code("next_cursor")} sea null.</li>
<li><b>Guarda el punto de partida</b>Es ${code("X-Change-Cursor")} en el archivo, o ${code("meta.change_cursor")} en la primera página de /jobs.</li>
<li><b>Pide los cambios</b>Llama a <a href="#listChanges">/changes</a> con ese cursor: guarda las nuevas y modificadas, retira las cerradas y conserva el último ${code("next_cursor")}.</li></ol>
<h4>Ten en cuenta</h4><br>
<ul><li>/changes trae todo el catálogo, sin filtros. Si solo sigues una ciudad o unos cargos, repite /jobs con tus filtros: las vacantes que ya recibiste en el mes no vuelven a gastar cupo.</li>
<li>El registro guarda las vacantes cerradas ${CLOSED_RETENTION_DAYS} días. Con un cursor más antiguo recibes ${code("cursor_expired")} y debes repetir la carga inicial.</li></ul></section>

<section class="sec" id="ejemplos"><h2>Ejemplos de código</h2><div class="stack">
${panel("JavaScript: recorrer las vacantes de una ciudad", JS_EXAMPLE, "js", "long")}
${panel("Python: aplicar los cambios del día", PY_EXAMPLE, "python", "long")}
${panel("Python: pasar el archivo diario a Excel", CSV_EXAMPLE, "python", "long")}</div></section>

<section class="sec" id="limites"><h2>Límites y consumo</h2>
${facts([
    ["Vacantes", "Cada vacante cuenta una vez por mes calendario, aunque la pidas varias veces. En la prueba, una vez en todo el periodo."],
    ["Cupo agotado", `La página se corta donde termina el cupo. La siguiente consulta responde ${code("vacancy_quota_exceeded")}. No hay cobros automáticos.`],
    ["Sin gasto de cupo", "Empresas, mercado, catálogos, vacantes cerradas y el archivo diario. Cuentan como consultas."],
    ["Consultas", "Hay un límite por segundo, por día y al mismo tiempo. El día termina a medianoche en Bogotá."],
    ["Clave de prueba", `${SANDBOX_REQUESTS_PER_MINUTE} consultas por minuto.`],
    ["Páginas grandes", `Pide hasta ${PAGE_SIZE_MAX} elementos por página: gastas menos consultas y es más rápido.`]
  ])}
<p>Consulta tu consumo en <a href="#getUsage">/usage</a>. Las respuestas también traen ${code("X-RateLimit-Remaining")} (consultas de hoy) y ${code("X-Vacancies-Remaining")} (vacantes del periodo).</p></section>

<section class="sec" id="errores"><div class="two"><div><h2>Errores</h2>
<p>Todos tienen el mismo formato. Si nos escribes, incluye ${code("request_id")}.</p>
<p>Con 429 o 503, espera los segundos de ${code("Retry-After")} antes de repetir. Si no viene, no repitas: cambia la consulta o el plan.</p></div>
<aside>${panel("Respuesta de error", JSON.stringify(errorExample, null, 2), "json")}</aside></div><br>
<table><thead><tr><th>HTTP</th><th>Código</th><th>Significado</th></tr></thead><tbody>${errors}</tbody></table></section>

<section class="sec" id="datos"><h2>Sobre los datos</h2>
<ul><li>Entregamos todo el catálogo activo de BuscoTrabajo.co. No son todas las vacantes que existen ni es un servicio en tiempo real. La hora de la última actualización está en <a href="#getStatus">/status</a>.</li>
<li>Las vacantes son de terceros. Cada una indica su portal y su enlace original; consérvalos y retira las cerradas.</li>
<li>Una vacante publicada en varios portales sale una vez, con todas sus fuentes.</li>
<li>Lo que la fuente no publica llega como null y aparece en ${code("missing_fields")}. No estimamos salarios ni completamos textos.</li>
<li>Ciudad, cargo y, a veces, modalidad se clasifican con reglas sobre el texto. El original siempre está en ${code("title")} y ${code("location.raw")}.</li>
<li>Quitamos correos y teléfonos de los textos.</li></ul></section>

<section class="sec" id="versiones"><h2>Versiones</h2>
<p>Dentro de ${code("/v1")} podemos agregar rutas, parámetros y campos: tu programa debe ignorar los campos que no conozca. Quitar o cambiar uno existente sería una versión nueva, con aviso previo.</p></section>

${reference.join("\n")}

<section class="sec fields" id="campos-vacante"><h2>Campos de una vacante</h2>${fieldList("Job")}</section>
<section class="sec fields" id="campos-empresa"><h2>Campos de una empresa</h2>${fieldList("Company")}</section>
</main></div>
<footer><span>API de BuscoTrabajo.co</span><a href="mailto:${PARTNER_CONTACT}">${PARTNER_CONTACT}</a><a href="/para-empresas">Para empresas</a><a href="/fuentes">Fuentes de datos</a><a href="/informes">Informes del mercado laboral</a><a href="/legal/terminos">Términos de uso</a><a href="/cuenta#api">Mi cuenta</a></footer>
<script>${DOCS_SCRIPT}</script></body></html>`;
}
