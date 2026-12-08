# slice_sprites.py — cut the generated chroma-blue sprite sheets into
# transparent, baseline-aligned game strips with PIL.
#   python3 slice_sprites.py
# Reads media-generation-sheet-*.png in this folder, writes
# game/assets/{senja,arus,gk-senja,gk-arus}.png (frame 0 = idle,
# frames 1..n = run cycle) and prints per-sheet diagnostics.
import glob
import json
import math
import os

from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "..", "game", "assets")
TARGET_H = 112  # on-strip frame height in px (drawn ~46 px tall in game)

SHEETS = {
    "senja": "media-generation-sheet-senja-0-*.png",
    "arus": "media-generation-sheet-arus-0-*.png",
    "gk-senja": "media-generation-sheet-gk-senja-0-*.png",
    "gk-arus": "media-generation-sheet-gk-arus-0-*.png",
}
# Frame selection per sheet: component indices (left to right) chosen by
# inspecting the generated sheets — index of the idle frame and the run
# cycle. Verified against the diagnostics printed below.
SELECT = {
    "senja": {"idle": 0, "run": [2, 3, 4, 5, 6, 7]},
    "arus": {"idle": 0, "run": [2, 3, 4, 5]},
    "gk-senja": {"idle": 0, "run": [1, 2, 3, 4, 5, 6]},
    "gk-arus": {"idle": 0, "run": [1, 2, 3, 4, 5, 6]},
}


def components(img, count):
    """Split a chroma sheet into `count` figures: start from equal
    vertical bands, then snap each interior boundary to the emptiest
    column nearby (the valley between two figures)."""
    rgb = img.convert("RGB")
    w, h = rgb.size
    px = rgb.load()
    # Background colour from the corners (they are always backdrop).
    bg = px[2, 2]
    col_fg = [0] * w
    for x in range(w):
        cnt = 0
        for y in range(0, h, 2):
            r, g, b = px[x, y]
            d = math.sqrt((r - bg[0]) ** 2 + (g - bg[1]) ** 2 + (b - bg[2]) ** 2)
            if d > 70:
                cnt += 1
        col_fg[x] = cnt
    band = w / count
    bounds = [0]
    for i in range(1, count):
        nominal = int(i * band)
        lo = max(bounds[-1] + 10, int(nominal - band * 0.32))
        hi = min(w - 10, int(nominal + band * 0.32))
        valley = min(range(lo, hi), key=lambda x: col_fg[x])
        bounds.append(valley)
    bounds.append(w)
    groups = [(bounds[i], bounds[i + 1] - 1) for i in range(count)]
    comps = []
    for (x0, x1) in groups:
        ys = []
        for x in range(x0, x1 + 1):
            for y in range(h):
                r, g, b = px[x, y]
                d = math.sqrt((r - bg[0]) ** 2 + (g - bg[1]) ** 2 + (b - bg[2]) ** 2)
                if d > 70:
                    ys.append(y)
        if not ys:
            continue
        comps.append({"x0": x0, "x1": x1, "y0": min(ys), "y1": max(ys),
                      "w": x1 - x0 + 1, "h": max(ys) - min(ys) + 1, "bg": bg})
    return comps


def cut_frame(img, comp):
    """Crop one component and key out the blue with a soft alpha ramp
    plus a blue despill on the fringe."""
    rgb = img.convert("RGB")
    x0, y0, x1, y1 = comp["x0"], comp["y0"], comp["x1"], comp["y1"]
    crop = rgb.crop((x0, y0, x1 + 1, y1 + 1))
    bg = comp["bg"]
    out = Image.new("RGBA", crop.size)
    src = crop.load()
    dst = out.load()
    for yy in range(crop.size[1]):
        for xx in range(crop.size[0]):
            r, g, b = src[xx, yy]
            d = math.sqrt((r - bg[0]) ** 2 + (g - bg[1]) ** 2 + (b - bg[2]) ** 2)
            if d <= 45:
                a = 0
            elif d >= 115:
                a = 255
            else:
                a = int((d - 45) / 70 * 255)
            if 0 < a < 255:
                # Despill: pull the blue channel down toward the other two.
                b = min(b, int((r + g) / 2 + 24))
            dst[xx, yy] = (r, g, b, a)
    return keep_largest(out)


def keep_largest(rgba):
    """Drop stray neighbour body parts that leaked across the band
    boundary: keep only the largest connected alpha component
    (labelled on a half-resolution mask, 8-connectivity)."""
    import numpy as np
    from collections import deque

    arr = np.array(rgba)
    alpha = arr[:, :, 3]
    small = alpha[::2, ::2] > 10
    h, w = small.shape
    labels = np.zeros((h, w), dtype=np.int32)
    sizes = {}
    cur = 0
    for sy in range(h):
        for sx in range(w):
            if not small[sy, sx] or labels[sy, sx]:
                continue
            cur += 1
            n = 0
            q = deque([(sx, sy)])
            labels[sy, sx] = cur
            while q:
                cx, cy = q.popleft()
                n += 1
                for dy in (-1, 0, 1):
                    for dx in (-1, 0, 1):
                        nx, ny = cx + dx, cy + dy
                        if 0 <= nx < w and 0 <= ny < h and small[ny, nx] and not labels[ny, nx]:
                            labels[ny, nx] = cur
                            q.append((nx, ny))
            sizes[cur] = n
    if not sizes:
        return rgba
    best = max(sizes, key=sizes.get)
    keep_small = labels == best
    keep = np.repeat(np.repeat(keep_small, 2, axis=0), 2, axis=1)
    keep = keep[: alpha.shape[0], : alpha.shape[1]]
    arr[:, :, 3] = np.where(keep, alpha, 0)
    return Image.fromarray(arr, "RGBA")


def main():
    os.makedirs(OUT, exist_ok=True)
    analysed = {}
    global_max_h = 0
    counts = {"senja": 9, "arus": 7, "gk-senja": 8, "gk-arus": 8}
    for name, pattern in SHEETS.items():
        path = sorted(glob.glob(os.path.join(HERE, pattern)))[0]
        img = Image.open(path)
        comps = components(img, counts[name])
        analysed[name] = (img, comps)
        global_max_h = max(global_max_h, max(c["h"] for c in comps))
        print(f"{name}: {len(comps)} components, sheet {img.size}")
        for i, c in enumerate(comps):
            print(f"   [{i}] w={c['w']} h={c['h']} ratio={c['w']/c['h']:.2f}")
    scale = TARGET_H / global_max_h
    print(f"global scale {scale:.3f} (tallest figure {global_max_h}px -> {TARGET_H}px)")

    meta = {}
    for name, (img, comps) in analysed.items():
        sel = SELECT[name]
        order = [sel["idle"]] + sel["run"]
        frames = []
        cell_w = 0
        for idx in order:
            f = cut_frame(img, comps[idx])
            nw = max(1, round(f.size[0] * scale))
            nh = max(1, round(f.size[1] * scale))
            f = f.resize((nw, nh), Image.LANCZOS)
            frames.append(f)
            cell_w = max(cell_w, nw)
        cell_w += 4
        strip = Image.new("RGBA", (cell_w * len(frames), TARGET_H), (0, 0, 0, 0))
        for i, f in enumerate(frames):
            x = i * cell_w + (cell_w - f.size[0]) // 2
            y = TARGET_H - f.size[1]  # common baseline at the strip bottom
            strip.paste(f, (x, y), f)
        q = strip.quantize(colors=256, method=Image.FASTOCTREE)
        out_path = os.path.join(OUT, f"{name}.png")
        q.save(out_path, optimize=True)
        meta[name] = {"frames": len(frames), "cell": cell_w, "height": TARGET_H}
        print(f"{name}: {len(frames)} frames, cell {cell_w}x{TARGET_H}, "
              f"{os.path.getsize(out_path)} bytes -> {out_path}")
    with open(os.path.join(OUT, "sprites.json"), "w") as fh:
        json.dump(meta, fh, indent=1)
    print("done")


if __name__ == "__main__":
    main()
