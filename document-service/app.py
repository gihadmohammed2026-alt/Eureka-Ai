import io
import os
import re
from html import escape

from docx import Document
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from fastapi import FastAPI, Header, HTTPException
from fastapi.responses import Response
from pydantic import BaseModel, Field
from weasyprint import HTML

app = FastAPI(title="Reeka Document Service")


class GenerateRequest(BaseModel):
    content: str = Field(min_length=1, max_length=120_000)
    format: str


def authorize(authorization: str | None):
    token = os.environ.get("DOCUMENT_SERVICE_TOKEN")
    if not token or authorization != f"Bearer {token}":
        raise HTTPException(status_code=401, detail="Unauthorized")


def is_rtl(text: str) -> bool:
    return bool(re.search(r"[\u0600-\u06ff]", text))


def clean_line(text: str) -> str:
    return re.sub(r"\*\*(.+?)\*\*", r"\1", text).strip()


def html_document(content: str) -> str:
    rtl = is_rtl(content)
    blocks = []
    for raw in content.splitlines():
        line = raw.strip()
        if not line:
            blocks.append('<div class="space"></div>')
            continue
        heading = re.match(r"^(#{1,3})\s+(.+)$", line)
        if heading:
            level = len(heading.group(1))
            blocks.append(f"<h{level}>{escape(clean_line(heading.group(2)))}</h{level}>")
        elif re.match(r"^[-*]\s+", line):
            blocks.append(f'<div class="bullet">&#8226;&nbsp; {escape(clean_line(re.sub(r"^[-*]\s+", "", line)))}</div>')
        else:
            blocks.append(f"<p>{escape(clean_line(line))}</p>")
    direction = "rtl" if rtl else "ltr"
    align = "right" if rtl else "left"
    return f'''<!doctype html><html dir="{direction}"><head><meta charset="utf-8"><style>
      @page {{ size: A4; margin: 20mm; }}
      body {{ font-family: "Noto Sans Arabic", "Noto Sans", sans-serif; direction:{direction}; text-align:{align}; font-size:12pt; line-height:1.7; color:#171717; }}
      h1 {{ font-size:22pt; }} h2 {{ font-size:17pt; }} h3 {{ font-size:14pt; }}
      p {{ margin:0 0 10pt; }} .bullet {{ margin:0 18pt 7pt; }} .space {{ height:7pt; }}
    </style></head><body>{''.join(blocks)}</body></html>'''


def set_rtl(paragraph):
    paragraph.alignment = WD_ALIGN_PARAGRAPH.RIGHT
    properties = paragraph._p.get_or_add_pPr()
    bidi = OxmlElement("w:bidi")
    bidi.set(qn("w:val"), "1")
    properties.append(bidi)


def make_docx(content: str) -> bytes:
    document = Document()
    for raw in content.splitlines():
        line = raw.strip()
        heading = re.match(r"^(#{1,3})\s+(.+)$", line)
        bullet = re.match(r"^[-*]\s+(.+)$", line)
        text = clean_line(heading.group(2) if heading else bullet.group(1) if bullet else line)
        paragraph = document.add_heading(text, level=min(len(heading.group(1)), 3)) if heading else document.add_paragraph(text, style="List Bullet" if bullet else None)
        if is_rtl(text):
            set_rtl(paragraph)
        for run in paragraph.runs:
            run.font.name = "Arial"
            run._element.rPr.rFonts.set(qn("w:cs"), "Arial")
    output = io.BytesIO()
    document.save(output)
    return output.getvalue()


@app.get("/health")
def health():
    return {"status": "ok"}


@app.post("/generate")
def generate(request: GenerateRequest, authorization: str | None = Header(default=None)):
    authorize(authorization)
    if request.format == "pdf":
        body = HTML(string=html_document(request.content)).write_pdf()
        mime = "application/pdf"
        filename = "reeka-document.pdf"
    elif request.format == "docx":
        body = make_docx(request.content)
        mime = "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
        filename = "reeka-document.docx"
    else:
        raise HTTPException(status_code=400, detail="Unsupported format")
    return Response(body, media_type=mime, headers={"Content-Disposition": f'attachment; filename="{filename}"'})
