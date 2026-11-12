// ExtendViewport / ScreenViewport con la semántica de libGDX: y-arriba,
// sin letterbox (ExtendViewport crece el mundo para llenar la pantalla) y
// getScale/unproject coherentes con el transform canvas.
import { OrthographicCamera } from "./OrthographicCamera.js";

export class ExtendViewport {
  constructor(minWorldWidth, minWorldHeight, camera = new OrthographicCamera()) {
    this.minWorldWidth = minWorldWidth;
    this.minWorldHeight = minWorldHeight;
    this.camera = camera;
    this.screenWidth = 1;
    this.screenHeight = 1;
    this.worldWidth = minWorldWidth;
    this.worldHeight = minWorldHeight;
    this.scale = 1;
  }

  update(screenWidth, screenHeight, centerCamera = true) {
    this.screenWidth = screenWidth;
    this.screenHeight = screenHeight;
    const worldWidth = this.minWorldWidth;
    const worldHeight = this.minWorldHeight;
    const scale = Math.min(screenHeight / worldHeight, screenWidth / worldWidth);
    this.worldWidth = screenWidth / scale;
    this.worldHeight = screenHeight / scale;
    this.scale = Math.min(screenWidth / this.worldWidth, screenHeight / this.worldHeight);
    this.camera.screenWidth = screenWidth;
    this.camera.screenHeight = screenHeight;
    this.camera.scale = this.scale;
    this.camera.viewportWidth = this.worldWidth;
    this.camera.viewportHeight = this.worldHeight;
    if (centerCamera) {
      this.camera.position.set(this.worldWidth / 2, this.worldHeight / 2);
    }
    this.camera.update();
    return true;
  }

  apply() {}

  getWorldWidth() { return this.worldWidth; }
  getWorldHeight() { return this.worldHeight; }
  getScale(zoom = 1) { return this.scale / zoom; }

  /** screen px (y hacia abajo) → world units (y hacia arriba). */
  unproject(v) {
    const s = this.scale * this.camera.zoom;
    const halfW = this.screenWidth / 2;
    const halfH = this.screenHeight / 2;
    v.x = (v.x - halfW) / s + this.camera.position.x;
    v.y = (halfH - v.y) / s + this.camera.position.y;
    return v;
  }
}

export class ScreenViewport {
  constructor(camera = new OrthographicCamera()) {
    this.camera = camera;
    this.screenWidth = 1;
    this.screenHeight = 1;
    this.scale = 1;
  }

  update(screenWidth, screenHeight, centerCamera = true) {
    this.screenWidth = screenWidth;
    this.screenHeight = screenHeight;
    this.scale = 1;
    this.camera.screenWidth = screenWidth;
    this.camera.screenHeight = screenHeight;
    this.camera.scale = 1;
    this.camera.viewportWidth = screenWidth;
    this.camera.viewportHeight = screenHeight;
    if (centerCamera) {
      this.camera.position.set(screenWidth / 2, screenHeight / 2);
    }
    this.camera.update();
    return true;
  }

  apply() {}

  getWorldWidth() { return this.screenWidth; }
  getWorldHeight() { return this.screenHeight; }
  getScale() { return 1; }

  /** screen px (y hacia abajo) → mundo y-arriba 1:1. */
  unproject(v) {
    v.x = v.x - this.screenWidth / 2 + this.camera.position.x;
    v.y = this.screenHeight - v.y - this.screenHeight / 2 + this.camera.position.y;
    return v;
  }
}
