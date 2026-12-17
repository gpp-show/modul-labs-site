# tiny local receiver: the browser POSTs rendered stills here and they're written into the exports folder
import http.server, os, re, sys
OUT = sys.argv[1]
class H(http.server.BaseHTTPRequestHandler):
    def _cors(self):
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "POST, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "*")
    def do_OPTIONS(self):
        self.send_response(204); self._cors(); self.end_headers()
    def do_POST(self):
        name = re.sub(r"[^A-Za-z0-9_.\-/]", "", self.path.split("name=")[-1])
        if ".." in name or name.startswith("/"): self.send_response(400); self.end_headers(); return
        n = int(self.headers.get("Content-Length", 0)); data = self.rfile.read(n)
        p = os.path.join(OUT, name); os.makedirs(os.path.dirname(p), exist_ok=True)
        open(p, "wb").write(data)
        self.send_response(200); self._cors(); self.end_headers(); self.wfile.write(b"ok")
    def log_message(self, *a): pass
http.server.HTTPServer(("127.0.0.1", int(sys.argv[2]) if len(sys.argv) > 2 else 5191), H).serve_forever()
