// Entrada de un fotograma (Controls): giro (teclado), rumbo del joystick,
// nivel del acelerador y disparo.
export class Controls {
  constructor() {
    /** Giro por teclado: +1 izquierda, -1 derecha, 0 sin giro. */
    this.turn = 0;
    /** True mientras el joystick está fuera del centro: la nave gira hacia aimDeg. */
    this.aiming = false;
    /** Rumbo del joystick en grados (0 = derecha, sentido antihorario). */
    this.aimDeg = 0;
    /** Nivel del acelerador entre 0 y 1. */
    this.thrust = 0;
    /** Disparar en este fotograma. */
    this.fire = false;
  }

  /** Cero todo para reutilizar la instancia (S-167: 1 Controls por frame). */
  reset() {
    this.turn = 0;
    this.aiming = false;
    this.aimDeg = 0;
    this.thrust = 0;
    this.fire = false;
  }
}
