// Las líneas que quedan con las palabras de la persona suelen venir en
// infinitivo o como sustantivo («Recibir mercancía», «Aseo del punto»). Aquí
// solo cambia la forma del verbo, para que todo el CV hable igual; el
// contenido no se toca.

const PAST: Record<string, string> = {
  hacer: "hice", poner: "puse", tener: "tuve", mantener: "mantuve", dar: "di", traer: "traje", conducir: "conduje", reducir: "reduje", producir: "produje", traducir: "traduje", introducir: "introduje",
  ir: "fui", ver: "vi", obtener: "obtuve", proponer: "propuse", componer: "compuse", disponer: "dispuse", reponer: "repuse", estar: "estuve", sostener: "sostuve", leer: "leí", construir: "construí"
};
const NOW: Record<string, string> = {
  hacer: "hago", poner: "pongo", tener: "tengo", mantener: "mantengo", dar: "doy", traer: "traigo", conducir: "conduzco", reducir: "reduzco", producir: "produzco", traducir: "traduzco", ir: "voy", ver: "veo", obtener: "obtengo",
  atender: "atiendo", contar: "cuento", mostrar: "muestro", probar: "pruebo", cerrar: "cierro", pedir: "pido", servir: "sirvo", medir: "mido", seguir: "sigo", mover: "muevo", resolver: "resuelvo", entender: "entiendo", encender: "enciendo", encontrar: "encuentro",
  acordar: "acuerdo", dirigir: "dirijo", recoger: "recojo", proteger: "protejo", ofrecer: "ofrezco", construir: "construyo", distribuir: "distribuyo", contribuir: "contribuyo", instruir: "instruyo", enviar: "envío", evaluar: "evalúo", actuar: "actúo", efectuar: "efectúo",
  empezar: "empiezo", comenzar: "comienzo", regar: "riego", soldar: "sueldo", sembrar: "siembro", calentar: "caliento", despertar: "despierto", vestir: "visto", preferir: "prefiero", sugerir: "sugiero", requerir: "requiero", invertir: "invierto", devolver: "devuelvo", volver: "vuelvo",
  proponer: "propongo", componer: "compongo", disponer: "dispongo", reponer: "repongo", sostener: "sostengo", estar: "estoy", conocer: "conozco", establecer: "establezco", corregir: "corrijo", elegir: "elijo", exigir: "exijo", convencer: "convenzo", moler: "muelo", tostar: "tuesto", colgar: "cuelgo", hervir: "hiervo"
};
/** Sustantivos de tarea con un verbo claro. Lleva la preposición que pide el verbo. */
const NOUNS: Record<string, string> = {
  manejo: "manejar", control: "controlar", elaboracion: "elaborar", preparacion: "preparar", revision: "revisar", recepcion: "recibir", registro: "registrar", organizacion: "organizar", limpieza: "limpiar", instalacion: "instalar", mantenimiento: "", reparacion: "reparar",
  venta: "vender", entrega: "entregar", alistamiento: "alistar", verificacion: "verificar", coordinacion: "coordinar", supervision: "supervisar", digitacion: "digitar", facturacion: "facturar", clasificacion: "clasificar", archivo: "archivar", implementacion: "implementar", seleccion: "seleccionar", creacion: "crear", diseno: "diseñar", ejecucion: "ejecutar", programacion: "programar", negociacion: "negociar", capacitacion: "capacitar", planeacion: "planear", analisis: "analizar", conciliacion: "conciliar", reduccion: "reducir", liquidacion: "liquidar", seguimiento: "", apoyo: "", atencion: "atender", lectura: "leer"
};
const HICE: RegExp = /^(programacion|seleccion|capacitacion|instalacion|revision|verificacion|aseo|cargue|cargue y descargue|descargue|mantenimiento|seguimiento|inventarios?|arqueos?|turnos?|domicilios|notas|reportes|informes|visitas|conteos?|cierres?|cobros?|pedidos|trabajos?|labores|curaciones|encuestas|llamadas|empalmes?|acabados?|mezcla)\b/;

const bare = (w: string) => w.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

export function conjugate(infinitive: string, current: boolean): string | null {
  const verb = bare(infinitive);
  if (!/^[a-z]{2,}(ar|er|ir)$/.test(verb) || /^(lugar|taller|bar|mar|mujer|celular|auxiliar|escolar|similar|hogar|par|familiar|militar|particular|alquiler|azar|dolar|ayer|poder|ser)$/.test(verb)) return null;
  const known = (current ? NOW : PAST)[verb];
  if (known) return known;
  const stem = infinitive.toLowerCase().slice(0, -2).normalize("NFC");
  if (current) {
    // Verbos con cambio de raíz que no están en la lista: mejor no adivinar.
    if (/(e|o)[a-z]{1,2}(ar|er|ir)$/.test(verb) && !/(ntar|rtar|star|jar|zar|lar|mar|nar|sar|tar|par|gar|car|rar|dar|var|xar|char|llar|lizar|er|ir)$/.test(verb)) return null;
    if (/(cer|cir)$/.test(verb)) return `${stem.slice(0, -1)}zco`;
    if (/uir$/.test(verb)) return `${stem}yo`;
    return `${stem}o`;
  }
  if (verb.endsWith("ar")) return /car$/.test(verb) ? `${stem.slice(0, -1)}qué` : /gar$/.test(verb) ? `${stem}ué` : /zar$/.test(verb) ? `${stem.slice(0, -1)}cé` : `${stem}é`;
  return `${stem}í`;
}

const upper = (t: string) => t.replace(/^\p{Ll}/u, (c) => c.toUpperCase());

/** «Recibir la mercancía y revisar» → «Recibí la mercancía y revisé»; «Aseo del punto» → «Hice aseo del punto». */
export function firstPerson(text: string, current: boolean): string {
  const first = /^\p{L}+/u.exec(text)?.[0] ?? "";
  const lead = conjugate(first, current);
  if (lead) {
    // Los verbos unidos («, revisar», «y archivar») cambian igual; «para revisar» queda como está.
    // Con pronombre, el verbo se da vuelta: «y dejarlos listos» es «y los dejé listos».
    const turned = text.slice(first.length).replace(/(,\s+(?:y |e )?| y | e )(\p{L}+(?:ar|er|ir))(l[oae]s?)(?=\s|$|,|\.)/gu, (all, by: string, verb: string, who: string) => {
      const next = conjugate(verb, current);
      return next ? `${by}${who} ${next}` : all;
    });
    const rest = turned.replace(/(,\s+(?:y |e )?| y | e )(\p{L}+(?:ar|er|ir))(?=\s|$|,|\.)/gu, (all, by: string, verb: string) => {
      const next = conjugate(verb, current);
      return next ? `${by}${next}` : all;
    });
    return upper(`${lead}${rest}`);
  }
  const noun = bare(first);
  const verb = NOUNS[noun];
  const after = /^\p{L}+\s+(?:de|del)\s+(la |las |los |el )?/u.exec(text);
  if (verb && after && !/^\p{L}+ y /u.test(text)) {
    const contracted = /^\p{L}+\s+del\s/u.test(text) ? "el " : (after[1] ?? "");
    return upper(`${conjugate(verb, current)} ${contracted}${text.slice(after[0].length)}`);
  }
  if (noun === "atencion" && /^\p{L}+\s+(al?|a)\s/u.test(text)) return upper(`${current ? "atiendo" : "atendí"} ${text.slice(first.length).trimStart()}`);
  if (noun === "entrega" && /^\p{L}+\s+(\d|antes|a tiempo)/u.test(text)) return `Entregué${text.slice(first.length)}`;
  if (HICE.test(bare(text))) return `${current ? "Hago" : "Hice"} ${text.charAt(0).toLowerCase()}${text.slice(1)}`;
  return text;
}

const THIRD = /^(manage|lead|write|build|run|plan|support|maintain|develop|create|design|provide|coordinate|work|deliver|track|report|teach|sell|handle|conduct|oversee|perform|assist|use|hold|speak|resolve|prepare|serve|train|own|drive|monitor|process|answer|operate|install|repair|clean|cook|drive|keep|organize|present|review|test|deploy|publish|schedule|record)s$|^(manage|teach|coach|process|dispatch)es$|^(carr|suppl|appl)ies$/i;
/** «Manages 6 accounts; plans content» → «Manage 6 accounts; plan content»: un CV en inglés no habla de «él» o «ella». */
export function plainVerbs(text: string): string {
  return text.replace(/(^|[.;] )(\p{L}+)/gu, (all, by: string, word: string) => {
    if (!THIRD.test(word)) return all;
    return by + (/ies$/i.test(word) ? `${word.slice(0, -3)}y` : /(ch|ss)es$/i.test(word) ? word.slice(0, -2) : word.slice(0, -1));
  });
}
