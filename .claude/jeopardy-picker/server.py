"""Static server for the picker that keeps the picks on disk.

Every open copy of the page sends small changes (POST /change), which are merged into
saves/<name>.json under a lock, so two tabs or browsers can never overwrite each other.
Every change is also appended to saves/<name>-journal.jsonl, so nothing is ever lost.

POST /change?name=X   body {"op": "like", "id", "on"} | {"op": "edit", "id", "field", "value"}
                           | {"op": "title", "cat", "value"} | {"op": "replace", "state"}
                      -> the merged state
POST /snapshot?name=X -> copies saves/X.json to saves/X-YYYYmmdd-HHMMSS.json
POST /save            -> 409: the old whole-board save from an outdated page; it must reload
"""
import http.server, json, os, re, sys, threading, time
from urllib.parse import urlparse, parse_qs

ROOT = os.path.dirname(os.path.abspath(__file__))
SAVES = os.path.join(ROOT, "saves")
os.makedirs(SAVES, exist_ok=True)
LOCK = threading.Lock()
EMPTY = {"titles": {}, "liked": {}, "edits": {}}


def path(name):
    return os.path.join(SAVES, name + ".json")


def load(name):
    try:
        with open(path(name)) as f:
            return {**EMPTY, **json.load(f)}
    except FileNotFoundError:
        return json.loads(json.dumps(EMPTY))


def write(p, data):
    with open(p + ".tmp", "w") as f:
        json.dump(data, f, ensure_ascii=False, indent=1)
    os.replace(p + ".tmp", p)


def apply(state, c):
    op = c["op"]
    if op == "like":
        if c["on"]:
            state["liked"][c["id"]] = True
        else:
            state["liked"].pop(c["id"], None)
    elif op == "edit":
        state["edits"].setdefault(c["id"], {})[c["field"]] = c["value"]
    elif op == "title":
        state["titles"][c["cat"]] = c["value"]
    elif op == "replace":
        state = {**EMPTY, **c["state"]}
    else:
        raise ValueError(op)
    return state


class Handler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *a, **kw):
        super().__init__(*a, directory=ROOT, **kw)

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def reply(self, code, data):
        body = json.dumps(data, ensure_ascii=False).encode()
        self.send_response(code)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_POST(self):
        url = urlparse(self.path)
        name = parse_qs(url.query).get("name", ["latest"])[0]
        if not re.fullmatch(r"[a-z0-9-]+", name):
            return self.send_error(400)
        body = self.rfile.read(int(self.headers.get("Content-Length", 0)) or 0)
        if url.path == "/save":
            return self.reply(409, {"error": "This page is out of date. Reload it."})
        with LOCK:
            if url.path == "/change":
                change = json.loads(body)
                state = apply(load(name), change)
                write(path(name), state)
                with open(os.path.join(SAVES, name + "-journal.jsonl"), "a") as f:
                    f.write(json.dumps({"at": time.time(), **change}, ensure_ascii=False) + "\n")
                return self.reply(200, state)
            if url.path == "/snapshot":
                snap = f"{name}-{time.strftime('%Y%m%d-%H%M%S')}.json"
                write(os.path.join(SAVES, snap), load(name))
                return self.reply(200, {"saved": snap})
        self.send_error(404)


port = int(sys.argv[1]) if len(sys.argv) > 1 else 4777
http.server.ThreadingHTTPServer(("127.0.0.1", port), Handler).serve_forever()
