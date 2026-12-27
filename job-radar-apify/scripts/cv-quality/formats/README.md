# ¿Lee bien la página los CV en distintos formatos?

`content.json` trae tres CV inventados. Los dos generadores los escriben en 101
archivos y `measure.ts` compara lo que lee la página con lo que dice cada uno.
Sin IA y sin red.

```bash
python3 scripts/cv-quality/formats/make_docx.py CARPETA
python3 scripts/cv-quality/formats/make_pdf.py CARPETA     # después del anterior
npx tsx scripts/cv-quality/formats/measure.ts CARPETA      # --only w02, --detail
```

Piden python-docx, pypdf, pdfplumber, reportlab, Pillow, msoffcrypto-tool,
LibreOffice, pdflatex, Tesseract (español), poppler y Playwright. No guardes los
archivos en git: se vuelven a crear en menos de un minuto.

- `w` Word · `p` PDF con texto · `s` escaneado, foto o texto que no se puede
  sacar · `e` cortado, con contraseña o muy largo · `x` otro formato.
- Son archivos de la herramienta real: LibreOffice (`p-office-`, `w12`, `x-w01`),
  LaTeX y Tesseract. Los Word los escribe python-docx, con el XML que guarda Word.
- Son imitaciones hechas con nuestro propio HTML: LinkedIn, Canva, Minerva, el
  formulario y las columnas guardadas por renglones.
