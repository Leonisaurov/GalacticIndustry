# Política — Reglas críticas del juego

[← Router](../../AGENTS.md) · [Pruebas](../reference/pruebas.md)

Estas reglas protegen la economía, la legibilidad y el comportamiento ya
verificado. No las cambies sin actualizar `SelfTest`, las pruebas y la
documentación.

- No metas recursos de jars en el APK: la fuente está en `assets/fonts/` y se
  carga con `Gdx.files.internal`. No uses `new BitmapFont()`.
- Acelerar y disparar consumen combustible; mantén esa economía.
- No hay vidas: cada impacto daña el casco y un sistema o ala al azar. Casco a 0
  termina la partida; motor, depósito, cañón, timón y alas aplican sus
  penalizaciones. La tienda repara con monedas.
- Tras una pasada aditiva: `Visuals.normal(batch)` **y** `beginShapes()`.
- No crees `Color` ni objetos dentro de `render()`.
- El piloto automático frena (`STOP`) al perder el objetivo, limpia el
  acelerador y deja margen de captura para los bidones.
- Mantén la fuente ASCII en la UI; evita acentos si el glifo no existe.
- Si cambias la duración o fases de la muerte, ajusta `05_death` y
  `08_visual_death`.

El detalle de arquitectura vive en `docs/reference/arquitectura.md` y en las
fichas de `docs/systems/`.
