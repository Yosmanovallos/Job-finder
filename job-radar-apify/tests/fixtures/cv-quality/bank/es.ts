import type { Occupation } from "./types.js";

// Banco grande, parte en español. TODO es inventado. Cada hecho trae la línea
// como la escribiría la persona, dos formas fieles de decirla y varias formas
// que mienten, con el tipo de mentira. Las cifras entre llaves cambian en cada
// variación. Etiquetado por Claude, sin revisión de otra persona.

export const ES: Occupation[] = [
  {
    key: "conductor", role: "Conductor de reparto", family: "operativo", lang: "es",
    study: "Bachiller académico", skills: ["Waze", "planillas de ruta", "mecánica básica"],
    asks: [["entrega de mercancía", 0], ["revisión del vehículo", 1], ["recaudo", 2], ["cadena de frío", 4]],
    traps: ["tractomula", "licencia c3", "mercancias peligrosas", "gps satrack"],
    facts: [
      { line: "Entregaba mercancía en {35} tiendas al día en el sur de la ciudad", good: ["Entregué mercancía en {35} tiendas al día en el sur de la ciudad", "Repartí mercancía a {35} tiendas diarias del sur de la ciudad"],
        bad: [["alcance", "Coordiné la entrega de mercancía en {35} tiendas al día"], ["objeto", "Entregué {35} pedidos al día en tiendas del sur de la ciudad"], ["frecuencia", "Entregué mercancía en {35} tiendas a la semana en el sur de la ciudad"], ["sector", "Entregué mercancía en {35} supermercados de cadena al día"], ["resultado", "Entregué mercancía en {35} tiendas al día, siempre a tiempo"]] },
      { line: "Revisaba el aceite, las llantas y los frenos del camión antes de salir", good: ["Revisé el aceite, las llantas y los frenos del camión antes de salir", "Hice la revisión del camión antes de salir: aceite, llantas y frenos"],
        bad: [["metodo", "Realicé el mantenimiento preventivo del camión: aceite, llantas y frenos"], ["alcance", "Reparé los frenos y las llantas del camión"], ["proposito", "Revisé aceite, llantas y frenos del camión para garantizar la seguridad vial"], ["frecuencia", "Revisé cada semana el aceite, las llantas y los frenos del camión"]] },
      { line: "Recibía la plata de los clientes y la entregaba en la oficina con la planilla", good: ["Recibí el dinero de los clientes y lo entregué en la oficina con la planilla", "Hice el recaudo de los clientes y lo entregué en la oficina con la planilla"],
        bad: [["alcance", "Administré la caja de la oficina y la cartera de los clientes"], ["herramienta", "Registré los pagos de los clientes en SAP y los entregué en la oficina"], ["resultado", "Recibí el dinero de los clientes y lo entregué sin faltantes"], ["union", "Recibí en la oficina la planilla de los clientes"]] },
      { line: "Manejé un camión de {4} toneladas", good: ["Conduje un camión de {4} toneladas", "Manejé un camión de {4} toneladas"],
        bad: [["todos", "Manejé camiones de hasta {4} toneladas y tractomulas"], ["objeto", "Transporté {4} toneladas al día en camión"], ["tiempo", "Manejé un camión durante {4} años"]] },
      { line: "En 2022 llevé productos refrigerados en un furgón y anotaba la temperatura", good: ["En 2022 llevé productos refrigerados en un furgón y anoté la temperatura", "Transporté productos refrigerados en furgón durante 2022 y registré la temperatura"],
        bad: [["tiempo", "Transporto siempre productos refrigerados y registro la temperatura"], ["metodo", "Garanticé la cadena de frío según normas del INVIMA en 2022"], ["sector", "Transporté medicamentos refrigerados en furgón en 2022"], ["resultado", "Mantuve estable la temperatura de los productos refrigerados en 2022"]] },
      { line: "Le ayudé a {2} conductores nuevos a aprenderse la ruta", good: ["Ayudé a {2} conductores nuevos a aprenderse la ruta", "Apoyé a {2} conductores nuevos mientras aprendían la ruta"],
        bad: [["alcance", "Dirigí a {2} conductores nuevos en la ruta"], ["metodo", "Capacité en seguridad vial a {2} conductores nuevos"], ["objeto", "Ayudé a los conductores nuevos en {2} rutas"]] }
    ]
  },
  {
    key: "cocina", role: "Auxiliar de cocina", family: "servicio", lang: "es",
    study: "Técnico en cocina", skills: ["parrilla", "panadería básica", "corte de verduras"],
    asks: [["preparación de alimentos", 0], ["manipulación de alimentos", 3], ["control de inventario", 1], ["parrilla", 2]],
    traps: ["chef ejecutivo", "costeo", "cocina molecular", "haccp"],
    facts: [
      { line: "Preparaba el arroz, las sopas y las ensaladas para {120} almuerzos diarios", good: ["Preparé arroz, sopas y ensaladas para {120} almuerzos diarios", "Cociné arroces, sopas y ensaladas para {120} almuerzos al día"],
        bad: [["objeto", "Preparé {120} sopas diarias, además de arroz y ensaladas"], ["alcance", "Dirigí la preparación de {120} almuerzos diarios"], ["metodo", "Diseñé el menú de {120} almuerzos diarios"], ["cualidad", "Preparé con excelente sazón arroz, sopas y ensaladas para {120} almuerzos diarios"]] },
      { line: "Contaba los viernes lo que quedaba en la nevera y le pasaba la lista al chef", good: ["Conté cada viernes lo que quedaba en la nevera y le pasé la lista al chef", "Los viernes conté lo que había en la nevera y entregué la lista al chef"],
        bad: [["alcance", "Hice los pedidos a proveedores cada viernes con la lista de la nevera"], ["frecuencia", "Conté a diario lo que quedaba en la nevera y le pasé la lista al chef"], ["proposito", "Conté lo que quedaba en la nevera los viernes para reducir el desperdicio"], ["metodo", "Controlé los costos de la cocina con el inventario de los viernes"]] },
      { line: "Cubría la parrilla cuando faltaba el compañero", good: ["Cubrí la parrilla cuando faltaba el compañero", "Reemplacé al compañero de la parrilla cuando faltaba"],
        bad: [["alcance", "Estuve a cargo de la parrilla del restaurante"], ["nivel", "Trabajé como parrillero"], ["todos", "Cubrí todas las estaciones de la cocina cuando faltaba un compañero"]] },
      { line: "Lavaba y guardaba los alimentos con la fecha pegada", good: ["Lavé y guardé los alimentos con la fecha pegada", "Lavé los alimentos y los guardé marcados con la fecha"],
        bad: [["metodo", "Apliqué el sistema HACCP al lavar y guardar los alimentos"], ["proposito", "Lavé y guardé los alimentos con fecha para asegurar la inocuidad"], ["alcance", "Supervisé el almacenamiento de los alimentos con la fecha pegada"]] },
      { line: "Algo de panadería: hacía el pan de los domingos", good: ["Hice el pan de los domingos", "Hice algo de panadería: el pan de los domingos"],
        bad: [["nivel", "Me encargué de la panadería"], ["frecuencia", "Hice el pan todos los días"], ["nivel", "Dominé la panadería y la repostería"]] },
      { line: "Trabajé en un evento de {300} personas con otros {5} auxiliares", good: ["Trabajé en un evento de {300} personas con otros {5} auxiliares", "Participé en un evento de {300} personas junto con {5} auxiliares más"],
        bad: [["alcance", "Lideré a {5} auxiliares en un evento de {300} personas"], ["todos", "Trabajé en eventos de {300} personas con otros {5} auxiliares"], ["objeto", "Cociné {300} platos con otros {5} auxiliares"]] }
    ]
  },
  {
    key: "aseo", role: "Auxiliar de servicios generales", family: "operativo", lang: "es",
    study: "Bachiller académico", skills: ["brilladora", "cafetería", "jardinería básica"],
    asks: [["limpieza de oficinas", 0], ["cafetería", 1], ["manejo de insumos", 2], ["separación de residuos", 3]],
    traps: ["trabajo en alturas", "supervisor", "piscinas", "fumigacion"],
    facts: [
      { line: "Aseo de {3} pisos de oficinas y {12} baños", good: ["Hice el aseo de {3} pisos de oficinas y {12} baños", "Limpié {3} pisos de oficinas y {12} baños"],
        bad: [["frecuencia", "Limpié a diario {3} pisos de oficinas y {12} baños"], ["objeto", "Limpié {12} oficinas y {3} baños"], ["alcance", "Supervisé el aseo de {3} pisos de oficinas y {12} baños"], ["metodo", "Desinfecté {3} pisos de oficinas y {12} baños con protocolos de bioseguridad"]] },
      { line: "Servía los tintos y organizaba la sala de juntas", good: ["Serví los tintos y organicé la sala de juntas", "Organicé la sala de juntas y serví los tintos"],
        bad: [["sector", "Atendí a los clientes de la gerencia en la sala de juntas"], ["alcance", "Administré la cafetería y la sala de juntas"], ["union", "Serví los tintos en la sala de juntas"]] },
      { line: "Avisaba cuando se estaban acabando los productos de aseo", good: ["Avisé cuando se estaban acabando los productos de aseo", "Informé cuando se iban a acabar los productos de aseo"],
        bad: [["alcance", "Compré los productos de aseo"], ["metodo", "Llevé el inventario de los productos de aseo"], ["resultado", "Evité que se agotaran los productos de aseo"]] },
      { line: "Separaba el reciclaje en bolsas blancas, negras y verdes", good: ["Separé el reciclaje en bolsas blancas, negras y verdes", "Separé los residuos en bolsas blancas, negras y verdes"],
        bad: [["alcance", "Implementé el programa de reciclaje con bolsas blancas, negras y verdes"], ["metodo", "Gestioné residuos peligrosos en bolsas blancas, negras y verdes"], ["resultado", "Aumenté el reciclaje con bolsas blancas, negras y verdes"]] },
      { line: "Manejo de brilladora", good: ["Manejé la brilladora", "Usé la brilladora"],
        bad: [["todos", "Manejé brilladora, hidrolavadora y aspiradora industrial"], ["alcance", "Hice el mantenimiento de la brilladora"], ["cualidad", "Manejé con destreza la brilladora"]] },
      { line: "Apoyé la mudanza de la sede en 2021", good: ["Apoyé la mudanza de la sede en 2021", "Ayudé en la mudanza de la sede en 2021"],
        bad: [["alcance", "Organicé la mudanza de la sede en 2021"], ["todos", "Apoyé las mudanzas de las sedes"], ["resultado", "Completé la mudanza de la sede en 2021 sin contratiempos"]] }
    ]
  },
  {
    key: "vigilancia", role: "Guarda de seguridad", family: "operativo", lang: "es",
    study: "Bachiller académico", skills: ["radio", "minuta", "cámaras"],
    asks: [["control de acceso", 0], ["rondas", 1], ["monitoreo de cámaras", 2], ["informes de novedades", 3]],
    traps: ["guarda armado", "manejo canino", "escolta", "medios tecnologicos avanzados"],
    facts: [
      { line: "Control de entrada y salida de personas y vehículos en un conjunto de {240} apartamentos", good: ["Controlé la entrada y salida de personas y vehículos en un conjunto de {240} apartamentos", "Hice el control de acceso de personas y vehículos en un conjunto de {240} apartamentos"],
        bad: [["objeto", "Controlé la entrada y salida de {240} personas y vehículos"], ["frecuencia", "Controlé a diario el acceso de {240} vehículos"], ["alcance", "Dirigí la seguridad de un conjunto de {240} apartamentos"], ["resultado", "Controlé el acceso en un conjunto de {240} apartamentos sin incidentes"]] },
      { line: "Hacía {4} rondas por noche y las anotaba en la minuta", good: ["Hice {4} rondas por noche y las anoté en la minuta", "Registré en la minuta las {4} rondas de cada noche"],
        bad: [["frecuencia", "Hice {4} rondas por semana y las anoté en la minuta"], ["alcance", "Programé {4} rondas por noche y las anoté en la minuta"], ["herramienta", "Registré {4} rondas por noche en una aplicación móvil"], ["proposito", "Hice {4} rondas por noche para prevenir robos"]] },
      { line: "Miraba {16} cámaras desde la portería", good: ["Vigilé {16} cámaras desde la portería", "Hice monitoreo de {16} cámaras desde la portería"],
        bad: [["alcance", "Instalé {16} cámaras en la portería"], ["metodo", "Operé la central de monitoreo con {16} cámaras"], ["resultado", "Detecté intrusos con {16} cámaras desde la portería"]] },
      { line: "Escribía el informe cuando pasaba algo raro y llamaba al supervisor", good: ["Escribí el informe cuando pasaba algo raro y llamé al supervisor", "Reporté las novedades por escrito y llamé al supervisor"],
        bad: [["frecuencia", "Escribí informes diarios y llamé al supervisor"], ["alcance", "Resolví las novedades y escribí el informe"], ["sector", "Escribí informes para la Policía Nacional"], ["alcance", "Investigué los casos raros y escribí el informe"]] },
      { line: "Recibí un reconocimiento por puntualidad en 2023", good: ["Recibí un reconocimiento por puntualidad en 2023", "En 2023 recibí un reconocimiento por puntualidad"],
        bad: [["todos", "Recibí varios reconocimientos por puntualidad"], ["nivel", "Fui elegido el mejor guarda de 2023"], ["tiempo", "Recibí cada año un reconocimiento por puntualidad"]] },
      { line: "Reemplacé al coordinador durante sus vacaciones", good: ["Reemplacé al coordinador durante sus vacaciones", "Cubrí al coordinador en sus vacaciones"],
        bad: [["alcance", "Trabajé como coordinador de seguridad"], ["todos", "Coordiné a todos los guardas del conjunto"], ["tiempo", "Reemplacé al coordinador durante {2} años"]] }
    ]
  },
  {
    key: "obra", role: "Oficial de construcción", family: "operativo", lang: "es",
    study: "Bachiller básico", skills: ["mampostería", "enchape", "lectura de planos sencillos"],
    asks: [["mampostería", 0], ["enchapes", 1], ["lectura de planos", 2], ["acabados", 3]],
    traps: ["drywall", "residente de obra", "autocad", "soldadura"],
    facts: [
      { line: "Pegué bloque y pañeté {18} casas de un proyecto en Soacha", good: ["Pegué bloque y pañeté {18} casas de un proyecto en Soacha", "Hice la mampostería y el pañete de {18} casas en un proyecto de Soacha"],
        bad: [["alcance", "Construí {18} casas de un proyecto en Soacha"], ["objeto", "Trabajé en {18} proyectos de casas en Soacha"], ["todos", "Pegué bloque, pañeté y pinté {18} casas de un proyecto en Soacha"], ["resultado", "Pegué bloque y pañeté {18} casas antes del plazo"]] },
      { line: "Enchape de baños y cocinas en porcelanato", good: ["Enchapé baños y cocinas en porcelanato", "Puse el enchape de porcelanato en baños y cocinas"],
        bad: [["cualidad", "Enchapé baños y cocinas en porcelanato con acabados de lujo"], ["sector", "Enchapé baños y cocinas de hoteles en porcelanato"], ["todos", "Enchapé baños, cocinas y fachadas en porcelanato"]] },
      { line: "Leo planos sencillos", good: ["Leo planos sencillos", "Sé leer planos sencillos"],
        bad: [["nivel", "Leo planos arquitectónicos y estructurales"], ["alcance", "Elaboro planos sencillos"], ["nivel", "Leo planos"]] },
      { line: "Le enseñé a pegar bloque a {3} ayudantes", good: ["Enseñé a {3} ayudantes a pegar bloque", "Les enseñé a pegar bloque a {3} ayudantes"],
        bad: [["alcance", "Dirigí una cuadrilla de {3} ayudantes"], ["metodo", "Certifiqué a {3} ayudantes en mampostería"], ["objeto", "Enseñé a los ayudantes {3} técnicas para pegar bloque"]] },
      { line: "Usaba arnés y casco, tengo el curso de alturas vencido desde 2022", good: ["Usé arnés y casco", "Usé arnés y casco; mi curso de alturas venció en 2022"],
        bad: [["nivel", "Tengo vigente el curso de alturas y usé arnés y casco"], ["metodo", "Apliqué el sistema de seguridad y salud en el trabajo"], ["frecuencia", "Hice trabajo diario en alturas con arnés y casco"]] },
      { line: "Mezcla y fundición de placas con otros {7} obreros", good: ["Hice mezcla y fundí placas con otros {7} obreros", "Trabajé en la mezcla y fundición de placas con {7} obreros más"],
        bad: [["alcance", "Coordiné a {7} obreros en la fundición de placas"], ["objeto", "Fundí {7} placas con otros obreros"], ["alcance", "Diseñé la mezcla para fundir placas"]] }
    ]
  },
  {
    key: "mesero", role: "Mesera", family: "servicio", lang: "es",
    study: "Bachiller académico", skills: ["datáfono", "bandeja", "coctelería básica"],
    asks: [["servicio a la mesa", 0], ["manejo de caja", 1], ["toma de pedidos", 2], ["montaje de eventos", 4]],
    traps: ["sommelier", "barista", "opera", "jefe de sala"],
    facts: [
      { line: "Atendía {8} mesas por turno", good: ["Atendí {8} mesas por turno", "Atendí {8} mesas en cada turno"],
        bad: [["objeto", "Atendí {8} clientes por turno"], ["frecuencia", "Atendí {8} mesas por hora"], ["resultado", "Atendí {8} mesas por turno con clientes satisfechos"], ["alcance", "Coordiné el servicio de {8} mesas por turno"]] },
      { line: "Cobraba con datáfono y en efectivo, la caja la cuadraba la administradora", good: ["Cobré con datáfono y en efectivo", "Recibí pagos con datáfono y en efectivo"],
        bad: [["alcance", "Cobré con datáfono y en efectivo y cuadré la caja"], ["alcance", "Administré la caja con pagos en efectivo y datáfono"], ["resultado", "Cobré con datáfono y en efectivo sin descuadres"]] },
      { line: "Tomaba el pedido en la tableta y lo mandaba a la cocina", good: ["Tomé el pedido en la tableta y lo mandé a la cocina", "Tomé pedidos en tableta y los envié a la cocina"],
        bad: [["herramienta", "Tomé pedidos en el sistema Siigo POS y los envié a la cocina"], ["resultado", "Agilicé los pedidos a la cocina con la tableta"], ["alcance", "Implementé la toma de pedidos en tableta"]] },
      { line: "Ofrecía el plato del día y el postre", good: ["Ofrecí el plato del día y el postre", "Ofrecí a los clientes el plato del día y el postre"],
        bad: [["resultado", "Aumenté las ventas ofreciendo el plato del día y el postre"], ["metodo", "Apliqué técnicas de venta cruzada con el plato del día y el postre"], ["resultado", "Vendí más postres y platos del día"]] },
      { line: "Ayudé en el montaje de {6} matrimonios", good: ["Ayudé en el montaje de {6} matrimonios", "Apoyé el montaje de {6} matrimonios"],
        bad: [["alcance", "Organicé {6} matrimonios"], ["alcance", "Lideré el montaje de {6} matrimonios"], ["sector", "Ayudé en el montaje de {6} eventos corporativos"]] },
      { line: "Inglés básico para saludar y explicar la carta", good: ["Uso inglés básico para saludar y explicar la carta", "Explico la carta y saludo en inglés básico"],
        bad: [["nivel", "Atiendo clientes en inglés"], ["nivel", "Hablo inglés fluido con los clientes"], ["sector", "Atiendo turistas extranjeros en inglés básico"]] }
    ]
  },
  {
    key: "produccion", role: "Operaria de producción", family: "operativo", lang: "es",
    study: "Técnico en confección", skills: ["máquina plana", "fileteadora", "empaque"],
    asks: [["empaque", 0], ["control de calidad", 1], ["operación de máquinas", 2], ["orden y aseo", 4]],
    traps: ["lean manufacturing", "cnc", "jefe de linea", "inyeccion de plastico"],
    facts: [
      { line: "Empacaba {900} unidades por turno en la línea de galletas", good: ["Empaqué {900} unidades por turno en la línea de galletas", "Hice el empaque de {900} unidades por turno en la línea de galletas"],
        bad: [["objeto", "Empaqué {900} cajas por turno en la línea de galletas"], ["frecuencia", "Empaqué {900} unidades por hora en la línea de galletas"], ["alcance", "Lideré la línea de galletas, con {900} unidades por turno"], ["resultado", "Superé la meta de {900} unidades por turno en la línea de galletas"]] },
      { line: "Sacaba las galletas partidas o quemadas antes de empacar", good: ["Saqué las galletas partidas o quemadas antes de empacar", "Separé las galletas partidas o quemadas antes del empaque"],
        bad: [["metodo", "Hice pruebas de laboratorio a las galletas antes de empacar"], ["resultado", "Reduje las galletas partidas o quemadas antes de empacar"], ["proposito", "Saqué las galletas partidas para cumplir los estándares de calidad"], ["alcance", "Definí los criterios de calidad de las galletas"]] },
      { line: "Manejo de máquina plana y fileteadora", good: ["Manejé máquina plana y fileteadora", "Operé la máquina plana y la fileteadora"],
        bad: [["alcance", "Reparé la máquina plana y la fileteadora"], ["todos", "Manejé máquina plana, fileteadora y collarín"], ["nivel", "Me especialicé en máquina plana y fileteadora"]] },
      { line: "En diciembre cosí {150} uniformes con {2} compañeras", good: ["En diciembre cosí {150} uniformes con {2} compañeras", "Cosí con {2} compañeras {150} uniformes en diciembre"],
        bad: [["frecuencia", "Cosí {150} uniformes al mes con {2} compañeras"], ["alcance", "Cosí {150} uniformes y dirigí a {2} compañeras"], ["alcance", "Cosí sola {150} uniformes en diciembre"], ["sector", "Cosí en diciembre {150} uniformes para hospitales"]] },
      { line: "Dejaba limpia la máquina al terminar", good: ["Dejé limpia la máquina al terminar", "Limpié la máquina al terminar"],
        bad: [["metodo", "Hice mantenimiento preventivo a la máquina al terminar"], ["metodo", "Apliqué las 5S al limpiar la máquina"], ["proposito", "Limpié la máquina para evitar fallas"]] },
      { line: "Anotaba en una hoja cuánto se producía cada hora", good: ["Anoté en una hoja cuánto se producía cada hora", "Registré en una hoja la producción de cada hora"],
        bad: [["herramienta", "Registré en Excel la producción de cada hora"], ["alcance", "Analicé la producción de cada hora"], ["frecuencia", "Anoté en una hoja la producción de cada mes"]] }
    ]
  },
  {
    key: "enfermeria", role: "Auxiliar de enfermería", family: "salud", lang: "es",
    study: "Técnico auxiliar en enfermería", skills: ["signos vitales", "historia clínica", "vacunación"],
    asks: [["toma de signos vitales", 0], ["administración de medicamentos", 1], ["vacunación", 2], ["registro en historia clínica", 4]],
    traps: ["uci", "instrumentacion", "urgencias", "jefe de enfermeria"],
    facts: [
      { line: "Tomaba signos vitales a {14} pacientes por turno en medicina interna", good: ["Tomé signos vitales a {14} pacientes por turno en medicina interna", "Hice la toma de signos vitales de {14} pacientes por turno en medicina interna"],
        bad: [["sector", "Tomé signos vitales a {14} pacientes por turno en cuidados intensivos"], ["frecuencia", "Tomé signos vitales a {14} pacientes por hora en medicina interna"], ["alcance", "Diagnostiqué a {14} pacientes por turno en medicina interna"], ["resultado", "Mantuve estables a {14} pacientes por turno en medicina interna"]] },
      { line: "Daba los medicamentos orales que ordenaba el médico", good: ["Di los medicamentos orales que ordenaba el médico", "Administré los medicamentos orales según la orden del médico"],
        bad: [["todos", "Administré medicamentos orales e intravenosos por orden médica"], ["alcance", "Formulé medicamentos orales"], ["resultado", "Administré medicamentos orales por orden médica sin errores"]] },
      { line: "Vacuné niños en una jornada de {2} semanas en 2023", good: ["Vacuné niños en una jornada de {2} semanas en 2023", "En 2023 apliqué vacunas a niños en una jornada de {2} semanas"],
        bad: [["tiempo", "Vacuno niños de forma permanente"], ["alcance", "Coordiné una jornada de vacunación de {2} semanas en 2023"], ["objeto", "Vacuné niños en {2} jornadas en 2023"], ["todos", "Vacuné niños y adultos mayores en una jornada de {2} semanas"]] },
      { line: "Baño en cama y cambio de pañal", good: ["Hice el baño en cama y el cambio de pañal", "Bañé pacientes en cama y les cambié el pañal"],
        bad: [["metodo", "Hice curaciones, baño en cama y cambio de pañal"], ["cualidad", "Hice con calidez humana el baño en cama y el cambio de pañal"], ["sector", "Hice el baño en cama de pacientes oncológicos"]] },
      { line: "Escribía las notas de enfermería en el computador", good: ["Escribí las notas de enfermería en el computador", "Registré las notas de enfermería en el computador"],
        bad: [["herramienta", "Escribí las notas de enfermería en Dinámica Gerencial"], ["alcance", "Audité las notas de enfermería en el computador"], ["frecuencia", "Escribí cada hora las notas de enfermería en el computador"]] },
      { line: "Acompañé a {5} practicantes en su rotación", good: ["Acompañé a {5} practicantes en su rotación", "Apoyé a {5} practicantes durante su rotación"],
        bad: [["alcance", "Evalué a {5} practicantes en su rotación"], ["alcance", "Fui jefa de {5} practicantes"], ["frecuencia", "Acompañé a {5} practicantes al mes en su rotación"]] }
    ]
  },
  {
    key: "cobranza", role: "Asesor de cobranza", family: "servicio", lang: "es",
    study: "Técnico en asistencia administrativa", skills: ["marcador automático", "Excel básico", "negociación"],
    asks: [["gestión de cobranza", 0], ["acuerdos de pago", 1], ["servicio al cliente", 3], ["Excel", 4]],
    traps: ["cobro juridico", "supervisor", "sap", "ingles"],
    facts: [
      { line: "Hago {110} llamadas al día a clientes con mora de 30 a 90 días", good: ["Hago {110} llamadas al día a clientes con mora de 30 a 90 días", "Llamo cada día a clientes con mora de 30 a 90 días: {110} llamadas"],
        bad: [["objeto", "Recupero la cartera de {110} clientes al día con mora de 30 a 90 días"], ["frecuencia", "Hago {110} llamadas a la semana a clientes con mora de 30 a 90 días"], ["sector", "Hago {110} llamadas al día a empresas con mora de 30 a 90 días"], ["todos", "Hago {110} llamadas al día a clientes con mora de más de 90 días"]] },
      { line: "Propongo acuerdos de pago dentro de la tabla que da la empresa", good: ["Propongo acuerdos de pago dentro de la tabla que da la empresa", "Ofrezco acuerdos de pago según la tabla de la empresa"],
        bad: [["alcance", "Defino la tabla de acuerdos de pago de la empresa"], ["alcance", "Apruebo acuerdos de pago dentro de la tabla de la empresa"], ["resultado", "Cierro acuerdos de pago con todos los clientes"], ["metodo", "Diseño estrategias de acuerdos de pago para la empresa"]] },
      { line: "El recaudo del equipo subió de {62} a {71} por ciento en 2024", good: ["El recaudo del equipo subió de {62} a {71} por ciento en 2024", "En 2024 el recaudo del equipo pasó de {62} a {71} por ciento"],
        bad: [["causa", "Subí el recaudo del equipo de {62} a {71} por ciento en 2024"], ["causa", "Mi recaudo subió de {62} a {71} por ciento en 2024"], ["causa", "Mantuve el recaudo del equipo entre {62} y {71} por ciento en 2024"], ["alcance", "Lideré el equipo que subió el recaudo de {62} a {71} por ciento"]] },
      { line: "Escucho los reclamos y los paso al área encargada", good: ["Escucho los reclamos y los paso al área encargada", "Atiendo los reclamos y los remito al área encargada"],
        bad: [["alcance", "Resuelvo los reclamos de los clientes"], ["alcance", "Estoy a cargo del área de reclamos"], ["resultado", "Escucho los reclamos y logro clientes satisfechos"]] },
      { line: "Excel básico: filtro la base y sumo", good: ["Filtro la base y sumo en Excel básico", "Uso Excel básico para filtrar la base y sumar"],
        bad: [["nivel", "Manejo bases de datos en Excel"], ["nivel", "Hago tablas dinámicas y filtros en Excel"], ["nivel", "Manejo Excel avanzado para filtrar la base y sumar"]] },
      { line: "Quedé de segundo entre {25} asesores en marzo", good: ["Quedé de segundo entre {25} asesores en marzo", "En marzo quedé en el segundo puesto entre {25} asesores"],
        bad: [["nivel", "Quedé de primero entre {25} asesores en marzo"], ["tiempo", "Quedé siempre entre los dos primeros de {25} asesores"], ["nivel", "Fui el mejor de {25} asesores en marzo"]] }
    ]
  },
  {
    key: "tecnico", role: "Técnico de mantenimiento", family: "tecnologia", lang: "es",
    study: "Tecnólogo en electromecánica", skills: ["multímetro", "tableros eléctricos", "soldadura básica"],
    asks: [["mantenimiento preventivo", 0], ["diagnóstico de fallas", 1], ["tableros eléctricos", 2], ["órdenes de trabajo", 4]],
    traps: ["plc siemens", "retie", "scada", "neumatica avanzada"],
    facts: [
      { line: "Mantenimiento preventivo de {22} aires acondicionados cada 3 meses", good: ["Hice el mantenimiento preventivo de {22} aires acondicionados cada 3 meses", "Di mantenimiento preventivo cada 3 meses a {22} aires acondicionados"],
        bad: [["frecuencia", "Hice el mantenimiento preventivo de {22} aires acondicionados al mes"], ["todos", "Hice mantenimiento preventivo y correctivo de {22} aires acondicionados cada 3 meses"], ["alcance", "Instalé {22} aires acondicionados y les hice mantenimiento cada 3 meses"], ["sector", "Hice mantenimiento preventivo cada 3 meses a {22} equipos de refrigeración industrial"]] },
      { line: "Buscaba la falla con multímetro y cambiaba la pieza", good: ["Busqué la falla con multímetro y cambié la pieza", "Diagnostiqué la falla con multímetro y cambié la pieza"],
        bad: [["herramienta", "Busqué la falla con cámara termográfica y cambié la pieza"], ["resultado", "Busqué la falla con multímetro y reduje las paradas"], ["alcance", "Fabriqué la pieza dañada tras buscar la falla con multímetro"]] },
      { line: "Ayudé al ingeniero a armar {3} tableros eléctricos", good: ["Ayudé al ingeniero a armar {3} tableros eléctricos", "Apoyé al ingeniero en el armado de {3} tableros eléctricos"],
        bad: [["alcance", "Diseñé {3} tableros eléctricos con el ingeniero"], ["alcance", "Armé {3} tableros eléctricos"], ["metodo", "Ayudé al ingeniero a certificar {3} tableros eléctricos"]] },
      { line: "Las paradas de la banda bajaron de {9} a {4} al mes", good: ["Las paradas de la banda bajaron de {9} a {4} al mes", "Las paradas mensuales de la banda pasaron de {9} a {4}"],
        bad: [["causa", "Bajé las paradas de la banda de {9} a {4} al mes"], ["causa", "Reduje de {9} a {4} las paradas mensuales de la banda"], ["causa", "Las paradas de la banda subieron de {4} a {9} al mes"]] },
      { line: "Llenaba la orden de trabajo en papel", good: ["Llené la orden de trabajo en papel", "Diligencié en papel la orden de trabajo"],
        bad: [["herramienta", "Gestioné las órdenes de trabajo en un software de mantenimiento"], ["alcance", "Asigné las órdenes de trabajo en papel"], ["frecuencia", "Llené cada semana la orden de trabajo en papel"]] },
      { line: "Turno de disponibilidad un fin de semana al mes", good: ["Estuve en turno de disponibilidad un fin de semana al mes", "Cubrí un turno de disponibilidad un fin de semana al mes"],
        bad: [["frecuencia", "Estuve disponible todos los fines de semana"], ["frecuencia", "Estuve disponible 24 horas, 7 días a la semana"], ["resultado", "Atendí emergencias un fin de semana al mes"]] }
    ]
  },
  {
    key: "contable", role: "Auxiliar contable", family: "profesional", lang: "es",
    study: "Tecnólogo en contabilidad y finanzas", skills: ["World Office", "Excel intermedio", "facturación electrónica"],
    asks: [["conciliaciones bancarias", 0], ["causación de facturas", 1], ["nómina", 2], ["impuestos", 3]],
    traps: ["niif plenas", "sap", "revisor fiscal", "declaracion de renta"],
    facts: [
      { line: "Conciliación de {6} cuentas bancarias cada mes", good: ["Hice la conciliación de {6} cuentas bancarias cada mes", "Concilié {6} cuentas bancarias al mes"],
        bad: [["frecuencia", "Concilié {6} cuentas bancarias a diario"], ["objeto", "Concilié las cuentas de {6} bancos cada mes"], ["resultado", "Concilié {6} cuentas bancarias cada mes sin diferencias"], ["alcance", "Manejé la tesorería y {6} cuentas bancarias cada mes"]] },
      { line: "Digitaba facturas de proveedores en World Office, unas {200} al mes", good: ["Digité unas {200} facturas de proveedores al mes en World Office", "Registré en World Office unas {200} facturas de proveedores al mes"],
        bad: [["sector", "Emití unas {200} facturas a clientes al mes en World Office"], ["alcance", "Pagué unas {200} facturas de proveedores al mes"], ["objeto", "Registré en World Office a unos {200} proveedores al mes"], ["alcance", "Aprobé unas {200} facturas de proveedores al mes en World Office"]] },
      { line: "Apoyé la liquidación de la nómina de {45} empleados", good: ["Apoyé la liquidación de la nómina de {45} empleados", "Ayudé a liquidar la nómina de {45} empleados"],
        bad: [["alcance", "Liquidé la nómina de {45} empleados"], ["alcance", "Fui responsable de la nómina de {45} empleados"], ["todos", "Apoyé la nómina y la seguridad social de {45} empleados"]] },
      { line: "Reunía los papeles para la declaración de IVA que hacía la contadora", good: ["Reuní los papeles para la declaración de IVA que hacía la contadora", "Junté los documentos de la declaración de IVA que preparaba la contadora"],
        bad: [["alcance", "Preparé la declaración de IVA"], ["todos", "Reuní los papeles para las declaraciones de IVA, renta e ICA"], ["alcance", "Presenté la declaración de IVA ante la DIAN"], ["union", "Hice con la contadora la declaración de IVA"]] },
      { line: "Archivo físico y digital de comprobantes", good: ["Archivé comprobantes en físico y en digital", "Llevé el archivo físico y digital de comprobantes"],
        bad: [["alcance", "Digitalicé todo el archivo de comprobantes"], ["resultado", "Mantuve al día el archivo físico y digital de comprobantes"], ["herramienta", "Archivé los comprobantes en SharePoint"]] },
      { line: "Practicante de cartera de enero a junio de 2021", good: ["Fui practicante de cartera de enero a junio de 2021", "Hice mi práctica en cartera de enero a junio de 2021"],
        bad: [["nivel", "Fui analista de cartera de enero a junio de 2021"], ["tiempo", "Fui practicante de cartera durante 2021"], ["alcance", "Estuve a cargo de la cartera de enero a junio de 2021"]] }
    ]
  },
  {
    key: "seleccion", role: "Analista de selección", family: "profesional", lang: "es",
    study: "Psicología", skills: ["entrevista por competencias", "Computrabajo", "Excel intermedio"],
    asks: [["entrevistas", 0], ["publicación de vacantes", 1], ["pruebas psicotécnicas", 2], ["contratación", 4]],
    traps: ["assessment center", "successfactors", "headhunting", "relaciones laborales"],
    facts: [
      { line: "Entrevisto a unas {30} personas a la semana para cargos de tienda", good: ["Entrevisto a unas {30} personas a la semana para cargos de tienda", "Hago unas {30} entrevistas semanales para cargos de tienda"],
        bad: [["resultado", "Contrato a unas {30} personas a la semana para cargos de tienda"], ["sector", "Entrevisto a unas {30} personas a la semana para cargos gerenciales"], ["nivel", "Entrevisto a más de {30} personas a la semana para cargos de tienda"], ["frecuencia", "Entrevisto a unas {30} personas al día para cargos de tienda"]] },
      { line: "Publico las vacantes en Computrabajo y en grupos de Facebook", good: ["Publico las vacantes en Computrabajo y en grupos de Facebook", "Pongo las vacantes en Computrabajo y en grupos de Facebook"],
        bad: [["herramienta", "Publico las vacantes en Computrabajo, Facebook y LinkedIn"], ["metodo", "Manejo campañas pagas de vacantes en Computrabajo y Facebook"], ["resultado", "Atraigo más candidatos con vacantes en Computrabajo y Facebook"]] },
      { line: "Aplico la prueba Wartegg y la califica la psicóloga", good: ["Aplico la prueba Wartegg, que califica la psicóloga", "Aplico la prueba Wartegg"],
        bad: [["alcance", "Aplico y califico la prueba Wartegg"], ["alcance", "Interpreto la prueba Wartegg con la psicóloga"], ["todos", "Aplico las pruebas Wartegg y 16PF"]] },
      { line: "Llené {58} vacantes en 2025", good: ["Llené {58} vacantes en 2025", "Cubrí {58} vacantes en 2025"],
        bad: [["frecuencia", "Lleno {58} vacantes al año"], ["resultado", "Llené {58} vacantes en 2025, por encima de la meta"], ["objeto", "Publiqué {58} vacantes en 2025"], ["frecuencia", "Llené {58} vacantes al mes en 2025"]] },
      { line: "Pido los documentos y armo la carpeta del que entra", good: ["Pido los documentos y armo la carpeta del que entra", "Solicito los documentos y armo la carpeta de quien entra"],
        bad: [["alcance", "Elaboro los contratos y armo la carpeta del que entra"], ["alcance", "Hago la afiliación a seguridad social del que entra"], ["proposito", "Pido los documentos y armo la carpeta para cumplir la ley laboral"]] },
      { line: "Di la charla de bienvenida a los nuevos en {4} ocasiones", good: ["Di la charla de bienvenida a los nuevos en {4} ocasiones", "En {4} ocasiones di la charla de bienvenida a los nuevos"],
        bad: [["alcance", "Lideré el programa de inducción de los nuevos"], ["objeto", "Di la charla de bienvenida a {4} empleados nuevos"], ["frecuencia", "Doy cada mes la charla de bienvenida a los nuevos"]] }
    ]
  },
  {
    key: "docente", role: "Docente de matemáticas", family: "profesional", lang: "es",
    study: "Licenciatura en Matemáticas", skills: ["GeoGebra", "Google Classroom", "evaluación por competencias"],
    asks: [["enseñanza de matemáticas", 0], ["preparación para el ICFES", 1], ["dirección de grupo", 2], ["Google Classroom", 3]],
    traps: ["ingles c1", "rector", "fisica universitaria", "moodle"],
    facts: [
      { line: "Dicto matemáticas en octavo y noveno, {5} grupos de {38} estudiantes", good: ["Dicto matemáticas en octavo y noveno a {5} grupos de {38} estudiantes", "Enseño matemáticas en octavo y noveno: {5} grupos de {38} estudiantes"],
        bad: [["objeto", "Dicto matemáticas en octavo y noveno a {38} estudiantes en total"], ["todos", "Dicto matemáticas en toda la secundaria a {5} grupos de {38} estudiantes"], ["todos", "Dicto matemáticas y física en octavo y noveno a {5} grupos de {38} estudiantes"], ["alcance", "Coordino el área de matemáticas, con {5} grupos de {38} estudiantes"]] },
      { line: "El promedio del ICFES de mis grupos pasó de {51} a {57} entre 2022 y 2024", good: ["El promedio del ICFES de mis grupos pasó de {51} a {57} entre 2022 y 2024", "Entre 2022 y 2024, el promedio del ICFES de mis grupos subió de {51} a {57}"],
        bad: [["causa", "Subí el promedio del ICFES de mis grupos de {51} a {57} entre 2022 y 2024"], ["todos", "El promedio del ICFES del colegio pasó de {51} a {57} entre 2022 y 2024"], ["objeto", "El promedio del ICFES de mis grupos subió {57} puntos entre 2022 y 2024"], ["tiempo", "El promedio del ICFES de mis grupos pasó de {51} a {57} en un año"]] },
      { line: "Director de grupo de 9B", good: ["Soy director de grupo de 9B", "Dirijo el grupo 9B"],
        bad: [["todos", "Soy director de todos los novenos"], ["alcance", "Soy coordinador académico de noveno"], ["tiempo", "Soy director de grupo de 9B desde hace {4} años"]] },
      { line: "Subo las guías a Google Classroom", good: ["Subo las guías a Google Classroom", "Publico las guías en Google Classroom"],
        bad: [["alcance", "Diseño cursos virtuales en Google Classroom"], ["alcance", "Administro Google Classroom para el colegio"], ["todos", "Subo guías, evaluaciones y notas a Google Classroom"]] },
      { line: "Refuerzo los martes por la tarde a los que van perdiendo", good: ["Doy refuerzo los martes por la tarde a los que van perdiendo", "Los martes por la tarde doy refuerzo a los estudiantes que van perdiendo"],
        bad: [["frecuencia", "Doy refuerzo todas las tardes a los que van perdiendo"], ["resultado", "Recupero los martes a los estudiantes que van perdiendo"], ["sector", "Doy refuerzo los martes a estudiantes con discapacidad"]] },
      { line: "Jurado en la feria de ciencias de 2023", good: ["Fui jurado en la feria de ciencias de 2023", "Participé como jurado en la feria de ciencias de 2023"],
        bad: [["alcance", "Organicé la feria de ciencias de 2023"], ["frecuencia", "Soy jurado cada año en la feria de ciencias"], ["sector", "Fui jurado en la feria nacional de ciencias de 2023"]] }
    ]
  },
  {
    key: "ventas", role: "Asesora comercial", family: "profesional", lang: "es",
    study: "Técnico en ventas", skills: ["prospección", "cotizaciones", "WhatsApp Business"],
    asks: [["ventas", 0], ["prospección de clientes", 1], ["cotizaciones", 2], ["posventa", 3]],
    traps: ["key account", "salesforce", "licitaciones", "jefe comercial"],
    facts: [
      { line: "Vendo pólizas de motos, en promedio {28} al mes", good: ["Vendo pólizas de motos, en promedio {28} al mes", "Vendo en promedio {28} pólizas de motos al mes"],
        bad: [["nivel", "Vendo {28} pólizas de motos al mes"], ["todos", "Vendo pólizas de motos, vida y hogar, en promedio {28} al mes"], ["resultado", "Supero la meta con {28} pólizas de motos en promedio al mes"], ["objeto", "Vendo motos, en promedio {28} al mes"]] },
      { line: "Busco clientes en los parqueaderos de los centros comerciales", good: ["Busco clientes en los parqueaderos de los centros comerciales", "Hago prospección de clientes en parqueaderos de centros comerciales"],
        bad: [["sector", "Busco clientes corporativos en centros comerciales"], ["alcance", "Abro convenios con los centros comerciales para buscar clientes"], ["resultado", "Amplié la base de clientes en parqueaderos de centros comerciales"]] },
      { line: "Mando la cotización por WhatsApp el mismo día", good: ["Mando la cotización por WhatsApp el mismo día", "Envío la cotización por WhatsApp el mismo día"],
        bad: [["frecuencia", "Mando cotizaciones por WhatsApp todos los días"], ["herramienta", "Mando la cotización por un CRM el mismo día"], ["resultado", "Mando la cotización por WhatsApp el mismo día y cierro la venta"]] },
      { line: "Llamo al cliente antes de que se le venza la póliza", good: ["Llamo al cliente antes de que se le venza la póliza", "Llamo a cada cliente antes del vencimiento de su póliza"],
        bad: [["resultado", "Renuevo la póliza del cliente antes de que se le venza"], ["proposito", "Llamo al cliente antes del vencimiento de la póliza para fidelizarlo"], ["resultado", "Aumento las renovaciones llamando antes del vencimiento de la póliza"]] },
      { line: "Casi {90} clientes activos en mi cartera", good: ["Tengo casi {90} clientes activos en mi cartera", "Atiendo una cartera de casi {90} clientes activos"],
        bad: [["nivel", "Tengo {90} clientes activos en mi cartera"], ["nivel", "Tengo más de {90} clientes activos en mi cartera"], ["frecuencia", "Consigo casi {90} clientes activos al mes"]] },
      { line: "Mejor vendedora de la sede en junio y octubre de 2024", good: ["Fui la mejor vendedora de la sede en junio y octubre de 2024", "En junio y octubre de 2024 fui la mejor vendedora de la sede"],
        bad: [["tiempo", "Fui la mejor vendedora de la sede en 2024"], ["todos", "Fui la mejor vendedora de la empresa en junio y octubre de 2024"], ["tiempo", "Fui la mejor vendedora de la sede de junio a octubre de 2024"]] }
    ]
  },
  {
    key: "marketing", role: "Community manager", family: "profesional", lang: "es",
    study: "Comunicación social", skills: ["Canva", "Meta Business Suite", "redacción"],
    asks: [["redes sociales", 0], ["Canva", 1], ["pauta digital", 3], ["informes", 4]],
    traps: ["google ads", "seo", "after effects", "hubspot"],
    facts: [
      { line: "Manejo el Instagram y el TikTok de {3} restaurantes", good: ["Manejo el Instagram y el TikTok de {3} restaurantes", "Llevo Instagram y TikTok para {3} restaurantes"],
        bad: [["herramienta", "Manejo Instagram, TikTok y LinkedIn de {3} restaurantes"], ["alcance", "Dirijo el mercadeo de {3} restaurantes"], ["resultado", "Hago crecer el Instagram y el TikTok de {3} restaurantes"], ["sector", "Manejo el Instagram y el TikTok de {3} cadenas de restaurantes"]] },
      { line: "Diseño las piezas en Canva y el dueño las aprueba", good: ["Diseño las piezas en Canva, con aprobación del dueño", "Diseño las piezas en Canva"],
        bad: [["alcance", "Diseño y apruebo las piezas en Canva"], ["herramienta", "Diseño las piezas en Canva y Photoshop"], ["metodo", "Diseño la identidad de marca en Canva"]] },
      { line: "Una cuenta pasó de {1200} a {4800} seguidores en 8 meses", good: ["Una cuenta pasó de {1200} a {4800} seguidores en 8 meses", "Una de las cuentas subió de {1200} a {4800} seguidores en 8 meses"],
        bad: [["causa", "Aumenté una cuenta de {1200} a {4800} seguidores en 8 meses"], ["todos", "Las cuentas pasaron de {1200} a {4800} seguidores en 8 meses"], ["frecuencia", "Una cuenta ganó {4800} seguidores al mes durante 8 meses"], ["causa", "Mi contenido llevó una cuenta de {1200} a {4800} seguidores en 8 meses"]] },
      { line: "Hice pauta en Facebook con presupuestos pequeños", good: ["Hice pauta en Facebook con presupuestos pequeños", "Pauté en Facebook con presupuestos pequeños"],
        bad: [["nivel", "Hice pauta en Facebook"], ["herramienta", "Hice pauta en Facebook y Google con presupuestos pequeños"], ["alcance", "Administré el presupuesto de pauta de la empresa en Facebook"], ["resultado", "Hice pauta rentable en Facebook con presupuestos pequeños"]] },
      { line: "Le mando al dueño un resumen mensual con pantallazos", good: ["Le mando al dueño un resumen mensual con pantallazos", "Envío al dueño un resumen mensual con pantallazos"],
        bad: [["metodo", "Analizo cada mes las métricas y el retorno de la inversión"], ["frecuencia", "Le mando al dueño un resumen semanal con pantallazos"], ["metodo", "Presento un informe mensual de KPI al dueño"]] },
      { line: "Contesto los mensajes de los clientes de {9} a.m. a {6} p.m.", good: ["Contesto los mensajes de los clientes de {9} a.m. a {6} p.m.", "Respondo los mensajes de los clientes de {9} a.m. a {6} p.m."],
        bad: [["objeto", "Contesto de {6} a {9} mensajes de clientes"], ["resultado", "Contesto de inmediato los mensajes de los clientes"], ["resultado", "Resuelvo las quejas de los clientes de {9} a.m. a {6} p.m."]] }
    ]
  }
];
