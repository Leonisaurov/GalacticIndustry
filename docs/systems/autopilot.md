# Sistema — Piloto automático

[← Índice](../INDEX.md) · [Estado](../STATUS.md) · [Tracker](../IMPLEMENTATION_TRACKER.json)

| Campo | Valor |
|---|---|
| Estado | **Implementado** |
| Código | `Autopilot.java`, `MyGame.java`, `ShipModuleDef.java`, `ShipLoadout.java` |
| Documentación | `MASTER_PLAN.md` §4.6, §12; `reference/arquitectura.md` §Piloto automático; `reference/pruebas.md` §Extras de arranque |
| Decisiones | D-010 (módulos instalables) |
| Tareas | T-404, T-502, T-1109, UPD-004-T01 |
| Pruebas | `04_autopilot`, `12_mining`, `13_station`, `23_ship_modules` |

## 1. Descripción

Vuelo automático hacia combustible, asteroides, estación o modo minero. El piloto
usa el mismo modelo de movimiento y combustible que el jugador. Requiere el
módulo `AUTOPILOT` instalado para seleccionar blancos.

## 2. Estado real

| Modo | Estado | Detalle |
|---|---|---|
| `FUEL` | Implementado | Rumbo a bidón y captura. |
| `ASTEROID` | Implementado | Rumbo a asteroide. |
| `MINE` | Implementado | Aproximación y extracción. |
| `STATION` | Implementado | Aproximación y acoplamiento. |
| `STOP` | Implementado | Frenada al perder el objetivo. |
| Cancelación | Implementado | El jugador recupera el control. |
| Requisito de módulo | Implementado | `ShipLoadout.hasAutopilot()` o `hasDockingAutopilot()` (`MyGame.java:2250-2253`). |
| Adquisición del módulo | Implementada | Pestaña `MODULOS` de la estación: compra por 150 CR, primera ranura libre, retirada sin reembolso. |

## 3. Ruta mínima de lectura

| Archivo | Qué leer |
|---|---|
| `Autopilot.java` | modos, `target`, `steer`, `cancel`, frenada |
| `MyGame.java` | `pickTarget`, entrada táctil y transición de control |
| `ShipModuleDef.java` | definición del módulo `AUTOPILOT` |
| `ShipLoadout.java` | `hasAutopilot`, instalación y retirada |
| `tools/tests/04_autopilot.sh` | captura, frenada y cancelación |

No necesitas leer todo `MyGame.java`; busca `pickTarget` y `pilot`.

## 4. Componentes y responsabilidades

| Componente | Responsabilidad |
|---|---|
| `Autopilot` | Modo, objetivo, rumbo, empuje y frenada. |
| `MyGame` | `pickTarget()`, entrada táctil y transición de control. |
| `ShipModuleDef` | Define el módulo `AUTOPILOT`. |
| `ShipLoadout` | Instala, consulta y retira el módulo. |

## 5. Flujo

1. `MyGame.pickTarget()` elige estación, asteroide o bidón si el módulo está.
2. `Autopilot` calcula rumbo y empuje; usa `Ship` y `MassModel`.
3. Al llegar o perder el objetivo, pasa a `STOP` y limpia el acelerador.
4. El jugador puede cancelar y recuperar el control.

## 6. Decisiones aplicables

- **D-010:** el piloto automático puede ser un módulo instalable; no es innato.
  `01_logic` comprueba que no se puede usar sin instalarlo.

## 7. Tareas relacionadas

T-404 (piloto automático), T-502 (aproximación a estación), T-1109 (módulos).

## 8. Pruebas existentes

`04_autopilot` (captura de bidón, asteroide, frenada y cancelación),
`12_mining` (modo `MINE`), `13_station` (aproximación y acople), y en la web
`pick_mine_test.js` (paridad de `pickTarget`: toque→`MINE`, prioridad
asteroide/bidón con empate hacia la roca y tolerancia `-FuelPickup.RADIUS`
del bidón).

## 9. Problemas conocidos

- `MyGame.pickTarget` exige un módulo de piloto para elegir estación, asteroide
  o bidón: `AUTOPILOT` **o** `DOCKING_AUTOPILOT` (`MyGame.java:2250-2253`);
  sin ninguno, el toque en espacio libre dispara. Se compran en la pestaña
  `MODULOS` de la estación (`23_ship_modules`).
- **S-165:** el port web tenía `_pickTarget` divergente (nunca activaba el
  modo `MINE`, prefería la roca sin comparar distancias y media el bidón sin
  restar `FuelPickup.RADIUS=12`); hoy es espejo 1:1 de la lógica de Java
  (`web/js/app/GameApp.js`, `MyGame.java:2249-2295`). Desviación histórica
  aprobada aparte: el guiado de atraque web (perfil v²/2a) difiere del
  bang-bang de Java por D-057.
- El piloto debe frenar (`STOP`) al perder el objetivo y limpiar el acelerador;
  si se cambia, revisar `04_autopilot`.
- Los comentarios de `Pilot` sobre "frenada" son históricos; el piloto
  automático real está en `Autopilot`.

## 10. Dependencias

Movimiento y combustible, nave y módulos, minería, estaciones, HUD.


## 11. Propuesta UPD-006 (no implementada)

`UPD-006` separa dos especialidades, pendiente de aprobación global:

- `AUTOPILOT` existente: minería, asteroides, bidones y selección de blancos.
- `DOCKING_AUTOPILOT` nuevo: aproximación, alineación y acoplamiento en
  estaciones.
- El estacionamiento manual no requiere módulo y debe seguir siendo funcional.
- La migración de guardados y la semántica de `MyGame.pickTarget()` se definen en
  `UPD-006-T35`.

Decisión: `D-019`. No se ha modificado el código del piloto automático.
