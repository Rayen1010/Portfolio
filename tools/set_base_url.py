"""Change the public address of the site everywhere it is written.

Canonical links, Open Graph tags, JSON-LD, sitemap.xml and 404.html need absolute
URLs. The current address is read from the canonical link in index.html, so that
link is the single source. Everything else on the site uses relative paths.

Usage:
    python tools/set_base_url.py https://example.com/
    python tools/set_base_url.py            # print the current address
"""

import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
FILES = ["index.html", "404.html", "sitemap.xml", *(f"work/{p.name}" for p in sorted((ROOT / "work").glob("*.html")))]


def main() -> int:
    index = (ROOT / "index.html").read_text(encoding="utf-8")
    current = re.search(r'<link rel="canonical" href="([^"]+)">', index).group(1)
    if len(sys.argv) < 2:
        print(current)
        return 0
    new = sys.argv[1].rstrip("/") + "/"
    if not re.fullmatch(r"https?://[^\s\"'<>]+/", new):
        print("Give a full address, such as https://example.com/", file=sys.stderr)
        return 1
    for name in FILES:
        path = ROOT / name
        text = path.read_text(encoding="utf-8")
        path.write_text(text.replace(current, new), encoding="utf-8", newline="\n")
        print(f"{name}: {text.count(current)} replaced")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
