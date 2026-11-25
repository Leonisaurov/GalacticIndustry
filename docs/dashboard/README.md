# Panel de continuidad

Panel visual autocontenido de GalacticIndustry. Se abre con doble clic en
`index.html` y funciona con `file://` sin servidor, CDN ni red.

## Archivos

| Archivo | Responsabilidad |
|---|---|
| `index.html` | Estructura del panel: plantilla única de versión, nav (Versiones…Reglas + **Tablero**), bloque `tracker-data` con los datos embebidos para `file://`, bloque `derived-data` con los indicadores derivados y la sección «Tablero de propuestas y referencias» (propuestas votables, capturas del APK, icono, paleta y tipografía) + lightbox de recursos |
| `dashboard.css` | Tema oscuro/claro, selector, línea de tiempo, tarjetas, tablas, badges y responsive |
| `dashboard.js` | Modelo de versiones, selector compacto/descriptivo, línea de tiempo, contenido dinámico, filtros, propuestas, expedientes, temas y refresco por HTTP. Lee los indicadores y la próxima acción de `derived-data`; si el bloque falta, usa el cálculo local de respaldo |
| `resources.js` | Fuente única de recursos visuales (UPD-015-T40): `GI_REFERENCES`, `GI_COMPARE_SHOTS`, `GI_ICON_ASSETS`, `GI_PROPOSALS` (con SVG inline), `GI_PALETTE_GROUPS`, `GI_TYPE_SPECIMENS`, `GI_RESOURCES` (taskId → recursos) y votos (`gi-propuestas-v1`). Mismo directorio; la usan este panel y su sección «Tablero de propuestas y referencias». Sin build ni dependencias |
| `veredictos.json` | Estado de ejecución (no fuente canónica): votos/notas del tablero escritos por `tools/panel_serve.py` (`PUT /api/veredictos`). Lo lee el agente con `cat`; el tracker manda |
| `../../tools/panel_serve.py` | Servidor opcional: estático sin caché + `GET/PUT/POST/DELETE /api/veredictos` (el panel le escribe los votos). Sin dependencias; localhost. El panel también funciona por `file://` sin él (votos en `localStorage`) |

## Tablero y recursos visuales (UPD-015-T40)

Todo el tablero vive en este panel (no hay página standalone):

- **«Recursos visuales» por subtarea** — bloque que aparece al desplegar la
  tarea: capturas del APK (UPD-015-T01), comparativos de paridad (T35), icono
  (T38), propuestas (UPD-015-T16/T22/T24/T26, UPD-007-T01/T03/T06/T11),
  UPD-003-T01 (paleta) y acceso al tablero (UPD-015-T40). Imágenes **relativas
  a la raíz** (`../../web/…`); sin `web/` el panel abre igual. Miniaturas con
  lightbox propio (←/→/Esc/Tab) y carga diferida al expandir.
- **«Tablero de propuestas y referencias»** (`#tablero`, enlace «Tablero» en la
  navegación) — propuestas SVG votables (Aprobar/Rechazar + nota, contadores,
  filtros, veredictos exportables por Copiar/`.txt`), galería de las 36 capturas
  del APK, icono T38, paleta D-015 con hex copiable y especímenes tipográficos.
- Los votos enlazan su tarjeta (`#propuesta-<id>`, destello `:target`) y viven en
  `localStorage` (`gi-propuestas-v1`) o en `docs/dashboard/veredictos.json`
  cuando se sirve por HTTP con `tools/panel_serve.py` → sección
  «Veredictos del tablero → archivo». Nunca en el tracker.

`docs/PROJECT_DASHBOARD.html` se conserva como redirección de compatibilidad
para enlaces antiguos.

## Organización por versiones

La implementación inicial es la versión visual **0.1**. Cada actualización
`UPD-XXX` tiene una etiqueta `displayVersion` estable:

| Versión | Identificador | Contenido |
|---|---|---|
| 0.1 | `BASE` | Plan maestro original (`stages` + `tasks`) |
| 0.2 | `UPD-001` | Sistema de actualizaciones y revisiones |
| 0.3 | `UPD-002` | Contexto por sistema y coordinación concurrente |
| 0.4 | `UPD-003` | Identidad visual industrial |
| 0.5 | `UPD-004` | Compra e instalación de módulos de nave |
| 0.6 | `UPD-005` | Dashboard por versiones, selector y línea de tiempo |
| 0.7 | `UPD-006` | Exploración, navegación, personaje y comienzo de partida |
| 0.8 | `UPD-007` | Renovación gráfica del mundo (propuesta pendiente de aprobación) |
| 0.9 | `UPD-008` | Rediseño y organización del dashboard (carta estelar) |
| 0.10 | `UPD-009` | Scroll interno en listas largas y pulido del panel |
| 0.11 | `UPD-010` | Reconstrucción visual del panel: carta náutica técnica |
| 0.12 | `UPD-011` | Indicadores derivados canónicos y verificación comprobable |
| 0.13 | `UPD-012` | Homogeneización del harness y estado operativo único |

La numeración es solo de presentación. Los identificadores internos (`BASE`,
`UPD-XXX`, `T-XXX`, `S-XXX`) no cambian. `displayVersion` se guarda en el
tracker para que las etiquetas históricas no cambien al añadir actualizaciones.

## Selector y línea de tiempo

- **Selector**: lista horizontal de la versión más reciente a la más antigua.
  El elemento seleccionado se destaca con un marcador dorado. Comparte estado
  con la línea de tiempo. Cada tarjeta compacta muestra estado y una barra mini
  de progreso; el modo descriptivo añade nombre, descripción, objetivo y cifras.
  Se puede recorrer con las flechas, `Inicio` y `Fin` cuando el foco está en el
  selector.
- **Modo compacto** (predeterminado): número de versión, identificador, estado y
  barra de progreso.
- **Modo descriptivo**: además muestra nombre, descripción, objetivo y progreso
  con cifras. La preferencia se guarda en `localStorage` (`gi-version-mode`); no
  es fuente de verdad.
- **Línea de tiempo**: de `0.1` a la versión más reciente, con puntos
  seleccionables, anillo de progreso por versión, cifras tabulares y
  desplazamiento horizontal con fundido en los bordes. Se auto-centra en la
  versión seleccionada. No representa versiones futuras.

Al abrir el panel se selecciona `meta.currentUpdateId`. Si no existe, se elige la
actualización activa más reciente; si no hay activas, la versión más reciente
registrada. Una propuesta pendiente se muestra con su estado y un aviso, nunca
como trabajo en desarrollo.

## Plantilla dinámica

Debajo del selector y la línea de tiempo hay una sola plantilla. Solo se
renderiza la versión seleccionada:

1. Identificación: nombre, versión, identificador, estado, fecha, descripción y
   objetivo.
2. Progreso: porcentaje de implementación y conteos de completadas, en progreso,
   listas, pendientes y bloqueadas.
3. Etapas o grupos: las etapas `S0`–`S11` solo para la versión `0.1`; grupos
   propios si la actualización declara `groups`; lista plana si solo tiene
   tareas.
4. Tareas: búsqueda y filtros por estado, etapa/grupo, prioridad y orden. Cada
   tarea se expande con dependencias, contexto, artefactos, pruebas, evidencias
   y registro.
5. Historial: solo sesiones y registros relacionados con la versión.
6. Pendientes: tareas bloqueadas, con decisión o pospuestas de la versión.
7. Ficha completa: aprobación, sistemas, funcionalidades, referencias, criterios
   y observaciones de la actualización.

La información global (resumen, estado actual, propuestas pendientes de
aprobación, decisiones, problemas, tareas bloqueadas de otras versiones,
actividad reciente y reglas) vive después del contenido de la versión y no
cambia al seleccionar otra.

La tarjeta **Próximo paso** consume `derived-data.siguienteAccion`, el mismo
modelo que `continuity.py status` y `STATUS.md`. Si no hay tarea ejecutable pero
sí una propuesta pendiente, muestra la propuesta y su aviso de aprobación en
lugar de un vacío. Los badges de estado y las etiquetas de sesión usan el
vocabulario canónico del tracker (`En progreso` / `Completado`).

**Sesiones abiertas** se lee de `derived-data.sesionesAbiertas`: muestra las
sesiones `EN_PROGRESO` y advierte si alguna no tiene tarea activa o documento.

### Auditorías continuas

La sección **Auditorías** (`#auditorias`) queda separada de las versiones y
actualizaciones. Presenta estado, ciclos y sesiones vinculadas, conteos de
hallazgos, filtro por estado y enlace al informe Markdown. El resumen procede
de `derived-data.auditorias`; el panel solo filtra y representa los datos
canónicos. Los informes viven bajo `docs/audits/` y se abren en el mismo
directorio del repositorio. El filtro admite todos los estados de hallazgo y
«Todos»; si no hay auditorías se muestra el estado vacío.

### Listas largas con scroll interno

Las listas que crecen con los datos no alargan la página: cada una tiene una
altura máxima proporcional al viewport y desplazamiento interno. Se aplica a
decisiones, problemas técnicos, tareas bloqueadas, aprobaciones pendientes,
tareas de la versión, historial de la versión y actividad reciente. Un fundido
en el borde superior o inferior (según la posición) y la barra de desplazamiento
indican que hay más contenido; ambos desaparecen cuando la lista cabe entera o
se llega a ese extremo. Cada contenedor es enfocable por teclado
(`tabindex="0"`, `role="region"`, `aria-label`) y las teclas de dirección lo
desplazan. El scroll se conserva al refrescar datos y se reinicia al cambiar de
versión o de filtros.

### Accesibilidad y estados

- Todos los controles (botones, chips, selectores de versión, puntos de la línea
  de tiempo, cierre de modales y volver arriba) definen hover, foco visible,
  activo y deshabilitado. El foco visible usa el anillo dorado del tema.
- Los modales abren con el foco en su primer campo, atrapan `Tab` y `Shift+Tab`,
  cierran con `Escape`, marcan el resto de la página como `inert` +
  `aria-hidden` y devuelven el foco al control que los abrió.
- La posición, el resumen de versión y la distribución usan `aria-live` para
  anunciar cambios; la navegación marca la sección activa con `aria-current`.
- Con `prefers-reduced-motion: reduce` se desactivan transiciones y
  transformaciones.

### Regla de progreso

El porcentaje usa solo tareas `category=implementation` con
`countsForProgress=true` de la versión seleccionada. Si no hay tareas de
implementación, se muestra `—`, no un porcentaje ficticio. Las versiones
`RECHAZADA` o `ARCHIVADA` no contabilizan tareas pendientes. Las tareas
`POSPUESTO` y `REQUIERE_DECISION` se muestran aparte y no se suman a
`PENDIENTE`.

## Datos

`index.html` contiene el tracker integrado, porque `file://` no permite leer
`IMPLEMENTATION_TRACKER.json` con `fetch()`. Hay **dos bloques generados** en el
HTML y un tercer artefacto para HTTP: `docs/dashboard/data.json`, que reúne
`tracker` y `derivada` bajo el mismo bloqueo y se escribe de forma atómica.

| Bloque | Marcadores | Contenido |
|---|---|---|
| `tracker-data` | `TRACKER_DATA_START` / `TRACKER_DATA_END` | Copia exacta del JSON canónico |
| `derived-data` | `DERIVED_DATA_START` / `DERIVED_DATA_END` | Indicadores calculados por `vista_derivada()` en Python |

`derived-data` vive **fuera** del bloque `tracker-data`: añadirlo dentro
rompería `embedded_tracker()` y la comparación con el JSON canónico. Lo emite
`tools/sync-dashboard.py` de forma determinista (solo depende del tracker, sin
fechas de ejecución) y contiene progreso base, preparación, conteos por estado,
progreso por actualización, mapa `id → displayVersion`, la regla de
«Actualización actual», la versión seleccionada por defecto, los conteos de
aprobaciones y el resultado de la verificación. El JS **lee** esos valores en
lugar de recalcularlos; si el bloque no existe o no es legible (HTML antiguo),
usa el cálculo local de respaldo.

```sh
python3 tools/sync-dashboard.py          # panel + docs/STATUS.md + ambos bloques
python3 tools/sync-dashboard.py --check  # falla con exit 1 si algo diverge
```

`--check` compara cuatro artefactos: `tracker-data` contra el JSON canónico,
`derived-data` contra `vista_derivada(tracker)`, `STATUS.md` contra
`status_markdown(tracker)` y `data.json` contra
`{"tracker": tracker, "derivada": vista_derivada(tracker)}`. Si `data.json`
falta o está desfasado, falla con `exit 1`. No edites ninguno a mano.

**Una sola regla de «Actual».** `actualizacionActual` (para `top-update` y
`STATUS.md`) siempre es trabajo autorizado: `meta.currentUpdateId` si el tracker
lo fija, si no la activa autorizada más reciente y, si no hay activas, la
autorizada más reciente. Una propuesta `PROPUESTA`, `EN_REVISION` o
`PENDIENTE_APROBACION` **nunca** se presenta como trabajo en desarrollo.
`versionPorDefecto` es distinta: reproduce `defaultVersionId()` de `UPD-005`
§6.3 y sí puede seleccionar la versión más reciente registrada, porque se
muestra con su estado real y su aviso.

El badge **Última verificación** ya no lee `meta.lastVerification` (un valor
autodeclarado sin escritor): muestra `DERIVED.verificacion`, emitido solo tras
`validate()` sin errores y con la lista de comprobaciones que `--check`
ejecuta de verdad.

Si el panel se sirve por HTTP, el botón **Actualizar** descarga `data.json` y
aplica `tracker` y `derivada` juntos antes de renderizar. Valida que
`derivada.derivadoDe` coincida con `tracker.meta.lastUpdated`; si falla, conserva
los embebidos con indicador `warn`, nunca `ok`, y el aviso nombra `data.json` y
sugiere ejecutar `tools/sync-dashboard.py`. Con `file://` no se intenta `fetch`.
No se reimplementa `validate()` de Python en JS.

La sincronización usa `tools/continuity_io.py`: toma un bloqueo `flock` breve,
relee el tracker, valida y escribe `STATUS.md`, el HTML y `data.json` de forma
atómica. Dos
sesiones pueden sincronizar a la vez; el resultado refleja el tracker más
reciente. Si el proceso muere entre las dos escrituras, los derivados pueden
quedar desfasados hasta la siguiente sincronización. Ver
[`../CONCURRENCY.md`](../CONCURRENCY.md).

## Actualizaciones y revisiones

El selector conserva las acciones **Nueva propuesta** y **Preparar expediente de
revisión**:

- **Nueva propuesta**: redacta una propuesta, la guarda como borrador local y
  permite descargar `.md`, `.txt` y copiar un bloque JSON para el tracker. El
  bloque incluye `displayVersion` y `objective`.
- **Preparar expediente de revisión**: selecciona etapas, tareas, tareas de
  actualización, sistemas, funcionalidades y actualizaciones; descarga un
  expediente `.md` o `.txt` con la sección final `OBSERVACIONES DEL USUARIO`.

Los documentos se generan con `Blob` y `URL.createObjectURL`. No se escribe en
el proyecto desde el navegador: con `file://` eso no es posible. Los borradores
de `localStorage` son temporales y no son la fuente canónica. La persistencia
real es el tracker y los archivos de `docs/updates/`, actualizados por un agente.

Flujo completo: [`docs/updates/README.md`](../updates/README.md).

## Veredictos del tablero → archivo (`docs/dashboard/veredictos.json`)

El tablero de propuestas guarda los votos en dos sitios, según el protocolo:

| Protocolo | Dónde viven los votos | Señal en la UI |
|---|---|---|
| `file://` | Solo `localStorage` del navegador (`gi-propuestas-v1`) | «votos: solo navegador» |
| `http://` (servidor normal) | `localStorage` + aviso (el endpoint no existe) | «votos: no se pudo escribir» / «votos: solo navegador» |
| `http://` con `tools/panel_serve.py` | `localStorage` **y** `docs/dashboard/veredictos.json` (escritura atómica en cada voto) | «votos → veredictos.json ✓» |

El servidor lee y escribe **solo** `docs/dashboard/veredictos.json` bajo la
raíz servida, más la estática:

```sh
python3 tools/panel_serve.py 8788 .      # raíz del repo
# → http://127.0.0.1:8788/docs/dashboard/index.html
```

Endpoint (mismo origen): `GET/PUT/POST/DELETE /api/veredictos`. `PUT` valida
`{"version": 1, "veredictos": {"<id>": {"s": "aprobada"|"rechazada", "n"?: nota}}}`
(ids `[a-z0-9-]`, nota ≤ 500 caracteres, ≤ 500 entradas) y escribe atómicamente
(tempfile + fsync + `os.replace`); `DELETE` restaura el archivo vacío. El
formato es el mismo que `localStorage`, más `version` y `updatedAt`.

**Para el agente**: `cat docs/dashboard/veredictos.json` es la ruta rápida para
leer las decisiones del tablero sin abrir el navegador. `veredictos.json` es
estado de ejecución (como `data.json`), no fuente canónica: el tracker manda.
Sin dependencias ni base de datos; pensado para localhost.

## Pruebas

```sh
tools/run-tests.sh --tools              # --check, check-docs, continuidad, panel, panel_serve
python3 tools/sync-dashboard.py --check
python3 tools/tests/continuity_test.py
node tools/tests/dashboard_versions_test.js
python3 tools/tests/dashboard_versions_test.py
python3 tools/tests/panel_serve_test.py
```

`--tools` no forma parte de `--all` (el runner solo descubre
`[0-9][0-9]_*.sh`). `continuity_test.py` incluye mutaciones de estado,
`currentUpdateId`, `displayVersion` y del propio bloque derivado que **deben**
hacer fallar `--check`. La prueba de renderizado ejecuta `dashboard.js` en un
DOM mínimo de Node y comprueba selector, línea de tiempo, modos, contenido por
versión, progreso aislado, ausencia de etapas inventadas, pendientes globales,
estados de propuesta, que los KPIs leen `derived-data` (con respaldo local si
falta) y que un `fetch` con forma inválida o `lastUpdated` desincronizado se
rechaza con `warn` conservando los embebidos. No sustituye una revisión visual
en navegador, pero detecta regresiones de datos y de plantilla sin red.
