# WebHarness — navegador fullscreen para probar la web del juego

App wrapper ultra sencilla para ver y probar la **build web de ASTEROIDES** en
un teléfono real (o emulador) sin ningún navegador intermedio. La build vive
en la raíz del repo (`web/`); esta app es sólo la caja que la pinta. Herramienta
de desarrollo: expone la consola y comandos para automatizar verificaciones.

## Uso

```sh
# servidor (una vez)
cd web && python3 ../tools/nocache_serve.py 8000 .   # o python3 -m http.server 8000 --bind 0.0.0.0

# modo normal (depuración): por USB, adb reverse expone el 8000
adb reverse tcp:8000 tcp:8000
adb install -r harness/build/app.apk

# lanzar (carga POR DEFECTO la URL http://127.0.0.1:8000/web/index.html?richman=1)
adb shell am start -n com.example.harness/.MainActivity
```

Personalizar la URL (por ejemplo, `?shot=play` para capturas técnicas):

```sh
adb shell am start -n com.example.harness/.MainActivity \
  -e url "http://127.0.0.1:8000/web/index.html?shot=play"
```

O mediante el helper `tools/harness.sh` (recomendado):

```sh
tools/harness.sh launch
tools/harness.sh launch "http://127.0.0.1:8000/web/index.html?shot=play"
```

## Botones de la barra mínima (arriba-derecha)

| Botón | Acción |
|---|---|
| `R` | Purga la caché y recarga (siempre sirve el JS nuevo) |
| `CAP` | Guarda el canvas en la galería (`pictures/harness-<ts>.jpg`) |
| `LOG` | Muestra/oculta el panel de consola (últimos 200 mensajes) |
| `JUMP` | Abre un diálogo con las pantallas; salta cargando `?jump=<pantalla>` |
| `✕` | Salir de la app |

## Panel de consola (ver lo que ven los desarrolladores)

`LOG` abre un panel inferior (~280dp) con los últimos 200 mensajes: errores,
warnings, telemetry (en modo debug) y sourceId:línea. El texto es monospace y
recoge todo lo que el motor imprime por `console.*`. Útil para depurar el
port en el propio teléfono sin cable.

## `tools/harness.sh` — automatización por línea de comandos

Todos los comandos funcionan por `adb shell am broadcast` (no tocan la pantalla):

```sh
tools/harness.sh jump <pantalla>  # salta a: menu intro interior dealer playing docked market map localmap radar equipment death
tools/harness.sh launch [url]     # fuerza reinicio del harness (URL opcional)
tools/harness.sh reload           # purga caché y recarga la página
tools/harness.sh shot             # captura SÓLO el WebView; imprime el path en Pictures/
tools/harness.sh pull [dest]      # trae la última captura al PC (defecto /tmp/opencode/harness-shot.jpg)
tools/harness.sh tap <x> <y>      # toca en coordenadas del dispositivo
tools/harness.sh key <KEYCODE>    # envía tecla (66=ENTER, 4=BACK)
tools/harness.sh eval 'js…'       # evalúa JS y logea el resultado como EVAL:<valor>
tools/harness.sh panel on|off     # muestra/oculta el panel de consola
tools/harness.sh panel            # toggle del panel
tools/harness.sh logs [n]         # últimos n líneas del tag WebHarness (defecto 40)
tools/harness.sh clear            # vacía el buffer de la consola
```

Ejemplos:

```sh
tools/harness.sh eval 'window.__APP ? window.__APP.state : "sin app"'
tools/harness.sh eval 'document.title'
tools/harness.sh eval 'JSON.stringify({x: window.__APP.world.ship.pos.x, y: window.__APP.world.ship.pos.y})'
tools/harness.sh tap 540 1700
tools/harness.sh key 66
tools/harness.sh shot; tools/harness.sh pull /tmp/opencode/captura.jpg
tools/harness.sh panel on; tools/harness.sh logs 20
```

El `EVAL` viaja base64 dentro de la propia shell y se decodifica en el receptor,
escritura del resultado en el log con prefijo `EVAL:` y en el archivo
`harness-eval.txt` (leíble con `adb shell`, para tolerar rotación del logcat).

## Salto directo a una pantalla: `jump`

En el propio teléfono: botón **`JUMP`** de la barra (junto a `LOG`). Abre un
diálogo oscuro con las 12 pantallas; al elegir una, el harness limpia caché e
historia y recarga con `?jump=<pantalla>` (el mismo camino que el arranque y
que `debugJump()`), y la barra muestra la URL resultante. `R` después conserva
el salto.

`tools/harness.sh jump <pantalla>` cierra y reabre el harness cargando la
pantalla directamente (`?jump=<pantalla>` con `GameApp.debugJump()` existente);
sirve para paridad visual con el APK sin recorrer la partida. Valores
válidos: `menu`, `intro`, `interior`, `dealer`, `playing`, `docked`,
`market`, `map`, `localmap`, `radar`, `equipment`, `death`.

## Notas

- `harness/build/app.apk` se construye con `apkc build --inc` (ver `apkc` skill).
- `adb reverse` se pierde cuando el teléfono se desconecta/reconecta; si el
  harness muestra pantalla negra (con `net::ERR_CONNECTION_REFUSED`),
  basta `tools/harness.sh launch` (re-añade el reverse) o
  `adb reverse tcp:8000 tcp:8000`.
- El servidor en :8000 es `tools/nocache_serve.py` — sirve **sin caché**
  (`Cache-Control: no-store`) para que la WebView nunca sirva JS viejo.
- La WebView nunca sirve contenido cacheado (`LOAD_NO_CACHE`) + `clearCache`
  en cada arranque y en cada `R` (recarga con cache-buster `&cb=…`).
