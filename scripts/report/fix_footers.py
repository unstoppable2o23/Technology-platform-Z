#!/usr/bin/env python3
"""Post-process footers for WPS compatibility:
1. Map each section's footerReference to its footer XML part.
2. Roman-numeral section footer -> PAGE \\* ROMAN; decimal section -> PAGE \\* arabic.
3. Remove empty <w:pgNumType/> from sections without pageNumbers.
Usage: python3 fix_footers.py <file.docx>
"""
import re, sys, zipfile, shutil, os, tempfile

path = sys.argv[1]
tmp = tempfile.mkdtemp()
with zipfile.ZipFile(path) as z:
    z.extractall(tmp)

doc_path = os.path.join(tmp, "word", "document.xml")
with open(doc_path, encoding="utf-8") as f:
    doc = f.read()

# 1. Remove empty pgNumType (cover section artifact)
before = doc.count("<w:pgNumType/>")
doc = doc.replace("<w:pgNumType/>", "")
print(f"Removed {before} empty <w:pgNumType/>")

# 1b. De-duplicate the TOC field's first cached entry: the paragraph holding the
# TOC instrText also carries a hyperlink entry for heading #1, which the
# placeholder entries below it repeat. Strip the hyperlink so the heading
# appears exactly once before the user updates the field.
toc_para_re = re.compile(
    r"(<w:p\b[^>]*>(?:(?!</w:p>).)*?<w:instrText[^>]*>\s*TOC\b(?:(?!</w:p>).)*?</w:p>)",
    flags=re.S,
)
m = toc_para_re.search(doc)
if m:
    para = m.group(1)
    if "<w:hyperlink" in para:
        stripped = re.sub(r"<w:hyperlink\b.*?</w:hyperlink>", "", para, flags=re.S)
        doc = doc.replace(para, stripped)
        print("De-duplicated first TOC entry (removed hyperlink inside TOC field-begin paragraph)")

# 2. Find sectPr blocks in order; record fmt + footer rIds
sects = re.findall(r"<w:sectPr[^>]*>.*?</w:sectPr>", doc, flags=re.S)
rels_path = os.path.join(tmp, "word", "_rels", "document.xml.rels")
with open(rels_path, encoding="utf-8") as f:
    rels = f.read()
rid_to_target = dict(re.findall(r'<Relationship Id="([^"]+)"[^>]*Target="([^"]+)"', rels))

fmt_map = {}  # footer filename -> 'roman' | 'arabic'
for s in sects:
    fmt = None
    m = re.search(r'<w:pgNumType[^>]*w:fmt="([^"]+)"', s)
    if m:
        fmt = m.group(1)
    for rid in re.findall(r'<w:footerReference[^>]*r:id="([^"]+)"', s):
        target = rid_to_target.get(rid, "")
        fname = os.path.basename(target)
        if fmt == "upperRoman":
            fmt_map[fname] = "roman"
        elif fmt in ("decimal", None):
            fmt_map[fname] = "arabic"
print("Footer format map:", fmt_map)

# 3. Patch each footer XML's PAGE instruction
for fname, style in fmt_map.items():
    fpath = os.path.join(tmp, "word", fname)
    if not os.path.exists(fpath):
        continue
    with open(fpath, encoding="utf-8") as f:
        xml = f.read()
    switch = "ROMAN" if style == "roman" else "arabic"
    xml, n = re.subn(
        r"(<w:instrText[^>]*>)\s*PAGE\s*(</w:instrText>)",
        rf"\1 PAGE \\* {switch} \\* MERGEFORMAT \2",
        xml,
    )
    if n:
        with open(fpath, "w", encoding="utf-8") as f:
            f.write(xml)
        print(f"Patched {fname}: {n} PAGE field(s) -> \\* {switch}")

with open(doc_path, "w", encoding="utf-8") as f:
    f.write(doc)

# 4. Rezip
out = path
newzip = path + ".new"
with zipfile.ZipFile(newzip, "w", zipfile.ZIP_DEFLATED) as z:
    for root, _, files in os.walk(tmp):
        for file in files:
            full = os.path.join(root, file)
            z.write(full, os.path.relpath(full, tmp))
shutil.move(newzip, out)
shutil.rmtree(tmp)
print("OK:", out)
