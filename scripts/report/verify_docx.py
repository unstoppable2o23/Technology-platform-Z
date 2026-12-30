#!/usr/bin/env python3
"""Final verification: reopen the docx and check structure, placeholders, tables."""
import re
from docx import Document

path = "/home/z/my-project/download/EduCompass_SaaS_Transformation_Audit_and_Proposal.docx"
d = Document(path)

h1 = [p.text for p in d.paragraphs if p.style.name == "Heading 1"]
h2 = [p.text for p in d.paragraphs if p.style.name == "Heading 2"]
h3 = [p.text for p in d.paragraphs if p.style.name == "Heading 3"]
print(f"H1 ({len(h1)}):")
for t in h1: print("  ", t)
print(f"H2 count: {len(h2)} | H3 count: {len(h3)}")
print("Tables:", len(d.tables))
print("Sections:", len(d.sections))

full = "\n".join(p.text for p in d.paragraphs)
# placeholder / artifact scan
issues = []
for pat in ["XXX", "TODO", "TBD", "待补充", "【", "undefined", "NaN", "null null", "|---|", "**", "##"]:
    hits = [m.start() for m in re.finditer(re.escape(pat), full)]
    # filter legitimate words containing the pattern (e.g. 'null' inside 'nullable')
    real = [h for h in hits if pat not in ("null",) or full[max(0,h-3):h+6].strip() in ("null", "null;")]
    if pat in ("**", "##"):
        continue  # checked separately below
    if real:
        issues.append((pat, len(real), [full[h:h+40] for h in real[:2]]))
print("Placeholder/artifact issues:", issues if issues else "NONE")

md = re.findall(r"(\*\*|^#+ |\|---)", full, flags=re.M)
print("Markdown artifacts:", md[:5] if md else "NONE")

# verify every table has a non-empty header row
bad_tables = [i for i, t in enumerate(d.tables) if not t.rows or any(not c.text.strip() for c in t.rows[0].cells)]
print("Tables with empty headers:", bad_tables if bad_tables else "NONE")

words = len(re.findall(r"\w+", full)) + sum(len(re.findall(r"\w+", c.text)) for t in d.tables for r in t.rows for c in r.cells)
print("Approx word count (body+tables):", words)
