# Política — Refinamiento del plan

[← Router](../../AGENTS.md) · [Actualizaciones](updates.md) · [Esquema](../updates/README.md#refinamientos)

Un comentario del usuario durante la revisión de un plan no es un chat aparte:
es una entrada trazable que puede cambiar tareas, criterios, grupos o el orden.
Esta política es permanente.

## Cómo preguntar

- Pregunta lo justo para desbloquear una decisión; no conviertas la revisión en
  un cuestionario.
- Separa hechos verificados de preferencias del usuario.
- Si una respuesta cambia el alcance, dilo antes de programar.
- No interpretes una respuesta ambigua como aprobación del plan completo.

## Cómo registrar

Cada comentario se guarda en `updates[].refinements[]` con:

| Campo | Contenido |
|---|---|
| `id` | `R-001`, `R-002`, … permanente |
| `date` | Fecha ISO |
| `sessionId` | Sesión donde se recibió |
| `quote` | Cita literal del usuario |
| `summary` | Qué pidió, en una frase |
| `impact` | Tareas, grupos o documentos afectados |
| `status` | `PENDIENTE`, `APLICADO`, `RECHAZADO` o `APLAZADO` |
| `evidence` | Commit, sesión o documento que lo demuestra |

No parafrasees la cita como si fuera del usuario. Si no hay cita, no inventes
una aprobación.

## Cómo traducirlo al plan

1. Contrasta el comentario con el plan y el código real.
2. Enumera el delta: tareas nuevas, divididas, movidas o eliminadas.
3. Actualiza `docs/updates/UPD-XXX.md` y el tracker en el mismo movimiento.
4. Marca el refinamiento `APLICADO` solo cuando el cambio exista y tenga
   evidencia.
5. Muestra el delta al usuario y vuelve a pedir aprobación si cambió el alcance.

## Reglas de aprobación

- Una actualización `APROBADA` o posterior no puede conservar refinamientos
  `PENDIENTE`.
- `sync-dashboard.py` valida cita, resumen, efecto y estado; un `APLICADO` exige
  evidencia.
- El panel muestra cuántos refinamientos tiene el plan y el último aplicado.
- Ninguna respuesta del usuario se queda solo en el chat.
