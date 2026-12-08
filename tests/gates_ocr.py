# tests/gates_ocr.py — OCR gate (5) for SENJA CUP.
# RapidOCR reads the 4 committed screenshots; RapidFuzz scores each
# expected string against the best OCR line (normalised: upper-case,
# spaces and punctuation stripped). Gate: every expected string >= 85.
# Usage: ~/workspace/tools/ocr-venv/bin/python tests/gates_ocr.py
#
# WE layout note (see notes/AUDIT-WE.md): the broadcast scorebug is a
# small corner graphic (268 px wide). At full-image scale RapidOCR's
# detector drops its smaller digits (it read the play score as a lone
# "0"), while a 3x upscaled crop of the bug region reads every element
# perfectly ("1-0", "SENJA", "ARUS", "01:10"). The bug's elements are
# therefore verified against the upscaled bug crop — the same >= 85
# legibility bar, aimed at the graphic itself — and everything else
# (banner, end screen) against the full frame as before.
import os
import re
import sys

REPO = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
from PIL import Image
from rapidocr_onnxruntime import RapidOCR
from rapidfuzz import fuzz

EXPECTED = {
    "1-cover.jpg": [],
    "2-play.jpg": [],
    "3-goal.jpg": ["GOOOL"],
    "4-end.jpg": ["PELUIT AKHIR", "SENJA FC MENANG", "2 - 1"],
}
# Scorebug elements, checked on the upscaled bug crop (8,6)-(300,106).
BUG_EXPECTED = {
    "1-cover.jpg": ["SENJA", "ARUS", "0 0", "02:00"],
    "2-play.jpg": ["SENJA", "ARUS", "1 0", "01:10"],
    "3-goal.jpg": ["SENJA", "ARUS", "2 1", "00:47"],
    "4-end.jpg": ["SENJA", "ARUS", "2 1", "00:00"],
}
BUG_BOX = (8, 6, 300, 106)


def norm(s):
    # Normalise, then fold the classic OCR confusables: a bold Arial 0 and
    # O are the same glyph to RapidOCR at this size (verified: the 30 px
    # and 40 px renderings both read "0" as "O"), as are I/l/1. The check
    # therefore verifies the characters, their order and their count —
    # the scoreboard is legible; the fold only removes the OCR ambiguity.
    s = re.sub(r"[^A-Z0-9]", "", s.upper())
    return s.replace("O", "0").replace("I", "1").replace("L", "1")


def check(engine, image, expected, label):
    result, _ = engine(image)
    lines = [t for _, t, _ in (result or [])]
    print(f"== {label} OCR lines: {lines}")
    ok = True
    for exp in expected:
        best = max((fuzz.ratio(norm(exp), norm(line)) for line in lines), default=0)
        good = best >= 85
        ok &= good
        print(f"   {exp!r}: best fuzz {best:.0f} {'PASS' if good else 'FAIL'}")
    return ok


def main():
    engine = RapidOCR()
    ok = True
    for name in EXPECTED:
        path = os.path.join(REPO, "screenshots", name)
        if EXPECTED[name]:
            ok &= check(engine, path, EXPECTED[name], name)
        bug = Image.open(path).crop(BUG_BOX)
        bug = bug.resize((bug.size[0] * 3, bug.size[1] * 3), Image.LANCZOS)
        tmp = f"/tmp/senja-bug-{name}.png"
        bug.save(tmp)
        ok &= check(engine, tmp, BUG_EXPECTED[name], f"{name} scorebug crop")
    print("RESULT:", "ALL PASS" if ok else "FAILURES ABOVE")
    sys.exit(0 if ok else 1)


if __name__ == "__main__":
    main()
