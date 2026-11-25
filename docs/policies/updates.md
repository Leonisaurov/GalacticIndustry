# Política — Actualizaciones y aprobación

[← Router](../../AGENTS.md) · [Flujo completo](../updates/README.md) · [Decisiones](../DECISIONS.md)

`docs/MASTER_PLAN.md` es histórico. Todo cambio posterior se registra como
`UPD-XXX` en `docs/updates/` y en `updates[]` del tracker.

## Crear una propuesta

- Nace en `PROPUESTA`, `EN_REVISION` o `PENDIENTE_APROBACION`.
- `approval.status = "PENDIENTE"`, `approval.explicit = false`.
- Incluye auditoría, alcance, sistemas, tareas, criterios y pruebas.
- Registra las dudas como decisiones pendientes; no las inventes resueltas.

## Aprobar

- Solo el usuario aprueba. Una pregunta abierta, una sugerencia o un “sí” a otro
  tema no son aprobación.
- Registra `approvedBy`, `approvedAt`, `basis`, `evidence` con la cita literal y
  `explicit = true`.
- Sin `explicit=true` y `evidence` no vacía, `--check` y `claim` fallan.
- `legacy=true` solo se admite en actualizaciones históricas ya `COMPLETADA`;
  no sirve para aprobar trabajo nuevo.

Una auditoría continua puede corregir hallazgos pequeños y comprendidos dentro
de su alcance explícitamente autorizado. Si el alcance crece o el hallazgo
requiere trabajo amplio/dependiente, conviértelo en una UPD y conserva el gate
de aprobación de D-041; la aprobación de auditoría no aprueba la UPD.

## Trabajar

- Las tareas `UPD-XXX-TNN` viven en `updates[].tasks`; no alteran el progreso
  base.
- Una actualización en estado de propuesta no puede tener tareas
  `EN_PROGRESO` ni `COMPLETADO`.
- No se reutilizan IDs ni se renumeran tareas.
- Una tarea nueva puede referenciar tareas históricas sin cambiar su estado.
- El panel prepara propuestas y expedientes descargables; no escribe en el
  proyecto. Los borradores de `localStorage` no son estado canónico.

## Cerrar

Una actualización pasa a `COMPLETADA` solo cuando sus tareas de progreso están
`COMPLETADO`, sus criterios y pruebas están verificados y no quedan
refinamientos `PENDIENTE`.

No se añaden servidores, backends, bases de datos, CDN ni APIs para gestionar
actualizaciones.
