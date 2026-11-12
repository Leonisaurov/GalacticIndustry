// Color RGBA 0..1 como libGDX, más utilidades de conversión para canvas.
export class Color {
  constructor(r = 1, g = 1, b = 1, a = 1) {
    this.r = r;
    this.g = g;
    this.b = b;
    this.a = a;
  }

  set(r, g, b, a = 1) {
    if (r !== null && typeof r === "object") {
      this.r = r.r;
      this.g = r.g;
      this.b = r.b;
      this.a = r.a ?? 1;
      return this;
    }
    this.r = r;
    this.g = g;
    this.b = b;
    this.a = a;
    return this;
  }

  /** Interpolación lineal hacia otro color (libGDX Color.lerp). */
  lerp(other, t) {
    this.r += (other.r - this.r) * t;
    this.g += (other.g - this.g) * t;
    this.b += (other.b - this.b) * t;
    this.a += ((other.a ?? 1) - this.a) * t;
    return this;
  }

  cpy() {
    return new Color(this.r, this.g, this.b, this.a);
  }

  static fromString(hex, alpha = 1) {
    const s = hex.replace("#", "");
    const n = s.length <= 6 ? s : s.slice(0, 6);
    const r = parseInt(n.slice(0, 2), 16) / 255;
    const g = parseInt(n.slice(2, 4), 16) / 255;
    const b = parseInt(n.slice(4, 6), 16) / 255;
    const a = s.length > 6 ? parseInt(s.slice(6, 8), 16) / 255 : alpha;
    return new Color(r, g, b, a);
  }

  toCssString() {
    const c = (v) => Math.max(0, Math.min(255, Math.round(v * 255)));
    return `rgba(${c(this.r)},${c(this.g)},${c(this.b)},${this.a})`;
  }
}

Color.WHITE = new Color(1, 1, 1, 1);
Color.BLACK = new Color(0, 0, 0, 1);
Color.CLEAR = new Color(0, 0, 0, 0);
