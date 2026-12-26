"""Lee PDF y DOCX con cinco lectores independientes y compara con el texto esperado: completo y en orden. python3 read_back.py CARPETA"""
import sys,re,subprocess,unicodedata,glob,json
import pypdf, docx, docx2txt
from pdfminer.high_level import extract_text
def norm(t): return re.sub(r"[\s•·\uf0b7]+","",unicodedata.normalize("NFKC",t))
R={"pdftotext":lambda p:subprocess.run(["pdftotext","-enc","UTF-8",p,"-"],capture_output=True).stdout.decode(),"pypdf":lambda p:"\n".join(x.extract_text() for x in pypdf.PdfReader(p).pages),"pdfminer":extract_text}
D={"python-docx":lambda p:"\n".join(x.text for x in docx.Document(p).paragraphs),"docx2txt":docx2txt.process}
for f in sorted(glob.glob(sys.argv[1]+"/*.txt")):
    want=norm(open(f).read()); 
    for g,ext in((R,".pdf"),(D,".docx")):
        for n,r in g.items():
            got=norm(r(f[:-4]+ext))
            if got!=want:
                i=next((i for i,(a,b) in enumerate(zip(got,want)) if a!=b),min(len(got),len(want)))
                same=sorted(got)==sorted(want)
                print(f.split('/')[-1],n,"ORDER" if same else "TEXT",i,got[max(0,i-20):i+40],"|",want[max(0,i-20):i+40])
print("fin")
