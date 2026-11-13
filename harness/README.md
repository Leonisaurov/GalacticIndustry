# WebHarness — navegador fullscreen para probar la web del juego

App wrapper ultra sencilla para ver y probar la **build web de ASTEROIDES** en
un teléfono real (o emulador) sin ningún navegador intermedio. La build vive
en la raíz del repo (`web/`); esta app es sólo la caja que la pinta.

## Uso

```sh
# servidora (una vez)
cd web && python3 -m http.server 8000 --bind 0.0.0.0

# modo normal (depuración): por USB, adb reverse expone el 8000
adb reverse tcp:8000 tcp:8000

# build + instalación
cd harness && apkc build --inc && adb install -r build/app.apk

# lanzar (carga POR DEFECTO la URL http://127.0.0.1:8000/web/index.html?richman=1)
adb shell am start -n com.example.harness/.MainActivity
```

Personalizar la URL (por ejemplo, `?shot=play` para capturas técnicas):

```sh
adb shell am start -n com.example.harness/.MainActivity \
  -e url "http://127.0.0.1:8000/web/index.html?shot=play"
```

## Barra mínima (arriba-derecha, semi-transparente)

| Botón | Acción |
|---|---|
| `R` | Recargar la página |
| `CAP` | Guardar el canvas en la galería (`Pictures/harness-<ts>.jpg`) |
| `✕` | Salir de la app |

Atrás: vuelve atrás; en primera pantalla, cierra la app.

El game es la única ventana; no hay chrome de navegador ni toasts del
fullscreen (esto desbloquea las capturas de paridad sin los mensajes de
Android Chrome tapando el juego).

## Notas

- El servidor en el puerto 8000 (server root = `web/`) ya sigue las reglas de
  `AGENTS.md` (`--bind 0.0.0.0` + el teléfono por la WiFi o por USB `adb
  reverse` con `http://127.0.0.1:8000`).
- El harness pone `android:supportsScreens=small/normal/large/xlarge` para
  que Android no fuerce el modo compatibilidad a ningún tamaño.
- `adb reverse` se reinicia con `adb reverse --remove-all` o al reiniciar adb.

## Modo desarrollo: sin caché (S-137)

El harness es una herramienta de desarrollo y **nunca debe servir contenido
cacheado**: la WebView se configura con `LOAD_NO_CACHE`; cada arranque y
cada **R** purgan la caché (`clearCache`) y recargan con cache-buster
(`&cb=…`). Sin esto, `python -m http.server` no manda `Cache-Control` y
la WebView podía servir el JS viejo durante días aunque el build hubiera
cambiado — por eso el servidor de desarrollo (:8000) también es
`tools/nocache_serve.py` (sirve sin caché).

Si aún así se viera comportamiento antiguo: Ajustes → Apps → WebHarness →
Almacenamiento → Borrar datos (nada importante se pierde: el modo
`?richman=1` no guarda partida).
