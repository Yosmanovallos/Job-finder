import { clean, type CleanCase } from "./clean-types.js";

// Tercera tanda de CV bien escritos: C41 a C60. Se escribieron después de corregir lo que falló
// en C21–C40 y antes de pasarlos por el motor. Todo es inventado.

export const CLEAN_THIRD: CleanCase[] = [
  clean("C41", "salud", "yes", `Paola Andrea Quiceno Mesa
Terapeuta respiratoria
Manizales | 300 000 03 01 | paola.quiceno@ejemplo.test

Perfil
Terapeuta respiratoria con seis años en cuidado intensivo de adultos. Me siento cómoda con el paciente difícil de destetar del ventilador. Explico cada procedimiento a la familia antes de hacerlo.

Experiencia

Terapeuta respiratoria de UCI, Clínica Alto de la Palma
Marzo de 2021 – actualidad
• Manejo ventilación mecánica en una unidad de 16 camas.
• Hago gases arteriales y ajusto los parámetros con el intensivista.
• Entre 2022 y 2024 la extubación no planeada bajó de 7 a 3 casos por año.
• Enseño higiene bronquial a los residentes que rotan.

Terapeuta respiratoria domiciliaria, Aire en Casa IPS
Agosto de 2019 – febrero de 2021
• Visité a 9 pacientes crónicos por día en Manizales y Villamaría.
• Entrené a cuidadores en el uso de oxígeno e inhaladores.

Formación
Terapia respiratoria, Universidad Cumbre Andina, 2019

Certificados
Soporte vital avanzado, vigente hasta mayo de 2028
Tarjeta profesional y RETHUS vigentes

Voluntariado
Jornadas de espirometría, Fundación Pulmón Sano, 2022 – 2024`,
    "Terapeuta respiratorio de UCI", "Hospital Cerro Azul", "es", `Hospital en Manizales busca terapeuta respiratorio para UCI de adultos.
Funciones:
- Manejar pacientes con ventilación mecánica.
- Tomar e interpretar gases arteriales.
- Apoyar el destete ventilatorio.
- Educar a la familia.
Requisitos:
- Profesional en terapia respiratoria con RETHUS.
- 2 años de experiencia en UCI.
- Soporte vital avanzado vigente.
- Deseable: experiencia pediátrica.`,
    [["ventilación mecánica", ["ventilacion mecanica"], "ventilación mecánica"], ["gases arteriales", ["gases arteriales"], "gases arteriales"], ["soporte vital avanzado", ["soporte vital"], "Soporte vital avanzado"], ["RETHUS", ["rethus"], "RETHUS"]], ["pediatr"], ["16 camas", "9 pacientes", "espirometria"]),

  clean("C42", "operativo", "yes", `Óscar Iván Pedraza Leal
Mecánico automotriz | Motores diésel
Bucaramanga | 300 000 03 02 | oscar.pedraza@ejemplo.test

Resumen
Mecánico con quince años en camiones y buses. Escucho el motor antes de conectar el escáner. Entrego el vehículo con la lista de lo que se cambió y de lo que se puede dejar para después.

Trabajos

Mecánico diésel, Transportes Cañón Largo, Bucaramanga
Junio de 2016 – actualidad
• Reparo motores, frenos de aire y cajas de una flota de 58 buses.
• Los buses varados en carretera pasaron de 11 a 4 por mes entre 2021 y 2023.
• Hago diagnóstico con escáner y leo planos eléctricos.
• Superviso a dos ayudantes.

Mecánico, Taller El Pistón Rojo, Girón
Enero de 2011 – mayo de 2016
• Reparé motores de camiones livianos.
• Atendí al cliente y armé las cotizaciones de repuestos.

Por mi cuenta
Reviso carros antes de la compra los sábados desde 2020.

Estudios
Tecnólogo en mantenimiento automotriz, Instituto Río de Oro, 2010
Curso de inyección electrónica diésel, 80 horas, 2019

Licencias
Conducción C2 vigente`,
    "Mecánico diésel de flota", "Logística Mesa Alta", "es", `Empresa de transporte de carga busca mecánico diésel.
Funciones:
- Mantenimiento preventivo y correctivo de motores diésel.
- Diagnóstico con escáner.
- Reparar frenos de aire.
- Registrar los trabajos en el sistema.
Requisitos:
- Técnico o tecnólogo en mecánica automotriz o diésel.
- 5 años de experiencia.
- Licencia C2.
- Deseable: manejo de SAP PM.`,
    [["escáner", ["escaner"], "diagnóstico con escáner"], ["frenos de aire", ["frenos de aire"], "frenos de aire"], ["diésel", ["diesel"], "Motores diésel"], ["C2", ["c2"], "Conducción C2"]], ["sap"], ["58 buses", "dos ayudantes", "sabados"]),

  clean("C43", "profesional", "yes", `Mónica Liliana Tascón Rivas
Abogada | Contratación estatal
Popayán | 300 000 03 03 | monica.tascon@ejemplo.test

Perfil profesional
Abogada con nueve años entre alcaldías y contratistas del Estado. Conozco los dos lados de la mesa. Escribo pliegos que se entienden sin llamar a preguntar.

Experiencia

Asesora jurídica de contratación, Alcaldía de Puerto Lirio
Febrero de 2020 – actualidad
• Reviso unos 140 contratos al año, de prestación de servicios y de obra.
• Redacto pliegos de condiciones y respondo observaciones de los proponentes.
• Publico los procesos en SECOP II.
• Ningún proceso fue declarado desierto por error jurídico en 2023.

Abogada junior, Consultores Páramo Legal
Julio de 2017 – enero de 2020
• Preparé propuestas para 35 licitaciones.
• Proyecté tutelas y derechos de petición.

Educación
Derecho, Universidad del Macizo, 2016
Especialización en contratación estatal, Universidad del Macizo, 2019

Herramientas
SECOP II, Word, Excel`,
    "Profesional de contratación pública", "Instituto Vial del Sur", "es", `Entidad pública busca abogado para su oficina de contratación.
Funciones:
- Elaborar estudios previos y pliegos de condiciones.
- Responder observaciones de los proponentes.
- Publicar procesos en SECOP II.
- Hacer seguimiento a la liquidación de contratos.
Requisitos:
- Abogado con especialización en contratación estatal o derecho administrativo.
- 3 años de experiencia en contratación pública.
- Tarjeta profesional vigente.`,
    [["SECOP II", ["secop"], "SECOP II"], ["pliegos", ["pliegos"], "pliegos de condiciones"], ["especialización", ["especializacion"], "Especialización en contratación estatal"]], ["estudios previos", "liquidacion de contratos"], ["140 contratos", "35 licitaciones"]),

  clean("C44", "operativo", "yes", `Sandra Milena Cuesta Ibarra
Operaria de confección | Máquina plana y fileteadora
Pereira | 300 000 03 04 | sandra.cuesta@ejemplo.test

Sobre mí
Trabajo en confección desde 2012. Cuido la costura recta y no dejo hilos sueltos. Aprendo un modelo nuevo mirando la primera prenda.

Experiencia

Operaria de máquina plana y fileteadora
Confecciones Loma Clara, Pereira | 2017 – actualidad
• Coso entre 160 y 180 jeans por turno.
• Paso de una máquina a otra según el cuello de botella.
• Reviso la primera prenda de cada lote con la jefa de calidad.

Operaria de terminación
Textiles Puente Real, Dosquebradas | 2012 – 2016
• Pegué botones y cremalleras.
• Empaqué pedidos para exportación.

Formación
Técnico en confección industrial, Centro Textil del Otún, 2011
Bachiller, 2009

Máquinas
Plana, fileteadora, collarín, presilladora`,
    "Operario de confección", "Uniformes del Eje", "es", `Fábrica de uniformes busca operarios de confección.
Funciones:
- Operar máquina plana, fileteadora y collarín.
- Cumplir la meta diaria de prendas.
- Revisar la calidad de cada costura.
Requisitos:
- 1 año de experiencia en máquina plana.
- Técnico en confección, deseable.
- Trabajo por turnos.`,
    [["máquina plana", ["maquina plana", "plana"], "Máquina plana"], ["fileteadora", ["fileteadora"], "fileteadora"], ["collarín", ["collarin"], "collarín"]], ["bordad"], ["160 y 180", "botones", "presilladora"]),

  clean("C45", "tecnologia", "yes", `Camilo Ernesto Bustos Arrieta
Desarrollador móvil | Kotlin y Swift
Bogotá | 300 000 03 05 | camilo.bustos@ejemplo.test

Resumen
Desarrollador móvil con ocho años y dos aplicaciones con más de cien mil descargas. Prefiero publicar algo pequeño cada semana. Pruebo en teléfonos lentos antes que en el mío.

Experiencia

Desarrollador Android sénior, Billetera Tucán
Septiembre de 2020 – actualidad
• Escribo la aplicación en Kotlin con Jetpack Compose.
• El tiempo de arranque bajó de 3,8 a 1,6 segundos en 2023.
• Reviso el código de otros tres desarrolladores.
• Publico en Google Play cada dos semanas.

Desarrollador móvil, Estudio Colibrí
Marzo de 2017 – agosto de 2020
• Hice siete aplicaciones para clientes, cuatro en Swift.
• Conecté los pagos con PSE y tarjeta.

Educación
Ingeniería de sistemas, Universidad Sabana Norte, 2016

Tecnologías
Kotlin, Swift, Jetpack Compose, Firebase, GitHub, Figma

Idiomas
Español nativo, inglés B2`,
    "Desarrollador Android", "Seguros Horizonte Claro", "es", `Aseguradora busca desarrollador Android para su aplicación de clientes.
Funciones:
- Desarrollar funciones nuevas en Kotlin.
- Escribir pruebas unitarias.
- Reducir los cierres inesperados.
- Publicar versiones en Google Play.
Requisitos:
- 4 años en Android con Kotlin.
- Jetpack Compose.
- Firebase.
- Inglés B1.
- Deseable: Kotlin Multiplatform.`,
    [["Kotlin", ["kotlin"], "Kotlin"], ["Jetpack Compose", ["jetpack compose"], "Jetpack Compose"], ["Firebase", ["firebase"], "Firebase"], ["Google Play", ["google play"], "Google Play"]], ["multiplatform", "pruebas unitarias"], ["3,8 a 1,6", "siete aplicaciones", "pse"]),

  clean("C46", "servicio", "yes", `Lucía Fernanda Garrido Peñaloza
Asesora de seguros
Cúcuta | 300 000 03 06 | lucia.garrido@ejemplo.test

Perfil
Asesora de seguros con siete años en pólizas de vida, hogar y autos. Leo las exclusiones con el cliente antes de que firme. La mitad de mi cartera llegó recomendada.

Experiencia

Asesora comercial de seguros, Agencia Faro Seguro
Mayo de 2019 – actualidad
• Atiendo una cartera de 320 clientes.
• Renové el 88% de las pólizas en 2024.
• Acompaño los reclamos hasta que la aseguradora responde.
• Vendo en promedio 14 pólizas nuevas al mes.

Cajera, Supermercado La Frontera Alegre
Enero de 2016 – abril de 2019
• Atendí caja en turnos rotativos.
• Entrené a cinco cajeras nuevas.

Estudios
Administración de empresas, Universidad Catatumbo, 2021

Cursos
Curso de idoneidad para asesores de seguros, 2019
Curso de ventas consultivas, 40 horas, 2022

Programas
Excel, Salesforce`,
    "Asesor comercial de seguros", "Aseguradora Monte Firme", "es", `Aseguradora busca asesor comercial en Cúcuta.
Funciones:
- Vender pólizas de vida y hogar.
- Renovar la cartera asignada.
- Orientar al cliente en sus reclamaciones.
Requisitos:
- 2 años en venta de seguros.
- Curso de idoneidad.
- Manejo de CRM.
- Deseable: moto propia.`,
    [["pólizas", ["polizas"], "pólizas de vida"], ["idoneidad", ["idoneidad"], "Curso de idoneidad"], ["Salesforce", ["salesforce"], "Salesforce"], ["reclamos", ["reclamos", "reclamaciones"], "reclamos"]], ["moto"], ["320 clientes", "88%", "cinco cajeras"]),

  clean("C47", "profesional", "partial", `Andrés Felipe Lozada Cuellar
Periodista | Radio y contenido digital
Neiva | 300 000 03 07 | andres.lozada@ejemplo.test

Quién soy
Periodista con diez años en radio regional. Llego a la fuente antes que al micrófono. Edito mi propio audio y escribo para la web.

Experiencia

Jefe de redacción, Emisora Voz del Alto Magdalena
Enero de 2019 – actualidad
• Dirijo un equipo de cinco reporteros y dos practicantes.
• Hago el noticiero de la mañana de lunes a viernes.
• Las visitas a la página pasaron de 20 mil a 74 mil al mes entre 2020 y 2023.
• Escribo comunicados para tres campañas de salud al año.

Reportero, Diario La Ribera
Marzo de 2015 – diciembre de 2018
• Cubrí orden público, salud y educación.
• Publiqué 400 notas firmadas.

Educación
Comunicación social y periodismo, Universidad Surcolombia Verde, 2014

Herramientas
Adobe Audition, WordPress, Canva, Meta Business Suite`,
    "Coordinador de comunicaciones corporativas", "Energía del Huila Norte", "es", `Empresa de energía busca coordinador de comunicaciones.
Funciones:
- Diseñar el plan de comunicación interna.
- Redactar comunicados de prensa.
- Atender a los medios.
- Administrar las redes sociales.
Requisitos:
- Comunicador social o periodista.
- 4 años en comunicaciones corporativas.
- Inglés B2.
- Manejo de crisis de reputación.`,
    [["comunicados", ["comunicados"], "comunicados"], ["periodismo", ["periodismo", "periodista"], "periodismo"]], ["ingles", "crisis"], ["cinco reporteros", "400 notas", "adobe audition"]),

  clean("C48", "operativo", "yes", `Edgar Alonso Fonseca Niño
Operador de retroexcavadora y excavadora
Yopal | 300 000 03 08 | edgar.fonseca@ejemplo.test

Perfil
Opero maquinaria amarilla desde 2010. Trabajo cerca de redes enterradas sin afán y pido el plano antes de abrir zanja. Llevo el horómetro y la inspección diaria al día.

Experiencia

Operador de excavadora, Vías Llano Abierto
Octubre de 2018 – actualidad
• Abro zanjas de hasta 5 metros para tubería de acueducto.
• Cargo unas 60 volquetas por día en la cantera.
• Cinco años sin accidentes con tiempo perdido.

Operador de retroexcavadora, Obras Morichal
Agosto de 2010 – septiembre de 2018
• Hice explanaciones y descapotes para vías rurales.
• Cambié filtros, uñas y mangueras.

Formación
Curso de operación de maquinaria pesada, Escuela El Tractor, 2010
Bachiller, 2008

Certificados
Certificación de operador de excavadora, vigente hasta febrero de 2028
Trabajo en espacios confinados, 2021`,
    "Operador de excavadora", "Consorcio Aguas del Llano", "es", `Consorcio busca operador de excavadora para obra de alcantarillado.
Funciones:
- Excavar zanjas para tubería.
- Cargar volquetas.
- Hacer la inspección diaria del equipo.
Requisitos:
- 3 años operando excavadora.
- Certificación de operador vigente.
- Curso de espacios confinados vigente.
- Deseable: licencia C2.`,
    [["excavadora", ["excavadora"], "excavadora"], ["zanjas", ["zanjas"], "zanjas"], ["certificación", ["certificacion"], "Certificación de operador"], ["espacios confinados", ["espacios confinados"], "espacios confinados"]], ["c2", "licencia"], ["60 volquetas", "5 metros", "horometro"]),

  clean("C49", "profesional", "yes", `Juliana Restrepo Holguín
Nutricionista dietista | Servicios de alimentación
Medellín | 300 000 03 09 | juliana.restrepo@ejemplo.test

Perfil
Nutricionista con ocho años en comedores escolares y casinos de empresa. Hago minutas que la gente se come. Reviso la cocina con lista en mano, no de memoria.

Experiencia

Coordinadora de nutrición, Sabor y Balance Colectividades
Enero de 2021 – actualidad
• Diseño minutas para 11 casinos que sirven 4.300 almuerzos diarios.
• Hago auditorías de buenas prácticas de manufactura cada mes.
• El desperdicio bajó del 14% al 8% en dos años.
• Capacito a 60 manipuladores de alimentos.

Nutricionista, Fundación Mesa Grande
Febrero de 2018 – diciembre de 2020
• Valoré a 700 niños por semestre.
• Preparé informes para la secretaría de educación.

Educación
Nutrición y dietética, Universidad Valle de Aburrá Sur, 2017
Diplomado en gestión de la inocuidad, 120 horas, 2020

Registro
Tarjeta profesional vigente`,
    "Nutricionista de servicios de alimentación", "Casinos La Buena Mesa", "es", `Empresa de alimentación busca nutricionista en Medellín.
Funciones:
- Planear minutas y ciclos de menú.
- Auditar buenas prácticas de manufactura.
- Capacitar manipuladores de alimentos.
- Controlar el costo por plato.
Requisitos:
- Nutricionista dietista con tarjeta profesional.
- 3 años en servicios de alimentación.
- Conocimiento en inocuidad y BPM.`,
    [["minutas", ["minutas"], "minutas"], ["buenas prácticas de manufactura", ["buenas practicas de manufactura", "bpm"], "buenas prácticas de manufactura"], ["inocuidad", ["inocuidad"], "inocuidad"], ["tarjeta profesional", ["tarjeta profesional"], "Tarjeta profesional"]], ["costo por plato"], ["4.300", "700 ninos", "60 manipuladores"]),

  clean("C50", "servicio", "no", `Tatiana Alejandra Roa Benavides
Estilista | Colorimetría y corte
Villavicencio | 300 000 03 10 | tatiana.roa@ejemplo.test

Sobre mí
Estilista con once años en salón. Hago la prueba de mecha antes de decolorar. Mis clientas vuelven porque les digo cuándo un color no les conviene.

Experiencia

Estilista sénior, Salón Hebras
Abril de 2018 – actualidad
• Atiendo de 8 a 10 clientas por día.
• Formo a las estilistas nuevas en colorimetría.
• Manejo el pedido mensual de tintes.
• Las citas perdidas bajaron de 12 a 5 por semana desde que confirmo por mensaje.

Estilista, Peluquería Doña Inés
Marzo de 2014 – marzo de 2018
• Hice cortes, cepillados y peinados para eventos.
• Llevé la agenda y la caja.

Estudios
Técnica en cosmetología y peluquería, Academia Llano Bello, 2013

Cursos
Colorimetría avanzada, 60 horas, 2021`,
    "Analista de riesgos financieros", "Cooperativa Ahorro Verde", "es", `Cooperativa busca analista de riesgos.
Funciones:
- Medir el riesgo de crédito y liquidez.
- Preparar reportes para el comité.
- Hacer modelos en R o Python.
Requisitos:
- Profesional en economía, estadística o finanzas.
- 2 años en riesgos.
- SARLAFT.
- Excel avanzado.`,
    [], ["riesgo de credito", "python", "sarlaft", "excel"], ["8 a 10 clientas", "tintes"]),

  clean("C51", "profesional", "yes", `Gustavo Adolfo Rengifo Pabón
Jefe de producción | Alimentos
Palmira | 300 000 03 11 | gustavo.rengifo@ejemplo.test

Perfil
Ingeniero industrial con doce años en plantas de alimentos. Camino la línea todos los días antes del comité. Los números los pongo en un tablero que entiende el operario.

Experiencia

Jefe de producción, Galletas Molino Viejo
Julio de 2019 – actualidad
• Dirijo tres turnos con 74 personas.
• La eficiencia de la línea principal subió del 61% al 77% entre 2020 y 2024.
• Planeo la producción semanal con ventas y bodega.
• Llevo los planes de acción de seguridad de la planta.

Supervisor de línea, Pulpas Valle Dulce
Enero de 2014 – junio de 2019
• Supervisé el envasado de 9 toneladas diarias.
• Reduje el cambio de referencia de 55 a 30 minutos con SMED.

Educación
Ingeniería industrial, Universidad Cañaveral, 2013
Especialización en gerencia de operaciones, Universidad Cañaveral, 2018

Cursos
HACCP, 40 horas, 2022
Lean Six Sigma Green Belt, 2020

Herramientas
SAP, Excel, Power BI`,
    "Jefe de planta", "Snacks Tierra Caliente", "es", `Empresa de snacks busca jefe de planta en Palmira.
Funciones:
- Dirigir la producción y cumplir el plan semanal.
- Mejorar la eficiencia de las líneas.
- Asegurar el sistema HACCP.
- Manejar el presupuesto de la planta.
Requisitos:
- Ingeniero industrial, de alimentos o afín.
- 5 años liderando producción de alimentos.
- Lean o Six Sigma.
- SAP.`,
    [["HACCP", ["haccp"], "HACCP"], ["SAP", ["sap"], "SAP"], ["Lean Six Sigma", ["lean"], "Lean Six Sigma"], ["eficiencia", ["eficiencia"], "eficiencia"]], ["presupuesto"], ["74 personas", "55 a 30", "9 toneladas"]),

  clean("C52", "tecnologia", "yes", `Valentina Orjuela Prada
Analista de datos
Bogotá | 300 000 03 12 | valentina.orjuela@ejemplo.test

Perfil
Estadística con cinco años en comercio y salud. Empiezo por la pregunta y dejo la gráfica para el final. Documento cada consulta para que otra persona la pueda repetir.

Experiencia

Analista de datos, Droguerías Punto Azul
Febrero de 2022 – actualidad
• Escribo consultas en SQL sobre 40 millones de ventas.
• Mantengo 12 tableros en Power BI para las regionales.
• Un modelo en Python redujo los agotados del 9% al 5% en 2024.
• Explico los resultados al comité comercial cada lunes.

Analista junior, Clínica Santa Brígida
Agosto de 2020 – enero de 2022
• Limpié bases de facturación en Excel y R.
• Preparé reportes para la dirección médica.

Práctica profesional, Observatorio de Movilidad Urbana
Enero de 2020 – junio de 2020
• Digité y validé encuestas de transporte.

Educación
Estadística, Universidad Altiplano Central, 2020

Herramientas
SQL, Python, R, Power BI, Excel, Git

Idiomas
Español nativo, inglés B2`,
    "Analista de datos comercial", "Supermercados Nuevo Rumbo", "es", `Cadena de supermercados busca analista de datos.
Funciones:
- Crear tableros de ventas en Power BI.
- Escribir consultas SQL.
- Presentar hallazgos al equipo comercial.
Requisitos:
- Estadística, ingeniería o economía.
- 3 años de experiencia en análisis de datos.
- SQL y Power BI.
- Python.
- Deseable: Databricks.`,
    [["SQL", ["sql"], "SQL"], ["Power BI", ["power bi"], "Power BI"], ["Python", ["python"], "Python"]], ["databricks"], ["40 millones", "9% al 5%", "encuestas"]),

  clean("C53", "servicio", "yes", `Jairo Enrique Montes Villa
Capitán de meseros | Banquetes y restaurante
Santa Marta | 300 000 03 13 | jairo.montes@ejemplo.test

Perfil
Trece años en salón, seis de ellos como capitán. Conozco el nombre del cliente que vuelve. Reparto las mesas para que ningún mesero se ahogue.

Experiencia

Capitán de meseros, Hotel Brisa Coralina
Noviembre de 2018 – actualidad
• Coordino a 15 meseros en restaurante y banquetes.
• Monté eventos de hasta 350 personas.
• Hago el inventario de menaje los lunes.
• Tomo pedidos en inglés cuando llegan los cruceros.

Mesero, Restaurante Ancla Dorada
Febrero de 2011 – octubre de 2018
• Atendí 9 mesas por turno.
• Recomendé vinos y platos de la casa.

Estudios
Técnico en mesa y bar, Escuela Taller del Mar, 2010

Cursos
Servicio de vinos, 30 horas, 2017
Manipulación de alimentos, vigente hasta octubre de 2026

Idiomas
Español nativo, inglés A2`,
    "Capitán de servicio", "Club Bahía Serena", "es", `Club social en Santa Marta busca capitán de servicio.
Funciones:
- Coordinar meseros en eventos y restaurante.
- Controlar el menaje.
- Resolver quejas de los socios.
Requisitos:
- 3 años como capitán de meseros.
- Manipulación de alimentos vigente.
- Inglés A2.
- Disponibilidad de fines de semana.`,
    [["capitán de meseros", ["capitan de meseros"], "Capitán de meseros"], ["menaje", ["menaje"], "menaje"], ["manipulación de alimentos", ["manipulacion de alimentos"], "Manipulación de alimentos"], ["inglés", ["ingles"], "inglés A2"]], ["quejas"], ["15 meseros", "350 personas", "9 mesas"]),

  clean("C54", "profesional", "yes", `Rocío del Pilar Amaya Suescún
Profesora de primaria | Matemáticas
Tunja | 300 000 03 14 | rocio.amaya@ejemplo.test

Quién soy
Licenciada en matemáticas con catorce años en primaria pública y privada. Enseño a sumar con cosas que se tocan. Llamo a la casa cuando algo va bien, no solo cuando va mal.

Experiencia

Docente de matemáticas de tercero a quinto, Colegio Portal del Viento
Enero de 2017 – actualidad
• Enseño a cuatro grupos de 32 estudiantes.
• El promedio de quinto en las pruebas del colegio subió de 58 a 71 entre 2019 y 2023.
• Organizo la feria de matemáticas cada septiembre.
• Hago adaptaciones para niños con dislexia y discalculia.

Docente de primaria, Escuela Rural Monte Alto
Febrero de 2010 – noviembre de 2016
• Enseñé todas las áreas en un aula multigrado de 19 niños.
• Conseguí libros para armar la biblioteca.

Educación
Licenciatura en matemáticas, Universidad Boyacá Alta, 2009
Diplomado en educación inclusiva, 120 horas, 2021

Recursos
GeoGebra, Google Classroom, regletas`,
    "Docente de matemáticas de primaria", "Colegio Senda Nueva", "es", `Colegio privado en Tunja busca docente de matemáticas para primaria.
Funciones:
- Planear y dictar matemáticas de segundo a quinto.
- Hacer ajustes razonables para estudiantes con necesidades especiales.
- Reunirse con las familias.
Requisitos:
- Licenciatura en matemáticas o básica primaria.
- 3 años de experiencia.
- Deseable: educación inclusiva y robótica.`,
    [["matemáticas", ["matematicas"], "matemáticas"], ["educación inclusiva", ["educacion inclusiva"], "educación inclusiva"]], ["robotica"], ["58 a 71", "19 ninos", "dislexia"]),

  clean("C55", "operativo", "partial", `Brayan Stiven Ocoró Mina
Auxiliar de bodega
Cali | 300 000 03 15 | brayan.ocoro@ejemplo.test

Perfil
Auxiliar de bodega con cuatro años en recibo y alistamiento. Cuento dos veces lo que firmo una. Dejo el pasillo despejado al salir.

Experiencia

Auxiliar de bodega, Distribuciones El Samán
Agosto de 2022 – actualidad
• Alisto unos 130 pedidos por turno con lector de códigos.
• Recibo mercancía y reviso contra la factura.
• Participo en el conteo cíclico cada viernes.

Empacador, Papeles Farallones
Mayo de 2021 – julio de 2022
• Empaqué resmas y armé estibas.
• Cargué camiones con estibadora manual y marqué las cajas por ciudad de destino. Ninguna caja salió sin su guía ni con la dirección cambiada.

Estudios
Bachiller, 2020
Técnico en logística, en curso, Instituto Pance, desde 2025

Manejo
Lector de códigos, estibadora manual, Excel básico`,
    "Coordinador de bodega", "Repuestos Autopista", "es", `Empresa de repuestos busca coordinador de bodega.
Funciones:
- Coordinar un equipo de 10 auxiliares.
- Controlar inventarios.
- Programar despachos.
Requisitos:
- Tecnólogo en logística.
- 2 años coordinando personal de bodega.
- Manejo de WMS.
- Excel intermedio.`,
    [["bodega", ["bodega"], "Auxiliar de bodega"]], ["wms", "tecnologo"], ["130 pedidos", "estibas", "en curso"]),

  clean("C56", "servicio", "yes", `Hannah Pérez Luna
Event Planner | Corporate events and conferences
Barranquilla, Colombia | 300 000 03 16 | hannah.perez@ejemplo.test

Profile
Event planner with nine years running conferences and company retreats. I build the budget first and the mood board second. Suppliers call me back because I pay on time.

Experience

Senior Event Planner, Gran Marea Events
April 2019 – Present
• Plan about 22 corporate events a year, from 40 to 900 guests.
• Negotiate contracts with hotels, caterers and audiovisual suppliers.
• Kept every 2024 event within 3% of its budget.
• Lead a team of four coordinators.

Event Coordinator, Casa Bugambilia
June 2016 – March 2019
• Handled registration and travel for 60 speakers.
• Wrote the run of show for each event.

Education
B.A. in Tourism and Hospitality, Universidad Costa Abierta, 2015

Tools
Cvent, Asana, Google Sheets, Canva

Languages
Spanish (native), English (C1)`,
    "Corporate Event Manager", "Lumen Harbor Group", "en", `Remote-first company is hiring a corporate event manager.
Responsibilities:
- Plan conferences and retreats from start to finish.
- Manage event budgets.
- Negotiate with venues and vendors.
- Measure attendee satisfaction.
Requirements:
- 5+ years in corporate events.
- Experience with Cvent.
- Fluent English and Spanish.
- Nice to have: CMP certification.`,
    [["Cvent", ["cvent"], "Cvent"], ["conferences", ["conferences"], "conferences"], ["budget", ["budget"], "budget"]], ["cmp", "satisfaction"], ["900 guests", "60 speakers", "four coordinators"]),

  clean("C57", "tecnologia", "yes", `Mateo Salcedo Ruiz
Data Engineer | Python and Spark
Medellín, Colombia | 300 000 03 17 | mateo.salcedo@ejemplo.test

Summary
Data engineer with seven years moving data that other people trust. I am comfortable with old databases and new clouds. I write the alert before the pipeline breaks.

Experience

Data Engineer, Ruta Norte Delivery
January 2021 – Present
• Run 85 Airflow pipelines that load data into BigQuery.
• Cut the nightly load from 6 hours to 2 hours in 2023.
• Model sales and delivery tables with dbt.
• Mentor two junior engineers.

BI Developer, Banco Cordillera Azul
March 2018 – December 2020
• Built SQL Server reports for 14 branches.
• Moved legacy jobs from SSIS to Python.

Education
B.S. in Computer Engineering, Universidad Aburrá Norte, 2017

Certifications
Google Professional Data Engineer, valid until August 2027

Skills
Python, SQL, Spark, Airflow, dbt, BigQuery, Docker

Languages
Spanish (native), English (B2)`,
    "Senior Data Engineer", "Kestrel Payments", "en", `Payments company is looking for a senior data engineer.
Responsibilities:
- Design and maintain data pipelines.
- Improve data quality and pipeline reliability.
- Work with analysts on data models.
Requirements:
- 5+ years in data engineering.
- Strong Python and SQL.
- Airflow and dbt.
- Experience with Snowflake or BigQuery.
- Nice to have: Kafka.`,
    [["Airflow", ["airflow"], "Airflow"], ["dbt", ["dbt"], "dbt"], ["BigQuery", ["bigquery"], "BigQuery"], ["Python", ["python"], "Python"]], ["kafka", "snowflake"], ["85 airflow", "14 branches", "6 hours to 2"]),

  clean("C58", "salud", "yes", `Carolina Mejía Duque
Medical Interpreter | Spanish and English
Pereira, Colombia | 300 000 03 18 | carolina.mejia@ejemplo.test

About me
Medical interpreter with six years on phone and video calls. I say what was said, nothing added and nothing softened. I keep a glossary for each specialty.

Experience

Medical Interpreter, Puente Language Line
May 2020 – Present
• Interpret about 35 calls per day for hospitals and clinics.
• Scored 97% on the 2024 quality review.
• Train new interpreters on HIPAA and call etiquette.

Bilingual Call Center Agent, Voz Andina Contact
February 2018 – April 2020
• Answered billing questions in English and Spanish.
• Resolved 80% of calls without a transfer.

Education
B.A. in Modern Languages, Universidad del Otún Alto, 2017

Certifications
40-hour Medical Interpreter Training, 2020

Volunteering
Interpreter at community health fairs, Clínica Abierta, 2019 – 2023

Languages
Spanish (native), English (C2)`,
    "Remote Medical Interpreter (Spanish)", "Clearbridge Interpreting", "en", `Interpreting company seeks remote Spanish medical interpreters.
Responsibilities:
- Interpret phone and video medical calls.
- Follow HIPAA and the interpreter code of ethics.
- Keep call notes confidential.
Requirements:
- 2 years of interpreting experience.
- 40-hour medical interpreter training.
- Excellent English and Spanish.
- Quiet home office with wired internet.
- Nice to have: CCHI or NBCMI certification.`,
    [["HIPAA", ["hipaa"], "HIPAA"], ["40-hour training", ["40-hour medical interpreter training"], "40-hour Medical Interpreter Training"], ["medical interpreter", ["medical interpreter"], "Medical Interpreter"]], ["cchi", "nbcmi"], ["35 calls", "97%", "health fairs"]),

  clean("C59", "profesional", "yes", `Ricardo Javier Ávila Cárdenas
Project Coordinator | Construction
Bogotá, Colombia | 300 000 03 19 | ricardo.avila@ejemplo.test

Profile
Civil engineer with eight years coordinating building projects. Proficient in MS Project and AutoCAD. I close the day with the site log, not with a phone call.

Experience

Project Coordinator, Edificar Altura
August 2020 – Present
• Coordinate schedules for three residential towers with 410 apartments.
• Track costs each week and report deviations to the director.
• Reduced late deliveries of materials from 18 to 7 per quarter in 2023.
• Hold the weekly meeting with 12 subcontractors.

Site Engineer, Constructora Piedra Alta
January 2018 – July 2020
• Supervised structure and masonry works.
• Checked quantities for monthly payments.

Education
B.S. in Civil Engineering, Universidad Bacatá, 2017

Certifications
PMP, valid until 2028
Working at heights, expired in 2024

Languages
Spanish (native), English (B2)`,
    "Coordinador de proyectos de construcción", "Urbana Los Cedros", "es", `Constructora en Bogotá busca coordinador de proyectos.
Funciones:
- Hacer seguimiento a cronograma y presupuesto.
- Coordinar contratistas.
- Presentar informes a gerencia.
Requisitos:
- Ingeniero civil o arquitecto.
- 5 años en obra.
- MS Project y AutoCAD.
- Curso de alturas vigente.
- Deseable: PMP.`,
    [["MS Project", ["ms project"], "MS Project"], ["AutoCAD", ["autocad"], "AutoCAD"], ["PMP", ["pmp"], "PMP"], ["cronograma", ["cronograma"], "schedules"]], ["experto en", "expert"], ["410", "12 subcontractors", "18 to 7"]),

  clean("C60", "operativo", "yes", `Nelson Darío Guerrero Tique
Técnico electromecánico
Ibagué | 300 000 03 20 | nelson.guerrero@ejemplo.test

Resumen
Técnico electromecánico con diez años en plantas de textiles y empaques. Sé de motores, variadores y neumática. Busco la causa antes de cambiar el repuesto.

Experiencia

Técnico de mantenimiento, Empaques Nevado
Febrero de 2020 – actualidad
• Atiendo 46 máquinas en turnos rotativos.
• Las paradas no programadas bajaron de 31 a 17 horas al mes en 2023.
• Programo variadores y cambio sensores y contactores.
• Llevo las órdenes de trabajo en SAP PM.

Técnico electricista, Hilados Combeima
Marzo de 2015 – enero de 2020
• Hice mantenimiento a motores de 5 a 75 HP.
• Rebobiné motores pequeños.

Formación
Tecnólogo en electromecánica, Centro Técnico del Tolima Alto, 2014

Certificados
Matrícula CONTE vigente
Trabajo en alturas, vigente hasta julio de 2027

Conocimientos
PLC Siemens S7-1200, variadores, neumática, soldadura MIG`,
    "Técnico electromecánico de planta", "Cartones Río Claro", "es", `Planta de cartón busca técnico electromecánico.
Funciones:
- Mantenimiento preventivo y correctivo de máquinas.
- Diagnosticar fallas en tableros, PLC y variadores.
- Registrar órdenes en SAP PM.
Requisitos:
- Técnico o tecnólogo en electromecánica.
- 3 años en planta industrial.
- Matrícula CONTE.
- Alturas vigente.
- Deseable: hidráulica.`,
    [["SAP PM", ["sap pm"], "SAP PM"], ["PLC", ["plc"], "PLC Siemens"], ["variadores", ["variadores"], "variadores"], ["CONTE", ["conte"], "Matrícula CONTE"]], ["hidraulica"], ["46 maquinas", "31 a 17", "75 hp"])
];
