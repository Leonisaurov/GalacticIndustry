# Decisiones pendientes

[← Índice](INDEX.md) · [Registro completo](DECISIONS.md) · [Estado](STATUS.md)

Este archivo es solo un **puntero corto**. La fuente canónica es
`docs/DECISIONS.md`; el estado operativo vive en
`docs/IMPLEMENTATION_TRACKER.json`.

## Ahora mismo

No hay decisiones pendientes ni actualizaciones sin cerrar: `STATUS.md` reporta
0 pendientes, 0 auditorías activas (además de AUD-001) y 0 decisiones pendientes.

Notas de cierre que antes aparecían como abiertas y ya están resueltas:

- `UPD-015` (port del juego a HTML/JS/CSS en `web/`) quedó como **plan único**
  del port web (consolidación S-150; entradas del tracker de los lotes borradas
  en S-151; ver `docs/updates/UPD-015.md` y `docs/STATUS.md`). El port está
  COMPLETADO y verificado. T40 (tablero de referencias y propuestas) quedó
  COMPLETADA en S-121.
- La validación del usuario citada como «UPD-016-T09» y «UPD-017-T05»
  (Brave/WebHarness) se cerró en S-153, y la persistencia de zooms
  («UPD-020-T01/T02») se implementó como `UPD-015-T42/T43` (COMPLETADO);
  ver `docs/updates/UPD-015.md` §equivalencias.
- La PWA/service worker sigue retirada temporalmente (D-055) y se restaura al
  cerrar la estabilización.

`D-058` (sección propia de «Configuraciones») está **APLICADA** (S-160, por
petición explícita del usuario): la pantalla `CONFIG` existe en Java
(`MyGame`, sin `ZOOM_CONFIG`) y en web (`GameState.CONFIG = 18` con el modo
contextual `ZOOM_CONFIG`, divergencia aceptada en R5U-02); la pausa quedó
reducida a CONTINUAR / MENU / CONFIGURACION.

`D-024` (tutorial y campaña) sigue aplazada por decisión histórica.

## Cómo se resuelve

1. El usuario responde con una decisión concreta.
2. Se actualiza `docs/DECISIONS.md`.
3. Se refleja en el tracker con `tools/continuity.py apply`.
4. Se regenera el panel con `tools/sync-dashboard.py`.

No se aprueba una actualización ni se implementa una propuesta por una pregunta
abierta; hace falta confirmación explícita y evidencia.
