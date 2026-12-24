import http.server
import os
import sys
import urllib.parse
import urllib.request

PORT = 8080
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "www")

TTS_UA = ("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
          "(KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36")


class Handler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=ROOT, **kwargs)

    def _health(self):
        body = b'{"status":"ok"}'
        self.send_response(200)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        if self.command == "GET":
            self.wfile.write(body)

    def _tts(self, query):
        """Озвучка текста (zh/ja/ko/...): Google TTS -> mp3 same-origin.
        Браузерный запрос к Google блокируется (ORB/404), серверный — работает."""
        qs = urllib.parse.parse_qs(query)
        text = (qs.get("text") or [""])[0][:400]
        lang = (qs.get("lang") or ["zh-CN"])[0][:16]
        if not text:
            self.send_error(400, "text required")
            return
        url = ("https://translate.google.com/translate_tts?ie=UTF-8&q="
               + urllib.parse.quote(text) + "&tl=" + urllib.parse.quote(lang)
               + "&client=tw-ob")
        req = urllib.request.Request(url, headers={
            "User-Agent": TTS_UA,
            "Referer": "https://translate.google.com/",
            "Accept": "audio/mpeg,audio/*;q=0.9,*/*;q=0.5",
        })
        try:
            with urllib.request.urlopen(req, timeout=10) as r:
                data = r.read(2000000)
        except Exception:
            self.send_error(502, "tts upstream failed")
            return
        self.send_response(200)
        self.send_header("Content-Type", "audio/mpeg")
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Cache-Control", "public, max-age=86400")
        self.end_headers()
        if self.command == "GET":
            self.wfile.write(data)

    def do_GET(self):
        path = self.path.split("?", 1)[0].split("#", 1)[0]
        if path == "/api/health":
            self._health()
            return
        if path == "/api/tts":
            query = self.path.split("?", 1)[1] if "?" in self.path else ""
            self._tts(query)
            return
        super().do_GET()

    def do_HEAD(self):
        path = self.path.split("?", 1)[0].split("#", 1)[0]
        if path == "/api/health":
            self._health()
            return
        super().do_HEAD()

    def log_message(self, fmt, *args):
        sys.stderr.write("%s - %s\n" % (self.address_string(), fmt % args))


if __name__ == "__main__":
    with http.server.ThreadingHTTPServer(("0.0.0.0", PORT), Handler) as httpd:
        httpd.serve_forever()
