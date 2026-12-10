import sys, io
import pymupdf
from PIL import Image, ImageFilter

# args: outdir domainkey pdfpath
outdir, key, pdf = sys.argv[1], sys.argv[2], sys.argv[3]

NEW_DATE = "14 April 1979 at 2:35 PM"
NEW_PLACE = "Madurai"
PLACE_TOKENS = ["Nimmiyambattu", "Government Hospital", "Vaniyambadi",
                "Madurai", "Tamil Nadu", "Puluguberpalli"]
GRAY = (0.42, 0.42, 0.42)

doc = pymupdf.open(pdf)
page = doc[0]
W = page.rect.width

# collect header text lines with bboxes
lines = []
for b in page.get_text("dict")["blocks"]:
    for l in b.get("lines", []):
        txt = "".join(s["text"] for s in l["spans"])
        lines.append((txt, pymupdf.Rect(l["bbox"])))

date_line = next((L for L in lines if "1979" in L[0]), None)
# place line = a non-date line that holds a place token (nearest the top)
place_line = next((L for L in lines
                   if L is not date_line and any(t in L[0] for t in PLACE_TOKENS)), None)

combined = bool(date_line and any(t in date_line[0] for t in PLACE_TOKENS))

def band(r):
    return pymupdf.Rect(0, r.y0 - 0.3, W, r.y1 + 0.3)

# add redaction annots first, apply once, then re-insert text
if date_line:
    page.add_redact_annot(band(date_line[1]), fill=(1, 1, 1))
if place_line and not combined:
    page.add_redact_annot(band(place_line[1]), fill=(1, 1, 1))
page.apply_redactions()

def put(text, r, fs=11):
    tw = pymupdf.get_text_length(text, fontname="helv", fontsize=fs)
    page.insert_text((W / 2 - tw / 2, r.y1 - 2.5), text,
                     fontname="helv", fontsize=fs, color=GRAY)

if date_line:
    put(NEW_DATE + (" · " + NEW_PLACE if combined else ""), date_line[1])
if place_line and not combined:
    put(NEW_PLACE, place_line[1])

def render(pg, dpi):
    pix = pg.get_pixmap(dpi=dpi)
    return Image.open(io.BytesIO(pix.tobytes("png"))).convert("RGB")

# Adaptive hook: page 1 always; add page 2 when the snapshot/at-a-glance
# content lives there (some reports put page 1 as just header + nav cards).
SNAP = ["In one line", "At a Glance", "At a glance", "biggest strength", "Life arc"]
p1_text = page.get_text()
hook_n = 1 if any(t in p1_text for t in SNAP) else min(2, doc.page_count)

hook_imgs = [render(page, 150)] + [render(doc[i], 150) for i in range(1, hook_n)]
if len(hook_imgs) == 1:
    hook_imgs[0].save(f"{outdir}/{key}_hook.jpg", quality=88)
else:
    w = max(im.width for im in hook_imgs)
    hc = Image.new("RGB", (w, sum(im.height for im in hook_imgs)), (255, 255, 255))
    y = 0
    for im in hook_imgs:
        hc.paste(im, (0, y)); y += im.height
    if hc.width > 1000:  # cap weight on tall stacked hooks; text stays readable
        hc = hc.resize((1000, int(hc.height * 1000 / hc.width)))
    hc.save(f"{outdir}/{key}_hook.jpg", quality=82)

# blurred depth: the up-to-3 pages AFTER the hook, top 72%, stacked + blurred
depth = [render(doc[i], 110) for i in range(hook_n, min(hook_n + 3, doc.page_count))]
if depth:
    crops = [im.crop((0, 0, im.width, int(im.height * 0.72))) for im in depth]
    w = max(im.width for im in crops)
    canvas = Image.new("RGB", (w, sum(im.height for im in crops)), (255, 255, 255))
    y = 0
    for im in crops:
        canvas.paste(im, (0, y)); y += im.height
    canvas = canvas.filter(ImageFilter.GaussianBlur(radius=7))
    canvas = canvas.resize((760, int(canvas.height * 760 / canvas.width)))
    canvas.save(f"{outdir}/{key}_depth.jpg", quality=58)

print(f"{key}: date->{NEW_DATE}, place->{NEW_PLACE}, combined={combined}, pages={doc.page_count}")
