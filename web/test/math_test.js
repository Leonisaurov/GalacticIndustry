// Tests de determinismo del port T04 — node web/test/math_test.js
// Verifica que web/js/gdx/Random.js reproduce java.util.Random bit a bit
// (valores de referencia volcados de la JVM con seeds conocidos).
import { Random, RandomXS128 } from "../js/gdx/Random.js";
import { Vector2 } from "../js/gdx/Vector2.js";
import { MathUtils } from "../js/gdx/MathUtils.js";

let fail = 0;
const ok = (name, cond) => {
  if (cond) console.log("  ok", name);
  else { console.error("FALLO:", name); fail++; }
};
const eqBig = (a, b) => BigInt(a) === BigInt(b);

console.log("== java.util.Random (referencia JVM) ==");
const refs = [
  [1n, -1155869325, 1, 7, 13, 0.2077148, 668424937071768037n],
  [12345n, 1553932502, 1, 1, 28, 0.8330913, 694943615613659775n],
  [-42n, 1170874531, 0, 2, 56, 0.27989018, -3943580867396631739n],
  [42n, -1170105035, 0, 8, 84, 0.3087194, -1068554554583376509n],
  [0n, -1155484576, 1, 9, 47, 0.6374174, 5700976833288827063n],
  [73856093n, -757826208, 0, 6, 3, 0.86264247, 2322330466697507797n],
  [19349663n, 1993278667, 0, 6, 27, 0.90626884, -917448553125368182n],
  [8675309n, -1053177025, 0, 7, 79, 0.18752348, 2838529760470333278n],
];
for (const [seed, ni, n3, n10, n100, nf, nl] of refs) {
  const r = new Random(seed);
  ok(`seed ${seed} nextInt()`, r.nextInt() === ni);
  ok(`seed ${seed} nextInt(3)`, r.nextInt(3) === n3);
  ok(`seed ${seed} nextInt(10)`, r.nextInt(10) === n10);
  ok(`seed ${seed} nextInt(100)`, r.nextInt(100) === n100);
  ok(`seed ${seed} nextFloat()`, Math.abs(r.nextFloat() - nf) < 1e-7);
  ok(`seed ${seed} nextLong()`, eqBig(r.nextLong(), nl));
}

// Secuencia de 10 (seed 1)
{
  const r = new Random(1n);
  const seq = Array.from({ length: 10 }, () => r.nextInt(100));
  ok("seq10", JSON.stringify(seq) === "[85,88,47,13,54,4,34,6,78,48]");
}

// Envuelve a 64 bits (fórmula literal de GameWorld: cx*73856093L ^ cy*19349663L)
{
  const mix = (cx, cy) => Random.wrap64(BigInt(cx) * 73856093n ^ BigInt(cy) * 19349663n);
  const a = mix(3, -7);
  const b = mix(3, -7);
  ok("chunk seed deterministic", a === b);
  const r = new Random(a);
  const f = r.nextFloat();
  ok("chunk seed usable", f >= 0 && f < 1);
}

console.log("== RandomXS128 (calidad) ==");
{
  const xs = new RandomXS128(42n);
  let min = 1, max = 0, sum = 0;
  for (let i = 0; i < 10000; i++) {
    const v = xs.nextFloat();
    if (v < min) min = v;
    if (v > max) max = v;
    sum += v;
  }
  const mean = sum / 10000;
  ok("xs128 rango [0,1)", min >= 0 && max < 1);
  ok("xs128 media ~0.5", Math.abs(mean - 0.5) < 0.02);
}

console.log("== Vector2 / MathUtils ==");
{
  const v = new Vector2(3, 4);
  ok("len", v.len() === 5);
  v.setLength(10);
  ok("setLength", Math.abs(v.len() - 10) < 1e-9);
  ok("dst", new Vector2(0, 0).dst(3, 4) === 5);
  const a = new Vector2(10, 10).sub(new Vector2(1, 2));
  ok("sub", a.x === 9 && a.y === 8);
  ok("clamp", MathUtils.clamp(5, 0, 3) === 3 && MathUtils.clamp(-1, 0, 3) === 0);
  ok("sinDeg", Math.abs(MathUtils.sinDeg(90) - 1) < 1e-12);
  const r = MathUtils.random();
  ok("random [0,1)", r >= 0 && r < 1);
  const rf = MathUtils.random(-40, 40);
  ok("random(min,max)", rf >= -40 && rf < 40);
}

console.log(fail === 0 ? "TODOS LOS TESTS EN VERDE" : `${fail} prueba(s) fallida(s)`);
process.exit(fail === 0 ? 0 : 1);
