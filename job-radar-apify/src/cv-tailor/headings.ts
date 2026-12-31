// Los títulos de sección de un CV, en los dos idiomas y con las faltas con que la gente los escribe.
// Se comparan con el texto sin tildes y en minúscula.

const CORE = "perfil|resumen|objetivos?|e[xs]peri?en[cs]ias?|trayectoria|historial|empleos?|trabajos?|estudios?|formacion|educacion|capacitacion(?:es)?|cursos|certificaciones|certificados|diplomados|seminarios|idiomas?|logros|proyectos?|habilidades|destrezas|aptitudes|competencias|cualidades|fortalezas|conocimientos|h?erramientas|sistemas|software|programas|otros|otras|adicional(?:es)?|datos|informacion|contacto|disponibilidad|referen[cs]ias?|recursos|documentos|licencias|premios|reconocimientos|publicaciones|voluntariado|intereses|summary|profile|objective|about|experience|employment|work|career|history|education|studies|training|courses|certifications|certificates|licenses|languages?|projects?|skills|abilities|tools|stack|technologies|achievements|awards|volunteering|interests|others?|additional|information|contact|availability|references";
const AROUND = "laboral(?:es)?|profesional(?:es)?|academic[oa]s?|complementari[oa]s?|personal(?:es)?|tecnic[oa]s?|general(?:es)?|informatic[oa]s?|digitales|blandas|duras|principal(?:es)?|relevantes?|professional|technical|key|soft|side|mi|mis|my|me|de|del|la|y|e|and|of|the|sobre";

/** El título abre el renglón y puede llevar algo más: «Experiencia laboral 2015 - 2024». */
const OPENS = "^(?:perfil|resumen|experiencia|experiencias|trayectoria|estudios?|formacion|educacion|cursos|certificaciones|idiomas?|logros|proyectos?|habilidades|conocimientos|herramientas|sistemas|summary|about|experience|work|education|courses|certifications|languages?|projects?|side projects?|skills|tools|stack|sobre mi|about me|trabajos|esperiencia|software|contacto)\\b.{0,24}$";
/** Todo el renglón son palabras de título: «OTROS», «STUDIES», «EXPERIENCE / EXPERIENCIA», «Work history». */
const WHOLE = `^[^a-z0-9]*(?=.*\\b(?:${CORE})\\b)(?:(?:${CORE}|${AROUND})\\b[^a-z0-9]*){1,6}$`;

/** «Quién soy», «Dónde he trabajado», «Por mi cuenta»: así titula quien escribe su CV como habla. El renglón entero tiene que ser eso. */
const PLAIN = "^[^a-z0-9]*(?:quien soy|donde (?:he trabajado|trabaje)|(?:trabajos? )?por mi cuenta|(?:trabajos? )?independientes?|lo que (?:se(?: hacer)?|hago|manejo|he hecho|estudie)|manejo|presentacion|registros?(?: profesional)?|maquinas|recursos|(?:se|puedo) trabajar con|tecnologias?|equipos|que (?:se hacer|manejo)|(?:mi )?(?:camino|recorrido)|who i am|where i(?: have|'ve)? worked|what i (?:do|know|have done)|how i work|freelance(?: work)?|self[- ]employed)[^a-z0-9]*$";

export const HEADING = new RegExp(`${OPENS}|${WHOLE}|${PLAIN}`);
