#!/usr/bin/env python3
"""Izradi A3 plakate (PDF + JPG pregled) za sve logotipe iz assets/data.js.

Pokretanje iz korijena projekta:  python3 alati/plakati.py
Treba: Google Chrome i lokalni poslužitelj na http://localhost:8765
       (npr. python3 -m http.server 8765), jer se font DM Sans učitava s Google Fonts.
"""
import base64, json, os, re, subprocess, sys, tempfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
BASE = "http://localhost:8765/"

src = open(os.path.join(ROOT, "assets/data.js"), encoding="utf-8").read()
data = json.loads(src[src.index("["):src.rindex("]") + 1])

TEMPLATE = """<!DOCTYPE html><html lang="hr"><head><meta charset="utf-8">
<link href="https://fonts.googleapis.com/css2?family=DM+Sans:opsz,wght@9..40,600&display=block" rel="stylesheet">
<style>
@page {{ size: 297mm 420mm; margin: 0; }}
* {{ margin: 0; padding: 0; box-sizing: border-box; }}
html, body {{ width: 297mm; height: 420mm; background: #fff; }}
.p {{ position: relative; width: 297mm; height: 420mm; overflow: hidden; }}
.t {{ position: absolute; top: 16mm; left: 16mm;
      font: 600 15pt/1 "DM Sans", sans-serif; letter-spacing: .05em; color: #000; }}
.l {{ position: absolute; left: 50%; top: 50%; width: 250mm; height: 250mm;
      transform: translate(-50%, -50%); object-fit: contain; }}
</style></head><body><div class="p">
<div class="t">SENJSKI GRAFIČKI ARHIV</div>
<img class="l" src="{logo}" alt="">
</div></body></html>"""

def crno_bijelo(svg):
    """Čisto crno-bijeli vektor: svijetle boje -> bijelo, tamne -> crno,
    poluprozirni dijelovi (opacity < .5) izbačeni."""
    def boja(m):
        h = m.group(2)
        if len(h) == 3: h = "".join(c * 2 for c in h)
        r, g, b = (int(h[k:k + 2], 16) / 255 for k in (0, 2, 4))
        return m.group(1) + ("#ffffff" if .2126 * r + .7152 * g + .0722 * b > .5 else "#000000")
    svg = re.sub(r'((?:fill|stroke|stop-color)\s*[=:]\s*"?)#([0-9a-fA-F]{6}|[0-9a-fA-F]{3})\b', boja, svg)
    svg = re.sub(r'<(path|rect|circle|ellipse|polygon|g)\b[^>]*\bopacity="0?\.[0-4]\d*"[^>]*/>', "", svg)
    svg = re.sub(r'\s(?:fill-)?opacity="[^"]*"', "", svg)
    return svg

os.makedirs(os.path.join(ROOT, "plakati"), exist_ok=True)
tmp = tempfile.mkdtemp()
for d in data:
    if not d.get("slika"):
        continue
    slug = d["slug"]
    html = os.path.join(ROOT, f"_plakat_{slug}.html")   # privremeno, da se servira s localhosta
    svg = crno_bijelo(open(os.path.join(ROOT, d["slika"]), encoding="utf-8").read())
    logo = "data:image/svg+xml;base64," + base64.b64encode(svg.encode()).decode()
    open(html, "w", encoding="utf-8").write(TEMPLATE.format(logo=logo))
    url = BASE + os.path.basename(html)
    pdf = os.path.join(ROOT, "plakati", f"{slug}.pdf")
    png = os.path.join(tmp, f"{slug}.png")
    common = [CHROME, "--headless=new", "--disable-gpu", "--hide-scrollbars",
              f"--user-data-dir={tmp}/chrome", "--virtual-time-budget=8000"]
    try:
        subprocess.run(common + ["--no-pdf-header-footer", f"--print-to-pdf={pdf}", url],
                       check=True, capture_output=True)
        subprocess.run(common + ["--window-size=1122,1587", f"--screenshot={png}", url],
                       check=True, capture_output=True)
        subprocess.run(["sips", "-Z", "900", "-s", "format", "jpeg", "-s", "formatOptions", "82",
                        png, "--out", os.path.join(ROOT, "plakati", f"{slug}.jpg")],
                       check=True, capture_output=True)
        print("✓", slug)
    finally:
        os.remove(html)
