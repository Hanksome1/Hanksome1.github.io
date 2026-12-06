"""Record line-by-line execution for a code walkthrough (sys.settrace).

    from cwtrace import record, dump
    result, events = record(lambda: f(...), "file.py", {"f", "g"}, ["x", "i"])
    dump("trace.json", files=["path/to/file.py"], traces={"main": {"file": "file.py", "events": events}}, extra=...)

Event: {"ev": "line" | "return", "line": n, "fn": name, "vars": {...}}. A "line" event fires *before* that line
runs, so vars are the state just before it; "return" carries the final state.
"""
import json
import sys
from pathlib import Path


def plain(v):
    """JSON-safe copy; ints beyond 2**53 become hex strings, unknown objects their repr()."""
    if isinstance(v, int) and not isinstance(v, bool) and abs(v) >= 1 << 53:
        return hex(v)
    if v is None or isinstance(v, (bool, int, float, str)):
        return v
    if isinstance(v, (list, tuple)):
        return [plain(x) for x in v]
    if isinstance(v, dict):
        return {str(k): plain(x) for k, x in v.items()}
    return repr(v)


def record(fn, filename, funcs=None, names=None, snap=None):
    """Call fn(); record 'line'/'return' events of funcs (None = all) defined in a file ending with filename.
    names: locals to keep (None = all). snap(frame) -> dict replaces the default {"vars": ...}."""
    events = []

    def grab(frame):
        if snap:
            return snap(frame)
        loc = frame.f_locals
        keys = names if names is not None else [k for k in loc if not k.startswith("__")]
        return {"vars": {k: plain(loc[k]) for k in keys if k in loc}}

    def local(frame, event, arg):
        if event in ("line", "return"):
            e = {"ev": event, "line": frame.f_lineno, "fn": frame.f_code.co_name}
            e.update(grab(frame))
            events.append(e)
        return local

    def glob(frame, event, arg):
        code = frame.f_code
        if code.co_filename.endswith(filename) and (funcs is None or code.co_name in funcs):
            return local
        return None

    sys.settrace(glob)
    try:
        result = fn()
    finally:
        sys.settrace(None)
    return result, events


def dump(out, files, traces, **extra):
    """files: list of paths (keyed by basename) or {name: path}."""
    items = files.items() if isinstance(files, dict) else ((Path(p).name, p) for p in files)
    data = {"files": {name: Path(p).read_text(encoding="utf-8") for name, p in items}, "traces": traces}
    data.update({k: plain(v) for k, v in extra.items()})
    Path(out).write_text(json.dumps(data, ensure_ascii=False, indent=1), encoding="utf-8")
