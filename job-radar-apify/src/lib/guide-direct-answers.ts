// Direct answers for /guias. The signed markdown stays untouched: this block
// is added at render time, the same way the calculator links are. Answers
// restate the guide's practical point and do not introduce new figures.

import type { FaqItem } from "./aeo-direct-answer.js";

export interface GuideDirectAnswer {
  question: string;
  answer: string;
  tipsHeading?: string;
  tips?: ReadonlyArray<string>;
  faqs?: ReadonlyArray<FaqItem>;
}

const GUIDES: Record<string, GuideDirectAnswer> = {
  "agencia-publica-de-empleo-sena": {
    question: "¿Cómo usar la Agencia Pública de Empleo del SENA?",
    answer:
      "La Agencia Pública de Empleo del SENA orienta, muestra vacantes y hace talleres sin cobrarte por inscribirte. Puedes acercarte a una oficina o crear tu hoja de vida en el Servicio Público de Empleo. Ningún prestador autorizado debe pedirte dinero por una vacante. Combínala con otros buscadores y desconfía de quien cobre por «asegurarte» un puesto.",
    tipsHeading: "Cómo aprovechar la Agencia Pública de Empleo",
    tips: [
      "Crea la hoja de vida en el Servicio Público de Empleo y completa estudios, cursos y la ciudad donde sí puedes trabajar. Los orientadores usan esos datos para la preselección.",
      "Pregunta en la oficina del SENA más cercana el horario antes de ir. El portal a veces está en actualización y la atención presencial sigue siendo gratuita.",
      "Si alguien te pide plata por inscribirte, por una entrevista o por reservarte una vacante, no pagues. Revisa el prestador en el directorio del Servicio Público de Empleo."
    ],
    faqs: [
      {
        question: "¿La Agencia Pública de Empleo del SENA cobra por inscribirme?",
        answer:
          "No. Los servicios básicos de gestión y colocación son gratuitos para quien busca trabajo. Si te piden un pago por el registro o por una vacante, trátalo como una señal de alerta."
      },
      {
        question: "¿Dónde me registro en la Agencia Pública de Empleo?",
        answer:
          "Puedes pedir orientación en una oficina de atención del SENA o crear la cuenta y la hoja de vida en el portal del Servicio Público de Empleo. Los dos caminos se pueden usar a la vez."
      },
      {
        question: "¿La inscripción en el SENA garantiza un contrato?",
        answer:
          "No. La agencia intermedia y orienta. La selección y la contratación las hace cada empresa. Inscribirte abre vacantes de la red pública, no reserva un puesto."
      },
      {
        question: "¿Sirve la Agencia Pública de Empleo si busco práctica?",
        answer:
          "Sí. Los empleadores deben reportar también sus plazas de práctica, así que la red pública es un lugar útil para la etapa productiva y para el contrato de aprendizaje, junto con otros buscadores."
      }
    ]
  },
  "auxiliar-administrativo": {
    question: "¿Qué hace un auxiliar administrativo y cómo se busca ese trabajo en Colombia?",
    answer:
      "El auxiliar administrativo organiza documentos, atiende personas y apoya la caja o la agenda de una oficina. En Colombia no hay una tarjeta profesional única para el cargo: pesa más la hoja de vida, el manejo de computador y la disponibilidad. Revisa el aviso completo, confirma si piden experiencia y postúlate en la fuente que publicó la vacante."
  },
  "auxiliar-de-enfermeria": {
    question: "¿Qué se necesita para trabajar como auxiliar de enfermería en Colombia?",
    answer:
      "El auxiliar de enfermería estudia un programa del SENA o de una institución autorizada y apoya al personal de salud en clínicas, hogares y consultorios. El título no se improvisa en la hoja de vida. Antes de postularte, lee si el aviso pide la tarjeta o la constancia de estudio y aplica solo en el canal oficial de la institución."
  },
  "buscar-empleo-en-venezuela": {
    question: "¿Dónde buscar trabajo en Venezuela?",
    answer:
      "En Venezuela conviene cruzar el portal de la empresa, las bolsas universitarias y los agregadores, y leer cada aviso antes de enviar documentos. Pide el nombre de la empresa, el lugar de trabajo y la forma de pago por escrito. Desconfía de quien cobre por «guardar» el puesto o pida claves bancarias por mensaje."
  },
  cesantias: {
    question: "¿Cuándo consignan las cesantías en Colombia?",
    answer:
      "Las cesantías se liquidan al cerrar el año y el empleador debe consignarlas en el fondo que tú elegiste en febrero. Los intereses te los pagan a ti en enero, no al fondo. Si no aparecen, pide el comprobante por escrito y revisa el extracto del fondo antes de firmar un paz y salvo."
  },
  "como-hacer-una-hoja-de-vida": {
    question: "¿Cómo hacer una hoja de vida en Colombia?",
    answer:
      "Una hoja de vida útil cabe en una o dos páginas: datos de contacto, estudios, cargos con fechas y una función concreta en cada uno. En el sector público a veces piden el formato de Función Pública. No inventes títulos ni cargos. Adjunta certificados solo si el aviso los pide y postúlate en el enlace de la empresa."
  },
  "como-renunciar-a-un-trabajo": {
    question: "¿Cómo renunciar a un trabajo en Colombia?",
    answer:
      "La renuncia se presenta por escrito, con la fecha y tu firma, y conservas una copia. Revisa el contrato: en un término indefinido la ley pide un aviso previo, salvo que la causa sea imputable al empleador. Al salir te deben la liquidación de lo causado. No firmes un paz y salvo si aún no te muestran el cálculo."
  },
  "contrato-de-aprendizaje-sena": {
    question: "¿Cómo funciona el contrato de aprendizaje del SENA?",
    answer:
      "El contrato de aprendizaje forma en la empresa mientras estudias. No es un contrato laboral ordinario: el apoyo de sostenimiento y la afiliación siguen reglas propias del SENA y del Código. Léelo antes de firmar, confirma la etapa lectiva y la productiva, y desconfía de quien te cobre por «conseguirte» la plaza."
  },
  "derechos-laborales-venezuela": {
    question: "¿Cuáles son los derechos laborales básicos en Venezuela?",
    answer:
      "En Venezuela el contrato, el salario, la jornada y las prestaciones sociales están en la ley del trabajo. Pide que el cargo, el horario y la forma de pago queden por escrito. Guarda recibos y mensajes. Si la oferta llega solo por una red social y pide dinero por adelantado, no la trates como un empleo formal."
  },
  "descuentos-de-nomina": {
    question: "¿Qué descuentos de nómina son legales en Colombia?",
    answer:
      "De la nómina salen, por ley, los aportes del trabajador a salud y a pensión. Otros descuentos —libranza, cooperativa o un préstamo— necesitan tu autorización o una orden. El empleador no puede descontar lo que quiera al final del mes. Pide el desprendible y compara cada línea con lo que firmaste."
  },
  "despido-sin-justa-causa": {
    question: "¿Qué pasa si me despiden sin justa causa en Colombia?",
    answer:
      "Si el empleador termina el contrato sin una justa causa comprobada, además de la liquidación debe la indemnización del artículo 64 del Código Sustantivo del Trabajo. El valor cambia si el contrato es fijo, de obra o indefinido. Pide la carta de despido y el cálculo por escrito, y no firmes de una vez si las cifras no cuadran."
  },
  "entrevista-de-trabajo": {
    question: "¿Cómo prepararse para una entrevista de trabajo en Colombia?",
    answer:
      "Lee el aviso completo, prepara dos ejemplos de algo que hayas hecho y anota preguntas sobre el horario, el contrato y el lugar. Llega con la hoja de vida que enviaste. Nadie serio te pide dinero, claves ni fotos de documentos por fuera del proceso. Si la cita cambia de canal a última hora, confirma con la empresa."
  },
  "horas-extra-y-recargos": {
    question: "¿Cómo se pagan las horas extra y los recargos en Colombia?",
    answer:
      "La hora extra y el trabajo nocturno, dominical o festivo tienen un recargo sobre la hora ordinaria. No todo el tiempo de más es hora extra: depende de la jornada pactada y de si te la ordenaron. Anota entrada y salida, pide que el pago aparezca en el desprendible y compara ese valor con la regla del Código."
  },
  "liquidacion-del-contrato": {
    question: "¿Qué incluye la liquidación de un contrato en Colombia?",
    answer:
      "Al terminar el contrato te deben el salario pendiente, la prima proporcional, las cesantías que no se consignaron, sus intereses y las vacaciones no disfrutadas. La indemnización solo entra si el despido fue sin justa causa. Pide el detalle de cada concepto y compáralo con las fechas del contrato antes de firmar."
  },
  "medio-tiempo-fines-de-semana-por-dias": {
    question: "¿Cómo buscar trabajo de medio tiempo o fines de semana en Colombia?",
    answer:
      "El medio tiempo y el trabajo de fines de semana siguen siendo contrato si hay subordinación: jornada, pago y descanso se acuerdan por escrito. Lee si el aviso dice medio tiempo en el título y confirma el horario en la descripción. Desconfía de cupos que se «reservan» con una consignación antes de la entrevista."
  },
  "ofertas-de-empleo-falsas": {
    question: "¿Cómo reconocer una oferta de empleo falsa en Colombia?",
    answer:
      "Una oferta falsa apura el pago, pide claves bancarias o promete un cupo a cambio de un curso obligatorio. La empresa real tiene un aviso con cargo, ciudad y un canal que puedes verificar. No consignes para «apartar» la vacante. Cruza el nombre con el portal de la empresa y reporta el aviso si algo no cierra."
  },
  "periodo-de-prueba": {
    question: "¿Cuánto dura el periodo de prueba en Colombia?",
    answer:
      "El periodo de prueba se pacta por escrito al empezar el contrato y tiene un tope en el Código Sustantivo del Trabajo. Durante ese tiempo cualquiera de las dos partes puede terminar, pero el empleador igual debe pagar lo trabajado y las prestaciones causadas. Si no está escrito, no des por hecho que estás a prueba."
  },
  "prestaciones-sociales": {
    question: "¿Cuáles son las prestaciones sociales en Colombia?",
    answer:
      "En un contrato de trabajo las prestaciones sociales son la prima, las cesantías, los intereses de las cesantías y las vacaciones. No dependen de que el contrato sea fijo o indefinido: se causan por el tiempo trabajado. El auxilio de transporte se suma a algunas bases y no a otras. Pide el cálculo si la liquidación no las muestra."
  },
  "tipos-de-contrato-de-trabajo": {
    question: "¿Qué tipos de contrato de trabajo hay en Colombia?",
    answer:
      "Los contratos de trabajo más usados son el término indefinido, el término fijo y el de obra o labor. Los tres generan salario, prestaciones y vacaciones en proporción al tiempo. La diferencia está en cómo y cuándo pueden terminarse. Lee la fecha de fin y la forma de renovación antes de firmar, y guarda una copia."
  },
  "trabajar-en-colombia-siendo-venezolano": {
    question: "¿Cómo buscar trabajo en Colombia siendo venezolano?",
    answer:
      "Para trabajar en Colombia hace falta un documento vigente que te permita estar y, cuando la norma lo exija, autorización para contratar. Las empresas formales piden esos papeles en la entrevista, no un pago por «agilizar» el contrato. Arma la hoja de vida con estudios y oficios reales y postúlate en avisos que digan la ciudad."
  },
  "trabajo-de-temporada": {
    question: "¿Cómo es el trabajo de temporada en Colombia?",
    answer:
      "El trabajo de temporada suele ser un contrato a término fijo o por obra durante una campaña. Aunque dure pocas semanas, se causan prestaciones en proporción a los días. Pregunta la fecha de fin, el horario y la liquidación antes de empezar. Al cerrar el contrato, revisa que te paguen lo causado y no solo el último jornal."
  },
  "trabajo-remoto-colombia": {
    question: "¿Cómo buscar trabajo remoto en Colombia?",
    answer:
      "Un empleo remoto en Colombia puede ser contrato laboral o prestación de servicios: no es lo mismo en salud, pensión y horario. Lee si el aviso dice remoto y si exige vivir en una ciudad. Confirma las herramientas y el horario con la empresa. Aplica en el enlace original y desconfía de quien cobre por «activarte» la vacante."
  },
  "trabajo-sin-experiencia": {
    question: "¿Dónde buscar trabajo sin experiencia en Colombia?",
    answer:
      "El primer empleo se busca en avisos que dicen que no piden experiencia, en prácticas y en la Agencia Pública de Empleo del SENA. La frase la escribe la empresa: léela en el aviso, no solo en el título. Arma una hoja de vida con estudios, cursos y oficios reales, y postúlate en la fuente sin pagar a un intermediario."
  }
};

export function guideDirectAnswer(slug: string): GuideDirectAnswer | null {
  return GUIDES[slug] ?? null;
}

export function guideDirectAnswerSlugs(): string[] {
  return Object.keys(GUIDES);
}

/** Question and answer pairs that are visible on the guide page. */
export function guideVisibleFaqs(block: GuideDirectAnswer): FaqItem[] {
  return [{ question: block.question, answer: block.answer }, ...(block.faqs ?? [])];
}
