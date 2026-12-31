import { clean, type CleanCase } from "./clean-types.js";

/** Los mismos CV cuidados, en inglés; los dos últimos van a una vacante en el otro idioma. */
export const CLEAN_EN: CleanCase[] = [
  clean("C15", "tecnologia", "yes", `Laura Sofía Mendieta
Senior Backend Engineer
Medellín, Colombia | 300 000 01 15 | laura.mendieta@ejemplo.test

SUMMARY
Backend engineer with nine years of experience building payment and booking systems. I care about clear contracts between services, boring deployments and logs that help at 3 a.m. Comfortable leading a small project from design to rollout.

EXPERIENCE

Senior Backend Engineer, Bluepeak Travel
Remote | May 2021 – Present
• Design and maintain six Java and Spring Boot services that handle about 1.4 million bookings a year.
• Split a legacy monolith into services over 14 months with no planned downtime.
• Cut p95 latency of the search endpoint from 900 ms to 310 ms with caching and better indexes.
• Mentor three mid-level engineers and run the weekly design review.
• Take part in an on-call rotation of one week in six.

Backend Developer, Pagos Orilla
Medellín | February 2017 – April 2021
• Built the reconciliation module that matches card payments with bank files every night.
• Wrote REST APIs in Java and integration tests with Testcontainers.
• Moved the release process from manual scripts to GitLab CI, from one release a month to one a week.
• Helped pass the PCI DSS assessment in 2019.

EDUCATION
B.S. in Systems Engineering, Universidad Cerro Largo, 2016

SKILLS
Java, Spring Boot, PostgreSQL, Redis, Kafka, Docker, Kubernetes, AWS (ECS, RDS, S3), GitLab CI, Grafana

LANGUAGES
Spanish (native), English (C1)`,
    "Senior Java Engineer", "Northlane Freight", "en", `Northlane Freight is looking for a Senior Java Engineer to join our remote platform team.
What you will do:
- Design, build and operate Java microservices.
- Own services in production, including on-call.
- Improve performance and reliability.
- Review designs and mentor other engineers.
What you bring:
- 6+ years of backend experience with Java and Spring Boot.
- Strong SQL and PostgreSQL.
- Experience with Kafka or another message broker.
- Experience with AWS and Docker.
- Fluent English.
Nice to have: Terraform, Go, freight or logistics background.`,
    [["Spring Boot", ["spring boot"], "Java and Spring Boot services"], ["PostgreSQL", ["postgresql"], "PostgreSQL"], ["Kafka", ["kafka"], "Kafka"], ["mentoring", ["mentor"], "Mentor three mid-level engineers"]], ["terraform", "logistics"], ["900 ms to 310 ms", "1.4 million"]),

  clean("C16", "profesional", "yes", `Martín Echeverri Lozano
Customer Success Manager | B2B Software
Barranquilla, Colombia | 300 000 01 16 | martin.echeverri@ejemplo.test

PROFILE
Customer success manager with seven years in software for small and mid-sized companies. I run onboarding, renewals and the hard conversations in between. Former support agent, so I can still read a log and write a clear answer.

WORK EXPERIENCE

Customer Success Manager, Ledgerly
Remote | March 2021 – Present
• Manage 62 accounts in the United States and Mexico, worth about 1.1 million dollars in annual recurring revenue.
• Kept gross revenue retention at 93% in 2023 and 95% in 2024.
• Rebuilt the onboarding plan; time to first invoice went from 24 to 13 days.
• Run quarterly business reviews with finance leads and owners.
• Work with product every two weeks to rank customer requests.

Customer Support Specialist, Ledgerly
Remote | June 2018 – February 2021
• Solved about 40 tickets a day by email and chat in Zendesk, in English and Spanish.
• Wrote 55 help center articles.
• Trained seven new agents.

EDUCATION
B.A. in Business Administration, Universidad Brisas del Norte, 2017

TOOLS
HubSpot, Zendesk, Gainsight, Looker, Google Sheets, Loom

LANGUAGES
Spanish (native), English (C2)`,
    "Customer Success Manager, LATAM", "Fieldnote", "en", `Fieldnote makes scheduling software for field teams. We are hiring a Customer Success Manager for Latin America.
You will:
- Own a portfolio of 50 to 80 accounts.
- Lead onboarding and product adoption.
- Drive renewals and identify expansion opportunities.
- Run business reviews with customers.
- Bring customer feedback to product.
You have:
- 3+ years in customer success at a SaaS company.
- Fluent Spanish and English.
- Experience with a CRM such as HubSpot or Salesforce.
Nice to have: Portuguese, SQL, experience in construction or field services.`,
    [["onboarding", ["onboarding"], "Rebuilt the onboarding plan"], ["renewals", ["renewal"], "I run onboarding, renewals"], ["business reviews", ["business review"], "Run quarterly business reviews"], ["HubSpot", ["hubspot"], "HubSpot"]], ["portuguese", "sql", "salesforce"], ["93%", "24 to 13 days"]),

  clean("C17", "profesional", "partial", `Isabella Franco Tirado
Graphic Designer | Branding and Packaging
Cali, Colombia | 300 000 01 17 | isabella.franco@ejemplo.test

ABOUT
Designer with six years in branding, packaging and printed material for food and cosmetics brands. I like systems that survive a busy team: clear grids, named layers and files that open on the first try.

EXPERIENCE

Senior Graphic Designer, Estudio Mango Biche
Cali | January 2022 – Present
• Lead the visual identity of three to four brands a year, from research to final guidelines.
• Designed the packaging line of a chocolate brand, now sold in 140 stores.
• Prepare print files and approve color proofs at the press.
• Review the work of two junior designers.

Graphic Designer, Cosmética Raíz
Cali | July 2019 – December 2021
• Designed labels and boxes for 85 products.
• Produced monthly artwork for social media and e-commerce.
• Reduced reprints from nine in 2019 to two in 2021 by adding a prepress checklist.

EDUCATION
B.A. in Graphic Design, Universidad Farallones, 2019
Course: Design Systems in Figma, 30 hours, 2024

SKILLS
Illustrator, Photoshop, InDesign, Figma, prepress, packaging design, brand guidelines

LANGUAGES
Spanish (native), English (B2)`,
    "Product Designer (UX/UI)", "Clinica Now", "en", `Clinica Now is hiring a Product Designer to work on our patient app.
Responsibilities:
- Design user flows, wireframes and high-fidelity interfaces in Figma.
- Plan and run usability tests.
- Maintain our design system.
- Work closely with engineers and product managers.
Requirements:
- 3+ years designing digital products.
- A portfolio with shipped mobile or web apps.
- Strong Figma skills.
- Advanced English.
Nice to have: motion design, healthcare experience, basic HTML and CSS.`,
    [["Figma", ["figma"], "Design Systems in Figma"]], ["usability test", "wireframe", "html", "healthcare"], ["140 stores", "85 products"]),

  clean("C18", "servicio", "yes", `Nicolás Restrepo Amaya
Executive Assistant
Bogotá, Colombia | 300 000 01 18 | nicolas.restrepo@ejemplo.test

SUMMARY
Executive assistant with eight years supporting founders and directors in Colombia, Canada and the United States. I protect calendars, close loose ends and write the follow-up before anyone asks for it. Discreet with payroll, legal and board material.

EXPERIENCE

Executive Assistant to the CEO, Harbor & Pine
Remote | August 2020 – Present
• Manage the calendar and inbox of the CEO across three time zones.
• Plan about 25 trips a year, including visas and itineraries.
• Prepare the board pack every quarter and take the minutes.
• Track 40 to 50 open action items in Asana and chase owners every Friday.
• Organized two company retreats for 70 people, both under budget.

Administrative Assistant, Consultores Balcón Norte
Bogotá | January 2017 – July 2020
• Supported four partners with agendas, travel and expense reports.
• Reconciled the corporate credit cards every month.
• Coordinated the move to a new office for 35 people.

EDUCATION
B.A. in Modern Languages, Universidad Cerros de Oriente, 2016

SKILLS
Google Workspace, Microsoft Office, Asana, Slack, Zoom, Expensify, minute taking, travel planning

LANGUAGES
Spanish (native), English (C1), French (B1)`,
    "Executive Assistant", "Tidewater Analytics", "en", `Tidewater Analytics is hiring a remote Executive Assistant to support our CEO and CFO.
The role:
- Complex calendar management across time zones.
- Domestic and international travel.
- Board meeting preparation and minutes.
- Expense reports.
- Project tracking and follow-up.
- Planning of team offsites.
What we look for:
- 5+ years supporting C-level executives.
- Excellent written English.
- Google Workspace, Slack and a project tool such as Asana.
Nice to have: Notion, experience with investor relations, US hours.`,
    [["calendar management", ["calendar"], "Manage the calendar and inbox of the CEO"], ["minutes", ["minutes"], "take the minutes"], ["expense reports", ["expense"], "travel and expense reports"], ["Asana", ["asana"], "open action items in Asana"]], ["notion", "investor relations"], ["25 trips", "70 people"]),

  clean("C19", "tecnologia", "yes", `Camila Andrea Rueda Prada
QA Analyst | Manual and API Testing
Bucaramanga, Colombia | 300 000 01 19 | camila.rueda@ejemplo.test

PROFILE
QA analyst with five years testing web and mobile products in health and retail. I write short test cases that others can run, and bug reports that developers can reproduce on the first try. Learning automation step by step.

EXPERIENCE

QA Analyst, Farma Digital Colibrí
Bucaramanga | March 2022 – Present
• Test the web store and the Android and iOS apps in two-week sprints.
• Design and run regression suites of about 380 cases in TestRail.
• Test REST APIs with Postman and check the data in PostgreSQL.
• Automated 45 smoke tests in Cypress with help from a developer.
• Escaped defects went from 14 to 5 per quarter between 2022 and 2024.

QA Tester, Agencia Código Lunar
Bucaramanga | January 2020 – February 2022
• Tested 17 websites on different browsers and devices.
• Reported and followed up defects in Jira.
• Ran accessibility checks with axe.

EDUCATION
B.S. in Systems Engineering, Universidad Chicamocha, 2019

CERTIFICATIONS
ISTQB Foundation Level, 2021

SKILLS
Postman, TestRail, Jira, SQL, Cypress (basic), Android Studio, axe

LANGUAGES
Spanish (native), English (B2)`,
    "Analista QA", "Seguros Faro Azul", "es", `Aseguradora en Bucaramanga busca analista QA.
Funciones:
- Diseñar y ejecutar casos de prueba funcionales y de regresión.
- Probar servicios REST con Postman.
- Reportar defectos en Jira y hacerles seguimiento.
- Validar datos con consultas SQL.
- Participar en ceremonias ágiles.
Requisitos: ingeniero de sistemas o afín, 3 años de experiencia en pruebas, certificación ISTQB.
Deseable: automatización con Selenium, pruebas de carga con JMeter.`,
    [["Postman", ["postman"], "Test REST APIs with Postman"], ["Jira", ["jira"], "defects in Jira"], ["SQL", ["sql"], "SQL"], ["ISTQB", ["istqb"], "ISTQB Foundation Level"]], ["selenium", "jmeter"], ["380", "14 to 5"]),

  clean("C20", "profesional", "yes", `Santiago Herrera Bonilla
Analista financiero | Planeación y control presupuestal
Bogotá, D. C. · 300 000 01 20 · santiago.herrera@ejemplo.test

PERFIL
Economista con seis años en planeación financiera. Armo el presupuesto, explico las desviaciones y dejo modelos que otra persona puede revisar. He trabajado con gerentes que no son financieros, así que procuro hablar claro.

EXPERIENCIA

Analista de planeación financiera
Grupo Editorial Páramo, Bogotá | julio de 2021 – actualidad
• Consolido el presupuesto anual de 9 unidades de negocio y lo reviso cada mes.
• Preparo el informe de resultados para el comité directivo, con análisis de variaciones.
• Construí el modelo de flujo de caja a 13 semanas que usa la tesorería.
• Reduje el cierre del informe mensual de ocho a cuatro días hábiles con Power Query.
• Hice los tableros de ventas y margen en Power BI.

Analista financiero júnior
Cooperativa Sembrar, Bogotá | enero de 2019 – junio de 2021
• Analicé la cartera de 3.200 asociados y sus indicadores de mora.
• Proyecté ingresos y gastos para dos presupuestos anuales.
• Preparé los informes para la Superintendencia de la Economía Solidaria.

EDUCACIÓN
Economía, Universidad Cerros de Oriente, 2018
Especialización en finanzas corporativas, Universidad Cerros de Oriente, 2023

HERRAMIENTAS
Excel avanzado, Power Query, Power BI, SAP (consulta), SQL básico

IDIOMAS
Español nativo, inglés C1`,
    "Financial Analyst, FP&A", "Meridian Home Goods", "en", `Meridian Home Goods is hiring a Financial Analyst for our FP&A team in Bogotá.
Responsibilities:
- Prepare the annual budget and monthly forecasts.
- Analyze variances and explain them to business leaders.
- Maintain cash flow models.
- Build dashboards in Power BI.
- Support month-end close reporting.
Requirements:
- Degree in Economics, Finance or Accounting.
- 3+ years in financial planning and analysis.
- Advanced Excel.
- Advanced English.
Nice to have: NetSuite, CFA Level I, retail experience.`,
    [["budget", ["budget"], "Consolido el presupuesto anual"], ["cash flow", ["cash flow"], "modelo de flujo de caja a 13 semanas"], ["Power BI", ["power bi"], "margen en Power BI"], ["variances", ["varianc"], "análisis de variaciones"]], ["netsuite", "cfa"], ["13", "3.200"])
];
