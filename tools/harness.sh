#!/bin/sh
# tools/harness.sh — control del WebHarness desde la línea de comandos.
# Permite automatizar verificaciones en el teléfono real sin tocar la
# pantalla completa: toda la interacción va por adb sobre el WebView.
# Requiere: adb en el PATH (o export ADB=/ruta/completa/a/adb).
set -eu
ADB="${ADB:-adb}"
PKG="com.example.harness"

# multi-dispositivo: si hay varios y no se fijó ADB, fallar con aviso claro
# NB: ADB puede llevar argumentos (ej. ADB="adb -s SERIAL"); se expande sin comillas.
if [ "${ADB:-adb}" = "adb" ] && [ "$(adb devices | tail -n +2 | grep -cE '(device|emulator)$')" -gt 1 ]; then
  echo "harness.sh: hay más de un dispositivo ADB conectado." >&2
  echo "  Usa: ADB='adb -s SERIAL' tools/harness.sh … o desconecta el que no quieras." >&2
  echo "  Dispositivos:" >&2
  adb devices -l | sed 's/^/    /' >&2
  exit 2
fi

cmd="${1:-help}"
case "$cmd" in
  launch)
    shift
    # Re-añadir el reverse siempre (se pierde al reconectar el teléfono).
    $ADB reverse tcp:8000 tcp:8000 >/dev/null 2>&1 || true
    $ADB shell am force-stop "$PKG" >/dev/null 2>&1 || true
    echo "harness lanzado"
    if [ $# -ge 1 ]; then
      $ADB shell am start -n "$PKG/.MainActivity" -e url "$1" >/dev/null
    else
      $ADB shell am start -n "$PKG/.MainActivity" >/dev/null
    fi
    echo "harness lanzado"
    ;;
  reload)
    $ADB shell am broadcast -a com.example.harness.RELOAD
    ;;
  shot)
    PICTURES=/sdcard/Pictures
    before=$($ADB shell "ls -1 $PICTURES/harness-*.jpg 2>/dev/null | wc -l" | tr -d '\r' || true)
    $ADB shell am broadcast -a com.example.harness.SHOT >/dev/null
    i=0
    while [ $i -lt 40 ]; do
      now=$($ADB shell "ls -1 $PICTURES/harness-*.jpg 2>/dev/null | wc -l" | tr -d '\r' || true)
      if [ "${now:-0}" -gt "${before:-0}" ]; then
        file=$($ADB shell "ls -t $PICTURES/harness-*.jpg | head -1" | tr -d '\r' || true)
        echo "shot: $file"; exit 0
      fi
      sleep 0.5; i=$((i + 1))
    done
    echo "timeout esperando SHOT" >&2; exit 1
    ;;
  eval)
    shift
    expr="$*"
    if [ -z "$expr" ]; then echo "uso: tools/harness.sh eval 'js code'" >&2; exit 2; fi
    FILES_DIR=/sdcard/Android/data/com.example.harness/files
    # El JS viaja base64 para no pelear con el split de argumentos del shell del dispositivo.
    b64=$(printf '%s' "$expr" | base64 -w0)
    $ADB shell rm -f "$FILES_DIR/harness-eval.txt" 2>/dev/null || true
    $ADB shell am broadcast -a com.example.harness.EVAL -e js_b64 "$b64" >/dev/null
    i=0
    while [ $i -lt 40 ]; do
      out=$($ADB shell "cat $FILES_DIR/harness-eval.txt 2>/dev/null" || true)
      if [ -n "$out" ]; then echo "EVAL:$out"; exit 0; fi
      sleep 0.5; i=$((i + 1))
    done
    echo "timeout esperando EVAL" >&2; exit 1
    ;;
  panel)
    mode="${2:-toggle}"
    $ADB shell am broadcast -a com.example.harness.PANEL -e panel "$mode"
    ;;
  logs)
    n="${2:-40}"
    $ADB logcat -d -s WebHarness | tail -"$n"
    ;;
  clear)
    $ADB shell am broadcast -a com.example.harness.CLEAR
    ;;
  jump)
    shift
    tgt="${1:-}"
    if [ -z "$tgt" ]; then
      echo "uso: tools/harness.sh jump <pantalla>" >&2
      echo "  jump targets: menu intro interior dealer playing docked market map localmap radar equipment death" >&2
      exit 2
    fi
    $ADB shell am force-stop "$PKG" >/dev/null 2>&1 || true
    $ADB shell am start -n "$PKG/.MainActivity" -e jump "$tgt" >/dev/null 2>&1 || true
    echo "jump=$tgt (encargando…)"
    ;;
  pull)
    # pull de la última captura WebHarness a un archivo en el PC.
    dest="${2:-/tmp/opencode/harness-shot.jpg}"
    file=$($ADB shell "ls -t /sdcard/Pictures/harness-*.jpg | head -1" | tr -d '\r' | sed 's|/sdcard||')
    if [ -z "$file" ]; then echo "no hay capturas en Pictures/harness-*.jpg" >&2; exit 1; fi
    $ADB pull "/sdcard$file" "$dest"
    echo "$dest"
    ;;
  tap)
    shift
    if [ $# -lt 2 ]; then echo "uso: tools/harness.sh tap <x> <y>" >&2; exit 2; fi
    $ADB shell input tap "$1" "$2"
    ;;
  key)
    shift
    if [ $# -lt 1 ]; then echo "uso: tools/harness.sh key <KEYCODE>" >&2; exit 2; fi
    $ADB shell input keyevent "$1"
    ;;
  help|*)
    cat <<'EOF'
tools/harness.sh — control del WebHarness de ASTEROIDES

  jump <screen>  salta a una pantalla (menu, intro, interior, dealer, playing, docked, market, map, localmap, radar, equipment, death)
  launch [url]   lanza (o fuerza) la app; opcionalmente una URL distinta
  reload         purga caché y recarga la página
  shot           captura SÓLO el WebView en la galería, imprime el path
  pull [dest]    trae la última captura al PC (defecto /tmp/opencode/harness-shot.jpg)
  tap <x> <y>    toca en coordenadas del dispositivo
  key <KEYCODE>  tecla (66=ENTER, 4=BACK, 22/21=RIGHT/LEFT)
  eval 'js…'     evalúa JS en la página; imprime el resultado (EVAL:…)
  panel on|off|toggle  muestra/oculta el panel de consola (toggle por defecto)
  logs [n]       últimos n líneas del tag WebHarness (defecto 40)
  clear          vacía el buffer de consola

El panel de consola del harness muestra los últimos 200 mensajes JS
(LOG en la barra). Para verlos desde consola: adb logcat -s WebHarness.

Ejemplos:
  tools/harness.sh launch "http://127.0.0.1:8000/web/index.html?richman=1"
  tools/harness.sh eval 'window.__APP ? window.__APP.state : "sin app"'
  tools/harness.sh eval 'JSON.stringify({x: window.__APP.world.ship.pos.x})'
  tools/harness.sh tap 540 1700
  tools/harness.sh shot; tools/harness.sh pull /tmp/opencode/captura.jpg
  tools/harness.sh panel on; tools/harness.sh logs 20
EOF
    ;;
esac
