// Rectangle con la API de libGDX que usa el juego (hit-tests de puntero).
export class Rectangle {
  constructor(x = 0, y = 0, width = 0, height = 0) {
    this.x = x;
    this.y = y;
    this.width = width;
    this.height = height;
  }

  set(x, y, width, height) {
    if (width === undefined) {
      this.x = x.x; this.y = x.y; this.width = x.width; this.height = x.height;
      return this;
    }
    this.x = x; this.y = y; this.width = width; this.height = height;
    return this;
  }

  contains(x, y) {
    if (y === undefined) {
      const p = x;
      x = p.x; y = p.y;
    }
    return x >= this.x && x < this.x + this.width && y >= this.y && y < this.y + this.height;
  }
}
