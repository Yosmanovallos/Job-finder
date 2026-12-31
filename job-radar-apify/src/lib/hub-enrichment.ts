// Unique intro, tips and FAQs for hubs that Search Console and Ubersuggest
// showed on page 2–3 or flagged as thin. Copy is localized and does not
// invent salaries, vacancy counts or dates: those stay in the live table.

import {
  buildLiveFactRows,
  renderDirectAnswerHtml,
  renderFaqListHtml,
  renderTipListHtml,
  type FactRow,
  type FaqItem,
  type LiveFactsInput
} from "./aeo-direct-answer.js";

export interface HubEnrichment {
  path: string;
  question: string;
  answer: string;
  tipsHeading: string;
  tips: readonly string[];
  faqs: readonly FaqItem[];
}

const HUBS: readonly HubEnrichment[] = [
  {
    path: "/empleos/ibague",
    question: "¿Cómo buscar trabajo en Ibagué?",
    answer:
      "En Ibagué la búsqueda se mueve entre el comercio del centro, la alcaldía y la gobernación del Tolima, los hospitales y las plantas de alimentos que despachan desde la ciudad. Lleva una hoja de vida de una página, escribe en qué zona puedes presentarte y lee el horario del aviso. Postúlate en el portal que publicó la vacante.",
    tipsHeading: "Cómo mover la búsqueda en Ibagué",
    tips: [
      "Pregunta en la Agencia Pública de Empleo del SENA de Ibagué por talleres de esta semana. La orientación es gratuita y no reemplaza leer el aviso.",
      "Si el cargo es de caja, almacén o atención, indica disponibilidad de sábado solo si de verdad puedes ir. Muchas tiendas del centro entrevistan entre semana en la mañana.",
      "Guarda el nombre de la empresa y la dirección del local. Una cita que cambia a un barrio distinto sin aviso merece una llamada de confirmación."
    ],
    faqs: [
      {
        question: "¿Qué sectores contratan seguido en Ibagué?",
        answer:
          "Comercio, salud, alimentos y el sector público aparecen con frecuencia en los avisos de la ciudad. La lista viva de esta página muestra solo empresas con vacantes activas hoy, no un ranking cerrado."
      },
      {
        question: "¿Conviene vivir en Ibagué y buscar en el Espinal o en Girardot?",
        answer:
          "Solo si el aviso dice la sede y tú puedes llegar a ese horario. No des por hecho que un empleo publicado en el Tolima es en Ibagué: lee el municipio antes de viajar a la entrevista."
      },
      {
        question: "¿Dónde confirmo que la vacante de Ibagué es real?",
        answer:
          "Abre el enlace de la fuente original, busca el mismo cargo en el sitio de la empresa y desconfía si te piden un consignación para separar la entrevista."
      }
    ]
  },
  {
    path: "/empleos/pasto",
    question: "¿Dónde buscar trabajo en Pasto?",
    answer:
      "En Pasto mira la Universidad de Nariño y las otras instituciones de la ciudad, los hospitales, el comercio de la carrera y las cooperativas lecheras y de café de la región. El clima y las vías cambian los horarios de entrega: pregunta la sede exacta. Arma la hoja de vida con oficios reales y aplica en el aviso original.",
    tipsHeading: "Qué revisar antes de postularte en Pasto",
    tips: [
      "Escribe si puedes viajar a Ipiales o a Túquerres. Varias rutas de la frontera y del campo entrevistan en Pasto pero el puesto queda en otro municipio.",
      "Para cargos de salud o de docencia, lleva las tarjetas y los certificados el día de la cita. No los envíes por un chat que no sea el de la institución.",
      "Si la oferta habla de «apoyo en frontera», pide por escrito el lugar, el turno y quién contrata. No entregues la cédula como garantía."
    ],
    faqs: [
      {
        question: "¿Las vacantes de Nariño en esta página son todas de Pasto?",
        answer:
          "No. Cada aviso trae su municipio. Usa esta página para ver lo que está activo y abre la oferta antes de suponer que el trabajo es en la capital."
      },
      {
        question: "¿Sirve la Agencia Pública de Empleo en Pasto?",
        answer:
          "Sí, como orientación gratuita y como otro canal de vacantes. No cobra por inscribirte y no reemplaza la postulación en la empresa que publicó el cargo."
      },
      {
        question: "¿Cómo evito una oferta falsa en Pasto?",
        answer:
          "Confirma el nombre de la empresa, no pagues por el formulario y desconfía de un enlace que pide la clave de tu banco o un adelanto por el uniforme."
      }
    ]
  },
  {
    path: "/empleos/bucaramanga",
    question: "¿Cómo buscar trabajo en Bucaramanga?",
    answer:
      "Bucaramanga concentra avisos de comercio, salud, banca, construcción y servicios para la industria del área. La UIS y las otras universidades alimentan prácticas y primeros empleos, pero el contrato lo firma la empresa. Revisa si la sede es Bucaramanga, Floridablanca, Girón o Piedecuesta, y postúlate solo en el enlace de la fuente.",
    tipsHeading: "Cómo organizar la búsqueda en Bucaramanga",
    tips: [
      "Anota el municipio del área metropolitana. Un aviso de «Santander» puede ser en Girón o en Piedecuesta, con otro tiempo de viaje.",
      "Para obra o interventoría, pregunta si piden tarjeta profesional antes de la entrevista. No inventes el número en la hoja de vida.",
      "Separa las postulaciones de práctica y las de contrato laboral. El apoyo de sostenimiento de un aprendiz no se parece a un salario de planta."
    ],
    faqs: [
      {
        question: "¿Esta página lista empleos de Floridablanca y Girón?",
        answer:
          "Lista las vacantes activas asociadas a Bucaramanga. Si el aviso nombra otro municipio del área, ese es el lugar de trabajo: léelo antes de aceptar la cita."
      },
      {
        question: "¿Dónde busco el primer empleo en Bucaramanga?",
        answer:
          "Revisa los avisos que dicen que no piden experiencia, las prácticas de tu universidad y la Agencia Pública de Empleo. Aplica en la fuente original."
      },
      {
        question: "¿Qué llevo a una entrevista en Bucaramanga?",
        answer:
          "La hoja de vida que enviaste, un documento de identidad y los certificados que el aviso pidió. Nadie debe cobrarte por entrar a la sala."
      }
    ]
  },
  {
    path: "/empleos/valledupar",
    question: "¿Dónde buscar trabajo en Valledupar?",
    answer:
      "En Valledupar los avisos se reparten entre el comercio, la salud, el sector público, la energía y los servicios del agro del Cesar. Las temporadas de eventos cambian la demanda de logística y atención, pero cada contrato tiene su fecha de fin. Lee el municipio, el horario y quién paga, y aplica en el portal que publicó la vacante.",
    tipsHeading: "Consejos para buscar trabajo en Valledupar",
    tips: [
      "Si el cargo es de evento o de cosecha, pide la fecha de terminación y cómo liquidan los días. Un turno corto también causa prestaciones cuando hay contrato.",
      "Confirma si la sede es Valledupar o un corregimiento. No viajes a una finca sin dirección y nombre de quien te recibe.",
      "Para la alcaldía, la gobernación o un hospital, usa el canal que dice el aviso. Un tercero que cobra por «meter la hoja de vida» no es ese canal."
    ],
    faqs: [
      {
        question: "¿Los empleos del Cesar aparecen todos en Valledupar?",
        answer:
          "No. Esta página muestra vacantes activas de Valledupar. Aguachica, Codazzi y otros municipios salen solo si el aviso los nombra como lugar de trabajo."
      },
      {
        question: "¿Hay trabajo temporal en Valledupar?",
        answer:
          "Puede haberlo cuando una empresa publica un contrato corto. La página no promete una temporada: muestra los avisos que siguen activos y tú lees la fecha."
      },
      {
        question: "¿Cómo sé si una empresa de Valledupar está contratando de verdad?",
        answer:
          "Cruza el aviso con el sitio de la empresa o con la entidad pública. Si el único paso es un pago o un grupo de mensajería, no sigas."
      }
    ]
  },
  {
    path: "/empleos/manizales",
    question: "¿Cómo buscar trabajo en Manizales?",
    answer:
      "Manizales junta universidad, café, salud, industria liviana y servicios para el eje cafetero. La Universidad de Caldas, la Nacional y las demás instituciones publican prácticas; el empleo lo ofrece quien firma el contrato. Mira si el turno es en Manizales o en un municipio vecino y postúlate en la fuente del aviso, con una hoja de vida sin cargos inventados.",
    tipsHeading: "Cómo buscar con calma en Manizales",
    tips: [
      "Pregunta si el trabajo es en la ciudad o en Chinchiná, Villamaría o Palestina. El aviso a veces dice Caldas y la planta queda por fuera del centro.",
      "En cargos de laboratorio, café o calidad, lleva los cursos con el nombre de la institución. Un pantallazo sin fecha no reemplaza el certificado.",
      "Si te ofrecen teletrabajo desde Manizales, confirma el horario de conexión y si debes ir unos días a la oficina. Remoto y presencial no se adivinan."
    ],
    faqs: [
      {
        question: "¿Las prácticas de las universidades de Manizales están en esta página?",
        answer:
          "Están cuando una empresa las publicó y siguen activas. La universidad puede tener su propia bolsa. Usa las dos y lee si el vínculo es aprendizaje o contrato."
      },
      {
        question: "¿Qué lleva alguien sin experiencia en Manizales?",
        answer:
          "Estudios, cursos del SENA o de la universidad, y un oficio concreto. No hace falta rellenar años de trabajo. El aviso dice si aceptan a quien empieza."
      },
      {
        question: "¿Dónde denuncio un cobro por una vacante en Manizales?",
        answer:
          "No pagues. La gestión básica de empleo es gratuita en la red del Servicio Público de Empleo. Conserva el mensaje y el nombre de quien escribió."
      }
    ]
  },
  {
    path: "/empleos/neiva",
    question: "¿Dónde buscar trabajo en Neiva?",
    answer:
      "En Neiva revisa hospitales, la Universidad Surcolombiana, el comercio de la carrera y las empresas de energía, obras y alimentos del Huila. Varios turnos dependen de salir a municipios del departamento: pregunta el sitio la víspera. Prepara una hoja de vida breve, indica si tienes moto o cómo te mueves, y aplica en el enlace original.",
    tipsHeading: "Pasos prácticos para buscar en Neiva",
    tips: [
      "Separa los avisos de Neiva de los de Pitalito, Garzón o la represa. El título puede decir Huila y la obra queda a horas de la ciudad.",
      "Para atención en salud, lleva la tarjeta o la constancia de estudio que el aviso nombra. No la reemplaces por una promesa de «está en trámite» si te la exigen ya.",
      "Si el empleador es una entidad pública, el proceso suele tener fechas y un formato. Un inbox personal que pide plata por radicar no es la convocatoria."
    ],
    faqs: [
      {
        question: "¿Esta página muestra solo empleos de la ciudad de Neiva?",
        answer:
          "Muestra las vacantes activas ligadas a Neiva. Abre cada aviso: la sede puede ser otro municipio del Huila aunque la publicación salga en este listado."
      },
      {
        question: "¿Cómo busco trabajo sin experiencia en Neiva?",
        answer:
          "Filtra avisos que declaran no pedir experiencia, pregunta en el SENA por orientación gratuita y lleva estudios y cursos reales. No pagues por una «base de datos»."
      },
      {
        question: "¿Qué pregunto en la entrevista en Neiva?",
        answer:
          "El tipo de contrato, el horario, la sede y si hay desplazamientos. Esas respuestas deben coincidir con el aviso que leíste antes de ir."
      }
    ]
  },
  {
    path: "/empleos/cucuta",
    question: "¿Cómo buscar trabajo en Cúcuta?",
    answer:
      "Cúcuta vive del comercio fronterizo, la salud, la educación y los servicios de Norte de Santander. Un aviso puede ser en la ciudad, en Villa del Rosario o del lado de la operación que atiende la frontera. Pide el lugar, la moneda en que pagan y el tipo de contrato antes de entregar documentos, y postúlate en la fuente.",
    tipsHeading: "Qué tener en cuenta al buscar en Cúcuta",
    tips: [
      "No entregues la cédula ni el PPT como «garantía» de un cupo. Un empleador formal los mira y te los devuelve.",
      "Si el turno cruza hacia despachos de frontera, pregunta el punto de encuentro y quién responde si el paso se cierra. No aceptes un jornal solo de palabra.",
      "Revisa la Universidad Francisco de Paula Santander y el SENA para prácticas, y las empresas para el contrato. Son canales distintos."
    ],
    faqs: [
      {
        question: "¿Las vacantes de Cúcuta incluyen Villa del Rosario?",
        answer:
          "Solo cuando el aviso lo dice. Lee el municipio. Esta página no convierte en empleo de Cúcuta un cargo que la empresa ubicó en otro lado."
      },
      {
        question: "¿Puedo buscar desde Cúcuta si mis papeles están en trámite?",
        answer:
          "Puedes mirar avisos, pero la empresa puede exigir un documento vigente para contratar. Nadie debe cobrarte por adelantar ese trámite dentro de la postulación."
      },
      {
        question: "¿Cómo confirmo una oferta de comercio en Cúcuta?",
        answer:
          "Busca el local o la razón social, llama al teléfono del aviso y desconfía de un enlace que solo recibe pagos. La entrevista no se compra."
      }
    ]
  },
  {
    path: "/empleos/santa-marta",
    question: "¿Dónde buscar trabajo en Santa Marta?",
    answer:
      "Santa Marta mezcla turismo, puerto, comercio y salud. En temporada suben los avisos de hoteles y restaurantes, y también se acaban cuando pasa la campaña. Lee si el turno es en El Rodadero, en el centro o en el puerto, y si el contrato tiene fecha de cierre. Aplica en el canal de la empresa.",
    tipsHeading: "Cómo buscar en Santa Marta sin perder el turno",
    tips: [
      "Pregunta si el alojamiento corre por tu cuenta. Varios avisos de temporada entrevistan en la ciudad y el hotel queda en otro tramo de la bahía.",
      "Para carga o patio en el puerto, confirma la empresa operadora y el turno. El letrero del puerto no significa que cualquier aviso sea de la terminal.",
      "Lleva la hoja de vida también en el celular. Algunas recepciones de hotel piden el archivo en la misma cita."
    ],
    faqs: [
      {
        question: "¿El trabajo de temporada en Santa Marta deja liquidación?",
        answer:
          "Si hay contrato de trabajo, lo causado se paga aunque la campaña sea corta. Pide la fecha de fin y el detalle al salir. Un acuerdo solo verbal es más difícil de reclamar."
      },
      {
        question: "¿Esta página separa El Rodadero de Santa Marta?",
        answer:
          "El listado reúne vacantes activas de Santa Marta. El barrio o el corregimiento sale en cada aviso: ábrelo antes de calcular el transporte."
      },
      {
        question: "¿Qué hago si me piden pago por entrar a un hotel?",
        answer:
          "No pagues. Una postulación seria no cobra la entrevista ni el chaleco. Conserva el mensaje y busca el mismo cargo en el sitio del hotel."
      }
    ]
  },
  {
    path: "/empleos/caracas",
    question: "¿Cómo buscar trabajo en Caracas?",
    answer:
      "En Caracas revisa el portal de cada empresa, las bolsas de la UCV, la USB y las otras universidades, y los avisos que dicen municipio: Libertador, Chacao, Baruta, Sucre o El Hatillo no son el mismo viaje. Pide el cargo, el horario y la forma de pago por escrito. No adelantes dinero. Postúlate en el enlace que publicó la vacante.",
    tipsHeading: "Cómo buscar trabajo en Caracas",
    tips: [
      "Anota el municipio y la estación cercana. Una entrevista en el este y un turno en el oeste no se aceptan sin mirar el tiempo de camino.",
      "Guarda capturas del aviso el día que aplicas. Si la oferta desaparece, te queda el nombre de la empresa y el canal.",
      "Desconfía de quien pide un pago en divisa para «activar» la hoja de vida o para un curso obligatorio antes de decirte el salario y la sede."
    ],
    faqs: [
      {
        question: "¿Las vacantes de esta página son solo de Caracas?",
        answer:
          "Son las que están activas para Caracas. Abre el aviso: algunas empresas publican desde la capital y el puesto queda en otra ciudad del país."
      },
      {
        question: "¿Dónde busco el primer empleo en Caracas?",
        answer:
          "En avisos que no exigen experiencia, en la bolsa de tu universidad y en el sitio de la empresa. Lee la descripción completa y no pagues a un intermediario."
      },
      {
        question: "¿Qué documentos suelo llevar a una cita en Caracas?",
        answer:
          "Cédula, hoja de vida y los certificados que el aviso pidió. No entregues originales en un local que no identificaste. Pide el nombre de quien te entrevista."
      }
    ]
  },
  {
    path: "/empleos/bogota/sin-experiencia",
    question: "¿Cómo conseguir el primer empleo en Bogotá sin experiencia?",
    answer:
      "En Bogotá el primer empleo sale de avisos que declaran no pedir experiencia, de prácticas y de la red pública de empleo. La ciudad es grande: filtra por zona o por un viaje que sí puedas hacer cada día. Arma una hoja de vida con estudios y cursos, no con cargos inventados, y postúlate en la empresa. Nadie cobra.",
    tipsHeading: "Primer empleo en Bogotá",
    tips: [
      "Elige dos o tres zonas (norte, centro, sur o sabana) y no aceptes un turno al otro extremo sin calcular el TransMilenio.",
      "Lleva la hoja de vida en PDF con un correo que revises. Muchas tiendas y call centers responden por ahí, no por una red social.",
      "Si el aviso dice aprendiz o práctica, lee si hay contrato de aprendizaje o contrato laboral. El apoyo de sostenimiento no es un salario de planta."
    ],
    faqs: [
      {
        question: "¿Qué cuenta como experiencia si nunca he tenido contrato en Bogotá?",
        answer:
          "Estudios, cursos del SENA, monitorías, oficio familiar y voluntariado se pueden contar si son ciertos. No los conviertas en un cargo que no ejerciste."
      },
      {
        question: "¿Las vacantes sin experiencia de Bogotá están todas aquí?",
        answer:
          "Están las que siguen activas y cuyo aviso dice que no piden experiencia. Otras bolsas y la Agencia Pública de Empleo pueden tener más. Cruza las dos."
      },
      {
        question: "¿Me pueden pedir plata por el primer empleo?",
        answer:
          "No por inscribirte ni por la entrevista. Un uniforme o un examen, si existen, se explican después de un proceso identificable, no como condición para «guardar el cupo»."
      },
      {
        question: "¿Sirve vivir en Soacha o en Chía y buscar en Bogotá?",
        answer:
          "Sirve si llegas al horario. Escribe el municipio donde vives y lee la sede del aviso. No prometas disponibilidad en un punto de la ciudad al que no alcanzas."
      }
    ]
  },
  {
    path: "/empleos/medellin/sin-experiencia",
    question: "¿Dónde buscar el primer empleo en Medellín sin experiencia?",
    answer:
      "En Medellín el primer empleo aparece en tiendas, servicios, industria y prácticas de las universidades del Valle de Aburrá. Mira si la sede es Medellín, Bello, Itagüí o Envigado antes de aceptar. Prepara ejemplos cortos de algo que hayas organizado o atendido, aunque no haya sido un contrato, y aplica en el enlace de la empresa sin pagar.",
    tipsHeading: "Primer empleo en Medellín",
    tips: [
      "Aprende dos rutas del metro o del bus que sí usarías. Varias plantas entrevistan en un barrio y el turno queda en otro municipio del Aburrá.",
      "Para almacén y atención, practica un saludo y una cuenta sencilla. Eso pesa más que una hoja de vida de tres páginas.",
      "Pregunta en el SENA de la ciudad por orientación gratuita y separa esas charlas de las postulaciones que haces tú en cada aviso."
    ],
    faqs: [
      {
        question: "¿Un aviso sin experiencia en Medellín puede ser en Bello o Itagüí?",
        answer:
          "Sí. El título a veces dice Medellín y la dirección es de otro municipio. Abre la oferta y decide con el tiempo de viaje real."
      },
      {
        question: "¿Qué pongo en la hoja de vida si no he trabajado en Medellín?",
        answer:
          "Estudios, cursos, un oficio y una frase de lo que sabes hacer. Deja en blanco los años que no tuviste. Inventar una empresa se cae en la entrevista."
      },
      {
        question: "¿La práctica universitaria reemplaza el aviso de esta página?",
        answer:
          "No. La universidad tiene su proceso y la empresa publica el suyo. Si los dos están abiertos, lee cuál firma y cuál es solo un requisito de grado."
      },
      {
        question: "¿Cómo evito una bolsa falsa en Medellín?",
        answer:
          "No consignes para que te llamen. Busca el mismo cargo en el sitio de la empresa y usa la Agencia Pública de Empleo si quieres orientación sin costo."
      }
    ]
  },
  {
    path: "/empleos/ingeniero-civil",
    question: "¿Cómo buscar trabajo de ingeniero civil en Colombia?",
    answer:
      "El ingeniero civil en Colombia trabaja en obra, interventoría, estructuras y entidades públicas. Para firmar diseños o presentarte como responsable suele hacer falta la matrícula profesional vigente: no la inventes en la hoja de vida. Lee si el aviso es de residente, de presupuesto o de oficina, en qué ciudad está la obra y qué tipo de contrato ofrecen.",
    tipsHeading: "Cómo postularte a obra e ingeniería",
    tips: [
      "Separa residencia de obra, interventoría y oficina. Cada una pide evidencias distintas: metros dirigidos, presupuestos o modelos, no una lista genérica.",
      "Si la obra es por fuera de tu ciudad, pregunta campamento, turnos y quién paga el desplazamiento antes de renunciar a lo que ya tienes.",
      "Lleva la matrícula y el certificado de vigencia solo por el canal de la empresa. Un reclutador que pide el PDF y un adelanto no es el proceso."
    ],
    faqs: [
      {
        question: "¿Esta página publica el salario de ingeniero civil?",
        answer:
          "Solo si la fuente escribió un rango numérico con moneda en las ofertas visibles, y en ese caso la tabla de arriba lo dice. Si no hay fila de salario, nadie lo completó aquí."
      },
      {
        question: "¿Puedo aplicar a residente de obra sin matrícula?",
        answer:
          "Depende del aviso. Algunas cuadrillas forman en campo y otras exigen matrícula para firmar. Lee el requisito y no marques una tarjeta que no tienes."
      },
      {
        question: "¿Los empleos de ingeniero civil de esta lista son todos en Colombia?",
        answer:
          "Esta URL es la de Colombia. Cada aviso trae su ciudad. Una obra puede estar en un municipio distinto al de la entrevista: confírmalo."
      },
      {
        question: "¿Qué llevo a la entrevista técnica?",
        answer:
          "Hoja de vida, matrícula si la tienes, y uno o dos trabajos que puedas explicar: un presupuesto, una losa, un tramo de vía. No hace falta un portafolio inflado."
      }
    ]
  },
  {
    path: "/empresas/bancolombia",
    question: "¿Cómo buscar empleo en Bancolombia?",
    answer:
      "Bancolombia publica sus procesos en su portal de empleo y, a veces, el mismo cargo se ve en otros tableros. Usa esta página para ver qué vacantes activas reunió BuscoTrabajo y abre siempre el enlace original antes de cargar la hoja de vida. No envíes claves ni pagos a quien diga adelantar el proceso.",
    tipsHeading: "Antes de postularte a Bancolombia",
    tips: [
      "Entra al aviso y confirma la ciudad de la sede. Un cargo del grupo puede ser en Medellín, en Bogotá o en otra plaza.",
      "Lee si piden experiencia en caja, en datos o en comercial. No uses la misma carta para los tres.",
      "Si alguien te escribe por fuera del portal pidiendo un adelanto o la clave de la cuenta, corta el contacto y vuelve al aviso oficial."
    ],
    faqs: [
      {
        question: "¿Todas las vacantes de Bancolombia están en esta página?",
        answer:
          "Están las que las fuentes publicaron y siguen activas en BuscoTrabajo. El portal del banco puede tener otras. Mira los dos y aplica una sola vez por cargo."
      },
      {
        question: "¿BuscoTrabajo postula por mí a Bancolombia?",
        answer:
          "No. Te muestra el aviso y el enlace. La hoja de vida la cargas tú en el canal de la empresa, después de leer los requisitos."
      },
      {
        question: "¿Qué salario paga Bancolombia?",
        answer:
          "El que la oferta publicada traiga. Si esta página no muestra un rango, es porque las vacantes visibles no traen un salario numérico con moneda. No lo completamos."
      }
    ]
  },
  {
    path: "/empresas/grupo-exito",
    question: "¿Cómo buscar empleo en el Grupo Éxito?",
    answer:
      "El Grupo Éxito contrata para almacenes, logística y oficinas en varias ciudades. El nombre del aviso puede decir Éxito, Carulla u otra marca del grupo: lee la sede y el horario, sobre todo si incluye fines de semana. Esta página lista las vacantes activas que llegaron a BuscoTrabajo. Postúlate en el enlace de la empresa y no pagues.",
    tipsHeading: "Cómo postularte a almacenes del Grupo Éxito",
    tips: [
      "Mira la ciudad del almacén, no solo la marca. Un turno en otra plaza implica otro transporte.",
      "Si el cargo es de piso, pregunta desde el aviso si el sábado es obligatorio. No lo descubras el primer día.",
      "Guarda el número de la requisición si el portal lo muestra. Sirve para no postularte dos veces al mismo cargo."
    ],
    faqs: [
      {
        question: "¿El Grupo Éxito contrata sin experiencia?",
        answer:
          "Algunos avisos de piso y de apoyo lo dicen; otros piden oficio previo. Léelo en la oferta. Esta página no marca toda la empresa como primer empleo."
      },
      {
        question: "¿Dónde cargo la hoja de vida del Grupo Éxito?",
        answer:
          "En el enlace de la vacante, que lleva al canal de la empresa. BuscoTrabajo no recibe ni reenvía tu currículo."
      },
      {
        question: "¿Las vacantes de temporada del Éxito salen aquí?",
        answer:
          "Salen cuando están activas en las fuentes. Al cerrar la campaña desaparecen. Lee la fecha de fin del contrato en el aviso, no en un rumor."
      }
    ]
  },
  {
    path: "/empresas/epm",
    question: "¿Cómo buscar empleo en EPM?",
    answer:
      "EPM es la empresa de servicios públicos de Medellín y publica procesos propios, distintos de los de sus contratistas de obra. Lee si el aviso es de EPM o de una firma que trabaja para ella: el contrato y el canal no son los mismos. Usa esta página para ver las vacantes y completa la postulación en el enlace oficial.",
    tipsHeading: "Cómo leer un aviso de EPM",
    tips: [
      "Confirma la razón social. «Obra para EPM» puede ser un contratista con otra hoja de vida y otra ciudad de trabajo.",
      "Para cargos técnicos, lleva la matrícula o el certificado que el aviso nombra. No lo sustituyas por un curso parecido.",
      "Las convocatorias públicas suelen tener fechas. Un mensaje urgente que pide plata por radicar no pertenece a ese calendario."
    ],
    faqs: [
      {
        question: "¿Esta página es el portal de empleo de EPM?",
        answer:
          "No. Es un listado de vacantes activas que las fuentes atribuyen a EPM. La postulación se hace en el enlace de cada aviso, que debe llevar al canal de la empresa."
      },
      {
        question: "¿Los contratistas de EPM aparecen como EPM?",
        answer:
          "Solo si la fuente publicó ese nombre. Si el aviso es de otra firma, búscalo por el nombre de esa firma y lee quién contrata."
      },
      {
        question: "¿Qué salario muestra esta página para EPM?",
        answer:
          "Ninguno, salvo que las ofertas visibles traigan un rango numérico con moneda. Si la tabla no tiene fila de salario, no hay cifra que mostrar."
      }
    ]
  }
];

const BY_PATH = new Map(HUBS.map((hub) => [hub.path, hub]));

export function hubEnrichmentFor(pathname: string): HubEnrichment | null {
  return BY_PATH.get(pathname) ?? null;
}

export function listHubEnrichments(): readonly HubEnrichment[] {
  return HUBS;
}

/** The question paragraph plus each FAQ, in the order the page shows them. */
export function hubVisibleFaqs(hub: HubEnrichment): FaqItem[] {
  return [{ question: hub.question, answer: hub.answer }, ...hub.faqs];
}

export function renderHubEnrichmentHtml(hub: HubEnrichment, facts: ReadonlyArray<FactRow> = []): string {
  return (
    `<section data-hub-enrichment>` +
    renderDirectAnswerHtml({ question: hub.question, answer: hub.answer, facts }) +
    renderTipListHtml(hub.tipsHeading, hub.tips) +
    renderFaqListHtml(hub.faqs) +
    `</section>`
  );
}

export function hubFactRows(input: LiveFactsInput): FactRow[] {
  return buildLiveFactRows(input);
}
