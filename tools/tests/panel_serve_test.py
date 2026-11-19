#!/usr/bin/env python3
"""Pruebas de tools/panel_serve.py (servidor del panel + /api/veredictos).

Levanta el servidor en un puerto efímero sobre un directorio temporal,
ejercita el endpoint (GET/PUT/DELETE y validaciones) y comprueba que
`veredictos.json` se escribe de forma atómica con el formato esperado.
Sin red externa ni dispositivo.
"""
import json
import sys
import tempfile
import threading
import urllib.error
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent.parent
sys.path.insert(0, str(ROOT / "tools"))

import panel_serve  # noqa: E402

_failures = []


def check(cond, msg):
    if cond:
        print("ok: " + msg)
    else:
        _failures.append(msg)
        print("FAIL: " + msg)


def request(base, path, method="GET", payload=None):
    data = json.dumps(payload).encode("utf-8") if payload is not None else None
    req = urllib.request.Request(
        base + path,
        data=data,
        method=method,
        headers={"Content-Type": "application/json"} if data else {},
    )
    try:
        with urllib.request.urlopen(req, timeout=5) as resp:
            body = resp.read().decode("utf-8")
            return resp.status, json.loads(body) if body else {}
    except urllib.error.HTTPError as exc:
        body = exc.read().decode("utf-8")
        try:
            return exc.code, json.loads(body)
        except json.JSONDecodeError:
            return exc.code, {"raw": body}


def main():
    with tempfile.TemporaryDirectory() as tmp:
        tmp_path = Path(tmp)
        (tmp_path / "docs/dashboard").mkdir(parents=True)
        server = panel_serve.make_server(tmp, 0)
        port = server.server_address[1]
        thread = threading.Thread(target=server.serve_forever, daemon=True)
        thread.start()
        base = f"http://127.0.0.1:{port}"
        try:
            # GET con archivo inexistente → 404
            status, body = request(base, "/api/veredictos")
            check(status == 404, "GET sin archivo → 404")

            # PUT inválido → 400
            status, body = request(base, "/api/veredictos", "PUT", {"version": 2, "veredictos": {}})
            check(status == 400, "PUT version inválida → 400")
            status, body = request(base, "/api/veredictos", "PUT", {"version": 1, "veredictos": {"hud-o2": {"s": "si"}}})
            check(status == 400, "PUT estado inválido → 400")
            status, body = request(base, "/api/veredictos", "PUT", {"version": 1, "veredictos": {"malo id!": {"s": "aprobada"}}})
            check(status == 400, "PUT id inválido → 400")

            # PUT válido → 200 y archivo escrito
            payload = {"version": 1, "veredictos": {"hud-o2": {"s": "aprobada", "n": "me vale"}, "min-oro": {"s": "rechazada"}}}
            status, body = request(base, "/api/veredictos", "PUT", payload)
            check(status == 200, "PUT válido → 200")
            check(body.get("veredictos", {}).get("hud-o2", {}).get("n") == "me vale", "la respuesta devuelve el documento")
            path = tmp_path / "docs/dashboard/veredictos.json"
            check(path.exists(), "veredictos.json escrito en disco")
            saved = json.loads(path.read_text(encoding="utf-8"))
            check(saved["veredictos"]["hud-o2"]["s"] == "aprobada", "el archivo contiene el voto aprobado con nota")
            check(saved["version"] == 1 and saved["updatedAt"], "el archivo lleva version y updatedAt")

            # GET de vuelta → 200 con el mismo contenido
            status, body = request(base, "/api/veredictos")
            check(status == 200 and body["veredictos"]["hud-o2"]["n"] == "me vale", "GET devuelve lo escrito")

            # POST (alias) → 200
            status, body = request(base, "/api/veredictos", "POST", {"version": 1, "veredictos": {"hud-o2": {"s": "rechazada"}}})
            check(status == 200 and body["veredictos"]["hud-o2"]["s"] == "rechazada", "POST funciona como alias de PUT")

            # DELETE → archivo vacío
            status, body = request(base, "/api/veredictos", "DELETE")
            check(status == 200 and body.get("veredictos") == {}, "DELETE reinicia los veredictos")
            status, body = request(base, "/api/veredictos")
            check(status == 200 and body.get("veredictos") == {}, "GET tras DELETE devuelve archivo vacío")
        finally:
            server.shutdown()
    if _failures:
        print(f"\n{len(_failures)} fallo(s)")
        sys.exit(1)
    print("\nOK: panel_serve.py verificado")


if __name__ == "__main__":
    main()
