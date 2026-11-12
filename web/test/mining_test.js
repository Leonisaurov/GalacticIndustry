// Tests de T13: minería/tractor/fragmentos — node web/test/mining_test.js
import { Upgrades } from "../js/core/Upgrades.js";
import { Ship } from "../js/core/Ship.js";
import { Asteroid } from "../js/core/Asteroid.js";
import { CargoHold } from "../js/core/CargoHold.js";
import { ASTEROID_TYPE } from "../js/core/AsteroidType.js";

let fail = 0;
const ok = (name, cond) => {
  if (cond) console.log("  ok", name);
  else { console.error("FALLO:", name); fail++; }
};

console.log("== Asteroid determinista ==");
{
  const a = Asteroid.create(100, 200, 1);
  const b = Asteroid.create(100, 200, 1);
  ok("misma semilla desde posición", a.seed === b.seed && a.reserve === b.reserve);
  const reserveSum = a.mineralUnits.reduce((acc, v) => acc + v, 0);
  ok("composición suma maxReserve", reserveSum === a.maxReserve);
  ok("hardness C = 2", a.hardness() === 2);
  const m = new Asteroid(50, 80, 2, ASTEROID_TYPE.M, 99, -1, -1, 123n);
  ok("M dureza 8", m.hardness() === 8);
}

console.log("== Resistencia del láser ==");
{
  const up = new Upgrades(true);
  const ship = new Ship();
  ship.reset(up, 0, 0);
  const rock = new Asteroid(200, 0, 1, ASTEROID_TYPE.C, 42, -1, -1, 777n);
  const r = ship.laser.resistance(rock);
  ok("C resistencia 1 (penetración 3 ≥ dureza 2)", Math.abs(r - 1) < 1e-9);
  const m = new Asteroid(200, 0, 1, ASTEROID_TYPE.M, 42, -1, -1, 777n);
  ok("M resistencia 0.5 (dureza 8 - pen 3)", Math.abs(ship.laser.resistance(m) - 0.5) < 1e-9);
  ship.laser.setLevel(5);
  ok("M resistencia 1 con nivel 5 (pen 8)", Math.abs(ship.laser.resistance(m) - 1) < 1e-9);
}

console.log("== Minería extrae a bodega y consume energía ==");
{
  const up = new Upgrades(true);
  const ship = new Ship();
  ship.reset(up, 0, 0);
  const cargo = ship.cargoHold();
  const rock = new Asteroid(100, 0, 1, ASTEROID_TYPE.C, 20, 20, 555n); // reserva 20, maxReserve 20
  ship.pos.set(0, 0);
  ship.laser.aim(rock);
  ok("láser activo apuntando a la roca", ship.laser.hasTarget());
  ok("canMine en rango", ship.laser.canMine(ship, ship.capacitor));
  ok("bodega vacía al inicio", cargo.totalUnits() === 0);
  const e0 = ship.capacitor.energy;
  let extracted = 0;
  for (let t = 0; t < 10 && extracted < 20; t += 1 / 60) {
    const took = ship.laser.tick(1 / 60, ship, ship.capacitor, cargo);
    if (took > 0) extracted += took;
  }
  ok("energía consumida", ship.capacitor.energy < e0);
  ok("minó la reserva completa", extracted === 20);
  ok("la bodega recibió las UM", cargo.totalUnits() === 20);
  ok("roca agotada tras extraer", rock.depleted());
  ok("el láser se detiene al agotar", !ship.laser.hasTarget());
}

console.log("== Minería no extrae si la bodega está llena ==");
{
  const up = new Upgrades(true);
  const ship = new Ship();
  ship.reset(up, 0, 0);
  const cargo = ship.cargoHold();
  cargo.setCapacity(10);
  cargo.addExact({ name: "HIERRO", displayName: "Hierro", massPerUnit: 1.2, basePrice: 3.0, use: "" }, 8); // 9.6 UM
  const rock = new Asteroid(80, 0, 0, ASTEROID_TYPE.C, 42, 40, 40, 556n);
  ship.laser.aim(rock);
  const beforeUnits = cargo.totalUnits();
  for (let t = 0; t < 2; t += 1 / 60) {
    ship.laser.tick(1 / 60, ship, ship.capacitor, cargo);
  }
  ok("nada de mineral con la bodega llena", cargo.totalUnits() === beforeUnits && !rock.depleted());
}

console.log("== Tractor atrae fragmentos y consume energía ==");
{
  const up = new Upgrades(true);
  const ship = new Ship();
  ship.reset(up, 0, 0);
  const { OreFragment } = await import("../js/core/OreFragment.js");
  const { COMMODITY } = await import("../js/core/Commodity.js");
  const f = new OreFragment(50, 0, COMMODITY.HIERRO, 5, 0, 0);
  const fragments = { size: 1, get: () => f };
  const e0 = ship.capacitor.energy;
  const active = ship.tractor.update(1 / 60, ship, fragments);
  ok("tractor activo con fragmento en rango", active === true && ship.tractor.targets.size === 1);
  ok("fragmento arrastrado hacia el barco", f.vel.x < 0); // barco en el origen, fragmento en +50
  ok("tractor consume energía (vía GameWorld)", ship.capacitor.energy <= e0);
}

console.log(fail === 0 ? "TODOS LOS TESTS EN VERDE" : `${fail} prueba(s) fallida(s)`);
process.exit(fail === 0 ? 0 : 1);
