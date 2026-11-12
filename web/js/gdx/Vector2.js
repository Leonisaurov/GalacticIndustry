// Vector2 mínimo con la API de libGDX que usa el juego.
export class Vector2 {
  constructor(x = 0, y = 0) {
    if (x !== null && typeof x === "object") {
      this.x = x.x ?? 0;
      this.y = x.y ?? 0;
      return;
    }
    this.x = x;
    this.y = y;
  }

  set(x, y) {
    if (x !== null && typeof x === "object") {
      this.x = x.x;
      this.y = x.y;
      return this;
    }
    this.x = x;
    this.y = y === undefined ? x : y;
    return this;
  }

  cpy() {
    return new Vector2(this.x, this.y);
  }

  add(v) {
    this.x += v.x;
    this.y += v.y;
    return this;
  }

  /** libGDX: this += v * scalar */
  mulAdd(v, scalar) {
    this.x += v.x * scalar;
    this.y += v.y * scalar;
    return this;
  }

  sub(v) {
    this.x -= v.x;
    this.y -= v.y;
    return this;
  }

  scl(k) {
    this.x *= k;
    this.y *= k;
    return this;
  }

  len() {
    return Math.hypot(this.x, this.y);
  }

  len2() {
    return this.x * this.x + this.y * this.y;
  }

  setLength(len) {
    const l = this.len();
    if (l > 0.00001) {
      const inv = len / l;
      this.x *= inv;
      this.y *= inv;
    } else {
      this.x = this.y = 0;
    }
    return this;
  }

  nor() {
    return this.setLength(1);
  }

  /** dst(x, y) o dst(vector) */
  dst(x, y) {
    if (x !== null && typeof x === "object") {
      return Math.hypot(this.x - x.x, this.y - x.y);
    }
    return Math.hypot(this.x - x, this.y - y);
  }

  dst2(x, y) {
    if (x !== null && typeof x === "object") {
      const dx = this.x - x.x, dy = this.y - x.y;
      return dx * dx + dy * dy;
    }
    const dx = this.x - x, dy = this.y - y;
    return dx * dx + dy * dy;
  }

  dot(v) {
    return this.x * v.x + this.y * v.y;
  }

  /** libGDX rotate(angleDeg): sentido antihorario en y-arriba. */
  rotateDeg(degrees) {
    const a = (degrees * Math.PI) / 180;
    const cos = Math.cos(a);
    const sin = Math.sin(a);
    const x = this.x * cos - this.y * sin;
    const y = this.x * sin + this.y * cos;
    this.x = x;
    this.y = y;
    return this;
  }

  isZero(epsilon = 1e-6) {
    return Math.abs(this.x) < epsilon && Math.abs(this.y) < epsilon;
  }

  setZero() {
    this.x = 0;
    this.y = 0;
    return this;
  }
}
