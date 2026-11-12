// Hash de String de Java para interiores deterministas (hashCode, floorMod).

/** Implementación exacta de java.lang.String.hashCode (UTF-16 code units). */
export function javaStringHash(s) {
  let h = 0;
  for (let i = 0; i < s.length; i++) {
    h = (31 * h + s.charCodeAt(i)) | 0;
  }
  return h;
}

/** Math.floorMod de Java (siempre no negativo). */
export function floorMod(a, b) {
  return ((a % b) + b) % b;
}

/** Hash interno del renderer: determinista por sala e índice. */
export function hashOf(id, k) {
  let h = (Math.imul(javaStringHash(String(id)), 374761393) + Math.imul(k, 668265263)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h & 0xffffff) / 0x1000000;
}

/** Valor absoluto tolerante con Integer.MIN_VALUE (como Math.abs en Java). */
export function absHash(id) {
  const h = javaStringHash(String(id));
  return h === -2147483648 ? 2147483647 : Math.abs(h);
}
