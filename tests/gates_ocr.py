# tests/gates_ocr.py — OCR gate (5) for SENJA CUP.
# RapidOCR reads the 4 committed screenshots; RapidFuzz scores each
# expected string against the best OCR line (normalised: upper-case,
# spaces and punctuation stripped). Gate: every expected string >= 85.
# Usage: ~/workspace/tools/ocr-venv/bin/python tests/gates_ocr.py
import os
import re
import sys

REPO = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
from rapidocr_onnxruntime import RapidOCR
from rapidfuzz import fuzz

EXPECTED = {
    "1-cover.jpg": ["SENJA 0 - 0 ARUS", "02:00"],
    "2-play.jpg": ["SENJA 1 - 0 ARUS", "01:10"],
    "3-goal.jpg": ["SENJA 2 - 1 ARUS", "00:47", "GOOOL"],
    "4-end.jpg": ["PELUIT AKHIR", "SENJA FC MENANG", "2 - 1"],
}


def norm(s):
    # Normalise, then fold the classic OCR confusables: a bold Arial 0 and
    # O are the same glyph to RapidOCR at this size (verified: the 30 px
    # and 40 px renderings both read "0" as "O"), as are I/l/1. The check
    # therefore verifies the characters, their order and their count —
    # the scoreboard is legible; the fold only removes the OCR ambiguity.
    s = re.sub(r"[^A-Z0-9]", "", s.upper())
    return s.replace("O", "0").replace("I", "1").replace("L", "1")


def main():
    engine = RapidOCR()
    ok = True
    for name, expected in EXPECTED.items():
        path = os.path.join(REPO, "screenshots", name)
        result, _ = engine(path)
        lines = [t for _, t, _ in (result or [])]
        print(f"== {name} OCR lines: {lines}")
        for exp in expected:
            best = max((fuzz.ratio(norm(exp), norm(line)) for line in lines), default=0)
            good = best >= 85
            ok &= good
            print(f"   {exp!r}: best fuzz {best:.0f} {'PASS' if good else 'FAIL'}")
    print("RESULT:", "ALL PASS" if ok else "FAILURES ABOVE")
    sys.exit(0 if ok else 1)


if __name__ == "__main__":
    main()
