// Round-trip del guardado v2 (SaveCodec) — node web/test/save_roundtrip_test.js
import { Upgrades } from "../js/core/Upgrades.js";
import { GameSession } from "../js/core/GameSession.js";
import { encode, decode, validate, VERSION, SaveService } from "../js/save/SaveCodec.js";
import { COMMODITY } from "../js/core/Commodity.js";
import { MODULE_DEF } from "../js/core/ModuleDef.js";
import { StationModule } from "../js/core/StationModule.js";

let fail = 0;
const ok = (name, cond) => {
  if (cond) console.log("  ok", name);
  else { console.error("FALLO:", name); fail++; }
};

console.log("== Encode básico ==");
{
  const up = new Upgrades(true);
  up.addCoins(4242);
  const s = new GameSession(up);
  s.startRun();
  const json = encode(s);
  const parsed = JSON.parse(json);
  ok("version 3", parsed.version === VERSION);
  ok("SECTOR ID", parsed.currentSector === "sol-prime");
  ok("coins del perfil", parsed.profile.coins === 4242);
  ok("asteroides serializados", Array.isArray(parsed.sector.asteroids) && parsed.sector.asteroids.length > 0);
  ok("chunks serializados", Array.isArray(parsed.sector.chunks) && parsed.sector.chunks.length > 0);
  ok("interior presente", parsed.sector.playerStation.interior != null && typeof parsed.sector.playerStation.interior.rooms === "number");
  ok("validate acepta el texto", validate(json));
}

console.log("== Round-trip completo ==");
{
  const up = new Upgrades(true);
  up.addCoins(7777);
  const ship = null;
  const s = new GameSession(up);
  s.startRun();
  s.sector.ship.fuel = 123;
  s.sector.ship.part[0] = 88; // casco
  s.sector.score = 1500;
  s.sector.elapsed = 100;
  const text = encode(s);

  const up2 = new Upgrades(true);
  const s2 = new GameSession(up2);
  const okDec = decode(text, s2);
  ok("decode ok", okDec);
  ok("monedas restauradas", s2.upgrades().coins() === 7777);
  ok("score restaurado", s2.sector.score === 1500);
  ok("elapsed restaurado", s2.sector.elapsed === 100);
  ok("combustible restaurado", s2.sector.ship.fuel === 123);
  ok("casco restaurado", s2.sector.ship.part[0] === 88);
  ok("sector restaurado", s2.currentSector.id === "sol-prime");
  ok("asteroides restaurados", s2.sector.asteroids.size > 0);
  ok("sesión activa", s2.runActive());
}

console.log("== Zoom exterior/interior (UPD-015) ==");
{
  const s = new GameSession(new Upgrades(true));
  s.startRun();
  const parsed = JSON.parse(encode(s));
  ok("zoom por defecto exterior 1", parsed.zoom?.exterior === 1);
  ok("zoom por defecto interior 1", parsed.zoom?.interior === 1);

  s.zoomExterior = 0.62;
  s.zoomInterior = 1.8;
  const s2 = new GameSession(new Upgrades(true));
  ok("decode ok (zoom)", decode(encode(s), s2));
  ok("zoom exterior restaurado", s2.zoomExterior === 0.62);
  ok("zoom interior restaurado", s2.zoomInterior === 1.8);

  const rawClamp = JSON.parse(encode(new GameSession(new Upgrades(true))));
  rawClamp.zoom = { exterior: 9, interior: 0.01 };
  const s3 = new GameSession(new Upgrades(true));
  ok("decode ok (clamp)", decode(JSON.stringify(rawClamp), s3));
  ok("zoom exterior acotado a 1.0", s3.zoomExterior === 1.0);
  ok("zoom interior acotado a 0.40", s3.zoomInterior === 0.40);

  const rawOld = JSON.parse(encode(new GameSession(new Upgrades(true))));
  delete rawOld.zoom;
  const s4 = new GameSession(new Upgrades(true));
  ok("decode ok (sin zoom)", decode(JSON.stringify(rawOld), s4));
  ok("zoom ausente → exterior 1", s4.zoomExterior === 1);
  ok("zoom ausente → interior 1", s4.zoomInterior === 1);

  // Auditoría: valores de zoom basura no deben romper la carga ni escapar
  // del clamp; cualquier no-número cae a 1/1 sin lanzar.
  for (const [nombre, valor] of [
    ["texto", "x"], ["null", null], ["objeto vacío", {}],
  ]) {
    const rawBasura = JSON.parse(encode(new GameSession(new Upgrades(true))));
    rawBasura.zoom = valor;
    const s5 = new GameSession(new Upgrades(true));
    let okBasura = false;
    try {
      okBasura = decode(JSON.stringify(rawBasura), s5);
    } catch (e) {
      okBasura = false;
    }
    ok(`decode ok (zoom basura: ${nombre})`, okBasura);
    ok(`zoom basura → exterior 1 (${nombre})`, s5.zoomExterior === 1);
    ok(`zoom basura → interior 1 (${nombre})`, s5.zoomInterior === 1);
  }
}

console.log("== Estación personal y módulos ==");
{
  const up = new Upgrades(true);
  up.addCoins(1000);
  const s = new GameSession(up);
  s.startRun();
  s.playerStation.place(-800, 600, "sol-prime");
  // construir ALMACEN via build
  const cargo = s.sector.ship.cargo;
  cargo.addExact(COMMODITY.HIERRO, 50);
  const build = s.playerStation.build(0, MODULE_DEF.STORAGE, up, cargo);
  ok("ALMACEN construido", build.ok);
  const text = encode(s);

  const s2 = new GameSession(new Upgrades(true));
  ok("decode ok", decode(text, s2));
  ok("módulo restaurado", s2.playerStation.moduleAt(0) != null && s2.playerStation.moduleAt(0).def === MODULE_DEF.STORAGE);
  ok("serviceMask restaurado", s2.playerStation.serviceMask() === 1);
}

console.log("== Invalidez de texto ==");
{
  const s = new GameSession(new Upgrades(true));
  ok("JSON roto rechazado", decode("{null", s) === false);
  ok("version 99 rechazada", decode(JSON.stringify({ version: 99 }), s) === false);
  ok("sin secciones rechazada", decode(JSON.stringify({ version: 3 }), s) === false);
  ok("texto vacío rechazado", decode("", s) === false);
}

console.log("== Naufragio legado: clase persistida (S-170, X-4) ==");
{
  const { SHIP_CLASS } = await import("../js/core/ShipClassDef.js");
  const s = new GameSession(new Upgrades(true));
  s.startRun();
  s.sector.ship.shipClass = SHIP_CLASS.EXPLORER;
  s.sector.markLegacyWreck(s.sector.ship);
  const text = encode(s);
  const parsed = JSON.parse(text);
  ok("legacyClass serializado", parsed.sector.legacyClass === SHIP_CLASS.EXPLORER.id);

  const s2 = new GameSession(new Upgrades(true));
  ok("decode ok", decode(text, s2));
  ok("clase del naufragio restaurada", s2.sector.legacyWreckClass === SHIP_CLASS.EXPLORER);

  // Retrocompatibilidad: partida vieja sin el campo cae a MINER.
  delete parsed.sector.legacyClass;
  const s3 = new GameSession(new Upgrades(true));
  ok("decode de partida vieja ok", decode(JSON.stringify(parsed), s3));
  ok("sin legacyClass cae a MINER", s3.sector.legacyWreckClass === SHIP_CLASS.MINER);
}

console.log(fail === 0 ? "TODOS LOS TESTS EN VERDE" : `${fail} prueba(s) fallida(s)`);
process.exit(fail === 0 ? 0 : 1);
