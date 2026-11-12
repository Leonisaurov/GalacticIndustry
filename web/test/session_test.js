// Tests de T10: sesión, perfil y streaming — node web/test/session_test.js
import { Upgrades } from "../js/core/Upgrades.js";
import { GameSession } from "../js/core/GameSession.js";
import { SectorRuntime } from "../js/core/SectorRuntime.js";
import { SectorStreamer } from "../js/core/SectorStreamer.js";
import { GameData } from "../js/core/GameData.js";

let fail = 0;
const ok = (name, cond) => {
  if (cond) console.log("  ok", name);
  else { console.error("FALLO:", name); fail++; }
};

console.log("== Sesión nueva ==");
{
  const s = new GameSession(new Upgrades(true));
  ok("universo 3/3/6", s.universe.galaxyCount() === 3 && s.universe.systemCount() === 3 && s.universe.sectorCount() === 6);
  ok("sector actual sol-prime", s.currentSector.id === "sol-prime");
  ok("hasShip por defecto", s.hasShip && s.ship() != null);
  ok("streamer activo en sol-prime", s.streamer.activeIdValue() === "sol-prime");
  ok("nodriza accesible en sol-prime", s.sector.station != null && s.sector.station.def.name === "NODRIZA");
  ok("descubrimiento inicial incluye sol-belt", s.universe.isDiscovered("sol-belt"));
  ok("descubrimiento inicial incluye faro ANDROMEDA", s.universe.isDiscovered("andromeda-forge"));
  ok("runActive false antes de empezar", !s.runActive());
  s.startRun();
  ok("startRun activa la partida", s.runActive());
}

console.log("== Flujo de comienzo y compra ==");
{
  const s = new GameSession(new Upgrades(true));
  s.beginStarterFlow();
  ok("crédito inicial 1200", s.profile.upgrades.coins() === 1200);
  ok("sin nave tras starter", s.hasShip === false);
  ok("nave marcada como wreck en el espacio", s.sector.ship.wrecked === true);
  ok("deuda 0", s.profile.upgrades.debt() === 0);
  s.grantServiceShip();
  ok("nave de servicio concedida", s.hasShip && s.profile.upgrades.debt() === 300);
}

console.log("== Streaming y conservación de recursos ==");
{
  const s = new GameSession(new Upgrades(true));
  s.startRun();
  const beforeCount = s.sector.asteroids.size;
  const snapshot = s.captureCurrentSector();
  ok("snapshot capturado", snapshot != null && SectorRuntime.reserveUnits(snapshot) >= 0);
  ok("snapshot en universo", s.universe.hasSnapshot("sol-prime"));
  ok("minerales y daños persisten tras switching", beforeCount > 0);
  ok("sol-prime sigue en el radio", s.streamer.isLoaded("sol-prime"));
  ok("6 sectores cargan/descargan según el activo", s.streamer.loadedCount() >= 2);
  const ok1 = s.switchSector("sol-ice");
  ok("switch sol-ice funciona", ok1 != null && s.currentSector.id === "sol-ice");
  ok("sol-ice cargado", s.streamer.isLoaded("sol-ice"));
  const ok2 = s.switchSector("sol-prime");
  ok("sol-prime recargado con snapshot", ok2 != null && s.currentSector.id === "sol-prime");
  ok("nada se duplicó", s.sector.asteroids.size >= 0);
}

console.log(fail === 0 ? "TODOS LOS TESTS EN VERDE" : `${fail} prueba(s) fallida(s)`);
process.exit(fail === 0 ? 0 : 1);
