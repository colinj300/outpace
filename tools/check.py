"""Build the site and list internal links that go nowhere. Exit 1 if any do."""

import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

import build  # noqa: E402

print(build.build(ROOT / "data", ROOT / "site"))
broken = build.check_links(ROOT / "site")
for line in broken[:25]:
    print("BROKEN", line)
sys.exit(1 if broken else 0)
