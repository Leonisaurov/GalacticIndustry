import { Texture } from "../gdx/Texture.js";
// Visuals: paleta (arquitectura.md §Render). Las texturas se generan en T19.
import { Color } from "../gdx/Color.js";

export const SKY_TOP = new Color(0.038, 0.052, 0.085, 1);
export const SKY_BOTTOM = new Color(0.115, 0.145, 0.205, 1);
export const SKY_WARM = new Color(0.145, 0.155, 0.190, 1);
export const ACCENT = new Color(0.96, 0.68, 0.26, 1);
export const ACCENT_DIM = new Color(0.55, 0.42, 0.24, 1);
export const INFO = new Color(0.44, 0.72, 0.86, 1);
export const O2 = new Color(0.42, 0.80, 0.92, 1);
export const HEALTH = new Color(0.52, 0.84, 0.62, 1);
export const GOLD = new Color(0.98, 0.78, 0.36, 1);
export const GOOD = new Color(0.55, 0.86, 0.64, 1);
export const WARN = new Color(0.95, 0.70, 0.30, 1);
export const DANGER = new Color(0.88, 0.36, 0.34, 1);
export const TEXT = new Color(0.91, 0.92, 0.90, 1);
export const TEXT_DIM = new Color(0.62, 0.67, 0.71, 1);
export const TEXT_OFF = new Color(0.43, 0.48, 0.53, 1);
export const PANEL = new Color(0.045, 0.062, 0.086, 0.94);
export const PANEL_EDGE = new Color(0.32, 0.44, 0.52, 0.55);
export const GLASS = new Color(0.030, 0.045, 0.060, 0.46);
export const CARD = new Color(0.065, 0.087, 0.116, 0.94);
export const CARD_EDGE = new Color(0.24, 0.33, 0.40, 0.52);
export const BTN_PRIMARY = new Color(0.58, 0.37, 0.13, 0.97);
export const BTN_SECONDARY = new Color(0.10, 0.15, 0.20, 0.95);
export const BTN_WARM = new Color(0.48, 0.21, 0.16, 0.97);
export const BTN_OFF = new Color(0.13, 0.15, 0.17, 0.85);
export const STEEL = new Color(0.30, 0.40, 0.48, 1);
export const STEEL_LIGHT = new Color(0.55, 0.66, 0.72, 1);
export const STEEL_DARK = new Color(0.09, 0.12, 0.16, 1);
export const GRID = new Color(0.30, 0.42, 0.50, 1);
export const LED_OFF = new Color(0.20, 0.24, 0.27, 1);
export const NEBULA_PURPLE = new Color(0.28, 0.19, 0.40, 1);
export const NEBULA_BLUE = new Color(0.14, 0.28, 0.42, 1);
export const NEBULA_TEAL = new Color(0.10, 0.33, 0.36, 1);
export const LASER_C = new Color(0.45, 0.95, 1, 1);
export const LASER_S = new Color(0.86, 0.92, 1, 1);
export const LASER_M = new Color(1, 0.76, 0.36, 1);
export const TRACTOR = new Color(0.35, 1, 0.78, 1);

export const Visuals = {
  reduceMotion: false,
  reduceFlash: false,
  laserColor(type) {
    if (type && type.name === "S") return LASER_S;
    if (type && type.name === "M") return LASER_M;
    return LASER_C;
  },
  ACCENT, ACCENT_DIM, INFO, O2, HEALTH, GOLD, GOOD, WARN, DANGER,
  TEXT, TEXT_DIM, TEXT_OFF, PANEL, PANEL_EDGE, GLASS, CARD, CARD_EDGE,
  BTN_PRIMARY, BTN_SECONDARY, BTN_WARM, BTN_OFF,
  STEEL, STEEL_LIGHT, STEEL_DARK, GRID, LED_OFF,
  NEBULA_PURPLE, NEBULA_BLUE, NEBULA_TEAL,
  LASER_C, LASER_S, LASER_M, TRACTOR,
};

/** Rectángulo redondeado sin solapes (como Visuals.roundRect). */
export function roundRect(shapes, x, y, w, h, r) {
  if (w <= 0 || h <= 0) return;
  r = Math.min(r, Math.min(w, h) * 0.5);
  if (r < 0.5) { shapes.rect(x, y, w, h); return; }
  shapes.rect(x + r, y, w - 2 * r, h);
  shapes.rect(x, y + r, r, h - 2 * r);
  shapes.rect(x + w - r, y + r, r, h - 2 * r);
  shapes.arc(x + r, y + r, r, 180, 90, 10);
  shapes.arc(x + w - r, y + r, r, 270, 90, 10);
  shapes.arc(x + w - r, y + h - r, r, 0, 90, 10);
  shapes.arc(x + r, y + h - r, r, 90, 90, 10);
}

export const MAX_ADDITIVE_ALPHA = 0.85;

/** Techo efectivo: con reduceFlash, 0.55 en vez de 0.85. */
export function additiveAlpha(alpha) {
  return Math.min(alpha, Visuals.reduceFlash ? 0.55 : MAX_ADDITIVE_ALPHA);
}

// ---------- texturas runtime (Visuals: create/dispose + art instance ops) ----------

const makeCanvas = () => (typeof document !== "undefined" ? document.createElement("canvas") : null);

/** Degradado radial blanco con alfa; power controla lo rápido que cae el borde. */
function radialCanvas(size, power, softCore) {
  const canvas = makeCanvas();
  if (!canvas) return null;
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  const half = (size - 1) * 0.5;
  const img = ctx.createImageData(size, size);
  const data = img.data;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = (x - half) / half;
      const dy = (y - half) / half;
      const d = Math.sqrt(dx * dx + dy * dy);
      let a = Math.max(0, Math.min(1, 1 - d));
      a = Math.pow(a, power);
      if (softCore) {
        a += 0.45 * Math.pow(Math.max(0, Math.min(1, 1 - d)), power * 5);
      }
      a = Math.max(0, Math.min(1, a));
      const i = (y * size + x) * 4;
      data[i] = 255; data[i + 1] = 255; data[i + 2] = 255; data[i + 3] = Math.round(a * 255);
    }
  }
  ctx.putImageData(img, 0, 0);
  return canvas;
}

/** Nube suave hecha con varias manchas gaussianas; los bordes se desvanecen. */
function cloudCanvas(size, seed) {
  const canvas = makeCanvas();
  if (!canvas) return null;
  canvas.width = size;
  canvas.height = size;
  const rnd = _javaRandom(seed);
  const acc = new Float32Array(size * size);
  const blobs = 20;
  const half = (size - 1) * 0.5;
  for (let b = 0; b < blobs; b++) {
    const cx = rnd() * size;
    const cy = rnd() * size;
    const r = size * (0.10 + rnd() * 0.32);
    const strength = 0.25 + rnd() * 0.80;
    const x0 = Math.max(0, Math.floor(cx - r));
    const x1 = Math.min(size - 1, Math.floor(cx + r));
    const y0 = Math.max(0, Math.floor(cy - r));
    const y1 = Math.min(size - 1, Math.floor(cy + r));
    for (let y = y0; y <= y1; y++) {
      const dy = (y - cy) / r;
      for (let x = x0; x <= x1; x++) {
        const dx = (x - cx) / r;
        const d2 = dx * dx + dy * dy;
        if (d2 < 1) {
          const f = 1 - d2;
          acc[y * size + x] += strength * f * f;
        }
      }
    }
  }
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  const img = ctx.createImageData(size, size);
  const data = img.data;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = (x - half) / half;
      const dy = (y - half) / half;
      const edge = Math.max(0, Math.min(1, 1.05 - Math.sqrt(dx * dx + dy * dy)));
      let a = Math.max(0, Math.min(1, acc[y * size + x] * 0.8)) * edge * edge;
      const i = (y * size + x) * 4;
      data[i] = 255; data[i + 1] = 255; data[i + 2] = 255; data[i + 3] = Math.round(a * 255);
    }
  }
  ctx.putImageData(img, 0, 0);
  return canvas;
}

/** Viñeta radial suave con los bordes oscuros. */
function vignetteCanvas(size) {
  const canvas = makeCanvas();
  if (!canvas) return null;
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  const half = (size - 1) * 0.5;
  const img = ctx.createImageData(size, size);
  const data = img.data;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = (x - half) / half;
      const dy = (y - half) / half;
      const d = Math.sqrt(dx * dx + dy * dy);
      let a = Math.max(0, Math.min(1, (d - 0.68) / 0.62));
      a = a * a * (3 - 2 * a) * 0.9;
      const i = (y * size + x) * 4;
      data[i] = 255; data[i + 1] = 255; data[i + 2] = 255; data[i + 3] = Math.round(a * 255);
    }
  }
  ctx.putImageData(img, 0, 0);
  return canvas;
}

/** java.util.Random estático (semejante al used en Java: new Random(seed)). */
function _javaRandom(seed) {
  const MASK_48 = (1n << 48n) - 1n;
  const MULTIPLIER = 0x5DEECE66Dn;
  const ADDEND = 0xBn;
  let s = (BigInt(seed) ^ MULTIPLIER) & MASK_48;
  const next = () => {
    s = (s * MULTIPLIER + ADDEND) & MASK_48;
    return Number(s >> 24n) / (1 << 24);
  };
  return next;
}

/**
 * Visuals de la versión Android (create/dispose + operaciones de instancia).
 * Las texturas se generan en canvases offscreen al arrancar; sin ficheros.
 */
export class VisualsArt {
  constructor() {
    this.glowTex = null;
    this.starTex = null;
    this.cloudTex = null;
    this.vignetteTex = null;
    this.sparkTex = null;
    this.smokeTex = null;
    this._glow = null;
    this._star = null;
    this._cloud = null;
    this._vignette = null;
    this._spark = null;
    this._smoke = null;
  }

  /** Genera las texturas (equivalente a Visuals.create). Requiere document. */
  create() {
    this.glowTex = radialCanvas(128, 1.7, true);
    this.starTex = radialCanvas(64, 4.5, true);
    this.cloudTex = cloudCanvas(160, 0x5EED1234);
    this.vignetteTex = vignetteCanvas(256);
    this.sparkTex = radialCanvas(32, 6, false);
    this.smokeTex = radialCanvas(64, 1.35, false);
    this._glow = this.glowTex == null ? null : new Texture(this.glowTex);
    this._star = this.starTex == null ? null : new Texture(this.starTex);
    this._cloud = this.cloudTex == null ? null : new Texture(this.cloudTex);
    this._vignette = this.vignetteTex == null ? null : new Texture(this.vignetteTex);
    this._spark = this.sparkTex == null ? null : new Texture(this.sparkTex);
    this._smoke = this.smokeTex == null ? null : new Texture(this.smokeTex);
  }

  dispose() {
    this.glowTex = null; this.starTex = null; this.cloudTex = null;
    this.vignetteTex = null; this.sparkTex = null; this.smokeTex = null;
    this._glow = null; this._star = null; this._cloud = null;
    this._vignette = null; this._spark = null; this._smoke = null;
  }

  /** Brillo aditivo suave (halo). */
  glow(batch, x, y, size, c, alpha) {
    if (!this._glow) return;
    batch.setColor(c.r, c.g, c.b, additiveAlpha(alpha));
    batch.draw(this._glow, x - size * 0.5, y - size * 0.5, size, size);
  }

  /** Destello duro para chispas e impactos (núcleo brillante, radio corto). */
  spark(batch, x, y, size, c, alpha) {
    if (!this._spark) return;
    batch.setColor(c.r, c.g, c.b, additiveAlpha(alpha));
    batch.draw(this._spark, x - size * 0.5, y - size * 0.5, size, size);
  }

  /** Nube suave para humo y fugas (caída de alfa muy lenta). */
  smoke(batch, x, y, size, c, alpha) {
    if (!this._smoke) return;
    batch.setColor(c.r, c.g, c.b, additiveAlpha(alpha));
    batch.draw(this._smoke, x - size * 0.5, y - size * 0.5, size, size);
  }

  star(batch, x, y, size, c, alpha) {
    if (!this._star) return;
    batch.setColor(c.r, c.g, c.b, additiveAlpha(alpha));
    batch.draw(this._star, x - size * 0.5, y - size * 0.5, size, size);
  }

  cloud(batch, x, y, w, h, c, alpha) {
    if (!this._cloud) return;
    batch.setColor(c.r, c.g, c.b, additiveAlpha(alpha));
    batch.draw(this._cloud, x - w * 0.5, y - h * 0.5, w, h);
  }

  vignette(batch, w, h, alpha) {
    if (!this._vignette) return;
    batch.setColor(0, 0, 0, alpha);
    batch.draw(this._vignette, 0, 0, w, h);
  }

  /** Viñeta tintada (para el destello rojo al recibir un golpe). */
  vignetteTint(batch, w, h, r, g, b, alpha) {
    if (!this._vignette) return;
    batch.setColor(r, g, b, additiveAlpha(alpha));
    batch.draw(this._vignette, 0, 0, w, h);
  }
}

/** Fuente única del gradiente del cielo (SKY_WARM/BOTTOM/TOP). */
export function skyGradient(shapes, x, y, w, h) {
  if (typeof shapes.rectGradient === "function") {
    shapes.rectGradient(x, y, w, h, SKY_WARM, SKY_BOTTOM, SKY_TOP, SKY_TOP);
    return;
  }
  shapes.rect(x, y, w, h); // fallback de una pasada
}

// Añadir roundRect y capAdd al espacio de nombres para paridad con Java
Visuals.roundRect = roundRect;
Visuals.capAdd = additiveAlpha;
Visuals.skyGradient = skyGradient;

/** Alias de la clase para los sitios del código que llaman `Visuals` como instancia. */
export const VisualsInstance = VisualsArt;

/** Mezcla aditiva: los brillos suman luz en vez de tapar el fondo. */
export function additive(batch) {
  batch.setBlendFunction("GL_SRC_ALPHA", "GL_ONE");
}

/** Mezcla normal sobre el fondo. */
export function normal(batch) {
  batch.setBlendFunction("GL_SRC_ALPHA", "GL_ONE_MINUS_SRC_ALPHA");
}

Visuals.additive = additive;
Visuals.normal = normal;
