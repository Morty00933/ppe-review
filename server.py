"""Локальная проверка одного кадра. Видео и ответы на диск не записываются."""
import base64
import json
import os
import threading
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.request import HTTPRedirectHandler, ProxyHandler, Request, build_opener

DOCKER = os.getenv("PPE_DOCKER") == "1"
HOST = "host.docker.internal" if DOCKER else "127.0.0.1"
MODEL = "qwen3-vl:4b-instruct"
SITE = Path(__file__).parent / "site"
SLOT = threading.BoundedSemaphore(1)
FIELDS = {
    "nose_above_mask": ["yes", "no", "unclear", "no_person"],
    "mask": ["covered", "lowered", "missing", "unclear", "no_person"],
    "hairnet": ["covered", "missing", "unclear", "no_person"],
}
SCHEMA = {
    "type": "object", "additionalProperties": False, "required": list(FIELDS),
    "properties": {k: {"type": "string", "enum": v} for k, v in FIELDS.items()},
}
PROMPT = """Check all people. Focus on the nose and nostrils first. Does anyone
have a clearly exposed nose tip above a lowered face mask? Answer nose_above_mask
first. A mask covering only the mouth must be classified as lowered.
If no human is visible set all fields to no_person. A mask must cover
both nose and mouth. If a mask is below the nose or on the chin or neck use
lowered. If a clearly visible face has no mask use missing. A hairnet or
protective cap covering the hair counts as covered. Use missing for clearly
uncovered hair. For each item report a clear violation if visible on anyone.
Do not infer missing from a back view, blur or occlusion. If not enough detail
use unclear. Return JSON only."""


class LocalOnly(HTTPRedirectHandler):
    def redirect_request(self, *args):
        return None


def ollama(path, payload=None):
    body = json.dumps(payload).encode() if payload else None
    request = Request(f"http://{HOST}:11434/api/{path}", body,
                      {"Content-Type": "application/json"})
    with build_opener(ProxyHandler({}), LocalOnly()).open(
        request, timeout=240 if payload else 4
    ) as response:
        return json.load(response)


def analyze(frame):
    result = ollama("chat", {
        "model": MODEL, "stream": False, "format": SCHEMA,
        "messages": [{"role": "user", "content": PROMPT,
                      "images": [base64.b64encode(frame).decode()]}],
        "options": {"temperature": 0, "num_ctx": 4096, "num_predict": 128},
    })
    if result.get("done") is not True or result.get("done_reason") == "length":
        raise ValueError()
    row = json.loads(result["message"]["content"])
    if not isinstance(row, dict) or row.keys() != FIELDS.keys():
        raise ValueError()
    if any(row[k] not in choices for k, choices in FIELDS.items()):
        raise ValueError()
    if list(row.values()).count("no_person") not in (0, len(FIELDS)):
        raise ValueError()
    if row.pop("nose_above_mask") == "yes" and row["mask"] != "missing":
        row["mask"] = "lowered"
    return row


class Handler(SimpleHTTPRequestHandler):
    timeout = 15

    def __init__(self, *args):
        super().__init__(*args, directory=str(SITE))

    def reply(self, status, **fields):
        payload = json.dumps(fields).encode()
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Length", str(len(payload)))
        self.end_headers()
        self.wfile.write(payload)

    def do_GET(self):
        if self.path != "/api/status":
            return super().do_GET()
        try:
            available = any(m["name"] == MODEL for m in ollama("tags")["models"])
        except (OSError, ValueError, KeyError, TypeError):
            return self.reply(503, error="Нет связи с локальной Ollama")
        if not available:
            return self.reply(503, error="Не установлена модель " + MODEL)
        self.reply(200, model=MODEL)

    def do_POST(self):
        host = self.headers.get("Host", "")
        if self.path != "/api/analyze":
            return self.reply(404, error="Неизвестный адрес")
        if (host not in ("127.0.0.1:8790", "localhost:8790")
                or self.headers.get("Origin") != "http://" + host
                or self.headers.get("X-PPE") != "frame"):
            return self.reply(403, error="Откройте локальный сайт на порту 8790")
        try:
            size = int(self.headers.get("Content-Length", "0"))
        except ValueError:
            size = 0
        if not 0 < size <= 2_000_000 or self.headers.get_content_type() != "image/jpeg":
            return self.reply(400, error="Нужен JPEG до 2 МБ")
        frame = self.rfile.read(size)
        if len(frame) != size or not frame.startswith(b"\xff\xd8") or not frame.endswith(b"\xff\xd9"):
            return self.reply(400, error="Повреждённый кадр")
        if not SLOT.acquire(False):
            return self.reply(429, error="Модель занята. Повторите через несколько секунд.")
        try:
            row = analyze(frame)
        except (ValueError, KeyError, TypeError, AttributeError):
            return self.reply(502, error="Модель вернула неполный результат")
        except OSError:
            return self.reply(503, error="Ошибка локальной модели. Проверьте раздел «Система».")
        finally:
            SLOT.release()
        self.reply(200, model=MODEL, **row)


if __name__ == "__main__":
    address = ("0.0.0.0", 8787) if DOCKER else ("127.0.0.1", 8790)
    ThreadingHTTPServer(address, Handler).serve_forever()
