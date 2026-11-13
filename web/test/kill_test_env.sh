#!/bin/sh
# Barre residuos de pruebas del port web (UPD-019).
#
# Mata ÚNICAMENTE lo que lanzan los harness de web/test:
#   - servidores http.server de prueba en puertos 8317-8339
#   - Chromium headless de los CDP (--remote-debugging-port=933x o about:blank con --headless=new)
#   - procesos huérfanos zoom_cdp.mjs / pwa_offline_cdp.mjs
# NO toca el servidor de desarrollo en :8000 (WebHarness del teléfono)
# ni el Chromium interactivo del usuario.
#
# Uso: web/test/kill_test_env.sh   (idempotente; sin salida = sin residuos)
set -u

killed=0

kill_matching() {
  _pattern=$1
  _desc=$2
  _pids=$(pgrep -f "$_pattern" 2>/dev/null || true)
  for _pid in $_pids; do
    [ "$_pid" = "$$" ] && continue
    if kill "$_pid" 2>/dev/null; then
      echo "matado $_pid ($_desc)"
      killed=$((killed + 1))
    fi
  done
}

# Servidores http.server en los puertos de prueba (8317, 832x, 833x)
kill_matching 'http\.server (8317|832[0-9]|833[0-9])' 'servidor de pruebas'
# Chromium de los CDP (sólo huellas de los harness: CDP 933x o headless=new sin ventana)
kill_matching 'remote-debugging-port=933[0-9]' 'chromium de prueba (CDP)'
kill_matching '--headless=new.*about:blank' 'chromium de prueba (about:blank)'
# Procesos de los harness CDP
kill_matching 'zoom_cdp\.mjs|pwa_offline_cdp\.mjs' 'harness CDP de prueba'

if [ "$killed" -eq 0 ]; then
  echo "kill_test_env: ningún residuo de pruebas"
else
  echo "kill_test_env: $killed proceso(s) barridos"
fi
exit 0
