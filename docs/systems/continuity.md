# Sistema — Continuidad, tracker y panel

[← Índice](../INDEX.md) · [Estado](../STATUS.md) · [Tracker](../IMPLEMENTATION_TRACKER.json)

| Campo | Valor |
|---|---|
| Estado | **Implementado** |
| Código | `tools/sync-dashboard.py`, `tools/continuity.py`, `tools/continuity_model.py`, `tools/continuity_io.py`, `tools/check-docs.py`, `tools/panel_serve.py`, `docs/dashboard/index.html`, `dashboard.css`, `dashboard.js`, `resources.js`, `veredictos.json` |
| Documentación | `docs/dashboard/README.md`, `docs/updates/README.md`, `docs/audits/plantilla.md`, `docs/CONCURRENCY.md`, `docs/sessions/README.md`, `docs/MASTER_PLAN.md` §18 |
| Decisiones | D-013 (actualizaciones y revisiones), D-014 (coordinación concurrente), D-016 (versiones de presentación y dashboard dinámico), D-017 (contraste obligatorio), D-031…D-039 (dashboard), D-040 (commit por tarea o plan aprobado), D-041 (aprobación final explícita) |
| Tareas | T-003, T-006, T-007, UPD-001-T01…T06, UPD-002-T01…T06, UPD-005-T01, UPD-006, UPD-008…UPD-014 |
| Pruebas | `python3 tools/sync-dashboard.py --check`, `python3 tools/check-docs.py`, `python3 tools/tests/continuity_test.py` (31), `node tools/tests/dashboard_versions_test.js`, `python3 tools/tests/dashboard_versions_test.py`, `python3 tools/tests/check_docs_test.py`, `python3 tools/tests/panel_serve_test.py`, apertura del panel con `file://` |

## 1. Descripción

Infraestructura que permite a sesiones independientes recuperar el estado,
registrar su trabajo y sincronizar el panel sin un agente coordinador. El
tracker JSON es la fuente canónica; el panel y `STATUS.md` son derivados.

## 2. Estado real

| Pieza | Estado | Detalle |
|---|---|---|
| Tracker canónico | Implementado | Etapas, tareas base, decisiones, sesiones, incidencias, actualizaciones y catálogo de revisión. |
| Validador | Implementado | IDs, estados, dependencias, ciclos, documentos, aprobaciones explícitas y legado, referencias y concurrencia. |
| `STATUS.md` | Implementado | Generado desde el tracker; incluye conteos, sesiones activas, contexto de la tarea y referencias. |
| Panel `file://` | Implementado | Datos embebidos; sin servidor, CDN ni red. Por HTTP puede releer el JSON. |
| Panel por versiones | Implementado | Selector compacto/descriptivo, línea de tiempo y plantilla dinámica; solo se renderiza la versión seleccionada. |
| Componentes y accesibilidad | Implementado | Estados hover/foco/activo/deshabilitado, breakpoints ordenados, modales con foco atrapado y devuelto, fondo `inert` y regiones `aria-live`. |
| Actualizaciones `UPD-XXX` | Implementado | Propuesta, aprobación explícita, tareas propias, `displayVersion`, `groups`, `refinements` y estado de propuesta en el panel. |
| `data.json` | Implementado | Tracker y derivada juntos para el auto-refresco HTTP; generado bajo el mismo bloqueo. |
| `Panel por HTTP con veredictos a archivo` | Implementado | `tools/panel_serve.py` sirve el panel sin caché y expone `/api/veredictos`; los votos del tablero se escriben en `docs/dashboard/veredictos.json` (atómico, validado). Por `file://` los votos viven en `localStorage` («solo navegador»). |
| Políticas y contexto | Implementado | `AGENTS.md` es router; `docs/policies/` reparte reglas; cada tarea declara contexto. |
| Escrituras atómicas | Implementado | Temporal + `fsync` + `os.replace` en `tools/continuity_io.py`. |
| Bloqueo entre sesiones | Implementado | `flock` sobre `docs/.continuity.lock`; se libera al morir el proceso. |
| Reserva de tareas | Implementado | `tools/continuity.py claim` con `assignedSessionId`. |
| Modelo de estado | Implementado | `tools/continuity_model.py` concentra la próxima acción y la normalización de sesiones; lo consumen `continuity.py`, `STATUS.md` y los derivados del panel. |
| Sesiones por archivo | Implementado | `docs/sessions/S-XXX.md`; la sesión se registra al abrirse con `outcome: EN_PROGRESO` y se cierra con `session.update` o `closeSession`. |
| Catálogo de revisión | Implementado | `catalog.update` vincula una actualización nueva a sus sistemas y funcionalidades. |
| Auditorías continuas | Implementado | `audits[]` reúne ciclos y sesiones; hallazgos con estados validados enlazan evidencia, sesiones, UPD e informe Markdown. `audit-check-close` enumera bloqueos de cierre. |
| Panel de auditorías | Implementado | Sección aparte de versiones/planes; filtro de estado, sesiones/ciclos, hallazgos y enlaces de informe, usando `derived-data.auditorias`. |
| Contraste obligatorio | Implementado (documentación) | `AGENTS.md` y `docs/updates/README.md` exigen auditar el código real y clasificar la brecha antes de crear tareas. |

## 3. Componentes y responsabilidades

| Componente | Responsabilidad |
|---|---|
| `tools/continuity_io.py` | Bloqueo `flock`, escritura atómica, lectura JSON, raíz configurable. |
| `tools/continuity_model.py` | Modelo único de estado: `siguiente_accion()`, `normalizar_outcome()` y etiquetas; sin estado propio. |
| `tools/continuity.py` | `status`, `doctor`, `new-session`, `claim`, `apply`, `audit-check-close`, `append`, `replace`, `lock-status`. |
| `tools/check-docs.py` | Valida enlaces locales de `AGENTS.md` y `docs/**/*.md`, y que cada ficha de sistema esté referenciada en `docs/INDEX.md`. |
| `tools/sync-dashboard.py` | Valida el tracker, calcula `vista_derivada()`, regenera `STATUS.md` y los bloques `tracker-data` / `derived-data` del panel bajo bloqueo. |
| `tools/panel_serve.py` | Servidor opcional del panel (http sin caché) con `/api/veredictos` (GET/PUT/POST/DELETE); escribe `docs/dashboard/veredictos.json` de forma atómica. El panel por `file://` no lo necesita (votos en `localStorage`). |
| `docs/dashboard/veredictos.json` | Estado de ejecución de los votos del tablero (legible por el agente). No es fuente canónica. |
| `docs/dashboard/dashboard.js` | Modelo de versiones, selector compacto/descriptivo, línea de tiempo, plantilla dinámica, sección de auditorías, filtros, búsqueda, propuestas, expedientes, refinamientos y scroll interno. Consume `derived-data` con respaldo local y `data.json` por HTTP. |
| `docs/dashboard/data.json` | Artefacto generado con `tracker` y `derivada`; se descarga completo para no mezclar versiones. |
| `docs/IMPLEMENTATION_TRACKER.json` | Estado operativo canónico. |
| `docs/STATUS.md` | Resumen derivado; nunca se edita a mano. |

## 4. Flujo

1. El agente lee `AGENTS.md`, `STATUS.md` e `INDEX.md`.
2. Abre su sesión con `continuity.py new-session` (queda activa en el tracker).
3. Consulta `continuity.py status`: imprime la próxima acción derivada del
   modelo único, no solo `meta.nextTaskId`.
4. Reserva la tarea con `continuity.py claim`.
5. Aplica cambios al tracker con un plan JSON y `expectUpdatedAt`.
6. Ejecuta `sync-dashboard.py` (o deja que `apply` lo haga); genera
   `tracker-data`, `derived-data`, `STATUS.md` y `data.json`.
7. Cierra la sesión con `session.update` o `closeSession` y escribe su resumen en
   `docs/sessions/S-XXX.md`.
8. No hay un agente permanente de mantenimiento.

## 5. Decisiones aplicables

- **D-013:** plan maestro histórico + actualizaciones `UPD-XXX`; aprobación
  explícita antes de implementar.
- **D-014:** coordinación descentralizada, bloqueo breve, escritura atómica y
  detección de conflictos por tarea.
- **D-016:** la implementación inicial es la versión visual `0.1`; cada
  actualización tiene `displayVersion` estable. Una única plantilla dinámica,
  selector y línea de tiempo compartiendo selección. La numeración no cambia
  IDs internos.
- **D-036:** las listas largas del panel (decisiones, problemas, bloqueadas,
  aprobaciones, tareas e historiales) usan altura máxima y scroll interno con
  fundidos, barra temática y foco de teclado; no alargan la página.
- **D-037:** se conserva la carta estelar de `D-033` y se reconstruye su
  ejecución visual; se descarta la dirección industrial.
- **D-038:** sans del sistema para UI y prosa, mono para cifras, IDs, versiones y
  fechas; sin serif.
- **D-039:** una sola fuente de verdad por cifra; cabecera comprimida, readout
  rail, resumen global denso y distribución única en el bloque global.
- **D-041:** una actualización aprobada exige `approval.explicit=true` y
  `approval.evidence` con la cita del usuario. `explicit=false` solo se admite
  en legado histórico ya `COMPLETADA` con `legacy=true`; el gate de `claim` y
  `doctor` se aplica en UPD-014-T08.

## 6. Tareas relacionadas

T-003 (tracker), T-006 (panel), T-007 (validación), UPD-001 (actualizaciones y
revisiones), UPD-002 (contexto y concurrencia), UPD-005 (dashboard por
versiones), UPD-008 (rediseño del panel), UPD-009 (scroll interno), UPD-010
(reconstrucción visual y accesibilidad), UPD-011 (derivados canónicos) y
UPD-012 (modelo de estado y homogeneización) y UPD-013 (doctor, enlaces,
cifras completas y sesiones abiertas).

## 7. Pruebas existentes

- `sync-dashboard.py --check`: tracker válido y los cuatro artefactos coherentes
  (`tracker-data`, `derived-data`, `STATUS.md` y `data.json`); valida `displayVersion`,
  `objective`, `meta.initialVersion` y `groups`. Falla con `exit 1` ante
  cualquier divergencia.
- `continuity_test.py`: modificaciones independientes, conflicto en la misma
  tarea, interrupción, bloqueos, sincronización concurrente, conservación de
  trabajo ajeno, dependencias entre tareas de actualización, sesiones activas,
  cierre de sesión, versiones/grupos, mutaciones de derivados, próxima acción
  compartida, aprobación explícita/legado, gate de `claim`, refinamientos,
  `data.json` y rechazo de resultados de sesión no canónicos (31 pruebas).
- `continuity_test.py` incluye la señal de árbol git de doctor (S-154): LIMPIO
  tras commit, SUCIO con archivos sin commit (aviso y muestra) y N/D en
  sandboxes sin repositorio.
- `dashboard_versions_test.js` / `.py`: renderizado en DOM mínimo de Node;
  selector, línea de tiempo, modos, contenido por versión, progreso aislado,
  ausencia de etapas inventadas, pendientes globales, propuesta pendiente y
  consumo de `derived-data` con respaldo local. Desde S-166 también el
  generador de propuestas y el expediente de revisión (UPD-001-T04):
  descargas .md/.txt capturadas vía Blob/`<a download>` simulados, campos
  registrados, bloque JSON del tracker, once secciones del expediente y
  datos ausentes marcados (nunca inventados).
- `tools/run-tests.sh --tools`: ejecuta `--check`, `check-docs.py`,
  `continuity_test.py`, las pruebas del panel y `check_docs_test.py` sin
  dispositivo Android ni build. No forma parte de `--all`.
- Apertura manual del panel con `file://`.

## 8. Aprobación, políticas y refresco (UPD-014)

- `approval.explicit=true` y `approval.evidence` son obligatorios para aprobar;
  `claim` aplica el mismo gate. El legado histórico ya `COMPLETADA` conserva
  `explicit=false` y `legacy=true`.
- `AGENTS.md` es un router de 111 líneas; las reglas viven en ocho políticas de
  `docs/policies/` y `check-docs.py` exige que existan y estén enlazadas.
- Los documentos de referencia están en `docs/reference/`; el recorrido mínimo,
  en `docs/start/README.md`.
- `data.json` se escribe de forma atómica y `--check` falla si falta o diverge.
  El panel lo descarga entero y aplica tracker y derivada juntos; con `file://`
  conserva los bloques embebidos y no hace `fetch`.
- Los `refinements[]` registran cita, resumen, impacto, estado y evidencia; una
  actualización aprobada no puede conservar uno `PENDIENTE`.

## 9. Problemas conocidos

- El panel no puede escribir en el proyecto desde `file://`; las propuestas y
  expedientes se descargan, no se guardan solos.
- La prueba de renderizado usa un DOM mínimo de Node, no un navegador real; los
  cambios visuales se verifican con Firefox headless en 1440/1024/768/390 px y
  ambos temas, midiendo desbordamiento y altura de cabecera.
- Los archivos derivados (`STATUS.md`, `index.html`) pueden quedar uno detrás de
  otro si el proceso muere entre dos escrituras; `--check` lo detecta con
  `exit 1` y la siguiente sincronización lo corrige.
- Una sesión interrumpida permanece `EN_PROGRESO` hasta que otra la inspecciona
  y la cierra; no se borra automáticamente.
- `IMPLEMENTATION_LOG.md` conserva el historial anterior a S-093; las sesiones
  nuevas viven en `docs/sessions/`.

## 10. Dependencias

Depende de Python 3 y `fcntl` (Linux/macOS). No usa red, servidores, bases de
datos ni dependencias externas.

## 11. Modelo de estado y sesiones (UPD-012)

`tools/continuity_model.py` es la única implementación de dos reglas que antes
vivían en varias capas:

- `siguiente_accion(tracker)` decide el próximo paso operativo con una
  prioridad explícita: tarea `EN_PROGRESO`, `meta.nextTaskId` ejecutable, tarea
  base lista, tarea de actualización autorizada, propuesta pendiente de
  aprobación, bloqueo o `ninguna`. `continuity.py status`, `STATUS.md` y
  `vista_derivada().siguienteAccion` consumen el mismo resultado; el panel lo
  muestra como «Próximo paso».
- `normalizar_outcome()` acepta los valores históricos (`Completado`,
  `En progreso`) y los reduce a `COMPLETADO` o `EN_PROGRESO`. El validador
  rechaza cualquier otro resultado y `closeSession` escribe ya el valor
  canónico.

El panel conserva su cálculo local solo como respaldo cuando el HTML no tiene
`derived-data`; no es una segunda fuente de verdad.

## 12. Diagnóstico y documentación (UPD-013)

- `continuity.py doctor [--json]` valida el tracker, ejecuta `--check`, informa
  del árbol git («Arbol git: LIMPIO / SUCIO (N archivo(s) sin commit) / N/D»,
  con aviso y muestra de hasta 5 archivos; S-154), lista sesiones abiertas
  (con `sinTarea`), propuestas pendientes y la próxima acción. Sale con 1 solo
  ante errores; un aviso no bloquea.
- `tools/check-docs.py` valida enlaces locales de `AGENTS.md` y `docs/**/*.md`
  y exige que cada ficha de `docs/systems/` esté referenciada en
  `docs/INDEX.md`.
- `STATUS.md` separa tareas base y de actualización, y muestra las propuestas
  pendientes. El panel lista las sesiones abiertas y avisa de las que no tienen
  tarea activa o documento.

## 13. Indicadores derivados (UPD-011)

Antes de UPD-011 el panel recalculaba en JavaScript los KPIs que Python ya
calculaba para `STATUS.md`, y existían tres reglas distintas para decidir qué
era la «Actualización actual». `--check` solo comparaba dos artefactos y podía
dar verde mientras el panel mostraba una propuesta sin aprobar como trabajo
vigente.

Ahora `vista_derivada(tracker)` es la única fuente de cálculo. Es determinista
(no incluye relojes ni marcas de ejecución), se emite en el bloque
`derived-data` con marcadores propios fuera de `tracker-data`, y el JS la lee
con un respaldo local para HTML antiguo. `--check` compara ese bloque con un
cálculo nuevo y falla si difiere. La regla de «Actual» se separa en dos:

- `actualizacionActual`: solo trabajo autorizado; alimenta `top-update` y
  `STATUS.md`. Nunca una propuesta sin aprobar.
- `versionPorDefecto`: selección inicial del panel según `UPD-005` §6.3; puede
  ser la versión más reciente registrada, mostrada con su estado y su aviso.

El badge de verificación se deriva del mismo bloque (ya no de
`meta.lastVerification`, que era autodeclarado) y el refresco por HTTP valida
forma mínima y coherencia de `meta.lastUpdated` antes de aplicar el JSON; si
falla, conserva los embebidos con indicador `warn`. Referencia completa:
[`updates/UPD-011.md`](../updates/UPD-011.md) y
[`dashboard/README.md`](../dashboard/README.md).
