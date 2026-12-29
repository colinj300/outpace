import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

import build

result = build.build(Path("data"), Path("site"))
print(result)
for line in build.check_links(Path("site"))[:25]:
    print("BROKEN", line)
