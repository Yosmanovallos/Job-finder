import { clean, type CleanCase } from "./clean-types.js";

// Cuarta tanda de CV bien escritos: C61 a C75. Se escribieron después de corregir lo que falló
// en C41–C60 y antes de pasarlos por el motor. Todo es inventado.

export const CLEAN_FOURTH: CleanCase[] = [
  clean("C61", "salud", "yes", `Liliana Isabel Buitrago Soto
Auxiliar de laboratorio clínico
Armenia | 300 000 04 01 | liliana.buitrago@ejemplo.test

Perfil
Auxiliar de laboratorio con nueve años en toma de muestras. Sé calmar a un niño antes del pinchazo. Marco el tubo delante del paciente, nunca después.

Experiencia

Auxiliar de laboratorio, Laboratorio Clínico Quimbaya
Octubre de 2019 – actualidad
• Tomo muestras a unos 70 pacientes por mañana.
• Las muestras rechazadas bajaron de 22 a 9 por mes en 2023.
• Preparo reactivos y limpio los equipos al cerrar.
• Entrego resultados y explico cuándo volver al médico.

Auxiliar de enfermería, Hogar San Joaquín
Marzo de 2017 – septiembre de 2019
• Cuidé a 18 adultos mayores por turno.
• Llevé los signos vitales en planilla.

Estudios
Técnico en auxiliar de laboratorio, Instituto Vida Clara, 2019
Técnico en auxiliar de enfermería, Instituto Vida Clara, 2016

Certificados
Toma de muestras, vigente hasta agosto de 2026
Bioseguridad, 40 horas, 2024`,
    "Auxiliar de toma de muestras", "Diagnóstico Andino", "es", `Laboratorio busca auxiliar de toma de muestras.
Funciones:
- Tomar muestras de sangre a adultos y niños.
- Rotular y transportar las muestras.
- Entregar resultados.
Requisitos:
- Técnico en auxiliar de laboratorio o enfermería.
- 2 años de experiencia en toma de muestras.
- Certificado de toma de muestras vigente.
- Deseable: vacunación.`,
    [["toma de muestras", ["toma de muestras", "muestras"], "toma de muestras"], ["resultados", ["resultados"], "Entrego resultados"]], ["vacunacion"], ["70 pacientes", "22 a 9", "18 adultos"]),

  clean("C62", "operativo", "partial", `Fabián Leonardo Cárdenas Pinto
Operario de producción | Inyección de plásticos
Soacha | 300 000 04 02 | fabian.cardenas@ejemplo.test

Resumen
Operario con seis años en máquinas de inyección. Oigo cuando el molde está trabajando mal. Dejo el puesto limpio y la hoja firmada.

Experiencia

Operario de inyección, Plásticos Sabana Sur
Febrero de 2022 – actualidad
• Opero cuatro máquinas inyectoras en turnos de ocho horas.
• Reviso rebaba, color y peso cada media hora.
• Enseñé el arranque de la máquina a dos compañeros nuevos.

Ayudante de planta, Tapas El Portal
Enero de 2020 – enero de 2022
• Surtí materia prima y retiré producto terminado.
• Armé cajas y etiqueté estibas.

Estudios
Bachiller, 2018
Tecnología en producción industrial, en curso, Instituto Bosa Nueva, desde 2025

Cursos
Seguridad en máquinas, 20 horas, 2023`,
    "Supervisor de producción", "Envases del Centro", "es", `Fábrica de envases busca supervisor de producción.
Funciones:
- Supervisar un turno de 25 operarios.
- Cumplir el plan de producción.
- Reportar paradas y desperdicio.
Requisitos:
- Tecnólogo en producción industrial o afines.
- 2 años supervisando personal de planta.
- Conocimiento de inyección o soplado.
- Excel intermedio.`,
    [["inyección", ["inyeccion"], "máquinas de inyección"]], ["excel", "soplado"], ["cuatro maquinas", "media hora", "estibas"]),

  clean("C63", "profesional", "yes", `Marcela Viviana Ruano Portilla
Arquitecta | Diseño interior comercial
Pasto | 300 000 04 03 | marcela.ruano@ejemplo.test

Perfil profesional
Arquitecta con once años en locales, oficinas y consultorios. Mido dos veces y dibujo una. Me quedo en la obra hasta que prenden las luces.

Experiencia

Arquitecta de proyectos, Estudio Casa Roja
Enero de 2019 – actualidad
• Diseñé 34 locales comerciales entre 2019 y 2024.
• Dibujo planos en AutoCAD y modelo en SketchUp.
• Coordino a carpinteros, electricistas y vidrieros en obra.
• Presento la propuesta y el presupuesto al cliente.

Dibujante, Constructora Galeras Nueva
Febrero de 2015 – diciembre de 2018
• Dibujé planos de 12 edificios de vivienda.
• Hice las carpetas para licencia de construcción.

Independiente
Hago renders para otros arquitectos los fines de semana desde 2021.

Educación
Arquitectura, Universidad Volcán del Sur, 2014

Licencia
Matrícula profesional de arquitecta vigente

Programas
AutoCAD, SketchUp, V-Ray, Photoshop`,
    "Arquitecto de interiores", "Cadena Café Origen", "es", `Cadena de cafeterías busca arquitecto de interiores.
Funciones:
- Diseñar locales nuevos.
- Elaborar planos de obra y especificaciones técnicas.
- Coordinar contratistas en obra.
- Controlar el presupuesto.
Requisitos:
- Arquitecto con matrícula profesional.
- 4 años en diseño de locales comerciales.
- AutoCAD y SketchUp.
- Deseable: Revit.`,
    [["AutoCAD", ["autocad"], "AutoCAD"], ["SketchUp", ["sketchup"], "SketchUp"], ["locales comerciales", ["locales comerciales"], "locales comerciales"], ["matrícula", ["matricula"], "Matrícula profesional"]], ["revit"], ["34 locales", "12 edificios", "renders"]),

  clean("C64", "servicio", "yes", `Kevin Alejandro Torres Banguera
Barbero
Buenaventura | 300 000 04 04 | kevin.torres@ejemplo.test

Sobre mí
Barbero con siete años de silla. Pregunto antes de cortar y muestro el espejo a mitad del corte. Mantengo las cuchillas desinfectadas a la vista del cliente.

Experiencia

Barbero, Barbería La Esquina Azul
Mayo de 2021 – actualidad
• Atiendo unos 14 clientes por día.
• Seis de cada diez clientes vuelven antes de un mes.
• Hago cortes clásicos, degradados y arreglo de barba.
• Llevo mi agenda por mensajes.

Barbero, Peluquería Punto Fino
Junio de 2019 – abril de 2021
• Corté el pelo a niños y adultos.
• Ayudé a abrir y cerrar el local.
• Contesté los mensajes de clientes que pedían turno para el fin de semana.

Estudios
Técnico en barbería, Academia Pacífico, 2019
Bachiller, 2017

Cursos
Bioseguridad para barberías, 20 horas, 2024`,
    "Barbero profesional", "Club de Barba y Navaja", "es", `Barbería busca barbero profesional.
Funciones:
- Cortes de cabello y barba.
- Asesorar al cliente.
- Vender productos de cuidado.
Requisitos:
- Técnico en barbería.
- 2 años de experiencia.
- Curso de bioseguridad.
- Herramienta propia.`,
    [["barba", ["barba"], "arreglo de barba"], ["bioseguridad", ["bioseguridad"], "Bioseguridad"], ["técnico en barbería", ["barberia"], "Técnico en barbería"]], ["vender"], ["14 clientes", "seis de cada diez", "degradados"]),

  clean("C65", "tecnologia", "yes", `Daniela Paz Urrutia Cobo
Analista de ciberseguridad | SOC
Cali | 300 000 04 05 | daniela.urrutia@ejemplo.test

Perfil
Ingeniera con seis años vigilando redes de bancos y clínicas. Investigo la alerta antes de cerrarla. Escribo el informe para quien no es técnico.

Experiencia

Analista SOC nivel 2, Escudo Digital Valle
Agosto de 2022 – actualidad
• Reviso alertas en Splunk y Microsoft Sentinel.
• El tiempo de respuesta bajó de 48 a 19 minutos en 2024.
• Hago búsquedas de amenazas cada semana.
• Entreno a los analistas de nivel 1.

Administradora de redes, Clínica Tres Ceibas
Enero de 2020 – julio de 2022
• Configuré firewalls Fortinet y VPN para 600 usuarios.
• Hice copias de seguridad y pruebas de restauración.

Educación
Ingeniería electrónica, Universidad Río Pance, 2019

Certificaciones
CompTIA Security+, 2021 (venció en 2024)
CySA+, vigente hasta abril de 2028

Herramientas
Splunk, Microsoft Sentinel, Fortinet, Wireshark, Python

Idiomas
Español nativo, inglés B2`,
    "Analista de seguridad informática", "Pagos Andes Seguro", "es", `Empresa de pagos busca analista de seguridad.
Funciones:
- Monitorear y clasificar alertas en el SIEM.
- Responder a incidentes.
- Documentar hallazgos y proponer mejoras.
- Apoyar la auditoría PCI DSS.
Requisitos:
- Ingeniero de sistemas, electrónico o afín.
- 3 años en un SOC.
- Splunk o Sentinel.
- Inglés B1.
- Certificación Security+ vigente.`,
    [["Splunk", ["splunk"], "Splunk"], ["Sentinel", ["sentinel"], "Microsoft Sentinel"], ["SOC", ["soc"], "SOC"], ["alertas", ["alertas"], "Reviso alertas"]], ["pci"], ["48 a 19", "600 usuarios", "wireshark"]),

  clean("C66", "profesional", "yes", `Álvaro José Naranjo Tobón
Contador público | Impuestos y revisoría
Manizales | 300 000 04 06 | alvaro.naranjo@ejemplo.test

Quién soy
Contador con dieciséis años en firmas y empresas de familia. Prefiero avisar en marzo que corregir en agosto. Explico la norma con un ejemplo del mismo negocio.

Experiencia

Jefe de impuestos, Grupo Cafetal Alto
Febrero de 2017 – actualidad
• Presento renta, IVA, ICA y retención de ocho sociedades.
• Respondí 23 requerimientos de la DIAN sin sanción.
• Dirijo a tres analistas.
• Hago la conciliación fiscal cada trimestre.

Auditor, Firma Nevado y Asociados
Enero de 2010 – enero de 2017
• Audité estados financieros de 40 clientes.
• Revisé controles de inventario y cartera.

Educación
Contaduría pública, Universidad del Ruiz, 2009
Especialización en gerencia tributaria, Universidad del Ruiz, 2014

Tarjeta
Tarjeta profesional de contador vigente

Sistemas
SAP, Siigo, Excel avanzado`,
    "Gerente de impuestos", "Alimentos Cumbre Fría", "es", `Empresa de alimentos busca gerente de impuestos.
Funciones:
- Planear y presentar declaraciones nacionales y municipales.
- Atender requerimientos de la DIAN.
- Liderar al equipo de impuestos.
- Preparar precios de transferencia.
Requisitos:
- Contador público con especialización tributaria.
- 8 años en impuestos.
- 3 años liderando equipos.
- SAP.`,
    [["DIAN", ["dian"], "DIAN"], ["SAP", ["sap"], "SAP"], ["renta", ["renta"], "renta"], ["especialización", ["especializacion"], "Especialización en gerencia tributaria"]], ["precios de transferencia"], ["23 requerimientos", "ocho sociedades", "40 clientes"]),

  clean("C67", "operativo", "no", `Yamile Astrid Coronado Vega
Florista | Arreglos para eventos
Rionegro | 300 000 04 07 | yamile.coronado@ejemplo.test

Perfil
Florista con ocho años en fincas y floristerías. Conozco cuántos días aguanta cada flor. Trabajo rápido sin maltratar el tallo.

Experiencia

Florista, Flores La Ceja Viva
Septiembre de 2020 – actualidad
• Armo unos 35 arreglos por día, y hasta 90 en temporada.
• Decoré 48 bodas entre 2021 y 2024.
• Compro la flor en la subasta los miércoles.
• Enseñé a tres aprendices a armar un ramo que aguante el viaje.
• Llevo la lista de pedidos y confirmo la entrega con cada cliente.

Clasificadora de flor, Cultivos Llanogrande Alto
Febrero de 2018 – agosto de 2020
• Clasifiqué rosas por tallo y apertura.
• Empaqué cajas para exportación.

Estudios
Bachiller, 2015
Curso de arte floral, 80 horas, 2019`,
    "Desarrollador backend", "Nómina Fácil", "es", `Empresa de software busca desarrollador backend.
Funciones:
- Desarrollar servicios en Go.
- Diseñar bases de datos.
- Escribir pruebas.
Requisitos:
- Ingeniero de sistemas.
- 3 años con Go o Java.
- PostgreSQL.
- Inglés B2.`,
    [], ["postgresql", "java", "ingeniera"], ["35 arreglos", "48 bodas", "subasta"]),

  clean("C68", "servicio", "yes", `Iván Mauricio Lagos Penagos
Recepcionista bilingüe | Hotelería
Cartagena | 300 000 04 08 | ivan.lagos@ejemplo.test

Perfil
Recepcionista con cinco años en hoteles de playa. Aprendo el nombre del huésped en el primer saludo. Resuelvo en el mostrador lo que otros mandan por correo.

Experiencia

Recepcionista de noche, Hotel Muralla Azul
Diciembre de 2022 – actualidad
• Registro entradas y salidas de 96 habitaciones en Opera.
• Cierro la caja y envío el informe de la noche.
• La calificación de recepción subió de 8,1 a 9,0 en 2024.

Botones y recepcionista de apoyo, Hostal Bocagrande Sur
Noviembre de 2021 – noviembre de 2022
• Llevé equipaje y orienté a huéspedes en inglés.
• Cubrí la recepción dos noches por semana.

Voluntariado
Guía en el museo del barrio, Fundación Puerta Abierta, 2020 – 2021

Estudios
Técnico en servicios hoteleros, Instituto Bahía, 2021

Idiomas
Español nativo, inglés C1, portugués A2`,
    "Recepcionista de hotel", "Hotel Isla Mansa", "es", `Hotel busca recepcionista.
Funciones:
- Registrar entradas y salidas.
- Atender reservas por teléfono y correo.
- Manejar caja.
- Resolver solicitudes de los huéspedes.
Requisitos:
- Técnico en hotelería o turismo.
- 1 año en recepción de hotel.
- Inglés B2.
- Manejo de Opera u otro PMS.
- Turnos rotativos.`,
    [["Opera", ["opera"], "Opera"], ["inglés", ["ingles"], "inglés C1"], ["caja", ["caja"], "Cierro la caja"], ["entradas y salidas", ["entradas y salidas"], "entradas y salidas"]], ["reservas por"], ["96 habitaciones", "8,1 a 9,0", "museo"]),

  clean("C69", "profesional", "partial", `Natalia Sofía Cabal Rengifo
Bióloga | Educación ambiental
Popayán | 300 000 04 09 | natalia.cabal@ejemplo.test

Perfil
Bióloga con siete años entre reservas y colegios. Sé explicar un humedal a un niño de seis años. Tomo datos aunque llueva.

Experiencia

Educadora ambiental, Reserva Alto Cauca
Marzo de 2020 – actualidad
• Diseño talleres para 25 colegios al año.
• Guío recorridos de observación de aves.
• Conseguí dos convocatorias por 80 millones de pesos.

Asistente de investigación, Universidad del Macizo Verde
Enero de 2019 – febrero de 2020
• Hice muestreos de macroinvertebrados en 14 quebradas.
• Digité y limpié los datos en R.
• Escribí con otras dos personas un informe sobre la calidad del agua para el acueducto veredal.

Educación
Biología, Universidad del Macizo Verde, 2018

Software
R, QGIS, Excel`,
    "Profesional ambiental de obra", "Vías del Pacífico Alto", "es", `Constructora busca profesional ambiental para obra vial.
Funciones:
- Hacer seguimiento al plan de manejo ambiental.
- Presentar informes a la autoridad ambiental.
- Capacitar a los trabajadores.
Requisitos:
- Ingeniero ambiental, biólogo o afín.
- 3 años en obras civiles.
- Conocimiento en licencias ambientales.
- QGIS o ArcGIS.
- Licencia de conducción B1.`,
    [["QGIS", ["qgis"], "QGIS"], ["biología", ["biologia", "biologa"], "Biología"]], ["licencias ambientales", "arcgis"], ["25 colegios", "14 quebradas", "80 millones"]),

  clean("C70", "profesional", "yes", `Samuel Ortega Vidal
Product Manager | B2B software
Medellín, Colombia | 300 000 04 10 | samuel.ortega@ejemplo.test

Profile
Product manager with eight years in logistics and accounting software. I talk to five customers before I write a line of a spec. I would rather remove a feature than explain it.

Experience

Senior Product Manager, Rutalia
March 2021 – Present
• Own the driver app used by 6,200 drivers.
• Raised weekly active drivers from 48% to 67% in 2023.
• Run discovery interviews every two weeks.
• Write the quarterly roadmap with engineering and sales.

Product Owner, Contaplan
July 2018 – February 2021
• Managed the backlog of two development teams.
• Launched electronic invoicing for 900 companies.

Education
B.S. in Industrial Engineering, Universidad Aburrá Norte, 2017

Certifications
Certified Scrum Product Owner, 2019

Tools
Jira, Amplitude, Figma, SQL

Languages
Spanish (native), English (C1)`,
    "Senior Product Manager", "Fieldline Systems", "en", `Fieldline is hiring a senior product manager.
Responsibilities:
- Own the roadmap for our mobile app.
- Run customer discovery and usability tests.
- Define success metrics and report on them.
- Work with engineering, design and sales.
Requirements:
- 5+ years in product management.
- B2B software experience.
- Comfortable with SQL and product analytics.
- Fluent English.
- Nice to have: experience in construction.`,
    [["roadmap", ["roadmap"], "roadmap"], ["SQL", ["sql"], "SQL"], ["B2B", ["b2b"], "B2B software"], ["Amplitude", ["amplitude"], "Amplitude"]], ["usability tests"], ["6,200 drivers", "900 companies", "48% to 67%"]),

  clean("C71", "profesional", "yes", `Gabriela Nieto Lizarazo
Recruiter | Technology and sales roles
Bucaramanga, Colombia | 300 000 04 11 | gabriela.nieto@ejemplo.test

About me
Recruiter with five years filling technology and sales roles. Familiar with Boolean search and salary benchmarking. I call every finalist, including the ones we do not hire.

Experience

Technical Recruiter, Talento Andamio
June 2023 – Present
• Fill about 9 roles a month for clients in Mexico and Colombia.
• Cut the average time to hire from 41 to 28 days in 2024.
• Interview candidates in English and Spanish.
• Keep the pipeline up to date in Greenhouse.

Recruiting Assistant, Servicios Cañaveral
May 2021 – May 2023
• Scheduled 25 interviews a week.
• Posted jobs and screened resumes.

Education
B.A. in Psychology, Universidad Chicamocha Alta, 2020

Tools
Greenhouse, LinkedIn Recruiter, Google Sheets

Languages
Spanish (native), English (C1)`,
    "Analista de selección de tecnología", "Software Páramo", "es", `Empresa de software busca analista de selección.
Funciones:
- Publicar vacantes y filtrar hojas de vida.
- Entrevistar candidatos en español e inglés.
- Hacer seguimiento a indicadores de contratación.
- Aplicar pruebas psicotécnicas.
Requisitos:
- Psicólogo o administrador.
- 2 años en selección de perfiles de tecnología.
- Inglés B2.
- Manejo de un ATS.`,
    [["Greenhouse", ["greenhouse"], "Greenhouse"], ["inglés", ["ingles"], "English (C1)"], ["entrevistas", ["entrevist"], "Interview candidates"]], ["psicotecnicas", "experta"], ["41", "28", "25"]),

  clean("C72", "servicio", "yes", `Tomás Eduardo Pabón Rey
Bilingual Virtual Assistant
Ibagué, Colombia | 300 000 04 12 | tomas.pabon@ejemplo.test

Summary
Virtual assistant with four years helping small law and design firms. I answer the same day. I keep one shared list so nobody has to ask twice.

Experience

Virtual Assistant, Harbor Lane Studio
February 2023 – Present
• Manage calendars and inboxes for three partners.
• Send about 30 invoices a month in QuickBooks.
• Booked travel for 18 client visits in 2024.

Data Entry Clerk, Notaría Digital Combeima
January 2022 – January 2023
• Typed 120 records a day.
• Scanned and named files for the archive.

Freelance
I subtitle short videos on weekends since 2024.

Education
Technologist in Business Administration, Instituto Tolima Central, 2021

Tools
Google Workspace, QuickBooks, Notion, Slack

Languages
Spanish (native), English (B2)`,
    "Executive Virtual Assistant", "Maple Row Legal", "en", `Small law firm needs a remote executive virtual assistant.
Responsibilities:
- Manage calendars and email.
- Prepare invoices and expense reports.
- Coordinate travel.
- Draft client letters.
Requirements:
- 2+ years as a virtual assistant.
- Google Workspace.
- QuickBooks.
- Strong written English.
- Nice to have: experience with Clio.`,
    [["calendars", ["calendar"], "calendars"], ["QuickBooks", ["quickbooks"], "QuickBooks"], ["Google Workspace", ["google workspace"], "Google Workspace"], ["travel", ["travel"], "Booked travel"]], ["clio", "client letters"], ["120 records", "18 client visits", "subtitle"]),

  clean("C73", "operativo", "yes", `Héctor Fabio Ramírez Gil
Maestro de obra | Vivienda y remodelación
Tuluá | 300 000 04 13 | hector.ramirez@ejemplo.test

Perfil
Maestro de obra desde 2008. Saco cantidades antes de pedir material. Cuido la obra del vecino como la mía.

Trabajos

Maestro de obra, Construcciones Valle Firme
Agosto de 2016 – actualidad
• Dirijo cuadrillas de 12 a 20 personas.
• Entregué 63 casas en dos urbanizaciones.
• Leo planos arquitectónicos y estructurales.
• Llevo la bitácora y el pedido semanal de material.

Oficial de construcción, Obras Guacarí
Enero de 2008 – julio de 2016
• Pegué ladrillo, fundí placas y enchapé baños.

Estudios
Técnico en construcción de edificaciones, Centro Técnico del Valle Medio, 2012

Certificados
Trabajo en alturas nivel avanzado, vigente hasta enero de 2028
Coordinador de alturas, 80 horas, 2022`,
    "Maestro general de obra", "Constructora Samán Real", "es", `Constructora busca maestro general de obra.
Funciones:
- Coordinar cuadrillas y contratistas.
- Interpretar planos.
- Controlar materiales y rendimientos.
Requisitos:
- 5 años como maestro de obra.
- 3 años dirigiendo personal.
- Curso de alturas vigente.
- Deseable: Excel básico.`,
    [["planos", ["planos"], "Leo planos"], ["alturas", ["alturas"], "Trabajo en alturas"], ["maestro de obra", ["maestro de obra"], "Maestro de obra"]], ["excel"], ["63 casas", "12 a 20", "enchape"]),

  clean("C74", "salud", "yes", `Ángela Patricia Solarte Muñoz
Fonoaudióloga | Lenguaje infantil
Pasto | 300 000 04 14 | angela.solarte@ejemplo.test

Quién soy
Fonoaudióloga con diez años en terapia de lenguaje para niños. Juego en el piso cuando hace falta. Le dejo a la familia una sola tarea por semana, y clara.

Experiencia

Fonoaudióloga, Centro Terapéutico Colibrí Azul
Julio de 2018 – actualidad
• Atiendo a 32 niños por semana, varios con autismo.
• Evalúo lenguaje, habla y deglución.
• Escribo informes para colegios y EPS.
• Formé a 40 docentes en señales de alerta entre 2022 y 2024.

Fonoaudióloga escolar, Colegio Mirador del Valle
Enero de 2016 – junio de 2018
• Hice tamizaje auditivo a 500 estudiantes.
• Apoyé planes individuales de ajustes razonables.

Educación
Fonoaudiología, Universidad Galeras Alta, 2015
Diplomado en trastorno del espectro autista, 120 horas, 2020

Registro
RETHUS y tarjeta profesional vigentes`,
    "Fonoaudiólogo infantil", "IPS Crecer Juntos", "es", `IPS busca fonoaudiólogo para programa infantil.
Funciones:
- Evaluar y tratar trastornos del lenguaje y la deglución.
- Orientar a padres y cuidadores.
- Registrar la historia clínica.
Requisitos:
- Fonoaudiólogo con RETHUS.
- 2 años con población infantil.
- Experiencia con autismo.
- Deseable: certificación PROMPT.`,
    [["autismo", ["autismo", "autista"], "autismo"], ["deglución", ["deglucion"], "deglución"], ["RETHUS", ["rethus"], "RETHUS"], ["lenguaje", ["lenguaje"], "lenguaje"]], ["prompt"], ["32 ninos", "500 estudiantes", "40 docentes"]),

  clean("C75", "servicio", "yes", `Cristian Camilo Beltrán Hoyos
Coordinador de eventos deportivos
Medellín | 300 000 04 15 | cristian.beltran@ejemplo.test

Perfil
Profesional en deporte con seis años organizando carreras y torneos. Camino la ruta tres veces antes del día. Tengo un plan para la lluvia y otro para el sol.

Experiencia

Coordinador de eventos, Corre Ciudad
Febrero de 2022 – actualidad
• Organicé 11 carreras de 5 y 10 kilómetros con hasta 4.000 corredores.
• Coordino a 60 voluntarios por evento.
• Los patrocinios pasaron de 90 a 210 millones entre 2022 y 2024.
• Tramito permisos con tránsito y salud.

Entrenador de atletismo, Club Aburrá Veloz
Enero de 2020 – enero de 2022
• Entrené a 45 niños de 8 a 14 años.

Educación
Profesional en deporte, Politécnico del Sur, 2019
Especialización en gerencia de proyectos, en curso, Politécnico del Sur, desde 2026

Certificados
Primeros auxilios y RCP, vigente hasta marzo de 2027

Programas
Excel, Trello, Canva`,
    "Coordinador de eventos", "Fundación Muévete Más", "es", `Fundación busca coordinador de eventos.
Funciones:
- Planear y ejecutar eventos masivos.
- Conseguir patrocinadores.
- Gestionar permisos y proveedores.
- Hacer el informe financiero de cada evento.
Requisitos:
- Profesional en deporte, mercadeo o afines.
- 3 años en eventos.
- 1 año coordinando voluntarios o personal.
- Excel.`,
    [["permisos", ["permisos"], "permisos"], ["patrocinios", ["patrocin"], "patrocinios"], ["Excel", ["excel"], "Excel"], ["voluntarios", ["voluntarios"], "voluntarios"]], ["informe financiero"], ["11 carreras", "60 voluntarios", "90 a 210"])
];
