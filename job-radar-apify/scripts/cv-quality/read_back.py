"""Lee PDF y DOCX con lectores independientes y compara contra el texto esperado, completo y en orden."""
import json, re, subprocess, sys, unicodedata
from pathlib import Path

import docx, docx2txt, pypdf
from pdfminer.high_level import extract_text


def norm(t):
    # Viñetas y guiones de corte no cuentan; el resto debe salir igual y en el mismo orden.
    t = unicodedata.normalize("NFKC", t).replace("\u00ad", "")
    return re.sub(r"[\s•\uf0b7]+", "", t)


def pdftotext(p):
    return subprocess.run(["pdftotext", "-enc", "UTF-8", str(p), "-"], capture_output=True, check=True).stdout.decode("utf8")


readers = {
    "pdf": {"pdftotext": pdftotext, "pypdf": lambda p: "\n".join(x.extract_text() for x in pypdf.PdfReader(str(p)).pages), "pdfminer": lambda p: extract_text(str(p))},
    "docx": {"python-docx": lambda p: "\n".join(x.text for x in docx.Document(str(p)).paragraphs), "docx2txt": lambda p: docx2txt.process(str(p))},
}
result, bad = {}, []
for expected in sorted(Path(sys.argv[1]).glob("*.txt")):
    want = norm(expected.read_text(encoding="utf8"))
    for kind, group in readers.items():
        for name, read in group.items():
            ok = norm(read(expected.with_suffix(f".{kind}"))) == want
            good, all_ = result.get(name, (0, 0))
            result[name] = (good + ok, all_ + 1)
            if not ok:
                bad.append(f"{expected.stem} {name}")
print(json.dumps({k: f"{a}/{b}" for k, (a, b) in result.items()}), *bad, sep="\n")
sys.exit(1 if bad else 0)
