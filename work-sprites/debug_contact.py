# debug_contact.py — render every detected component of every sheet,
# keyed out, onto a green contact sheet for visual verification.
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from slice_sprites import SHEETS, components, cut_frame  # noqa: E402
import glob  # noqa: E402
from PIL import Image, ImageDraw  # noqa: E402

HERE = os.path.dirname(os.path.abspath(__file__))
counts = {"senja": 9, "arus": 7, "gk-senja": 8, "gk-arus": 8}
rows = []
for name, pattern in SHEETS.items():
    path = sorted(glob.glob(os.path.join(HERE, pattern)))[0]
    img = Image.open(path)
    comps = components(img, counts[name])
    frames = [cut_frame(img, c) for c in comps]
    rows.append((name, frames))

cell_h = 240
cell_w = 240
sheet = Image.new("RGB", (cell_w * 9, cell_h * len(rows)), (40, 90, 40))
d = ImageDraw.Draw(sheet)
for r, (name, frames) in enumerate(rows):
    for i, f in enumerate(frames):
        g = f.copy()
        g.thumbnail((cell_w - 8, cell_h - 24))
        x = i * cell_w + (cell_w - g.size[0]) // 2
        y = r * cell_h + (cell_h - 20 - g.size[1])
        sheet.paste(g, (x, y), g)
        d.text((i * cell_w + 6, r * cell_h + 4), f"{name} [{i}]", fill=(255, 255, 0))
sheet.save(os.path.join(HERE, "contact.png"))
print("wrote contact.png", sheet.size)
