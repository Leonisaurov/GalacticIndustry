// Entrada abstracta del interior (InteriorInput): vector de movimiento e
// intención de salir.
export class InteriorInput {
  constructor() {
    this.moveX = 0;
    this.moveY = 0;
    this.exit = false;
  }

  set(x, y) {
    this.moveX = x;
    this.moveY = y;
  }

  reset() {
    this.moveX = 0;
    this.moveY = 0;
    this.exit = false;
  }
}
