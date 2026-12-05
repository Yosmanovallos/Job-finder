// Steps of /como-funciona, shared by ComparisonAndProcess.tsx and the server
// HTML of that route (adsense-readiness TX-1). Kept close to what the product
// does today: no "AI" claim for what is a synonym dictionary.

export const PROCESS_STEPS: ReadonlyArray<{ number: string; title: string; description: string }> = [
  {
    "number": "01",
    "title": "Escribe qué buscas",
    "description": "Un cargo, una palabra clave o el área en la que quieres trabajar. Sin formularios largos."
  },
  {
    "number": "02",
    "title": "Buscamos en varios portales a la vez",
    "description": "Cruzamos sinónimos y variantes del cargo para no dejar publicaciones por fuera, en español o inglés."
  },
  {
    "number": "03",
    "title": "Filtramos lo que no sirve",
    "description": "Duplicados fusionados y enlaces caídos descartados antes de que los veas."
  },
  {
    "number": "04",
    "title": "Resultados listos para aplicar",
    "description": "Ordenados por frescura, con scroll infinito y filtros por ciudad, modalidad y portal."
  }
];

// What happens to each vacancy after the search, also shared by the React page
// and the server HTML. Facts only from /metodologia (agent-readiness.ts).
export const PROCESS_DETAILS: ReadonlyArray<{ heading: string; paragraphs: readonly string[] }> = [
  {
    heading: "Qué pasa con cada vacante",
    paragraphs: [
      "Reunimos vacantes de dos orígenes: portales de empleo públicos y los portales de selección de las propias empresas. Cuando la misma vacante aparece en varios sitios, la reconocemos por el cargo, la empresa y la ubicación, y la mostramos una sola vez.",
      "Si una de esas copias viene del portal de la empresa, esa versión tiene prioridad y se marca como «Portal oficial». Ninguna vacante se muestra más de 30 días después de publicada; cuando una se retira, su página deja de estar disponible y sale del mapa del sitio."
    ]
  },
  {
    heading: "Qué ves en cada vacante",
    paragraphs: [
      "El portal de donde viene, los otros sitios donde también se publicó («También en») y el enlace a la publicación original, que es donde te postulas. Salario, modalidad o requisitos aparecen solo cuando la fuente los publica: si faltan, no los completamos por nuestra cuenta."
    ]
  },
  {
    heading: "Lo que no hacemos",
    paragraphs: [
      "No inventamos datos de las vacantes ni enviamos postulaciones automáticas en tu nombre. Si encuentras una oferta falsa, vencida o con datos incorrectos, usa «Reportar esta vacante» en su página. La metodología completa está en /metodologia."
    ]
  }
];
