// Las líneas que quedan con las palabras de la persona suelen venir en
// infinitivo o como sustantivo («Recibir mercancía», «Aseo del punto»). Aquí
// solo cambia la forma del verbo, para que todo el CV hable igual; el
// contenido no se toca.

import { contentWords } from "./text.js";

const WHEN = / cuando [^,;.]*?(?= y (?:\p{L}+[éí]|\p{L}+aba|\p{L}+ía)(?!\p{L})|[,;.]|$)/iu;

const PAST: Record<string, string> = {
  intervenir: "intervine", prevenir: "previne", promover: "promoví", remover: "removí", adquirir: "adquirí", extraer: "extraje",
  hacer: "hice", poner: "puse", tener: "tuve", mantener: "mantuve", dar: "di", traer: "traje", conducir: "conduje", reducir: "reduje", producir: "produje", traducir: "traduje", introducir: "introduje",
  ir: "fui", ver: "vi", obtener: "obtuve", proponer: "propuse", componer: "compuse", disponer: "dispuse", reponer: "repuse", estar: "estuve", sostener: "sostuve", leer: "leí", construir: "construí",
  ser: "fui", deducir: "deduje", inducir: "induje", contener: "contuve", retener: "retuve", detener: "detuve", exponer: "expuse", imponer: "impuse", suponer: "supuse", decir: "dije", querer: "quise", saber: "supe", poder: "pude", venir: "vine", andar: "anduve", creer: "creí", proveer: "proveí", freir: "freí"
};
const NOW: Record<string, string> = {
  intervenir: "intervengo", prevenir: "prevengo", promover: "promuevo", remover: "remuevo", adquirir: "adquiero", extraer: "extraigo",
  hacer: "hago", poner: "pongo", tener: "tengo", mantener: "mantengo", dar: "doy", traer: "traigo", conducir: "conduzco", reducir: "reduzco", producir: "produzco", traducir: "traduzco", ir: "voy", ver: "veo", obtener: "obtengo",
  atender: "atiendo", contar: "cuento", mostrar: "muestro", probar: "pruebo", cerrar: "cierro", pedir: "pido", servir: "sirvo", medir: "mido", seguir: "sigo", mover: "muevo", resolver: "resuelvo", entender: "entiendo", encender: "enciendo", encontrar: "encuentro",
  acordar: "acuerdo", dirigir: "dirijo", recoger: "recojo", proteger: "protejo", ofrecer: "ofrezco", construir: "construyo", distribuir: "distribuyo", contribuir: "contribuyo", instruir: "instruyo", enviar: "envío", evaluar: "evalúo", actuar: "actúo", efectuar: "efectúo",
  empezar: "empiezo", comenzar: "comienzo", regar: "riego", soldar: "sueldo", reforzar: "refuerzo", sembrar: "siembro", calentar: "caliento", despertar: "despierto", vestir: "visto", preferir: "prefiero", sugerir: "sugiero", requerir: "requiero", invertir: "invierto", devolver: "devuelvo", volver: "vuelvo",
  proponer: "propongo", componer: "compongo", disponer: "dispongo", reponer: "repongo", sostener: "sostengo", estar: "estoy", conocer: "conozco", establecer: "establezco", corregir: "corrijo", elegir: "elijo", exigir: "exijo", convencer: "convenzo", moler: "muelo", tostar: "tuesto", colgar: "cuelgo", hervir: "hiervo",
  continuar: "continúo", graduar: "gradúo", guiar: "guío", vaciar: "vacío", coser: "coso", cocer: "cuezo", oler: "huelo", extender: "extiendo", defender: "defiendo", tender: "tiendo", perder: "pierdo", convertir: "convierto", divertir: "divierto", transferir: "transfiero", referir: "refiero", herir: "hiero", sentir: "siento", conseguir: "consigo", perseguir: "persigo",
  despedir: "despido", repetir: "repito", competir: "compito", expedir: "expido", impedir: "impido", rendir: "rindo", concluir: "concluyo", incluir: "incluyo", sustituir: "sustituyo", destruir: "destruyo", excluir: "excluyo", introducir: "introduzco", deducir: "deduzco", inducir: "induzco", exponer: "expongo", imponer: "impongo", contener: "contengo", retener: "retengo", detener: "detengo",
  nacer: "nazco", crecer: "crezco", agradecer: "agradezco", abastecer: "abastezco", permanecer: "permanezco", ejercer: "ejerzo", decir: "digo", saber: "sé", venir: "vengo", salir: "salgo", freir: "frío"
};
/** Sustantivos de tarea con un verbo claro. Lleva la preposición que pide el verbo. */
const NOUNS: Record<string, string> = {
  manejo: "manejar", control: "controlar", elaboracion: "elaborar", preparacion: "preparar", revision: "revisar", recepcion: "recibir", registro: "registrar", organizacion: "organizar", limpieza: "limpiar", instalacion: "instalar", mantenimiento: "", reparacion: "reparar",
  venta: "vender", entrega: "entregar", alistamiento: "alistar", verificacion: "verificar", coordinacion: "coordinar", supervision: "supervisar", digitacion: "digitar", facturacion: "facturar", clasificacion: "clasificar", archivo: "archivar", implementacion: "implementar", seleccion: "seleccionar", creacion: "crear", diseno: "diseñar", ejecucion: "ejecutar", programacion: "programar", negociacion: "negociar", capacitacion: "capacitar", planeacion: "planear", analisis: "analizar", conciliacion: "conciliar", reduccion: "reducir", liquidacion: "liquidar", seguimiento: "", apoyo: "", atencion: "atender", lectura: "leer", recaudo: "recaudar", reparto: "repartir", diagnostico: "diagnosticar", administracion: "administrar", aplicacion: "aplicar", presentacion: "presentar"
};
const HICE: RegExp = /^(actas|causacion|programacion|seleccion|capacitacion|instalacion|revision|verificacion|aseo|cargue|cargue y descargue|descargue|mantenimiento|seguimiento|inventarios?|arqueos?|turnos?|domicilios|notas|reportes|informes|visitas|conteos?|cierres?|cobros?|pedidos|trabajos?|labores|curaciones|encuestas|llamadas|empalmes?|acabados?|mezcla)\b/;

/** Verbos en «-er» e «-ir» que se conjugan sin sorpresas: «subo» es de «subir», no de «subar». */
const ER_IR = "vender recibir escribir barrer repartir impartir compartir cumplir responder surtir asistir emitir subir abrir correr recorrer batir partir suplir añadir permitir remitir transmitir admitir omitir transcribir describir inscribir suscribir prescribir suspender comprender aprender emprender depender comer beber coser meter prometer comprometer someter vivir cubrir descubrir recubrir unir reunir definir discutir debatir percibir exhibir prohibir decidir dividir coincidir residir presidir interrumpir pulir fundir difundir hundir confundir sacudir acudir aplaudir asumir resumir consumir presumir imprimir invadir evadir persuadir insistir existir consistir resistir desistir corresponder esconder proceder conceder exceder acceder suceder tejer proteger recoger escoger coger dirigir exigir corregir elegir surgir restringir fingir temer deber romper creer leer proveer poseer nutrir reconocer favorecer fortalecer enriquecer restituir constituir influir diluir disminuir retribuir atribuir reconstruir".split(" ");

const ER_IR_VERBS = new Set(ER_IR.map((w) => w.normalize("NFD").replace(/[\u0300-\u036f]/g, "")));
const bare = (w: string) => w.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

const upper = (t: string) => t.replace(/^\p{Ll}/u, (c) => c.toUpperCase());

export function conjugate(infinitive: string, current: boolean): string | null {
  const verb = bare(infinitive);
  if (!/^[a-z]{2,}(ar|er|ir)$/.test(verb) || /^(lugar|taller|bar|mar|mujer|celular|auxiliar|escolar|similar|hogar|par|familiar|militar|particular|alquiler|azar|dolar|ayer|poder|ser|preescolar|dental|solar|lunar|polar|billar|altar|pilar|collar|manjar|ejemplar|titular|bienestar|nuclear|lugar|telar|estandar|radar|interdisciplinar|disciplinar|preliminar|peculiar|singular|popular|vulgar|secular|curricular|extracurricular)$/.test(verb)) return null;
  // «Bachiller», «chofer», «taller»: terminan como un verbo y no lo son. Los verbos en «-er» e «-ir» caben en una lista; en «-ular» casi todo es adjetivo.
  if (/[ei]r$/.test(verb) && !NOW[verb] && !PAST[verb] && !ER_IR_VERBS.has(verb)) return null;
  if (/ular$/.test(verb) && !/^(?:calc|form|reg|circ|manip|acum|sim|post|vinc|desvinc|artic|estim|tab|rot|an|coag|estip|mod|especul|cong|encapsu?|recap|capit)ular$/.test(verb)) return null;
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


/** «Escala a nivel 2», «Atiende llamadas»: la línea habla de la persona en tercera. Solo verbos que no son también sustantivos. */
const THIRD_ES: Record<string, string> = {
  escala: "escalar", maneja: "manejar", realiza: "realizar", atiende: "atender", elabora: "elaborar", supervisa: "supervisar", registra: "registrar", apoya: "apoyar", hace: "hacer", presenta: "presentar",
  revisa: "revisar", prepara: "preparar", coordina: "coordinar", organiza: "organizar", instala: "instalar", controla: "controlar", desarrolla: "desarrollar", gestiona: "gestionar"
};
/** «Tomaba los pedidos y cuadraba la caja» → «Tomé los pedidos y cuadré la caja». */
const USED_TO: Record<string, string> = { hacia: "hacer", atendia: "atender", recibia: "recibir", vendia: "vender", repartia: "repartir", mantenia: "mantener", surtia: "surtir", conducia: "conducir", escribia: "escribir", tenia: "tener", ponia: "poner", recogia: "recoger", servia: "servir", barria: "barrer", cosia: "coser", cubria: "cubrir", ofrecia: "ofrecer", reunia: "reunir", daba: "dar", salia: "salir", abria: "abrir", subia: "subir", leia: "leer", hacia_: "hacer" };
const usedTo = (word: string) => {
  const w = bare(word);
  return USED_TO[w] ?? (/^[a-z]{3,}aba$/.test(w) ? `${w.slice(0, -3)}ar` : null);
};

const DONE_YEAR = /\b(?:en|durante|del?)\s+(?:el\s+)?(?:ano\s+)?((?:19|20)\d{2})\b/;

/** Un logro con año cerrado va en pasado aunque siga en ese trabajo: «Mantengo … durante 2024» → «Mantuve». */
export function pastYear(text: string, year: number): string {
  // «Hago apertura y cuadre de caja; en 2025 cerré 11 de 12 meses»: el año es de la segunda parte, que ya va en pasado.
  if (/[,;] (?:en|in) (?:19|20)\d\d,? (?:l[oa]s? )?\p{L}+(?:é|í|ed)(?!\p{L})/iu.test(text)) return text;
  const said = DONE_YEAR.exec(bare(text));
  const first = /^\p{L}+/u.exec(text)?.[0] ?? "";
  // «Reduzco el tiempo de 900 ms a 210 ms»: el cambio ya pasó.
  const change = ({ reduzco: "Reduje", bajo: "Bajé", subo: "Subí", aumento: "Aumenté", mejoro: "Mejoré", incremento: "Incrementé", disminuyo: "Disminuí", reduce: "Reduced", cut: "Cut", increase: "Increased", raise: "Raised", improve: "Improved" } as Record<string, string>)[first.toLowerCase()];
  if (change && /\b(?:de|from) [\d.,]+.{0,20} (?:a|to) [\d.,]+/i.test(text)) return change + text.slice(first.length);
  if (!said || Number(said[1]) >= year || /\b(desde|hasta|a partir)\b/.test(bare(text))) return text;
  const verb = Object.keys(NOW).find((v) => NOW[v] === first.toLowerCase()) ?? ["lograr", "alcanzar", "superar", "cumplir", "liderar", "realizar", "aumentar", "bajar", "implementar", "manejar"].find((v) => conjugate(v, true) === first.toLowerCase());
  const past = verb && conjugate(verb, false);
  return past ? upper(past) + text.slice(first.length) : /\b(?:in|the|of|with|and)\b/.test(text) && englishPast(text) !== text ? englishPast(text) : toPast(text);
}

/** «subo» → «subir», «incluyo» → «incluir». Vacío si no es un verbo en «-er» o «-ir» conocido. */
const presentOf = new Map<string, string>();
const fromPresent = (word: string): string => {
  if (!presentOf.size) for (const v of [...Object.keys(NOW), ...ER_IR]) if (!presentOf.has(bare(conjugate(v, true) ?? ""))) presentOf.set(bare(conjugate(v, true) ?? ""), v);
  return presentOf.get(bare(word)) ?? "";
};

/** «Documenté los casos» en un trabajo donde la línea dice «Registro…»: sigue haciéndolo, va en presente. */
export function toNow(text: string): string {
  const one = (word: string) => {
    const w = word.toLowerCase();
    // «Fui» es de «ser» y de «ir», y «di» también es de «decir»: no se adivina.
    if (w === "fui" || w === "di") return null;
    const known = Object.keys(PAST).find((v) => PAST[v] === w);
    const ar = /é$/.test(w) ? w.replace(/qué$/, "car").replace(/gué$/, "gar").replace(/cé$/, "zar").replace(/é$/, "ar") : "";
    // «-í» puede ser «-er» o «-ir»: solo si el verbo se conoce.
    const ir = /í$/.test(w) ? [`${w.slice(0, -1)}er`, `${w.slice(0, -1)}ir`].find((v) => NOW[bare(v)] || ER_IR.includes(v)) ?? "" : "";
    return known || ar || ir ? conjugate(known ?? (ar || ir), true) : null;
  };
  const first = /^\p{L}+/u.exec(text)?.[0] ?? "";
  const lead = one(first);
  if (!lead) return text;
  return upper(lead + text.slice(first.length).replace(/( y | e )(\p{L}+[éí]|hice|sostuve|mantuve|tuve|puse|reduje)(?!\p{L})/gu, (all, by: string, w: string) => (one(w) ? `${by}${one(w)}` : all)));
}

/** Sustantivos que, después de «Hice», suenan a formulario porque su verbo dice lo mismo. */
const DIRECT: Record<string, string> = { toma: "tomar", manejo: "manejar", apoyo: "apoyar", mejoramiento: "mejorar", elaboracion: "elaborar", organizacion: "organizar", control: "controlar", administracion: "administrar", preparacion: "preparar", limpieza: "limpiar", digitacion: "digitar", registro: "registrar", coordinacion: "coordinar", supervision: "supervisar", implementacion: "implementar", diseno: "diseñar", conteo: "contar", recepcion: "recibir", instalacion: "instalar", reparacion: "reparar" };
/** Verbos de formulario por el que usaría la persona: «Realicé la limpieza» → «Hice la limpieza». */
export function plainer(text: string): string {
  return text
    .replace(/( y | e )(\p{L}{3,}(?:aba|ía))(?= )/gu, (all, by: string, w: string) => (usedTo(w) ? `${by}${conjugate(usedTo(w)!, false)}` : all))
    // «Recibí la plata y la entregaba en la oficina» → «… y la entregué». Con otro sujeto detrás («y la cuadraba la administradora») queda igual.
    .replace(/^((?:\p{L}+[éí]|Hice|Tuve|Puse|Di) .*? y (?:l[oae]s?|les?) )(\p{L}{2,}(?:aba|ía))(?= (?:en|a|al|con|de|para|por|cada|junto) | (?:el|la|los|las) \p{L}+ (?:a|al|en) |$)/u, (all, by: string, w: string) => (usedTo(w) ? `${by}${conjugate(usedTo(w)!, false)}` : all))
    .replace(/^(?:Realicé|Efectué|Llevé a cabo)(?= )/u, "Hice").replace(/^(?:Realizo|Efectúo|Llevo a cabo)(?= )/u, "Hago")
    .replace(/^((?:Atiendo|Atendí) .{3,60}) y respuesta a (?=\p{L}|\d)/u, "$1 y respondí ")
    // «Hice toma de signos», «Ejecuté el manejo de comunidades»: la tarea ya tiene su verbo.
    .replace(/^(Hice|Ejecuté|Realicé|Hago|Ejecuto|Realizo) (?:(?:la|el|las|los) )?(\p{L}+) (de|del|en|a) (?=\p{L}|\d)/u, (all, by: string, noun: string, link: string) => {
      const verb = DIRECT[bare(noun)];
      const said = verb && conjugate(verb, /o$/.test(by));
      return !said || (link === "en" && verb !== "apoyar") || link === "a" ? all : `${upper(said)}${link === "del" ? " el" : ""} `;
    })
    .replace(/^Ejecuté (?=(?:curaciones|cambios?|turnos?|aseo) )/u, "Hice ").replace(/^Ejecuto (?=(?:curaciones|cambios?|turnos?|aseo) )/u, "Hago ")
    .replace(/^(Cumpl[íi]\p{L}*)(?: con)? el ([\d.,]+ ?%) del presupuesto promedio/u, "$1 en promedio el $2 del presupuesto")
    .replace(/ previo a que /g, " antes de que ").replace(/^Contacto telefónicamente a/u, "Llamo a").replace(/^Contacté telefónicamente a/u, "Llamé a")
    .replace(/,? (?:a|en) turnos de (\d+ pacientes)/gu, " a $1 por turno").replace(/^((?:Entregué|Entrego) facturas) y recaud[éo]$/u, (_, x: string) => `${x} ${/é/.test(x) ? "e hice" : "y hago"} el recaudo`).replace(/ ese mismo día/gu, " el mismo día").replace(/ recambio de pañal/gu, " cambio de pañal").replace(/^Fui mejor (\p{L}+)(?= (?:de|del) )/u, (_, who: string) => `Fui ${/a$/.test(who) ? "la" : "el"} mejor ${who}`).replace(/^Practicante (?=de )/u, "Fui practicante ")
    .replace(/^(Hice .+?) y apoyo (?=(?:en|a|al|con) )/u, "$1 y apoyé ").replace(/^(Hice|Hago) el cierre de ([^,;]+?) (?:diario|a diario)$/u, "$1 el cierre diario de $2")
    .replace(/ y realicé(?= )/gu, " e hice").replace(/ y realizo(?= )/gu, " y hago")
    .replace(/ (?:correspondientes?|respectiv[oa]s?)(?=[.,;]|$)/gu, "").replace(/ que present(?:an|aban) /gu, " con ");
}

/** «Mensajería entre servicios con Kafka»: una tarea sin verbo entre frases que sí lo llevan. */
export function verbFor(text: string, current: boolean): string {
  const first = bare(/^\p{L}+/u.exec(text)?.[0] ?? "");
  const does = current ? "Hago" : "Hice";
  const fixed = fixedPhrase(text, current);
  if (fixed) return fixed;
  // «Entregas a tiempo del 88% al 96%»: una medida, contada sin decir quién la movió.
  const moved = /^(entregas|devoluciones|ventas|quejas) (.*?)(?:del?|desde) ([\d.,]+ ?%?) (?:al?|hasta) ([\d.,]+ ?%)/i.exec(text);
  if (moved) return `Las ${text.charAt(0).toLowerCase()}${text.slice(1, moved[1].length + 1)}${moved[2]}pasaron del ${moved[3]} al ${moved[4]}${text.slice(moved[0].length)}`;
  // «Director de grupo de 9B», «Jurado en la feria»: un papel que tuvo, sin decir que lo tuvo.
  if (/^(?:director|directora|jurado|monitor|monitora|lider|representante|miembro|vocer[oa]|capitan|capitana|tesorer[oa]|secretari[oa])$/.test(first) && /^\p{L}+ (?:de|del|en) /u.test(text)) return `${current && !/\b(?:19|20)\d\d\b/.test(text) ? "Soy" : "Fui"} ${text.charAt(0).toLowerCase()}${text.slice(1)}`;
  if (first === "instalaciones") return `${does} ${text.charAt(0).toLowerCase()}${text.slice(1)}`;
  if (first === "mejoramiento") return `${current ? "Trabajo" : "Trabajé"} en el ${text.charAt(0).toLowerCase()}${text.slice(1)}`;
  // «Presupuestos y análisis de precios», «25 entregas diarias», «Baño, alimentación y acompañamiento de adultos mayores».
  if (/^presupuestos (?:y|de) /i.test(text) || /^\d[\d.]* (?:entregas|pedidos|visitas|llamadas|domicilios|viajes|ventas) (?:diari|semanal|mensual|al |por )/i.test(text)) return `${does} ${text.charAt(0).toLowerCase()}${text.slice(1)}`;
  if (/^baño, /i.test(text)) return `${current ? "Brindo" : "Brindé"} ${text.charAt(0).toLowerCase()}${text.slice(1).replace(/ (acompañamiento|aseo|vestido) de (?=adultos|pacientes|niñ|personas)/, " $1 a ")}`;
  if (!/(?:cion|sion|eria|aje|miento|despliegue|soporte|empaque|ensamble|auditorias|conciliaciones|medios)$/.test(first) || /^\p{L}+(?:é|í|o)(?!\p{L})/u.test(text) || /\b(?:del|de) [\d.,]+ ?%/.test(text)) return text;
  const wired = /^(mensajería .+?) con (\p{Lu}[\p{L}\d]*)$/iu.exec(text);
  if (wired) return `${current ? "Trabajo" : "Trabajé"} con ${wired[2]} en la ${wired[1].charAt(0).toLowerCase()}${wired[1].slice(1)}`;
  // «Mensajería entre servicios», «Auditorías de…»: «Trabajo en…» no dice más que la línea.
  if (first === "auditorias") return `${current && !/\b(?:19|20)\d\d\b/.test(text) ? "Participo" : "Participé"} en ${text.charAt(0).toLowerCase()}${text.slice(1)}`;
  if (/^(?:mensajeria|conciliaciones|medios)$/.test(first)) return text;
  if (first === "despliegue") return `${does} el ${text.charAt(0).toLowerCase()}${text.slice(1)}`;
  // «Preparación y presentación de declaraciones»: dos tareas, dos verbos. Si alguna no se sabe decir, la línea queda como la escribió la persona.
  const pair = /^(\p{L}+) y (\p{L}+) de(l)? /iu.exec(text);
  const acts = pair && [pair[1], pair[2]].map((w) => conjugate(NOUNS[bare(w)] ?? "", current));
  if (pair && acts!.every(Boolean)) return `${upper(acts![0]!)} y ${acts![1]} ${pair[3] ? "el " : ""}${text.slice(pair[0].length)}`;
  return text;
}

/** Verbos que en primera persona no se confunden con un sustantivo. Lo que no está aquí («baño», «desayuno», «empaque») no se conjuga si le sigue un nombre. */
export const VERBS = new Set("brindar garantizar asegurar prestar suministrar proporcionar velar rotar saludar enviar ingresar reportar anotar avisar mandar separar clasificar empacar llenar contar guardar cobrar cuadrar explicar alistar preparar organizar revisar verificar elaborar digitar archivar instalar reparar limpiar cocinar programar publicar aplicar entrevistar negociar coordinar supervisar capacitar atender vender recibir emitir visitar conciliar causar liquidar manejar administrar desarrollar implementar ejecutar gestionar realizar documentar escalar resolver reportar redactar escribir crear editar facturar cobrar recaudar surtir repartir entregar conducir operar cortar soldar pintar coser diseñar planear planificar tomar llevar usar utilizar mantener hacer dictar enseñar acompañar apoyar registrar controlar analizar presentar filtrar seleccionar reclutar contactar llamar responder contestar cotizar comprar despachar descargar cargar automatizar probar integrar configurar desplegar migrar optimizar construir reducir producir medir pesar empacar clasificar inspeccionar lavar desinfectar tramitar radicar auditar evaluar orientar asesorar abrir cerrar cuadrar contar ayudar colaborar participar armar anotar mirar mandar buscar pasar sacar pagar ofrecer dirigir marcar ordenar separar trasladar pegar enchapar calificar explicar reforzar informar avisar actualizar confirmar agendar alquilar cambiar comparar completar comunicar corregir costear decorar ensamblar etiquetar firmar guardar hablar investigar levantar montar notificar pactar parquear pesar picar plantar procesar promocionar rotar trapear tratar validar vigilar mezclar fundir pañetar instruir untar moler amasar sumar restar dejar saldar barrer servir separar reforzar escuchar".split(" ").map(bare));
export const isVerb = (word: string) => {
  const w = bare(word);
  return Boolean(fromPresent(w)) || [`${w.slice(0, -1)}ar`, `${w.slice(0, -1)}er`, `${w.slice(0, -1)}ir`].some((v) => VERBS.has(v));
};

/** «Pido los documentos y armo la carpeta» → «… y armé la carpeta»; «limpieza y registro de…» queda igual. */
const alsoPast = (rest: string) =>
  rest.replace(/( y | e |, (?:y )?)((?:l[oae]s? |les? |me |se l[oae]s? )?)(\p{L}{2,}o)(?= (?:el|la|los|las|un|una|unos|unas|cada|a|al|con|que|mi|mis|sus?|\d))/giu, (all, by: string, who: string, w: string) => {
    if (!isVerb(w) || /^(?:como|cuando|bajo|cargo|cero|bano|turno)$/.test(bare(w))) return all;
    const next = conjugate(fromPresent(w) || `${w.toLowerCase().slice(0, -1)}ar`, false);
    return next ? `${by}${who}${next}` : all;
  });

/** «Diseño y mantengo 9 microservicios»: el segundo verbo dice que el primero también lo es. */
export const joinedVerbs = (text: string) => {
  const m = /^(\p{L}{3,}o) (?:y|e) (\p{L}{3,}o)(?= )/iu.exec(text);
  return m && isVerb(m[1]) && isVerb(m[2]) ? [m[1], m[2]] : null;
};

/** «Ejecuto entrevistas» en un trabajo que ya terminó → «Ejecuté entrevistas». */
export function toPast(text: string): string {
  // «Primero a quinto en una sola aula», «Mantenimiento de equipos»: termina en -o y no es un verbo.
  if (/^(?:primero|segundo|tercero|cuarto|quinto|sexto|s[eé]ptimo|octavo|noveno|d[eé]cimo|\p{L}+miento|equipo|grupo|proyecto|proceso|servicio|inventario|horario|piso|mercadeo|m[aá]ximo|m[ií]nimo|medio|nuevo|[uú]nico)(?!\p{L})/iu.test(text)) return text;
  // «Tengo el curso de alturas vencido»: un papel se tiene hoy, aunque ese trabajo haya terminado.
  if (/^tengo (?:el |la |mi |un |una )?(?:curso|licencia|certificad|libreta|carn[eé]|tarjeta|t[ií]tulo|diplomado)/iu.test(text)) return text;
  const first = /^\p{L}+/u.exec(text)?.[0] ?? "";
  const verb = bare(first);
  const short = ({ soy: "Fui", doy: "Di", voy: "Fui", estoy: "Estuve" } as Record<string, string>)[verb];
  if (short) return short + alsoPast(text.slice(first.length));
  // «Administré las bases y controlo el acceso»: el primero ya estaba en pasado y el segundo se quedaba atrás.
  if (/[éí]$/.test(first) || Object.values(PAST).includes(first.toLowerCase())) return first + alsoPast(text.slice(first.length));
  // «Diseño y mantengo 9 microservicios» → «Diseñé y mantuve 9 microservicios».
  const both = joinedVerbs(text)?.map((v) => conjugate(fromPresent(v) || `${v.toLowerCase().slice(0, -1)}ar`, false));
  if (both?.every(Boolean)) return text.replace(/^(\p{L}+)( (?:y|e) )\p{L}+/u, (_, _first: string, by: string) => `${upper(both[0]!)}${by}${both[1]}`);
  if (!/o$/.test(verb) || /^\p{L}+\s*[,;:]/u.test(text) || /^(bano|desayuno|almuerzo|cero|como|bajo|cuando)$/.test(verb) || (/^(apoyo|manejo|control|registro|trabajo|cargo|aseo|recaudo|reparto|diseno|refuerzo)$/.test(verb) && !/^\p{L}+ (?:(?:el|la|los|las|un|una|cada|a|en|con)\s|\d)/u.test(text)) || /(miento|cio|rio)$/.test(verb) || (!isVerb(verb) && !/^\p{L}+ (?:(?:el|la|los|las|un|una|unos|unas|cada|a|al|con|que|mi|sus?)\s|\d)/u.test(text))) return text;
  const past = conjugate(fromPresent(verb) || `${first.toLowerCase().slice(0, -1)}ar`, false);
  return past ? upper(past) + alsoPast(text.slice(first.length)) : text;
}

const IRREGULAR: Record<string, string> = { reducí: "reduje", conducí: "conduje", producí: "produje", traducí: "traduje", introducí: "introduje", hací: "hice", poní: "puse", obtení: "obtuve", mantení: "mantuve" };
/** Faltas de conjugación que dejan los modelos: «automatizé», «reducí», «cargé». */
export function spell(text: string): string {
  return text.normalize("NFC")
    .replace(/(?<!\p{L})([Dd])iagnostiz(o|amos)(?!\p{L})/gu, "$1iagnostic$2")
    // «Recibia», «Atendia»: la tilde del pasado.
    .replace(/^(Recib|Atend|Vend|Hac|Ten|Manten|Escrib|Le|Sub|Le|Conduc|Repart|Cos|Barr|Constru|Pon|Sal|Ped|Dec|Med)ia(?= )/u, "$1ía")
    .replace(/(?<!\p{L})panet(e|é|o|ar|ando)(?!\p{L})/gu, (_, end: string) => `pañet${end === "e" ? "é" : end}`).replace(/(\p{L})zé(?!\p{L})/gu, "$1cé").replace(/(\p{L})gé(?!\p{L})/gu, "$1gué")
    .replace(/\p{L}+cí(?!\p{L})|\p{L}+ní(?!\p{L})/giu, (w) => {
      const right = IRREGULAR[w.toLowerCase()];
      return !right ? w : /^\p{Lu}/u.test(w) ? right[0].toUpperCase() + right.slice(1) : right;
    });
}

/** Frases que en primera persona suenan mal con la regla general. */
function fixedPhrase(text: string, current: boolean): string | null {
  if (/^entrega de turnos?\b/i.test(text)) return `${current ? "Hago" : "Hice"} la e${text.slice(1)}`;
  // «Cero accidentes en 8 años» se dice «8 años sin accidentes».
  const clean = /^cero accidentes en (\d+) años\.?$/i.exec(text)?.[1];
  return clean ? `${current ? "Llevo" : "Completé"} ${clean} años sin accidentes` : null;
}

const meal = (own: string, current: boolean) => `${current ? "Trabajo" : "Trabajé"} en ${/^cenas/i.test(own) ? "las" : /^cena/i.test(own) ? "la" : /^\p{L}+s\b/iu.test(own) ? "los" : "el"} ${own.charAt(0).toLowerCase()}${own.slice(1)}`;
/** Una línea sin verbo no dice cuánto hizo la persona: «Auditorías con INVIMA» no es «Hice auditorías», ni «Medios magnéticos» es «Presenté…». */
export function unowned(text: string, own: string, current: boolean): string {
  const line = bare(own);
  const dated = /\b(?:19|20)\d\d\b/.test(own);
  if (/^auditorias? /.test(line)) return text.replace(/^(?:Hice|Hago|Realicé|Realizo|Ejecuté|Ejecuto|Efectué|Llevé a cabo|Lideré|Atendí) (?:las? )?(?=auditor[ií]as? )/u, current && !dated ? "Participo en " : "Participé en ");
  if (/^(?:desayuno|almuerzo|cena|refrigerio)s? /.test(line) && /^\p{L}+(?:é|o) /u.test(text) && !/^Ayud|^Apoy/.test(text)) return meal(own, current);
  if (/^medios magneticos/.test(line)) return `${current ? "Trabajo" : "Trabajé"} con m${own.slice(1)}`;
  return text;
}

/** «Recibir la mercancía y revisar» → «Recibí la mercancía y revisé»; «Aseo del punto» → «Hice aseo del punto». */
export function firstPerson(text: string, current: boolean): string {
  const fixed = fixedPhrase(text.trim(), current);
  if (fixed) return fixed;
  // «Trabajo con datáfono y bandeja»: aquí «trabajo» ya es el verbo.
  if (/^trabajo con /i.test(text)) return `${current ? "Trabajo" : "Trabajaba"}${text.slice(7)}`;
  const first = /^\p{L}+/u.exec(text)?.[0] ?? "";
  if (usedTo(first)) {
    const told = text.replace(/(^|,\s+(?:y |e )?| y | e )((?:l[oae]s? |les? |me |se l[oae]s? )?)(\p{L}+(?:aba|ía))(?=\s|$|,|\.)/gu, (all, by: string, who: string, verb: string) => {
      const next = usedTo(verb) ? conjugate(usedTo(verb)!, false) : null;
      return next ? `${by}${who}${next}` : all;
    });
    return upper(told);
  }
  // «Cumplimiento de presupuesto promedio de 104%»: el 104% es el cumplimiento, no el presupuesto.
  const met = /^cumplimiento (?:promedio )?(?:de|del) (?:el |la )?(presupuesto|metas?|cuota)( de ventas)?( promedio)? (?:de|del|en|al) (?:un )?([\d.,]+ ?%)/iu.exec(text);
  if (met) return `${current && !DONE_YEAR.test(bare(text)) ? "Cumplo" : "Cumplí"}${/promedio/i.test(met[0]) ? " en promedio" : ""} el ${met[4]} de${/^metas$/i.test(met[1]) ? " las" : /^presupuesto$/i.test(met[1]) ? "l" : " la"} ${met[1].toLowerCase()}${met[2] ?? ""}${text.slice(met[0].length)}`;
  // «Desayuno buffet para 200»: la línea no dice que lo hiciera la persona sola.
  if (/^(desayuno|almuerzo|cena|refrigerio)s?$/.test(bare(first))) return meal(text, current);
  const lead = conjugate(first, current) ?? (THIRD_ES[bare(first)] ? conjugate(THIRD_ES[bare(first)], current) : null);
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
  // «Entregas a tiempo del 88% al 96%» es una medida, no algo que se entregó.
  if (/^\p{L}+s (?:a tiempo|perfectas|completas)\b/iu.test(text)) return text;
  // «Archivo físico y digital de comprobantes»: con un adjetivo en medio, «Archivé físico…» no se dice.
  if (/^archivo (?:fisico|digital)/.test(bare(text))) return text.replace(/^archivo (.+?) (de(?:l)? )/iu, (_, how: string, link: string) => `${current ? "Llevo" : "Llevé"} el archivo ${how} ${link}`);
  const verb = NOUNS[noun];
  const after = /^\p{L}+\s+(?:de|del)\s+(la |las |los |el )?/u.exec(text);
  if (verb && after && !/^\p{L}+ y /u.test(text)) {
    const contracted = /^\p{L}+\s+del\s/u.test(text) ? "el " : (after[1] ?? "");
    // «Entrega de facturas y recaudo»: lo segundo es otra tarea, no algo que se entrega.
    const rest = text.slice(after[0].length).replace(/ y (recaudo|cargue|descargue|reparto|aseo|limpieza|cobro|inventarios?)(?=[.,;]|$)/iu, (_, w: string) => /^recaudo$/i.test(w) ? (current ? " y hago el recaudo" : " e hice el recaudo") : current ? ` y hago ${w}` : ` e hice ${w}`);
    // «Control de signos y administración de medicamentos» → «Controlé signos y administré medicamentos».
    const whole = rest.replace(/ y (\p{L}+) de(l)? (?:(la|las|los|el) )?/gu, (all, w: string, l?: string, art?: string) => (NOUNS[bare(w)] ? ` y ${conjugate(NOUNS[bare(w)], current)} ${l ? "el " : art ? `${art} ` : ""}` : all));
    return upper(`${conjugate(verb, current)} ${contracted}${whole}`);
  }
  if (noun === "atencion" && /^\p{L}+\s+(al?|a)\s/u.test(text)) return upper(`${current ? "atiendo" : "atendí"} ${text.slice(first.length).trimStart()}`);
  if (noun === "entrega" && /^\p{L}+\s+(\d|antes|a tiempo)/u.test(text)) return `Entregué${text.slice(first.length)}`;
  if (/^cero \p{L}/iu.test(text)) return `${current ? "Tengo" : "Tuve"} cero${text.slice(4)}`;
  if (/^tiempo (?:de|promedio)/.test(bare(text))) return `${current ? "Tengo" : "Tuve"} un ${text.charAt(0).toLowerCase()}${text.slice(1)}`;
  if (!/[éíó]$/.test(first) && HICE.test(bare(text))) return `${current ? "Hago" : "Hice"} ${/^cierre /i.test(text) ? "el " : ""}${text.charAt(0).toLowerCase()}${text.slice(1)}`;
  return text;
}

const THIRD = /^(manage|lead|write|build|run|plan|support|maintain|develop|create|design|provide|coordinate|work|deliver|track|report|teach|sell|handle|conduct|oversee|perform|assist|use|hold|speak|resolve|prepare|serve|train|own|drive|monitor|process|answer|operate|install|repair|clean|cook|drive|keep|organize|present|review|test|deploy|publish|schedule|record|talk|check|keep|send|own)s$|^(manage|teach|coach|process|dispatch)es$|^(carr|suppl|appl)ies$/i;
/** «Manages 6 accounts; plans content» → «Manage 6 accounts; plan content»: un CV en inglés no habla de «él» o «ella». */
export function plainVerbs(text: string): string {
  // Si empieza en tercera persona, los verbos que siguen también: «Manages 6 accounts, plans the calendar and runs ads».
  const chained = THIRD.test(/^\p{L}+/u.exec(text)?.[0] ?? "");
  const opens = (/^\p{L}+/u.exec(text)?.[0] ?? "").toLowerCase();
  // «Grew a brand and reports monthly results»: el verbo que cierra tampoco habla de «ella».
  const closing = opens && (/ed$/.test(opens) || Object.values(ENGLISH_PAST).includes(opens) || ENGLISH_NOW.test(`${opens} `)) ? text.replace(/( and )(\p{Ll}+s)(?= (?:the|a|an|my|monthly|weekly|daily) )/gu, (all, by: string, word: string) => (THIRD.test(word) ? by + (/ies$/.test(word) ? `${word.slice(0, -3)}y` : /(ch|ss)es$/.test(word) ? word.slice(0, -2) : word.slice(0, -1)) : all)) : text;
  return closing.replace(chained ? /(^|[.;] |, (?:and )?| and )(\p{L}+)(?= )/gu : /(^|[.;] )(\p{L}+)/gu, (all, by: string, word: string) => {
    if (!THIRD.test(word)) return all;
    return by + (/ies$/i.test(word) ? `${word.slice(0, -3)}y` : /(ch|ss)es$/i.test(word) ? word.slice(0, -2) : word.slice(0, -1));
  });
}

const ENGLISH_PAST: Record<string, string> = { run: "ran", keep: "kept", build: "built", write: "wrote", lead: "led", teach: "taught", make: "made", take: "took", sell: "sold", hold: "held", send: "sent", give: "gave", drive: "drove", grow: "grew", meet: "met", pay: "paid", set: "set", cut: "cut", do: "did", find: "found", speak: "spoke", bring: "brought", win: "won", oversee: "oversaw", buy: "bought", get: "got", plan: "planned", ship: "shipped", tag: "tagged", refer: "referred", handle: "handled" };
const ENGLISH_NOW = /^(manage|run|keep|build|write|lead|teach|make|take|sell|hold|send|give|drive|grow|meet|pay|set|cut|do|find|speak|bring|win|oversee|buy|get|plan|ship|tag|refer|handle|answer|book|check|clean|close|coordinate|cover|create|deliver|design|develop|draft|edit|file|fix|help|maintain|move|organize|own|post|prepare|process|publish|reconcile|record|reply|report|reschedule|resolve|respond|review|schedule|serve|support|test|track|train|translate|type|update|use|work|share|pass|call|talk|tag|assist|monitor|collect|pack|pick|sort|load|install|repair|cook|escalate|enter|follow|apply|integrate|automate|configure|implement|migrate|receive|label|dispatch|unload|deploy|inspect|operate|supervise|negotiate|analyze|verify|count|place|store|register|schedule|greet|guide|coach)(?= )/i;
const VERB_OF = (w: string) => ["ar", "er", "ir"].map((end) => `${w.toLowerCase().slice(0, -1)}${end}`).find((v) => VERBS.has(bare(v))) ?? null;
/** «Registré» → «registraba». null si no se sabe de qué verbo sale. */
function imperfect(word: string): string | null {
  const w = word.toLowerCase();
  const odd = Object.keys(PAST).find((v) => PAST[v] === w && v !== "ser");
  const stem = w.slice(0, -1);
  const verb = odd ?? (/é$/.test(w) ? [`${stem}ar`, stem.replace(/qu$/, "c") + "ar", stem.replace(/gu$/, "g") + "ar", stem.replace(/c$/, "z") + "ar"] : /í$/.test(w) ? [`${stem}er`, `${stem}ir`] : []).find((v) => VERBS.has(bare(v)) || ER_IR_VERBS.has(bare(v)) || /^(?:pedir|armar)$/.test(v));
  if (!verb) return null;
  if (verb === "ir") return "iba";
  if (verb === "ver") return "veía";
  return /ar$/.test(verb) ? `${verb.slice(0, -2)}aba` : `${verb.slice(0, -2)}ía`;
}

/** «Preparaba el arroz» es lo que hacía siempre; «Preparé el arroz» suena a una vez. Si la persona lo contó como costumbre, sigue siéndolo. */
export function sameHabit(text: string, lines: string[]): string {
  const words = lines.flatMap((l) => l.toLowerCase().normalize("NFC").match(/\p{L}+/gu) ?? []);
  const habits = words.filter((w) => /(?:aba|ía)$/.test(w) && usedTo(w));
  if (!habits.length) return text;
  // Si algo de lo que contó pasó una vez («manejé un camión»), solo cambian los verbos que la persona dijo como costumbre.
  const once = words.some((w) => (/[éí]$/.test(w) ? imperfect(w) !== null : Object.values(PAST).includes(w)));
  const roots = habits.map((w) => bare(usedTo(w)!).slice(0, -2));
  return text.replace(/(?<=^|[;,] | y | e |[;,] [ye] )((?:l[oae]s? |les? |se l[oae]s? )?)(\p{L}+[éí]|\p{L}{2,}[ej]e|hice|tuve|puse|fui)(?!\p{L})((?: (?:el|la|los|las))? (\p{L}+))?/giu, (all, who: string, w: string, rest: string = "", noun: string = "") => {
    const then = imperfect(w);
    if (!then) return all;
    const own = habits.some((h) => h === then) || (/^hice$/i.test(w) && roots.some((r) => r.length >= 4 && bare(noun).startsWith(r)));
    if (once && !own) return all;
    return `${who}${/^\p{Lu}/u.test(w) ? upper(then) : then}${rest}`;
  });
}
/** «Hice la separación de residuos» → «Hacía la separación de residuos», cuando la persona lo contó como costumbre. */
export function wasDoing(text: string): string {
  const first = /^\p{L}+/u.exec(text)?.[0] ?? "";
  const then = first ? imperfect(first.toLowerCase()) : null;
  return then ? `${upper(then)}${text.slice(first.length)}` : text;
}
/** «Escuché los reclamos y los pasé al área» → «Escuchaba los reclamos y los pasaba al área». Cambian todos los verbos o ninguno. */
export function usedToDo(text: string): string {
  const [, label = "", body] = /^([^:.\d]{3,40}: )?(.+)$/su.exec(text) ?? [];
  if (!body) return text;
  let known = true;
  const out = body.replace(/(?<=^|[;,] | y | e |[;,] [ye] )((?:l[oae]s? |les? |se l[oae]s? )?)(\p{L}+[éí]|\p{L}{2,}[ej]e|\p{L}*(?:us|uv|ic|uj)e|hice|tuve|puse|fui|di)(?!\p{L})/giu, (all, who: string, w: string) => {
    if (/^(?:así|aquí|allí|ahí|allá|café|también|qué)$/i.test(w)) return all;
    const then = imperfect(w);
    if (!then) known = false;
    return `${who}${/^\p{Lu}/u.test(w) ? upper(then ?? w) : then ?? w}`;
  });
  // «e hice» pasó a «hacía», y la «e» se quedó sin razón.
  return known ? `${label}${out.replace(/ e (?=hacía)/gu, " y ")}` : text;
}
/** «Avisaba cuando se acababan» contado como «Reporté…»: lo que hacía siempre no pasó una sola vez. Cambian todos los verbos o ninguno. */
function habitual(text: string, line: string): string {
  // «Algo de panadería: hacía el pan»: lo que cuenta es el verbo, no la etiqueta.
  const words = line.replace(/^[^:.]{3,30}: /, "").toLowerCase().normalize("NFC").match(/\p{L}+/gu) ?? [];
  const once = (w: string) => /[éí]$/.test(w) ? imperfect(w) !== null : Object.values(PAST).includes(w);
  if (/\d{4}/.test(line) || !usedTo(words[0] ?? "") || words.some(once)) return text;
  let known = true;
  let count = 0;
  const out = text.replace(/(?<=^|[;,] | y | e |[;,] [ye] )((?:l[oae]s? |les? |se l[oae]s? )?)(\p{L}+[éí]|\p{L}{2,}[ej]e|hice|tuve|puse|fui|di)(?!\p{L})/giu, (all, who: string, w: string) => {
    if (/^(?:así|aquí|allí|ahí|allá|café|también|qué)$/i.test(w)) return all;
    const then = imperfect(w);
    count++;
    if (!then) known = false;
    return `${who}${/^\p{Lu}/u.test(w) ? upper(then ?? w) : then ?? w}`;
  });
  // Con más verbos que la línea, alguno viene de otra parte.
  return known && count <= words.filter(usedTo).length ? out : text;
}

const COMES: Record<string, string> = { entra: "entraba", llega: "llegaba", sale: "salía", falta: "faltaba", ingresa: "ingresaba", va: "iba" };
/** Lo que hacen otros y los encargos de siempre también tienen su tiempo. */
function theirs(text: string, lines: string[], ended: boolean): string {
  let out = text;
  // «Aplico la prueba y la calificó la psicóloga»: la persona escribió «la califica».
  if (!ended) out = out.replace(/(?<= y l[ao]s? )(\p{L}{3,})ó(?= (?:el|la|mi) )/gu, (w, root: string) => (lines.some((l) => bare(l).includes(` ${bare(root)}a `)) && !lines.some((l) => bare(l).includes(` ${bare(root)}o `)) ? `${root}a` : w));
  // «Director de grupo de 9B», sin fecha y en el trabajo de hoy: lo sigue siendo, aunque otra frase del mismo párrafo tenga año.
  const post = /^Fui ((?:director|directora|monitor|monitora|líder|representante|tesorer[oa]) (?:de|del) [^,;.]+?)(?= y |[,.;]|$)/u.exec(out)?.[1];
  // «Turno de disponibilidad», «Refunds up to 60 dollars», sin verbo y en el trabajo de hoy: lo sigue haciendo.
  if (!ended && lines.length === 1 && /^\W*turno/i.test(lines[0])) out = out.replace(/^Tuve turno/, "Hago turno");
  if (!ended && lines.length === 1 && /^\W*refunds up to/i.test(lines[0])) out = out.replace(/^Procesé /, "Proceso ").replace(/^Hice /, "Hago ");
  // «En el sur de la ciudad» no es «del sur», que puede ser el del país. Y avisar cuando se están acabando no es avisar cuando se acabaron.
  const side = lines.map((l) => /\b(norte|sur|oriente|occidente) de la ciudad\b/i.exec(l)?.[1].toLowerCase()).find(Boolean);
  if (side && !/de la ciudad/i.test(out)) out = out.replace(new RegExp(`(?<!\\p{L})${side}(?!\\p{L})`, "iu"), `${side} de la ciudad`);
  if (lines.some((l) => /se estaban? acabando/i.test(l))) out = out.replace(/(?<= )se acababa(n?)(?!\p{L})/u, "se estaba$1 acabando");
  // «E hacía»: la «e» solo va antes del sonido i.
  out = out.replace(/ e (?=(?:ha|he|ho|hu|hie)\p{L})/gu, " y ");
  if (!ended && post && lines.some((l) => l.split(/[.;•]\s*/).some((s) => bare(s).startsWith(bare(post)) && !/\b(?:19|20)\d\d\b/.test(s)))) out = out.replace(/^Fui /, "Soy ");
  // «Pedí los documentos y armé la carpeta del que entra»: era de siempre, no de un día.
  if (ended && lines.length === 1 && !/\d/.test(lines[0])) {
    const comes = / (?:del|al|de la|de los) que (\p{L}+?)(n?)$/u.exec(out);
    const then = comes && COMES[comes[1]];
    if (then) {
      const always = usedToDo(out);
      if (always !== out) out = `${always.slice(0, always.length - comes[1].length - comes[2].length)}${then}${comes[2]}`;
    }
  }
  return out;
}

/** El tiempo que la persona usó, verbo por verbo: «Built 7 dashboards and write queries» en el trabajo de hoy no es «Build 7 dashboards», y en uno que ya terminó nada queda en presente. */
export function asTold(text: string, lines: string[], ended: boolean, lang: "es" | "en"): string {
  const thenOf = (w: string) => (lang === "en" ? past(w) : toPast(`${upper(w)} la`).split(" ")[0].toLowerCase());
  const nowOf = (w: string) => (lang === "en" ? [...Object.keys(ENGLISH_PAST).filter((v) => ENGLISH_PAST[v] === w), ...(/ied$/.test(w) ? [`${w.slice(0, -3)}y`] : /ed$/.test(w) ? [w.slice(0, -2), w.slice(0, -1)] : [])] : [toNow(`${upper(w)} la`).split(" ")[0].toLowerCase()]).filter((v) => v !== w);
  let out = text;
  // «Buscaba la falla y cambiaba la pieza» es lo que hacía siempre; «busqué la falla» suena a una sola vez. Se queda el tiempo de la persona.
  const steady = lang === "es" && (lines.length === 1 || (lines.length > 1 && lines.every((l) => usedTo(/\p{L}+/u.exec(l)?.[0] ?? ""))));
  const ownWords_ = new Set(lines.flatMap((l) => l.toLowerCase().normalize("NFC").match(/\p{L}+/gu) ?? []));
  // «Unas 166 al mes» no se vuelve una cifra exacta.
  for (const l of lines) for (const m of l.matchAll(/(?<!\p{L})(unas|unos|casi|cerca de|alrededor de|aproximadamente|más de|about|around|nearly|almost|over|more than) (\d[\d.,]*\d|\d)(?![\d%])/giu)) {
    const n = m[2].replace(/[.]/g, "\\.");
    if (!new RegExp(`(?:unas|unos|casi|cerca de|alrededor de|aproximadamente|m[aá]s de|about|around|nearly|almost|over|more than|some|roughly) ${n}(?![\\d])`, "iu").test(out)) out = out.replace(new RegExp(`(?<![\\d.,$])${n}(?![\\d.,%]*\\d)`, "u"), `${m[1].toLowerCase()} ${m[2]}`);
  }
  const at = `(?<=^|[.;,:] |[.;,] (?:and|y|e) | and | y | e | that (?:the|my) \\p{L}+ )`;
  if (lang === "es" && ended) {
    // En un trabajo que ya terminó, ningún verbo se queda en presente ni a medio camino: «subí las guías y refuerzo…», «mandaba… y contesté».
    out = out.replace(new RegExp(`${at}((?:l[oae]s? |les? |me |se l[oae]s? )?)(\\p{L}{3,}(?:o|aba|ía))(?= (?!de ))`, "giu"), (all, who: string, w: string, at_: number, whole: string) => {
      // «…y la calificaba la psicóloga»: lo hizo otra persona.
      if (who && /^ (?:la|el|mi|su) \p{L}+(?:$|[.,;])/u.test(whole.slice(at_ + all.length))) return all;
      if (steady && usedTo(w) && ownWords_.has(w.toLowerCase())) return all;
      const verb = usedTo(w) ?? (/o$/.test(w) && isVerb(w) && !/^(?:apoyo|manejo|control|registro|trabajo|cargo|recaudo|reparto|diseno|archivo|cuando|como|bajo|cobro|cuadro|pago|corte|turno)$/.test(bare(w)) ? fromPresent(bare(w)) || VERB_OF(w) : null);
      const next = verb ? conjugate(verb, false) : null;
      return next ? `${who}${/^\p{Lu}/u.test(w) ? upper(next) : next}` : all;
    }).replace(/ (a l[oa]s? que) van (?=\p{L}+ndo)/giu, " $1 iban ")
      // «Diseñé las piezas y el dueño las aprueba»: también eso terminó.
      .replace(/( y (?:la|el|mi|su) \p{L}+ (?:l[oae]s? )?)(\p{L}{3,}a)(?=$|[ .,;])/gu, (all, who: string, w: string) => { const root = ({ aprueba: "aprob", revisa: "revis", califica: "calific", corrige: "corregí", firma: "firm", decide: "decidí", escoge: "escogí", autoriza: "autoriz", valida: "valid", paga: "pag", entrega: "entreg" } as Record<string, string>)[w.toLowerCase()]; return root ? `${who}${root}${/í$/.test(root) ? "a" : "aba"}` : all; })
      // «Apliqué la prueba y la califica la psicóloga»: si ya terminó, «la calificaba».
      .replace(/ y (l[ao]s?) (\p{L}{3,})a (?=(?:la|el|mi|su) )/gu, (all, it: string, stem: string) => (VERBS.has(bare(`${stem}ar`)) ? ` y ${it} ${stem}aba ` : all));
  }
  // «Mandé la cotización, vendió pólizas y buscó clientes»: lo que la persona contó en primera persona no lo hizo «él».
  if (lang === "es" && /^\p{L}+[éí](?= )/u.test(out)) {
    const own = new Set(lines.flatMap((l) => l.toLowerCase().normalize("NFC").match(/\p{L}+/gu) ?? []));
    out = out.replace(/(, (?:y |e )?| y | e )(\p{Ll}{2,}ó)(?= )/gu, (all, by: string, w: string) => {
      const verb = (/ió$/.test(w) ? [`${w.slice(0, -2)}er`, `${w.slice(0, -2)}ir`, `${w.slice(0, -1)}ar`] : [`${w.slice(0, -1)}ar`]).find((v) => VERBS.has(bare(v)));
      const [now, then] = verb ? [conjugate(verb, true), conjugate(verb, false)] : [null, null];
      return then && (own.has(then) || (now && own.has(now))) ? `${by}${then}` : all;
    });
  }
  // «Control de temperatura de neveras», en el trabajo de hoy, es «controlo», aunque el modelo escriba «controlé».
  if (lang === "es" && !ended && isVerb(/^\p{L}+/u.exec(out)?.[0] ?? "") && /^\p{L}+o /u.test(out) && !lines.some((l) => /\b(?:19|20)\d\d\b/.test(l))) {
    const words = lines.flatMap((l) => bare(l).match(/[a-z]+/g) ?? []);
    out = out.replace(new RegExp(`${at}(\\p{L}{4,}[éí])(?= )`, "giu"), (w) => {
      const now = toNow(`${upper(w)} la`).split(" ")[0];
      const same = (n: string) => NOUNS[n] !== undefined && (conjugate(NOUNS[n], true) ?? "").toLowerCase() === now.toLowerCase();
      return now.toLowerCase() !== w.toLowerCase() && !words.includes(bare(w)) && words.some(same) ? (/^\p{Lu}/u.test(w) ? upper(now) : now.toLowerCase()) : w;
    });
  }
  // «Preparé arroz, sopas y ensaladas, cubrí la parrilla»: también.
  if (lang === "es") out = out.replace(/^(\p{L}+[éí] .*), (\p{Ll}+[éí] [^,;]*)$/u, (all, a: string, b: string) => (/, (?:y |e )?\p{Ll}+[éí] | [ye] \p{Ll}+[éí] /u.test(a) || / [ye] \p{Ll}+[éí] /u.test(b) || !imperfect(b.split(" ")[0]) ? all : `${a}, y ${b}`));
  // «Apoyé la facturación y el archivo, organicé la base»: a la última tarea le falta la «y».
  if (lang === "es") out = out.replace(/^(\p{L}+[éí] [^,;]*), (\p{Ll}+[éí] [^,;]*)$/u, (all, a: string, b: string) => (/ y \p{L}+[éí] /u.test(all) ? all : `${a}, y ${b}`));
  // «Hold a renewal rate of 90% in 2024»: ese año ya pasó.
  if (lang === "en") out = out.replace(/(^|, (?:and )?| and )(hold|keep|maintain|reach|achieve|have)( [^,;.]*? in ((?:19|20)\d\d)\b)/giu, (all, by: string, w: string, rest: string, year: string) => (Number(year) < new Date().getFullYear() ? `${by}${/^\p{Lu}/u.test(w) ? upper(past(w.toLowerCase())) : past(w)}${rest}` : all));
  // «Move cards when a task is done», en el trabajo de hoy: la segunda parte tampoco cambia de tiempo.
  if (lang === "en" && !ended) for (const l of lines) {
    const part = / (?:when|if) (?:(?:an?|the|\p{Ll}+) ){1,2}(?:is|are)(?= )/iu.exec(l)?.[0];
    if (part) out = out.replace(part.replace(/is$/, "was").replace(/are$/, "were"), part);
    const whole = / (?:when|if) [^,.;]*\b(?:is|are)\b[^,.;]*/iu.exec(l)?.[0];
    if (whole) out = out.replace(/ (?:when|if) [^,.;]*\b(?:was|were)\b[^,.;]*/iu, whole);
  }
  // «Panete» es pañete, el repello de una pared; «panele» es otro oficio.
  if (lang === "es" && lines.some((l) => /(?<!\p{L})pa[nñ]et[eé](?!\p{L})/iu.test(l))) out = out.replace(/(?<!\p{L})panel[eé](?!\p{L})/giu, "pañeté").replace(/(?<!\p{L})panelado(?!\p{L})/giu, "pañete");
  // «Answer 50 emails a day» contado como «Responded to…»: lo que sigue haciendo no va en pasado, diga el verbo que diga.
  if (lang === "en" && !ended && lines.length > 0 && lines.every((l) => ENGLISH_NOW.test(l.trim()) && !/\b(?:19|20)\d\d\b/.test(l))) {
    const first = /^\p{L}+/u.exec(out)?.[0].toLowerCase() ?? "";
    const base = nowOf(first).find((v) => ENGLISH_NOW.test(`${v} `));
    if (base) out = upper(base) + out.slice(first.length);
  }
  for (const l of lines) {
    const heads = l.normalize("NFC").split(/[.;:,•]+|\s+(?:y|e|and|that|que|when|cuando)\s+(?:(?:my|the|mi|el|la) \p{L}+ )?/u).flatMap((part) => /^[^\p{L}]*(\p{L}{3,})/u.exec(part)?.[1].toLowerCase() ?? []);
    // «Mantengo la satisfacción en 92% durante 2024»: ese año ya pasó, aunque siga en el trabajo.
    // En un párrafo, el año de una frase no cambia el tiempo de las demás.
    const sentences = l.normalize("NFC").toLowerCase().split(/(?<=[.;])\s+/);
    for (const said of heads) {
      const own = sentences.find((x) => new RegExp(`(?<!\\p{L})${said}(?!\\p{L})`, "u").test(x)) ?? l;
      const over = ended || (Number(DONE_YEAR.exec(bare(own))?.[1] ?? 9999) < new Date().getFullYear());
      // «Manages 6 accounts»: un CV no habla de «él» ni de «ella».
      // «Notes tool: splits my notes and answers…»: ahí habla de la herramienta.
      if (lang === "en" && THIRD.test(said) && !THIRD.test(heads[0])) continue;
      const h = lang === "en" && THIRD.test(said) ? said.replace(/ies$/, "y").replace(/(ch|ss)es$/, "$1").replace(/s$/, "") : said;
      const isNow = lang === "en" ? ENGLISH_NOW.test(`${h} `) : /o$/.test(h) && thenOf(h) !== h;
      const isPast = lang === "en" ? nowOf(h).some((v) => ENGLISH_NOW.test(`${v} `)) || Object.values(ENGLISH_PAST).includes(h) : /[éí]$/.test(h);
      if (steady && usedTo(h)) continue;
      const half = lang === "es" && !ended && usedTo(h) ? conjugate(usedTo(h)!, false) : null;
      const [good, bad] = half ? [half, [toNow(`${upper(half)} la`).split(" ")[0].toLowerCase()]] : isNow ? (over ? [thenOf(h), [h]] : [h, lang === "en" ? [`${h}s`, thenOf(h)] : [thenOf(h)]]) : isPast ? [h, nowOf(h)] : ["", []];
      for (const b of bad) if (good && b !== good) out = out.replace(new RegExp(`${at}${b}${lang === "en" ? "s?" : ""}(?!\\p{L})`, "giu"), (w) => (/^\p{Lu}/u.test(w) ? upper(good) : good));
    }
  }
  const once_ = out;
  if (steady) for (const h of ownWords_) {
    const verb = usedTo(h);
    const once = verb && conjugate(verb, false);
    if (!once) continue;
    for (const b of [once, toNow(`${upper(once)} la`).split(" ")[0].toLowerCase()]) out = out.replace(new RegExp(`${at}((?:l[oae]s? |les? |me |se l[oae]s? )?)${b}(?!\\p{L})`, "giu"), (w, who: string) => { const said = w.slice(who.length); return `${who}${/^\p{Lu}/u.test(said) ? upper(h) : h}`; });
  }
  // «Miré las cámaras y hacía rondas» mezcla dos tiempos: o todos los verbos vuelven, o ninguno.
  if (out !== once_ && [...out.matchAll(new RegExp(`${at}(?:l[oae]s? |les? |me |se l[oae]s? )?(\\p{L}+[éí]|hice|tuve|puse|di|fui)(?!\\p{L})`, "giu"))].some((m) => !ownWords_.has(m[1].toLowerCase()))) out = once_;
  if (steady && lines.length === 1) out = habitual(out, lines[0]);
  // «En 2022 llevé productos y anotaba la temperatura»: el año al final parece ser solo de lo último.
  if (lines.length === 1) {
    const year = /^[^\p{L}]*((?:en|in|during|durante) (?:19|20)\d\d)(?![\d-])/iu.exec(lines[0])?.[1];
    const tail = year && / (?:y|e|and) /.test(out) ? new RegExp(`,? ${year}\\.?$`, "iu").exec(out) : null;
    if (year && tail) out = `${upper(year.toLowerCase())}${lang === "en" ? "," : ""} ${out.charAt(0).toLowerCase()}${out.slice(1, tail.index)}`;
  }
  // «Diseño en AutoCAD y EPANET de redes»: ahí «diseño» es la cosa, no el verbo; «diseñé en EPANET de redes» no se dice.
  if (steady) {
    const [, thing, tools] = /^[^\p{L}]*(\p{L}+) en ([^,;.]+?) (?=del? )/iu.exec(lines[0]) ?? [];
    const verb = thing && NOUNS[bare(thing)];
    const told = verb && [conjugate(verb, false), conjugate(verb, true)].map((v) => `${upper(v ?? "")} en ${tools} `).find((v) => out.toLowerCase().startsWith(v.toLowerCase()));
    // Si al reescribir se cayó el «de» («diseñé en EPANET redes»), vuelve con él.
    if (told) out = `${ended ? "Hice" : "Hago"} el ${thing.toLowerCase()} en ${tools} ${/^del? /i.test(out.slice(told.length)) ? "" : "de "}${out.slice(told.length)}`;
  }
  if (lang === "es") {
    // «Avisé cuando se acaban los productos»: esa parte se queda como la dijo la persona («cuando se estaban acabando»).
    const said = lines.flatMap((l) => WHEN.exec(l.normalize("NFC"))?.[0] ?? []);
    if (ended && said.length === 1 && /(?:aba|ía)n?(?!\p{L})/u.test(said[0])) {
      const own = contentWords(said[0]).map((w) => w.slice(0, 4));
      out = out.replace(WHEN, (w) => (contentWords(w).some((x) => own.includes(x.slice(0, 4))) ? said[0] : w));
    }
    if (ended) out = out.replace(/ antes de que se (l[ea]s? )?venza(n?)(?!\p{L})/giu, (_, who: string | undefined, n: string) => ` antes de que se ${who ?? ""}venciera${n}`);
    // «Hice aseo de 3 pisos, y manejo de brilladora»: le falta su verbo.
    out = out.replace(/^(Hice .+?, y|Hago .+?, y) manejo de (?=\p{Ll})/u, (_, a: string) => `${a} ${/^Hice/.test(a) ? "manejé" : "manejo"} `);
    out = out.replace(/^Baño en cama y cambi[éo](?: de)? pañal(?:es)?/iu, `${ended ? "Hice" : "Hago"} baño en cama y cambio de pañales`);
  }
  if (lang === "es" && lines.length === 1) {
    // «Público vacantes»: es el verbo, no la gente.
    out = out.replace(/^Público (?=\p{Ll}+(?:es|as|os)(?!\p{L}))/u, ended ? "Publiqué " : "Publico ");
    // «Conciliaciones bancarias de 9 cuentas» → «Concilié bancarias…»: al adjetivo le falta su nombre.
    const [, thing, kind] = /^[^\p{L}]*(\p{L}+(?:ciones|ción)) (\p{L}+(?:arias?|ales?|icas?|ivas?)) /iu.exec(lines[0]) ?? [];
    if (thing && new RegExp(`^\\p{L}+[éo] ${kind} `, "iu").test(out)) out = out.replace(/^\p{L}+/u, `${ended ? "Hice" : "Hago"} ${thing.toLowerCase()}`);
    // «Ayudante de obra, mezcla, cargue de material»: el oficio y después lo que hacía.
    out = out.replace(/^((?:Ayudante|Auxiliar) de \p{Ll}+), ([^,.]+), ([^,.]+)$/u, (_, post: string, one: string, two: string) => `${ended ? "Trabajé" : "Trabajo"} como ${post.toLowerCase()}: ${one} ${/^h?i/i.test(two) ? "e" : "y"} ${two}`);
  }
  if (lang === "es") {
    // «Reparto mercancía», «Registro notas», en un trabajo que terminó: sin «de» detrás es el verbo, y va en pasado.
    if (ended) out = out.replace(/^(Apoyo|Manejo|Control|Controlo|Registro|Recaudo|Reparto|Diseño|Refuerzo|Cargo|Trabajo) (?!del? |en |con |por |y )(?=\p{Ll}|\d)/u, (w) => `${toPast(`${w}la x`).split(" ")[0]} `);
    // «Curaciones y cambio de posición en pacientes»: quien cambia de posición es el paciente, no la persona.
    out = out.replace(/(?<=^|, )(Hice|Hago|hice|hago) ([^,;.]+?) y cambi[éo] de posición (?:en|a|de) /u, "$1 $2 y cambios de posición a ").replace(/(?<!\p{L})([Cc])ambi([éo]) de posición (?:en|a|de) (?=(?:los |las )?(?:pacientes|residentes|adultos))/gu, (_, c: string, end: string) => `${c === "C" ? (end === "é" ? "Hice" : "Hago") : end === "é" ? "hice" : "hago"} cambios de posición a `);
    // «Hice informes que le mando al dueño», en un trabajo que terminó.
    if (ended) out = out.replace(/ que da (?=(?:la|el|mi) \p{L}+(?:$|[,;.]| [ye] ))/u, " que daba ").replace(/ que ((?:l[ea]s? |los |las |lo )?)(\p{Ll}{2,}o)(?= (?:al?|en|con|para|por|cada) )/gu, (all, who: string, w: string) => { const then = imperfect(toPast(`${upper(w)} la x`).split(" ")[0].toLowerCase()); return isVerb(w) && then ? ` que ${who}${then}` : all; });
    // «Controlé la glucometría y aplicación de insulina»: a la segunda tarea le falta su verbo.
    out = out.replace(/^(Control(?:é|o)|Llev(?:é|o)|Tom(?:é|o)) ([^,;.]+?) y (aplicación|administración) de (?=\p{Ll})/u, (_, a: string, rest: string, noun: string) => `${a} ${rest} y ${(noun === "aplicación" ? ["apliqué", "aplico"] : ["administré", "administro"])[/é$/.test(a) ? 0 : 1]} `);
  }
  // «Cleaned and join data from 3 sources»: si la persona escribió los dos en pasado, los dos van en pasado.
  if (lang === "en") out = out.replace(/(\p{L}+ed and )(\p{Ll}+)(?= )/gu, (all, by: string, w: string) => (!/ed$/.test(w) && lines.some((l) => bare(l).includes(bare(`${by}${past(w)}`))) ? `${by}${past(w)}` : all));
  // «Learning Next.js in my free time»: lo está aprendiendo; «Learned» dice que ya lo sabe.
  if (lang === "en" && lines.length === 1 && /^[^\p{L}]*learning /iu.test(lines[0]) && /^learn(?:ed|t)? /i.test(out)) out = out.replace(/^learn(?:ed|t)? /i, "Learning ");
  if (lang === "es" && lines.length === 1 && /^[^\p{L}]*(?:learning|aprendiendo) /iu.test(lines[0])) out = out.replace(/^(?:Aprendí(?: a usar)?|Aprendiendo|Aprendo) /u, ended ? "Estaba aprendiendo " : "Estoy aprendiendo ");
  // «Manejo brilladora» suena cortado, y los calendarios no se «mantienen»: se llevan.
  if (lang === "es") out = out.replace(/^(Manej(?:é|o|aba)) (brilladora|máquina plana)(?: y (?=fileteadora))?/u, (all, v: string, x: string) => `${v} la ${x}${/ y $/.test(all) ? " y la " : ""}`)
    .replace(/^Mant(uve|enía|engo) (?=(?:el|los) calendarios?(?!\p{L}))/u, (_, end: string) => `${{ uve: "Llevé", "enía": "Llevaba", engo: "Llevo" }[end]} `);
  // «Share a weekly report» es uno: «weekly reports» suena a varios.
  if (lang === "en") for (const m of lines.join("\n").matchAll(/\ba ((?:daily|weekly|monthly|quarterly) [a-z]+)\b/gi)) out = out.replace(new RegExp(`\\b${m[1]}s\\b`, "i"), `a ${m[1].toLowerCase()}`);
  // «Aseé 3 pisos» no lo dice nadie.
  if (lang === "es") out = out.replace(/^Ase(é|o|aba) (?=\d|los |las |la )/u, (_, end: string) => `${({ "é": "Hice", "o": "Hago", "aba": "Hacía" } as Record<string, string>)[end]} el aseo de `);
  // En Colombia los datos se digitan, no se teclean.
  if (lang === "es") out = out.replace(/^Tecle([éo]) /u, "Digit$1 ");
  // «Entregué turno» y «Di baño» no los dice nadie en el oficio.
  if (lang === "es") out = out.replace(/^Entreg(ué|o) turnos?(?=$|[.,])/u, (_, end: string) => `${end === "o" ? "Hago" : "Hice"} entrega de turno`)
    .replace(/^(Di|Doy|Brind[éo]|Hice|Hago) baño, alimentación y acompañamiento (?:a|de) (?=\p{L})/u, (_, w: string) => `Me encarg${/^(?:Doy|Brindo|Hago)$/.test(w) ? "o" : "ué"} del baño, la alimentación y el acompañamiento de `);
  if (lang === "es") out = theirs(out, lines, ended);
  if (lang === "en" && lines.some((l) => /\bthe\s+other\s+two\b/i.test(l))) out = out.replace(/(?<=\band )(?:other two|two other)(?= )/, "the other two");
  out = out.replace(/(?<=\d )([ap])\.? ?m\.?(?!\p{L})(?= |$)/giu, (_, x: string) => `${x.toLowerCase()}.m.`);
  // «y hice» se dice «e hice», y a un paciente no se le «cambia de pañal»: se le cambia el pañal.
  // «Tengo el curso de alturas vencido»: «tuve» suena a que ya lo renovó.
  if (lines.some((l) => /\btengo (?:el |la |mi |un |una )?(?:curso|licencia|certificad|libreta|carne|tarjeta|titulo|diplomado)/.test(l.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()))) out = out.replace(/(?<!\p{L})tuve (?=(?:el |la |mi |un |una )?(?:curso|licencia|certificad|libreta|carn[eé]|tarjeta|t[ií]tulo|diplomado))/giu, (w) => (w[0] === "T" ? "Tengo " : "tengo "));
  return lang === "es" ? out.replace(/ y (?=h?i(?![aeo])\p{L})/giu, " e ").replace(/(?<=\bcambi)(?<!(?:el|un|del?|al) cambi)(?<!cama y cambi(?=o))(é|o) de pañal(?:es)?(?!\p{L})/gu, "$1 pañales") : out;
}

/** «Concilié 7 cuentas, digitación de facturas y reunión de papeles»: si la frase empieza con un verbo, lo demás también es algo que hizo. */
export function verbal(text: string, current: boolean): string {
  const first = /^\p{L}+/u.exec(text)?.[0] ?? "";
  if (!(/[éí]$/.test(first) || (/o$/.test(first) && isVerb(first))) || /^(?:hice|hago|tuve|tengo|brindé|brindo|llevé|llevo|realicé|realizo|apoyé|apoyo|trabajé|trabajo|recibí|recibo|participé|participo|coordiné|coordino|controlé|controlo|manejé|manejo|incluí)$/iu.test(first)) return text;
  return text.replace(/(, (?:y |e )?| y | e )(\p{Ll}+) de(l)? (?:(la|las|los|el) )?/gu, (all, by: string, w: string, l: string | undefined, art: string | undefined, at: number) => {
    // «Usé Jira para el análisis de requisitos, diseño de casos y reporte de errores»: todo eso es para qué lo usó, no lo que hizo después.
    const aim = / para (?:el|la|los|las) (\p{Ll}+)(?: del? [^,;.]+)?(?:, [^,;.]+)*$/u.exec(text.slice(0, at))?.[1];
    if (aim && (NOUNS[bare(aim)] || /(?:ci[oó]n|miento|sis)$/.test(aim))) return all;
    // «Preparo platos, con mise en place y control de temperatura»: las dos cosas cuelgan de «con».
    if (/^ [ye] $/.test(by) && /, con (?:\p{Ll}+ ?){1,4}$/u.test(text.slice(0, at))) return all;
    const verb = bare(w) === "reunion" ? "reunir" : NOUNS[bare(w)];
    const told = verb && conjugate(verb, current && !/[éí]$/.test(first));
    return told ? `${by}${told} ${l ? "el " : art ? `${art} ` : ""}` : all;
  });
}

/** El primer verbo en presente, en pasado. Solo verbos conocidos: lo demás queda igual. */
const past = (w: string) => ENGLISH_PAST[w] ?? (/e$/.test(w) ? `${w}d` : /[^aeiou]y$/.test(w) ? `${w.slice(0, -1)}ied` : `${w}ed`);
export function englishPast(text: string): string {
  return text.replace(ENGLISH_NOW, (w) => upper(past(w.toLowerCase()))).replace(/( and )(\p{Ll}+)(?= )/gu, (all, by: string, w: string) => (ENGLISH_NOW.test(`${w} `) && !/^(?:report|review|support|design|plan|test|record|update|post|book|file|process|work|cover|use|track|train|lead|cut|set)$/.test(w) ? `${by}${past(w)}` : all))
    // «Moved cards when a task is done»: la segunda parte también ya pasó.
    .replace(/ (when|if) (they|i|we) (\p{Ll}+)(?=[ .,]|$)/giu, (all, by: string, who: string, w: string) => (/(?:ed|d|t)$/.test(w) || ENGLISH_PAST[w] === undefined && !/^(?:clash|need|ask|call|want|fail|arrive|finish|change|order|request|open|close)$/.test(w) ? all : ` ${by} ${who} ${past(w)}`))
    .replace(/ when (?:(?:an?|the|\p{Ll}+) ){1,2}(?:is|are|arise)(?=[ .,]|$)/gu, (part) => part.replace(/is$/, "was").replace(/are$/, "were").replace(/arise$/, "arose"));
}

/** Corregir una línea no le cambia el tiempo: si empezaba «Answer…», sigue «Answer…». */
export function sameTense(own: string, fixed: string): string {
  const [a, b] = [own, fixed].map((t) => /^[^\p{L}]*(\p{L}+)/u.exec(t)?.[1] ?? "");
  return a && b && ENGLISH_NOW.test(`${a} `) && past(a.toLowerCase()) === b.toLowerCase() ? fixed.replace(b, upper(a.toLowerCase())) : fixed;
}

/** Un verbo que la persona escribió solo en presente no pasa a pasado a mitad de la frase. */
export function presentAgain(text: string, lines: string[]): string {
  const said = new Set(lines.flatMap((l) => l.toLowerCase().normalize("NFC").match(/\p{L}+/gu) ?? []));
  return text.replace(/(?<=(?:^|, | y | e )(?:l[oae]s? |les? )?)\p{L}+[éí](?!\p{L})/giu, (w) => {
    const now = toNow(`${upper(w.toLowerCase())} la`).split(" ")[0];
    return !said.has(w.toLowerCase()) && said.has(now.toLowerCase()) ? (/^\p{Lu}/u.test(w) ? now : now.toLowerCase()) : w;
  });
}

/** «Conducted calls» en un trabajo que sigue y cuya línea está en presente: vuelve al presente. */
/** «Tagged each case and escalated complex issues», de quien escribió «Tag each case» en su trabajo de hoy: todos los verbos van en presente. */
export function englishToday(text: string, line: string): string {
  if (!ENGLISH_NOW.test(line.replace(/^[^\p{L}]+/u, "")) || /\b(?:19|20)\d\d\b/.test(line)) return text;
  return text.replace(/(^|, | and |, and )(\p{L}{3,})(?= )/gu, (all, by: string, w: string) => {
    const said = w.toLowerCase();
    const base = Object.keys(ENGLISH_PAST).find((v) => ENGLISH_PAST[v] === said && v !== said) ?? (/ed$/.test(said) ? [said.slice(0, -2), said.slice(0, -1)].find((v) => ENGLISH_NOW.test(`${v} `)) : undefined);
    return base ? `${by}${/^\p{Lu}/u.test(w) ? upper(base) : base}` : all;
  }).replace(/ (when|if) (they|i|we) (\p{L}+)/giu, (all, by: string, who: string) => new RegExp(` ${by} ${who} \\p{L}+`, "iu").exec(line)?.[0].toLowerCase().replace(" i ", " I ") ?? all);
}
/** «Etiquetaba cada caso y escalaba los difíciles», en el trabajo de hoy: «Etiqueto… y escalo…». */
export function habitNow(text: string): string {
  const now = (w: string) => { const l = w.toLowerCase(); const v = /aba$/.test(l) ? `${l.slice(0, -3)}ar` : [`${l.slice(0, -2)}er`, `${l.slice(0, -2)}ir`].find((x) => NOW[bare(x)] || ER_IR.includes(x)); const done = v ? conjugate(v, true) : null; return done ? (/^\p{Lu}/u.test(w) ? upper(done) : done) : w; };
  return /^\p{L}+(?:aba|ía) /u.test(text) ? text.replace(/^\p{L}+(?:aba|ía)(?= )/u, now).replace(/(?<=(?:,| y| e) )\p{Ll}+(?:aba|ía)(?= )/gu, now) : text;
}
export function englishNow(text: string, line: string): string {
  const verb = /^\p{L}+/u.exec(text)?.[0].toLowerCase() ?? "";
  // «Presented monthly findings» en el trabajo de hoy sigue siendo «Presented», no «Present».
  if (verb.length > 2 && past(verb) === /^[^\p{L}]*(\p{L}+)/u.exec(line)?.[1].toLowerCase()) {
    // «Fixed bugs and attended meetings»: los demás verbos van con el primero.
    return upper(past(verb)) + text.slice(verb.length).replace(/(?<= and )\p{Ll}{3,}(?= )/gu, (w) => (new RegExp(`\\b${past(w)}\\b`, "i").test(line) ? past(w) : w));
  }
  if (!ENGLISH_NOW.test(line.trim())) return text;
  const irregular = Object.keys(ENGLISH_PAST).find((v) => ENGLISH_PAST[v] === verb);
  const bare = irregular ?? ["work", "conduct", "perform", "manage", "support", "answer", "deliver", "assist", "provide", "maintain", "refund", "train", "track", "process", "review", "use", "share", "handle", "resolve", "report", "create"].find((v) => (/e$/.test(v) ? `${v}d` : `${v}ed`) === verb);
  return bare && bare !== verb ? upper(bare) + text.slice(verb.length) : text;
}

/** «Analice registros»: al traducir se cayó la tilde, y así suena a una orden. Solo si la línea de origen no lo escribe igual. */
export function firstAccent(text: string, own: string): string {
  return text.replace(/^(\p{Lu}\p{Ll}+)e(?= )|(?<= y )(\p{Ll}+)e(?= (?:los?|las?|el|en|con|una?|a|su|sus|\p{L}+[sn])(?!\p{L}))/gu, (w) =>
    /^(?:analic|monitore|valid|ejecut|diseñ|desarroll|cre|implement|lider|gestion|automatic|optimic|realic|coordin|particip|utilic|supervis|document|planifiqu|identifiqu|configur|administr|elabor|prepar|revis|verifiqu|organic|capacit|colabor|mejor)e$/iu.test(w) && !new RegExp(`(?<!\\p{L})${w}(?!\\p{L})`, "iu").test(own) ? `${w.slice(0, -1)}é` : w);
}
