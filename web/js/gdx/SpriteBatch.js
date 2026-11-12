// SpriteBatch con la API de libGDX que usa el juego. Blending GL → canvas;
// tinte de texturas con caché (las texturas del juego son blancas y se pintan con color).
import { Gdx } from "./Gdx.js";
import { Color } from "./Color.js";

// Pares (src, dst) GL → composite op de canvas
const BLEND = {
  "GL_SRC_ALPHA|GL_ONE_MINUS_SRC_ALPHA": "source-over",
  "GL_SRC_ALPHA|GL_ONE": "lighter",
  "GL_SRC_ALPHA|GL_SRC_ALPHA": "lighter",
};

const MAX_TINT_CACHE = 256;
const TINT_QUANT = 24; // niveles por canal

export class SpriteBatch {
  constructor() {
    this._ctx = null;
    this._color = { r: 1, g: 1, b: 1, a: 1 };
    this._composite = "source-over";
    this._tintCache = new Map();
    this._matrix = { a: 1, b: 0, c: 0, d: -1, e: 0, f: 0 };
  }

  begin() {
    const ctx = Gdx.ctx;
    if (!ctx) throw new Error("SpriteBatch: Gdx no inicializado");
    ctx.save();
    ctx.globalCompositeOperation = this._composite;
    this._ctx = ctx;
    ctx.setTransform(this._matrix.a, this._matrix.b, this._matrix.c, this._matrix.d, this._matrix.e, this._matrix.f);
  }

  end() {
    const ctx = this._ctx;
    if (!ctx) return;
    ctx.restore();
    this._ctx = null;
  }

  setProjectionMatrix(matrix) {
    this._matrix = matrix;
    if (this._ctx) this._ctx.setTransform(matrix.a, matrix.b, matrix.c, matrix.d, matrix.e, matrix.f);
  }

  setBlendFunction(src, dst) {
    const key = `${src}|${dst}`;
    this._composite = BLEND[key] ?? "source-over";
    if (this._ctx) this._ctx.globalCompositeOperation = this._composite;
  }

  setColor(r, g, b, a) {
    if (r !== null && typeof r === "object") {
      this._color = { r: r.r, g: r.g, b: r.b, a: r.a };
    } else {
      this._color = { r, g, b, a: a ?? 1 };
    }
  }

  /** draw(texture, x, y, width, height) — único uso del juego. */
  draw(texture, x, y, width, height) {
    const ctx = this._ctx;
    if (!ctx || !texture) return;
    const { r, g, b, a } = this._color;
    if (a <= 0) return;
    const needsTint = r < 0.999 || g < 0.999 || b < 0.999;
    const tex = needsTint ? this._tinted(texture, r, g, b) : texture.source;
    ctx.globalAlpha = a;
    ctx.drawImage(tex, x, y, width, height);
    ctx.globalAlpha = 1;
  }

  /** drawRegion: usado por el BitmapFont (recorte del atlas). */
  drawRegion(texture, srcX, srcY, srcW, srcH, x, y, dw, dh) {
    const ctx = this._ctx;
    if (!ctx || !texture) return;
    const { r, g, b, a } = this._color;
    if (a <= 0) return;
    ctx.globalAlpha = a;
    const needsTint = r < 0.999 || g < 0.999 || b < 0.999;
    if (needsTint) {
      const t = this._tinted(texture, r, g, b);
      ctx.drawImage(t, srcX, srcY, srcW, srcH, x, y, dw, dh);
    } else {
      ctx.drawImage(texture.source, srcX, srcY, srcW, srcH, x, y, dw, dh);
    }
    ctx.globalAlpha = 1;
  }

  /** Pre-tinta bajo demanda y cachea (las texturas del juego son blancas). */
  _tinted(texture, r, g, b) {
    const qr = Math.round((r * TINT_QUANT)) / TINT_QUANT;
    const qg = Math.round((g * TINT_QUANT)) / TINT_QUANT;
    const qb = Math.round((b * TINT_QUANT)) / TINT_QUANT;
    const key = `${texture.id}:${qr},${qg},${qb}`;
    let cached = this._tintCache.get(key);
    if (cached) return cached;

    const c = document.createElement("canvas");
    c.width = Math.max(1, texture.width);
    c.height = Math.max(1, texture.height);
    const tctx = c.getContext("2d");
    tctx.drawImage(texture.source, 0, 0, c.width, c.height);
    // multiplica por el color conservando la forma (alfa destino)
    const chan = (v) => Math.round(v * 255);
    tctx.globalCompositeOperation = "multiply";
    tctx.fillStyle = `rgb(${chan(qr)},${chan(qg)},${chan(qb)})`;
    tctx.fillRect(0, 0, c.width, c.height);
    tctx.globalCompositeOperation = "destination-in";
    tctx.drawImage(texture.source, 0, 0, c.width, c.height);

    if (this._tintCache.size >= MAX_TINT_CACHE) {
      const firstKey = this._tintCache.keys().next().value;
      this._tintCache.delete(firstKey);
    }
    this._tintCache.set(key, c);
    return c;
  }

  dispose() {
    this._tintCache.clear();
  }
}

export { Color };
