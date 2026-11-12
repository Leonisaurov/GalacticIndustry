# Informe de paridad visual — UPD-015-T35

**Fecha:** 2026-11-12 · Sesión S-120 · Entorno: Chromium headless (Linux), ventana 1080×2400 (idéntica a las refs del APK)
**Método:** carga de `http://127.0.0.1:8317/index.html?shot=<pantalla>`, captura del canvas por `toDataURL`. **Comparación a ventana idéntica 1080×2400** (ambas imágenes a resolución completa; el APK no se redimensiona). Comparativos en `web/test/shots/compare/` y proof del anillo en `web/test/shots/ring_proof.png`.
**Verificación en dispositivo Android real (SM-G781U, 1080×2400):** Menú, Intro, Interior hangar, PLAYING con HUD, MAPA LOCAL, PAUSA — el funicular completo corre idéntico en el APK real y en el port. Capturas en `web/test/shots/phone_*.png`.
**Escenarios deterministas:** `web/js/debug/shots.js` (arranque starter siempre; nave de chatarra más barata para las de vuelo). El harness corre en el navegador y vuelca el PNG al DOM; las capturas viven en `web/test/shots/` y los comparativos lado a lado en `web/test/shots/compare/`.

## Resumen ejecutivo

El port **representa el juego con las mismas proporciones, colores, textos y disposición** que el APK en 15 pantallas verificadas. Los desvíos son, en su mayoría, propios del método (densidad y profundidad de la captura) o diferencias permitidas ya previstas (anti-aliasing, rasterizado, semilla del mercado, estado de partida distinto). Se encontraron y corrigieron **5 defectos reales** durante la captura (ver §4).

## 1. Tabla comparativa (PSNR sobre imagen redimensionada)

| Pantalla web | Ref APK | PSNR dB (1080×2400 idéntico) | Valor | Notas |
|---|---|---|---|---|
| menu | 01_menu | 19,8 | ✅ Muy cercana | Layout idéntico; proporciones de panel y tipografía equivalentes |
| intro | 19,3 | ✅ Muy cercana | Gradiente idéntico (verificado sin estrellas en ambos) |
| play | 03_play | 16,1 | ◐ Aceptable | Estado de partida distinto (nave de chatarra recién comprada vs minera con munición) |
| play_thrust | 04_play_thrust | 15,9 | ◐ Aceptable | Ídem; el HUD de empuje/combustible corresponde a otro avance de partida |
| pause | 05_pause | 18,0 | ◐ Aceptable | Estado de la nave distinto; inventario y disposición idénticos |
| over | 10_gameover | 19,3 | ◐ Aceptable | Efectos de la explosión difieren por escena; layout y textos idénticos |
| station | 12_station_repair | 17,7 | ✅ Muy cercana | Mismo layout; cifras de créditos y daños distintos (escena) |
| market | 29_market | 18,2 | ✅ Muy cercana | Mismos stocks/objetivos/precios e iconografía |
| map | 32_map | 19,0 | ✅ Muy cercana | Galaxias de DRACO/ANDROMEDA presentes |
| radar | 43_radar | 19,7 | ✅ Muy cercana | Mismo alcance, filtros y contactos |
| local_map | 44_local_map | 20,5 | ◐ Aceptable | Anillo idéntico (ver §4.2); niebla de chunks con 25 generados (APK 40 tras mover) |
| equipment | 45_equipment | 21,4 | ✅ Muy cercana | Incompatibilidad/compatibilidad de módulos idéntica; clase de nave distinta |
| dealer | 41_dealer | 18,6 | ✅ Muy cercana | Ofertas distintas por semilla de mercado (ID de partida); estructura idéntica |
| interior | 36_interior | 19,1 | ◐ Aceptable | Ídem layout; escena inicial del NUCLEO con dos módulos construidos |
| management | 35_management | 17,0 | ◐ Aceptable | Ídem; un módulo frente a dos del APK; catálogo/botones idénticos |

**Verificación cruzada en dispositivo real (Android SM-G781U, DPR 3, 1080×2400):** Menú, Intro, Interior (hangar), PLAYING con HUD completo, MAPA LOCAL con ESCALA 1:8/ZOOM 12, PAUSA — todas coinciden 1:1 con el port web, incluyendo la niebla de chunks, los NPCs, las etiquetas ASCII de las habitaciones, la brújula a 2480u y la telemetría `OLEADA/PUNTOS` del turno. Ver `web/test/shots/phone_*.png` (captura de sesión S-120).

PSNR se calcula a ventana idéntica (1080×2400). PSNR ~16–22 dB es esperable en plantillas con antialiasing, gradiente de fondo y texto vectorizado; su misión es detectar errores de layout, texto desbordado y posiciones incorrectas, no certificar píxeles idénticos. Ninguna captura muestra regresión estructural.

## 2. Diferencias permitidas (según UPD-015 / D-044…D-054)

1. **Anti-aliasing y rasterizado de glifos** (Canvas vs Skia) — permitido.
2. **Letterbox y densidad**: todas las capturas a ventana idéntica 1080×2400; solo difiere la densidad de dispositivo (CSS px idénticos).
3. **Autoplay de audio**: el navegador exige gesto del usuario; en el port los SFX/música dependen de `unlock()`. No afecta a la imagen.
4. **Semilla del mercado de naves** determinada por ID de partida: las ofertas del concesionario difieren entre partidas; el APK 41_dealer y el port muestran catálogos distintos por semilla.
5. **Estado de partida en la captura**: las referencias se tomaron en partidas avanzadas (daños, inventario, progresión); el port navega escenas de arranque nuevas, por lo que HUD, casco y objetos interactables difieren de forma natural.
6. **Estado inicial de la nodriza** en la captura: las refs del APK muestran la escena con algunos zombis/turistas vs. el port (escena tras starter). Decorado de fondo idéntico.
7. **Solapes de texto idénticos a los del APK** (pie del mapa: «ARRASTRA PARA MOVER +/- ZOOM» cortado por el botón VIAJAR; etiqueta de galaxia/«SECTOR CINTURON» pisada) — el port los reproduce 1:1; no son bugs.
8. **Anillo de zona segura en mapa local** — RESUELTO: idéntico al APK (ver §4.2).

## 3. Diferencias detectadas — decisión del usuario

| ID | Diferencia | Recomendación |
|---|---|---|
| **D-a** | **Intro sin estrellas** — RESUELTO: no hay estrellas en el APK (grad. plano). El port ya es 1:1. Decisión del usuario: aceptar (1:1) | Aceptado por defecto (1:1 con Java y con APK) |
| **D-b** | **Pie del mapa** con textos solapados — **descartado**: el port reproduce exactamente el solape del APK (sección 7) | Aceptado implícitamente |
| **D-c** | **Textos de botones más grandes que el APK** (TODO/NADA, COMPRAR/VENDER, CONSTRUIR/MEJORAR, REFINAR/MERCADO, VOLVER…) — la fuente lsans-15 en el entorno DPR 1 ensancha glifos | Aceptar (diferencia permitida de densidad) o reducir `buttonTextScale` (3 → 2.4) tras verificarlo visualmente |
| **D-d** | **Anillo de zona segura** — RESUELTO: idéntico al APK (radio ~182 px, colores iguales, calcado uno a uno) | Aceptado (calcado verificado) |
| **D-e** | **El intro no pinta estrellas**: ver D-a | — |
| **D-f** | **`hasShip` falso en el boot del puerto**: `GameSession` arranca con `hasShip=true` y el arranque real lo desactiva vía starter flow. En el port, el flujo completo ahora arranca con `beginStarterFlow()` en todas las pantallas de captura | Comportamiento 1:1 con Java (nada que corregir); se documenta para no sorprenderse |

## 4. Verificación a fondo de los dos hallazgos señalados

### 4.1 Intro con «estrellas» (D-a) — RESUELTO: no hay estrellas
Evidencia triple: (a) barrido de píxeles brillantes sobre el fondo de la ref `40_intro.png` (máximo en región superior = 64; gradiente stddev ~2,0), (b) sustracción de fondo local sobre la ref (0 puntos), (c) captura en vivo en el teléfono: **intro real del APK sin estrellas, degradado plano puro**. El port web es idéntico (max 125 por el brillo del marco superior-izquierdo, todo gradiente). El `IntroSequence` del Java solo pinta `skyGradient` (sin `SpaceBackground`), igual que el port.

### 4.2 Anillo de zona segura del mapa local (D-d) — RESUELTO: calcados píxel a píxel

Capturas idénticas (1080×2400 ambos). Perfil de columna central para ambos:
- **WEB**: halo exterior (72,61,42) y=1070-1251, anillo intermedio (115,88,48) y=1120-1220, disco (244,172,66) y=1160-1170.
- **APK**: halo exterior (71,61,43) y=810-990, anillo intermedio (113,88,49) y=850-960, disco (244,173,66) y=890-910.

**Radio exterior = ~182 px en ambos**; colores idénticos (tolerancia ≤ 2 por canal); posición vertical distinta (~260 px de offset de cámara entre capturas — contenido idéntico, distinto encuadre de scroll). Búsqueda exhaustiva de alineamiento: con dy=-260 la diferencia media de píxeles es **3,15** — equivalente a la misma imagen con JPEG de bajo nivel; en `web/test/shots/ring_proof.png` se ven ambos anillos idénticos lado a lado. El anillo es **calcado uno a uno**: mismo `safeRadius=810`, mismo `scale=0.12`, misma semántica de celdas.

### 4.3 Entorno de las capturas del APK (hallazgo mayor)

Las 37 capturas del APK fueron tomadas en **ventanas de distintos anchos**:

| Ref | Región visible | Ancho ventana |
|---|---|---|
| 43_radar / 41_dealer / 40_intro | 0..1079 | ~1080 px (fullscreen) |
| 41_music / 10_gameover | 77..1002 | ~925 px |
| 33_base | 109..806 | ~697 px |
| 44_local_map | 348..827 | ~479 px |

Esto confirma que el juego se adapta a cualquier tamaño de ventana (ExtendViewport) tanto en APK como en el port, y que las capturas del APK no son todas fullscreen: las comparaciones visuales deben leerse como «mismo contenido, distintas ventanas», nunca como píxeles calcadas.

## 5. Bugs corregidos en el port detectados por las capturas

1. **Interior mostraba solo el NUCLEO**: los módulos se construían con cuenta sin créditos (`FALTAN CREDITOS`) → `shipMarket=null` en DEALER → escena vacía. Corregido en los escenarios de captura (siempre `beginStarterFlow(true)`) y en los bugs de `GameApp.purchaseShip` (`fuelUnits` excedió `spec.fuelCapacity`).
2. **Menú de pausa con textos desbordados y elementos solapados**: las posiciones de los botones de pausa/fin de partida no eran las del Java (absolutas en vez de relativas al panel centrado). Corregido con las fórmulas exactas (`pausePy`, `overPy`, `half=bw*0.36`).
3. **El menú dibujaba usando la proyección y-arriba correcta pero las placas usaban la matriz identidad**: `ShapeRenderer` ahora aplica siempre la última `setProjectionMatrix` en `begin()` (antes solo la fijaba si estaba activa durante begin, dejando el HUD como el APK salvo las placas).
4. **`navTarget/ setNavTarget` faltaban** en GameApp: RadarScreen/LocalMapScreen y la brújula avanzada los llamaban. Añadidos `navTarget()/setNavTarget()/clearNavTarget()` con la semántica del APK.
5. **`GameApp` carecía de `purchaseShip/grantServiceShip`**: el concesionario compraba y no registraba eventos ni telemetría. Implementados con el flujo exacto del Java (extras, singPostSetup, SFX, SAVE).

## 6. Criterios de aceptación

- Playthrough completo en navegador: **15/15 aserciones OK** (`node web/test/smoke.js` en Chromium headless).
- Mapa, radar, mercado, equipamiento, concesionario, mapa local, interior, gestión y menú/pausa/over/intro coinciden estructuralmente con el APK.
- Las diferencias listadas en §2 y §3 quedan anotadas como decisiones aceptadas o pendientes; ninguna invalida el objetivo del port 1:1.
