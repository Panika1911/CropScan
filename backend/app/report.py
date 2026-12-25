"""PDF report built with ReportLab."""
import base64
import io
from xml.sax.saxutils import escape

from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.units import mm
from reportlab.platypus import Image, KeepTogether, Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle

GREEN, GOLD, PALE = colors.HexColor("#0B3B2E"), colors.HexColor("#F2B632"), colors.HexColor("#EEF4EC")
LEVEL = {"None": "#2F7D4F", "Mild": "#2F7D4F", "Moderate": "#B86E00", "Severe": "#B3382C"}
BODY = ParagraphStyle("b", fontName="Helvetica", fontSize=10, leading=14)
SMALL = ParagraphStyle("s", parent=BODY, fontSize=8.5, leading=12, textColor=colors.HexColor("#5A6B62"))
H2 = ParagraphStyle("h", parent=BODY, fontName="Helvetica-Bold", fontSize=12.5, leading=16, textColor=GREEN, spaceBefore=9, spaceAfter=4)
WIDTH = A4[0] - 36 * mm - 12


def text(v, n=600):
    # Built-in PDF fonts cover Latin-1 only.
    return escape(str(v if v is not None else "")[:n].encode("latin-1", "replace").decode("latin-1"))


def picture(url, w):
    try:
        raw = base64.b64decode(url.split(",", 1)[1])
        img = Image(io.BytesIO(raw))
        s = min(w / img.imageWidth, 62 * mm / img.imageHeight)
        img.drawWidth, img.drawHeight = img.imageWidth * s, img.imageHeight * s
        return img
    except Exception:
        return Paragraph("Photo not available", SMALL)


def table(rows, widths, head=False):
    st = [("VALIGN", (0, 0), (-1, -1), "TOP"), ("LINEBELOW", (0, 0), (-1, -1), 0.4, colors.HexColor("#C9D6CC")),
          ("TOPPADDING", (0, 0), (-1, -1), 3.5), ("BOTTOMPADDING", (0, 0), (-1, -1), 3.5)]
    if head:
        st.append(("BACKGROUND", (0, 0), (-1, 0), PALE))
    return Table([[Paragraph(str(c), BODY) for c in r] for r in rows], widths, style=TableStyle(st), hAlign="LEFT")


def bullets(items):
    return [Paragraph(f"&bull;&nbsp; {text(i)}", ParagraphStyle("li", parent=BODY, leftIndent=10, firstLineIndent=-10)) for i in items]


def frame(c, doc):
    w, h = A4
    c.setFillColor(GREEN); c.rect(0, h - 24 * mm, w, 24 * mm, stroke=0, fill=1)
    c.setFillColor(GOLD); c.rect(0, h - 25 * mm, w, 1 * mm, stroke=0, fill=1)
    c.setFillColor(colors.white); c.setFont("Times-Bold", 20); c.drawString(18 * mm, h - 13 * mm, "CropScan")
    c.setFont("Helvetica", 9); c.drawString(18 * mm, h - 19 * mm, "Crop leaf disease report")
    c.setFillColor(colors.HexColor("#5A6B62")); c.setFont("Helvetica", 7.5)
    c.drawString(18 * mm, 10 * mm, "AI guidance only. Confirm with an agriculture officer or Krishi Vigyan Kendra before spraying.")
    c.drawRightString(w - 18 * mm, 10 * mm, f"Page {doc.page}")


def build(d):
    m, soil = d.get("metrics") or {}, d.get("soil") or {}
    conf = f"{float(d.get('confidence') or 0) * 100:.1f}%"
    sev = str(d.get("severity", "None"))
    if d.get("uncertain") and not d.get("healthy"):
        sev = "Not graded, low confidence"
    out = io.BytesIO()
    doc = SimpleDocTemplate(out, pagesize=A4, leftMargin=18 * mm, rightMargin=18 * mm, topMargin=31 * mm,
                            bottomMargin=17 * mm, title="CropScan report", author="CropScan")
    s = [table([["Date", text(d.get("created", ""))], ["Region", text(soil.get("region", "Not given"))],
                ["Model", "CropScan CNN (MobileNetV2, 38 PlantVillage classes)"]], [32 * mm, WIDTH - 32 * mm]), Spacer(1, 9)]
    title = ParagraphStyle("t", parent=BODY, fontName="Helvetica-Bold", fontSize=16, leading=20, textColor=colors.white)
    line = ParagraphStyle("l", parent=BODY, textColor=colors.white)
    s.append(Table([[Paragraph(text(d.get("disease_name")), title)], [Paragraph(f"Confidence {conf} &nbsp;&nbsp; Severity: {text(sev)}", line)]],
                   [WIDTH], hAlign="LEFT", style=TableStyle([("BACKGROUND", (0, 0), (-1, -1), colors.HexColor(LEVEL.get(sev, "#0B3B2E"))),
                                              ("LEFTPADDING", (0, 0), (-1, -1), 10), ("TOPPADDING", (0, 0), (-1, -1), 7), ("BOTTOMPADDING", (0, 0), (-1, -1), 7)])))
    for w in (d.get("warnings") or [])[:4]:
        s.append(Paragraph("<b>Note:</b> " + text(w), BODY))
    if d.get("image"):
        half = WIDTH / 2
        s += [Spacer(1, 8), Table([[picture(d["image"], half - 8), picture(d.get("heatmap") or "", half - 8)],
                                  [Paragraph("Leaf photo", SMALL), Paragraph("Heat map: bright areas influenced the result most", SMALL)]], [half, half])]
    s += [Paragraph("About this result", H2), table([["Type", text(d.get("type"))], ["Cause", text(d.get("cause"))],
          ["Symptoms", text(d.get("symptoms"))], ["What to do", text(d.get("recommendation"))]], [32 * mm, WIDTH - 32 * mm])]
    for name, key in (("Chemical options", "chemical_treatment"), ("Organic options", "organic_treatment"), ("Prevention", "prevention")):
        items = [i for i in (d.get(key) or []) if isinstance(i, str)][:8]
        if items:
            s.append(KeepTogether([Paragraph(name, H2), *bullets(items)]))
    if d.get("chemical_treatment"):
        s.append(Paragraph("Use only products registered for this crop in your state. Follow the label for dose, waiting period and protective gear.", SMALL))
    if soil:
        s.append(KeepTogether([Paragraph("Soil advice", H2), Paragraph(f"<b>{text(soil.get('soil'))}.</b> {text(soil.get('advice'))}", BODY)]))
    rows = [["Match", "Crop", "Condition", "Confidence"]] + [
        [str(i + 1), text(t.get("crop")), text(t.get("disease")), f"{float(t.get('confidence', 0)) * 100:.2f}%"]
        for i, t in enumerate((d.get("top5") or [])[:5])]
    s.append(KeepTogether([Paragraph("Closest matches", H2), table(rows, [18 * mm, 45 * mm, WIDTH - 93 * mm, 30 * mm], True)]))
    if m:
        s.append(KeepTogether([Paragraph("Performance", H2), table([["Total time", f"{text(m.get('latency_ms'))} ms"], ["Model time", f"{text(m.get('inference_ms'))} ms"],
                 ["Throughput", f"{text(m.get('throughput'))} images per second"], ["Memory", f"{text(m.get('memory_mb'))} MB"]], [45 * mm, WIDTH - 45 * mm])]))
    doc.build(s, onFirstPage=frame, onLaterPages=frame)
    return out.getvalue()
