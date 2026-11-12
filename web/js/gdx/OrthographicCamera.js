// OrthographicCamera: posición + viewportWidth/Height + zoom con matriz
// combinada lista para canvas (y-arriba). Sin rotación (el juego no la usa).
import { Vector2 } from "./Vector2.js";

export class OrthographicCamera {
  constructor() {
    this.position = new Vector2(0, 0);
    this.viewportWidth = 1;
    this.viewportHeight = 1;
    this.zoom = 1;
    /** Matriz combinada {a,b,c,d,e,f} a nivel del viewport (llenado a pantalla). */
    this.combined = { a: 1, b: 0, c: 0, d: -1, e: 0, f: 0 };
    /** Puesta por el viewport en update(); canvas en device px. */
    this.screenWidth = 1;
    this.screenHeight = 1;
    /** Píxeles por unidad del mundo a zoom 1. */
    this.scale = 1;
  }

  update() {
    const s = this.scale / this.zoom;
    const halfW = this.screenWidth / 2;
    const halfH = this.screenHeight / 2;
    this.combined.a = s;
    this.combined.b = 0;
    this.combined.c = 0;
    this.combined.d = -s;
    this.combined.e = halfW - this.position.x * s;
    this.combined.f = halfH + this.position.y * s;
    return this.combined;
  }
}
