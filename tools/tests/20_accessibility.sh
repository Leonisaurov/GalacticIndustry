#!/usr/bin/env bash
# Test: revisión visual de accesibilidad (pausa y avisos)
set -euo pipefail
source "$(dirname "$0")/testlib.sh"

prepare_device_module
ensure_magick
OUT=${OUT:-build/screens}
mkdir -p "$OUT"
rm -f "$OUT/40_accessibility.png" "$OUT/41_accessibility_reduced.png"

launch_app "--ez test_mode true --ez station_test true"
wait_current_state PLAYING 10 || fail "no arrancó la prueba de accesibilidad"
sleep 0.5
tap "$PAUSE_X" "$PAUSE_Y" 0.4
wait_current_state PAUSED 5 || fail "no abrió la pausa"
sleep 0.4
shot "$OUT" 40_accessibility
validate_shot "$OUT/40_accessibility.png"

# Fase 2: preferencias de reduccion activadas por extras; la pausa sigue legible.
launch_app "--ez test_mode true --ez station_test true --ez reduce_flash true --ez reduce_motion true"
wait_current_state PLAYING 10 || fail "no arrancó la prueba con reduce_flash/motion"
sleep 0.5
tap "$PAUSE_X" "$PAUSE_Y" 0.4
wait_current_state PAUSED 5 || fail "no abrió la pausa en modo reducido"
sleep 0.4
shot "$OUT" 41_accessibility_reduced
validate_shot "$OUT/41_accessibility_reduced.png"

check_no_crash
echo "OK 20_accessibility: pausa legible, avisos no crómaticos y modo reducido"
