// MathUtils con la API y la semántica de libGDX que usa el juego.
import { RandomXS128 } from "./Random.js";

const _random = new RandomXS128();

export const MathUtils = {
  PI: Math.PI,
  PI2: Math.PI * 2,
  radiansToDegrees: 180 / Math.PI,
  degreesToRadians: Math.PI / 180,
  sinDeg: (deg) => Math.sin(deg * (Math.PI / 180)),
  cosDeg: (deg) => Math.cos(deg * (Math.PI / 180)),
  sin: (rad) => Math.sin(rad),
  cos: (rad) => Math.cos(rad),
  atan2: Math.atan2.bind(Math),

  clamp(value, min, max) {
    return Math.min(Math.max(value, min), max);
  },

  /** libGDX: random(), random(max), random(min, max) en una sola implementación. */
  random(a, b) {
    if (a === undefined) return _random.nextFloat();
    if (b === undefined) return _random.nextFloat() * a;
    return a + _random.nextFloat() * (b - a);
  },

  /** Entero aleatorio inclusivo [min, max] — usado para rarezas. */
  randomInt(min, max) {
    const r = _random.nextFloat();
    return min + Math.floor(r * (max - min + 1));
  },
};
