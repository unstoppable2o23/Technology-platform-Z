#!/usr/bin/env python3
"""Programmatic visual checks on rendered report pages:
- blank page detection (non-white pixel ratio)
- content coverage per page
"""
import glob
from PIL import Image

pages = sorted(glob.glob("/tmp/render/page-*.jpg"))
print(f"{'page':>6} {'nonwhite%':>10}  verdict")
issues = []
for p in pages:
    im = Image.open(p).convert("L")
    px = list(im.getdata())
    n = len(px)
    nonwhite = sum(1 for v in px if v < 245) / n * 100
    verdict = "OK" if nonwhite > 1.0 else "NEARLY-BLANK"
    if nonwhite <= 1.0:
        issues.append(p)
    print(f"{p.split('/')[-1]:>6} {nonwhite:9.2f}%  {verdict}")
print()
print("Issues:", issues if issues else "none — all pages have content")
