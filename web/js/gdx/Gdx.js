// Gdx: la fachada mínima que usa el juego (graphics, input, files, gl, app).
// Entrada real multi-puntero con el modelo de slots de libGDX (índices 0..4).

const MAX_TOUCHES = 5;

export const Keys = {
  UP: 19, DOWN: 20, LEFT: 21, RIGHT: 22, SPACE: 62, T: 47, Y: 52, ESCAPE: 111, BACK: 4,
};

const CODE_TO_KEY = {
  ArrowUp: Keys.UP, ArrowDown: Keys.DOWN, ArrowLeft: Keys.LEFT, ArrowRight: Keys.RIGHT,
  Space: Keys.SPACE, KeyT: Keys.T, KeyY: Keys.Y, Escape: Keys.ESCAPE,
};

export class Gdx {
  static graphics = null;
  static input = null;
  static gl = null;
  static files = null;
  static audio = null;
  static app = null;

  static init(canvas, { dpr = 1 } = {}) {
    Gdx.ctx = canvas.getContext("2d", { alpha: false });
    // Filtrado lineal de GPU (como el suavizado de libGDX) en todos los draws.
    if (Gdx.ctx) {
      Gdx.ctx.imageSmoothingEnabled = true;
      Gdx.ctx.imageSmoothingQuality = "high";
    }
    const graphics = {
      _canvas: canvas,
      _lastT: 0,
      deltaTime: 1 / 60,
      getWidth() { return canvas.width; },
      getHeight() { return canvas.height; },
      getDensity() { return Math.min(3, Math.max(1, window.devicePixelRatio || dpr)); },
      getDeltaTime() { return this.deltaTime; },
      _advance(t) {
        if (!this._lastT) this._lastT = t - 1000 / 60;
        // Clamp 1/30 = paridad con MyGame.java:1400 (S-167).
        this.deltaTime = Math.min((t - this._lastT) / 1000, 1 / 30);
        this._lastT = t;
      },
    };

    const input = new InputSystem();
    input.attach(canvas);

    const files = {
      internal(path) {
        return new FileHandle(path);
      },
    };

    const gl = {
      blending: true,
      src: "GL_SRC_ALPHA",
      dst: "GL_ONE_MINUS_SRC_ALPHA",
      glEnable() {}, glDisable() {},
      glBlendFunc(src, dst) { this.src = src; this.dst = dst; },
      glClearColor() {}, glClear() {},
    };

    Gdx.graphics = graphics;
    Gdx.input = input;
    Gdx.gl = gl;
    Gdx.files = files;
    Gdx.audio = { _warned: false, _warn() {
      if (!this._warned) { console.warn("audio aún no implementada (T31/T32)"); this._warned = true; }
    } };
    Gdx.app = {
      exit() {
        try { window.close(); } catch (e) { console.info("La ventana no se puede cerrar sola."); }
        document.body.innerHTML = '<div style="color:#e0a32e;font-family:system-ui,sans-serif;display:grid;place-items:center;height:100vh;letter-spacing:.2em">ASTEROIDES · FIN</div>';
      },
    };
    return graphics;
  }

  /** Llamado por el bucle en cada frame, ANTES de render(): solo tiempo. */
  static tick(t) {
    Gdx.graphics._advance(t);
  }

  /** Llamado por el bucle en cada frame, DESPUÉS de render(). */
  static finishFrame() {
    Gdx.input._clearFrame();
  }
}

class FileHandle {
  constructor(path) {
    this.path = path;
  }
  async text() {
    const r = await fetch(this.path);
    if (!r.ok) throw new Error(`no se pudo cargar ${this.path}: ${r.status}`);
    return r.text();
  }
  async arrayBuffer() {
    const r = await fetch(this.path);
    if (!r.ok) throw new Error(`no se pudo cargar ${this.path}: ${r.status}`);
    return r.arrayBuffer();
  }
  async blobUrl() {
    const r = await fetch(this.path);
    if (!r.ok) throw new Error(`no se pudo cargar ${this.path}: ${r.status}`);
    return URL.createObjectURL(await r.blob());
  }
}

class InputSystem {
  constructor() {
    this._slots = new Map();      // pointerId -> slot int
    this._bySlot = new Map();     // slot -> pointerId
    this._down = new Array(MAX_TOUCHES).fill(false);
    this._x = new Array(MAX_TOUCHES).fill(0);
    this._y = new Array(MAX_TOUCHES).fill(0);
    this._justDown = new Array(MAX_TOUCHES).fill(false);
    this._keyDown = new Set();
    this._justKey = new Set();
  }

  attach(canvas) {
    const pos = (e) => {
      const rect = canvas.getBoundingClientRect();
      const sx = canvas.width / rect.width;
      const sy = canvas.height / rect.height;
      return [
        Math.max(0, Math.min(canvas.width, (e.clientX - rect.left) * sx)),
        Math.max(0, Math.min(canvas.height, (e.clientY - rect.top) * sy)),
      ];
    };
    const slotFor = (id, create) => {
      if (this._slots.has(id)) return this._slots.get(id);
      if (!create) return -1;
      for (let i = 0; i < MAX_TOUCHES; i++) {
        if (!this._bySlot.has(i)) {
          this._slots.set(id, i);
          this._bySlot.set(i, id);
          return i;
        }
      }
      return -1;
    };
    const down = (e) => {
      e.preventDefault();
      const i = slotFor(e.pointerId, true);
      if (i < 0) return;
      const [x, y] = pos(e);
      this._down[i] = true;
      this._x[i] = x;
      this._y[i] = y;
      this._justDown[i] = true;
      try { canvas.setPointerCapture?.(e.pointerId); } catch { /* puntero sintético o sin captura */ }
    };
    const move = (e) => {
      const i = slotFor(e.pointerId, false);
      if (i < 0) return;
      const [x, y] = pos(e);
      this._x[i] = x;
      this._y[i] = y;
    };
    const up = (e) => {
      const i = slotFor(e.pointerId, false);
      if (i < 0) return;
      this._down[i] = false;
      this._justDown[i] = false;
      this._slots.delete(e.pointerId);
      this._bySlot.delete(i);
      try { canvas.releasePointerCapture?.(e.pointerId); } catch { /* puntero sintético o sin captura */ }
    };
    canvas.addEventListener("pointerdown", down);
    canvas.addEventListener("pointermove", move);
    canvas.addEventListener("pointerup", up);
    canvas.addEventListener("pointercancel", up);
    canvas.addEventListener("contextmenu", (e) => e.preventDefault());

    const key = (code) => CODE_TO_KEY[code] ?? null;
    window.addEventListener("keydown", (e) => {
      const k = key(e.code);
      if (k == null) return;
      // Escape sirve también de BACK (botón atrás de Android) en web
      if (!e.repeat) {
        this._justKey.add(k);
        if (k === Keys.ESCAPE) this._justKey.add(Keys.BACK);
      }
      this._keyDown.add(k);
      if (k === Keys.ESCAPE) this._keyDown.add(Keys.BACK);
      if (["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.code)) {
        e.preventDefault();
      }
    });
    window.addEventListener("keyup", (e) => {
      const k = key(e.code);
      if (k == null) return;
      this._keyDown.delete(k);
      if (k === Keys.ESCAPE) this._keyDown.delete(Keys.BACK);
    });
    // Sin foco no llega keyup: alt-tab en escritorio dejaría teclas clavadas.
    window.addEventListener("blur", () => {
      this._keyDown.clear();
      this._justKey.clear();
      for (let i = 0; i < MAX_TOUCHES; i++) {
        this._down[i] = false;
        this._justDown[i] = false;
      }
      this._slots.clear();
      this._bySlot.clear();
    });
  }

  isTouched(i = 0) { return i < MAX_TOUCHES && this._down[i]; }
  justTouched(i) {
    if (i === undefined) return this._justDown.some(Boolean);
    return i < MAX_TOUCHES && this._justDown[i];
  }
  getX(i = 0) { return this._x[i] || 0; }
  getY(i = 0) { return this._y[i] || 0; }

  isKeyPressed(k) { return this._keyDown.has(k); }
  isKeyJustPressed(k) {
    const had = this._justKey.has(k);
    return had;
  }

  /** Simula BACK del sistema (usado por harness WebView/Android). */
  requestBack() {
    this._justKey.add(Keys.BACK);
  }

  /** Limpieza de marcas "just", al final del frame. */
  _clearFrame() {
    this._justDown.fill(false);
    this._justKey.clear();
  }
}
