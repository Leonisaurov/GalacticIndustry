# Decisiones pendientes

[← Índice](INDEX.md) · [Registro completo](DECISIONS.md) · [Estado](STATUS.md)

Este archivo es solo un **puntero corto**. La fuente canónica es
`docs/DECISIONS.md`; el estado operativo vive en
`docs/IMPLEMENTATION_TRACKER.json`.

## Ahora mismo

`UPD-015` (port del juego a HTML/JS/CSS en `web/`) está **APROBADA** (S-120):
el usuario confirmó el plan final con "Adelante". Todas las decisiones de
producto (D-044…D-054) están cerradas (ver `docs/DECISIONS.md`).

`D-024` (tutorial y campaña) sigue aplazada por decisión histórica.

## Cómo se resuelve

1. El usuario responde con una decisión concreta.
2. Se actualiza `docs/DECISIONS.md`.
3. Se refleja en el tracker con `tools/continuity.py apply`.
4. Se regenera el panel con `tools/sync-dashboard.py`.

No se aprueba una actualización ni se implementa una propuesta por una pregunta
abierta; hace falta confirmación explícita y evidencia.
