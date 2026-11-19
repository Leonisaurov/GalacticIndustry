# Política — Documentación y fuentes

[← Router](../../AGENTS.md) · [Índice](../INDEX.md)

## Jerarquía de fuentes

| Documento | Responsabilidad | No debe contener |
|---|---|---|
| `docs/IMPLEMENTATION_TRACKER.json` | Estado operativo canónico | Prosa larga de diseño |
| `docs/DECISIONS.md` | Decisiones aprobadas, aplazadas o resueltas | Copia del estado de tareas |
| `docs/MASTER_PLAN.md` | Especificación histórica | Estado actualizado |
| `docs/INDEX.md` | Mapa de navegación | Duplicación del plan |
| `docs/systems/*.md` | Ficha de un sistema | Duplicación del plan |
| `docs/STATUS.md` | Resumen generado | Datos a mano |
| `docs/IMPLEMENTATION_LOG.md` | Historial hasta S-092 | Estado canónico |
| `docs/sessions/S-XXX.md` | Registro de sesión | Estado canónico |
| `docs/CONCURRENCY.md` | Bloqueo y coordinación | Estado de tareas |
| `docs/policies/*.md` | Regla permanente por tema | Copia del tracker |
| `docs/reference/*.md` | Arquitectura, convenciones, pruebas y build | Estado de ejecución |

Los demás documentos enlazan a estas fuentes; no se añaden nuevas fuentes de
verdad ni se duplican bloques extensos.

## Reglas

- `docs/STATUS.md` es derivado: se regenera con `tools/sync-dashboard.py`.
- No edites a mano `tracker-data` ni `derived-data` del panel.
- Al mover un documento, actualiza todos los enlaces y ejecuta
  `python3 tools/check-docs.py`.
- `docs/INDEX.md` es el hub: si cambia un sistema, una ruta, una tarea o una
  prueba, actualiza su fila.
- Lee con presupuesto: abre solo la sección citada (`§`, `D-XXX`, ancla), nunca
  el documento entero; `python3 tools/check-docs.py --budgets` estima el coste
  de cada `.md`.
- No inventes clases, archivos, pruebas ni rutas.
- Mantén la fuente ASCII en la UI del juego; en documentación se permiten
  acentos.
- El plan maestro y el log histórico no se reescriben.
