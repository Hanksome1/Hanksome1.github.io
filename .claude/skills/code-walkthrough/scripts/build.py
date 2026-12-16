"""Check and assemble a code walkthrough into one self-contained HTML file.

    python3 build.py <dir> [out.html]      # reads <dir>/page.html, steps.json, trace.json → <dir>/index.html

Every ref, mark text, scrub range and section placeholder is checked first, so mistakes show up here
instead of as a blank stage. Each <!--X:step--> becomes a static excerpt of that step's focus lines
(the page still reads in order without JavaScript)."""
import html
import json
import re
import sys
from pathlib import Path

skill = Path(__file__).resolve().parents[1]
d = Path(sys.argv[1]).resolve()
out = Path(sys.argv[2]) if len(sys.argv) > 2 else d / "index.html"
cfg = json.loads((d / "steps.json").read_text(encoding="utf-8"))
trace = json.loads((d / "trace.json").read_text(encoding="utf-8"))
page = (d / "page.html").read_text(encoding="utf-8")
lines = {name: src.rstrip("\n").split("\n") for name, src in trace["files"].items()}
errors = []


def ref(r, where):
    m = re.fullmatch(r"(.+?):(\d+)(?:-(\d+))?", r)
    if not m:
        return errors.append(f"{where}: bad ref {r!r} (want 'file:a' or 'file:a-b')")
    name, a, b = m.group(1), int(m.group(2)), int(m.group(3) or m.group(2))
    if name not in cfg["files"] or name not in lines:
        return errors.append(f"{where}: {name} is not in steps.files and trace.files")
    if not 1 <= a <= b <= len(lines[name]):
        return errors.append(f"{where}: {r} is outside 1..{len(lines[name])}")
    return name, a, b


chapters = {c["id"] for c in cfg["chapters"]}
for c in cfg["chapters"]:
    if c.get("region"):
        ref(c["region"], f"chapter {c['id']}")
seen = set()
for s in cfg["steps"]:
    w = f"step {s['id']}"
    if s["id"] in seen:
        errors.append(f"{w}: duplicate id")
    seen.add(s["id"])
    if s.get("ch") not in chapters:
        errors.append(f"{w}: ch {s.get('ch')!r} is not a chapter id")
    for tag in (f"<!--X:{s['id']}-->", f'data-step="{s["id"]}"'):
        if tag not in page:
            errors.append(f"{w}: page.html has no {tag}")
    if s["focus"] != "*":
        r = ref(s["focus"], w)
        if r and s.get("tok") and s["tok"] not in lines[r[0]][r[1] - 1]:
            errors.append(f"{w}: tok {s['tok']!r} is not on {s['focus'].split('-')[0]}")
    for m in s.get("marks", []):
        r = ref(m[1], f"{w} mark {m[0]}")
        if r and len(m) > 2 and m[2] not in lines[r[0]][r[1] - 1]:
            errors.append(f"{w} mark {m[0]}: {m[2]!r} is not on line {r[1]} of {r[0]}")
    sc = s.get("scrub")
    if sc:
        t = trace.get("traces", {}).get(sc["trace"])
        if not t:
            errors.append(f"{w}: no trace {sc['trace']!r} in trace.json")
        else:
            n = len(t["events"])
            if t.get("file") not in lines:
                errors.append(f"{w}: trace {sc['trace']!r} file {t.get('file')!r} is not in trace.files")
            if not 0 <= sc.get("from", 0) < sc.get("to", n - 1) < n:
                errors.append(f"{w}: scrub {sc.get('from', 0)}..{sc.get('to')} is outside 0..{n - 1}")
if errors:
    sys.exit("build failed:\n  " + "\n  ".join(errors))


def excerpt(r):
    name, a, b = re.fullmatch(r"(.+?):(\d+)(?:-(\d+))?", r).groups()
    a, b = int(a), int(b or a)
    body = "\n".join(f'<span class="no">{n:>3}</span>  {html.escape(lines[name][n - 1])}' for n in range(a, b + 1))
    return f'<figure class="excerpt"><figcaption>{name} · {a}–{b}</figcaption><pre><code>{body}</code></pre></figure>'


for s in cfg["steps"]:
    page = page.replace(f"<!--X:{s['id']}-->", "" if s["focus"] == "*" else excerpt(s["focus"]))
data = json.dumps({"cfg": cfg, "trace": trace}, ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/")
page = page.replace("/*DATA*/", data)
page = page.replace("/*ENGINE_CSS*/", (skill / "engine.css").read_text(encoding="utf-8"))
page = page.replace("/*ENGINE_JS*/", (skill / "engine.js").read_text(encoding="utf-8"))
out.write_text(page, encoding="utf-8")
print(f"{out}: {len(page.encode()) / 1024:.0f} KB, {len(cfg['steps'])} steps")
