# Junie — Guías globales de orquestación

Este directorio contiene las guías globales para que Junie actúe como **orquestador de alto nivel** en el proyecto GalacticIndustry.

## Guías

| Guía | Descripción |
|---|---|
| [orchestration.md](orchestration.md) | **Orquestación de alto nivel:** filosofía, roles especializados, flujo canónico, clasificación de tareas (Nivel 1-5), anti-patrones, permisos del orquestador, integración con continuity.py. Los gates de aprobación y "Terminado" viven en `verification.md`. |
| [subagent-delegation.md](subagent-delegation.md) | **Delegación a subagentes:** principios, estructura del encargo (9 secciones), tipos de subagente (investigador, implementador, verificador, builder, documentador), re-delegación, plantilla base, ejemplo completo. La validación de informes vive en `verification.md`. |
| [verification.md](verification.md) | **Verificación y completado:** criterios canónicos de "Terminado" (10 puntos), verificación por tipo de cambio, contraste obligatorio, evidencia ejecutable, validación de informes, gates de aprobación, sincronización final, anti-patrones. |
| [audit-fronts.md](audit-fronts.md) | **Auditoría por frentes:** fases de descubrimiento y ejecución, 9 frentes estándar, paralelización, muestras negativas, estructura de informes con ID/gravedad/veredicto, rondas sucesivas sin repetir, integración con continuity.py. |

## Agentes especializados

| Agente | Descripción |
|---|---|
| [agents/auditor.md](agents/auditor.md) | **Agente Auditor:** auditoría profunda por frentes con subagentes, dos fases (descubrimiento/ejecución), paridad Java↔web, reglas de cierre. |

## Arquitectura del sistema

```
┌─────────────────────────────────────────────────────────────┐
│                     USUARIO                                 │
│  - Aprueba propuestas (approval.explicit=true)              │
│  - Define prioridades y alcance                             │
│  - Recibe reportes con evidencia                            │
└────────────────────────┬────────────────────────────────────┘
                         │
                         ▼
┌─────────────────────────────────────────────────────────────┐
│                  ORQUESTADOR (Junie)                        │
│  - Solo lectura: git status, continuity.py, --check         │
│  - Clasifica tareas (Nivel 1-5)                             │
│  - Delega a subagentes especializados                       │
│  - Valida informes contra criterios de Done                 │
│  - Reporta al usuario con evidencia                         │
└────────┬──────────┬──────────┬──────────┬───────────────────┘
         │          │          │          │
         ▼          ▼          ▼          ▼
    ┌──────┐  ┌────────┐  ┌────────┐  ┌────────┐
    │Invest│  │Implement│  │Verify  │  │Builder │
    │gador │  │ador     │  │ador    │  │        │
    └──────┘  └────────┘  └────────┘  └────────┘
    read-only   write+build  shell+tests  shell+apkc
```

## Flujo canónico

1. **Usuario** solicita un cambio.
2. **Orquestador** clasifica la tarea (Nivel 1-5).
3. **Orquestador** delega al subagente adecuado con encargo acotado.
4. **Subagente** ejecuta y retorna informe con evidencia ejecutable.
5. **Orquestador** valida el informe contra criterios de Done.
6. **Orquestador** reporta al usuario con evidencia.
7. **Usuario** aprueba o rechaza.
8. **Orquestador** actualiza tracker, sesión, panel (si hay aprobación).

## Integración con el proyecto

Estas guías se integran con:

- **AGENTS.md** — Router del proyecto con arranque obligatorio y políticas.
- **`.opencode/skills/gi-game/SKILL.md`** — Skill del proyecto con reglas detalladas.
- **`docs/policies/`** — Políticas permanentes por tema.
- **`tools/continuity.py`** — Sistema de continuidad y tracker.
- **`tools/sync-dashboard.py`** — Sincronización del panel y STATUS.md.
