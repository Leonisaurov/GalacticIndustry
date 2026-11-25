# Política — Continuidad, tracker y sesiones

[← Router](../../AGENTS.md) · [Índice](../INDEX.md) · [Concurrencia](../CONCURRENCY.md)

## Fuente de verdad

`docs/IMPLEMENTATION_TRACKER.json` es la única fuente canónica del estado.
`docs/STATUS.md` y el panel son derivados generados por
`tools/sync-dashboard.py`; no se editan a mano.

## Sesiones

- Cada sesión abre `docs/sessions/S-XXX.md` con
  `python3 tools/continuity.py new-session --agent "..." --title "..."`.
- La sesión queda `EN_PROGRESO`; se cierra con `session.update` o
  `closeSession` y un resultado `COMPLETADO`.
- El log histórico anterior a S-093 no se reescribe.
- Una sesión abierta sin tarea activa es un aviso de `doctor`; inspecciónala
  antes de continuar.

## Reserva de tareas

## Auditorías continuas

Las auditorías viven en `audits[]`, separadas de las actualizaciones. Cada una
requiere autorización explícita y alcance escrito; puede agrupar ciclos de
varias sesiones. Registra cada ciclo y hallazgo con `continuity.py apply` y
mantén diagnóstico/evidencia extensa en el informe Markdown bajo
`docs/audits/`. Usa `continuity.py audit-check-close AUD-XXX` para revisar
pendientes antes del cierre. Es un chequeo de solo lectura; no cierra sesiones
ni auditorías. Los hallazgos resueltos requieren evidencia y sesión; los
convertidos enlazan una UPD aprobada.

- `python3 tools/continuity.py claim T-XXX --session S-XXX --agent "..."`.
- No reclames una tarea `EN_PROGRESO` de otra sesión sin inspeccionarla y sin
  autorización.
- `claim` rechaza tareas de una actualización no aprobada o sin
  `approval.explicit=true` y `approval.evidence`.
- Resuelve dependencias y `decisionIds` antes de reclamar.

## Cambios en el tracker

- Usa `python3 tools/continuity.py apply plan.json`; nunca escribas el JSON a
  mano.
- El plan relee bajo bloqueo, aplica solo sus operaciones, valida y escribe de
  forma atómica.
- Usa `expectUpdatedAt` para detectar conflictos. Si el tracker cambió, relee y
  reintenta.
- No mantengas `docs/.continuity.lock` durante la implementación.
- Para documentos compartidos usa `continuity.py replace` o `append`.

## Estados de tarea

Las definiciones canónicas viven en `statusDefinitions` y
`updateStatusDefinitions` del tracker. Resumen operativo:

| Estado | Uso |
|---|---|
| `PENDIENTE` | No iniciada o con dependencias sin cumplir |
| `LISTO` | Dependencias completadas; ejecutable |
| `EN_PROGRESO` | Una sesión la está trabajando |
| `COMPLETADO` | Implementada, probada y con criterios verificados |
| `BLOQUEADO` | Un problema impide continuar |
| `POSPUESTO` | Aplazada conscientemente |
| `REQUIERE_DECISION` | Necesita decisión del usuario |

Una tarea solo pasa a `COMPLETADO` con pruebas y evidencias. Las tareas de
preparación no cuentan para el progreso de implementación.

## Cierre

1. Ejecuta las pruebas de la tarea y verifica criterios.
2. Aplica estado, artefactos, evidencias y `executionLog`.
3. Escribe la sesión.
4. Actualiza ficha, `INDEX.md` y decisiones si cambió algo.
5. Ejecuta `python3 tools/sync-dashboard.py` y revisa `doctor`.
6. **Cierra el ciclo con git:** commitea el trabajo de la sesión (paths
   explícitos, sin `git add .`) o registra el commit pendiente como bloqueante
   explícito en la sesión y en el pendiente vivo del plan. `doctor` avisa con
   «Arbol git: SUCIO» mientras haya archivos sin commit (S-154); una sesión no
   se da por cerrada dejando el commit indefinido: el trabajo sin commit se
   acumula como «cambios ajenos» en las sesiones siguientes.
7. No empieces la siguiente tarea sin autorización.
