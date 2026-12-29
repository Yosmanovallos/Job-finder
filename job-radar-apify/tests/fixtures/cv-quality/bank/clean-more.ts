import { clean, type CleanCase } from "./clean-types.js";

// Segunda tanda de CV bien escritos, con resumen propio: C21 a C40. Se escribieron después
// de corregir lo que falló en C01–C20 y antes de pasarlos por el motor. Todo es inventado.

export const CLEAN_MORE: CleanCase[] = [
  clean("C21", "salud", "yes", `Diana Marcela Ospina Rueda
Enfermera jefe | Urgencias y triage
Neiva, Colombia | 300 000 02 01 | diana.ospina@ejemplo.test

Perfil
Enfermera con siete años en urgencias de segundo y tercer nivel. He coordinado turnos de noche con el servicio lleno y sé decidir a quién se atiende primero. Escribo notas cortas y completas.

Experiencia

Enfermera jefe de urgencias
Hospital San Lucas del Valle, Neiva
Abril de 2020 – Actualidad
• Coordino a 6 auxiliares por turno en un servicio de 28 camillas.
• Hago triage a unos 45 pacientes por noche.
• El tiempo de espera del triage II bajó de 41 a 26 minutos entre 2022 y 2024.
• Reviso el carro de paro al recibir y al entregar el turno.

Enfermera de hospitalización
Clínica Laguna Verde, Ibagué
Febrero de 2018 – Marzo de 2020
• Administré medicamentos y cuidé accesos venosos a 14 pacientes por turno.
• Eduqué a las familias antes del alta sobre curaciones y signos de alarma.

Educación
Enfermería, Universidad Ribera del Magdalena, 2017

Certificados
Soporte vital avanzado, vigente hasta marzo de 2028
Tarjeta profesional y registro RETHUS vigentes

Habilidades
Triage, manejo de vía aérea, electrocardiograma, historia clínica electrónica, trabajo bajo presión`,
    "Enfermero(a) jefe de urgencias", "Clínica Puente Blanco", "es", `Clínica de tercer nivel en Neiva busca enfermero o enfermera jefe para urgencias.
Funciones:
- Clasificar pacientes según triage.
- Coordinar al equipo de auxiliares del turno.
- Verificar el carro de paro.
- Diligenciar la historia clínica.
Requisitos:
- Profesional en enfermería con tarjeta profesional.
- 2 años de experiencia en urgencias.
- Soporte vital avanzado vigente.
- Deseable: experiencia en UCI.`,
    [["triage", ["triage"], "Hago triage a unos 45 pacientes"], ["auxiliares", ["auxiliares"], "Coordino a 6 auxiliares"], ["carro de paro", ["carro de paro"], "Reviso el carro de paro"], ["soporte vital avanzado", ["soporte vital avanzado"], "Soporte vital avanzado"]], ["uci"], ["28 camillas", "26 minutos", "2028"]),

  clean("C22", "profesional", "yes", `Ricardo Alonso Pabón Cely
Analista de nómina
Bogotá | 300 000 02 02 | ricardo.pabon@ejemplo.test

Resumen
Administrador de empresas con seis años liquidando nómina y seguridad social. Trabajo con fechas que no se mueven y reviso antes de pagar, no después. Explico un desprendible con calma a quien lo necesite.

Experiencia laboral

Analista de nómina — Grupo Empacar del Centro
Junio de 2021 a la fecha
- Liquido la nómina quincenal de 540 empleados en Heinsohn.
- Presento la planilla PILA y respondo los requerimientos de la UGPP.
- Reduje los reprocesos de 38 a 9 por mes con una lista de revisión.
- Calculo liquidaciones definitivas, vacaciones e incapacidades.

Auxiliar de nómina — Calzado Norte Azul
Marzo de 2018 a mayo de 2021
- Registré novedades de 210 empleados: horas extras, licencias y descuentos.
- Archivé contratos y afiliaciones a EPS, ARL y caja de compensación.

Formación
Administración de empresas, Universidad Páramo Alto, 2020
Tecnología en gestión del talento humano, Instituto Las Acacias, 2017

Conocimientos
Heinsohn, Excel avanzado, PILA, liquidación de prestaciones, seguridad social, Siigo Nómina`,
    "Analista de nómina", "Servicios Tres Cordilleras", "es", `Empresa de servicios en Bogotá requiere analista de nómina.
Funciones:
- Liquidar la nómina de 600 empleados.
- Presentar la seguridad social (PILA).
- Calcular liquidaciones y vacaciones.
- Atender requerimientos de la UGPP.
Requisitos:
- Profesional en administración, contaduría o afines.
- 3 años de experiencia en nómina.
- Excel avanzado.
- Deseable: manejo de Heinsohn y nómina electrónica.`,
    [["PILA", ["pila"], "Presento la planilla PILA"], ["UGPP", ["ugpp"], "requerimientos de la UGPP"], ["liquidaciones", ["liquidacion"], "Calculo liquidaciones definitivas"], ["Excel", ["excel"], "Excel avanzado"], ["Heinsohn", ["heinsohn"], "540 empleados en Heinsohn"]], ["nomina electronica", "600 empleados"], ["540 empleados", "38 a 9"]),

  clean("C23", "operativo", "yes", `Yeison Andrés Mosquera Lemos
Soldador de estructura metálica | Calificado 3G y 4G
Buenaventura · 300 000 02 03 · yeison.mosquera@ejemplo.test

Sobre mí
Soldador con nueve años en estructura metálica y tubería. Leo el plano antes de prender el equipo y entrego el cordón limpio. No subo sin permiso firmado.

Trabajos

Soldador calificado, Metalmecánica Costa Brava, Buenaventura
Enero de 2019 – actualidad
• Sueldo vigas y columnas con SMAW y FCAW según plano.
• Monté la estructura de una bodega de 2.400 metros cuadrados con otros cuatro soldadores.
• En 2024 pasaron a la primera 96 de cada 100 juntas en la inspección visual.
• Trabajo en alturas de hasta 18 metros.

Ayudante y luego soldador, Taller Hierro Vivo, Cali
Mayo de 2015 – diciembre de 2018
• Corté y armé piezas con oxicorte y pulidora.
• Hice rejas, escaleras y tanques pequeños.

Por mi cuenta
Hago reparaciones de lanchas y remolques los domingos desde 2021.

Estudios
Técnico en soldadura, Centro Técnico del Litoral, 2015

Certificados
Calificación de soldador 3G y 4G, 2023
Trabajo en alturas, vigente hasta agosto de 2027

Manejo
SMAW, FCAW, oxicorte, pulidora, lectura de planos`,
    "Soldador estructural", "Astillero Bahía Honda", "es", `Astillero en Buenaventura busca soldador estructural.
Funciones:
- Soldar estructura metálica con SMAW y FCAW.
- Interpretar planos.
- Preparar juntas y corregir defectos.
Requisitos:
- Calificación 3G o 4G.
- 4 años de experiencia.
- Curso de alturas vigente.
- Deseable: soldadura de aluminio (GMAW).`,
    [["SMAW", ["smaw"], "vigas y columnas con SMAW"], ["FCAW", ["fcaw"], "SMAW y FCAW"], ["planos", ["plano"], "Leo el plano"], ["3G", ["3g"], "Calificado 3G"], ["alturas", ["alturas"], "Trabajo en alturas"]], ["aluminio", "gmaw"], ["2.400", "96 de cada 100", "remolques", "2027"]),

  clean("C24", "servicio", "yes", `Natalia Andrea Corredor Vives
Ejecutiva de cuenta | Ventas B2B de tecnología
Barranquilla | 300 000 02 04 | natalia.corredor@ejemplo.test

Perfil profesional
Vendo software a empresas medianas desde 2017. Prospecto, hago la demostración y cierro; el contrato lo leo yo misma. Prefiero perder un negocio rápido que tenerlo seis meses en el embudo.

Experiencia

Ejecutiva de cuenta, Nube Clara Software
Agosto de 2020 – actualidad
• Manejo un ciclo de venta de 45 a 90 días con gerentes de operaciones y de tecnología.
• Cumplí el 112% de la cuota en 2023 y el 104% en 2024.
• Abrí la zona Caribe con 31 clientes nuevos.
• Llevo el pronóstico semanal en Salesforce.

Asesora comercial, Impresos Mar Abierto
Febrero de 2017 – julio de 2020
• Atendí una cartera de 85 clientes de papelería corporativa.
• Hice en promedio 12 visitas por semana en Barranquilla y Santa Marta.

Educación
Mercadeo y publicidad, Universidad Bocas de Ceniza, 2016

Herramientas
Salesforce, HubSpot, LinkedIn Sales Navigator, Excel, PowerPoint

Idiomas
Español nativo, inglés B2`,
    "Ejecutivo de cuenta B2B", "Datos del Caribe", "es", `Empresa de software en Barranquilla busca ejecutivo de cuenta.
Funciones:
- Prospectar empresas medianas y grandes.
- Hacer demostraciones del producto.
- Llevar el pronóstico de ventas en el CRM.
- Cumplir la cuota trimestral.
Requisitos:
- 3 años en ventas B2B, ojalá de tecnología.
- Manejo de Salesforce o HubSpot.
- Inglés intermedio.
- Disponibilidad para viajar.
- Deseable: experiencia en licitaciones.`,
    [["Salesforce", ["salesforce"], "pronóstico semanal en Salesforce"], ["demostraciones", ["demostracion", "demo"], "hago la demostración"], ["cuota", ["cuota"], "112% de la cuota"], ["B2B", ["b2b"], "Ventas B2B de tecnología"]], ["licitacion"], ["112%", "31 clientes", "85 clientes"]),

  clean("C25", "profesional", "partial", `Germán Darío Lozano Prieto
Ingeniero civil | Residente de obra
Villavicencio | 300 000 02 05 | german.lozano@ejemplo.test

Perfil
Ingeniero civil con diez años en vías y obras de urbanismo. Vivo la obra: control de cantidades en la mañana, actas en la tarde. He trabajado con interventorías exigentes y con comunidades que quieren respuestas.

Experiencia

Residente de obra
Consorcio Vía Llano Alto, Villavicencio | mayo de 2019 – actualidad
• Superviso la construcción de 14 kilómetros de vía secundaria con 60 trabajadores.
• Llevo el control de cantidades y las actas parciales de obra.
• Entregamos el tramo 2 con 21 días de anticipación en 2023.
• Atiendo a la interventoría y a los presidentes de junta de tres veredas.

Auxiliar de residente
Urbanizadora Campo Sereno, Acacías | julio de 2015 – abril de 2019
• Medí avances de redes de acueducto y alcantarillado.
• Revisé ensayos de concretos y densidades de suelo.

Educación
Ingeniería civil, Universidad del Ariari, 2015
Especialización en vías y transporte, Universidad del Ariari, 2021

Certificaciones
Tarjeta profesional vigente
Trabajo en alturas, nivel coordinador, 2024

Programas
AutoCAD Civil 3D, Excel, Microsoft Project`,
    "Coordinador BIM", "Estudio Muro Claro", "es", `Firma de diseño en Bogotá busca coordinador BIM para edificaciones.
Funciones:
- Coordinar modelos en Revit y Navisworks.
- Detectar interferencias entre disciplinas.
- Definir el plan de ejecución BIM.
- Extraer cantidades de los modelos.
Requisitos:
- Ingeniero civil o arquitecto con tarjeta profesional.
- 3 años coordinando modelos BIM.
- Manejo avanzado de Revit.
- Deseable: Dynamo.`,
    [["cantidades", ["cantidades"], "control de cantidades"], ["Civil 3D", ["civil 3d"], "AutoCAD Civil 3D"], ["ingeniero civil", ["ingenier"], "Ingeniería civil"]], ["revit", "navisworks", "dynamo"], ["14 kilometros", "21 dias", "60 trabajadores"]),

  clean("C26", "profesional", "yes", `Luz Adriana Bermúdez Toro
Docente de inglés | Básica secundaria y media
Pereira | 300 000 02 06 | adriana.bermudez@ejemplo.test

Quién soy
Licenciada en lenguas modernas con once años de aula. Planeo clases en las que los estudiantes hablan más que yo. Uso el error como punto de partida, no como castigo.

Experiencia

Docente de inglés, Colegio Loma del Otún
Enero de 2018 – actualidad
• Dicto clases de octavo a once, 22 horas por semana.
• El 71% de los estudiantes de once llegó a B1 en 2024; en 2021 era el 48%.
• Creé un club de conversación los jueves con 30 estudiantes.
• Coordino el área de inglés desde 2022, con cuatro docentes.

Docente de inglés, Instituto Hablemos Ya
Febrero de 2014 – noviembre de 2017
• Enseñé a grupos de adultos de nivel A1 a B1.
• Preparé a 60 personas para exámenes internacionales.

Educación
Licenciatura en lenguas modernas, Universidad Eje Cafetal, 2013
Maestría en enseñanza del inglés, Universidad Eje Cafetal, 2020

Idiomas
Español (nativo), inglés (C1, certificado en 2022)

Herramientas
Google Classroom, Kahoot, Canva, Genially`,
    "Docente de inglés de bachillerato", "Gimnasio Altos del Café", "es", `Colegio bilingüe en Pereira busca docente de inglés para bachillerato.
Funciones:
- Planear y dictar clases de inglés de noveno a once.
- Preparar estudiantes para exámenes internacionales.
- Participar en proyectos del área.
Requisitos:
- Licenciatura en inglés o lenguas modernas.
- Inglés C1 certificado.
- 3 años de experiencia en bachillerato.
- Deseable: maestría y manejo de Google Classroom.`,
    [["exámenes internacionales", ["examenes internacionales"], "60 personas para exámenes internacionales"], ["C1", ["c1"], "inglés (C1"], ["Google Classroom", ["classroom"], "Google Classroom"], ["maestría", ["maestria"], "Maestría en enseñanza"]], ["toefl", "ielts"], ["71%", "22 horas", "cuatro docentes"]),

  clean("C27", "operativo", "yes", `José Wilmar Arango Duque
Técnico en refrigeración y aire acondicionado
Cartagena | 300 000 02 07 | wilmar.arango@ejemplo.test

Resumen
Técnico con trece años en refrigeración comercial y aires de hotel. Diagnostico con manómetros antes de cambiar piezas. Dejo escrito qué encontré y qué hice.

Experiencia

Técnico de refrigeración
Hotel Muralla Vieja, Cartagena | septiembre de 2018 – actualidad
• Mantengo 180 equipos minisplit y dos chillers de 60 toneladas.
• Atiendo unas 9 solicitudes de habitaciones al día.
• Bajé las fallas repetidas de 24 a 10 al mes con un plan preventivo por piso.
• Recupero el refrigerante en cada cambio de compresor.

Técnico de campo
Fríos del Mar, Cartagena | enero de 2012 – agosto de 2018
• Instalé cuartos fríos en 26 restaurantes y supermercados.
• Reparé neveras y vitrinas a domicilio.

Formación
Técnico en refrigeración, Escuela Técnica La Boquilla, 2011
Curso de buenas prácticas en refrigeración, 60 horas, 2022

Licencias
Conducción A2 y B1 vigentes

Equipos
Manómetros, bomba de vacío, detector de fugas, soldadura con plata, pinza amperimétrica`,
    "Técnico de aires acondicionados", "Clínica Manga Sur", "es", `Clínica en Cartagena busca técnico de aires acondicionados.
Funciones:
- Mantenimiento preventivo y correctivo de minisplit y chillers.
- Llevar registro de cada intervención.
- Atender solicitudes de las áreas.
Requisitos:
- Técnico en refrigeración.
- 3 años de experiencia.
- Licencia de moto.
- Deseable: experiencia en quirófanos o cuartos limpios.`,
    [["chillers", ["chiller"], "dos chillers de 60 toneladas"], ["preventivo", ["preventivo"], "plan preventivo por piso"], ["minisplit", ["minisplit"], "180 equipos minisplit"], ["A2", ["a2"], "Conducción A2"]], ["quirofano", "cuartos limpios"], ["180 equipos", "24 a 10", "26 restaurantes"]),

  clean("C28", "profesional", "yes", `Carolina Isabel Mantilla Rey
Psicóloga organizacional | Selección y bienestar
Bucaramanga | 300 000 02 08 | carolina.mantilla@ejemplo.test

Perfil
Psicóloga con seis años en selección masiva y de cargos medios. Entrevisto por competencias y devuelvo respuesta a todos los candidatos, también a los que no siguen. Me apoyo en datos para hablar con los jefes.

Experiencia laboral

Analista de selección
Supermercados La Mesa Grande, Bucaramanga
Enero de 2021 – actualidad
• Cubro unas 35 vacantes al mes para 12 tiendas.
• El tiempo de cobertura pasó de 19 a 12 días en 2023.
• Aplico pruebas psicotécnicas y hago visitas a ferias de empleo.
• Organizo la semana de bienestar cada octubre.

Psicóloga de selección
Temporales Punto Exacto, Bucaramanga
Julio de 2018 – diciembre de 2020
• Entrevisté a cerca de 40 personas por semana para cargos operativos.
• Verifiqué referencias laborales y documentos.

Educación
Psicología, Universidad Cañón del Chicamocha, 2018
Diplomado en gestión humana por competencias, 2020

Tarjeta profesional vigente

Habilidades
Entrevista por competencias, pruebas psicotécnicas, assessment center, Excel, indicadores de selección`,
    "Analista de selección", "Constructora Meseta Verde", "es", `Constructora en Bucaramanga busca psicólogo para selección.
Funciones:
- Llevar los procesos de selección de cargos operativos y administrativos.
- Aplicar e interpretar pruebas.
- Verificar referencias.
- Reportar indicadores de cobertura.
Requisitos:
- Psicólogo con tarjeta profesional.
- 2 años en selección.
- Excel intermedio.
- Deseable: experiencia en construcción.`,
    [["pruebas psicotécnicas", ["pruebas psicotecnicas"], "Aplico pruebas psicotécnicas"], ["referencias", ["referencias"], "Verifiqué referencias laborales"], ["indicadores", ["indicadores"], "indicadores de selección"], ["competencias", ["competencias"], "Entrevisto por competencias"]], ["experiencia en construccion"], ["35 vacantes", "19 a 12", "40 personas"]),

  clean("C29", "operativo", "yes", `Marlon Esteban Rivas Cuesta
Jefe de cocina | Cocina de mar y banquetes
Santa Marta | 300 000 02 09 | marlon.rivas@ejemplo.test

Presentación
Cocinero desde los diecinueve años y jefe de cocina desde 2020. Mi cocina es ordenada y sin gritos. Costeo cada plato antes de ponerlo en la carta.

Experiencia

Jefe de cocina, Restaurante La Atarraya
Marzo de 2020 – actualidad
Dirijo a 9 personas entre cocineros y auxiliares.
Bajé el costo de materia prima de 38% a 31% en un año.
Renuevo la carta dos veces al año con pesca de temporada.
Serví un banquete de 420 personas en diciembre de 2023.

Cocinero de línea, Hotel Playa Serena
Octubre de 2014 – febrero de 2020
Manejé la estación de calientes en servicios de 200 cubiertos.
Hice los pedidos de pescados y mariscos.

Estudios
Técnico en cocina, Escuela Sabor y Oficio, 2014

Certificados
Manipulación de alimentos, vigente hasta febrero de 2027

Sé trabajar con
Costeo de recetas, inventario de cocina, cocción al vacío, parrilla, panes básicos`,
    "Chef de restaurante", "Hotel Arena Larga", "es", `Hotel en Santa Marta busca chef para su restaurante.
Funciones:
- Dirigir el equipo de cocina.
- Diseñar la carta y costear las recetas.
- Controlar inventarios y mermas.
- Atender eventos y banquetes.
Requisitos:
- Técnico o tecnólogo en cocina.
- 3 años como jefe de cocina o sous chef.
- Manipulación de alimentos vigente.
- Deseable: inglés básico.`,
    [["costeo", ["coste"], "Costeo cada plato"], ["banquetes", ["banquete"], "banquete de 420 personas"], ["inventario", ["inventario"], "inventario de cocina"], ["carta", ["carta"], "Renuevo la carta"]], ["ingles", "sous chef"], ["38% a 31%", "420 personas", "9 personas"]),

  clean("C30", "profesional", "no", `Claudia Patricia Henao Gil
Bibliotecóloga | Gestión de colecciones
Medellín | 300 000 02 10 | claudia.henao@ejemplo.test

Perfil
Bibliotecóloga con catorce años en bibliotecas públicas y escolares. Organizo colecciones para que la gente las use, no para que se vean bonitas. Me gusta formar lectores.

Experiencia

Coordinadora de biblioteca, Biblioteca Parque El Guayacán
Febrero de 2016 – actualidad
• Administro una colección de 32.000 títulos y un equipo de 5 personas.
• Los préstamos aumentaron 44% entre 2021 y 2024.
• Programo talleres de lectura para niños y adultos mayores.

Bibliotecaria, Colegio Sol de Oriente
Enero de 2011 – enero de 2016
• Catalogué 6.500 libros en Koha.
• Acompañé el plan lector de primaria.

Educación
Bibliotecología, Universidad Valle de Aburrá del Sur, 2010

Herramientas
Koha, Dewey, Marc21, Excel, Canva`,
    "Operario de montacargas", "Bodegas Puerto Seco", "es", `Centro logístico en Medellín requiere operario de montacargas.
Funciones:
- Cargar y descargar camiones.
- Ubicar estibas en racks de 9 metros.
- Revisar el equipo al iniciar el turno.
Requisitos:
- Certificado de montacarguista vigente.
- 1 año de experiencia operando montacargas.
- Licencia C1.
- Disponibilidad para turnos de noche.`,
    [["equipo de 5", ["5 personas"], "un equipo de 5 personas"]], ["montacargas", "estibas", "licencia c1", "turnos de noche"], ["32.000", "44%", "6.500"]),

  clean("C31", "tecnologia", "yes", `Julieta Fernanda Rojas Camargo
Diseñadora UX/UI | Productos de banca y salud
Bogotá | 300 000 02 11 | julieta.rojas@ejemplo.test

Sobre mí
Diseñadora de producto con cinco años entre investigación e interfaz. Empiezo por hablar con cinco usuarios y termino con un prototipo que desarrollo puede construir. Escribo los textos de la interfaz.

Experiencia

Diseñadora UX/UI, Banco Raíz Digital
Remoto | Abril de 2022 – actualidad
• Rediseñé la apertura de cuenta: el abandono bajó del 52% al 34%.
• Mantengo un sistema de diseño de 70 componentes en Figma.
• Hago pruebas de usabilidad con 8 personas cada mes.
• Trabajo con dos equipos de desarrollo en ciclos de dos semanas.

Diseñadora de interfaz, Citas Médicas Pronto
Bogotá | Enero de 2020 – marzo de 2022
• Diseñé la aplicación para pedir citas en iOS y Android.
• Hice 24 entrevistas con pacientes y recepcionistas.

Educación
Diseño gráfico, Universidad Cerros Altos, 2019
Curso de investigación de usuarios, 80 horas, 2021

Herramientas
Figma, FigJam, Maze, Hotjar, Notion, HTML y CSS básicos

Idiomas
Español nativo, inglés B2`,
    "Product Designer", "Salud Cercana", "es", `Startup de salud busca product designer. Trabajo remoto en Colombia.
Funciones:
- Investigar con usuarios y convertir hallazgos en soluciones.
- Diseñar flujos, prototipos e interfaces en Figma.
- Mantener el sistema de diseño.
- Trabajar con producto y desarrollo.
Requisitos:
- 4 años en diseño UX/UI.
- Portafolio.
- Pruebas de usabilidad.
- Inglés B2.
- Deseable: experiencia en analítica de producto (Amplitude).`,
    [["Figma", ["figma"], "70 componentes en Figma"], ["sistema de diseño", ["sistema de diseno"], "Mantengo un sistema de diseño"], ["pruebas de usabilidad", ["usabilidad"], "Hago pruebas de usabilidad"], ["prototipo", ["prototip"], "termino con un prototipo"]], ["amplitude"], ["52% al 34%", "70 componentes", "24 entrevistas"]),

  clean("C32", "operativo", "yes", `Edilma Rosa Quintero Páez
Auxiliar de farmacia
Montería | 300 000 02 12 | edilma.quintero@ejemplo.test

Perfil
Auxiliar de farmacia con ocho años en mostrador y bodega. Leo la fórmula completa antes de entregar y pregunto cuando algo no cuadra. Soy cuidadosa con las fechas de vencimiento.

Experiencia

Auxiliar de farmacia, Droguería Sinú Salud
Noviembre de 2019 – actualidad
• Entrego medicamentos con fórmula a unas 80 personas al día.
• Reviso vencimientos cada quince días; en 2024 no se perdió ningún lote de alto costo.
• Aplico inyecciones y tomo la presión.
• Recibo los pedidos de tres laboratorios y registro temperatura de la nevera.

Vendedora de mostrador, Droguería El Porvenir
Agosto de 2016 – octubre de 2019
• Vendí medicamentos de venta libre y productos de aseo.
• Cuadré la caja al final de la jornada.

Estudios
Técnica auxiliar en servicios farmacéuticos, Instituto Río Sinú, 2016

Certificados
Curso de inyectología, 2023
Resolución de auxiliar de farmacia de la Secretaría de Salud

Conocimientos
Dispensación, cadena de frío, inventario, caja registradora, atención al público`,
    "Auxiliar de servicios farmacéuticos", "Farmacias Vida Plena", "es", `Cadena de farmacias en Montería busca auxiliar de servicios farmacéuticos.
Funciones:
- Dispensar medicamentos según fórmula.
- Controlar vencimientos y cadena de frío.
- Recibir pedidos e ingresar al inventario.
- Orientar al usuario.
Requisitos:
- Técnico en servicios farmacéuticos con resolución.
- 1 año de experiencia.
- Curso de inyectología vigente.
- Deseable: manejo de software de inventarios.`,
    [["dispensación", ["dispensa"], "Dispensación"], ["cadena de frío", ["cadena de frio"], "cadena de frío"], ["vencimientos", ["vencimiento"], "Reviso vencimientos"], ["inyectología", ["inyectologia"], "Curso de inyectología"]], ["software de inventarios"], ["80 personas", "tres laboratorios", "alto costo"]),

  clean("C33", "profesional", "yes", `Iván Camilo Saldarriaga Mejía
Coordinador logístico | Distribución nacional
Itagüí | 300 000 02 13 | ivan.saldarriaga@ejemplo.test

Resumen profesional
Ingeniero industrial con nueve años moviendo mercancía de consumo masivo. Conozco la bodega porque empecé en ella. Negocio fletes, mido entregas y le doy la cara al cliente cuando algo falla.

Experiencia

Coordinador logístico
Alimentos Valle Dorado, Itagüí
Febrero de 2020 – actualidad
• Programo 34 rutas diarias a 9 departamentos.
• Las entregas a tiempo subieron del 88% al 95,5% entre 2021 y 2024.
• Negocio tarifas con 11 transportadoras cada año.
• Tengo a cargo a 4 analistas y 2 auxiliares.

Analista de despachos
Distribuciones Aburrá Sur, Envigado
Junio de 2016 – enero de 2020
• Armé el plan diario de cargue en SAP.
• Migré la planilla de fletes a Power BI en tres semanas.

Educación
Ingeniería industrial, Universidad Los Guaduales, 2016

Herramientas
SAP SD, Power BI, Excel avanzado, WMS, TMS`,
    "Jefe de transporte", "Lácteos Monteblanco", "es", `Empresa de lácteos en Itagüí busca jefe de transporte.
Funciones:
- Planear las rutas de distribución refrigerada.
- Negociar con transportadoras y controlar el costo del flete.
- Medir el cumplimiento de entregas.
- Liderar un equipo de analistas.
Requisitos:
- Ingeniero industrial o afín.
- 5 años en logística, 2 con personal a cargo.
- SAP y Excel avanzado.
- Deseable: experiencia en cadena de frío.`,
    [["rutas", ["rutas"], "Programo 34 rutas diarias"], ["transportadoras", ["transportadora"], "tarifas con 11 transportadoras"], ["fletes", ["flete"], "Negocio fletes"], ["SAP", ["sap"], "plan diario de cargue en SAP"], ["entregas a tiempo", ["entregas"], "Las entregas a tiempo"]], ["refrigerad", "cadena de frio"], ["95,5%", "11 transportadoras", "34 rutas", "tres semanas"]),

  clean("C34", "servicio", "partial", `Sebastián Felipe Nieto Lara
Asesor inmobiliario | Vivienda nueva y usada
Bogotá | 300 000 02 14 | sebastian.nieto@ejemplo.test

Perfil
Asesor inmobiliario con siete años en Bogotá y la sabana. Conozco los barrios y los papeles: tradición, escritura y crédito. Digo lo que el inmueble tiene y lo que le falta.

Experiencia

Asesor inmobiliario, Hábitat Norte
Mayo de 2020 – actualidad
• Cerré 58 ventas entre 2021 y 2024.
• Acompaño al comprador desde la visita hasta la firma de la escritura.
• Publico los inmuebles con fotos propias y respondo en menos de una hora.

Asesor de sala de ventas, Constructora Alameda Real
Enero de 2018 – abril de 2020
• Atendí la sala de ventas de un proyecto de 240 apartamentos.
• Orienté a los compradores sobre subsidios y crédito hipotecario.

Educación
Tecnología en gestión comercial, Corporación Sabana Nueva, 2017

Cursos
Avalúos de inmuebles urbanos, 48 horas, 2023

Herramientas
Wasi, Excel, Canva, Meta Ads básico`,
    "Avaluador inmobiliario", "Avalúos Central", "es", `Firma de avalúos en Bogotá busca avaluador de inmuebles urbanos.
Funciones:
- Visitar inmuebles y tomar medidas.
- Investigar precios del mercado.
- Elaborar informes de avalúo.
Requisitos:
- Registro Abierto de Avaluadores (RAA) vigente, obligatorio.
- 2 años elaborando avalúos.
- Conocimiento del mercado de Bogotá.
- Deseable: arquitecto o ingeniero civil.`,
    [["avalúos", ["avaluo"], "Avalúos de inmuebles urbanos"], ["mercado de Bogotá", ["bogota"], "siete años en Bogotá"]], ["registro abierto", "raa"], ["58 ventas", "240 apartamentos"]),

  clean("C35", "tecnologia", "yes", `Andrés Mauricio Villalba Ruiz
Ingeniero DevOps | AWS y Kubernetes
Medellín, Colombia | 300 000 02 15 | andres.villalba@ejemplo.test

Perfil
Ingeniero de sistemas con ocho años en operación y automatización de plataformas. Prefiero una alerta útil a veinte ruidosas. Documento cada incidente para no vivirlo dos veces.

Experiencia

Ingeniero DevOps, Pagos Andino
Remoto | Octubre de 2021 – actualidad
• Opero 5 clústeres de Kubernetes en AWS con unos 130 servicios.
• Escribí en Terraform el 90% de la infraestructura.
• El despliegue pasó de 50 a 11 minutos con GitHub Actions.
• Participo en la guardia una semana de cada cinco.

Administrador de sistemas, Seguros Horizonte
Medellín | Marzo de 2017 – septiembre de 2021
• Administré 80 servidores Linux y las copias de seguridad.
• Automaticé los parches mensuales con Ansible.
• Pasé los servidores de correo a la nube en cuatro fines de semana.

Educación
Ingeniería de sistemas, Universidad Cerro Nutibara, 2016

Certificaciones
AWS Solutions Architect Associate, vigente hasta 2027
CKA, 2022 (venció en 2025)

Tecnologías
AWS, Kubernetes, Terraform, Ansible, GitHub Actions, Prometheus, Grafana, Python, Bash

Idiomas
Español nativo, inglés B2`,
    "Ingeniero DevOps", "Fintech Cumbre", "es", `Fintech busca ingeniero DevOps. Remoto.
Funciones:
- Operar clústeres de Kubernetes.
- Mantener la infraestructura como código en Terraform.
- Mejorar los pipelines de CI/CD.
- Atender incidentes y participar en la guardia.
Requisitos:
- 4 años en DevOps o administración de sistemas.
- AWS.
- Monitoreo con Prometheus y Grafana.
- Inglés B2.
- Deseable: certificación CKA vigente, Go.`,
    [["Kubernetes", ["kubernetes"], "5 clústeres de Kubernetes"], ["Terraform", ["terraform"], "Escribí en Terraform"], ["GitHub Actions", ["github actions"], "minutos con GitHub Actions"], ["Prometheus", ["prometheus"], "Prometheus, Grafana"], ["guardia", ["guardia"], "Participo en la guardia"]], ["golang"], ["130 servicios", "50 a 11", "2025", "90%"]),

  clean("C36", "servicio", "yes", `Valentina Moreno Acosta
Content Marketing Specialist | B2B SaaS
Bogotá, Colombia | 300 000 02 16 | valentina.moreno@ejemplo.test

Profile
Content marketer with six years writing for software companies. I interview customers, turn what they say into articles and measure what happens next. I edit hard and publish on time.

Experience

Content Marketing Specialist, Harborlight CRM
Remote | April 2021 – Present
• Write two long-form articles and one customer story per week.
• Organic traffic grew from 18,000 to 61,000 monthly visits between 2021 and 2024.
• Manage four freelance writers and an editorial calendar in Asana.
• Update old articles every quarter; 23 of them now rank on page one.

Copywriter, Agencia Letra Viva
Bogotá | January 2018 – March 2021
• Wrote landing pages and email sequences for 15 clients.
• Translated campaigns from English to Spanish.

Education
B.A. in Journalism, Universidad Sabana Clara, 2017

Tools
WordPress, Ahrefs, Google Analytics, Asana, HubSpot, Figma (basic)

Languages
Spanish (native), English (C2)`,
    "Senior Content Marketer", "Northpass Analytics", "en", `Northpass Analytics is hiring a remote Senior Content Marketer in Latin America.
Responsibilities:
- Own the blog and the editorial calendar.
- Write long-form articles and customer stories.
- Grow organic traffic.
- Work with freelance writers.
Requirements:
- 5+ years in content marketing for B2B SaaS.
- SEO tools such as Ahrefs or Semrush.
- Excellent written English.
Nice to have: video scripts, experience with product-led growth.`,
    [["editorial calendar", ["editorial calendar"], "an editorial calendar in Asana"], ["long-form", ["long-form", "long form"], "two long-form articles"], ["organic traffic", ["organic traffic"], "Organic traffic grew"], ["Ahrefs", ["ahrefs"], "WordPress, Ahrefs"]], ["video script", "product-led"], ["61,000", "23 of them", "15 clients"]),

  clean("C37", "profesional", "yes", `Mateo Alejandro Pinilla Soto
Accountant | US GAAP Bookkeeping and Month-End Close
Cali, Colombia | 300 000 02 17 | mateo.pinilla@ejemplo.test

Summary
Accountant with seven years closing books for small companies in the United States. I reconcile first and ask questions the same day. Clients get a short note with every report.

Experience

Senior Accountant, Ledger & Pine
Remote | July 2020 – Present
• Close the books of 14 companies by the sixth business day.
• Reconcile bank, credit card and payroll accounts in QuickBooks Online.
• Prepare monthly financial statements and a one-page note for each owner.
• Cleaned up 26 months of unposted transactions for a restaurant group.

Accounting Assistant, Comercializadora Pacífico Azul
Cali | February 2017 – June 2020
• Recorded supplier invoices and prepared payments for 120 vendors.
• Supported the annual audit with schedules and samples.

Education
Public Accounting, Universidad Farallones, 2017

Certifications
QuickBooks Online ProAdvisor, valid through 2026

Skills
QuickBooks Online, Xero, Bill.com, Gusto, Excel (pivot tables, XLOOKUP)

Languages
Spanish (native), English (C1)`,
    "Staff Accountant (Remote)", "Brookfield Books", "en", `Brookfield Books is looking for a remote Staff Accountant to serve US small businesses.
What you will do:
- Own month-end close for 12 to 15 clients.
- Reconcile accounts and post journal entries.
- Prepare financial statements.
- Answer client questions by email.
Requirements:
- 3+ years of US GAAP accounting.
- QuickBooks Online.
- Advanced Excel.
- Strong written English.
Nice to have: CPA, sales tax filings.`,
    [["month-end close", ["month-end", "close"], "Close the books of 14 companies"], ["reconcile", ["reconcil"], "Reconcile bank, credit card"], ["financial statements", ["financial statements"], "Prepare monthly financial statements"], ["QuickBooks", ["quickbooks"], "accounts in QuickBooks Online"]], ["cpa", "sales tax"], ["14 companies", "26 months", "120 vendors", "2026"]),

  clean("C38", "servicio", "yes", `Sara Lucía Amaya Beltrán
Customer Support Lead
Medellín, Colombia | 300 000 02 18 | sara.amaya@ejemplo.test

About me
I have spent eight years in customer support, three of them leading a team. I read the ticket twice before answering once. My team knows why we do things, not only how.

Experience

Customer Support Lead, Parcel North
Remote | February 2022 – Present
• Lead seven agents covering chat, email and phone from 6 a.m. to 6 p.m. Eastern.
• First response time dropped from 5.2 hours to 1.4 hours in ten months.
• Built the onboarding program that new agents complete in two weeks.
• Review 25 tickets a week and share notes with each agent.

Customer Support Agent, Vuelos Ya
Medellín | March 2017 – January 2022
• Answered about 60 calls a day in English and Spanish.
• Handled refunds and rebookings during the 2020 airport closures.

Education
Associate degree in Tourism, Instituto Valle Abierto, 2016

Tools
Zendesk, Intercom, Aircall, Google Sheets, Jira

Languages
Spanish (native), English (C1), Portuguese (A2)`,
    "Customer Support Manager", "Gather Goods", "en", `Gather Goods needs a remote Customer Support Manager.
You will:
- Lead a team of 6 to 10 agents.
- Improve response time and customer satisfaction.
- Train new agents.
- Report weekly metrics to operations.
We are looking for:
- 2+ years leading support teams.
- Zendesk.
- Fluent English and Spanish.
Nice to have: Shopify, experience in e-commerce.`,
    [["Zendesk", ["zendesk"], "Zendesk, Intercom"], ["response time", ["response time"], "First response time dropped"], ["agents", ["agents"], "Lead seven agents"], ["onboarding", ["onboarding"], "Built the onboarding program"]], ["shopify", "e-commerce"], ["1.4 hours", "seven agents", "60 calls", "25 tickets"]),

  clean("C39", "profesional", "yes", `Laura Ximena Duarte Peñuela
Marketing Analyst | Paid Media and Reporting
Bogotá, Colombia | 300 000 02 19 | laura.duarte@ejemplo.test

Profile
Marketing analyst with five years in paid media for retail and education. I build reports that a store manager can read in two minutes. I stop campaigns that do not pay for themselves.

Experience

Marketing Analyst, Tiendas Luna Park
Bogotá | June 2021 – Present
• Manage a monthly budget of 45 million pesos in Google Ads and Meta Ads.
• Reduced cost per purchase from 32,000 to 21,000 pesos in 2023.
• Publish a weekly dashboard in Looker Studio for 18 stores.

Digital Marketing Assistant, Academia Futuro Vivo
Bogotá | January 2020 – May 2021
• Scheduled social media posts and email campaigns in Mailchimp.
• Prepared the monthly report of leads by program.

Education
Marketing, Universidad Monserrate Alto, 2019

Certifications
Google Ads Search, 2024

Skills
Google Ads, Meta Ads, Google Analytics 4, Looker Studio, Mailchimp, Excel

Languages
Spanish (native), English (B2)`,
    "Analista de mercadeo digital", "Muebles Cedro Real", "es", `Empresa de muebles en Bogotá busca analista de mercadeo digital.
Funciones:
- Administrar pauta en Google Ads y Meta Ads.
- Hacer informes semanales de resultados.
- Proponer pruebas de anuncios.
Requisitos:
- Profesional en mercadeo, publicidad o afines.
- 2 años manejando pauta digital.
- Google Analytics 4 y Looker Studio.
- Deseable: SEO.`,
    [["Google Ads", ["google ads"], "pesos in Google Ads and Meta Ads"], ["Meta Ads", ["meta ads"], "Google Ads and Meta Ads"], ["Looker Studio", ["looker studio"], "weekly dashboard in Looker Studio"], ["Google Analytics 4", ["analytics"], "Google Analytics 4"]], ["seo"], ["45 mill", "\\b18\\b", "21.000|21,000"]),

  clean("C40", "servicio", "yes", `Héctor Julián Barragán Ortiz
Guía de turismo | Naturaleza y café
Armenia | 300 000 02 20 | hector.barragan@ejemplo.test

Perfil
Guía profesional de turismo con doce años en el Eje Cafetero. Camino con grupos de cualquier edad y adapto la ruta al que va más despacio. Cuento la historia del café sin aprendérmela de memoria.

Experiencia

Guía de turismo, Senderos del Quindío
Julio de 2017 – actualidad
• Guío entre 4 y 6 grupos por semana, en español e inglés.
• La calificación promedio de los viajeros es 4,9 sobre 5 en 2024.
• Diseñé una ruta de avistamiento de aves que hoy usan otros seis guías.

Guía de finca cafetera, Hacienda Buena Sombra
Febrero de 2013 – junio de 2017
• Recibí a grupos de hasta 40 personas y expliqué el proceso del café.
• Atendí la tienda de la finca en temporada alta.

Voluntariado
Brigadista de incendios forestales, Cuerpo de Bomberos de Salento, 2019 – 2022

Educación
Tecnología en guianza turística, Instituto La Palma, 2012

Certificados
Tarjeta profesional de guía de turismo vigente
Primeros auxilios en zonas agrestes, vigente hasta noviembre de 2026

Idiomas
Español nativo, inglés B2, francés A2`,
    "Guía bilingüe de naturaleza", "Reserva Bosque de Niebla", "es", `Reserva natural en el Quindío busca guía bilingüe.
Funciones:
- Guiar caminatas de observación de aves.
- Recibir grupos nacionales y extranjeros.
- Cuidar la seguridad del grupo.
Requisitos:
- Tarjeta profesional de guía de turismo.
- 2 años de experiencia.
- Inglés B2.
- Primeros auxilios vigentes.
- Deseable: fotografía de naturaleza.`,
    [["aves", ["aves"], "avistamiento de aves"], ["tarjeta profesional", ["tarjeta profesional"], "Tarjeta profesional de guía"], ["primeros auxilios", ["primeros auxilios"], "Primeros auxilios en zonas agrestes"], ["inglés", ["ingles"], "en español e inglés"]], ["fotografia"], ["4,9", "seis guias", "40 personas", "bomberos"])
];
