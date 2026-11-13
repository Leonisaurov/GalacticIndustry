// ShapeRenderer con la API de libGDX que usa el juego. Dibuja directo sobre
// el ctx 2D recibiendo el transform y-arriba (setProjectionMatrix recibe la
// matriz combinada de OrthographicCamera con forma {a,b,c,d,e,f}).
import { Gdx } from "./Gdx.js";

export const ShapeType = { Filled: 0, Line: 1, Point: 2 };

export class ShapeRenderer {
  constructor() {
    this._ctx = null;
    this._type = ShapeType.Filled;
    this._color = { r: 1, g: 1, b: 1, a: 1 };
    this._projection = null;
  }

  begin(type) {
    const ctx = Gdx.ctx;
    if (!ctx) throw new Error("ShapeRenderer: Gdx no inicializado");
    ctx.save();
    // Aplica la última matriz fija (y-arriba) para esta pasada; así las
    // pantallas que llaman setProjectionMatrix antes de begin quedan alineadas.
    if (this._projection) {
      ctx.setTransform(this._projection.a, this._projection.b,
        this._projection.c, this._projection.d,
        this._projection.e, this._projection.f);
    }
    ctx.globalCompositeOperation = "source-over";
    this._ctx = ctx;
    this._type = type;
    this._applyColor();
  }

  end() {
    const ctx = this._ctx;
    if (!ctx) return;
    ctx.restore();
    this._ctx = null;
  }

  setProjectionMatrix(matrix) {
    this._projection = matrix;
    if (this._ctx) this._ctx.setTransform(matrix.a, matrix.b, matrix.c, matrix.d, matrix.e, matrix.f);
  }

  setColor(r, g, b, a = 1) {
    if (r !== null && typeof r === "object") {
      this._color = { r: r.r, g: r.g, b: r.b, a: r.a };
    } else {
      this._color = { r, g, b, a };
    }
    this._applyColor();
  }

  _applyColor() {
    if (!this._ctx) return;
    const { r, g, b, a } = this._color;
    const c = (v) => Math.max(0, Math.min(255, Math.round(v * 255)));
    const css = `rgba(${c(r)},${c(g)},${c(b)},${a})`;
    this._ctx.fillStyle = css;
    this._ctx.strokeStyle = css;
  }

  _path() {
    this._ctx.beginPath();
  }

  _fillOrStroke(close = false) {
    const ctx = this._ctx;
    if (this._type === ShapeType.Filled) {
      if (close) ctx.closePath();
      ctx.fill();
    } else {
      ctx.stroke();
    }
  }

  rect(x, y, width, height) {
    const ctx = this._ctx;
    ctx.beginPath();
    ctx.rect(x, y, width, height);
    this._fillOrStroke();
  }

  /**
   * Rectángulo con esquinas de 4 colores (como libGDX rect(x,y,w,h,c1,c2,c3,c4)):
   * unión bilineal de las 4 esquinas dibujando una textura 2x2 estirada.
   * Orden libGDX: bottomLeft, bottomRight, topRight, topLeft.
   */
  rectGradient(x, y, width, height, cBL, cBR, cTR, cTL) {
    const ctx = this._ctx;
    if (!ctx || width <= 0 || height <= 0) return;
    ctx.save();
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(_gradientQuad(cBL, cBR, cTR, cTL), x, y, width, height);
    ctx.restore();
  }

  triangle(x1, y1, x2, y2, x3, y3) {
    const ctx = this._ctx;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.lineTo(x3, y3);
    ctx.closePath();
    this._fillOrStroke();
  }

  circle(x, y, radius) {
    const ctx = this._ctx;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    this._fillOrStroke();
  }

  ellipse(x, y, width, height) {
    const ctx = this._ctx;
    ctx.beginPath();
    ctx.ellipse(x, y, width / 2, height / 2, 0, 0, Math.PI * 2);
    this._fillOrStroke();
  }

  /**
   * Arc de libGDX: (x, y, radius, startAngleDeg, degrees, segments).
   * En Filled: sector circular relleno. En Line: arco exterior.
   */
  arc(x, y, radius, startAngleDeg, degrees, segments) {
    const ctx = this._ctx;
    const start = (startAngleDeg * Math.PI) / 180;
    // libGDX garantiza orientación CCW en y-arriba; canvas usa el mismo signo con transform invertido.
    const end = ((startAngleDeg + degrees) * Math.PI) / 180;
    ctx.beginPath();
    if (this._type === ShapeType.Filled) {
      ctx.moveTo(x, y);
      ctx.arc(x, y, radius, start, end, false);
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.arc(x, y, radius, start, end, false);
      ctx.stroke();
    }
  }

  /** Línea gruesa de libGDX: rectángulo cerrado a lo largo del segmento. */
  rectLine(x1, y1, x2, y2, width) {
    const ctx = this._ctx;
    const dx = x2 - x1;
    const dy = y2 - y1;
    const len = Math.hypot(dx, dy);
    if (len <= 0.0001) {
      ctx.beginPath();
      ctx.arc(x1, y1, width / 2, 0, Math.PI * 2);
      ctx.fill();
      return;
    }
    const nx = (-dy / len) * (width / 2);
    const ny = (dx / len) * (width / 2);
    ctx.beginPath();
    ctx.moveTo(x1 + nx, y1 + ny);
    ctx.lineTo(x2 + nx, y2 + ny);
    ctx.lineTo(x2 - nx, y2 - ny);
    ctx.lineTo(x1 - nx, y1 - ny);
    ctx.closePath();
    ctx.fill();
  }

  point(x, y) {
    const ctx = this._ctx;
    ctx.beginPath();
    ctx.arc(x, y, 0.75, 0, Math.PI * 2);
    ctx.fill();
  }

  dispose() {}
}


const _gradientCache = new Map();

/** Textura 2x2 con los 4 colores de esquina; la estira bilinealmente el llamador. */
function _gradientQuad(cBL, cBR, cTR, cTL) {
  const channel = (v) => Math.max(0, Math.min(255, Math.round(v * 255)));
  const px = (c) => `rgb(${channel(c.r)},${channel(c.g)},${channel(c.b)})`;
  const key = `${px(cBL)}|${px(cBR)}|${px(cTR)}|${px(cTL)}`;
  let cached = _gradientCache.get(key);
  if (cached) return cached;
  const canvas = document.createElement("canvas");
  canvas.width = 2;
  canvas.height = 2;
  const c2 = canvas.getContext("2d");
  // Con el sistema y-arriba de la proyección, la fila 0 del canvas queda en
  // la parte inferior de la pantalla y la fila 1 en la superior.
  c2.fillStyle = px(cBL); c2.fillRect(0, 0, 1, 1);
  c2.fillStyle = px(cBR); c2.fillRect(1, 0, 1, 1);
  c2.fillStyle = px(cTL); c2.fillRect(0, 1, 1, 1);
  c2.fillStyle = px(cTR); c2.fillRect(1, 1, 1, 1);
  if (_gradientCache.size >= 16) {
    const firstKey = _gradientCache.keys().next().value;
    _gradientCache.delete(firstKey);
  }
  _gradientCache.set(key, canvas);
  return canvas;
}
