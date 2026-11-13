# Sistema — ASTEROIDES Web (port 1:1 a HTML/JS/CSS)

[← Índice](../INDEX.md) · [Estado](../STATUS.md) · [Tracker](../IMPLEMENTATION_TRACKER.json)

| Campo | Valor |
|---|---|
| Estado | **Implementado** |
| Código | `web/js/gdx/` (gdx-mini), `web/js/core/`, `web/js/render/`, `web/js/ui/`, `web/js/screens/`, `web/js/app/`, `web/js/input/`, `web/js/audio/`, `web/js/save/`, `web/js/shell/` |
| Documentación | `docs/updates/UPD-015.md`, `docs/reports/UPD-015-T35-paridad-visual.md`, `web/README.md` |
| Decisiones | D-049 (web prioritaria, back-port fuera de alcance), D-050 (surge.sh), D-051 (publicar solo con autorización), D-052 (PWA/offline al final), D-055 (PWA retirada en estabilización), D-054 (portrait-only), D-015 (identidad visual industrial) |
| Tareas | UPD-015 completa (T01…T41) |
| Pruebas | `web/selftest/selftest.js` (607), `web/test/smoke.js`, `npm test` (27 suites), `web/test/reference/` (37 refs), paridad visual `web/test/shots/`, dispositivo Android SM-G781U |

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
| Persistencia v2/v3 | Implementado | `SaveCodec`/`SaveService` idénticos al APK; `localStorage` + `.bak`. |
| Universo y estaciones | Implementado | Mapa, local map, radar, concesionario, equipamiento, estación personal. |
| HUD y pantallas | Implementado | Menú, pausa, intro, muerte, interiores, mercado, mapa, estación, HUD contextual. |
| Interiores | Implementado | `InteriorScene` + `Avatar` + `InteriorRenderer`; entrada por joystick o flechas; ABRIR/SALIR A LA NAVE; gestión desde interior. |
| Entrada | Implementado | Puntero multitéctil (5 slots), joystick con adquisición por dedo nuevo, slider/acelerador persistente, teclado, Escape=atrás, T/Y solo con flag debug. |
| Audio | Implementado | SFX + música dinámica con `unlock()` por gesto (autoplay del navegador). |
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
| `web/js/app/` | `GameApp`: orquestador 16 estados (equivalente a `MyGame`). |
| `web/js/shell/` | Plataforma: tamaño con DPR≤2, letterbox portrait 9:20, pantalla completa. |

## 4. Flujo

1. `web/index.html` carga `web/js/main.js` con `type="module"`.
2. `main.js` carga la fuente (lsans-15), inicializa Gdx y crea `GameApp`.
3. `GameApp.renderFrame(dt)` actualiza el estado y dibuja (mundo o interior + HUD).
4. `renderFrame` termina con `Gdx.finishFrame()` (clear de justTouched).
5. El bucle real va por `requestAnimationFrame` en `main.js`.

## 5. Decisiones aplicables

- **D-049**: la web es la plataforma de refinamiento prioritaria; el back-port a Android se planificará aparte.
- **D-050**: hosting estático surge.sh.
- **D-051**: deploy surge.sh solo con autorización explícita; nunca sin ella.
- **D-052**: PWA/offline como mejora final; implementado (T39), y retirado temporalmente durante la estabilización (**D-055**).
- **D-054**: portrait-only en web; única concesión es pantalla completa.
- **D-015**: identidad visual industrial (grafito/acero/ámbar/cian); idéntica al APK.

## 6. Tareas relacionadas

UPD-015 completa (T01…T41). Ver `docs/updates/UPD-015.md` (incluida su §12, revisión final del port).

## 7. Pruebas existentes

- `node web/selftest/selftest.js` — 607 aserciones, TODO OK (Random bit-exact vs JVM verificado).
- `node web/test/run_tests.mjs` (`npm test`) — 27 suites sin red ni navegador.
- `node web/test/smoke.js` — humo E2E en navegador (Chromium headless): menú → intro → interior → compra → vuelo → muerte.
- `node web/test/random_test.js` — identidad bit a bit con `java.util.Random`.
- `node web/test/pwa_offline_cdp.mjs` — verifica el kill-switch: sin registro SW ni cachés tras la primera visita (D-055).
- `docs/reports/UPD-015-T35-paridad-visual.md` — 15 pantallas a ventana idéntica 1080×2400; comparativos y fotos del dispositivo.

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
