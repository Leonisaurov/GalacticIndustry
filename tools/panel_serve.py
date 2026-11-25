#!/usr/bin/env python3
"""Servidor del panel de continuidad (UPD-015-T40).

Estático sin caché (como tools/nocache_serve.py) **más** un endpoint de
veredictos para que las aprobaciones/notas del tablero de propuestas del
panel se escriban en `docs/dashboard/veredictos.json`, un archivo que el
agente puede revisar directamente.

Sin dependencias ni base de datos. Pensado para localhost; no expone nada
más que ficheros estáticos de la raíz y el endpoint.

Uso:
    python3 tools/panel_serve.py [puerto] [raíz]

Luego:
    http://127.0.0.1:8788/docs/dashboard/index.html

Endpoint (mismo origen que sirve la raíz):

    GET    /api/veredictos  → 200 con el archivo (404 si aún no existe)
    PUT    /api/veredictos  → body {"version":1,"veredictos":{...}}; se valida
                              y se escribe atómicamente (tempfile + fsync +
                              os.replace); devuelve el documento almacenado.
    POST   /api/veredictos  → igual que PUT (compatibilidad)
    DELETE /api/veredictos  → reinicia el archivo a la versión vacía (como
                              el botón «Reiniciar votos»).

El panel funciona sin este endpoint: por file:// los votos viven en
localStorage («Solo navegador»). Si el endpoint existe pero el servidor no
es este, un fallo al escribir se traduce en un aviso en la UI, nunca en la
pérdida silenciosa de votos (siempre se guarda también en localStorage).
"""
import functools
import http.server
import json
import re
import sys
from datetime import datetime
from pathlib import Path

_HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(_HERE))

import continuity_io as cio  # noqa: E402

API_PATH = "/api/veredictos"
VEREDICTOS_REL = Path("docs/dashboard/veredictos.json")
MAX_BODY = 64 * 1024
MAX_ENTRIES = 500
MAX_NOTE = 500
ID_RE = re.compile(r"^[a-z0-9][a-z0-9-]{0,63}$")
VOTE_STATES = {"aprobada", "rechazada"}


def empty_document():
    return {
        "version": 1,
        "updatedAt": "",
        "veredictos": {},
    }


def validate_document(doc):
    """Devuelve el documento normalizado o lanza ValueError."""
    if not isinstance(doc, dict):
        raise ValueError("el cuerpo debe ser un objeto JSON")
    if doc.get("version") != 1:
        raise ValueError("version debe ser 1")
    veredictos = doc.get("veredictos")
    if not isinstance(veredictos, dict):
        raise ValueError("veredictos debe ser un objeto")
    if len(veredictos) > MAX_ENTRIES:
        raise ValueError(f"demasiadas entradas (máx {MAX_ENTRIES})")
    clean = {}
    for key, value in veredictos.items():
        if not isinstance(key, str) or not ID_RE.match(key):
            raise ValueError(f"id inválido: {key!r}")
        if not isinstance(value, dict):
            raise ValueError(f"entrada inválida en {key!r}")
        state = value.get("s")
        note = value.get("n")
        if state not in VOTE_STATES:
            raise ValueError(f"estado inválido en {key!r} (aprobada|rechazada)")
        if note is not None:
            if not isinstance(note, str) or len(note) > MAX_NOTE:
                raise ValueError(f"nota inválida en {key!r} (máx {MAX_NOTE} caracteres)")
        entry = {"s": state}
        if note:
            entry["n"] = note
        clean[key] = entry
    return {
        "version": 1,
        "updatedAt": datetime.now().astimezone().isoformat(timespec="seconds"),
        "veredictos": clean,
    }


def veredictos_path(root: Path) -> Path:
    """Ruta a veredictos.json.

    Normalmente vive en <root>/docs/dashboard/veredictos.json (root = repo).
    Si el servidor se corre con root = docs/dashboard, cae en <root>/veredictos.json.
    """
    candidate = root / VEREDICTOS_REL
    if candidate.parent.exists():
        return candidate
    return root / "veredictos.json"


def read_veredictos(root: Path):
    path = veredictos_path(root)
    if not path.exists():
        return None
    try:
        doc = json.loads(path.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError):
        return None
    if not isinstance(doc, dict):
        return None
    doc.setdefault("version", 1)
    doc.setdefault("veredictos", {})
    return doc


def write_veredictos(root: Path, doc):
    cio.atomic_write_json(veredictos_path(root), doc)


class PanelHandler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, directory=None, **kwargs):
        self.root = Path(directory) if directory else Path(".")
        super().__init__(*args, directory=directory, **kwargs)

    def end_headers(self):
        self.send_header("Cache-Control", "no-store, no-cache, must-revalidate")
        self.send_header("Pragma", "no-cache")
        self.send_header("Expires", "0")
        super().end_headers()

    def log_message(self, fmt, *args):  # silencio; el arranque ya se ve
        pass

    # ------------------------------------------------------------- /api/*
    def _send_json(self, status, payload):
        body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def _read_body(self):
        length = self.headers.get("Content-Length")
        try:
            length = int(length) if length is not None else 0
        except ValueError:
            return None, "Content-Length inválido"
        if length > MAX_BODY:
            return None, "cuerpo mayor de 64 KB"
        raw = self.rfile.read(length) if length > 0 else b""
        try:
            return json.loads(raw.decode("utf-8")) if raw else {}, None
        except json.JSONDecodeError as exc:
            return None, f"JSON inválido: {exc.msg}"

    def do_GET(self):  # noqa: N802 (nombre del API de http.server)
        path = self.path.split("?", 1)[0]
        if path == API_PATH:
            doc = read_veredictos(self.root)
            if doc is None:
                self._send_json(404, {"error": "veredictos.json aún no existe; vota en el tablero para crearlo"})
            else:
                self._send_json(200, doc)
            return
        super().do_GET()

    def _handle_write(self):
        path = self.path.split("?", 1)[0]
        if path != API_PATH:
            self._send_json(404, {"error": "ruta desconocida"})
            return
        doc, error = self._read_body()
        if error:
            self._send_json(400, {"error": error})
            return
        try:
            clean = validate_document(doc)
        except ValueError as exc:
            self._send_json(400, {"error": str(exc)})
            return
        try:
            write_veredictos(self.root, clean)
        except OSError as exc:
            self._send_json(500, {"error": f"no se pudo escribir veredictos.json: {exc}"})
            return
        self._send_json(200, clean)

    def do_PUT(self):  # noqa: N802
        self._handle_write()

    def do_POST(self):  # noqa: N802
        self._handle_write()

    def do_DELETE(self):  # noqa: N802
        path = self.path.split("?", 1)[0]
        if path != API_PATH:
            self._send_json(404, {"error": "ruta desconocida"})
            return
        empty = empty_document()
        empty["updatedAt"] = datetime.now().astimezone().isoformat(timespec="seconds")
        try:
            write_veredictos(self.root, empty)
        except OSError as exc:
            self._send_json(500, {"error": f"no se pudo escribir veredictos.json: {exc}"})
            return
        self._send_json(200, empty)


def make_server(root: str, port: int, host: str = "127.0.0.1"):
    handler = functools.partial(PanelHandler, directory=root)
    return http.server.ThreadingHTTPServer((host, port), handler)


def main():
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8788
    root = sys.argv[2] if len(sys.argv) > 2 else "."
    server = make_server(root, port, host="0.0.0.0")
    print(f"panel_serve: sirviendo {root!r} en 0.0.0.0:{port} (sin caché + /api/veredictos)", flush=True)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\npanel_serve: detenido", flush=True)


if __name__ == "__main__":
    main()
