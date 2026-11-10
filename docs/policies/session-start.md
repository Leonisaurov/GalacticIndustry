# Política — Arranque, lectura y contraste

[← Router](../../AGENTS.md) · [Índice](../INDEX.md)

## Arranque

1. `git status --short` y `python3 tools/continuity.py status`. Guarda la lista
   de archivos ajenos; no los pises.
2. `docs/STATUS.md` para el estado; `docs/INDEX.md` para localizar el sistema.
3. Abre solo la ficha `docs/systems/<sistema>.md` y los archivos que la tarea
   declara en `contextFiles`/`contextDocs`.
4. Consulta las decisiones aplicables en `docs/DECISIONS.md`.
5. Comprueba dependencias `COMPLETADO` y `decisionIds` sin resolver.
6. Abre sesión y reserva la tarea antes de editar.

## Reglas de lectura

- No leas el tracker completo ni `docs/MASTER_PLAN.md` completo salvo que la
  tarea lo exija.
- No explores todo `src/` si el índice ya señala los archivos.
- Si el índice no cubre el sistema, haz búsquedas dirigidas y corrige la ficha
  y la fila de `INDEX.md` al terminar.
- Si documento y código discrepan, prevalece el código real; corrige el
  documento y déjalo registrado.

## Contraste obligatorio con el código real

Ninguna propuesta se convierte en tarea o cambio sin auditar la implementación
real. Una descripción del usuario no prueba que algo no exista: puede estar
implementado, parcial o funcionar distinto.

1. Localiza archivos, clases y métodos.
2. Investiga el comportamiento real.
3. Consulta ficha del sistema y decisiones.
4. Describe qué hace hoy, con referencias reales.
5. Define qué se quiere conseguir.
6. Localiza la brecha.
7. Diseña solo lo necesario; no reconstruyas lo que ya sirve.
8. Clasifica: `IMPLEMENTADA`, `PARCIAL`, `AUSENTE`,
   `INCOMPLETA VISUALMENTE`, `INCONSISTENTE`, `PLANIFICADA`, `POSPUESTO` o
   `POR VERIFICAR`.
9. Registra la clasificación y las referencias en la propuesta o ficha, no solo
   en el chat.

Si no se puede verificar, marca `POR VERIFICAR` y explica qué falta. Se aplica a
`UPD-XXX` y a las revisiones del panel.

## Recuperación tras una interrupción

1. No des por terminada una tarea `EN_PROGRESO`.
2. Mira `assignedSessionId`, `assignedAt` y la sesión asignada.
3. Inspecciona el código y `git status --short`.
4. Ejecuta las pruebas relevantes y determina qué falta.
5. Continúa con la misma sesión o, si está abandonada y el usuario lo autoriza,
   reclama con `--allow-reassign --reason`.
6. Si no puedes continuar, marca `BLOQUEADO` con el motivo.

No empieces otra tarea mientras haya una `EN_PROGRESO` recuperable.
