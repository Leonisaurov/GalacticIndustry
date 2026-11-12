// Puntero multitáctil y teclado: port de la entrada de MyGame (joystick,
// slider del acelerador y toques en el mundo). Coordenadas internas: y-arriba
// (la misma convención del HUD del juego); la conversión desde canvas y-abajo
// se hace con `screenHeight - y`, igual que MyGame con Gdx.graphics.getHeight().
import { Gdx, Keys } from "../gdx/Gdx.js";
import { Rectangle } from "../gdx/Rectangle.js";
import { MathUtils } from "../gdx/MathUtils.js";

const MAX_POINTERS = 5;

export class GameInput {
  constructor(debug = false) {
    this.debug = debug;
    this.wasDown = new Array(MAX_POINTERS).fill(false);
    this.joyPointer = -1;
    this.sliderPointer = -1;
    /** Desplazamiento del knob desde el centro (y-arriba). */
    this.knobX = 0;
    this.knobY = 0;
    this.joyAiming = false;
    this.joyAimDeg = 0;
    /** Nivel del acelerador 0..1 (lo sigue el dedo y persiste al soltarlo). */
    this.thrustLevel = 0;
    /** Posición (centrado horizontal, pegado abajo) calculada por layout(). */
    this.joyCx = 0;
    this.joyCy = 0;
    this.joyR = 1;
    this.screenHeight = 1;
    this.joyZone = new Rectangle(0, 0, 0, 0);
    this.sliderZone = new Rectangle(0, 0, 0, 0);
    this.thrustBounds = new Rectangle(0, 0, 0, 0);
    this._touchScratch = { x: 0, y: 0 };
  }

  /** Como layoutUi(): calcula las zonas del joystick y del acelerador. */
  layout(w, h, u, thrustBounds) {
    this.screenHeight = h;
    const pad = 16 * u;
    this.joyR = Math.min(70 * u, Math.min(w * 0.155, h * 0.13));
    this.joyCx = pad + this.joyR * 1.06;
    this.joyCy = pad + this.joyR * 1.06;
    this.joyZone.set(this.joyCx - this.joyR * 1.45, this.joyCy - this.joyR * 1.45,
      this.joyR * 2.9, this.joyR * 2.9);
    if (thrustBounds != null) {
      this.thrustBounds.set(thrustBounds);
    }
    this.sliderZone.set(this.thrustBounds.x - 18 * u, this.thrustBounds.y - 12 * u,
      this.thrustBounds.width + 36 * u, this.thrustBounds.height + 24 * u);
  }

  /** Foto del frame (al FINAL, como updateTouchState). */
  updateTouchState() {
    for (let i = 0; i < MAX_POINTERS; i++) {
      this.wasDown[i] = Gdx.input.isTouched(i);
    }
  }

  resetControls() {
    this.joyPointer = -1;
    this.sliderPointer = -1;
    this.knobX = 0;
    this.knobY = 0;
    this.joyAiming = false;
    this.thrustLevel = 0;
  }

  /** Punto de puntero en y-arriba (equivalente al touch de MyGame). */
  touchPoint(pointer) {
    this._touchScratch.x = Gdx.input.getX(pointer);
    this._touchScratch.y = this.screenHeight - Gdx.input.getY(pointer);
    return this._touchScratch;
  }

  pointerIn(rect, pointer) {
    const t = this.touchPoint(pointer);
    return rect.contains(t.x, t.y);
  }

  pointerInCircle(cx, cy, radius, pointer) {
    const t = this.touchPoint(pointer);
    const dx = t.x - cx;
    const dy = t.y - cy;
    return dx * dx + dy * dy <= radius * radius;
  }

  /** Botón mantenido pulsado (cualquier dedo). */
  held(button) {
    for (let i = 0; i < MAX_POINTERS; i++) {
      if (Gdx.input.isTouched(i) && this.hit(button, i)) return true;
    }
    return false;
  }

  hit(button, pointer) {
    return this.pointerIn(button.bounds, pointer);
  }

  /** Pulsación nueva sobre el botón (cualquier dedo). */
  tapped(button) {
    if (!Gdx.input.justTouched()) {
      return false;
    }
    return this.held(button);
  }

  /** Joystick: adquisición por zona + anclado, como updateJoystick(). */
  updateJoystick() {
    if (this.joyPointer >= 0 && !Gdx.input.isTouched(this.joyPointer)) {
      this.joyPointer = -1;
    }
    if (this.joyPointer < 0) {
      for (let i = 0; i < MAX_POINTERS; i++) {
        if (Gdx.input.isTouched(i) && !this.wasDown[i] && i !== this.sliderPointer
            && this.pointerInCircle(this.joyCx, this.joyCy, this.joyR * 1.45, i)) {
          this.joyPointer = i;
          break;
        }
      }
    }
    this.joyAiming = false;
    this.knobX = 0;
    this.knobY = 0;
    if (this.joyPointer >= 0) {
      const t = this.touchPoint(this.joyPointer);
      let dx = t.x - this.joyCx;
      let dy = t.y - this.joyCy;
      let len = Math.sqrt(dx * dx + dy * dy);
      if (len > this.joyR) {
        dx *= this.joyR / len;
        dy *= this.joyR / len;
        len = this.joyR;
      }
      this.knobX = dx;
      this.knobY = dy;
      this.joyAiming = len > this.joyR * 0.2;
      this.joyAimDeg = MathUtils.atan2(dy, dx) * MathUtils.radiansToDegrees;
    }
  }

  /** La barra de aceleración sigue al dedo; conserva el nivel al soltarlo. */
  updateSlider() {
    if (this.sliderPointer >= 0 && !Gdx.input.isTouched(this.sliderPointer)) {
      this.sliderPointer = -1;
    }
    if (this.sliderPointer < 0) {
      for (let i = 0; i < MAX_POINTERS; i++) {
        if (Gdx.input.isTouched(i) && !this.wasDown[i] && i !== this.joyPointer
            && this.pointerIn(this.sliderZone, i)) {
          this.sliderPointer = i;
          break;
        }
      }
    }
    if (this.sliderPointer >= 0) {
      const t = this.touchPoint(this.sliderPointer);
      this.thrustLevel = MathUtils.clamp(
        (t.y - this.thrustBounds.y) / this.thrustBounds.height, 0, 1);
    }
  }

  /** Toques nuevos fuera de los controles (como handleTaps). */
  handleTaps(onControl, worldPoint, pickTarget) {
    let free = false;
    for (let i = 0; i < MAX_POINTERS; i++) {
      if (!Gdx.input.isTouched(i) || this.wasDown[i] || i === this.joyPointer
          || i === this.sliderPointer || (onControl != null && onControl(i))) {
        continue;
      }
      if (pickTarget == null || !pickTarget(worldPoint(i))) {
        free = true;
      }
    }
    return free;
  }

  /** Teclas mantenidas del vuelo (flechas = girar/acelerar, espacio = fuego). */
  keys() {
    return {
      turnLeft: Gdx.input.isKeyPressed(Keys.LEFT),
      turnRight: Gdx.input.isKeyPressed(Keys.RIGHT),
      thrust: Gdx.input.isKeyPressed(Keys.UP),
      fire: Gdx.input.isKeyPressed(Keys.SPACE),
    };
  }

  /** Throttle efectivo: el máximo del slider y la tecla de acelerar. */
  throttle() {
    return Math.max(this.thrustLevel, Gdx.input.isKeyPressed(Keys.UP) ? 1 : 0);
  }

  /** Atrás del sistema (Escape en web actúa de BACK, como el Android). */
  backRequested() {
    return Gdx.input.isKeyJustPressed(Keys.BACK)
      || Gdx.input.isKeyJustPressed(Keys.ESCAPE);
  }

  /**
   * T/Y solo con el flag de prueba/debug (como debugMode de MyGame).
   * Devuelve "next" | "prev" | null.
   */
  debugWarp() {
    if (!this.debug) return null;
    if (Gdx.input.isKeyJustPressed(Keys.T)) return "next";
    if (Gdx.input.isKeyJustPressed(Keys.Y)) return "prev";
    return null;
  }
}
