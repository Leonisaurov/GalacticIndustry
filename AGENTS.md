# GalacticIndustry — router del proyecto

Juego Android en **Java + libGDX 1.14.2**. Build canónico: **apkc + apkc-deps**
(sin Gradle). `app/module.toml` es solo un puente para CodeAssist.

- **Código del juego:** `src/com/example/codegame/`
- **Recursos:** `assets/`, `res/`, `lib/<abi>/`
- **Herramientas:** `tools/`
- **Documentación:** `docs/`

Este archivo es un **router**. Cada regla vive en una política; aquí solo están
el arranque obligatorio, la tabla de contexto y los enlaces.

## Arranque obligatorio

1. Ejecuta `git status --short` y `python3 tools/continuity.py status`.
   Registra archivos ajenos y tareas/sesiones activas. **No son tuyos.**
2. Consulta `docs/STATUS.md`; no abras el tracker completo si no hace falta.
3. Consulta `docs/INDEX.md` y abre **solo** la ficha `docs/systems/<sistema>.md`
   correspondiente.
4. Aplica el **contraste obligatorio** de [session-start](docs/policies/session-start.md):
   audita el código real antes de proponer o cambiar nada.
5. Comprueba dependencias `COMPLETADO` y decisiones pendientes.
6. Abre sesión con `python3 tools/continuity.py new-session ...` si no existe.
7. Reserva la tarea con `python3 tools/continuity.py claim ...`; el `claim`
   exige una actualización aprobada con `approval.explicit=true` y evidencia.

Después implementa, prueba, verifica criterios, actualiza tracker, sesión,
decisiones, ficha e `INDEX.md`, y ejecuta `python3 tools/sync-dashboard.py`.
No empieces otra tarea sin que el usuario lo pida.

## Contexto mínimo por tipo de tarea

| Tipo de tarea | Lee siempre | No hace falta abrir |
|---|---|---|
| Documentación | `STATUS.md`, `INDEX.md`, ficha afectada, esta política | `src/`, recursos, tracker completo |
| Código de juego | ficha del sistema, `docs/reference/arquitectura.md`, archivos concretos | `MASTER_PLAN.md` completo, fichas de otros sistemas |
| Herramientas/continuidad | [continuity](docs/policies/continuity.md), `CONCURRENCY.md`, script afectado | `src/`, `assets/`, `res/` |
| Actualización o plan | [updates](docs/policies/updates.md), [refinement](docs/policies/plan-refinement.md), `UPD-XXX.md` | código no afectado |
| Pruebas | `docs/reference/pruebas.md`, `tools/run-tests.sh --list`, ficha | suite completa por defecto |
| Panel | `docs/dashboard/README.md`, `dashboard.js`, `sync-dashboard.py` | lógica de vuelo |

Cada tarea declara `contextFiles` y `contextDocs`. Si no los declara, el
validador avisa al completarla (no bloquea tareas históricas).

## Lectura con presupuesto (tokens)

- El arranque (este archivo + `STATUS.md` + `INDEX.md`) cuesta ~4k tokens; no
  lo amplíes sin motivo.
- Abre solo las secciones citadas (`§`, `D-XXX`, anclas), nunca el documento
  entero: `MASTER_PLAN.md` e `IMPLEMENTATION_LOG.md` son históricos; no los
  leas de corrido.
- `docs/DECISIONS.md` completo ≈ 13.5k tokens: lee la tabla «Resumen» y salta
  a la sección citada. `reference/arquitectura.md` ≈ 9.5k: usa su índice.
- Para estimar el coste de cualquier documento:
  `python3 tools/check-docs.py --budgets`.

## Políticas

- [Arranque, lectura y contraste](docs/policies/session-start.md)
- [Continuidad, tracker y sesiones](docs/policies/continuity.md)
- [Commits y conservación del trabajo](docs/policies/commits.md)
- [Actualizaciones y aprobación](docs/policies/updates.md)
- [Refinamiento del plan](docs/policies/plan-refinement.md)
- [Documentación y fuentes](docs/policies/documentation.md)
- [Pruebas y verificación](docs/policies/testing.md)
- [Reglas críticas del juego](docs/policies/game-rules.md)

## Navegación

| Documento | Responsabilidad |
|---|---|
| `docs/IMPLEMENTATION_TRACKER.json` | Fuente canónica del estado |
| `docs/STATUS.md` | Resumen generado; no editar a mano |
| `docs/INDEX.md` | Mapa de sistemas, código, decisiones y pruebas |
| `docs/systems/*.md` | Ficha de referencia por sistema |
| `docs/updates/` | Planes `UPD-XXX` y su esquema |
| `docs/policies/` | Reglas permanentes por tema |
| `docs/reference/` | Arquitectura, convenciones, pruebas y build |
| `docs/start/README.md` | Recorrido mínimo de 5 minutos |
| `docs/DECISIONS.md` | Decisiones aprobadas o aplazadas |
| `docs/sessions/S-XXX.md` | Registro de cada sesión |
| `docs/CONCURRENCY.md` | Bloqueo y coordinación entre sesiones |
| `docs/dashboard/index.html` | Panel autocontenido para `file://` |

El plan maestro (`docs/MASTER_PLAN.md`) y `docs/IMPLEMENTATION_LOG.md` son
históricos: no se reescriben. Los cambios posteriores van en `docs/updates/`.

## Comandos mínimos

```sh
# Build / ejecutar
tcr -c 3 -m 2G -r 128M apkc build --inc
apkc run --inc

# Lógica sin Android
java -cp "build/classes:jar/*" com.example.codegame.SelfTest

# Pruebas
tools/run-tests.sh --list
tools/run-tests.sh 01_logic 04_autopilot
tools/run-tests.sh --tools

# Web (port) — probar en el teléfono via adb reverse
cd web && python3 -m http.server 8000 --bind 0.0.0.0 &
adb reverse tcp:8000 tcp:8000
adb shell am start -n com.example.harness/.MainActivity

# Continuidad y panel
python3 tools/continuity.py status
python3 tools/continuity.py doctor
python3 tools/check-docs.py
python3 tools/sync-dashboard.py
python3 tools/sync-dashboard.py --check
python3 tools/tests/continuity_test.py
```

## No hacer

- No implementar ni commitear una propuesta sin aprobación explícita.
- No marcar `COMPLETADO` sin pruebas, evidencias y criterios verificados.
- No inventar estados, rutas, clases ni pruebas.
- No usar `git reset --hard`, `git clean`, `git checkout --` sobre archivos
  modificados, `git stash` ajeno ni `git add .`.
- No editar `docs/STATUS.md` a mano ni el bloque `tracker-data` del panel.
- No añadir servidores, backends, bases de datos, CDN ni APIs.
- No mantener el bloqueo durante la implementación.
- No mezclar trabajo ajeno en un commit ni hacer `push` sin pedirlo.

## Orquestación (reglas para agentes IA)

Promovidas desde la skill `gi-game` (2026-11-18). Aplican a toda sesión de agentes en este repo.

1. Todo encargo a subagente exige: carga explícita de la skill `gi-game`, alcance acotado y `## Done` con comando de verificación literal y salida esperada.
2. Bloque de evidencia ejecutable obligatorio: al menos un comando ejecutado con su salida literal, o `archivo:línea` si el subagente no tiene shell; sin ese bloque, el informe se devuelve sin evaluar (rechazo automático).
3. "Terminado" = compila + pruebas relevantes + criterios del tracker + sesión/ficha/`INDEX.md` + panel sincronizado; la evidencia de cierre apunta a cada paso.
4. Nadie implementa, aprueba ni commitea una propuesta sin el contraste obligatorio (IMPLEMENTADA/PARCIAL/AUSENTE/POR VERIFICAR…); la aprobación de un `UPD-XXX` es solo del usuario, por `continuity.py apply` con `approval.explicit=true` y `evidence` literal.
5. El orquestador es de solo lectura: `git status --short`, `git diff --stat` y la whitelist de `.opencode/opencode.json` (`continuity.py status/doctor/lock-status`, `sync-dashboard.py --check`, `check-docs.py --budgets`). Toda escritura (claims, `apply`, commits) pasa por el usuario o por subagentes con sus permisos.
6. En investigaciones largas, notas en disco bajo `docs/sessions/S-XXX.md`; la compactación pierde el contexto.
