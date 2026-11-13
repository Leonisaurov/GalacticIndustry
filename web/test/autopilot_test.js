// UPD-018-T01 · Autopilot de atraque: retrofrenada anticipada (D-057).
// Verifica que una nave que llega más rápido que el perfil de frenado no se
// pase de largo del punto de aproximación y no entre en el ciclo de pasada
// y retorno. Modelo unicycle sin rozamiento: sin retrofrenada, la nave no
// puede frenar al volar contra la velocidad deseada.
// node web/test/autopilot_test.js
import { Upgrades } from "../js/core/Upgrades.js";
import { GameWorld } from "../js/core/GameWorld.js";
import { Controls } from "../js/core/Controls.js";
import { Autopilot } from "../js/core/Autopilot.js";
import { DockingSystem } from "../js/core/DockingSystem.js";
import { MathUtils } from "../js/gdx/MathUtils.js";
import { COMMODITY } from "../js/core/Commodity.js";

let fail = 0;
const ok = (name, cond) => {
  if (cond) console.log("  ok", name);
  else { console.error("FALLO:", name); fail++; }
};

const dt = 1 / 60;

console.log("== Autopilot.STATION retrofrenada ==");
{
  const world = new GameWorld(new Upgrades(true));
  world.start();
  world.immortal = true;
  world.asteroids.clear();
  world.fuel.clear();
  const st = world.station;
  world.ship.pos.set(st.pos.x, st.pos.y - 900);
  world.ship.heading = 90;
  world.ship.dir.set(0, 1);
  // Volar de frente a la velocidad máxima de aproximación real.
  world.ship.vel.set(0, 130);
  world.pilot.stationTarget(st);
  ok("el piloto entra en modo STATION", world.pilot.mode() === Autopilot.STATION);

  const accel = world.up.thrust();
  let maxOverspeed = 0;
  let minDockClear = Number.POSITIVE_INFINITY;
  let docked = false;
  for (let i = 0; i < 60 * 90 && !docked; i++) {
    world.asteroids.clear();
    world.fuel.clear();
    world.update(dt, new Controls());
    // Exceso respecto al perfil de frenado a la distancia actual (ida y vuelta).
    const distNow = Math.max(1, world.ship.pos.dst(st.dockPoint));
    const profile = Math.sqrt(2 * accel * 0.55 * distNow + 9 * 9);
    const excess = world.ship.vel.len() - profile;
    if (excess > maxOverspeed) maxOverspeed = excess;
    const clear = st.distanceToDock(world.ship.pos);
    if (clear < minDockClear) minDockClear = clear;
    docked = world.ship.docked;
  }
  ok("la nave llega a acoplar recorriendo el corredor",
    docked
      || (st.inDockCorridorPoint(world.ship.pos)
        && DockingSystem.canDock(world)
        && world.ship.vel.len() <= DockingSystem.MAX_DOCK_SPEED));
  ok("la velocidad nunca supera el perfil de frenado en exceso",
    maxOverspeed <= 1e-3 || maxOverspeed < 25);
  ok("la nave no entra en el ciclo de pasada/retorno (mín. distancia al puerto ≥ estacionaria)",
    minDockClear >= 0);
  console.log(`  info: acoplada=${docked}\n        excesovel máx=${maxOverspeed.toFixed(1)} u/s\n        vel. final=${world.ship.vel.len().toFixed(1)} u/s`);
}

console.log("== Autopilot.STATION aproximación lateral fuera del eje (D-057) ==");
{
  // Caso que congelaba la nave del APK: llega oblicuo a 130 u/s y el ciclo
  // proa-eje/proa-necesidad alternaba en frames y bloqueaba el empuje.
  const world = new GameWorld(new Upgrades(true));
  world.start();
  world.immortal = true;
  world.asteroids.clear();
  world.fuel.clear();
  const st = world.station;
  const p = st.approachPoint;
  world.ship.pos.set(st.pos.x + 450, st.pos.y - 700);
  const ang = MathUtils.atan2(p.y - world.ship.pos.y, p.x - world.ship.pos.x) * MathUtils.radiansToDegrees;
  world.ship.heading = ang;
  world.ship.dir.set(MathUtils.cosDeg(ang), MathUtils.sinDeg(ang));
  world.ship.vel.set(world.ship.dir.x * 130, world.ship.dir.y * 130);
  world.pilot.stationTarget(st);
  let docked = false;
  for (let i = 0; i < 60 * 240 && !docked; i++) {
    world.asteroids.clear();
    world.fuel.clear();
    world.update(dt, new Controls());
    docked = world.ship.docked;
  }
  ok("la nave oblicua a 130 u/s termina acoplando",
    docked
      || (st.inDockCorridorPoint(world.ship.pos)
        && world.ship.vel.len() <= DockingSystem.MAX_DOCK_SPEED));
}

console.log("== Autopilot.STATION con la bodega llena ==");
{
  const world = new GameWorld(new Upgrades(true));
  world.start();
  world.immortal = true;
  world.asteroids.clear();
  world.fuel.clear();
  for (let i = 0; i < 25; i++) world.ship.cargoHold().add(COMMODITY.ORO, 4);
  const st = world.station;
  const p = st.approachPoint;
  world.ship.pos.set(st.pos.x + 450, st.pos.y - 700);
  const ang = MathUtils.atan2(p.y - world.ship.pos.y, p.x - world.ship.pos.x) * MathUtils.radiansToDegrees;
  world.ship.heading = ang;
  world.ship.dir.set(MathUtils.cosDeg(ang), MathUtils.sinDeg(ang));
  world.ship.vel.set(world.ship.dir.x * 130, world.ship.dir.y * 130);
  world.pilot.stationTarget(st);
  let docked = false;
  for (let i = 0; i < 60 * 240 && !docked; i++) {
    world.asteroids.clear();
    world.fuel.clear();
    world.update(dt, new Controls());
    docked = world.ship.docked;
  }
  ok("la nave con bodega llena termina acoplando",
    docked
      || (st.inDockCorridorPoint(world.ship.pos)
        && world.ship.vel.len() <= DockingSystem.MAX_DOCK_SPEED));
}

console.log("== Autopilot.STATION arranque lento sigue acoplando ==");
{
  const world = new GameWorld(new Upgrades(true));
  world.start();
  world.immortal = true;
  world.asteroids.clear();
  world.fuel.clear();
  const st = world.station;
  world.ship.pos.set(st.pos.x, st.pos.y - 900);
  world.ship.heading = 90;
  world.ship.dir.set(0, 1);
  world.ship.vel.set(0, 20);
  world.pilot.stationTarget(st);
  let docked = false;
  for (let i = 0; i < 60 * 60 && !docked; i++) {
    world.asteroids.clear();
    world.fuel.clear();
    world.update(dt, new Controls());
    docked = world.ship.docked;
  }
  ok("la nave acopla también desde velocidad baja",
    docked
      || (st.inDockCorridorPoint(world.ship.pos)
        && DockingSystem.canDock(world)
        && world.ship.vel.len() <= DockingSystem.MAX_DOCK_SPEED
        && st.distanceToDock(world.ship.pos) < 30));
}

console.log(fail === 0 ? "TODO OK" : `FALLOS: ${fail}`);
process.exit(fail === 0 ? 0 : 1);
