# ASTEROIDES · Web (GalacticIndustry)

Versión web de **ASTEROIDES / GalacticIndustry**, portada 1:1 desde el código
Android (libGDX) a **HTML + JavaScript + CSS**, con Canvas 2D puro, **sin
dependencias ni paso de compilación** (`UPD-015`).

> Estado: port completo · `UPD-015` **COMPLETADA** · v0.16 · ver
> `docs/updates/UPD-015.md`, `docs/IMPLEMENTATION_TRACKER.json` y
> `docs/reports/UPD-015-T35-paridad-visual.md` (paridad visual 1:1 verificada
> con capturas del APK y dispositivo real).

## Jugar en local

Requisito: cualquier navegador moderno. No hace falta instalar nada.

```sh
cd web
python3 -m http.server 8000
# abrir http://localhost:8000
```

Notas:

- El juego es **portrait-only** (igual que el nativo). En apaisado estrecho se
  pide girar el dispositivo; la única opción extra es **pantalla completa**,
  que se activa en **CONFIGURACIONES** (el botón ⛶ del DOM está oculto).
- Los módulos ES requieren http(s); no se abre por doble clic desde `file://`.
- Guardado v2/v3: `localStorage` (`galacticindustry.slot1.json[.bak]`) con
  esquema compatible con el APK; exportar/importar el save desde
  **CONFIGURACIONES** (menú al que se llega desde PAUSA).

## Controles

- **Ratón / táctil**: joystick virtual (girar), barra de aceleración (empuje),
  tocar el espacio para disparar, tocar un bidón/meteorito para el piloto
  automático.
- **Teclado**: ←/→/↑ para girar y acelerar, espacio para disparar.
- **Escape / atrás**: menú o retroceso según la pantalla.
- En las pantallas táctiles el motor/acelerador se controla con la barra
  derecha y el giro con el joystick izquierdo; en escritorio basta el teclado.

## Estructura

```
web/
  index.html            # página + canvas (el botón ⛶ del DOM está oculto)
  css/game.css          # página aislada, sin dependencias (D-015)
  package.json          # scripts: start / test / selftest / smoke / zoom / pwa / config
  js/
    main.js             # entrada: carga la fuente y arranca GameApp (F6/F7)
    shell/              # plataforma: tamaño con DPR≤2, letterbox, fullscreen
    gdx/                # capa "gdx-mini" (Gdx, viewports, ShapeRenderer,
                        #   SpriteBatch, BitmapFont, Texture, Rectangle…)
    core/               # port directo del núcleo de simulación del juego
    render/             # Visuals (texturas runtime), fondos y overlays
    screens/            # pantallas del juego (estación, mercado, HUD…)
    ui/                 # UiKit, PlayHud, HudView, Button…
    audio/              # AudioService sobre elementos <audio>
    input/              # puntero multitéctil + teclado (máquina MyGame)
    app/                # GameApp: orquestador, voces del HUD, máquina de estados
    save/               # guardado localStorage/FileStorage/MemoryStorage
    selftest/           # port de SelfTest.java (node) — 610 aserciones
    test/               # suites de humo/integración (node) y referencias
      reference/        # capturas de referencia del APK (paridad visual)
      shots/            # capturas de paridad del port (1080×2400)
      shots/compare/    # comparaciones lado a lado web ↔ APK
      smoke.js          # humo E2E en navegador (Chromium), fluye completo
```

## Modos de depuración

Parámetros de URL (solo desarrollo; no son parte del juego):

| Parámetro | Efecto |
|---|---|
| `?debug=1` | Activa telemetría y atajos T/Y (salto de sector). |
| `?smoke=1` | Ejecuta el humo en navegador y vuelca el informe en el DOM (detiene el bucle al terminar; no sirve para E2E interactivo). Aislado en `MemoryStorage`: no toca el guardado real. |
| `?richman=1` | «Rico pero mortal»: partida de cero (nodriza → intro → concesionario) con dinero (casi) infinito para revisar compra/venta. Al comprar la primera nave la bodega se carga y el depósito se rellena (en memoria, `MemoryStorage` — no toca tu guardado real). El casco y el O2 no se tocan: **el juego sigue siendo letal**. |
| `?jump=<pantalla>` | Salto de depuración a una pantalla (`menu`, `intro`, `interior`, `dealer`, `playing`, `docked`, `market`, `map`, `localmap`, `radar`, `equipment`, `death`). Aislado en `MemoryStorage`: no sobrescribe el guardado real. |
| `?shot=<nombre>` | Escenarios deterministas de captura para la paridad visual (T35). Aislado en `MemoryStorage` y sin limpiar el `localStorage` real. |

## Pruebas

```sh
npm test           # toda la lógica (35 suites, incluye SelfTest), sin red
npm run selftest   # solo SelfTest (610 aserciones, TODO OK)
npm run smoke      # humo E2E en navegador (autocontenido; autoservidor en :8331)
npm run zoom       # E2E del zoom del HUD (autocontenido; autoservidor en :8332)
npm run pwa        # kill-switch PWA (autocontenido; autoservidor en :8333)
npm run config     # E2E de CONFIG y export/import (autoservidor en :8335)
npm run test:clean # barras de residuos de pruebas (web/test/kill_test_env.sh)
npm start          # http://localhost:8000 (servidor de desarrollo del teléfono)
```

Las herramientas E2E son **autocontenidas y autolimpiantes** (UPD-019):
cada una arranca su propio `python -m http.server` en su puerto de prueba
y mata Chromium y el servidor al terminar, pase lo que pase (finally,
watchdog de 90 s, limpieza en `exit`/`SIGINT`/`SIGTERM`). Si se quiere un
servidor externo, se fija `SMOKE_URL`/`ZOOM_URL`/`PWA_URL`/`CONFIG_URL`.

Si aun así se quedan procesos, `npm run test:clean` los barre (sólo las
huellas de los harness; no toca `:8000` ni el Chromium interactivo). Los
harness viven en `web/test/smoke.js`, `web/test/zoom_cdp.mjs`,
`web/test/pwa_offline_cdp.mjs` y `web/test/save_config_cdp.mjs`.

## Distribución (surge.sh)

Hosting objetivo (D-051): **surge.sh**. El juego es un sitio estático sin
dependencias: cualquier directorio con `index.html` sirve.

### PWA y modo offline — RETIRADA durante la estabilización (D-055)

La PWA (T39) y el service worker de caché-first **están retirados mientras
se estabiliza el port** (D-055), porque chocaban con el ciclo de desarrollo
(el navegador servía el código viejo tras cada arreglo hasta el bump).

Estado hoy:

- `web/sw.js` contiene **solo un kill-switch**: en cada visita purga todas
  las cachés y se desregistra (los jugadores con un SW antiguo quedan
  limpios a la primera carga tras el despliegue del kill-switch).
- `index.html` no registra ningún service worker ni enlaza manifest.
- Para restaurar (cuando se cierre la estabilización y se publique):
  reintroducir registro + `manifest.webmanifest` (portrait, iconos T38) +
  `sw.js` cache-first con `CACHE` en vN+1, y actualizar este documento.

```sh
# Confirmar que sigue el estado dev (sin SW ni cachés):
python3 -m http.server 8326 --directory web &
node web/test/pwa_offline_cdp.mjs   # KILLSWITCH OK
```

**Nada se publica sin autorización explícita del usuario.** Cuando se
autorice el despliegue:

```sh
npm test                    # todo en verde antes de publicar
python3 -m http.server 8000 # comprobación manual
surge web/                  # surge.sh pedirá cuenta/dominio la primera vez
```

El despliegue propuesto será sólo el directorio `web/` (estático, ~1 MB).
No se publican fuentes de Android, SDKs ni secretos.

### Checklist de publicación

- [ ] `npm test` en verde (35 suites, SelfTest 610/610).
- [ ] Humo en navegador verde (`node web/test/smoke.js`, Chromium).
- [ ] `node web/test/smoke.js` repetido tras cualquier cambio de `js/`.
- [ ] `web/README.md` actualizado (qué cambió y por qué).
- [ ] Report de paridad visual (`docs/reports/UPD-015-T35-paridad-visual.md`)
      sigue vigente (regenerar capturas con `?shot=<pantalla>` si cambió el HUD).
- [ ] `docs/reports/`
      `UPD-015-T35-paridad-visual.md` aprobado por el usuario.
- [ ] **PWA restaurada (D-055)**: reintroducir manifest + registro + sw
      cache-first y hacer el despliegue con `CACHE` en vN+1
      (los visitantes con kill-switch purgan todo).
- [ ] `surge web/` ejecutado **solo con autorización explícita del usuario**
      (D-051), con el dominio elegido.
- [ ] Tras publicar: verificar el enlace desde un dispositivo/red real y
      dejar constancia en el log de la sesión.

## Guardado y compatibilidad con el APK

- Esquema v2/v3 idéntico al Android (`SaveCodec`).
- `localStorage` con `galacticindustry.slot1.json[.bak]` (rotación .bak).
- Un save del APK (copiado a `localStorage` o importado por el botón del
  juego) carga en web; y viceversa.
- Exportar/importar save desde **CONFIGURACIONES** (botones de exportar/importar).

## Probar en un teléfono real — WebHarness

Para ver y probar el juego en un teléfono físico sin pelearse con el chrome
del navegador (fullscreen, toasts, barras), existe la app `WebHarness`: un
WebView fullscreen inmersivo y minimalista que abre esta build desde
`http://127.0.0.1:8000/web/index.html?richman=1` (o cualquier otra URL con
`-e url "…"`). Ver `harness/README.md` para build/instalación/uso.

```sh
# servidor en 8000 con web/ como raíz (un solo terminal)
cd web && python3 -m http.server 8000 --bind 0.0.0.0

# USB al teléfono
adb reverse tcp:8000 tcp:8000

# lanzar (desde la raíz del repo)
adb shell am start -n com.example.harness/.MainActivity
```

Botones de la barra superior mínima: **R** (recargar), **CAP** (captura a
la galería), **✕** (salir). Útil para verificar la paridad 1:1 con el APK en
el dispositivo (dimensiones, HUD, fuentes) sin interferencias del navegador.

## Relación con la versión Android

El proyecto Android **no se toca** durante el port. El web es la plataforma de
refinamiento prioritaria; el back-port a Android se planificará aparte
(`docs/DECISIONS.md`, D-049). Ambas versiones comparten el mismo esquema de
guardado v2/v3 y el mismo SelfTest.
