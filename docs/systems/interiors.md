# Sistema — Interiores y avatar

[← Índice](../INDEX.md) · [Estado](../STATUS.md) · [Tracker](../IMPLEMENTATION_TRACKER.json)

| Campo | Valor |
|---|---|
| Estado | **Parcial** (estación personal; naves y estaciones ajenas aplazadas) |
| Código | `InteriorScene.java`, `Room.java`, `Door.java`, `Interactable.java`, `Avatar.java`, `InteriorInput.java`, `InteriorRenderer.java` |
| Documentación | `MASTER_PLAN.md` §8.5; `reference/arquitectura.md` §Marco de interiores, §Avatar y movimiento interior, §Render de interiores, §Interacción por proximidad, §Entrada, salida y guardado del interior |
| Decisiones | D-006 (interiores de estaciones y naves) |
| Tareas | T-1001…T-1007 |
| Pruebas | `01_logic`, `18_interiors` |

## 1. Descripción

El jugador puede entrar en la estación personal y moverse a pie por salas con
puertas e interactuables. El render es cenital. La entrada y salida conservan la
posición del avatar.

## 2. Estado real

| Parte | Estado | Detalle |
|---|---|---|
| Marco de salas | Implementado | `InteriorScene`, `Room`, `Door`. |
| Avatar | Implementado | Movimiento, colisión y sala actual. |
| Render | Implementado | `InteriorRenderer` cenital. |
| Entrada | Implementado | `InteriorInput`. |
| Interacción | Implementado | `Interactable` por proximidad. |
| Guardado de posición | Implementado | `GameSession.saveAvatar()` / `restoreAvatar()`. |
| Interiores de naves | Aplazado | T-1007. |
| Interiores de estaciones ajenas | Aplazado | T-1007. |

## 3. Componentes y responsabilidades

| Componente | Responsabilidad |
|---|---|
| `InteriorScene` | Salas, puertas e interactuables. |
| `Room` / `Door` / `Interactable` | Geometría y puntos de interacción. |
| `Avatar` | Personaje, movimiento, colisión y sala. |
| `InteriorInput` | Entrada de movimiento/interacción. |
| `InteriorRenderer` | Dibujo cenital. |

## 4. Flujo

1. El jugador entra en el interior desde la estación personal.
2. `Avatar` se mueve con `InteriorInput` y colisiona con salas/puertas.
3. `InteriorRenderer` dibuja la sala y los interactuables.
4. Al salir, `GameSession` guarda sala y posición.
5. Al volver, se restaura la posición.

## 5. Decisiones aplicables

- **D-006:** a largo plazo habrá interiores de estaciones y naves. En el alcance
  actual solo está implementado el de la estación personal; T-1007 está
  pospuesta.

## 6. Tareas relacionadas

T-1001 (marco), T-1002 (avatar), T-1003 (render), T-1004 (interacción), T-1005
(entrada/salida/guardado), T-1006 (verificación), T-1007 (naves/estaciones
ajenas, pospuesta).

## 7. Pruebas existentes

`01_logic` (posición y colisión), `18_interiors` (flujo en dispositivo).

## 8. Problemas conocidos

- T-1007 pospuesta: no hay interiores de naves ni de estaciones no propias.
- El render es cenital y sencillo; no hay modelo 3D.
- El joystick y la acción contextual deben seguir visibles en interiores
  (T-1110).

## 9. Dependencias

Estación personal, estaciones, HUD/entrada, persistencia y render.


## 10. Propuesta UPD-006 (histórica, superada)

> **Nota 2026-11-22 (S-169):** UPD-006 fue completada (cierre con D-029) y su
> alcance fue superado por `UPD-007`. Esta sección se conserva tal como se
> escribió antes de la aprobación.

`UPD-006` propone, pendiente de aprobación global:

- Interior dedicado y amplio de la nave nodriza: hangar, concesionario, talleres,
  comercios, instalaciones técnicas, pasillos, tránsito y zonas habitables.
- Arquitectura reutilizable o documentada para homogeneizar con estaciones
  personales.
- Personaje con sprite cenital, orientación, caminata, reposo, colisión e
  interacción.
- Población NPC reducida (6–12) con movimiento y objetivos básicos.
- Los menús se abren desde elementos representados en el mundo.

Decisiones: `D-023`. En la época de la propuesta aún no se había tocado el código de interiores (llegó con UPD-006-COMPLETADA/UPD-007).

## 11. UPD-007 (v0.8, 2026-11-10)

Interiores orgánicos (cenital de nave real, no cajas planas):

- Placa de casco octagonal con paneles remachados y rejillas de ventilación;
  juntas de placas de suelo 2x2 con pernos y seam lines; cables con empalmes
  (determinismo por sala); desgaste tenue (3 manchas); chevrones hazard en
  umbrales de puerta (apuntan hacia dentro de la sala).
- Tiras de luz cálidas (techo) con charcos de luz aditiva; luz ambiental por
  sala y focos por acción (REFINERY parpadeo, REPAIR, FUEL, MARKET, REST, EXIT,
  BOARD_SHIP, dealer/cockpit/technical/living).
- Mobiliario por `Interactable.Action` (tabla cerrada de 11 acciones: STORAGE,
  REPAIR, REFINERY, MARKET, EXIT, BUY_SHIP, EQUIP, FUEL, CONTRACTS,
  BOARD_SHIP y REST); zona de descanso con `Action.REST` (ya no reutiliza
  MARKET); hangar con TU nave.
- Props/NPC por roomId/acción como constantes; `18_interiors` intacto (3/2/3).
- Personajes articulados (compartido avatar/NPC): casco con visera y reflejo,
  peto segmentado, extremidades de 2 huesos con articulaciones, mochila con
  2 cilindros y tanque con LED; silueta por rol (DEALER/WORKSHOP/TECH/CIVIL).
- Escotillas (1-2 por sala, deterministas) y juntas curvas entre paneles de
  pared; holograma de `BUY_SHIP` como silueta de nave compuesta; `FUEL` con
  surtidor + tanque vertical con nivel visible (S-170, cierres de N-1/N-2/N-6).
- Reposo del personaje: respiración con balanceo sutil y bob de caminata de
  4 fases (contacto/paso/opuesto/paso); zancada de NPC alineada a la del avatar
  (`step/STRIDE`); sin LOD en NPCs (dt por frame, actualización barata —
  decisión S-169 N-7: la "actualización baja" del plan no se implementó y el
  comentario que la prometía fue retirado).
- Vanos tipo pasillo homogéneos con el casco (placas con remaches, junta de
  suelo, dintel con luz ámbar); EXIT en verde de seguridad industrial.
