"""Run the example once and record what the page shows: python3 make_trace.py → trace.json.
For real code: sys.path.insert(0, <repo>), import it, and record the functions each chapter talks about."""
from pathlib import Path

import search
from cwtrace import dump, record

here = Path(__file__).resolve().parent
a, x = [3, 8, 12, 15, 21, 30, 34, 40], 20
i, ev = record(lambda: search.insort(list(a), x), "search.py", {"bisect_left"}, ["x", "lo", "hi", "mid"])
dump(here / "trace.json", files=[here / "search.py"],
     traces={"search": {"file": "search.py", "events": ev}}, a=a, x=x, index=i)
print(len(ev), "events; insert at", i)
