import http.server
import os
import re
import sys
import threading
import time
import urllib.parse
import urllib.request

PORT = 8080
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "www")

TTS_UA = ("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
          "(KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36")
TTS_LIMIT = 180          # Google TTS отдаёт один mp3 примерно до 200 символов
TTS_MAX_TEXT = 1500
TTS_TIMEOUT = 8

# кэш готовых mp3 (text+lang -> bytes): повторные слова играют мгновенно и не дёргают Google
_TTS_CACHE = {}
_TTS_CACHE_BYTES = 0
_TTS_CACHE_ENTRIES = 400
_TTS_CACHE_MAX_BYTES = 48 * 1024 * 1024
_TTS_LOCK = threading.Lock()


def split_tts(text, limit=TTS_LIMIT):
    """Режем длинный текст на фразы <= limit символов (по знакам препинания)."""
    text = re.sub(r"\s+", " ", text).strip()
    if not text:
        return []
    if len(text) <= limit:
        return [text]
    parts = []
    cur = ""
    for piece in re.findall(r"[^。！？!?；;\n]+[。！？!?；;\n]*", text):
        if not piece:
            continue
        if cur and len(cur) + len(piece) > limit:
            parts.append(cur)
            cur = ""
        while len(piece) > limit:
            seg = piece[:limit]
            cut = 0
            for ch in "，,、：: ":
                k = seg.rfind(ch)
                if k + 1 > cut:
                    cut = k + 1
            if cut < limit // 2:
                cut = limit
            head = piece[:cut].strip()
            if head:
                parts.append(head)
            piece = piece[cut:].strip()
        cur += piece
        if len(cur) >= limit:
            parts.append(cur.strip())
            cur = ""
    if cur.strip():
        parts.append(cur.strip())
    return [p for p in parts if p]


def _fetch_tts_chunk(text, lang):
    """Один кусок текста -> mp3 (байты). Пробуем два зеркала Google, две попытки."""
    q = urllib.parse.quote(text)
    tl = urllib.parse.quote(lang)
    urls = [
        "https://translate.google.com/translate_tts?ie=UTF-8&q=" + q + "&tl=" + tl + "&client=tw-ob",
        "https://translate.googleapis.com/translate_tts?ie=UTF-8&q=" + q + "&tl=" + tl + "&client=gtx",
    ]
    for attempt in range(2):
        for url in urls:
            req = urllib.request.Request(url, headers={
                "User-Agent": TTS_UA,
                "Referer": "https://translate.google.com/",
                "Accept": "audio/mpeg,audio/*;q=0.9,*/*;q=0.5",
            })
            try:
                with urllib.request.urlopen(req, timeout=TTS_TIMEOUT) as r:
                    data = r.read(2000000)
                if data and len(data) > 100:
                    return data
            except Exception:
                pass
        time.sleep(0.2)
    return None


def tts_bytes(text, lang):
    """mp3 для произвольного текста: кэш -> куски -> склейка (mp3-кадры Google без ID3)."""
    global _TTS_CACHE_BYTES
    key = (lang, text)
    with _TTS_LOCK:
        hit = _TTS_CACHE.get(key)
    if hit is not None:
        return hit
    out = bytearray()
    for chunk in split_tts(text):
        data = _fetch_tts_chunk(chunk, lang)
        if data is None:
            return None
        out += data
    res = bytes(out)
    if not res:
        return None
    with _TTS_LOCK:
        if (len(_TTS_CACHE) >= _TTS_CACHE_ENTRIES
                or _TTS_CACHE_BYTES + len(res) > _TTS_CACHE_MAX_BYTES):
            _TTS_CACHE.clear()
            _TTS_CACHE_BYTES = 0
        _TTS_CACHE[key] = res
        _TTS_CACHE_BYTES += len(res)
    return res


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
        Браузерный запрос к Google блокируется (ORB/404), серверный — работает.
        Длинный текст режется на куски и склеивается в один mp3."""
        qs = urllib.parse.parse_qs(query)
        text = (qs.get("text") or [""])[0][:TTS_MAX_TEXT]
        lang = (qs.get("lang") or ["zh-CN"])[0][:16]
        if not text.strip():
            self.send_error(400, "text required")
            return
        data = tts_bytes(text, lang)
        if data is None:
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
