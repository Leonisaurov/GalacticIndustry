#!/usr/bin/env bash
# Test: geometria de atraque, colision, campo de contencion y acople manual
set -euo pipefail
source "$(dirname "$0")/testlib.sh"

OUT=${OUT:-build/screens}
mkdir -p "$OUT"

prepare_device_module

prepare_device_module

# T02: boca, punto de espera, corredor y guias.
launch_app "--ez test_mode true --ez station_test true"
wait_current_state PLAYING 10 || fail "no arrancó la prueba de estación"
sleep 0.6
status=$(latest_status)
assert_eq "boca X" 0.0 "$(printf '%s' "$status" | json_get dockPointX)"
assert_eq "boca Y" 167.0 "$(printf '%s' "$status" | json_get dockPointY)"
assert_eq "espera X" 0.0 "$(printf '%s' "$status" | json_get approachX)"
assert_eq "espera Y" 60.0 "$(printf '%s' "$status" | json_get approachY)"
assert_eq "en corredor" true "$(printf '%s' "$status" | json_get dockCorridor)"
assert_eq "desviacion lateral" 0.0 "$(printf '%s' "$status" | json_get dockLateral)"
assert_eq "error de rumbo" 0.0 "$(printf '%s' "$status" | json_get dockAngleError)"
assert_eq "sin bidones en zona segura" 0 "$(printf '%s' "$status" | json_get fuelInSafeZone)"
assert_eq "energia inicial" 1000.0 "$(printf '%s' "$status" | json_get stationEnergy)"

# T03: impacto contra el casco fuera del corredor.
reset_app
launch_app "--ez test_mode true --ez collision_test true"
wait_current_state PLAYING 10 || fail "no arrancó la prueba de colisión"
sleep 1.2
status=$(latest_status)
assert_lt "el casco recibe daño" 100 "$(printf '%s' "$status" | json_get hull)"
max_hull=$(printf '%s' "$status" | json_get maxHull)
assert_ge "la nave queda fuera del casco" 215 "$(printf '%s' "$status" | json_get stationDistance)"
assert_eq "fuera del corredor" false "$(printf '%s' "$status" | json_get dockCorridor)"

# T04/T05: campo de contención, energía y expulsión.
reset_app
launch_app "--ez test_mode true --ez field_test true"
wait_current_state PLAYING 10 || fail "no arrancó la prueba de contención"
sleep 1.2
status=$(latest_status)
assert_ge "impactos del campo" 1 "$(printf '%s' "$status" | json_get containmentImpacts)"
assert_eq "sin asteroides dentro del radio seguro" 0 "$(printf '%s' "$status" | json_get stationAsteroids)"
assert_lt "el campo consume energía" 1000 "$(printf '%s' "$status" | json_get stationEnergy)"

# T06: entrada automática al rasgarse la boca: la nave entra sola al interior.
reset_app
launch_app "--ez test_mode true --ez manual_dock_test true"
# La succión empieza en el primer frame: no pasa por PLAYING estable.
wait_current_state INTERIOR 10 || fail "la succión no llevó la nave al interior"
sleep 1.2
status=$(latest_status)
assert_eq "rumbo reset" 0.0 "$(printf '%s' "$status" | json_get speed)"
assert_eq "nave succionada y acoplada" true "$(printf '%s' "$status" | json_get docked)"
assert_eq "dentro de la nodriza" MOTHERSHIP "$(printf '%s' "$status" | json_get interiorKind)"
shot "$OUT" 34_pull_in
validate_shot "$OUT/34_pull_in.png"

check_no_crash
echo "OK 30_docking_physical: geometría, colisión, contención y acople manual"
