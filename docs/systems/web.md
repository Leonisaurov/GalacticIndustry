# Sistema — ASTEROIDES Web (port 1:1 a HTML/JS/CSS)

[← Índice](../INDEX.md) · [Estado](../STATUS.md) · [Tracker](../IMPLEMENTATION_TRACKER.json)

| Campo | Valor |
|---|---|
| Estado | **Implementado** |
| Código | `web/js/gdx/` (gdx-mini), `web/js/core/`, `web/js/render/`, `web/js/ui/`, `web/js/screens/`, `web/js/app/`, `web/js/input/`, `web/js/audio/`, `web/js/save/`, `web/js/shell/`; tablero T40: `docs/dashboard/` (sección «Tablero de propuestas y referencias» + `resources.js`) |
| Documentación | `docs/updates/UPD-015.md` (**plan único del port web**, consolidación S-150), `docs/reports/UPD-015-T35-paridad-visual.md`, `web/README.md`, `docs/sessions/S-121.md` (tablero T40) |
| Decisiones | D-049 (web prioritaria, back-port fuera de alcance), D-050 (exportar/importar), D-051 (surge.sh, solo con autorización), D-052 (PWA/offline al final), D-055 (PWA retirada en estabilización), D-056 (ATRAQUE AUTO por defecto), D-057 (desviaciones del 1:1: atraque estable y zoom acotado), D-058 («Configuraciones» propia: APLICADA en S-160), D-059 (autosave periódico en el port), D-054 (portrait-only), D-015 (identidad visual industrial) |
| Tareas | Plan único del port web (`UPD-015`, S-150): **COMPLETADA** (S-153, 2026-11-19); port T01…T41 y lotes del port integrados (UPD-016…020 retirados del tracker en S-151, a petición del usuario); validación del usuario cerrada (antiguas UPD-016-T09/UPD-017-T05). Zooms persistidos en v3: UPD-015-T42/T43 (S-153) |
| Pruebas | `web/selftest/selftest.js` (614), `web/test/smoke.js`, `npm test` (36 suites = 35 + selftest), `web/test/autopilot_test.js`, `web/test/reference/` (37 refs), paridad visual `web/test/shots/`, dispositivo Android SM-G781U |

## 1. Descripción

**ASTEROIDES Web** es la versión web de **ASTEROIDES / GalacticIndustry**,
portada **1:1** desde el código Android (Java + libGDX) a **HTML + JavaScript
+ CSS**, con Canvas 2D puro. Sin dependencias ni paso de compilación: se abre
con cualquier navegador moderno vía http(s).

El port es un **klon arquitectónico**: mismas clases, mismos nombres de
métodos, mismo orden de render, mismas constantes y fórmulas, mismo texto ASCII,
mismas pruebas (SelfTest portado a node). Lo que cambia es el runtime, no el
juego.

## 2. Estado real

| Parte | Estado | Detalle |
|---|---|---|
| Núcleo del mundo | Implementado | `GameWorld`, nave, masa, supervivencia, minería, autopilot, agentes, estaciones. |
| Persistencia v2/v3 | Implementado | `SaveCodec`/`SaveService` idénticos al APK; `localStorage` + `.bak`. Bloque `zoom {exterior, interior}` aditivo en v3 (sin bump; clamps `[0.55,1.0]`/`[0.40,2.0]` en `web/js/core/ZoomLimits.js`, fuente única compartida con `GameApp` e `InteriorScreen`), S-153/S-154. Autosave cada 45 s en PLAYING (`GameApp._autosave`, D-059/S-155) y `GameApp.onBackground()` con paridad `MyGame.pause` (guarda siempre; PAUSED solo desde PLAYING), disparado también desde `pagehide`/`beforeunload` (S-167: cerrar/recargar la pestaña guarda). Bucle de render con flag `dead` tras error fatal (`main.js`, S-155): la pantalla de error no se reescribe por frame. **Valores límite (S-167)**: `validate()`/`decode()` nunca lanzan (paridad Java → INVALID); claves de chunk fuera de entero seguro (`>2^53`, `Infinity`, no numéricas) se rechazan; campos de asteroide no finitos (`"hp":"abc"`, `1e999`) invalidan el save completo (antes: NaN → rocas inmatables); `coins/refills/debt` clamped `[0, 2^31-1]` (paridad d2i de Java); import limitado a 8 MB (`MAX_IMPORT_CHARS`, `GameApp.importSaveText`, telemetría `save_import:INVALID`); `dt` de render clamped a `1/30` (paridad `MyGame.render`, antes `0.1`). |
| Universo y estaciones | Implementado | Mapa, local map, radar, concesionario, equipamiento, estación personal. Las mejoras de nivel compradas con la partida activa se aplican a la nave viva vía `GameApp.applyUpgradeToRun` (casco cura lo ganado, depósito llega lleno, bodega/láser/tráctor se resincronizan; paridad MyGame 1256-1278, S-158 — antes el cuerpo estaba vacío desde el port y no tenía efecto hasta la siguiente partida). |
| HUD y pantallas | Implementado | Menú, pausa, intro, muerte, interiores, mercado, mapa, estación (5 pestañas: SERVICIOS/MEJORAS/MODULOS/CONTRATOS/MERCADO, S-163), HUD contextual. El HUD sigue el contrato activo (`PlayHud.missionLabel`; paridad Java, S-163) y la brújula avanzada del módulo NAVEGACION es operativa: `GameApp._drawHud` publica `hud.hasNavigation`/`hud.navTarget` con chequeo de objetivo vivo (paridad MyGame 3382-3386, S-156). |
| Interiores | Implementado | `InteriorScene` + `Avatar` + `InteriorRenderer`; entrada por joystick o flechas; ABRIR/SALIR A LA NAVE; gestión desde interior. |
| Entrada | Implementado | Puntero multitéctil (5 slots), joystick con adquisición por dedo nuevo, slider/acelerador persistente, teclado, Escape=atrás, T/Y (sector siguiente/anterior) solo con flag debug: `_updatePlaying` cablea `debugWarp()` como `MyGame.java:2024-2029` (S-162; antes el método existía y tenía tests, pero nada lo invocaba). `pointercancel` suelta el dedo interrumpido y `window.blur` limpia las teclas (alt-tab en escritorio deja de clavar teclas, S-157). |
| Audio | Implementado | SFX + música dinámica con `unlock()` por gesto (autoplay del navegador). `_updateAudio` dispara LASER/MISSILE/IMPACT/PICKUP/ALARM por detección de borde con las constantes `Sfx.*` y WARP en `travelTo` (paridad MyGame 2688-2719/2314, S-156); antes los nombres crudos (`"LASER"`) no encontraban el sonido en `_sounds` y el láser/el misil nunca sonaron. Al ocultar la pestaña `AudioService.onBackground()` detiene motor y música (paridad de plataforma: libGDX Android pausa el audio en `pause()`; el navegador no lo hace solo y rAF detenido no llega a `setEngine(false)`); `onForeground()` restituye la música si sonaba (S-157). |
| Paridad visual | Verificada | 15 pantallas a ventana idéntica 1080×2400; dump con identidad `1:1` del flujo completo; verificado también en dispositivo real. |
| PWA/offline | Retirada (D-055) | Durante la estabilización el juego va en caliente: `sw.js` es kill-switch (purga cachés + se desregistra); `index.html` sin manifest ni registro. Se restaura en el deploy final. |
| Distribución | Pendiente autorización | surge.sh (D-051); `npm test` sin red; checklist de publicación en `web/README.md`. |

## 3. Componentes y responsabilidades

| Componente | Responsabilidad |
|---|---|
| `web/js/gdx/` | Capa "gdx-mini": Gdx, viewports, ShapeRenderer, SpriteBatch, BitmapFont, Texture. |
| `web/js/core/` | Port directo de las clases del juego: mundo, nave, estaciones, mercado, universo. |
| `web/js/render/` | Visuals (texturas runtime), fondos (`SpaceBackground`), `InteriorRenderer`, `OverlayRenderer`, `IntroSequence`, `DeathOverlay`. |
| `web/js/screens/` | Estación, mercado, mapa, local map, radar, equipo, concesionario, estación personal, interior. |
| `web/js/ui/` | UiKit, PlayHud, HudView, Button, GameState. |
| `web/js/audio/` | AudioService sobre elementos `<audio>`: 11 SFX + música explore/tension. |
| `web/js/input/` | Puntero multitéctil y teclado: `GameInput` (joystick, slider, toques). |
| `web/js/app/` | `GameApp`: orquestador 18 estados (16 base + `ZOOM_CONFIG`/`CONFIG`; equivalente funcional de `MyGame`). |
| `web/js/shell/` | Plataforma: tamaño con DPR≤2, letterbox portrait 9:20, pantalla completa. |
| `docs/dashboard/index.html` (§ «Tablero de propuestas y referencias») | Tablero T40: propuestas SVG votables/exportables, capturas del APK, icono T38, paleta D-015 y tipografía; «Recursos visuales» bajo cada subtarea. |
| `docs/dashboard/resources.js` | Fuente única de datos del tablero y de «Recursos visuales»: referencias, comparativos, icono, propuestas (+votos), paleta y mapa `GI_RESOURCES` (taskId → recursos). |

## 4. Flujo

1. `web/index.html` carga `web/js/main.js` con `type="module"`.
2. `main.js` carga la fuente (lsans-15), inicializa Gdx y crea `GameApp`.
3. `GameApp.renderFrame(dt)` actualiza el estado y dibuja (mundo o interior + HUD).
4. `renderFrame` termina con `Gdx.finishFrame()` (clear de justTouched).
5. El bucle real va por `requestAnimationFrame` en `main.js`.

## 5. Decisiones aplicables

- **D-049**: la web es la plataforma de refinamiento prioritaria; el back-port a Android se planificará aparte.
- **D-050**: exportar/importar guardado; hosting estático surge.sh. El storage existía desde UPD-015, pero el cableado de la UI llegó en S-160: botones EXPORTAR SAVE / IMPORTAR SAVE en CONFIGURACIONES; el puente DOM vive en `web/js/save/DomSaveBridge.js` y GameApp sigue puro para node.
- **D-051**: deploy surge.sh solo con autorización explícita; nunca sin ella.
- **D-052**: PWA/offline como mejora final; implementado (T39), y retirado temporalmente durante la estabilización (**D-055**).
- **D-054**: portrait-only en web; única concesión es pantalla completa (visible en CONFIGURACIONES desde S-160; antes en el panel de PAUSA desde S-149).
- **D-055**: PWA/service worker como kill-switch durante la estabilización; restaurar cache-first al cerrar (ver el plan único, §14.6).
- **D-056**: toda compra de nave instala ATRAQUE AUTO gratis (S-127).
- **D-057**: desviaciones del 1:1 solo en web: atraque estable (retrofrenada, S-133) y zoom acotado exterior/interior; máximo igualado a la vista normal (S-143).
- **D-058**: sección propia de «Configuraciones» **APLICADA** (S-160): estado `CONFIG` (18) al que lleva PAUSA; la pausa solo navega (CONTINUAR / MENU / CONFIGURACION) y los ajustes + exportar/importar viven en CONFIG. Estuvo aplazada en S-149.
- **D-015**: identidad visual industrial (grafito/acero/ámbar/cian); idéntica al APK.

## 6. Tareas relacionadas

**Plan único del port web** (`docs/updates/UPD-015.md`, consolidación S-150): **COMPLETADA** (S-153, 2026-11-19). Port T01…T41 (incluye la revisión final T41 y el cierre documental T37). Los lotes del port (estabilización, lote del usuario, atraque/zoom, pruebas web, dos zooms) están integrados en ese plan; sus entradas de lote se retiraron del tracker en S-151 (historial en git). Los IDs `UPD-016/017/018` del tracker actual corresponden a actualizaciones posteriores distintas. **Validaciones del usuario cerradas** (2026-11-19, §14/§15.14 del plan único): antiguas UPD-016-T09 y UPD-017-T05. **UPD-015-T40** (tablero de referencias y propuestas) **COMPLETADA** en S-121; **UPD-015-T42/T43** (persistir y verificar los dos zooms en el v3) **COMPLETADAS** en S-153.

## 7. Pruebas existentes

- `node web/selftest/selftest.js` — 614 aserciones, TODO OK (Random bit-exact vs JVM verificado).
- `node web/test/run_tests.mjs` (`npm test`) — 36 suites sin red ni navegador (35 + selftest). Añadidas en S-160: `accessibility_sync_test.js` (banderas de accesibilidad), `save_export_import_test.js` (D-050 sobre el slot real) y `dom_save_bridge_test.js` (puente DOM con stubs); en S-163: `contracts_ui_test.js` (pestaña CONTRATOS, aceptación/entrega y seguimiento en HUD); en S-165: `pick_mine_test.js` (paridad de `_pickTarget` con Java: toque→`MINE`, prioridad de blancos y tolerancia del bidón); en S-167: `save_limits_test.js` (JSON hostil se rechaza sin lanzar, chunks fuera de entero seguro, campos no finitos y clamp int32 de coins). El timeout del selftest en el runner es 120 s (S-167, antes 60 s: fallo espurio en equipos fríos). `selftest.js` localiza `web/js` a partir de su propia URL (S-167, antes relativo al CWD y fallaba si se lanzaba desde `web/`).
- `node web/test/smoke.js` — humo E2E en navegador (Chromium headless): menú → intro → interior → compra → vuelo → muerte.
- `node web/test/random_test.js` — identidad bit a bit con `java.util.Random`.
- `node web/test/pwa_offline_cdp.mjs` — verifica el kill-switch: sin registro SW ni cachés tras la primera visita (D-055).
- `docs/reports/UPD-015-T35-paridad-visual.md` — 15 pantallas a ventana idéntica 1080×2400; comparativos y fotos del dispositivo.
- `docs/dashboard/` («Tablero de propuestas y referencias» + «Recursos visuales» por subtarea) — tablero T40: 36 capturas del APK, icono T38, paleta D-015, tipografía y 29 propuestas SVG votables (estado en `localStorage`, veredictos exportables).

## 8. Problemas conocidos

- El port no tiene los flags de instrumentación del APK (`wingTest`, etc.);
  el cableado de pruebas vive en node y en `?debug=1`/`?smoke=1`.
- El audio exige un gesto del usuario antes de sonar (política de autoplay del
  navegador, inexistente en Android).
- El `hasShip=true` en boot es comportamiento literal del Java (el starter
  flow lo desactiva).
- Las capturas del APK en `reference/` estaban tomadas en ventanas de
  distintos anchos; la paridad se hizo a ventana idéntica (1080×2400).

## 9. Dependencias

Ninguna; sólo APIs del navegador (Canvas 2D, `localStorage`, Fetch, `<audio>`,
Fullscreen API, Service Worker).
