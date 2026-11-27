"""Usage: python3 -I tools/set-domain.py example.co.il
Replaces the DOMAIN placeholder in all pages (incl. en/ and he/ privacy pages), sitemap.xml, robots.txt, llms.txt
and tools/build-i18n.py, so a later rebuild of the translations keeps the real domain."""
import sys, pathlib
if len(sys.argv) != 2 or "/" in sys.argv[1] or "." not in sys.argv[1]:
    sys.exit("give a bare domain, e.g. example.co.il")
root = pathlib.Path(__file__).resolve().parent.parent
n = 0
for p in list(root.glob("*.html")) + list(root.glob("*/*.html")) + [root / "sitemap.xml", root / "robots.txt", root / "llms.txt", root / "site.webmanifest", root / "tools" / "build-i18n.py"]:
    if "_old" in p.parts or not p.exists():
        continue
    s = p.read_text(encoding="utf-8")
    if "DOMAIN" in s:
        p.write_text(s.replace("DOMAIN", sys.argv[1]), encoding="utf-8"); n += 1
print("updated", n, "files")
