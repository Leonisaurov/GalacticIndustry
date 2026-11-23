// Port exacto de java.util.Random (LCG de 48 bits) en JS con BigInt.
// Debe producir la MISMA secuencia que la JVM para la misma semilla: la
// generación del mundo depende de ello (chunks, asteroides, texturas…).
//
// Fórmulas (spec JDK):
//   seed = (initialSeed ^ 0x5DEECE66D) & (2^48 - 1)
//   next(bits): seed = (seed * 0x5DEECE66D + 0xB) mod 2^48; return seed >>> (48 - bits)
//   nextFloat(): next(24) / 2^24
//   nextInt(bound): potencia de dos → (bound * next(31)) >>> 31
//                   si no → rechazo con el método del JDK.
// Los seeds `long` de la JVM viajan aquí como BigInt para no perder precisión.

const MASK_48 = (1n << 48n) - 1n;
const MULTIPLIER = 0x5DEECE66Dn;
const ADDEND = 0xBn;
const TWO_31 = 1n << 31n;

export class Random {
  constructor(seed = BigInt(Date.now())) {
    // initialSeed puede llegar como number o bigint; el JDK solo usa los 48 bits bajos
    const s = BigInt(seed ?? Date.now());
    this._seed = (s ^ MULTIPLIER) & MASK_48;
  }

  _next(bits) {
    this._seed = (this._seed * MULTIPLIER + ADDEND) & MASK_48;
    return Number(this._seed >> BigInt(48 - bits));
  }

  /** nextInt() sin argumento: entero de 32 bits (puede ser negativo). */
  nextInt(bound) {
    if (bound === undefined) {
      const bits = this._next(32);
      return (bits & 0x80000000) ? bits - 0x100000000 : bits;
    }
    if (!Number.isInteger(bound) || bound <= 0) {
      throw new RangeError("bound must be positive");
    }
    // Caso potencia de dos (JDK lo resuelve con multiplicación)
    if ((bound & -bound) === bound) {
      return Number((BigInt(bound) * BigInt(this._next(31))) >> 31n);
    }
    // Caso general: rechazo con los mismos criterios que el JDK
    for (;;) {
      const bits = this._next(31);
      const val = bits % bound;
      // En la JVM: bits - val + (bound - 1) < 0 ⇒ desbordó int ⇒ reintentar
      if (bits - val + (bound - 1) >= Number(TWO_31)) continue;
      return val;
    }
  }

  /** nextFloat(): [0, 1) con 24 bits de precisión, como la JVM. */
  nextFloat() {
    return this._next(24) / (1 << 24);
  }

  /** nextLong(): javadoc — ((long)next(32) << 32) + next(32), suma firmada exacta. */
  nextLong() {
    const hi32 = this._next(32);
    const hi = (hi32 & 0x80000000) ? hi32 - 0x100000000 : hi32;
    const lo32 = this._next(32);
    const lo = (lo32 & 0x80000000) ? lo32 - 0x100000000 : lo32;
    return (BigInt(hi) << 32n) + BigInt(lo);
  }

  /** Envuelve a 64 bits con signo (como la aritmética long de Java). */
  static wrap64(x) {
    let h = BigInt(x) & 0xffffffffffffffffn;
    if (h >= 1n << 63n) h -= 1n << 64n;
    return h;
  }
}

/**
 * RandomXS128 estilo libGDX (xorshift128+), usado por MathUtils.random().
 * No persigue bit-match con libGDX (nadie fija su semilla); solo la misma
 * calidad estadística para el juego.
 */
export class RandomXS128 {
  constructor(seed = BigInt(Date.now()) ^ 0x9E3779B97F4A7C15n) {
    const MASK64 = (1n << 64n) - 1n;
    let s = BigInt(seed);
    if (s === 0n) s = 1n;
    const mix = (z) => {
      z = (z ^ (z >> 30n)) * 0xBF58476D1CE4E5B9n & MASK64;
      z = (z ^ (z >> 27n)) * 0x94D049BB133111EBn & MASK64;
      return z ^ (z >> 31n);
    };
    s = mix(s);
    this._s0 = s;
    s = mix(s + 0x9E3779B97F4A7C15n & MASK64);
    this._s1 = s === 0n ? 0x9E3779B97F4A7C15n : s;
  }

  _nextLong() {
    const MASK64 = (1n << 64n) - 1n;
    let s1 = this._s0;
    const s0 = this._s1;
    this._s0 = s0;
    s1 ^= (s1 << 23n) & MASK64;
    this._s1 = (s1 ^ s0 ^ (s1 >> 17n) ^ (s0 >> 26n)) & MASK64;
    return (this._s1 + s0) & MASK64;
  }

  /** nextFloat [0,1) con 24 bits de precisión. */
  nextFloat() {
    const v = Number((this._nextLong() >> 40n) & 0xffffffn);
    return v / (1 << 24);
  }

  /** Entero uniforme [0, bound) con rechazo, estilo java.util.Random/libGDX. */
  nextInt(bound) {
    if (!Number.isInteger(bound) || bound <= 0) throw new RangeError("bound must be positive");
    if ((bound & -bound) === bound) {
      return Number((BigInt(bound) * BigInt(Number((this._nextLong() >> 33n) & 0x7fffffffn))) >> 31n);
    }
    for (;;) {
      const bits = Number((this._nextLong() >> 33n) & 0x7fffffffn);
      const val = bits % bound;
      if (bits - val + (bound - 1) >= 0x80000000) continue;
      return val;
    }
  }
}
