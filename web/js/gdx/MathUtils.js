// MathUtils con la API y la semántica de libGDX que usa el juego.
// sin/cos/sinDeg/cosDeg reproducen la LUT de libGDX 1.14.2 (16384 entradas)
// para mantener paridad de fase con el APK (A-01).
import { RandomXS128 } from "./Random.js";

const SIN_COUNT = 16384;
const SIN_MASK = 16383;
const RAD_TO_INDEX = Math.fround(16384.0 / (Math.PI * 2));
const DEG_TO_INDEX = Math.fround(16384.0 / 360.0);
const PI_HALF = 1.5707964;

const sinTable = new Float32Array(SIN_COUNT);
const TWO_PI_F = Math.fround(Math.PI * 2);
for (let i = 0; i < SIN_COUNT; i++) {
  const x = Math.fround(Math.fround(Math.fround(i + 0.5) / Math.fround(16384.0)) * TWO_PI_F);
  sinTable[i] = Math.fround(Math.sin(x));
}
sinTable[0] = 0;
sinTable[4096] = 1;
sinTable[8192] = 0;
sinTable[12288] = -1;

function truncToInt(v) {
  return v >= 0 ? Math.floor(v) : Math.ceil(v);
}

const _random = new RandomXS128();

export const MathUtils = {
  PI: Math.PI,
  PI2: Math.PI * 2,
  radiansToDegrees: 180 / Math.PI,
  degreesToRadians: Math.PI / 180,
  sinDeg: (deg) => sinTable[truncToInt(Math.fround(Math.fround(deg) * DEG_TO_INDEX)) & SIN_MASK] ?? 0,
  cosDeg: (deg) => sinTable[truncToInt(Math.fround(Math.fround(deg + 90.0) * DEG_TO_INDEX)) & SIN_MASK] ?? 0,
  sin: (rad) => sinTable[truncToInt(Math.fround(Math.fround(rad) * RAD_TO_INDEX)) & SIN_MASK] ?? 0,
  cos: (rad) => sinTable[truncToInt(Math.fround(Math.fround(Math.fround(rad) + PI_HALF) * RAD_TO_INDEX)) & SIN_MASK] ?? 0,
  atan2: Math.atan2.bind(Math),

  clamp(value, min, max) {
    return Math.min(Math.max(value, min), max);
  },

  /** libGDX: random(), random(max), random(min, max). Rango int devuelve entero inclusivo. */
  random(a, b) {
    if (a === undefined) return _random.nextFloat();
    if (b === undefined) return _random.nextFloat() * a;
    if (Number.isInteger(a) && Number.isInteger(b)) {
      const bound = b - a + 1;
      if (bound <= 0) return a;
      return a + _random.nextInt(bound);
    }
    return a + _random.nextFloat() * (b - a);
  },

  /** Entero aleatorio inclusivo [min, max] usando RandomXS128 (paridad libGDX). */
  randomInt(min, max) {
    const bound = max - min + 1;
    if (bound <= 0) return min;
    return min + _random.nextInt(bound);
  },
};
