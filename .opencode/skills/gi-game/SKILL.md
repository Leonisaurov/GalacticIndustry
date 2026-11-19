---
name: gi-game
description: Trabajar en el proyecto GalacticIndustry (juego Android Java + libGDX 1.14.2, build apkc). Úsala en cualquier tarea de este repo: arranque obligatorio, presupuestos de lectura, flujo continuity.py (status → new-session → claim → apply → sync-dashboard), verificación mínima por tipo de cambio, definición de "terminado" y gates de aprobación humana.
---

# gi-game — GalacticIndustry

Raíz del proyecto: `/home/leonisauro/Develop/Android/GalacticIndustry`. Juego Android **Java + libGDX 1.14.2**. Build canónico: **apkc + apkc-deps** (sin Gradle). `app/module.toml` es solo puente para CodeAssist. `src/com/example/codegame/` = código; `assets/`, `res/`, `lib/<abi>/` = recursos; `tools/` = herramientas; `docs/` = documentación; `.opencode/` = config/skills de entorno IA.

## Arranque obligatorio (en orden)

1. `git status --short` — cataloga archivos ajenos; NO los toques ni los reviertas.
2. `python3 tools/continuity.py status` (el orquestador tiene permiso; `--json` también) — observa `nextAction`.
3. `docs/STATUS.md` (generado por `sync-dashboard.py`; NO editarlo a mano) y `docs/INDEX.md` (mapa de fichas).
4. SOLO la ficha `docs/systems/<sistema>.md` afectado; `docs/reference/arquitectura.md` por índice si hace falta; para herramientas/continuidad: `docs/policies/continuity.md` y `docs/CONCURRENCY.md`.
5. Dependencias `COMPLETADO` del tracker y `decisionIds` pendientes.
6. Sesión: `python3 tools/continuity.py new-session ...` si no existe; reserva tarea: `python3 tools/continuity.py claim ...` (falla si la aprobación no es explícita; NO la pidas ni simules tú).

**Contraste obligatorio** antes de proponer cualquier cambio: audita el código real y clasifica IMPLEMENTADA / PARCIAL / AUSENTE / INCOMPLETA VISUALMENTE / INCONSISTENTE / PLANIFICADA / POSPUESTO / POR VERIFICAR. Sin verificación → POR VERIFICAR. Si documento y código discrepan, **prevalece el código**.

## Presupuesto de lectura (tokens)

- Arranque ≈ 4k; no lo amplíes sin motivo.
- NUNCA `docs/IMPLEMENTATION_TRACKER.json` completo, `MASTER_PLAN.md` ni `IMPLEMENTATION_LOG.md` de corrido.
- `docs/DECISIONS.md` completo ≈ 13.5k → lee solo la tabla «Resumen» + la sección citada.
- `docs/reference/arquitectura.md` ≈ 9.5k → índice y salta por anclas.
- `python3 tools/check-docs.py --budgets` — coste de cualquier documento.

## Continuidad: reglas duras

- Fuente única: `docs/IMPLEMENTATION_TRACKER.json`. Se cambia SOLO vía `continuity.py apply plan.json` (con `expectUpdatedAt`), `append` o `replace`. Jamás a mano.
- `STATUS.md` y el panel (`docs/dashboard/`) son derivados: no editar a mano. Regenerar: `python3 tools/sync-dashboard.py`.
- Lock `docs/.continuity.lock`: solo en claim/apply/append/replace/sync-dashboard. NUNCA durante implementación o pruebas.
- `claim` rechaza: actualización no aprobada o sin `approval.explicit=true` + `approval.evidence`; dependencias o `decisionIds` sin resolver; tarea COMPLETADO/POSPUESTO/BLOQUEADO; EN_PROGRESO de otra sesión. Conflicto (exit 2) → relee el tracker y reintenta (no escribas copias antiguas).
- Si la validación falla, NO se escribe nada. Códigos de salida 0–5.
- Una sesión = una tarea principal. Cambios ajenos son legítimos: no revertir, no stagir, no commitear.

## Verificación mínima por tipo de cambio

| Cambio | Verificación |
|---|---|
| Lógica de juego (`src/...`) | `java -cp "build/classes:jar/*" com.example.codegame.SelfTest` |
| Vuelo / economía / muerte / autopiloto | además, actualizar `SelfTest` |
| Tracker / panel / enlaces / docs | `python3 tools/sync-dashboard.py --check`, `python3 tools/check-docs.py`, `python3 tools/tests/continuity_test.py`, `tools/run-tests.sh --tools` |

Matiz de la whitelist de lectura: `sync-dashboard.py --check` NO escribe tracker ni `STATUS.md`, pero SÍ toma el lock `docs/.continuity.lock` (brevemente, solo durante la comprobación). `check-docs.py --budgets` solo imprime estimaciones de tokens y termina con exit 0; no escribe, no normaliza y no corrige nada. Ninguno de los dos sustituye a un `apply` real.
| Pruebas acotadas | `tools/run-tests.sh 01_logic 04_autopilot` (NUNCA `--all` salvo petición expresa del usuario) |
| Build | `tcr -c 3 -m 2G -r 128M apkc build --inc` ; ejecutar: `apkc run --inc` |
| Panel | servir `web/` + `adb reverse tcp:8000 tcp:8000` + `adb shell am start -n com.example.harness/.MainActivity` |

## "Terminado" significa TODO esto

Compila + pruebas relevantes en verde + criterios de la tarea + tracker aplicado (`apply`) + sesión actualizada (`docs/sessions/S-XXX.md`) + decisiones + ficha del sistema + `docs/INDEX.md` + panel/`STATUS.md` sincronizados (`sync-dashboard.py` y `--check` OK). Commit por tarea terminada (mensaje `T-207: ...` / `UPD-002-T03: ...`); **nunca** `git push` sin que el usuario lo pida; cargar `tcr` para builds; nunca `git add .`; no commitear generados (`build/`, `jar/`, `res/__deps/`, `deps.installed.json`, `R.java`, `Manifest.java`).

## Gates de aprobación humana (un agente NUNCA los cruza)

| Acción | ¿Quién aprueba? |
|---|---|
| Aprobar un `UPD-XXX` (`approval.explicit=true` + `evidence` con cita literal) | SOLO el usuario; la aprobación queda ESCRITA en el tracker vía `continuity.py apply` (`approval.evidence` con cita literal). El panel no escribe en el proyecto: sus borradores/localStorage no son canónicos |
| Implementar una propuesta / commitearla implementada | SOLO el usuario |
| Reasignar sesión abandonada (`--allow-reassign --reason`) | SOLO el usuario |
| `git push` · `tools/run-tests.sh --all` · empezar la siguiente tarea | SOLO el usuario |

Un «sí» a otro tema NO es aprobación (`approvedBy`, `approvedAt`, `basis`, `evidence`). Sin eso, `--check` y `claim` fallan.

## Formato obligatorio de encargos a subagentes (y de sus informes)

Todo encargo lleva: objetivo en una frase; rutas exactas; fragmentos críticos PEGADOS (error, línea, decisión del usuario); decisiones ya tomadas y qué NO tocar; alcance y límites; formato y tamaño de salida; nivel de investigación; y `## Done` con: archivos exactos que deben quedar tocados + comando de verificación literal + salida esperada. Informe aceptable = resultado + evidencia ejecutable + incertidumbre + `## Done`. Bloque de evidencia mínimo (obligatorio): al menos UN comando ejecutado literal y su salida literal — o, para subagentes sin shell, citas `archivo:línea` de cada hecho material. Sin ese bloque, el informe se devuelve sin evaluar su contenido (rechazo automático, sin excepciones). En investigaciones largas: notas en disco bajo `docs/sessions/S-XXX.md` (la compactación pierde el contexto).

Si la tarea exige evidencia ejecutable, asígnala a un subagente con permiso de shell (builder/qa); con subagentes sin shell, exige citas `archivo:línea` y NUNCA pidas comandos. Plantilla base del encargo: `.opencode/skills/gi-game/encargo.template.md`.

## Reglas de orquestación (añadidas por el entorno) (promovidas a AGENTS.md 2026-11-18)

1. Todo encargo a subagente en este repo exige: carga explícita de esta skill (`carga la skill gi-game`) + alcance + `## Done` con comando de verificación literal (`--tools`, `--check`, SelfTest…).
2. Bloque de evidencia ejecutable obligatorio: al menos un comando ejecutado con su salida literal, o `archivo:línea` si el subagente no tiene shell; sin ese bloque, el informe se devuelve sin evaluar.
3. El orquestador (y ningún subagente) NO propone implementar nada sin pasar antes el contraste obligatorio con clasificación.
4. El orquestador NO aprueba UPD, NO promueve propuestas, NO hace push, NO commitea con el árbol sucio a medias: reporta al usuario.
5. El orquestador es de solo lectura salvo `git status --short`/`git diff --stat` y la whitelist de `.opencode/opencode.json` (status/doctor/lock-status/--check/--budgets); `git status`/`git diff` pelados están denegados. `--check` no escribe tracker/STATUS pero sí toma `docs/.continuity.lock` un instante; `--budgets` solo imprime, no normaliza. Todo lo de escritura (claims, apply, commits) pasa por el usuario o por subagentes con su propio permiso.
6. Permisos efectivos del orquestador (verificado en sesión 2026-11-18): el `orquestador.md` global carga primero (deny shell `*`, permite `git status *`/`git diff *` como patrón y `edit`/`glob`/`grep` deny); `.opencode/opencode.json` del proyecto carga DESPUÉS y sus reglas ganan a igualdad de especificidad — por eso la whitelist exacta (`git diff --stat`, comandos python3 de lectura) funciona pese al deny global del md; última coincidencia gana.
7. Anti re-delegación: antes de volver a delegar en el mismo agente, declara por escrito qué devolvió y qué cambió en el encargo; sin esa declaración escrita, no hay re-delegación.

## No hacer

No implementar ni commitear propuestas sin aprobación explícita; no marcar COMPLETADO sin pruebas/evidencias; no editar `STATUS.md`, `tracker-data`/`derived-data` del panel ni tracker a mano; no leer `MASTER_PLAN.md`/`IMPLEMENTATION_LOG.md` completos ni el tracker completo; no inventar clases, rutas, pruebas ni estados; no `git reset --hard`, `git clean`, `git checkout --` sobre modificados, `git stash` ajeno ni `git add .`; no añadir servidores/backends/BD/CDN/APIs; no retener el lock durante implementación; no commitear archivos generados.
