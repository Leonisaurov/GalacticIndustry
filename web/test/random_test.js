// Identidad de secuencias web/js/gdx/Random.js con java.util.Random (JVM) —
// node web/test/random_test.js
// La referencia (reference/random_jvm_reference.txt) se generó con
// RandomRef.java del JDK (openjdk 21) sobre 10 seeds. Regenerar con:
//   jshell RandomRef.java  o  javac RandomRef.java && java RandomRef > random_jvm_reference.txt
import { readFileSync } from "node:fs";
import { Random } from "../js/gdx/Random.js";

const lines = readFileSync(new URL("../test/reference/random_jvm_reference.txt", import.meta.url), "utf8")
  .split("\n")
  .filter(Boolean);

let checked = 0;
let failed = 0;
let currentSeed = null;
let jsRng = null;
let rows = [];

const flush = () => {
  if (currentSeed == null) return;
  jsRng = new Random(BigInt.asIntN(64, BigInt(currentSeed)));
  for (const [kind, values] of rows) {
    if (kind === "nextInt") {
      for (const v of values) {
        const got = jsRng.nextInt();
        const want = Number(v);
        if (got !== want) { console.error(`FALLO seed=${currentSeed} nextInt: ${got} != ${want}`); failed++; }
        checked++;
      }
    } else if (kind === "nextIntBound") {
      for (const v of values) {
        const got = jsRng.nextInt(777);
        const want = Number(v);
        if (got !== want) { console.error(`FALLO seed=${currentSeed} nextIntBound: ${got} != ${want}`); failed++; }
        checked++;
      }
    } else if (kind === "nextFloatBits") {
      const buf = new Float32Array(1);
      const bits = new Uint32Array(buf.buffer);
      for (const v of values) {
        const f = jsRng.nextFloat();
        buf[0] = f;
        const got = bits[0] >>> 0;
        const want = Number(v) >>> 0;
        if (got !== want) { console.error(`FALLO seed=${currentSeed} nextFloat bits`); failed++; }
        checked++;
      }
    } else if (kind === "nextLong") {
      for (const v of values) {
        const got = jsRng.nextLong();
        const want = BigInt(v);
        if (got !== want) { console.error(`FALLO seed=${currentSeed} nextLong: ${got} != ${want}`); failed++; }
        checked++;
      }
    }
  }
  currentSeed = null;
  rows = [];
};

for (const line of lines) {
  if (line.startsWith("seed ")) {
    flush();
    currentSeed = line.slice(5);
    rows = [];
    continue;
  }
  const idx = line.indexOf(":");
  rows.push([line.slice(0, idx), line.slice(idx + 1).trim().split(/\s+/)]);
}
flush();

console.log(`valores verificados contra la JVM: ${checked}`);
console.log(failed === 0 ? "IDENTIDAD BIT A BIT CONFIRMADA" : `${failed} diferencia(s)`);
process.exit(failed === 0 ? 0 : 1);
