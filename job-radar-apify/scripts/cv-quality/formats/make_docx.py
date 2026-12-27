"""Word files with the invented CVs of content.json. Usage: python3 make_docx.py OUT_DIR
python-docx writes the parts; what Word itself adds (text boxes, content controls,
links, tracked changes) is written with the XML that Word saves."""
import copy, json, pathlib, sys, zipfile
from docx import Document
from docx.enum.text import WD_BREAK
from docx.oxml import OxmlElement, parse_xml
from docx.oxml.ns import qn
from docx.shared import Pt, Cm

OUT = pathlib.Path(sys.argv[1]); OUT.mkdir(parents=True, exist_ok=True)
CV = json.loads((pathlib.Path(__file__).parent / "content.json").read_text())
W = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"'


def link(par, text, url):
    rid = par.part.relate_to(url, "http://schemas.openxmlformats.org/officeDocument/2006/relationships/hyperlink", is_external=True)
    h = OxmlElement("w:hyperlink"); h.set(qn("r:id"), rid)
    r = OxmlElement("w:r"); t = OxmlElement("w:t"); t.text = text; r.append(t); h.append(r); par._p.append(h)


def contact(add, c, links=False):
    add(f"{c['city']}, Colombia")
    add(f"Cel. {c['phone']}" if c["lang"] == "es" else c["phone"])
    p = add("" if links else c["email"])
    if links: link(p, c["email"], "mailto:" + c["email"])
    p = add("" if links else c["link"])
    if links: link(p, c["link"], "https://www." + c["link"])


def body(add, c, jobs=True, side=True, bullet=None):
    head = lambda k: add(c["h"][k].upper(), "Heading 1")
    bullet = bullet or (lambda b: add(b, "List Bullet"))
    head("profile"); add(c["profile"])
    if jobs:
        head("jobs")
        for j in c["jobs"]:
            add(f"{j['title']} | {j['company']}", "Heading 2"); add(j["dates"])
            for b in j["bullets"]: bullet(b)
    head("edu")
    for e in c["edu"]: add(f"{e['title']}, {e['place']}, {e['dates']}")
    if side: lists(add, c)


def lists(add, c):
    for k in ("skills", "langs", "certs"):
        add(c["h"][k].upper(), "Heading 1")
        for s in c[k]: add(s, "List Bullet" if k == "skills" else None)


def simple(c, links=False, header=False, **kw):
    d = Document(); add = d.add_paragraph
    if header:
        h = d.sections[0].header; h.paragraphs[0].text = c["name"]
        contact(lambda t, s=None: h.add_paragraph(t), c, links)
        d.sections[0].footer.paragraphs[0].text = "Hoja de vida - Página 1"
    else:
        add(c["name"], "Title")
    add(c["headline"])
    if not header: contact(lambda t, s=None: add(t), c, links)
    body(lambda t, s=None: add(t, s), c, **kw)
    return d


def save(d, name): d.save(OUT / f"{name}.docx")


def patch(name, **parts):
    """Adds or rewrites parts of a saved file."""
    p = OUT / f"{name}.docx"
    with zipfile.ZipFile(p) as z: files = {n: z.read(n) for n in z.namelist()}
    for n, f in parts.items(): files[n] = f(files.get(n, b"").decode()).encode()
    with zipfile.ZipFile(p, "w", zipfile.ZIP_DEFLATED) as z:
        for n, b in files.items(): z.writestr(n, b)


for who, c in CV.items():
    es = c["lang"] == "es"
    save(simple(c), f"w01-simple-{who}")
    save(simple(c, links=True), f"w02-enlaces-{who}")
    save(simple(c, header=True), f"w03-contacto-en-encabezado-{who}")

    # Two columns made with an invisible table: contact and lists on the left.
    d = Document(); t = d.add_table(1, 2); left, right = t.rows[0].cells
    cell = lambda x: (lambda s, st=None: x.add_paragraph(s, st))
    left.paragraphs[0].text = c["name"]; cell(left)(c["headline"]); cell(left)(c["h"]["contact"].upper(), "Heading 1")
    contact(cell(left), c); lists(cell(left), c); body(cell(right), c, side=False)
    save(d, f"w04-tabla-dos-columnas-{who}")

    # One table row per job: dates on the left, job on the right.
    d = Document(); add = d.add_paragraph; add(c["name"], "Title"); add(c["headline"]); contact(add, c)
    add(c["h"]["profile"].upper(), "Heading 1"); add(c["profile"]); add(c["h"]["jobs"].upper(), "Heading 1")
    t = d.add_table(0, 2)
    for j in c["jobs"]:
        a, b = t.add_row().cells; a.paragraphs[0].text = j["dates"]; b.paragraphs[0].text = j["title"]
        b.add_paragraph(j["company"])
        for x in j["bullets"]: b.add_paragraph(x, "List Bullet")
    add(c["h"]["edu"].upper(), "Heading 1"); t = d.add_table(0, 3)
    for e in c["edu"]:
        for x, v in zip(t.add_row().cells, (e["dates"], e["title"], e["place"])): x.paragraphs[0].text = v
    lists(add, c); save(d, f"w05-tabla-de-trabajos-{who}")

    # Name and contact, and the skills, in text boxes, saved twice by Word: the drawing and its old VML copy.
    d = simple(c, side=False)
    pars = d.paragraphs; end = next(i for i, p in enumerate(pars) if p.text == c["h"]["profile"].upper())
    moved = [copy.deepcopy(p._p) for p in pars[:end]]
    for p in pars[:end]: p._p.getparent().remove(p._p)
    d2 = Document(); lists(d2.add_paragraph, c); side = [copy.deepcopy(p._p) for p in d2.paragraphs]
    def box(ps, x, cy=2600000):
        inner = "".join(__import__("lxml.etree", fromlist=["x"]).tostring(p, encoding="unicode") for p in ps)
        return parse_xml(f'''<w:r {W} xmlns:mc="http://schemas.openxmlformats.org/markup-compatibility/2006" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:wps="http://schemas.microsoft.com/office/word/2010/wordprocessingShape" xmlns:v="urn:schemas-microsoft-com:vml"><mc:AlternateContent><mc:Choice Requires="wps"><w:drawing><wp:anchor distT="0" distB="0" distL="0" distR="0" simplePos="0" relativeHeight="1" behindDoc="0" locked="0" layoutInCell="1" allowOverlap="1"><wp:simplePos x="0" y="0"/><wp:positionH relativeFrom="column"><wp:posOffset>{x}</wp:posOffset></wp:positionH><wp:positionV relativeFrom="page"><wp:posOffset>400000</wp:posOffset></wp:positionV><wp:extent cx="2600000" cy="{cy}"/><wp:wrapTopAndBottom/><wp:docPr id="{x//1000+7}" name="Cuadro de texto {x//1000}"/><a:graphic><a:graphicData uri="http://schemas.microsoft.com/office/word/2010/wordprocessingShape"><wps:wsp><wps:cNvSpPr txBox="1"/><wps:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="2600000" cy="{cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></wps:spPr><wps:txbx><w:txbxContent>{inner}</w:txbxContent></wps:txbx><wps:bodyPr/></wps:wsp></a:graphicData></a:graphic></wp:anchor></w:drawing></mc:Choice><mc:Fallback><w:pict><v:shape style="position:absolute;width:205pt;height:{cy//12700}pt"><v:textbox><w:txbxContent>{inner}</w:txbxContent></v:textbox></v:shape></w:pict></mc:Fallback></mc:AlternateContent></w:r>''')
    first = d.paragraphs[0]._p
    first.insert(1 if first.pPr is not None else 0, box(moved, 0)); first.insert(1 if first.pPr is not None else 0, box(side, 2900000, 4300000))
    save(d, f"w06-cuadros-de-texto-{who}")

# One person each from here on: the cause does not depend on the content.
c = CV["jhon"]
# Shift+Enter between tasks, dates after a tab, typed marks.
d = Document(); add = d.add_paragraph; add(c["name"], "Title"); add(c["headline"]); contact(add, c)
add(c["h"]["profile"].upper(), "Heading 1"); add(c["profile"]); add(c["h"]["jobs"].upper(), "Heading 1")
for j in c["jobs"]:
    p = add(); p.add_run(j["title"]).bold = True; p.add_run("\t\t" + j["dates"]); p.add_run().add_break(); p.add_run(j["company"])
    p = add()
    for i, b in enumerate(j["bullets"]):
        if i: p.add_run().add_break()
        p.add_run("➢ " + b)
add(c["h"]["edu"].upper(), "Heading 1")
for e in c["edu"]: add(f"{e['title']}, {e['place']}, {e['dates']}")
lists(add, c); save(d, "w07-saltos-manuales-jhon")

# A page break in the middle of a paragraph (Ctrl+Enter), a non-breaking hyphen and a symbol as mark.
d = simple(c); ps = [p for p in d.paragraphs if p.style.name == "List Bullet"]
ps[1].runs[-1].add_break(WD_BREAK.PAGE); ps[1].add_run("Reporto novedades al supervisor.")
save(d, "w08-salto-de-pagina-jhon")

# Made from a downloaded template: Word keeps an external link to the .dotx in settings.xml.rels.
save(simple(c), "w09-plantilla-jhon")
patch("w09-plantilla-jhon", **{
    "word/settings.xml": lambda x: x.replace("</w:settings>", '<w:attachedTemplate r:id="rId1" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"/></w:settings>', 1),
    "word/_rels/settings.xml.rels": lambda x: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/attachedTemplate" Target="file:///C:\\Users\\Usuario\\AppData\\Roaming\\Microsoft\\Templates\\Curriculum.dotx" TargetMode="External"/></Relationships>'})

# Content controls, as in Word's own CV templates, and a tracked change.
save(simple(CV["camila"]), "w10-campos-de-plantilla-camila")
def sdt(x):
    n = CV["camila"]["profile"]
    x = x.replace(f"<w:r><w:t>{n}</w:t></w:r>", f'<w:sdt><w:sdtPr><w:placeholder><w:docPart w:val="X"/></w:placeholder></w:sdtPr><w:sdtContent><w:r><w:t>{n}</w:t></w:r></w:sdtContent></w:sdt>')
    return x.replace("<w:r><w:t>Siigo</w:t></w:r>", '<w:del w:id="9" w:author="x"><w:r><w:delText>SAP</w:delText></w:r></w:del><w:ins w:id="10" w:author="x"><w:r><w:t>Siigo</w:t></w:r></w:ins>')
patch("w10-campos-de-plantilla-camila", **{"word/document.xml": sdt})

# A list numbered by Word and the CV behind two pages of certificates: five pages in all.
d = simple(c)
for i in range(4): d.add_page_break(); d.add_paragraph(f"Certificado anexo {i + 1}")
save(d, "w11-con-anexos-jhon")
patch("w11-con-anexos-jhon", **{"docProps/app.xml": lambda x: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties"><Pages>5</Pages></Properties>'})
