#!/usr/bin/env python3
"""
Servidor estático sin caché para el desarrollo del port web (UPD-015/UPD-018).

El `python -m http.server` no manda cabeceras Cache-Control y los WebView/
navegadores terminan sirviendo el JS viejo por heurística de caché — por eso
el teléfono mostraba comportamiento antiguo pese a recargar con «R».

Uso:
    python3 tools/nocache_serve.py [puerto] [raíz]

Ejemplo (como el servidor de desarrollo del teléfono en :8000):
    python3 tools/nocache_serve.py 8000 /home/leonisauro/Develop/Android/GalacticIndustry &

Cabeceras enviadas en cada respuesta:
    Cache-Control: no-store, no-cache, must-revalidate
    Pragma: no-cache
    Expires: 0
"""
import functools
import http.server
import sys

class NoCacheHandler(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Cache-Control", "no-store, no-cache, must-revalidate")
        self.send_header("Pragma", "no-cache")
        self.send_header("Expires", "0")
        super().end_headers()

    def log_message(self, fmt, *args):  # silencio; el arranque ya se ve
        pass

def main():
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8000
    root = sys.argv[2] if len(sys.argv) > 2 else "."
    handler = functools.partial(NoCacheHandler, directory=root)
    server = http.server.ThreadingHTTPServer(("0.0.0.0", port), handler)
    print(f"nocache_serve: sirviendo {root!r} en 0.0.0.0:{port} (sin caché)", flush=True)
    server.serve_forever()

if __name__ == "__main__":
    main()
