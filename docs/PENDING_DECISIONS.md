# Decisiones pendientes

[← Índice](INDEX.md) · [Registro completo](DECISIONS.md) · [Estado](STATUS.md)

Este archivo es solo un **puntero corto**. La fuente canónica es
`docs/DECISIONS.md`; el estado operativo vive en
`docs/IMPLEMENTATION_TRACKER.json`.

## Ahora mismo

`UPD-015` (port del juego a HTML/JS/CSS en `web/`) quedó como **plan único**
del port web (consolidación S-150; entradas del tracker de los lotes borradas
en S-151; ver `docs/updates/UPD-015.md` y `docs/STATUS.md`). El port está
COMPLETADO y verificado. T40 (tablero de referencias y propuestas) quedó
COMPLETADA en S-121. Quedan abiertas únicamente: UPD-016-T09 y UPD-017-T05
(validación del usuario en Brave/WebHarness) y UPD-020-T01/T02 (persistir los
zooms en el guardado v3, LISTO). La PWA/service worker está retirada
temporalmente (D-055) y se restaura al cerrar la estabilización.

`D-058` (sección propia de «Configuraciones») está **APLAZADA** (S-149): las
configuraciones (pantalla completa, ajuste de zoom) viven en el panel de
PAUSA. No implementar hasta aprobación explícita.

`D-024` (tutorial y campaña) sigue aplazada por decisión histórica.

## Cómo se resuelve

1. El usuario responde con una decisión concreta.
2. Se actualiza `docs/DECISIONS.md`.
3. Se refleja en el tracker con `tools/continuity.py apply`.
4. Se regenera el panel con `tools/sync-dashboard.py`.

No se aprueba una actualización ni se implementa una propuesta por una pregunta
abierta; hace falta confirmación explícita y evidencia.
