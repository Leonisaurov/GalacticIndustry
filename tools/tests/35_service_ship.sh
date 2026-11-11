#!/usr/bin/env bash
# Test: nave de servicio y deuda sin nave ni saldo
set -euo pipefail
source "$(dirname "$0")/testlib.sh"

prepare_device_module
launch_app "--ez test_mode true --ez broke_test true"
wait_current_state DEALER 10 || fail "no arrancó el concesionario sin saldo"
sleep 0.4
status=$(latest_status)
assert_eq "sin saldo" 0 "$(printf '%s' "$status" | json_get coins)"
assert_eq "sin nave" false "$(printf '%s' "$status" | json_get hasShip)"

# Boton de nave de servicio (centro real: x = px + 20u + min(190u, pw*0.44)/2).
pw=$(( W - 16 * U100 / 100 ))
rescue_w=$(( 190 * U100 / 100 ))
max_w=$(( pw * 44 / 100 ))
[ "$rescue_w" -gt "$max_w" ] && rescue_w=$max_w
tap "$(( 8 * U100 / 100 + 20 * U100 / 100 + rescue_w / 2 ))" "$(( H - (8 * U100 / 100 + 6 * U100 / 100 + 20 * U100 / 100) ))" 0.5
sleep 0.5
status=$(latest_status)
assert_eq "nave de servicio entregada" true "$(printf '%s' "$status" | json_get hasShip)"
assert_eq "deuda registrada" 300 "$(printf '%s' "$status" | json_get debt)"
check_no_crash
echo "OK 35_service_ship: nave de servicio y deuda"
