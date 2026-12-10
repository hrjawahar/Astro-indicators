import sys, io
import pymupdf
from PIL import Image, ImageFilter

# args: outdir domainkey pdfpath
outdir, key, pdf = sys.argv[1], sys.argv[2], sys.argv[3]
doc = pymupdf.open(pdf)
page = doc[0]

# ---- Redact the birthplace line on page 1, insert "Madurai" ----
place_hits = page.search_for("Nimmiyambattu")
date_hits = page.search_for("20 April 1979")
if place_hits:
    pr = place_hits[0]
    # start the band just BELOW the date line so the date is preserved
    band = pymupdf.Rect(0, pr.y0 + 0.6, page.rect.width, pr.y1 + 2)
    page.add_redact_annot(band, fill=(1, 1, 1))
    page.apply_redactions()
    # center "Madurai" where the date line is centered
    cx = (date_hits[0].x0 + date_hits[0].x1) / 2 if date_hits else page.rect.width / 2
    fs = 11
    tw = pymupdf.get_text_length("Madurai", fontname="helv", fontsize=fs)
    page.insert_text((cx - tw / 2, pr.y1 - 1), "Madurai",
                     fontname="helv", fontsize=fs, color=(0.42, 0.42, 0.42))

def render(pg, dpi):
    pix = pg.get_pixmap(dpi=dpi)
    return Image.open(io.BytesIO(pix.tobytes("png"))).convert("RGB")

# ---- Clean hook: page 1 ----
hook = render(page, 150)
hook.save(f"{outdir}/{key}_hook.jpg", quality=88)

# ---- Blurred depth: next up-to-3 pages, stacked, blurred ----
depth_pages = []
for i in range(1, min(4, doc.page_count)):
    depth_pages.append(render(doc[i], 110))
if depth_pages:
    w = max(im.width for im in depth_pages)
    # crop each to top 70% so the stack isn't too tall
    crops = [im.crop((0, 0, im.width, int(im.height * 0.72))) for im in depth_pages]
    total_h = sum(im.height for im in crops)
    canvas = Image.new("RGB", (w, total_h), (255, 255, 255))
    y = 0
    for im in crops:
        canvas.paste(im, (0, y)); y += im.height
    canvas = canvas.filter(ImageFilter.GaussianBlur(radius=7))
    # downscale for weight
    scale = 760 / canvas.width
    canvas = canvas.resize((760, int(canvas.height * scale)))
    canvas.save(f"{outdir}/{key}_depth.jpg", quality=58)

print(f"{key}: hook + depth done, pages={doc.page_count}")
