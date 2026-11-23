// S-167: valores límite del guardado (D-050) — JSON hostil se rechaza, no lanza.
// Paridad con Java (SaveCodec catch RuntimeException → INVALID).
// node web/test/save_limits_test.js
import { Upgrades } from "../js/core/Upgrades.js";
import { GameSession } from "../js/core/GameSession.js";
import { encode, decode, validate } from "../js/save/SaveCodec.js";

let fail = 0;
const ok = (name, cond) => {
  if (cond) console.log("  ok", name);
  else { console.error("FALLO:", name); fail++; }
};
const INT32_MAX = 2147483647;

const up = new Upgrades(true);
up.addCoins(4242);
const s = new GameSession(up);
s.startRun();
const base = encode(s);
ok("guardado base válido", validate(base));

const patched = (mutate) => {
  const parsed = JSON.parse(base);
  mutate(parsed);
  return JSON.stringify(parsed);
};

console.log("== validate no lanza con JSON hostil: devuelve false ==");
ok("texto vacío", validate("") === false && validate(null) === false);
ok("no-json", validate("esto no es json") === false);
ok("array raíz", validate("[1,2]") === false);
ok("versión absurda", validate(patched((p) => { p.version = 1e999; })) === false);

console.log("== claves de chunk fuera del rango exacto se rechazan ==");
ok("chunk no numérico", validate(patched((p) => { p.sector.chunks = ["hola"]; })) === false);
ok("chunk Infinity (1e999)", validate(patched((p) => { p.sector.chunks = ["1e999"]; })) === false);
ok("chunk > 2^53 (impreciso)", validate(patched((p) => { p.sector.chunks = ["9007199254740993"]; })) === false);

console.log("== campos de asteroide no finitos se rechazan ==");
ok("hp \"abc\" (NaN)", validate(patched((p) => { p.sector.asteroids[0].hp = "abc"; })) === false);
ok("hp Infinity", validate(patched((p) => { p.sector.asteroids[0].hp = "1e999"; })) === false);
ok("x \"hola\"", validate(patched((p) => { p.sector.asteroids[0].x = "hola"; })) === false);

console.log("== coins fuera de int32 se clampa (paridad Java d2i) ==");
{
  const up2 = new Upgrades(true);
  const s2 = new GameSession(up2);
  const huge = patched((p) => { p.profile.coins = 99999999999999; });
  ok("decode ok con coins gigantes", decode(huge, s2) === true);
  ok("coins clamped a 2^31-1", s2.upgrades().coins() === INT32_MAX);
  const neg = patched((p) => { p.profile.coins = -5000000000; });
  const s3 = new GameSession(new Upgrades(true));
  decode(neg, s3);
  ok("coins negativo clamped a 0", s3.upgrades().coins() === 0);
}

console.log("== un save normal sigue intacto ==");
{
  const s2 = new GameSession(new Upgrades(true));
  decode(base, s2);
  ok("coins reales", s2.upgrades().coins() === 4242);
  ok("asteroides", s2.sector.asteroids.size > 0);
  ok("runActive", s2.runActive());
}

console.log(fail === 0 ? "TODOS LOS TESTS EN VERDE" : `${fail} prueba(s) fallida(s)`);
process.exit(fail === 0 ? 0 : 1);
