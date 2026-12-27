"""PDF files (and other formats) with the invented CVs. Usage: python3 make_pdf.py OUT_DIR, after make_docx.py.
Needs LibreOffice, pdflatex, Tesseract, poppler and Node with Playwright. IMITATION = our own HTML that copies the layout, not a file from that tool."""
import html, json, pathlib, shutil, subprocess, sys, tempfile, unicodedata, io, random
from PIL import Image, ImageFilter
import pypdf
from reportlab.pdfgen import canvas

OUT = pathlib.Path(sys.argv[1]).resolve(); TMP = pathlib.Path(tempfile.mkdtemp())
CV = json.loads((pathlib.Path(__file__).parent / "content.json").read_text())
run = lambda *a, **k: subprocess.run([str(x) for x in a], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, **k)
E = html.escape


# ---------- LibreOffice: real exports of the Word files ----------
def office(pattern, fmt, prefix):
    src = sorted(OUT.glob(pattern)); d = TMP / fmt.split(":")[0] / prefix; d.mkdir(parents=True)
    run("soffice", f"-env:UserInstallation=file://{TMP}/lo-{prefix}", "--headless", "--convert-to", fmt, "--outdir", d, *src)
    for f in d.iterdir(): shutil.copy(f, OUT / f"{prefix}{f.name}")

office("w0[13456]-*.docx", "pdf", "p-office-")
office("w01-*-jhon.docx", "doc", "x-"); office("w01-*-jhon.docx", "odt", "x-"); office("w01-*-jhon.docx", "rtf", "x-")
office("w05-*-camila.docx", "odt", "tmp-")
src = OUT / "tmp-w05-tabla-de-trabajos-camila.odt"; run("soffice", f"-env:UserInstallation=file://{TMP}/lo-back", "--headless", "--convert-to", "docx", "--outdir", TMP, src); src.unlink()
shutil.copy(TMP / "tmp-w05-tabla-de-trabajos-camila.docx", OUT / "w12-libreoffice-camila.docx")

# ---------- HTML printed by Chromium ----------
CSS = "*{box-sizing:border-box}body{margin:0;font:10.5pt/1.4 'Liberation Sans'}h1{font-size:21pt;margin:0}h2{font-size:12pt;margin:12pt 0 4pt}h3{font-size:10.5pt;margin:8pt 0 0}p{margin:2pt 0}ul{margin:2pt 0;padding-left:14pt}"
pages = {}
def sec(c, k, inner): return f"<h2>{E(c['h'][k])}</h2>{inner}"
def ul(xs): return "<ul>" + "".join(f"<li>{E(x)}</li>" for x in xs) + "</ul>"
def jobs(c, one=None):
    one = one or (lambda j: f"<h3>{E(j['title'])}</h3><p>{E(j['company'])}</p><p>{E(j['dates'])}</p>{ul(j['bullets'])}")
    return sec(c, "jobs", "".join(one(j) for j in c["jobs"]))
def edu(c): return sec(c, "edu", "".join(f"<h3>{E(e['title'])}</h3><p>{E(e['place'])}</p><p>{E(e['dates'])}</p>" for e in c["edu"]))
def side(c): return sec(c, "skills", ul(c["skills"])) + sec(c, "langs", "".join(f"<p>{E(x)}</p>" for x in c["langs"])) + sec(c, "certs", "".join(f"<p>{E(x)}</p>" for x in c["certs"]))
def contact(c, icon=("", "", "", "")): return "".join(f"<p>{i}{E(x)}</p>" for i, x in zip(icon, (c["city"] + ", Colombia", c["phone"], c["email"], c["link"])))
def prof(c): return sec(c, "profile", f"<p>{E(c['profile'])}</p>")
def page(name, css, body, margin="14mm"): pages[name] = f"<!doctype html><meta charset=utf-8><style>@page{{size:A4;margin:{margin}}}{CSS}{css}</style>{body}"

for who, c in CV.items():
    top = f"<h1>{E(c['name'])}</h1><p>{E(c['headline'])}</p>"
    # LinkedIn "Save to PDF" (IMITATION): dark left column, wide right one, "Page 1 of 2" at the foot.
    lp = ("Page", "of") if c["lang"] == "en" else ("Página", "de")
    page(f"p-linkedin-{who}", ".a{position:absolute;left:0;top:0;width:62mm;height:297mm;background:#293e49;color:#fff;padding:12mm 6mm}.b{position:absolute;left:62mm;width:148mm;padding:12mm 9mm}.f{position:absolute;top:285mm;left:120mm;font-size:8pt}",
         f"<div class=a>{sec(c,'contact',contact(c))}{side(c)}</div><div class=b><h1>{E(c['name'])}</h1><p>{E(c['headline'])}</p><p>{E(c['city'])}, Colombia</p>{prof(c)}{jobs(c)}{edu(c)}</div><div class=f>{lp[0]} 1 {lp[1]} 1</div>", "0")
    # Canva (IMITATION): loose text boxes drawn in the order they were made, spaced capitals, icons, skill bars.
    b = lambda x, y, w, h: f"<div style='position:absolute;left:{x}mm;top:{y}mm;width:{w}mm'>{h}</div>"
    page(f"p-canva-{who}", "h2{letter-spacing:4px;text-transform:uppercase}.bar{height:3px;background:#c96;width:80%}",
         b(85, 14, 115, top) + b(10, 60, 60, sec(c, "contact", contact(c, ("📍 ", "☎ ", "✉ ", "🔗 ")))) + b(85, 100, 115, jobs(c)) + b(10, 175, 60, sec(c, "langs", "".join(f"<p>{E(x)}</p>" for x in c["langs"])) + sec(c, "certs", "".join(f"<p>{E(x)}</p>" for x in c["certs"])))
         + b(85, 48, 115, prof(c)) + b(10, 115, 60, sec(c, "skills", "".join(f"<p>{E(s)}</p><div class=bar></div>" for s in c["skills"]))) + b(85, 245, 115, edu(c)), "0")
    # Sidebar on the right, written after the main text.
    page(f"p-barra-derecha-{who}", ".g{display:grid;grid-template-columns:1fr 58mm;gap:8mm}", top + f"<div class=g><div>{prof(c)}{jobs(c)}{edu(c)}</div><div>{sec(c,'contact',contact(c))}{side(c)}</div></div>")
    # Dates in a left column next to each job (Europass and many web builders).
    page(f"p-fechas-izquierda-{who}", ".j{display:grid;grid-template-columns:34mm 1fr;gap:4mm;margin-top:8pt}.j h3{margin:0}", top + contact(c) + prof(c) + jobs(c, lambda j: f"<div class=j><p>{E(j['dates'])}</p><div><h3>{E(j['title'])}</h3><p>{E(j['company'])}</p>{ul(j['bullets'])}</div></div>")
         + sec(c, "edu", "".join(f"<div class=j><p>{E(e['dates'])}</p><div><h3>{E(e['title'])}</h3><p>{E(e['place'])}</p></div></div>" for e in c["edu"])) + side(c))
    # Job on the left and dates pushed to the right margin of the same line.
    page(f"p-fechas-derecha-{who}", ".r{display:flex;justify-content:space-between}", top + contact(c) + prof(c) + jobs(c, lambda j: f"<h3 class=r><span>{E(j['title'])}, {E(j['company'])}</span><span>{E(j['dates'])}</span></h3>{ul(j['bullets'])}") + edu(c) + side(c))
    # Large type, several pages: name repeated on top and page number below; tasks cross the page.
    rep = lambda n: f"<div style='position:absolute;top:{(n-1)*297+6}mm;font-size:9pt'>{E(c['name'])} - {'Hoja de vida' if c['lang']=='es' else 'Resume'}</div><div style='position:absolute;top:{(n-1)*297+287}mm;left:95mm;font-size:9pt'>{n}</div>"
    pages[f"p-varias-paginas-{who}"] = "PAGED" + json.dumps({"head": c["name"] + (" - Hoja de vida" if c["lang"] == "es" else " - Resume"), "html": f"<!doctype html><meta charset=utf-8><style>{CSS}body{{font-size:15.5pt}}</style>{top}{contact(c)}{prof(c)}{jobs(c)}{edu(c)}{side(c)}"})
    # Two short tasks columns: skills in a grid of three columns under the text.
    page(f"p-cuadricula-{who}", ".s{display:grid;grid-template-columns:repeat(3,1fr);gap:6mm}", top + contact(c) + prof(c) + jobs(c) + "<div class=s>" + "".join(f"<div>{x}</div>" for x in (edu(c), sec(c, "skills", ul(c["skills"])), sec(c, "langs", "".join(f"<p>{E(x)}</p>" for x in c["langs"])) + sec(c, "certs", "".join(f"<p>{E(x)}</p>" for x in c["certs"])))) + "</div>")

c = CV["jhon"]; top = f"<h1>{E(c['name'])}</h1><p>{E(c['headline'])}</p>"
base = lambda mark: top + contact(c) + prof(c) + jobs(c, lambda j: f"<h3>{E(j['title'])}</h3><p>{E(j['company'])}</p><p>{E(j['dates'])}</p>" + "".join(f"<p class=m>{mark}{E(b)}</p>" for b in j["bullets"])) + edu(c) + side(c)
for n, m in {"flecha": "➢ ", "chulo": "✓ ", "guion": "– ", "letra-o": "o ", "asterisco": "* ", "privado": "\uf0b7 ", "numero": "1. "}.items():
    page(f"p-marca-{n}-jhon", ".m{padding-left:12pt;text-indent:-12pt}", base(m))
page("p-marca-flotante-jhon", ".m{padding-left:12pt;position:relative}.m span{position:absolute;left:0}", base("<span>●</span>"))
c2 = {k: v for k, v in c.items()}; page("p-iconos-sin-texto-jhon", "", top + f"<p><a href='tel:+573025550119'>☎</a> <a href='mailto:{c['email']}'>✉</a> <a href='https://www.{c['link']}'>in</a></p><p>{c['city']}, Colombia</p>" + prof(c) + jobs(c) + edu(c) + side(c))
page("p-tildes-separadas-jhon", "", unicodedata.normalize("NFD", base("• ")))
page("p-silabas-cortadas-jhon", ".m{hyphens:manual;width:75mm}", base("• ").replace("mercancía", "mercan\u00adcía").replace("montacargas", "monta\u00adcargas").replace("averiada", "ave\u00adriada").replace("proveedor", "provee\u00addor").replace("camiones", "camio\u00adnes"))
page("p-mayusculas-separadas-jhon", "h1,h2,h3{letter-spacing:.32em;text-transform:uppercase}", base("• "))
page("p-minerva-jhon", "table{width:100%;border-collapse:collapse}td{border:1px solid #555;padding:4pt;vertical-align:top}small{font-size:7pt;display:block}",  # printed form, IMITATION of the ones sold at stationery shops
     f"<h2>HOJA DE VIDA</h2><table><tr><td><small>NOMBRES Y APELLIDOS</small>{c['name']}<td><small>PROFESIÓN U OFICIO</small>{c['headline']}<tr><td><small>TELÉFONO</small>{c['phone']}<td><small>CORREO</small>{c['email']}<tr><td><small>CIUDAD</small>{c['city']}<td>{c['link']}</table>{prof(c)}"
     + sec(c, "jobs", "".join(f"<table style='margin-top:6pt'><tr><td><small>EMPRESA</small>{j['company']}<td><small>CARGO</small>{j['title']}<td><small>TIEMPO</small>{j['dates']}<tr><td colspan=3><small>FUNCIONES</small>{ul(j['bullets'])}</table>" for j in c["jobs"])) + edu(c) + side(c))
(TMP / "pages.json").write_text(json.dumps(pages))
(TMP / "print.cjs").write_text("""
const {chromium}=require('playwright');const fs=require('fs');const P=JSON.parse(fs.readFileSync(process.argv[2]+'/pages.json'));
(async()=>{const b=await chromium.launch();await Promise.all([0,1,2,3].map(async k=>{const p=await b.newPage();for(const [n,h] of Object.entries(P).filter((_,i)=>i%4===k)){
 const paged=h.startsWith('PAGED')?JSON.parse(h.slice(5)):null;await p.setContent(paged?paged.html:h);
 await p.pdf({path:process.argv[3]+'/'+n+'.pdf',printBackground:true,...(paged?{format:'A4',margin:{top:'22mm',bottom:'20mm',left:'18mm',right:'18mm'},displayHeaderFooter:true,headerTemplate:`<div style="font-size:9px;margin-left:18mm">${paged.head}</div>`,footerTemplate:'<div style="font-size:9px;width:100%;text-align:center"><span class="pageNumber"></span></div>'}:{preferCSSPageSize:true})});}}));await b.close();})();""")
run("node", TMP / "print.cjs", TMP, OUT)

# ---------- Two columns stored row by row: the same sheets, written from top to bottom as a virtual printer does (IMITATION) ----------
import pdfplumber
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
FONT = subprocess.run(["fc-match", "-f", "%{file}", "Liberation Sans"], capture_output=True, text=True).stdout
pdfmetrics.registerFont(TTFont("F", FONT))
for who in CV:
    for src in ("p-linkedin", "p-barra-derecha"):
        with pdfplumber.open(OUT / f"{src}-{who}.pdf") as f:
            k = canvas.Canvas(str(OUT / f"p-por-renglones-{src[2:]}-{who}.pdf"), pagesize=(f.pages[0].width, f.pages[0].height))
            for pg in f.pages:
                for w in sorted(pg.extract_words(keep_blank_chars=True, x_tolerance=6, extra_attrs=["size"]), key=lambda w: (round(w["bottom"] / 5), w["x0"])):
                    k.setFont("F", w["size"]); k.drawString(w["x0"], float(pg.height) - w["bottom"] + w["size"] * 0.2, w["text"])
                k.showPage()
            k.save()

# ---------- LaTeX: real pdfTeX files, the usual one-column CV with hfill dates, and two columns ----------
def tex(s): return s.replace("&", r"\&").replace("%", r"\%").replace("#", r"\#")
for who in ("daniel", "camila"):
    c = CV[who]; S = lambda k, x: rf"\section*{{{tex(c['h'][k])}}}" + x + "\n"
    J = "".join(rf"\noindent\textbf{{{tex(j['title'])}}}\hfill {tex(j['dates']).replace('–','--')}\\ \textit{{{tex(j['company'])}}}\begin{{itemize}}" + "".join(r"\item " + tex(b) for b in j["bullets"]) + r"\end{itemize}" for j in c["jobs"])
    D = "".join(rf"\noindent {tex(e['title'])}, {tex(e['place'])}\hfill {e['dates'].replace('–','--')}\par " for e in c["edu"]); L = lambda k: r"\noindent " + ", ".join(tex(x) for x in c[k])
    head = rf"\begin{{center}}{{\Huge\scshape {c['name']}}}\\ {tex(c['headline'])}\\ {c['phone']} $|$ {c['email']} $|$ {c['link']} $|$ {c['city']}, Colombia\end{{center}}"
    for kind, pre, enc in (("moderno", r"\usepackage{lmodern}\usepackage[T1]{fontenc}", ""), ("viejo", "", "")):
        t = TMP / f"p-latex-{kind}-{who}.tex"
        t.write_text(r"\documentclass[10pt,a4paper]{article}\usepackage[margin=18mm]{geometry}\usepackage[utf8]{inputenc}" + pre + r"\begin{document}\pagestyle{empty}" + head + S("profile", r"\noindent " + tex(c["profile"])) + S("jobs", J) + S("edu", D) + S("skills", L("skills")) + S("langs", L("langs")) + S("certs", L("certs")) + r"\end{document}")
        run("pdflatex", "-interaction=batchmode", t.name, cwd=TMP); shutil.copy(t.with_suffix(".pdf"), OUT)

# ---------- Scans, photos, locks and damage ----------
def picture(src, dpi=150):
    run("pdftoppm", "-r", dpi, "-png", OUT / src, TMP / "pg"); f = sorted(TMP.glob("pg*.png")); ims = [Image.open(x).convert("L") for x in f]; [x.load() for x in ims]; [x.unlink() for x in f]; return ims
def pdf_of(ims, name, **k): ims[0].save(OUT / name, "PDF", save_all=True, append_images=ims[1:], resolution=150, quality=60)
random.seed(1)
ims = picture("p-office-w01-simple-jhon.pdf"); scan = [i.rotate(0.6, fillcolor=250, resample=Image.BICUBIC) for i in ims]
pdf_of(scan, "s-escaneado-jhon.pdf")
w, h = ims[0].size; photo = ims[0].transform((w, h), Image.QUAD, (-40, -30, 25, h + 30, w + 60, h + 10, w + 10, -60), fillcolor=90).filter(ImageFilter.GaussianBlur(0.8)).point(lambda v: int(v * 0.72 + 25))
photo.save(OUT / "x-foto-jhon.jpg", quality=60); pdf_of([photo], "s-foto-jhon.pdf")
scan[0].save(TMP / "scan.png", dpi=(150, 150)); run("tesseract", TMP / "scan.png", OUT / "s-escaneado-con-texto-jhon", "-l", "spa", "pdf")
two = picture("p-canva-jhon.pdf"); two[0].save(TMP / "two.png", dpi=(150, 150)); run("tesseract", TMP / "two.png", OUT / "s-escaneado-dos-columnas-con-texto-jhon", "-l", "spa", "pdf")

R = lambda n: pypdf.PdfReader(OUT / n)
def write(name, pages, user=None, owner=None, extra=None):
    w = pypdf.PdfWriter(); [w.add_page(p) for p in pages]
    if extra: extra(w)
    if owner: w.encrypt(user or "", owner, algorithm="AES-256", permissions_flag=pypdf.constants.UserAccessPermissions.PRINT)
    w.write(OUT / name)
S1 = "p-office-w01-simple-jhon.pdf"
write("e-con-contrasena-jhon.pdf", R(S1).pages, "secreta", "duena"); write("e-solo-no-editar-jhon.pdf", R(S1).pages, "", "duena")
write("e-con-anexos-escaneados-jhon.pdf", [*R(S1).pages, *(R("s-escaneado-jhon.pdf").pages[0] for _ in range(5))])
write("e-mitad-escaneado-jhon.pdf", [R("p-varias-paginas-jhon.pdf").pages[0], *R("s-escaneado-jhon.pdf").pages])
b = (OUT / S1).read_bytes(); (OUT / "e-cortado-jhon.pdf").write_bytes(b[: len(b) * 6 // 10])
b = (OUT / "w01-simple-jhon.docx").read_bytes(); (OUT / "e-cortado-jhon.docx").write_bytes(b[: len(b) * 6 // 10])
from msoffcrypto.format.ooxml import OOXMLFile
with open(OUT / "w01-simple-jhon.docx", "rb") as f, open(OUT / "e-con-contrasena-jhon.docx", "wb") as g: OOXMLFile(f).encrypt("secreta", g)

# Letters drawn as shapes (Illustrator or a flattened Canva file) and a font without its letter table.
one = "p-linkedin-jhon.pdf"; run("pdftocairo", "-svg", "-f", 1, "-l", 1, OUT / one, TMP / "o.svg"); svg = (TMP / "o.svg").read_text(); (TMP / "o.html").write_text("<!doctype html><style>@page{size:A4;margin:0}body{margin:0}</style>" + svg[svg.index("<svg"):])
(TMP / "o.cjs").write_text("const{chromium}=require('playwright');(async()=>{const b=await chromium.launch();const p=await b.newPage();await p.goto('file://'+process.argv[2]);await p.pdf({path:process.argv[3],preferCSSPageSize:true});await b.close()})()")
run("node", TMP / "o.cjs", TMP / "o.html", OUT / "s-letras-como-dibujo-jhon.pdf")
def notable(w):
    for o in w._objects:
        o = o.get_object() if o is not None else None
        if isinstance(o, pypdf.generic.DictionaryObject) and "/ToUnicode" in o: del o["/ToUnicode"]
write("s-fuente-sin-tabla-jhon.pdf", R(S1).pages, extra=notable)

# Fillable form: what the person typed lives in fields, not in the page text (IMITATION of the state's single CV form).
from reportlab.lib.pagesizes import A4
c = CV["jhon"]; k = canvas.Canvas(str(OUT / "s-formulario-jhon.pdf"), pagesize=A4); y = 790
k.setFont("Helvetica-Bold", 13); k.drawString(50, y, "FORMATO ÚNICO HOJA DE VIDA")
rows = [("Nombres y apellidos", c["name"]), ("Oficio", c["headline"]), ("Teléfono", c["phone"]), ("Correo electrónico", c["email"]), ("Perfil", c["profile"])]
for j in c["jobs"]: rows += [("Empleo o cargo", j["title"]), ("Empresa o entidad", j["company"]), ("Fecha de ingreso y retiro", j["dates"]), *(("Funciones", b) for b in j["bullets"])]
for i, (label, v) in enumerate(rows):
    y -= 36; k.setFont("Helvetica", 8); k.drawString(50, y + 18, label + ":"); k.acroForm.textfield(name=f"f{i}", value=v, x=50, y=y - 4, width=495, height=18, fontSize=8, borderWidth=0)
k.save()
