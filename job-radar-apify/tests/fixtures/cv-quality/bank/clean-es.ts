import { clean, type CleanCase } from "./clean-types.js";

/**
 * CV largos y cuidados: buena ortografía, titular y resumen propios, tareas con sus cifras. Son los más difíciles de
 * mejorar, y en los que el adaptado puede perder por quitar o cambiar algo. Personas y empresas inventadas.
 * Se escribieron antes de correrlos con IA; nunca se usan para ajustar el motor antes de su ronda.
 */
export const CLEAN_ES: CleanCase[] = [
  clean("C01", "salud", "yes", `Lorena Patiño Vergel
Fisioterapeuta | Rehabilitación ortopédica y deportiva
Manizales · 300 000 01 01 · lorena.patino@ejemplo.test

PERFIL
Fisioterapeuta con ocho años de trabajo en consulta y en clínica, la mayor parte con pacientes operados de rodilla y hombro. Me interesa que la persona entienda su lesión y siga los ejercicios en la casa. Registro la evolución con medidas, no con impresiones.

EXPERIENCIA
Fisioterapeuta de consulta externa
Clínica Lomas del Ruiz, Manizales | marzo de 2021 – actualidad
• Atiendo entre 11 y 13 pacientes al día, en sesiones individuales de 40 minutos.
• Llevo la rehabilitación de reconstrucción de ligamento cruzado desde la segunda semana hasta el alta, con goniometría y pruebas de salto.
• Armé una cartilla de ejercicios para la casa que hoy entregan los cinco fisioterapeutas del servicio.
• Las inasistencias de mi agenda bajaron del 18% al 9% en 2024, después de confirmar las citas por mensaje.
• Participo cada quince días en la junta de ortopedia.

Fisioterapeuta
Centro Deportivo Tres Puentes, Pereira | agosto de 2018 – febrero de 2021
• Evalué a 64 jugadores juveniles de baloncesto antes de cada temporada.
• Acompañé al equipo en 21 partidos y atendí esguinces en cancha.
• Usé electroterapia, ultrasonido y vendaje neuromuscular según el protocolo del médico.
• Dicté dos talleres de prevención de lesiones para entrenadores.

FORMACIÓN
Fisioterapia, Universidad del Monte Azul, 2018
Diplomado en rehabilitación deportiva, Instituto Cumbre, 2020

HABILIDADES
Terapia manual, ejercicio terapéutico, goniometría, electroterapia, vendaje neuromuscular, historia clínica electrónica

IDIOMAS
Español nativo, inglés B1`,
    "Fisioterapeuta de rehabilitación", "IPS Paso Firme", "es", `IPS Paso Firme busca fisioterapeuta para su sede de Manizales.
Funciones:
- Evaluar pacientes y definir el plan de tratamiento.
- Rehabilitación postoperatoria de miembro inferior.
- Terapia manual y ejercicio terapéutico.
- Educar al paciente y a su familia.
- Registrar la evolución en la historia clínica electrónica.
Requisitos:
- Profesional en fisioterapia.
- Mínimo 3 años de experiencia asistencial.
- Deseable: certificación en punción seca.
- Deseable: experiencia en hidroterapia.`,
    [["terapia manual", ["terapia manual"], "Terapia manual, ejercicio terapéutico"], ["historia clínica electrónica", ["historia clinica electronica"], "historia clínica electrónica"], ["rehabilitación postoperatoria", ["rehabilitacion"], "Llevo la rehabilitación de reconstrucción de ligamento cruzado"]], ["puncion seca", "hidroterapia"], ["18% al 9%", "64"]),

  clean("C02", "profesional", "yes", `ANDRÉS FELIPE ROLDÁN CANO
Abogado laboralista
Medellín | 300 000 01 02 | andres.roldan@ejemplo.test

Perfil profesional
Abogado con énfasis en derecho laboral y seguridad social. He estado de los dos lados: primero defendiendo trabajadores en un consultorio y, desde 2020, asesorando a una empresa de 900 empleados. Prefiero prevenir un pleito antes que ganarlo.

Experiencia profesional

Abogado laboral — Textiles Hoja Clara S.A.S., Itagüí
Enero de 2020 – actualidad
- Asesoro a gestión humana en contratos, sanciones, incapacidades y terminaciones.
- Redacté el reglamento interno de trabajo vigente y lo socialicé en las tres plantas.
- Llevo la defensa en procesos ordinarios: 27 demandas atendidas, 19 terminadas en conciliación.
- Represento a la empresa ante el Ministerio de Trabajo y en audiencias de conciliación.
- Capacito cada trimestre a los jefes de planta sobre procesos disciplinarios.

Abogado asociado — Consultorio Jurídico Alameda, Medellín
Febrero de 2016 – diciembre de 2019
- Preparé demandas, tutelas y recursos en casos de despido, pensión e incapacidad.
- Atendí un promedio de 15 consultas por semana.
- Obtuve el reconocimiento de pensión de invalidez en 8 casos.
- Coordiné a dos dependientes judiciales en la revisión diaria de estados.

Educación
Especialización en derecho laboral y seguridad social, Universidad Valle Hondo, 2019
Abogado, Universidad Valle Hondo, 2015

Competencias
Litigio laboral, conciliación, redacción jurídica, procesos disciplinarios, revisión de contratos, Rama Judicial (consulta de procesos)`,
    "Abogado laboral sénior", "Grupo Agroindustrial Vega Honda", "es", `Buscamos abogado laboral sénior en Medellín para apoyar a la gerencia de gestión humana.
Responsabilidades:
- Brindar asesoría laboral a las áreas de la compañía.
- Atender procesos judiciales y audiencias de conciliación.
- Llevar procesos disciplinarios de principio a fin.
- Acompañar la negociación colectiva con el sindicato.
- Revisar contratos con contratistas y temporales.
Requisitos: abogado con especialización en derecho laboral, 5 años de experiencia, conocimiento de la UGPP. Inglés intermedio deseable.`,
    [["conciliación", ["conciliacion"], "19 terminadas en conciliación"], ["procesos disciplinarios", ["procesos disciplinarios"], "procesos disciplinarios"], ["especialización en derecho laboral", ["derecho laboral"], "Especialización en derecho laboral y seguridad social"]], ["negociacion colectiva", "ugpp"], ["900 empleados", "27 demandas"]),

  clean("C03", "operativo", "yes", `Gustavo Adolfo Perea Lucumí
Supervisor de producción en alimentos
Yumbo, Valle · 300 000 01 03 · gustavo.perea@ejemplo.test

Resumen
Supervisor formado en planta: empecé como operario de empaque y hoy tengo a cargo un turno de 34 personas. Conozco la línea porque la trabajé. Mis indicadores son cumplimiento del programa, merma y accidentes.

Trayectoria

Lácteos Prado Alto — Yumbo
Supervisor de turno, junio de 2019 – actualidad
• Dirijo un turno de 34 operarios en tres líneas de yogur y queso fresco.
• Bajé la merma de empaque de 4,1% a 2,6% entre 2022 y 2024 con ajustes de sellado y control por hora.
• Programo turnos, vacaciones y reemplazos, y reviso las horas extras antes de nómina.
• Hago la charla de seguridad de cinco minutos al empezar cada turno; el turno completó 410 días sin accidentes incapacitantes.
• Verifico los registros de BPM y HACCP y respondo por ellos en las auditorías.

Líder de línea, mayo de 2016 – mayo de 2019
• Coordiné a 9 personas en la línea de bebidas lácteas.
• Entrené a 22 operarios nuevos en arranque, cambio de formato y limpieza.
• Reduje el tiempo de cambio de formato de 50 a 35 minutos.

Operario de empaque, enero de 2013 – abril de 2016
• Operé selladora, codificadora y banda de empaque.

Estudios
Tecnólogo en procesamiento de alimentos, Centro Técnico del Valle, 2017
Curso de HACCP, 40 horas, 2021

Herramientas
Excel (tablas dinámicas), SAP módulo de producción, tableros de indicadores`,
    "Supervisor de producción", "Conservas La Huerta Grande", "es", `Empresa de alimentos en Palmira requiere supervisor de producción.
Funciones:
- Garantizar el cumplimiento del programa de producción.
- Liderar equipos de más de 25 personas.
- Controlar mermas y tiempos de paro.
- Asegurar el cumplimiento de BPM y HACCP.
- Reportar indicadores de producción en SAP.
Requisitos: tecnólogo en alimentos o afines, 3 años como supervisor, disponibilidad para turnos rotativos.
Deseable: conocimiento en conservas y autoclaves, formación en lean manufacturing.`,
    [["HACCP", ["haccp"], "Verifico los registros de BPM y HACCP"], ["BPM", ["bpm"], "BPM y HACCP"], ["SAP", ["sap"], "SAP módulo de producción"], ["control de mermas", ["merma"], "Bajé la merma de empaque"]], ["autoclave", "lean manufacturing"], ["4,1% a 2,6%", "410 días"]),

  clean("C04", "servicio", "yes", `Mariana Céspedes Oñate
Jefa de recepción en hotelería
Santa Marta | 300 000 01 04 | mariana.cespedes@ejemplo.test

SOBRE MÍ
Nueve años en recepción de hoteles, los últimos cuatro como jefa. Me muevo bien en temporada alta, con grupos grandes y huéspedes molestos. Hablo inglés con soltura y un francés suficiente para registrar y orientar.

EXPERIENCIA LABORAL

Jefa de recepción | Hotel Bahía Coral, Santa Marta | 2021 – actualidad
Lidero un equipo de 8 recepcionistas y 2 botones en un hotel de 120 habitaciones.
Organizo los turnos y hago el cierre diario de caja y la conciliación con reservas.
Subí la calificación de atención en recepción de 8,2 a 9,1 en dos años.
Atiendo los reclamos que no se resuelven en el mostrador y negocio la compensación.
Coordiné la llegada de 14 grupos de más de 60 personas en 2024.

Recepcionista bilingüe | Hotel Casa del Morro, Santa Marta | 2018 – 2021
Hice registro de entrada y salida, reservas y facturación en Opera.
Vendí mejoras de habitación y tours; fui la de mayor venta adicional en 2020.
Traduje al inglés el directorio de servicios del hotel.

Recepcionista nocturna | Hostal Puerto Viejo, Cartagena | 2017 – 2018
Atendí sola el turno de la noche y dejé cuadrada la caja del día siguiente.

FORMACIÓN
Tecnóloga en gestión hotelera, Instituto Mar de Leva, 2016

IDIOMAS
Inglés C1, francés A2

SISTEMAS
Opera, Booking (extranet), Excel`,
    "Jefe de recepción", "Hotel Mirador de la Sierra", "es", `Hotel boutique en Santa Marta busca jefe de recepción.
Lo que harás:
- Liderar al equipo de recepción y programar turnos.
- Garantizar la satisfacción del huésped y manejar quejas.
- Supervisar la caja y la facturación.
- Coordinar con ama de llaves y mantenimiento.
- Impulsar ventas adicionales.
Requisitos: estudios en hotelería, 2 años en cargos de jefatura, inglés avanzado, manejo de Opera.
Deseable: revenue management y portugués.`,
    [["Opera", ["opera"], "facturación en Opera"], ["inglés avanzado", ["ingles"], "Inglés C1"], ["ventas adicionales", ["venta adicional", "ventas adicionales", "mejoras de habitacion"], "mayor venta adicional en 2020"]], ["revenue management", "portugues"], ["8,2 a 9,1", "120 habitaciones"]),

  clean("C05", "profesional", "partial", `Tatiana Rocío Beltrán Suaza
Trabajadora social | Primera infancia y familia
Pasto · 300 000 01 05 · tatiana.beltran@ejemplo.test

Perfil
Trabajadora social con seis años en programas de primera infancia, en zona urbana y rural. Sé llegar a una vereda, ganarme la confianza de las familias y dejar por escrito un informe que otros puedan usar. Trabajo en equipo con psicología, nutrición y pedagogía.

Experiencia

Trabajadora social, Fundación Semilla del Sur
Pasto | febrero de 2020 – actualidad
• Acompaño a 118 familias de tres unidades de atención.
• Hago visitas domiciliarias, caracterización socioeconómica y planes de atención familiar.
• Activo rutas de protección con la comisaría y el ICBF cuando hay señales de maltrato.
• Facilito encuentros mensuales con padres sobre crianza sin golpes.
• Reporto la información en la plataforma Cuéntame antes del día 5 de cada mes.

Profesional de apoyo comunitario, Corporación Caminos de Nariño
Túquerres | enero de 2018 – diciembre de 2019
• Organicé 16 jornadas de identificación y salud en veredas.
• Apoyé la conformación de cuatro comités de madres.
• Sistematicé 230 encuestas de hogares.

Formación académica
Trabajo social, Universidad Altos del Galeras, 2017
Diplomado en atención a víctimas, 2019

Conocimientos
Intervención familiar, genograma, rutas de atención, elaboración de informes sociales, Excel, plataforma Cuéntame`,
    "Trabajador social hospitalario", "Hospital San Jacinto del Río", "es", `Hospital de segundo nivel en Pasto requiere trabajador social para hospitalización y urgencias.
Funciones:
- Realizar valoración social de pacientes y sus familias.
- Gestionar redes de apoyo y remisiones a otras entidades.
- Activar rutas de atención en casos de violencia.
- Apoyar los trámites de afiliación en salud y egresos difíciles.
- Elaborar informes sociales.
Requisitos: profesional en trabajo social con tarjeta profesional, mínimo 2 años de experiencia en el sector hospitalario, conocimiento del sistema de seguridad social en salud.
Deseable: experiencia en cuidados paliativos.`,
    [["rutas de atención", ["rutas de"], "Activo rutas de protección con la comisaría"], ["informes sociales", ["informes sociales"], "elaboración de informes sociales"]], ["cuidados paliativos", "hospitalari"], ["118 familias", "230 encuestas"]),

  clean("C06", "tecnologia", "yes", `Julián Esteban Arboleda Toro
Administrador de infraestructura y redes
Bogotá, D. C. | 300 000 01 06 | julian.arboleda@ejemplo.test

RESUMEN PROFESIONAL
Administro servidores y redes desde 2015. He trabajado en una caja de compensación y en un operador logístico, siempre con la operación encendida las 24 horas. Documento lo que hago para que el siguiente no tenga que adivinar.

EXPERIENCIA PROFESIONAL

Administrador de infraestructura
Operador Logístico Ruta Norte, Bogotá | septiembre de 2019 – actualidad
• Administro 46 servidores Windows y Linux, 30 de ellos virtualizados en VMware.
• Migré el correo de 600 usuarios a Microsoft 365 en siete fines de semana, sin perder buzones.
• Configuro y vigilo firewalls Fortinet y VPN entre la sede principal y 11 bodegas.
• Implementé copias de seguridad con Veeam y pruebo una restauración cada mes.
• La disponibilidad de los servicios críticos pasó de 98,9% a 99,7% entre 2021 y 2024.

Analista de redes
Caja de Compensación Horizonte, Bogotá | marzo de 2015 – agosto de 2019
• Administré switches y puntos de acceso en 14 sedes.
• Resolví incidentes de segundo nivel, unos 25 por semana, en GLPI.
• Levanté el inventario y los diagramas de red de todas las sedes.

EDUCACIÓN
Ingeniería de sistemas, Universidad Cerro Largo, 2014

CERTIFICACIONES
CCNA, 2018 (vencida en 2021)
Fortinet NSE 4, 2023

HERRAMIENTAS
VMware, Windows Server, Active Directory, Linux (Red Hat, Ubuntu), Fortinet, Veeam, Microsoft 365, Zabbix, GLPI`,
    "Administrador de servidores y redes", "Clínica Portal del Oriente", "es", `Clínica en Bogotá busca administrador de servidores y redes.
Responsabilidades:
- Administrar servidores Windows Server y Linux.
- Gestionar la plataforma de virtualización VMware.
- Administrar firewall y VPN.
- Garantizar respaldos y pruebas de restauración.
- Gestionar Active Directory y Microsoft 365.
- Atender incidentes y documentar.
Requisitos: ingeniero de sistemas, 4 años de experiencia, certificación CCNA vigente.
Deseable: Kubernetes, experiencia en el sector salud, ITIL.`,
    [["VMware", ["vmware"], "virtualizados en VMware"], ["Active Directory", ["active directory"], "Active Directory"], ["firewall y VPN", ["firewall"], "firewalls Fortinet y VPN"], ["Microsoft 365", ["microsoft 365"], "Microsoft 365"]], ["kubernetes", "itil"], ["600 usuarios", "98,9% a 99,7%"]),

  clean("C07", "operativo", "yes", `Rosalba Inés Cárdenas Moya
Modista y patronista
Bucaramanga · 300 000 01 07 · rosalba.cardenas@ejemplo.test

Quién soy
Llevo dieciséis años cosiendo ropa de mujer y uniformes. Sé tomar medidas, sacar el molde, cortar y entregar la prenda terminada. En taller aprendí a trabajar por cantidades sin descuidar la costura por dentro.

Dónde he trabajado

Confecciones Hilo y Aguja, Bucaramanga
Patronista y cortadora, desde febrero de 2017 hasta hoy
- Saco moldes de blusas, vestidos y uniformes en papel y los escalo de la talla 6 a la 18.
- Corto con máquina vertical, hasta 40 capas de tela.
- Reorganicé el tendido y el desperdicio de tela bajó del 14% al 10%.
- Reviso la primera prenda de cada lote antes de que siga la producción.

Taller Creaciones Mireya, Floridablanca
Operaria de máquina plana y fileteadora, 2010 – 2016
- Cosí cuellos, puños y cierres; mi meta era de 55 blusas al día.
- Arreglé las devoluciones de los clientes.

Por mi cuenta
Hago arreglos y vestidos sobre medida para unas 12 clientas fijas, desde 2016.

Estudios
Técnica en patronaje y confección, Centro de Oficios El Dedal, 2012
Bachiller, Colegio Loma Verde, 2008

Manejo
Máquina plana, fileteadora, recubridora, cortadora vertical, patronaje en papel, escalado de tallas`,
    "Patronista de prendas femeninas", "Moda Tierra Roja", "es", `Marca de ropa femenina en Bucaramanga busca patronista.
Funciones:
- Elaborar y escalar moldes.
- Hacer trazo y corte de muestras.
- Revisar prendas y corregir el patrón.
- Acompañar al taller en el armado de la muestra.
Requisitos:
- Técnico en patronaje o confección.
- Mínimo 3 años de experiencia como patronista.
- Manejo de patronaje digital en Optitex o Audaces.
Deseable: conocimiento en ropa interior y vestidos de baño.`,
    [["escalado", ["escal"], "los escalo de la talla 6 a la 18"], ["corte", ["cort"], "Corto con máquina vertical"], ["técnico en patronaje", ["patronaje"], "Técnica en patronaje y confección"]], ["optitex", "audaces", "ropa interior"], ["14% al 10%", "40 capas"]),

  clean("C08", "profesional", "no", `Daniel Ricardo Montaña Pulido
Periodista y editor de contenidos
Tunja | 300 000 01 08 | daniel.montana@ejemplo.test

Perfil
Periodista con diez años entre radio, prensa regional y contenidos digitales. Verifico antes de publicar y escribo para que me entienda cualquiera. He dirigido un equipo pequeño y sé cerrar a tiempo.

Experiencia

Editor de contenidos digitales
Diario El Altiplano, Tunja | mayo de 2019 – actualidad
• Edito entre 20 y 25 notas diarias y defino la portada del sitio web.
• Dirijo a 4 redactores y 2 practicantes.
• El tráfico orgánico del sitio pasó de 180.000 a 410.000 visitas al mes entre 2020 y 2023.
• Creé el boletín de los domingos, que hoy leen 9.200 suscriptores.

Reportero y locutor
Emisora Voz de la Sabana, Sogamoso | enero de 2015 – abril de 2019
• Presenté el noticiero de las 6 de la mañana durante cuatro años.
• Cubrí tres elecciones regionales y el paro minero de 2016.
• Produje 38 crónicas sobre campesinos de Boyacá; una ganó el premio regional de radio en 2018.

Educación
Comunicación social y periodismo, Universidad Puente de Piedra, 2014

Herramientas
WordPress, Google Analytics, SEO, Adobe Audition, Canva

Idiomas
Inglés B2`,
    "Contador público", "Transportes Cordillera Real", "es", `Empresa de transporte en Tunja requiere contador público titulado.
Funciones:
- Elaborar y firmar estados financieros bajo NIIF.
- Preparar declaraciones de IVA, retención y renta.
- Hacer conciliaciones bancarias y cierres mensuales.
- Atender requerimientos de la DIAN.
Requisitos: contador público con tarjeta profesional, 3 años de experiencia, manejo de Siigo y Excel avanzado.`,
    [], ["niif", "siigo", "declaraciones de iva", "estados financieros"], ["410.000", "9.200"]),

  clean("C09", "servicio", "yes", `Ximena Alejandra Duque Henao
Coordinadora de servicio al cliente
Armenia · 300 000 01 09 · ximena.duque@ejemplo.test

PERFIL
Coordino equipos de atención telefónica y por chat. Empecé contestando llamadas y desde 2021 respondo por los resultados de una campaña de energía. Soy de las que oyen las grabaciones completas antes de corregir a alguien.

EXPERIENCIA

Coordinadora de campaña, Contacto Central del Eje
Armenia, abril de 2021 – actualidad
– Coordino a 26 asesores y 2 analistas de calidad en la campaña de una empresa de energía.
– Llevé el nivel de servicio de 71% a 86% en once meses, con cambios de malla y pausas escalonadas.
– Hago retroalimentación individual cada semana y calibración con el cliente cada mes.
– Presento los resultados al cliente en un comité mensual.
– Reduje la rotación del equipo de 9% a 5% mensual.

Analista de calidad, Contacto Central del Eje
Armenia, julio de 2018 – marzo de 2021
– Evalué unas 60 interacciones por semana entre llamadas y chats.
– Actualicé la guía de monitoreo y capacité a los nuevos asesores.

Asesora de servicio, Seguros Montaña Blanca
Armenia, enero de 2016 – junio de 2018
– Atendí en promedio 70 llamadas diarias sobre pólizas y siniestros.
– Terminé 2017 con 94% de satisfacción en encuestas.

EDUCACIÓN
Administración de empresas, Universidad Valle de Cocora, 2020

HABILIDADES
Gestión de equipos, monitoreo de calidad, dimensionamiento básico, Excel avanzado, Genesys, Zendesk`,
    "Supervisor de contact center", "Banco Lago Verde", "es", `Banco busca supervisor de contact center en Armenia.
Funciones:
- Supervisar equipos de 20 a 30 asesores.
- Cumplir los indicadores de nivel de servicio, calidad y adherencia.
- Hacer retroalimentación y planes de mejora.
- Presentar informes a la gerencia.
- Controlar la rotación y el ausentismo.
Requisitos: profesional en administración o afines, 2 años supervisando contact center, Excel avanzado, manejo de Genesys.
Deseable: experiencia en el sector financiero, Power BI.`,
    [["nivel de servicio", ["nivel de servicio"], "Llevé el nivel de servicio de 71% a 86%"], ["Genesys", ["genesys"], "Genesys"], ["Excel avanzado", ["excel avanzado"], "Excel avanzado"], ["retroalimentación", ["retroalimentacion"], "Hago retroalimentación individual cada semana"]], ["power bi", "adherencia"], ["71% a 86%", "9% a 5%"]),

  clean("C10", "operativo", "partial", `Álvaro Hernando Quiceno Rúa
Electricista residencial y comercial
Itagüí | 300 000 01 10 | alvaro.quiceno@ejemplo.test

Resumen
Electricista con doce años en obra nueva y remodelaciones. Dejo el trabajo probado, marcado y limpio. Tengo matrícula profesional CONTE en clase TE-1 y curso de alturas vigente.

Experiencia laboral

Oficial electricista
Constructora Piedra Labrada, Medellín, agosto de 2018 – actualidad
• Hago las instalaciones eléctricas de apartamentos desde la tubería hasta la entrega: 312 apartamentos en cuatro proyectos.
• Armo y conecto tableros de distribución monofásicos y bifásicos.
• Leo planos eléctricos y marco diferencias con el residente antes de empezar.
• Tengo a cargo a 3 ayudantes y reviso su trabajo antes de tapar.
• Acompaño la visita de certificación RETIE; en 2023 pasamos las dos torres sin observaciones.

Electricista
Mantenimientos Jota y Erre, Itagüí, marzo de 2013 – julio de 2018
• Atendí daños en locales y casas, entre 4 y 6 visitas al día.
• Cambié la iluminación de 28 locales a LED.
• Hice cotizaciones de materiales y mano de obra.

Educación
Técnico en instalaciones eléctricas, Instituto Técnico El Socorro, 2012

Certificados
Matrícula CONTE TE-1
Trabajo en alturas, nivel avanzado, vigente hasta octubre de 2027

Herramientas
Pinza voltiamperimétrica, multímetro, dobladora de tubo, ponchadora`,
    "Técnico electricista industrial", "Metales Punto Fijo", "es", `Planta metalmecánica en Itagüí requiere técnico electricista industrial.
Funciones:
- Mantenimiento preventivo y correctivo de motores y tableros de control.
- Diagnóstico de variadores de velocidad y PLC.
- Lectura de planos eléctricos.
- Registrar órdenes de trabajo.
Requisitos: técnico o tecnólogo en electricidad, matrícula CONTE, curso de alturas vigente, 3 años de experiencia en mantenimiento industrial.
Deseable: soldadura básica.`,
    [["planos eléctricos", ["planos electricos"], "Leo planos eléctricos"], ["matrícula CONTE", ["conte"], "Matrícula CONTE TE-1"], ["alturas", ["alturas"], "Trabajo en alturas, nivel avanzado"]], ["plc", "variador", "soldadura"], ["312 apartamentos", "28 locales"]),

  clean("C11", "profesional", "yes", `PAULA CRISTINA VILLEGAS SARRIA
Analista de compras y abastecimiento
Cali | 300 000 01 11 | paula.villegas@ejemplo.test

Perfil
Profesional en comercio internacional con siete años en compras. Negocio insumos, empaques y servicios, y sigo cada orden hasta que entra a bodega. Me gusta que los números cuadren y que el proveedor sepa a qué atenerse.

Experiencia

Analista de compras | Laboratorios Flor de Azahar, Cali | octubre de 2020 – actualidad
• Compro materias primas y empaques por unos 1.900 millones de pesos al año.
• Manejo 74 proveedores nacionales y 9 del exterior.
• Negocié contratos anuales de empaque que bajaron el costo unitario 7% en 2023.
• Evalúo a los proveedores cada semestre en calidad, entrega y precio.
• Creo órdenes de compra y hago seguimiento en SAP MM.
• Bajé las entregas tardías de 22% a 11% con un tablero semanal de seguimiento.

Auxiliar de comercio exterior | Importadora Muelle Dos, Buenaventura | enero de 2018 – septiembre de 2020
• Preparé documentos de importación para unos 15 contenedores al mes.
• Coordiné con agentes de aduana, navieras y transportadores.
• Archivé y controlé las declaraciones de importación.

Educación
Comercio internacional, Universidad Farallones, 2017
Curso de negociación con proveedores, 2022

Competencias técnicas
SAP MM, Excel avanzado, evaluación de proveedores, Incoterms, inventarios

Idiomas
Inglés B2`,
    "Comprador de materias primas", "Alimentos Caña Dulce", "es", `Compañía de alimentos en Cali busca comprador de materias primas.
Funciones:
- Negociar precios, plazos y condiciones con proveedores nacionales e internacionales.
- Generar órdenes de compra y hacer seguimiento a las entregas.
- Evaluar y desarrollar proveedores.
- Analizar el gasto y proponer ahorros.
- Coordinar importaciones.
Requisitos: profesional en comercio internacional, ingeniería industrial o administración, 4 años en compras, SAP MM, Excel avanzado, inglés intermedio.
Deseable: compra de commodities agrícolas, Power BI.`,
    [["SAP MM", ["sap mm"], "seguimiento en SAP MM"], ["evaluar proveedores", ["evalu"], "Evalúo a los proveedores cada semestre"], ["órdenes de compra", ["ordenes de compra"], "Creo órdenes de compra"], ["importaciones", ["importacion"], "Preparé documentos de importación"]], ["commodities", "power bi"], ["22% a 11%", "74 proveedores"]),

  clean("C12", "servicio", "yes", `Brayan Stiven Olarte Mosquera
Barista y encargado de tienda de café
Bogotá · 300 000 01 12 · brayan.olarte@ejemplo.test

Sobre mí
Barista desde 2018 y encargado de tienda desde 2023. Calibro el molino todos los días, enseño con paciencia y conozco por su nombre a los clientes de siempre. Quedé tercero en un campeonato local de arte latte.

Experiencia

Café Nube Baja, Bogotá
Encargado de tienda, febrero de 2023 – actualidad
· Abro y cierro la tienda, cuadro la caja y consigno las ventas.
· Tengo a cargo a 5 baristas; armo los horarios y los entreno.
· Hago el pedido semanal de café, leche y pastelería, y el inventario cada lunes.
· Las ventas de café en grano subieron 30% en 2024, desde que hacemos catas los sábados.

Barista, marzo de 2020 – enero de 2023
· Preparé espresso, filtrados y bebidas frías, hasta 220 bebidas en un sábado.
· Calibré la molienda y registré las recetas de cada café.

Panadería La Espiga Mayor, Bogotá
Barista y cajero, junio de 2018 – febrero de 2020
· Atendí caja y barra en el turno de la mañana.

Formación
Curso de barismo, 120 horas, Escuela de Café Los Nogales, 2019
Bachiller, Colegio Cerros del Norte, 2016

Habilidades
Calibración de espresso, métodos filtrados, arte latte, manejo de caja, inventario, manipulación de alimentos (vigente)`,
    "Líder de tienda de café", "Tostadora Monte Alegre", "es", `Tostadora de café especial en Bogotá busca líder de tienda.
Lo que harás:
- Liderar un equipo de 4 a 6 baristas.
- Asegurar la calidad de las bebidas y la calibración.
- Manejar caja, inventario y pedidos.
- Cumplir la meta de ventas de la tienda.
- Organizar catas y eventos.
Requisitos: experiencia de 1 año liderando tienda o restaurante, curso de barismo, manipulación de alimentos vigente.
Deseable: Q Grader, inglés conversacional.`,
    [["calibración", ["calibr"], "Calibro el molino todos los días"], ["inventario", ["inventario"], "el inventario cada lunes"], ["catas", ["cata"], "catas los sábados"], ["manipulación de alimentos", ["manipulacion de alimentos"], "manipulación de alimentos (vigente)"]], ["q grader", "ingles"], ["30%", "220 bebidas"]),

  clean("C13", "profesional", "yes", `Sandra Milena Echavarría Gil
Coordinadora de seguridad y salud en el trabajo
Rionegro, Antioquia | 300 000 01 13 | sandra.echavarria@ejemplo.test

PERFIL PROFESIONAL
Profesional en salud ocupacional con licencia vigente y once años en construcción y floricultura. Diseño el sistema de gestión, pero sobre todo lo llevo al terreno: camino la obra, hablo con la gente y corrijo a tiempo.

EXPERIENCIA PROFESIONAL

Coordinadora SST
Constructora Valle de San Nicolás, Rionegro | abril de 2019 – actualidad
• Respondo por el SG-SST de cinco obras con cerca de 420 trabajadores entre propios y contratistas.
• La tasa de accidentalidad bajó de 7,8 a 4,2 por cada cien trabajadores entre 2020 y 2024.
• Coordino a 4 inspectores y a la brigada de emergencias.
• Investigo accidentes e incidentes y hago seguimiento a los planes de acción.
• Acompañé la autoevaluación de estándares mínimos, con 96% de cumplimiento en 2024.
• Reviso permisos de trabajo en alturas, espacios confinados e izaje.

Profesional SST
Flores Camino Real, La Ceja | febrero de 2014 – marzo de 2019
• Elaboré la matriz de peligros de 12 cultivos.
• Dicté inducciones a unas 600 personas en cada temporada de San Valentín.
• Puse en marcha el programa de riesgo químico para fumigadores.

FORMACIÓN
Profesional en salud ocupacional, Universidad Oriente Claro, 2013
Especialización en higiene industrial, Universidad Oriente Claro, 2018
Curso de 50 horas SG-SST, 2023
Licencia en SST vigente hasta 2029

CONOCIMIENTOS
Decreto 1072, Resolución 0312, matriz de peligros, investigación de accidentes, trabajo en alturas, auditoría interna ISO 45001`,
    "Coordinador HSEQ", "Ingeniería Puentes del Sur", "es", `Empresa de ingeniería civil busca coordinador HSEQ para obras en el oriente antioqueño.
Funciones:
- Administrar el SG-SST según el Decreto 1072 y la Resolución 0312.
- Investigar accidentes y seguir los planes de acción.
- Controlar tareas de alto riesgo.
- Gestionar el plan de manejo ambiental de la obra.
- Coordinar auditorías internas ISO 9001, 14001 y 45001.
Requisitos: profesional en SST con licencia vigente, 5 años en construcción, curso de 50 horas.
Deseable: auditor en norma trinorma.`,
    [["investigación de accidentes", ["accidentes"], "Investigo accidentes e incidentes"], ["ISO 45001", ["45001"], "auditoría interna ISO 45001"], ["Resolución 0312", ["0312"], "Resolución 0312"], ["licencia vigente", ["licencia"], "Licencia en SST vigente hasta 2029"]], ["plan de manejo ambiental", "14001"], ["7,8 a 4,2", "420 trabajadores"]),

  clean("C14", "operativo", "no", `Fabio Nelson Guzmán Triana
Conductor de tractomula, licencia C3
Girardot | 300 000 01 14 | fabio.guzman@ejemplo.test

Perfil
Conductor con diecinueve años en carretera y sin accidentes con culpa. Conozco las rutas de Bogotá a la Costa, a Buenaventura y al Llano. Cuido el carro como propio y entrego los papeles completos.

Experiencia

Conductor de tractomula, Transportes Llano y Mar
2015 – actualidad
• Manejo tractomula de tres ejes con contenedor y carga seca, unos 9.500 kilómetros al mes.
• Hago la inspección diaria del vehículo y reporto las fallas al taller.
• Entrego remesas, manifiestos y cumplidos sin faltantes desde 2019.
• Bajé el consumo de combustible 6% con el curso de conducción eficiente.

Conductor de camión sencillo, Distribuciones El Trapiche
2006 – 2015
• Repartí abarrotes en Girardot, Espinal y Melgar.
• Recibía el dinero de los clientes y lo entregaba cuadrado cada tarde.

Formación
Bachiller, Colegio Puerto Magdalena, 2004
Curso de conducción eficiente, 2022
Curso de mercancías peligrosas, vigente hasta 2027

Documentos
Licencia C3 vigente, sin comparendos pendientes

Conocimientos
Mecánica básica, amarre de carga, planeación de ruta, manejo de documentos de transporte`,
    "Auxiliar de enfermería domiciliaria", "Cuidar en Casa IPS", "es", `IPS requiere auxiliar de enfermería para atención domiciliaria en Girardot.
Funciones:
- Tomar signos vitales y administrar medicamentos.
- Hacer curaciones y cambios de posición.
- Asistir al paciente en higiene y alimentación.
- Diligenciar notas de enfermería.
Requisitos: técnico auxiliar en enfermería, inscripción en RETHUS, 1 año de experiencia, curso de soporte vital básico vigente.`,
    [], ["signos vitales", "rethus", "curaciones", "soporte vital"], ["9.500", "6%"])
];
