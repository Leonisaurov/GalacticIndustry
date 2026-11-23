# Junie — Guías globales de orquestación

Este directorio contiene las guías globales para que Junie actúe como **orquestador de alto nivel** en el proyecto GalacticIndustry, inspirado en el esquema de orquestación multi-agente de OpenCode (OAK).

## Guías

| Guía | Descripción |
|---|---|
| [orchestration.md](orchestration.md) | **Orquestación de alto nivel:** filosofía, roles especializados, flujo canónico, clasificación de tareas, gates de aprobación, anti-patrones, permisos, integración con continuity.py, presupuesto de tokens, definición de "Terminado". |
| [subagent-delegation.md](subagent-delegation.md) | **Delegación a subagentes:** principios, estructura del encargo, tipos de subagente (investigador, implementador, verificador, builder, documentador), validación de informes, re-delegación, plantilla base, ejemplo completo. |
| [verification.md](verification.md) | **Verificación y completado:** criterios de "Terminado", verificación por tipo de cambio, contraste obligatorio, evidencia ejecutable, validación de informes, gates de aprobación, sincronización final, anti-patrones. |
| [audit-fronts.md](audit-fronts.md) | **Auditoría por frentes:** fases de descubrimiento y ejecución, frentes paralelos, muestras negativas, estructura de informes con ID/gravedad/veredicto, rondas sucesivas sin repetir, integración con continuity.py. |

## Agentes especializados

| Agente | Descripción |
|---|---|
| [agents/auditor.md](agents/auditor.md) | **Agente Auditor:** auditoría profunda por frentes con subagentes, dos fases (descubrimiento/ejecución), paridad Java↔web, reglas de cierre. Inspirado en `iceman` de OpenCode. |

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
- **`.opencode/opencode.json`** — Permisos efectivos del orquestador.
- **`docs/policies/`** — Políticas permanentes por tema.
- **`tools/continuity.py`** — Sistema de continuidad y tracker.
- **`tools/sync-dashboard.py`** — Sincronización del panel y STATUS.md.

## Inspiración

Este esquema se inspira en:

- **OpenCode Agent Orchestration Kit (OAK)** — Roles especializados, flujos durables, gates de aprobación.
- **Orchestrator-opencode** — 16 agentes especializados con anti-hallucinación.
- **Principios de OpenCode** — Delegación por sesiones hijas, permisos como plano de control, evidencia ejecutable.

Adaptado para Junie en el contexto de GalacticIndustry con su sistema de continuidad, tracker y políticas existentes.
