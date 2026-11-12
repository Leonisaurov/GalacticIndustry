// Tests de T12: nave, masa y supervivencia — node web/test/ship_test.js
import { Upgrades } from "../js/core/Upgrades.js";
import { Ship } from "../js/core/Ship.js";
import { Pilot } from "../js/core/Pilot.js";
import { LifeSupport } from "../js/core/LifeSupport.js";
import { MassModel } from "../js/core/MassModel.js";
import { PART } from "../js/core/ShipConstants.js";
import { COMMODITY } from "../js/core/Commodity.js";

let fail = 0;
const ok = (name, cond) => {
  if (cond) console.log("  ok", name);
  else { console.error("FALLO:", name); fail++; }
};

console.log("== Upgrades (memoria) ==");
{
  const up = new Upgrades(true);
  ok("monedas iniciales 0", up.coins() === 0);
  up.addCoins(100);
  ok("addCoins", up.coins() === 100);
  up.setCoins(50);
  ok("setCoins", up.coins() === 50);
  ok("thrust base 260", up.thrust() === 260);
  ok("maxSpeed base 220", up.maxSpeed() === 220);
  ok("maxFuel base 160", up.maxFuel() === 160);
  ok("hull base 100", up.hull() === 100);
  ok("fuelUse 1", Math.abs(up.fuelUse() - 1) < 1e-9);
  ok("cargoCapacity 100", up.cargoCapacity() === 100);
  ok("laserLevel 0", up.laserLevel() === 0);
  ok("capacitorMax 100", up.capacitorMax() === 100);
  ok("damage 1", up.damage() === 1);
  ok("buy mejora MOTOR cuesta 50 (con 50 CR ya se puede)", up.cost(0) === 50 && up.canBuy(0) === true);
  up.addCoins(50);
  ok("canBuy con saldo", up.canBuy(0));
  ok("buy compra", up.buy(0) && up.level(0) === 1 && up.thrust() === 320);
  ok("speed 220+40", up.maxSpeed() === 260);
  up.buy(0);
  ok("nivel 2 cuesta 200", up.cost(0) === 200 && up.canBuy(0) === false);
}

console.log("== Ship.reset y factores ==");
{
  const up = new Upgrades(true);
  const ship = new Ship();
  ship.reset(up, 100, 200);
  ok("posición reset", ship.pos.x === 100 && ship.pos.y === 200);
  ok("heading 90", ship.heading === 90);
  ok("combustible lleno 160", ship.fuel === 160);
  ok("casco maxHull 100", ship.part[PART.HULL] === 100);
  ok("sistemas 100", ship.part[PART.ENGINE] === 100 && ship.part[PART.CANNON] === 100);
  ok("engineFactor 1", ship.engineFactor() === 1);
  ok("cannonFactor 1", ship.cannonFactor() === 1);
  ok("laserFactor 1", ship.laserFactor() === 1);
  ok("wingFactor 1", ship.wingFactor() === 1);
  ship.damage(PART.ENGINE, 50);
  ok("motor dañado 50", ship.part[PART.ENGINE] === 50 && ship.engineFactor() === 0.55);
  ship.damage(PART.WING_LEFT, 100);
  ok("ala izq destruida → wingFactor 0.5", ship.wingFactor() === 0.5);
  ok("wingBalance +1 (falta izquierda)", ship.wingBalance() === 1);
  ship.repair(PART.ENGINE);
  ok("motor reparado", ship.part[PART.ENGINE] === 100);
}

console.log("== Ship.update (giro/acelera) ==");
{
  const up = new Upgrades(true);
  const ship = new Ship();
  ship.reset(up, 0, 0);
  const c = { turn: 1, aiming: false, aimDeg: 0, thrust: 1, fire: false };
  ship.update(0.1, up, c);
  ok("gira con turn=1", Math.abs(ship.heading - 112) < 0.01); // 90 + 220*1*1*0.1
  ok("acelera", ship.vel.len() > 0);
  ok("thrust activo", ship.thrusting);
  ok("consume combustible", ship.fuel < 160);
  ok("apunta al joystick", (() => {
    const s2 = new Ship();
    s2.reset(up, 0, 0);
    s2.update(0.5, up, { turn: 0, aiming: true, aimDeg: 0, thrust: 0, fire: false });
    return Math.abs(s2.heading - 0) < 90; // giró hacia 0° (esta a -90 inicialmente → avanza hacia 0)
  })());
}

console.log("== Pilot / LifeSupport ==");
{
  const p = new Pilot();
  ok("pilot 100/100 OK", p.health === 100 && p.status === "OK" && p.alive());
  ok("o2AlertLevel 0", p.o2AlertLevel() === 0);
  const ls = new LifeSupport();
  const ship = new Ship();
  const up = new Upgrades(true);
  ship.reset(up, 0, 0);
  const pilot = new Pilot();
  pilot.oxygen = 100;
  ls.update(pilot, ship, 60); // 1 minuto
  ok("O2 baja con el tiempo", pilot.oxygen < 100);
  const s = pilot.serialize();
  ok("serialize pilot", s.startsWith("pilot 100 100 "));
  const p2 = new Pilot();
  ok("restore pilot", p2.restore(s) && p2.alive() && p2.oxygen === pilot.oxygen);
  const l2 = new LifeSupport();
  ok("restore life", l2.restore(ls.serialize()) && Math.abs(l2.leak - ls.leak) < 1e-6);
}

console.log("== MassModel ==");
{
  const up = new Upgrades(true);
  const ship = new Ship();
  ship.reset(up, 0, 0);
  ok("carga 0 → factores 1", MassModel.accelerationFactor(ship.cargo) === 1 && MassModel.speedFactor(ship.cargo) === 1);
  ship.cargo.add(COMMODITY.SILICATO, 100); // llena 100 UM
  ok("carga 1 → accel 0.75", Math.abs(MassModel.accelerationFactor(ship.cargo) - 0.75) < 1e-6);
  ok("carga 1 → fuel 1.35", Math.abs(MassModel.fuelFactor(ship.cargo) - 1.35) < 1e-6);
}

console.log(fail === 0 ? "TODOS LOS TESTS EN VERDE" : `${fail} prueba(s) fallida(s)`);
process.exit(fail === 0 ? 0 : 1);
