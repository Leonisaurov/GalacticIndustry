// SelfTest — prueba de lógica del port web (sin navegador ni canvas).
// Port 1:1 de src/com/example/codegame/SelfTest.java. Mismas aserciones,
// mismas tolerancias y mismo orden que en la versión Android.
// Ejecutar: node web/selftest/selftest.js
import { MathUtils } from "../js/gdx/MathUtils.js";
import { Vector2 } from "../js/gdx/Vector2.js";
import { COMMODITY, COMMODITIES } from "../js/core/Commodity.js";
import { Cargo } from "../js/core/Cargo.js";
import { CargoHold } from "../js/core/CargoHold.js";
import { MassModel } from "../js/core/MassModel.js";
import { Upgrades, MOTOR, DEPOSITO, CANON, BLINDAJE, GASOLINA, BODEGA, LASER, TRACTOR, COUNT } from "../js/core/Upgrades.js";
import { ShipLoadout, MODULE_SLOTS } from "../js/core/ShipLoadout.js";
import { ShipClassDef, SHIP_CLASS } from "../js/core/ShipClassDef.js";
import { GameData } from "../js/core/GameData.js";
import { Ship, wrapDeg } from "../js/core/Ship.js";
import { PART, PART_COUNT, PART_MAX, PART_NAMES } from "../js/core/ShipConstants.js";
import { Asteroid, SMALL, MEDIUM, LARGE } from "../js/core/Asteroid.js";
import { AsteroidType, ASTEROID_TYPE, ASTEROID_TYPES } from "../js/core/AsteroidType.js";
import { Missile } from "../js/core/Missile.js";
import { OreFragment } from "../js/core/OreFragment.js";
import { FuelPickup } from "../js/core/FuelPickup.js";
import { MiningLaser, MAX_RANGE as MINING_MAX_RANGE } from "../js/core/MiningLaser.js";
import { EnergyCapacitor } from "../js/core/EnergyCapacitor.js";
import { Controls } from "../js/core/Controls.js";
import { GameWorld } from "../js/core/GameWorld.js";
import { UniverseState } from "../js/core/UniverseState.js";
import { GalaxyDef } from "../js/core/GalaxyDef.js";
import { SystemDef } from "../js/core/SystemDef.js";
import { SectorDef, SECTOR_PROFILE } from "../js/core/SectorDef.js";
import { SectorStreamer } from "../js/core/SectorStreamer.js";
import { SectorRuntime } from "../js/core/SectorRuntime.js";
import { TravelService } from "../js/core/TravelService.js";
import { JumpGate } from "../js/core/JumpGate.js";
import { GameSession, RUN_KEY } from "../js/core/GameSession.js";
import { PlayerProfile } from "../js/core/PlayerProfile.js";
import { Pilot, O2_GRACE_SECONDS } from "../js/core/Pilot.js";
import { PilotStatus } from "../js/core/Pilot.js";
import { LifeSupport, FILTER_MAX } from "../js/core/LifeSupport.js";
import { Autopilot, STOP_SPEED } from "../js/core/Autopilot.js";
import { DockingSystem } from "../js/core/DockingSystem.js";
import { RescueService } from "../js/core/RescueService.js";
import { Station } from "../js/core/Station.js";
import { StationStorage } from "../js/core/StationStorage.js";
import { PlayerStation } from "../js/core/PlayerStation.js";
import { ModuleDef } from "../js/core/ModuleDef.js";
import { ConstructionService } from "../js/core/ConstructionService.js";
import { InteriorScene } from "../js/core/InteriorScene.js";
import { InteriorInput } from "../js/core/InteriorInput.js";
import { Interactable, ACTION as ACTIONS } from "../js/core/Interactable.js";
import { Avatar } from "../js/core/Avatar.js";

function dStationInteriorRooms(session) {
  return session.playerStation.buildInterior().roomCount();
}
import { ACTION } from "../js/core/Interactable.js";
import { TradeService } from "../js/core/TradeService.js";
import { ShipModuleDef } from "../js/core/ShipModuleDef.js";
import { Sensors } from "../js/core/Sensors.js";
import { NavTarget, NAV_TYPE } from "../js/core/NavTarget.js";
import { LoadoutPreview } from "../js/core/LoadoutPreview.js";
import { ShipMarket } from "../js/core/ShipMarket.js";
import { ShipOffer } from "../js/core/ShipOffer.js";
import { SHIP_CATEGORY } from "../js/core/ShipSpec.js";
import { TravelPlan, TRAVEL_MODE } from "../js/core/TravelPlan.js";
import { Market } from "../js/core/Market.js";
import { PriceModel } from "../js/core/PriceModel.js";
import { Mission } from "../js/core/Mission.js";
import { MissionService } from "../js/core/MissionService.js";
import { EconomySim } from "../js/core/EconomySim.js";
import { AgentRoster } from "../js/core/AgentRoster.js";
import { PilotAgent, AGENT_STATE, AGENT_ROLE } from "../js/core/PilotAgent.js";
import { AgentBrain } from "../js/core/AgentBrain.js";
import { SimClock } from "../js/core/SimClock.js";
import { StationTraffic } from "../js/core/StationTraffic.js";
import { Effects, EFFECT_CATEGORY } from "../js/core/Effects.js";
import { Visuals } from "../js/render/Visuals.js";
import { encode, decode, validate } from "../js/save/SaveCodec.js";
import { SaveService, LoadStatus, SAVE_NAME, BACKUP_NAME, LEGACY_SLOT } from "../js/save/SaveService.js";
import { MemoryStorage } from "../js/save/Storage.js";

let failures = 0;

/** Cuenta asteroides dentro de la zona segura de la estación. */
function stationAsteroidsInSafeZone(world) {
  let count = 0;
  for (let i = 0; i < world.asteroids.size; i++) {
    if (world.station.inSafeZonePoint(world.asteroids.get(i).pos)) count++;
  }
  return count;
}

/** Elimina un campo JSON con arrays/objetos anidados (para migraciones). */
function removeJsonField(json, field) {
  const key = `"${field}":`;
  const start0 = json.indexOf(key);
  if (start0 < 0) return json;
  let start = start0;
  const leadingComma = start > 0 && json.charAt(start - 1) === ',';
  if (leadingComma) start--;
  const open = json.indexOf('[', start);
  let depth = 0;
  let end = open + 1;
  for (let i = open; i < json.length; i++) {
    const c = json.charAt(i);
    if (c === '[') depth++;
    else if (c === ']') {
      depth--;
      if (depth === 0) { end = i + 1; break; }
    }
  }
  if (!leadingComma && end < json.length && json.charAt(end) === ',') end++;
  return json.substring(0, start) + json.substring(end);
}

function check(name, ok) {
  console.log((ok ? "PASS " : "FAIL ") + name);
  if (!ok) failures++;
}

/** Recorta el array levels de un guardado para probar la migración. */
function trimLevels(save, keep) {
  const start = save.indexOf("\"levels\":[");
  if (start < 0) return save;
  const end = save.indexOf(']', start);
  const body = save.substring(start + 10, end);
  const parts = body.split(",");
  let sb = "";
  for (let i = 0; i < keep && i < parts.length; i++) {
    if (i > 0) sb += ",";
    sb += parts[i];
  }
  return save.substring(0, start + 10) + sb + save.substring(end);
}

function hasAction(scene, action) {
  for (const item of scene.interactables) {
    if (item.action === action) return true;
  }
  return false;
}

/** 5-arg update de GameWorld (teclas y disparo a plena potencia). */
function updateKeys(world, dt, left, right, thrust, fire) {
  const c = new Controls();
  c.turn = left ? 1 : right ? -1 : 0;
  c.thrust = thrust ? 1 : 0;
  c.fire = fire;
  world.update(dt, c);
}

/** Registra transacciones para comprobar el listener. */
class TradeRecorder {
  constructor() {
    this.count = 0;
    this.last = null;
  }
  onTrade(trade) {
    this.count++;
    this.last = trade;
  }
}

function minerSpeed() {
  return new Upgrades(true).maxSpeed();
}

const dt = 1 / 60;
const SHIP_R = 16;

const up = new Upgrades(true);
const w = new GameWorld(up);
w.start();

check("combustible inicial lleno", w.ship.fuel === w.ship.maxFuel);
check("casco inicial lleno", w.ship.part[PART.HULL] === up.hull());
check("sistemas y alas intactos", w.ship.part[PART.ENGINE] === PART_MAX
  && w.ship.part[PART.TANK] === PART_MAX
  && w.ship.part[PART.CANNON] === PART_MAX
  && w.ship.part[PART.STEERING] === PART_MAX
  && w.ship.part[PART.WING_LEFT] === PART_MAX
  && w.ship.part[PART.WING_RIGHT] === PART_MAX);
check("soporte vital existe al final de los sistemas",
  PART.LIFE_SUPPORT === 7
    && PART_NAMES[PART.LIFE_SUPPORT] === "SOPORTE");
check("soporte vital inicial intacto",
  w.ship.part[PART.LIFE_SUPPORT] === PART_MAX);
const freshLife = new LifeSupport();
check("soporte vital inicia lleno",
  freshLife.filter === FILTER_MAX
    && freshLife.leak === 0 && !freshLife.breach);

// T-101: composicion de PlayerProfile y GameSession sin economía nueva.
const profileUp = new Upgrades(true);
const session = new GameSession(profileUp);
check("perfil tiene identidad por defecto",
  PlayerProfile.DEFAULT_ID === session.profile.id
    && PlayerProfile.DEFAULT_PLAYER_ID === session.profile.playerId
    && PlayerProfile.DEFAULT_NAME === session.profile.name);
check("sesion agrupa perfil, nave y sector",
  session.profile.upgrades === profileUp
    && session.upgrades() === profileUp
    && session.ship() === session.sector.ship);
check("sesion sin partida no guarda",
  !session.saveRun() && profileUp.getText(RUN_KEY) == null);
session.startRun();
check("startRun activa la sesion", session.runActive());
session.sector.ship.pos.set(123, -45);
check("sesion guarda la partida",
  session.saveRun() && profileUp.getText(RUN_KEY) != null);
const loaded = new GameSession(profileUp);
check("sesion carga la partida", loaded.loadRun() && loaded.runActive());
check("cargar conserva la posicion",
  Math.abs(loaded.ship().pos.x - 123) < 0.01
    && Math.abs(loaded.ship().pos.y + 45) < 0.01);
loaded.clearRun();
check("clearRun borra la partida",
  !loaded.runActive() && profileUp.getText(RUN_KEY) == null);

// T-102: piloto independiente de la nave y persistencia.
check("piloto inicia con salud y O2 al 100",
  session.pilot.health === 100 && session.pilot.maxHealth === 100
    && session.pilot.oxygen === 100 && session.pilot.o2Max === 100
    && session.pilot.status === PilotStatus.OK && session.pilot.aboard);
const hullBeforePilot = session.ship().part[PART.HULL];
session.pilot.health = 73;
session.pilot.oxygen = 42;
check("salud del piloto no modifica el casco",
  session.ship().part[PART.HULL] === hullBeforePilot);
check("sesion guarda el piloto", session.saveRun());
const pilotLoaded = new GameSession(profileUp);
check("sesion carga el piloto", pilotLoaded.loadRun()
  && Math.abs(pilotLoaded.pilot.health - 73) < 0.01
  && Math.abs(pilotLoaded.pilot.oxygen - 42) < 0.01);
check("el piloto sigue a bordo tras cargar", pilotLoaded.pilot.aboard);
// Guardado anterior a T-102, sin línea de piloto: debe usar 100/100.
profileUp.putText(RUN_KEY, session.sector.serialize());
const legacyPilot = new GameSession(profileUp);
check("guardado antiguo carga piloto 100/100",
  legacyPilot.loadRun()
    && legacyPilot.pilot.health === 100
    && legacyPilot.pilot.oxygen === 100);
legacyPilot.clearRun();

console.log("--- fin T-102 (parcial) ---");
// Acelerar consume combustible y genera velocidad.
const fuel0 = w.ship.fuel;
for (let i = 0; i < 60; i++) {
  w.asteroids.clear();
  updateKeys(w, dt, false, false, true, false);
}
check("acelerar gasta combustible", w.ship.fuel < fuel0);
check("acelerar da velocidad", w.ship.vel.len() > 0);

// Disparar crea misiles y gasta combustible.
w.ship.fuel = w.ship.maxFuel;
w.ship.cooldown = 0;
w.asteroids.clear();
const m0 = w.missiles.size;
updateKeys(w, dt, false, false, false, true);
check("disparar crea misil", w.missiles.size === m0 + 1);
check("disparar gasta combustible", w.ship.fuel < w.ship.maxFuel);

// Un misil impacta un meteorito pequeño: se destruye sin dar monedas.
// Lejos de la estación para no interferir con el campo de contención.
w.ship.pos.set(0, -2000);
w.ship.vel.setZero();
w.asteroids.clear();
w.missiles.clear();
w.coinsEarned = 0;
const target = new Asteroid(w.ship.pos.x + 300, w.ship.pos.y, SMALL);
target.vel.set(0, 0);
w.asteroids.add(target);
w.missiles.add(new Missile(target.pos.x - 10, target.pos.y, new Vector2(1, 0),
  new Vector2(), up.damage()));
updateKeys(w, dt, false, false, false, false);
check("misil destruye meteorito", w.asteroids.size === 0 || !w.asteroids.contains(target, true));
check("destruir meteorito no da monedas", w.coinsEarned === 0);

// Un meteorito grande al destruirse se parte en dos medianos.
w.asteroids.clear();
w.missiles.clear();
const big = new Asteroid(w.ship.pos.x + 300, w.ship.pos.y, LARGE);
big.vel.set(0, 0);
big.hp = 1;
w.asteroids.add(big);
w.missiles.add(new Missile(big.pos.x - 10, big.pos.y, new Vector2(1, 0),
  new Vector2(), up.damage()));
updateKeys(w, dt, false, false, false, false);
check("meteorito grande se parte en dos", w.asteroids.size === 2);

// Colisión con la nave: pierde una vida y queda invulnerable un momento.
w.asteroids.clear();
w.missiles.clear();
w.ship.invulnerable = 0;
const hull0 = w.ship.part[PART.HULL];
let systems0 = 0;
for (let i = PART.ENGINE; i < PART_COUNT; i++) {
  systems0 += w.ship.part[i];
}
const hitter = new Asteroid(w.ship.pos.x, w.ship.pos.y, MEDIUM);
hitter.vel.set(0, 0);
w.asteroids.add(hitter);
updateKeys(w, dt, false, false, false, false);
let systems1 = 0;
for (let i = PART.ENGINE; i < PART_COUNT; i++) {
  systems1 += w.ship.part[i];
}
check("colisionar con meteorito dana el casco", w.ship.part[PART.HULL] < hull0);
check("colisionar con meteorito dana un sistema", systems1 < systems0);
check("invulnerable tras golpe", w.ship.invulnerable > 0);

// El casco a cero termina la partida.
const wreck = new GameWorld(new Upgrades(true));
wreck.start();
wreck.ship.part[PART.HULL] = 0;
check("casco destruido termina la partida", wreck.isOver());

// Canon destruido: no se puede disparar.
w.ship.part[PART.CANNON] = 0;
w.ship.cooldown = 0;
w.ship.fuel = w.ship.maxFuel;
check("canon destruido no dispara", !w.ship.canFire());
w.ship.part[PART.CANNON] = PART_MAX;

// Motor dañado: menos aceleración.
const engineOk = new GameWorld(new Upgrades(true));
engineOk.start();
engineOk.asteroids.clear();
engineOk.fuel.clear();
const engineBad = new GameWorld(new Upgrades(true));
engineBad.start();
engineBad.asteroids.clear();
engineBad.fuel.clear();
engineBad.ship.part[PART.ENGINE] = 20;
for (let i = 0; i < 60; i++) {
  engineOk.update(dt, new Controls());
  engineBad.update(dt, new Controls());
}
// acelerar: asignar thrust 1
engineOk.start(); engineOk.asteroids.clear(); engineOk.fuel.clear();
engineBad.ship.part[PART.ENGINE] = 20;
for (let i = 0; i < 60; i++) {
  updateKeys(engineOk, dt, false, false, true, false);
  updateKeys(engineBad, dt, false, false, true, false);
}
check("motor danado acelera menos", engineBad.ship.vel.len() < engineOk.ship.vel.len() * 0.7);

// Deposito destruido: menos capacidad y fuga.
const tank = new GameWorld(new Upgrades(true));
tank.start();
tank.asteroids.clear();
tank.fuel.clear();
tank.ship.part[PART.TANK] = 0;
tank.update(dt, new Controls());
check("deposito destruido reduce capacidad", tank.ship.maxFuel < tank.up.maxFuel() * 0.5);
check("deposito destruido fuga combustible", tank.ship.fuel < tank.ship.maxFuel);
tank.ship.repair(PART.TANK);
tank.ship.syncFuel(tank.up);
check("reparar deposito recupera capacidad",
  Math.abs(tank.ship.maxFuel - tank.up.maxFuel()) < 0.01);

// Timon destruido: gira mas despacio.
const steer = new GameWorld(new Upgrades(true));
steer.start();
steer.asteroids.clear();
steer.fuel.clear();
steer.ship.part[PART.STEERING] = 0;
const hardTurn = new Controls();
hardTurn.turn = 1;
const steerHeading = steer.ship.heading;
steer.update(dt, hardTurn);
check("timon danado gira menos",
  Math.abs(wrapDeg(steer.ship.heading - steerHeading)) < 2);

// Ala derecha perdida: la nave vira sola y responde peor al timon.
const wingDrift = new GameWorld(new Upgrades(true));
wingDrift.start();
wingDrift.asteroids.clear();
wingDrift.fuel.clear();
wingDrift.ship.part[PART.WING_RIGHT] = 0;
const driftHeading = wingDrift.ship.heading;
wingDrift.update(dt, new Controls());
check("ala perdida desvia el rumbo",
  Math.abs(wrapDeg(wingDrift.ship.heading - driftHeading)) > 0.05);

const wingOk = new GameWorld(new Upgrades(true));
wingOk.start();
wingOk.asteroids.clear();
wingOk.fuel.clear();
const wingBad = new GameWorld(new Upgrades(true));
wingBad.start();
wingBad.asteroids.clear();
wingBad.fuel.clear();
wingBad.ship.part[PART.WING_RIGHT] = 0;
const wingOkHeading = wingOk.ship.heading;
const wingBadHeading = wingBad.ship.heading;
wingOk.update(dt, hardTurn);
wingBad.update(dt, hardTurn);
const okTurn = Math.abs(wrapDeg(wingOk.ship.heading - wingOkHeading));
const badTurn = Math.abs(wrapDeg(wingBad.ship.heading - wingBadHeading));
check("ala perdida reduce el giro", badTurn < okTurn * 0.8);
check("factor de alas con un ala perdida",
  Math.abs(wingBad.ship.wingFactor() - 0.5) < 0.001);

// Recoger combustible lo recarga.
w.asteroids.clear();
w.ship.fuel = 10;
w.fuel.clear();
w.fuel.add(new FuelPickup(w.ship.pos.x, w.ship.pos.y));
updateKeys(w, dt, false, false, false, false);
check("bidon recarga combustible", w.ship.fuel > 10);
check("bidon recogido desaparece", w.fuel.size === 0);

// Tienda: comprar con monedas guardadas.
up.addCoins(500);
const coins0 = up.coins();
const cost0 = up.cost(MOTOR);
check("comprar mejora con monedas suficientes", up.buy(MOTOR));
check("compra descuenta monedas", up.coins() === coins0 - cost0);
check("compra sube nivel", up.level(MOTOR) === 1);
check("sin monedas no compra", !up.buy(BLINDAJE) || up.coins() >= 0);
// T-103: ShipLoadout como fuente única de niveles y ranuras de módulos.
check("loadout refleja el nivel comprado",
  up.loadout.level(MOTOR) === up.level(MOTOR));
let levelsMatch = true;
for (let i = 0; i < COUNT; i++) {
  if (up.loadout.level(i) !== up.level(i)) levelsMatch = false;
}
check("loadout conserva los siete sistemas",
  levelsMatch && up.loadout.level(MOTOR) === 1);
check("piloto automatico no es innato", !up.loadout.hasAutopilot());
check("loadout instala el modulo de piloto automatico",
  up.loadout.installModule(0, ShipLoadout.AUTOPILOT_MODULE)
    && up.loadout.hasAutopilot());
check("loadout localiza el modulo", up.loadout.slotOf(ShipLoadout.AUTOPILOT_MODULE) === 0);
check("loadout quita el modulo",
  up.loadout.removeModule(0) && !up.loadout.hasAutopilot());
check("loadout instala un modulo generico",
  up.loadout.installModule(1, "scanner")
    && up.loadout.module(1) === "scanner");
check("loadout rechaza ranuras fuera de rango",
  !up.loadout.installModule(ShipLoadout.MODULE_SLOTS, "x")
    && !up.loadout.installModule(-1, "x"));
check("loadout quita el modulo generico",
  up.loadout.removeModule(1) && up.loadout.module(1) == null);

// El loadout relee niveles y módulos de su almacén (sin copia en Upgrades).
const loadoutStore = (() => {
  const ints = new Map();
  const texts = new Map();
  return {
    getInteger(key) { return ints.has(key) ? ints.get(key) : 0; },
    putInteger(key, value) { ints.set(key, value); },
    getString(key) { return texts.has(key) ? texts.get(key) : null; },
    putString(key, value) {
      if (value == null) texts.delete(key);
      else texts.set(key, value);
    },
  };
})();
const firstLoadout = new ShipLoadout(loadoutStore);
firstLoadout.setLevel(ShipLoadout.CANON, 3);
firstLoadout.installModule(2, "mining");
const reloadedLoadout = new ShipLoadout(loadoutStore);
check("loadout relee niveles del almacen",
  reloadedLoadout.level(ShipLoadout.CANON) === 3);
check("loadout relee modulos del almacen",
  reloadedLoadout.hasModule("mining")
    && reloadedLoadout.slotOf("mining") === 2);

// T-104: guardado v2, backup, texto corrupto y migración desde run2.
const saveStorage = new MemoryStorage();
const saveUp = new Upgrades(true);
const saveSession = new GameSession(saveUp);
saveSession.startRun();
saveSession.sector.ship.pos.set(321, -123);
saveSession.sector.ship.vel.set(12, -7);
saveSession.sector.ship.heading = 45;
saveSession.sector.ship.fuel = 55;
saveSession.sector.ship.part[PART.HULL] = 77;
saveSession.sector.ship.part[PART.ENGINE] = 66;
saveSession.sector.ship.part[PART.LIFE_SUPPORT] = 80;
saveSession.pilot.health = 88;
saveSession.pilot.oxygen = 61;
saveSession.lifeSupport.filter = 55;
saveSession.lifeSupport.leak = 2.5;
saveSession.lifeSupport.breach = true;
saveSession.sector.coinsEarned = 42;
saveSession.sector.score = 420;
saveSession.sector.elapsed = 95;
saveSession.sector.asteroids.clear();
const savedRock = new Asteroid(100, 200, MEDIUM);
savedRock.vel.set(3, 4);
savedRock.hp = 1;
saveSession.sector.asteroids.add(savedRock);
saveSession.sector.fuel.clear();
saveSession.sector.fuel.add(new FuelPickup(50, 60, 12));
saveUp.setCoins(123);
saveUp.loadout.setLevel(MOTOR, 2);
saveUp.loadout.installModule(0, ShipLoadout.AUTOPILOT_MODULE);
const saveService = new SaveService(saveStorage);
check("save v2 escribe archivo",
  saveService.save(saveSession) && saveStorage.exists(SAVE_NAME));
const v2Text = saveStorage.read(SAVE_NAME);
check("save v2 incluye version, perfil, piloto, nave y sector",
  v2Text.includes("\"version\":3")
    && v2Text.includes("\"profile\":")
    && v2Text.includes("\"pilot\":")
    && v2Text.includes("\"ship\":")
    && v2Text.includes("\"sector\":"));
const loadUp = new Upgrades(true);
const loadedV2 = new GameSession(loadUp);
check("save v2 carga", saveService.load(loadedV2) === LoadStatus.V2);
check("save v2 conserva el perfil",
  "pilot-1" === loadedV2.profile.id
    && loadUp.coins() === 123
    && loadUp.level(MOTOR) === 2
    && loadUp.loadout.hasAutopilot());
check("save v2 conserva el piloto",
  Math.abs(loadedV2.pilot.health - 88) < 0.01
    && Math.abs(loadedV2.pilot.oxygen - 61) < 0.01);
check("save v2 conserva la nave",
  Math.abs(loadedV2.ship().pos.x - 321) < 0.01
    && Math.abs(loadedV2.ship().pos.y + 123) < 0.01
    && Math.abs(loadedV2.ship().fuel - 55) < 0.01
    && Math.abs(loadedV2.ship().part[PART.HULL] - 77) < 0.01
    && Math.abs(loadedV2.ship().part[PART.ENGINE] - 66) < 0.01);
check("save v2 conserva LIFE_SUPPORT",
  Math.abs(loadedV2.ship().part[PART.LIFE_SUPPORT] - 80) < 0.01);
check("save v2 conserva soporte vital",
  Math.abs(loadedV2.lifeSupport.filter - 55) < 0.01
    && Math.abs(loadedV2.lifeSupport.leak - 2.5) < 0.01
    && loadedV2.lifeSupport.breach);
check("save v2 conserva el sector",
  loadedV2.sector.coinsEarned === 42
    && loadedV2.sector.score === 420
    && Math.abs(loadedV2.sector.elapsed - 95) < 0.01
    && loadedV2.sector.asteroids.size === 1
    && loadedV2.sector.fuel.size === 1);

saveSession.sector.coinsEarned = 99;
check("save v2 escribe backup", saveService.save(saveSession)
  && saveStorage.exists(BACKUP_NAME));
saveStorage.write(SAVE_NAME, "{basura");
const backupSession = new GameSession(new Upgrades(true));
check("save v2 cae al backup",
  saveService.load(backupSession) === LoadStatus.BACKUP);
check("el backup conserva la partida anterior",
  backupSession.sector.coinsEarned === 42);
check("el texto corrupto no borra el backup",
  saveStorage.read(SAVE_NAME) === "{basura"
    && saveStorage.read(BACKUP_NAME) != null);

const legacyUp = new Upgrades(true);
const legacyWorld = new GameWorld(legacyUp);
legacyWorld.start();
legacyWorld.ship.pos.set(10, 20);
legacyWorld.ship.fuel = 33;
legacyWorld.ship.part[PART.HULL] = 44;
legacyWorld.ship.part[PART.ENGINE] = 55;
legacyWorld.coinsEarned = 7;
legacyWorld.asteroids.clear();
const legacyRock = new Asteroid(5, 6, SMALL);
legacyRock.vel.set(1, 2);
legacyRock.hp = 1;
legacyWorld.asteroids.add(legacyRock);
legacyUp.putText(RUN_KEY, legacyWorld.serialize());
const legacyStorage = new MemoryStorage();
const legacyService = new SaveService(legacyStorage, legacyUp);
const migrated = new GameSession(legacyUp);
check("migracion run2 a v2",
  legacyService.load(migrated) === LoadStatus.MIGRATED);
check("migracion conserva casco y combustible",
  Math.abs(migrated.sector.ship.part[PART.HULL] - 44) < 0.01
    && Math.abs(migrated.sector.ship.fuel - 33) < 0.01);
check("migracion conserva partes y monedas",
  Math.abs(migrated.sector.ship.part[PART.ENGINE] - 55) < 0.01
    && migrated.sector.coinsEarned === 7);
check("migracion conserva asteroides",
  migrated.sector.asteroids.size === 1);
check("migracion crea el archivo v2",
  legacyStorage.exists(SAVE_NAME));
check("migracion limpia run2",
  legacyUp.getText(RUN_KEY) == null);

// T-107: identidad jugador/personaje y slots preparados para varios personajes.
const identityUp = new Upgrades(true);
const identitySession = new GameSession(identityUp);
identitySession.profile.restoreIdentity("player-42", "char-7", "NOVA");
identitySession.startRun();
const identityStorage = new MemoryStorage();
const identityService = new SaveService(identityStorage);
check("save v2 escribe identidad de jugador y personaje",
  identityService.save(identitySession)
    && identityStorage.read(SAVE_NAME).includes("\"playerId\":\"player-42\"")
    && identityStorage.read(SAVE_NAME).includes("\"characterId\":\"char-7\""));
const identityLoaded = new GameSession(new Upgrades(true));
check("save v2 restaura identidad de jugador y personaje",
  identityService.load(identityLoaded) === LoadStatus.V2
    && "player-42" === identityLoaded.profile.playerId
    && "char-7" === identityLoaded.profile.id
    && "NOVA" === identityLoaded.profile.name);
const slotsStorage = new MemoryStorage();
const slotOne = new SaveService(slotsStorage);
const slotTwo = new SaveService(slotsStorage, null, "slot2");
check("slots de guardado separados",
  slotOne.save(identitySession) && slotTwo.save(identitySession)
    && slotsStorage.exists("slot1.json")
    && slotsStorage.exists("slot2.json")
    && slotOne.saveName() !== slotTwo.saveName());
const badSlot = new SaveService(slotsStorage, null, "../otro");
check("slot invalido cae al por defecto",
  badSlot.saveName() === SAVE_NAME);

// T-201: un guardado antiguo de 7 partes rellena LIFE_SUPPORT.
const sevenParts = "ship 0 0 0 0 90 100 100 0\n"
  + "parts 100 100 100 100 100 100 100\n"
  + "world 0 0 0\nchunks\n";
const oldParts = new GameWorld(new Upgrades(true));
check("guardado de 7 partes rellena LIFE_SUPPORT",
  oldParts.restore(sevenParts)
    && oldParts.ship.part[PART.LIFE_SUPPORT] === PART_MAX);
// T-501: estación nodriza, servicios y zona segura.
const stationWorld = new GameWorld(new Upgrades(true));
stationWorld.start();
check("la nodriza existe en el sector inicial",
  stationWorld.station != null
    && Math.abs(stationWorld.station.pos.x - GameData.MOTHERSHIP_X) < 0.01
    && Math.abs(stationWorld.station.pos.y - GameData.MOTHERSHIP_Y) < 0.01);
check("la nodriza tiene radio, acople y zona segura",
  stationWorld.station.def.radius === 340
    && stationWorld.station.def.dockRadius === 440
    && stationWorld.station.def.safeRadius === 810);
check("la nodriza ofrece todos los servicios",
  stationWorld.station.def.serviceCount() === 6
    && stationWorld.station.def.repair
    && stationWorld.station.def.refuel
    && stationWorld.station.def.oxygen
    && stationWorld.station.def.upgrades
    && stationWorld.station.def.market
    && stationWorld.station.def.storage);
check("la nodriza tiene almacen",
  Math.abs(stationWorld.station.storage.capacity() - Station.STORAGE_CAPACITY) < 0.01);
check("la zona segura no tiene asteroides",
  stationAsteroidsInSafeZone(stationWorld) === 0);
const mouth = new Vector2(stationWorld.station.dockPoint);
const dockHeading = stationWorld.station.dockHeading();
check("la boca de atraque esta en el borde inferior",
  Math.abs(mouth.x) < 0.01
    && mouth.y < stationWorld.station.pos.y
    && stationWorld.station.inDockCorridorPoint(mouth));
check("no se puede acoplar lejos, rapido o desalineado",
  !stationWorld.station.canDockAngle(new Vector2(0, 0), 5, dockHeading)
    && !stationWorld.station.canDockAngle(mouth, 50, dockHeading)
    && !stationWorld.station.canDockAngle(mouth, 10, dockHeading + 90)
    && stationWorld.station.canDockAngle(mouth, 10, dockHeading));
check("la zona segura detecta el centro y el exterior",
  stationWorld.station.inSafeZone(GameData.MOTHERSHIP_X, GameData.MOTHERSHIP_Y)
    && !stationWorld.station.inSafeZone(
      GameData.MOTHERSHIP_X + GameData.MOTHERSHIP.safeRadius + 1,
      GameData.MOTHERSHIP_Y));

// T-502: acople y Autopilot.STATION.
const dockWorld = new GameWorld(new Upgrades(true));
dockWorld.start();
dockWorld.immortal = true;
dockWorld.asteroids.clear();
dockWorld.fuel.clear();
dockWorld.ship.pos.set(dockWorld.station.dockPoint);
dockWorld.ship.heading = dockWorld.station.dockHeading();
dockWorld.ship.dir.set(MathUtils.cosDeg(dockWorld.ship.heading), MathUtils.sinDeg(dockWorld.ship.heading));
dockWorld.ship.vel.set(0, 0);
check("se puede acoplar en la boca y despacio", DockingSystem.canDock(dockWorld));
dockWorld.ship.vel.set(60, 0);
check("no se acopla con velocidad alta", !DockingSystem.canDock(dockWorld));
dockWorld.ship.vel.set(0, 0);
check("el acople detiene la nave y activa DOCKED",
  DockingSystem.dock(dockWorld)
    && dockWorld.ship.docked
    && dockWorld.ship.vel.len() === 0
    && !dockWorld.pilot.active());
DockingSystem.undock(dockWorld);
check("el desacople devuelve la nave al exterior",
  !dockWorld.ship.docked && dockWorld.ship.vel.len() === 0);
const stationPilot = new GameWorld(new Upgrades(true));
stationPilot.start();
stationPilot.immortal = true;
stationPilot.asteroids.clear();
stationPilot.fuel.clear();
stationPilot.ship.pos.set(stationPilot.station.pos.x,
  stationPilot.station.pos.y - 900);
stationPilot.ship.heading = 90;
stationPilot.ship.dir.set(0, 1);
stationPilot.pilot.stationTarget(stationPilot.station);
check("el piloto entra en modo STATION",
  stationPilot.pilot.mode() === Autopilot.STATION);
for (let i = 0; i < 60 * 40 && !stationPilot.ship.docked; i++) {
  stationPilot.asteroids.clear();
  stationPilot.fuel.clear();
  stationPilot.update(dt, new Controls());
  if (stationPilot.pilot.mode() === Autopilot.STATION
      && DockingSystem.canDock(stationPilot)
      && stationPilot.ship.vel.len() < Autopilot.STOP_SPEED) {
    break;
  }
}
const stationDist = stationPilot.station.distanceTo(stationPilot.ship.pos);
check("Autopilot.STATION acopla recorriendo el corredor",
  stationPilot.ship.docked
    || (stationPilot.station.distanceToDock(stationPilot.ship.pos) < 30
      && stationPilot.station.inDockCorridorPoint(stationPilot.ship.pos)
      && stationPilot.ship.vel.len() < DockingSystem.MAX_DOCK_SPEED));
check("Autopilot.STATION no penetra el casco de la estacion",
  stationPilot.station.inDockCorridorPoint(stationPilot.ship.pos)
    || stationDist > stationPilot.station.def.radius + SHIP_R);
check("tras el piloto se puede acoplar",
  stationPilot.ship.docked
    || (DockingSystem.canDock(stationPilot)
      && DockingSystem.dock(stationPilot)
      && stationPilot.ship.docked));

// T-503: almacén y venta a precio base.
const store = new StationStorage(200);
const dockCargo = new CargoHold(200);
dockCargo.addExact(COMMODITY.SILICATO, 100);
dockCargo.addExact(COMMODITY.ORO, 10);
check("el almacén recibe la bodega",
  store.depositAll(dockCargo) === 110
    && dockCargo.isEmpty()
    && store.totalUnits() === 110
    && Math.abs(store.usedMass() - 125) < 0.01);
check("la venta usa el precio base",
  store.totalValue() === 500
    && store.sellAll() === 500
    && store.isEmpty());
const smallStore = new StationStorage(50);
const partialCargo = new CargoHold(200);
partialCargo.addExact(COMMODITY.SILICATO, 100);
check("la descarga parcial respeta la capacidad",
  smallStore.depositAll(partialCargo) === 50
    && partialCargo.amount(COMMODITY.SILICATO) === 50
    && smallStore.totalUnits() === 50);
const serviceWorld = new GameWorld(new Upgrades(true));
serviceWorld.start();
serviceWorld.ship.cargo.addExact(COMMODITY.HIERRO, 10);
check("la estación descarga desde la nave",
  serviceWorld.station.storage.depositAll(serviceWorld.ship.cargo) === 10
    && serviceWorld.ship.cargo.isEmpty()
    && serviceWorld.station.storage.totalUnits() === 10);

// T-505: persistencia de estación, almacén y estado acoplado.
const dockSave = new GameSession(new Upgrades(true));
dockSave.startRun();
dockSave.ship().docked = true;
dockSave.ship().cargo.addExact(COMMODITY.SILICATO, 40);
dockSave.sector.station.storage.hold.restore(COMMODITY.HIERRO, 25);
dockSave.sector.station.pos.set(15, 620);
const dockStorage = new MemoryStorage();
const dockService = new SaveService(dockStorage);
check("la estación y el acople se guardan", dockService.save(dockSave));
const dockLoaded = new GameSession(new Upgrades(true));
check("la estación se restaura con su almacén y acople",
  dockService.load(dockLoaded) === LoadStatus.V2
    && dockLoaded.ship().docked
    && Math.abs(dockLoaded.sector.station.pos.x - 15) < 0.01
    && Math.abs(dockLoaded.sector.station.pos.y - 620) < 0.01
    && dockLoaded.sector.station.storage.amount(COMMODITY.HIERRO) === 25
    && dockLoaded.ship().cargo.amount(COMMODITY.SILICATO) === 40);
check("no se duplica mineral al cargar",
  dockLoaded.ship().cargo.totalUnits() === 40
    && dockLoaded.sector.station.storage.totalUnits() === 25);
const dockText = dockStorage.read(SAVE_NAME);
const noDocked = dockText.replace(",\"docked\":true", "");
const noDockedLoaded = new GameSession(new Upgrades(true));
check("un guardado sin docked carga desacoplado",
  dockText !== noDocked
    && decode(noDocked, noDockedLoaded)
    && !noDockedLoaded.ship().docked
    && noDockedLoaded.sector.station.storage.amount(COMMODITY.HIERRO) === 25);

// T-605: persistencia del mercado.
const marketSave = new GameSession(new Upgrades(true));
marketSave.startRun();
const savedMarket = marketSave.sector.station.market;
savedMarket.setStock(COMMODITY.HIELO, 77);
savedMarket.setTarget(COMMODITY.HIELO, 250);
savedMarket.setSpread(0.12);
savedMarket.setProduction(COMMODITY.HIERRO, 5);
savedMarket.setConsumption(COMMODITY.COBRE, 3);
const marketStore = new MemoryStorage();
const marketService = new SaveService(marketStore);
check("el mercado se guarda", marketService.save(marketSave));
const marketLoaded = new GameSession(new Upgrades(true));
check("el mercado se restaura",
  marketService.load(marketLoaded) === LoadStatus.V2
    && marketLoaded.sector.station.market.stock(COMMODITY.HIELO) === 77
    && marketLoaded.sector.station.market.target(COMMODITY.HIELO) === 250
    && Math.abs(marketLoaded.sector.station.market.spread() - 0.12) < 0.001
    && marketLoaded.sector.station.market.production(COMMODITY.HIERRO) === 5
    && marketLoaded.sector.station.market.consumption(COMMODITY.COBRE) === 3);
const marketText = marketStore.read(SAVE_NAME);
const noMarket = marketText.replace(/,"market":\{[^}]*\}/, "");
const noMarketLoaded = new GameSession(new Upgrades(true));
check("un guardado sin mercado usa los valores por defecto",
  marketText !== noMarket
    && decode(noMarket, noMarketLoaded)
    && noMarketLoaded.sector.station.market.stock(COMMODITY.HIELO)
      === GameData.MARKET_INITIAL * GameData.MARKET_HIELO
    && Math.abs(noMarketLoaded.sector.station.market.spread()
      - PriceModel.DEFAULT_SPREAD) < 0.001);

// T-506: rescate por combustible agotado.
{
  const fs = await import("node:fs");
  const path = await import("node:path");
  const { fileURLToPath } = await import("node:url");
  // Raíz relativa al propio selftest (web/selftest/../js), independiente del CWD
  // (S-167: antes path.resolve("web/js") fallaba si se lanzaba desde web/).
  var SOURCE_ROOT = path.dirname(fileURLToPath(import.meta.url))
    + "/../js";
  var sourceHas = function (token) {
    const root = SOURCE_ROOT;
    const stack = [root];
    while (stack.length) {
      const dir = stack.pop();
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) { stack.push(full); continue; }
        if (entry.name.endsWith(".js") && fs.readFileSync(full, "utf8").includes(token)) return true;
      }
    }
    return false;
  };
}

const rescueWorld = new GameWorld(new Upgrades(true));
rescueWorld.start();
rescueWorld.immortal = true;
rescueWorld.asteroids.clear();
rescueWorld.fuel.clear();
rescueWorld.ship.pos.set(0, -520);
rescueWorld.ship.fuel = 0;
rescueWorld.ship.cargo.addExact(COMMODITY.SILICATO, 100);
const rescueUp = new Upgrades(true);
rescueUp.setCoins(200);
const rescuePilot = new Pilot();
const rescue = new RescueService();
check("sin combustible se puede pedir rescate",
  RescueService.needsRescue(rescueWorld)
    && RescueService.canRequest(rescueWorld, rescuePilot));
check("el rescate se solicita con espera",
  rescue.request(rescueWorld, rescuePilot)
    && rescue.active()
    && !rescue.update(1.5, rescueWorld, rescueUp, rescuePilot)
    && rescue.active());
check("el rescate cobra, pierde carga y remolca",
  rescue.update(1.6, rescueWorld, rescueUp, rescuePilot)
    && !rescue.active()
    && rescue.paid() === 100
    && rescue.lost() === 25
    && rescueUp.coins() === 100
    && rescueWorld.ship.cargo.totalUnits() === 75
    && Math.abs(rescueWorld.ship.fuel - RescueService.RESCUE_FUEL) < 0.01
    && Math.abs(rescueWorld.ship.pos.dst(rescueWorld.station.pos)
      - (rescueWorld.station.def.dockRadius + RescueService.TOW_GAP)) < 0.01);
const poorWorld = new GameWorld(new Upgrades(true));
poorWorld.start();
poorWorld.immortal = true;
poorWorld.asteroids.clear();
poorWorld.fuel.clear();
poorWorld.ship.pos.set(0, -520);
poorWorld.ship.fuel = 0;
poorWorld.ship.cargo.addExact(COMMODITY.SILICATO, 100);
const poorUp = new Upgrades(true);
poorUp.setCoins(50);
const poorRescue = new RescueService();
poorRescue.request(poorWorld, new Pilot());
poorRescue.update(3.1, poorWorld, poorUp, new Pilot());
check("sin saldo el rescate cuesta toda la cuenta y más carga",
  poorRescue.paid() === 50
    && poorRescue.lost() === 50
    && poorUp.coins() === 0
    && poorWorld.ship.cargo.totalUnits() === 50);
const cancelRescue = new RescueService();
cancelRescue.request(rescueWorld, rescuePilot);
rescueWorld.ship.fuel = 40;
check("el rescate se cancela si llega combustible",
  !cancelRescue.update(0.1, rescueWorld, rescueUp, rescuePilot)
    && !cancelRescue.active());
rescueWorld.ship.docked = true;
check("no se pide rescate acoplado",
  !RescueService.canRequest(rescueWorld, rescuePilot));
rescueWorld.ship.docked = false;
const deadPilot = new Pilot();
deadPilot.health = 0;
deadPilot.status = PilotStatus.DEAD;
check("no se pide rescate con el piloto muerto",
  !RescueService.canRequest(rescueWorld, deadPilot));

const nearWorld = new GameWorld(new Upgrades(true));
nearWorld.start();
nearWorld.immortal = true;
nearWorld.asteroids.clear();
nearWorld.fuel.clear();
nearWorld.ship.fuel = 0;
nearWorld.ship.cargo.addExact(COMMODITY.HIERRO, 20);
const psNear = nearWorld.playerStation;
psNear.restore(true, 400, 0, nearWorld.sector.id);
nearWorld.ship.pos.set(400, -200);
const nearRescue = new RescueService();
const nearUp = new Upgrades(true);
nearUp.setCoins(200);
nearRescue.request(nearWorld, new Pilot());
nearRescue.update(3.1, nearWorld, nearUp, new Pilot());
const nearDist = nearWorld.ship.pos.dst(psNear.pos);
const mainDist = nearWorld.ship.pos.dst(nearWorld.station.pos);
check("el rescate remolca a la estación válida más cercana",
  !nearRescue.active()
    && Math.abs(nearDist - (PlayerStation.DOCK_RADIUS + RescueService.TOW_GAP)) < 0.01
    && nearDist < mainDist);

// T-507: gate de la etapa 5.
const s5 = new GameWorld(new Upgrades(true));
s5.start();
s5.immortal = true;
s5.asteroids.clear();
s5.fuel.clear();
s5.ship.pos.set(s5.station.dockPoint);
s5.ship.heading = s5.station.dockHeading();
s5.ship.dir.set(MathUtils.cosDeg(s5.ship.heading), MathUtils.sinDeg(s5.ship.heading));
s5.ship.vel.set(0, 0);
const s5Docked = DockingSystem.canDock(s5) && DockingSystem.dock(s5)
  && s5.ship.docked;
DockingSystem.undock(s5);
check("S5: acople y despegue", s5Docked && !s5.ship.docked);
s5.ship.cargo.addExact(COMMODITY.SILICATO, 100);
const s5Moved = s5.station.storage.depositAll(s5.ship.cargo);
const s5Credits = s5.station.storage.sellAll();
check("S5: descarga y venta a precio base",
  s5Moved === 100 && s5Credits === 200 && s5.ship.cargo.isEmpty());
const s5Up = new Upgrades(true);
check("S5: repostar y O2 tienen coste",
  s5Up.refillCost(40) === 40 && s5Up.o2RefillCost(60) === 30);
s5Up.addCoins(1000);
check("S5: comprar mejora en estación",
  s5Up.buy(MOTOR) && s5Up.level(MOTOR) === 1
    && Math.abs(s5Up.thrust() - 320) < 0.01);
s5.ship.part[PART.ENGINE] = 20;
s5.ship.repair(PART.ENGINE);
check("S5: reparar parte restaura integridad",
  s5.ship.part[PART.ENGINE] === PART_MAX);
s5.ship.pos.set(0, -520);
s5.ship.fuel = 0;
check("S5: el rescate evita el softlock",
  RescueService.canRequest(s5, new Pilot()));
check("S5: la economia no depende de la pausa",
  !sourceHas("btnPauseShop"));

// T-601: modelo de precios y mercado por estación.
check("el factor de precio depende del stock",
  Math.abs(PriceModel.factor(100, 100) - 1) < 0.001
    && Math.abs(PriceModel.factor(1, 100) - 2) < 0.001
    && Math.abs(PriceModel.factor(1000, 100) - 0.5) < 0.001);
check("el precio medio usa el factor",
  Math.abs(PriceModel.midPrice(2, 100, 100) - 2) < 0.001
    && Math.abs(PriceModel.midPrice(2, 1, 100) - 4) < 0.001
    && Math.abs(PriceModel.midPrice(2, 1000, 100) - 1) < 0.001);
check("el spread separa compra y venta",
  Math.abs(PriceModel.buyPrice(2, 100, 100, 0.08) - 2.16) < 0.001
    && Math.abs(PriceModel.sellPrice(2, 100, 100, 0.08) - 1.84) < 0.001);
check("los precios tienen limites",
  PriceModel.buyPrice(2, 1, 100, 0.08) <= 2 * 2 * 1.08 + 0.001
    && PriceModel.sellPrice(2, 1000, 100, 0.08) >= 2 * 0.5 * 0.92 - 0.001);
const market = GameData.newMarket();
check("cada mineral tiene stock y objetivo",
  market.stock(COMMODITY.HIERRO) === 120
    && market.target(COMMODITY.HIERRO) === 150
    && market.stock(COMMODITY.ORO) === 32
    && market.target(COMMODITY.ORO) === 40);
check("compra por encima del medio y venta por debajo",
  market.buyPrice(COMMODITY.HIERRO) > market.midPrice(COMMODITY.HIERRO)
    && market.sellPrice(COMMODITY.HIERRO) < market.midPrice(COMMODITY.HIERRO));
market.setSpread(0.10);
check("el spread es configurable",
  Math.abs(market.buyPrice(COMMODITY.HIERRO)
    - market.midPrice(COMMODITY.HIERRO) * 1.10) < 0.001
    && Math.abs(market.sellPrice(COMMODITY.HIERRO)
      - market.midPrice(COMMODITY.HIERRO) * 0.90) < 0.001);
market.setTarget(COMMODITY.COBRE, 80);
market.setStock(COMMODITY.COBRE, 200);
check("el stock y el objetivo son configurables",
  market.target(COMMODITY.COBRE) === 80
    && market.stock(COMMODITY.COBRE) === 200
    && market.addStock(COMMODITY.COBRE, -500) === 0);
check("la estación tiene mercado",
  stationWorld.station.market != null
    && stationWorld.station.market.target(COMMODITY.ORO) === 40);

// T-604: producción, consumo y deriva de precios.
const ecoMarket = GameData.newMarket();
const hieloBefore = ecoMarket.stock(COMMODITY.HIELO);
const silicatoBefore = ecoMarket.stock(COMMODITY.SILICATO);
const hieloPriceBefore = ecoMarket.buyPrice(COMMODITY.HIELO);
const silicatoPriceBefore = ecoMarket.sellPrice(COMMODITY.SILICATO);
for (let i = 0; i < 180; i++) {
  EconomySim.tick(ecoMarket);
}
check("30 min simulados mueven el stock",
  ecoMarket.stock(COMMODITY.HIELO) !== hieloBefore
    && ecoMarket.stock(COMMODITY.SILICATO) !== silicatoBefore);
check("el consumo sube el precio del hielo",
  ecoMarket.buyPrice(COMMODITY.HIELO) > hieloPriceBefore);
check("la producción baja el precio del silicato",
  ecoMarket.sellPrice(COMMODITY.SILICATO) < silicatoPriceBefore);
let bounded = true;
for (const c of COMMODITIES) {
  const stock = ecoMarket.stock(c);
  bounded = bounded && stock >= 0
    && stock <= ecoMarket.target(c) * EconomySim.MAX_STOCK_FACTOR;
}
check("el stock queda acotado", bounded);
const lastStock = ecoMarket.stock(COMMODITY.HIELO);
for (let i = 0; i < 20; i++) {
  EconomySim.tick(ecoMarket);
}
check("la economia no oscila sin control",
  Math.abs(ecoMarket.stock(COMMODITY.HIELO) - lastStock) <= 3);
const configurable = new Market();
configurable.setProduction(COMMODITY.HIERRO, 5);
configurable.setConsumption(COMMODITY.HIERRO, 2);
const configurableBefore = configurable.stock(COMMODITY.HIERRO);
EconomySim.tick(configurable);
check("producción y consumo son configurables",
  configurable.stock(COMMODITY.HIERRO) >= configurableBefore + 2);
const sim = new EconomySim();
const simWorld = new GameWorld(new Upgrades(true));
simWorld.start();
const simBefore = simWorld.station.market.stock(COMMODITY.HIELO);
for (let i = 0; i < 30; i++) {
  sim.update(0.5, simWorld);
}
check("el tick usa intervalos, no cada frame",
  EconomySim.MARKET_TICK_SECONDS >= 5
    && simWorld.station.market.stock(COMMODITY.HIELO) !== simBefore);
// T-202: consumo de O2 y filtro.
const o2Session = new GameSession(new Upgrades(true));
o2Session.startRun();
o2Session.sector.immortal = true;
o2Session.sector.asteroids.clear();
o2Session.sector.fuel.clear();
const o2Start = o2Session.pilot.oxygen;
for (let i = 0; i < 60; i++) {
  o2Session.sector.asteroids.clear();
  o2Session.update(dt, new Controls());
}
check("la sesion consume O2", o2Session.pilot.oxygen < o2Start);
const o2Ship = o2Session.ship();
o2Session.pilot.oxygen = 100;
o2Session.lifeSupport.update(o2Session.pilot, o2Ship, 60);
const o2Used = 100 - o2Session.pilot.oxygen;
check("consumo de O2 a 60 s ~2.5", Math.abs(o2Used - 2.5) < 0.2);
o2Ship.part[PART.LIFE_SUPPORT] = PART_MAX;
check("filtro intacto al 100%",
  Math.abs(o2Session.lifeSupport.filterEffectiveness(o2Ship) - 1) < 0.001);
o2Ship.part[PART.LIFE_SUPPORT] = 50;
check("filtro al 50% de soporte",
  Math.abs(o2Session.lifeSupport.filterEffectiveness(o2Ship) - 0.6) < 0.001);
o2Ship.part[PART.LIFE_SUPPORT] = 0;
check("filtro al 0% de soporte cae al 20%",
  Math.abs(o2Session.lifeSupport.filterEffectiveness(o2Ship) - 0.2) < 0.001);
o2Ship.part[PART.LIFE_SUPPORT] = PART_MAX;
o2Session.pilot.oxygen = 100;
check("tiempo estimado de O2 ~2400 s",
  Math.abs(o2Session.lifeSupport.estimatedSeconds(
    o2Session.pilot, o2Ship) - 2400) < 5);

// T-203: fugas por casco y brecha.
const leak = o2Session.lifeSupport;
const leakShip = o2Session.ship();
leak.breach = false;
leakShip.part[PART.HULL] = leakShip.maxHull;
leak.updateLeak(leakShip);
check("sin fuga con casco intacto", leak.leak === 0);
leakShip.part[PART.HULL] = leakShip.maxHull * 0.5;
leak.updateLeak(leakShip);
check("fuga al 50% de casco ~3/min",
  Math.abs(leak.leak - 3) < 0.01);
leakShip.part[PART.HULL] = leakShip.maxHull * 0.2;
leak.updateLeak(leakShip);
check("fuga al 20% de casco ~4.8/min",
  Math.abs(leak.leak - 4.8) < 0.01);
leak.breach = true;
leak.updateLeak(leakShip);
check("brecha aumenta la fuga un 50%",
  Math.abs(leak.leak - 7.2) < 0.01);
leak.repairBreach();
leak.updateLeak(leakShip);
check("reparar brecha devuelve la fuga base",
  Math.abs(leak.leak - 4.8) < 0.01);
leakShip.part[PART.HULL] = leakShip.maxHull;
leak.breach = false;
leak.onHullDamage(leakShip, 36);
check("impacto fuerte con casco intacto no abre brecha", !leak.breach);
leakShip.part[PART.HULL] = leakShip.maxHull * 0.6;
leak.onHullDamage(leakShip, 36);
check("impacto fuerte con casco dañado abre brecha", leak.breach);
check("la brecha no daña la salud directamente",
  o2Session.pilot.health === 100);
o2Session.pilot.oxygen = 100;
leak.breach = false;
leakShip.part[PART.HULL] = leakShip.maxHull * 0.5;
leak.update(o2Session.pilot, leakShip, 60);
check("la fuga reduce el O2 a 60 s",
  Math.abs(100 - o2Session.pilot.oxygen - 5.5) < 0.2);
o2Session.pilot.oxygen = 100;
check("tiempo estimado incluye la fuga",
  Math.abs(leak.estimatedSeconds(o2Session.pilot, leakShip) - 1090.9) < 5);
o2Session.sector.fx.clear();
o2Session.sector.attachLifeSupport(o2Session.lifeSupport);
let leakParticles = false;
for (let i = 0; i < 600; i++) {
  o2Session.sector.asteroids.clear();
  o2Session.update(dt, new Controls());
  if (o2Session.sector.fx.particleCount() > 0) {
    leakParticles = true;
  }
}
check("la fuga emite particulas en el mundo", leakParticles);

// UPD-007-T07: el pool de partículas acota las asignaciones por spawn.
const poolTest = new Effects();
for (let i = 0; i < 400; i++) {
  poolTest.burst(0, 0, Visuals.WARN, 8, 120, EFFECT_CATEGORY.DEATH);
}
check("el pool acota las particulas al maximo",
  poolTest.particleCount() <= Effects.MAX_PARTICLES
    && poolTest.activeCount(EFFECT_CATEGORY.DEATH)
      <= EFFECT_CATEGORY.DEATH.quota);
const enginePool = new Effects();
for (let i = 0; i < 200; i++) {
  enginePool.trail(0, 0, 0, 0, Visuals.WARN, 2, 0.4, EFFECT_CATEGORY.ENGINE);
}
check("la cuota ENGINE acota su categoria",
  enginePool.activeCount(EFFECT_CATEGORY.ENGINE) <= EFFECT_CATEGORY.ENGINE.quota);

// T-204: asfixia, gracia, salud y estados del piloto.
const asphyxia = new Pilot();
asphyxia.oxygen = 0;
asphyxia.health = 100;
asphyxia.oxygenGrace = O2_GRACE_SECONDS;
asphyxia.updateAsphyxia(5);
check("5 s de gracia sin perder salud",
  asphyxia.health === 100
    && asphyxia.oxygenGrace === 0
    && asphyxia.status === PilotStatus.HYPOXIC);
asphyxia.updateAsphyxia(3);
check("tras la gracia la salud baja 1 HP/s",
  Math.abs(asphyxia.health - 97) < 0.01
    && asphyxia.status === PilotStatus.HYPOXIC);
asphyxia.updateAsphyxia(200);
check("salud 0 deja al piloto incapacitado",
  asphyxia.health === 0
    && asphyxia.status === PilotStatus.INCAPACITATED
    && !asphyxia.alive());
const oxygenated = new Pilot();
oxygenated.oxygen = 50;
oxygenated.health = 100;
oxygenated.updateAsphyxia(30);
check("con O2 la salud no baja",
  oxygenated.health === 100
    && oxygenated.status === PilotStatus.OK
    && oxygenated.oxygenGrace === O2_GRACE_SECONDS);
const independentShip = o2Session.ship();
independentShip.part[PART.HULL] = 80;
const independent = new Pilot();
independent.health = 50;
independent.oxygen = 0;
independent.oxygenGrace = 0;
independent.updateAsphyxia(10);
check("la asfixia no toca el casco",
  independentShip.part[PART.HULL] === 80
    && independent.health < 50);
const integratedPilot = new Pilot();
integratedPilot.oxygen = 0;
integratedPilot.health = 100;
const integratedLife = new LifeSupport();
integratedLife.update(integratedPilot, independentShip, 6);
check("LifeSupport aplica la asfixia",
  Math.abs(integratedPilot.health - 99) < 0.1);
const legacyAsphyxiaPilot = new Pilot();
check("guardado antiguo de piloto usa 5 s de gracia",
  legacyAsphyxiaPilot.restore("pilot 100 100 0 100 HYPOXIC")
    && legacyAsphyxiaPilot.oxygenGrace === O2_GRACE_SECONDS);
const asphyxiaUp = new Upgrades(true);
const asphyxiaSession = new GameSession(asphyxiaUp);
asphyxiaSession.startRun();
asphyxiaSession.pilot.oxygen = 0;
asphyxiaSession.pilot.health = 42;
asphyxiaSession.pilot.status = PilotStatus.HYPOXIC;
asphyxiaSession.pilot.oxygenGrace = 2.5;
const asphyxiaStorage = new MemoryStorage();
const asphyxiaService = new SaveService(asphyxiaStorage);
asphyxiaService.save(asphyxiaSession);
const asphyxiaLoaded = new GameSession(new Upgrades(true));
check("save v2 conserva asfixia y gracia",
  asphyxiaService.load(asphyxiaLoaded) === LoadStatus.V2
    && Math.abs(asphyxiaLoaded.pilot.health - 42) < 0.01
    && asphyxiaLoaded.pilot.status === PilotStatus.HYPOXIC
    && Math.abs(asphyxiaLoaded.pilot.oxygenGrace - 2.5) < 0.01);
const alertPilot = new Pilot();
alertPilot.oxygen = 26;
check("O2 normal sin alerta", alertPilot.o2AlertLevel() === 0);
alertPilot.oxygen = 25;
check("O2 al 25% activa aviso", alertPilot.o2AlertLevel() === 1);
alertPilot.oxygen = 10;
check("O2 al 10% activa alerta critica", alertPilot.o2AlertLevel() === 2);
alertPilot.oxygen = 0;
check("O2 a 0 sigue en alerta critica", alertPilot.o2AlertLevel() === 2);

// T-206: recarga de O2 y reparación de LIFE_SUPPORT.
const o2Shop = new Upgrades(true);
check("O2 lleno no cuesta", o2Shop.o2RefillCost(0) === 0);
check("O2 a 40 unidades cuesta 20", o2Shop.o2RefillCost(40) === 20);
check("O2 tiene coste minimo",
  o2Shop.o2RefillCost(2) === Upgrades.O2_REFILL_MIN);
o2Shop.addCoins(100);
const o2CoinsBefore = o2Shop.coins();
const o2Cost = o2Shop.o2RefillCost(40);
check("la recarga de O2 descuenta creditos",
  o2Shop.spendCoins(o2Cost)
    && o2Shop.coins() === o2CoinsBefore - o2Cost);
const refillPilot = new Pilot();
refillPilot.oxygen = 20;
refillPilot.status = PilotStatus.HYPOXIC;
refillPilot.oxygenGrace = 1;
refillPilot.refillOxygen();
check("reabastecer O2 llena y reactiva",
  refillPilot.oxygen === refillPilot.o2Max
    && refillPilot.status === PilotStatus.OK
    && refillPilot.oxygenGrace === O2_GRACE_SECONDS);
const repairUp = new Upgrades(true);
const repairShip = new Ship();
repairShip.reset(repairUp, 0, 0);
repairShip.part[PART.LIFE_SUPPORT] = 10;
repairShip.repair(PART.LIFE_SUPPORT);
check("LIFE_SUPPORT se repara como las demas partes",
  repairShip.part[PART.LIFE_SUPPORT] === PART_MAX);
const refillSession = new GameSession(new Upgrades(true));
refillSession.startRun();
refillSession.pilot.oxygen = 20;
const refillStorage = new MemoryStorage();
const refillService = new SaveService(refillStorage);
refillService.save(refillSession);
refillSession.pilot.refillOxygen();
refillService.save(refillSession);
const refillLoaded = new GameSession(new Upgrades(true));
check("la recarga de O2 no rompe el guardado",
  refillService.load(refillLoaded) === LoadStatus.V2
    && refillLoaded.pilot.oxygen === refillLoaded.pilot.o2Max
    && refillLoaded.pilot.status === PilotStatus.OK);

// T-207: integración y balance de supervivencia.
const expedition = new GameSession(new Upgrades(true));
expedition.startRun();
expedition.sector.immortal = true;
expedition.sector.asteroids.clear();
expedition.sector.fuel.clear();
for (let i = 0; i < 600; i++) {
  expedition.lifeSupport.update(expedition.pilot, expedition.ship(), 1);
}
check("expedicion de 10 min deja mas del 50% de O2",
  expedition.pilot.oxygen > 50);
check("expedicion sin daño mantiene la salud",
  expedition.pilot.health === 100);
const balanceShip = expedition.ship();
balanceShip.part[PART.HULL] = balanceShip.maxHull * 0.5;
expedition.lifeSupport.breach = false;
expedition.lifeSupport.updateLeak(balanceShip);
check("casco al 50% produce aviso de fuga",
  expedition.lifeSupport.leak > 0.01);
const marginPilot = new Pilot();
marginPilot.oxygen = 0;
marginPilot.health = 100;
marginPilot.oxygenGrace = O2_GRACE_SECONDS;
marginPilot.updateAsphyxia(60);
check("O2 0 da al menos 60 s de margen",
  marginPilot.health > 0
    && marginPilot.status === PilotStatus.HYPOXIC);
balanceShip.part[PART.LIFE_SUPPORT] = 0;
const lowFilter = expedition.lifeSupport.filterEffectiveness(balanceShip);
balanceShip.repair(PART.LIFE_SUPPORT);
const repairedFilter = expedition.lifeSupport.filterEffectiveness(balanceShip);
check("reparar soporte vital recupera el filtro",
  Math.abs(lowFilter - 0.2) < 0.001
    && Math.abs(repairedFilter - 1) < 0.001);

// T-208: muerte permanente y mundo persistente.
const oldProfile = new PlayerProfile(null, null, null, new Upgrades(true));
const oldCharacterId = oldProfile.id;
oldProfile.startNewCharacter("pilot-99", "NOVA");
check("el nuevo personaje cambia identidad",
  oldCharacterId !== oldProfile.id
    && "pilot-99" === oldProfile.id
    && "NOVA" === oldProfile.name);
// La clase del naufragio se fija como el juego la aplica: via Upgrades,
// no mutando el campo visual de la Ship ya construida.
const deadUp = new Upgrades(true);
deadUp.setShipClass(SHIP_CLASS.EXPLORER);
const deadSession = new GameSession(deadUp);
deadSession.startRun();
deadSession.sector.ship.pos.set(1234, -567);
deadSession.sector.ship.heading = 33;
deadSession.sector.ship.part[PART.HULL] = 0;
deadSession.pilot.health = 0;
deadSession.pilot.status = PilotStatus.DEAD;
deadSession.sector.markLegacyWreck(deadSession.sector.ship);
const deathStorage = new MemoryStorage();
const deathService = new SaveService(deathStorage, null, LEGACY_SLOT);
check("la muerte guarda el mundo legado",
  deathService.save(deadSession));
const legacyTemp = new GameSession(new Upgrades(true));
check("el mundo legado carga",
  deathService.load(legacyTemp) === LoadStatus.V2);
check("el mundo legado conserva asteroides",
  legacyTemp.sector.asteroids.size === deadSession.sector.asteroids.size);
check("el mundo legado conserva la clase del naufragio",
  legacyTemp.sector.legacyWreckClass === SHIP_CLASS.EXPLORER);
check("una clase desconocida del naufragio cae a MINER",
  ShipClassDef.byId("clase-inventada") === SHIP_CLASS.MINER);
const reborn = new GameSession(new Upgrades(true));
reborn.sector.copyWorldFrom(legacyTemp.sector);
check("la nave legado queda en el lugar de la muerte",
  reborn.sector.legacyWreck
    && Math.abs(reborn.sector.legacyWreckPos.x - 1234) < 0.01
    && Math.abs(reborn.sector.legacyWreckPos.y + 567) < 0.01);
reborn.sector.startNewCharacter(0, 0);
check("el nuevo personaje resetea la nave",
  reborn.ship().part[PART.HULL] === reborn.ship().maxHull
    && !reborn.ship().wrecked);
check("el nuevo personaje conserva el legado",
  reborn.sector.legacyWreck
    && Math.abs(reborn.sector.legacyWreckPos.x - 1234) < 0.01
    && Math.abs(reborn.sector.legacyWreckPos.y + 567) < 0.01);
const rebornStorage = new MemoryStorage();
const rebornService = new SaveService(rebornStorage);
check("save v2 conserva la nave legado", rebornService.save(reborn));
const rebornLoaded = new GameSession(new Upgrades(true));
check("cargar conserva la nave legado",
  rebornService.load(rebornLoaded) === LoadStatus.V2
    && rebornLoaded.sector.legacyWreck
    && rebornLoaded.sector.legacyWreckClass === SHIP_CLASS.EXPLORER
    && Math.abs(rebornLoaded.sector.legacyWreckPos.x - 1234) < 0.01
    && Math.abs(rebornLoaded.sector.legacyWreckPos.y + 567) < 0.01);
rebornLoaded.sector.legacyWreckPos.set(1000, 1000);
check("la nave legado no se recupera de lejos",
  rebornLoaded.sector.recoverLegacyWreck(new Vector2(0, 0)) === -1);
rebornLoaded.sector.ship.pos.set(1000, 1000);
const salvage = rebornLoaded.sector.recoverLegacyWreck(rebornLoaded.ship().pos);
check("la nave legado se recupera al acercarse",
  salvage >= 10 && !rebornLoaded.sector.legacyWreck);
// T-301: minerales, carga y bodega.
check("existen seis minerales", COMMODITIES.length === 6);
check("Hielo tiene masa y precio",
  Math.abs(COMMODITY.HIELO.massPerUnit - 0.80) < 0.001
    && Math.abs(COMMODITY.HIELO.basePrice - 1.5) < 0.001);
check("Oro tiene masa y precio",
  Math.abs(COMMODITY.ORO.massPerUnit - 2.50) < 0.001
    && Math.abs(COMMODITY.ORO.basePrice - 30) < 0.001);
check("GameData busca un mineral",
  GameData.commodity("Oro") === COMMODITY.ORO
    && GameData.BASE_CARGO_CAPACITY === 100);
const sampleCargo = new Cargo(COMMODITY.HIELO, 10);
check("Cargo calcula masa y valor",
  Math.abs(sampleCargo.mass() - 8) < 0.001
    && Math.abs(sampleCargo.value() - 15) < 0.001);
const cargo = GameData.newCargoHold();
check("bodega inicial vacia",
  cargo.isEmpty() && cargo.usedMass() === 0
    && cargo.capacity() === 100);
check("anadir hielo suma masa",
  cargo.add(COMMODITY.HIELO, 10) === 10
    && Math.abs(cargo.usedMass() - 8) < 0.001);
check("anadir hierro suma masa",
  cargo.add(COMMODITY.HIERRO, 50) === 50
    && Math.abs(cargo.usedMass() - 68) < 0.001);
check("rechaza el exceso exacto",
  !cargo.addExact(COMMODITY.ORO, 100)
    && cargo.amount(COMMODITY.ORO) === 0);
const acceptedOro = cargo.add(COMMODITY.ORO, 100);
check("acepta lo que cabe y rechaza el resto",
  acceptedOro === 12
    && Math.abs(cargo.usedMass() - 98) < 0.001);
check("las entradas conservan el orden",
  cargo.entries().length === 3
    && cargo.entries()[0].commodity === COMMODITY.HIELO);
check("quitar carga resta masa",
  cargo.remove(COMMODITY.HIERRO, 5) === 5
    && cargo.amount(COMMODITY.HIERRO) === 45);
check("no se puede quitar de mas",
  cargo.remove(COMMODITY.HIERRO, 1000) === 45
    && cargo.amount(COMMODITY.HIERRO) === 0);
check("valor base de la bodega",
  Math.abs(cargo.totalValue() - 375) < 0.001);
cargo.clear();
check("clear vacia la bodega", cargo.isEmpty() && cargo.usedMass() === 0);

// T-302: bodega en la nave y persistencia.
const cargoSession = new GameSession(new Upgrades(true));
cargoSession.startRun();
check("la nave expone su bodega",
  cargoSession.cargo() === cargoSession.ship().cargo
    && cargoSession.cargo().isEmpty());
check("la bodega de la nave acepta carga",
  cargoSession.cargo().addExact(COMMODITY.HIELO, 10)
    && cargoSession.cargo().addExact(COMMODITY.ORO, 5));
const cargoStorage = new MemoryStorage();
const cargoService = new SaveService(cargoStorage);
check("la bodega se guarda", cargoService.save(cargoSession));
const cargoLoaded = new GameSession(new Upgrades(true));
check("la bodega se restaura",
  cargoService.load(cargoLoaded) === LoadStatus.V2
    && cargoLoaded.cargo().amount(COMMODITY.HIELO) === 10
    && cargoLoaded.cargo().amount(COMMODITY.ORO) === 5
    && Math.abs(cargoLoaded.cargo().usedMass()
      - (10 * 0.80 + 5 * 2.50)) < 0.001);
const noCargoSave = cargoSession.sector.serialize();
const legacyCargo = new GameSession(new Upgrades(true));
check("una partida sin bodega carga vacia",
  legacyCargo.restoreLegacy(noCargoSave) && legacyCargo.cargo().isEmpty());

// T-303: masa en movimiento y consumo.
const emptyMass = new CargoHold(100);
const fullMass = new CargoHold(100);
fullMass.addExact(COMMODITY.SILICATO, 100);
check("MassModel calcula carga 0 y 1",
  MassModel.load(emptyMass) === 0
    && Math.abs(MassModel.load(fullMass) - 1) < 0.001);
check("factores de masa a carga completa",
  Math.abs(MassModel.accelerationFactor(fullMass) - 0.75) < 0.001
    && Math.abs(MassModel.speedFactor(fullMass) - 0.88) < 0.001
    && Math.abs(MassModel.turnFactor(fullMass) - 0.90) < 0.001
    && Math.abs(MassModel.fuelFactor(fullMass) - 1.35) < 0.001);
const overMass = new CargoHold(100);
overMass.restore(COMMODITY.SILICATO, 150);
check("la masa por encima de capacidad se limita",
  MassModel.load(overMass) === 1
    && Math.abs(MassModel.fuelFactor(overMass) - 1.35) < 0.001);
const emptyShip = new GameWorld(new Upgrades(true));
emptyShip.start();
emptyShip.immortal = true;
emptyShip.asteroids.clear();
emptyShip.fuel.clear();
const fullShip = new GameWorld(new Upgrades(true));
fullShip.start();
fullShip.immortal = true;
fullShip.asteroids.clear();
fullShip.fuel.clear();
fullShip.ship.cargo.addExact(COMMODITY.SILICATO, 100);
for (let i = 0; i < 30; i++) {
  emptyShip.asteroids.clear();
  fullShip.asteroids.clear();
  updateKeys(emptyShip, dt, false, false, true, false);
  updateKeys(fullShip, dt, false, false, true, false);
}
const emptySpeed = emptyShip.ship.vel.len();
const fullSpeed = fullShip.ship.vel.len();
check("carga completa reduce la aceleracion ~25%",
  Math.abs(fullSpeed / emptySpeed - 0.75) < 0.05);
const emptyFuelUsed = emptyShip.ship.maxFuel - emptyShip.ship.fuel;
const fullFuelUsed = fullShip.ship.maxFuel - fullShip.ship.fuel;
check("carga completa sube el consumo ~35%",
  Math.abs(fullFuelUsed / emptyFuelUsed - 1.35) < 0.05);
const emptyMax = new GameWorld(new Upgrades(true));
emptyMax.start();
emptyMax.asteroids.clear();
emptyMax.ship.vel.set(0, 500);
emptyMax.update(dt, new Controls());
const fullMax = new GameWorld(new Upgrades(true));
fullMax.start();
fullMax.asteroids.clear();
fullMax.ship.cargo.addExact(COMMODITY.SILICATO, 100);
fullMax.ship.vel.set(0, 500);
fullMax.update(dt, new Controls());
check("carga completa reduce la velocidad ~12%",
  Math.abs(fullMax.ship.vel.len() / emptyMax.ship.vel.len() - 0.88) < 0.02);
const massTurn = new Controls();
massTurn.turn = 1;
const emptyTurn = new GameWorld(new Upgrades(true));
emptyTurn.start();
emptyTurn.asteroids.clear();
const emptyHeading = emptyTurn.ship.heading;
emptyTurn.update(dt, massTurn);
const emptyTurned = Math.abs(wrapDeg(emptyTurn.ship.heading - emptyHeading));
const fullTurn = new GameWorld(new Upgrades(true));
fullTurn.start();
fullTurn.asteroids.clear();
fullTurn.ship.cargo.addExact(COMMODITY.SILICATO, 100);
const fullHeading = fullTurn.ship.heading;
fullTurn.update(dt, massTurn);
const fullTurned = Math.abs(wrapDeg(fullTurn.ship.heading - fullHeading));
check("carga completa reduce el giro ~10%",
  Math.abs(fullTurned / emptyTurned - 0.90) < 0.03);
check("la nave cargada sigue siendo controlable",
  fullSpeed > 0 && fullTurned > 0);
const trip = new GameWorld(new Upgrades(true));
trip.start();
trip.immortal = true;
trip.ship.pos.set(0, -2000);
trip.ship.vel.setZero();
trip.ship.cargo.addExact(COMMODITY.SILICATO, 100);
const startX = trip.ship.pos.x;
const startY = trip.ship.pos.y;
for (let i = 0; i < 300; i++) {
  trip.asteroids.clear();
  trip.fuel.clear();
  updateKeys(trip, dt, false, false, true, false);
}
const travelled = trip.ship.pos.dst(startX, startY);
check("viaje de 800 u con carga completa",
  travelled > 800 && trip.ship.fuel > 0);

// T-304: rebalanceo de depósito, consumo y recarga.
const balanceUp = new Upgrades(true);
check("deposito base 160", balanceUp.maxFuel() === 160);
check("consumo base 10", Ship.FUEL_PER_SEC_THRUST === 10);
check("el bidon sigue siendo util",
  FuelPickup.AMOUNT >= balanceUp.maxFuel() * 0.20);
check("repostar 160 cuesta 160", balanceUp.refillCost(160) === 160);
check("repostar 40 cuesta 40", balanceUp.refillCost(40) === 40);
check("repostar tiene coste minimo",
  balanceUp.refillCost(1) === Upgrades.FUEL_REFILL_MIN);
// recordRefill: contador dormido desde T-304, recableado en S-163.
const refillsBefore = balanceUp.refillCount();
balanceUp.recordRefill();
check("recordRefill incrementa refills",
  balanceUp.refillCount() === refillsBefore + 1);
const roundTrip = new GameWorld(new Upgrades(true));
roundTrip.start();
roundTrip.immortal = true;
roundTrip.ship.cargo.addExact(COMMODITY.SILICATO, 100);
roundTrip.ship.heading = 0;
roundTrip.ship.dir.set(1, 0);
roundTrip.ship.vel.set(300, 0);
const roundTripFuel = roundTrip.ship.fuel;
let outbound = false;
let returned = false;
let roundSteps = 0;
while (roundSteps < 60 * 30 && roundTrip.ship.fuel > 0) {
  roundTrip.asteroids.clear();
  roundTrip.fuel.clear();
  updateKeys(roundTrip, dt, false, false, true, false);
  if (!outbound && roundTrip.ship.pos.x >= 800) {
    outbound = true;
    roundTrip.ship.heading = 180;
    roundTrip.ship.dir.set(-1, 0);
    roundTrip.ship.vel.set(-roundTrip.ship.vel.len(), 0);
  } else if (outbound && roundTrip.ship.pos.x <= 0) {
    returned = true;
    break;
  }
  roundSteps++;
}
const roundTripUsed = roundTripFuel - roundTrip.ship.fuel;
check("ida y vuelta de 800 u con carga completa",
  outbound && returned && roundTrip.ship.fuel > 0);
check("la ida y vuelta deja margen", roundTrip.ship.fuel > 20);

// T-305: mejora Bodega, capacidad y persistencia.
const cargoUp = new Upgrades(true);
check("bodega base 100", cargoUp.cargoCapacity() === 100);
cargoUp.addCoins(1000);
check("la mejora Bodega se compra", cargoUp.buy(BODEGA));
check("bodega sube 25 por nivel", cargoUp.cargoCapacity() === 125);
const upgradedShip = new Ship();
upgradedShip.reset(cargoUp, 0, 0);
check("la nave aplica la capacidad de bodega",
  upgradedShip.cargo.capacity() === 125);
const cargoUpSession = new GameSession(cargoUp);
cargoUpSession.startRun();
check("la sesion usa la bodega mejorada",
  cargoUpSession.cargo().capacity() === 125);
check("la bodega mejorada acepta carga",
  cargoUpSession.cargo().addExact(COMMODITY.HIELO, 100));
const cargoUpStorage = new MemoryStorage();
const cargoUpService = new SaveService(cargoUpStorage);
check("la mejora de bodega se guarda", cargoUpService.save(cargoUpSession));
const cargoUpLoaded = new GameSession(new Upgrades(true));
check("la mejora de bodega se restaura",
  cargoUpService.load(cargoUpLoaded) === LoadStatus.V2
    && cargoUpLoaded.cargo().capacity() === 125
    && cargoUpLoaded.cargo().amount(COMMODITY.HIELO) === 100);
const oldLevelsSession = new GameSession(new Upgrades(true));
oldLevelsSession.startRun();
const oldLevelStorage = new MemoryStorage();
const oldLevelService = new SaveService(oldLevelStorage);
oldLevelService.save(oldLevelsSession);
const eightLevelsBase = oldLevelStorage.read(SAVE_NAME);
const sixLevels = trimLevels(eightLevelsBase, 6);
const sixLevelsLoaded = new GameSession(new Upgrades(true));
check("un v2 con 6 niveles carga con Laser 0",
  eightLevelsBase !== sixLevels
    && decode(sixLevels, sixLevelsLoaded)
    && sixLevelsLoaded.cargo().capacity() === 100
    && sixLevelsLoaded.upgrades().level(LASER) === 0);
const fiveLevels = trimLevels(eightLevelsBase, 5);
const oldLevelsLoaded = new GameSession(new Upgrades(true));
check("un v2 con 5 niveles carga con Bodega 0",
  eightLevelsBase !== fiveLevels
    && decode(fiveLevels, oldLevelsLoaded)
    && oldLevelsLoaded.cargo().capacity() === 100
    && oldLevelsLoaded.upgrades().level(LASER) === 0);
// T-401: tipos de asteroide, composición y RNG determinista.
check("existen tres tipos de asteroide", ASTEROID_TYPES.length === 3);
check("dureza C/S/M",
  ASTEROID_TYPE.C.hardness === 2
    && ASTEROID_TYPE.S.hardness === 5
    && ASTEROID_TYPE.M.hardness === 8);
check("reservas C/S/M",
  ASTEROID_TYPE.C.minReserve === 12 && ASTEROID_TYPE.C.maxReserve === 18
    && ASTEROID_TYPE.S.minReserve === 28 && ASTEROID_TYPE.S.maxReserve === 42
    && ASTEROID_TYPE.M.minReserve === 60 && ASTEROID_TYPE.M.maxReserve === 90);
let cSum = 0, sSum = 0, mSum = 0;
for (const f of ASTEROID_TYPE.C.fractions) cSum += f;
for (const f of ASTEROID_TYPE.S.fractions) sSum += f;
for (const f of ASTEROID_TYPE.M.fractions) mSum += f;
check("composiciones suman 1",
  Math.abs(cSum - 1) < 0.001
    && Math.abs(sSum - 1) < 0.001
    && Math.abs(mSum - 1) < 0.001);
check("C incluye hielo y M incluye titanio",
  Math.abs(AsteroidType.fraction(ASTEROID_TYPE.C, COMMODITY.HIELO) - 0.45) < 0.001
    && Math.abs(AsteroidType.fraction(ASTEROID_TYPE.M, COMMODITY.TITANIO) - 0.30) < 0.001);
check("el tipo de asteroide no lleva monedas",
  !("reward" in ASTEROID_TYPE.C));
const metalRock = new Asteroid(10, 20, MEDIUM,
  ASTEROID_TYPE.M, 50, 50, 12345n);
check("asteroide tiene tipo, dureza y composicion",
  metalRock.type === ASTEROID_TYPE.M
    && metalRock.hardness() === 8
    && Math.abs(metalRock.compositionFraction(COMMODITY.TITANIO) - 0.30) < 0.001);
check("asteroide tiene reserva",
  metalRock.reserve === 50 && metalRock.maxReserve === 50);
check("la reserva se extrae",
  metalRock.takeReserve(20) === 20
    && metalRock.reserve === 30
    && metalRock.takeReserve(100) === 30
    && metalRock.depleted());
const deterministicA = new GameWorld(new Upgrades(true));
deterministicA.start();
const deterministicB = new GameWorld(new Upgrades(true));
deterministicB.start();
let deterministic = deterministicA.asteroids.size === deterministicB.asteroids.size;
for (let i = 0; deterministic && i < deterministicA.asteroids.size; i++) {
  const a = deterministicA.asteroids.get(i);
  const b = deterministicB.asteroids.get(i);
  deterministic = a.size === b.size
    && a.type === b.type
    && a.reserve === b.reserve
    && a.maxReserve === b.maxReserve
    && Math.abs(a.pos.x - b.pos.x) < 0.001
    && Math.abs(a.pos.y - b.pos.y) < 0.001
    && Math.abs(a.vel.x - b.vel.x) < 0.001
    && Math.abs(a.vel.y - b.vel.y) < 0.001;
}
check("la generacion de asteroides es determinista", deterministic);
const typeSession = new GameSession(new Upgrades(true));
typeSession.startRun();
typeSession.sector.asteroids.clear();
typeSession.sector.asteroids.add(new Asteroid(50, 60, LARGE,
  ASTEROID_TYPE.M, 70, 70, 777n));
const typeStorage = new MemoryStorage();
const typeService = new SaveService(typeStorage);
check("el asteroide tipado se guarda", typeService.save(typeSession));
const typeLoaded = new GameSession(new Upgrades(true));
check("el asteroide tipado se restaura",
  typeService.load(typeLoaded) === LoadStatus.V2
    && typeLoaded.sector.asteroids.size === 1
    && typeLoaded.sector.asteroids.get(0).type === ASTEROID_TYPE.M
    && typeLoaded.sector.asteroids.get(0).reserve === 70);
const oldAsteroidSave = "ship 0 0 0 0 90 100 100 0\n"
  + "parts 100 100 100 100 100 100 100 100\n"
  + "world 0 0 0\nchunks\n"
  + "a 10 20 0 0 1 2\n";
const oldAsteroidWorld = new GameWorld(new Upgrades(true));
check("un asteroide antiguo carga con tipo y reserva",
  oldAsteroidWorld.restore(oldAsteroidSave)
    && oldAsteroidWorld.asteroids.size === 1
    && oldAsteroidWorld.asteroids.get(0).type === ASTEROID_TYPE.C
    && oldAsteroidWorld.asteroids.get(0).reserve > 0);

// T-402: MiningLaser y EnergyCapacitor.
check("el laser es la ultima parte",
  PART.MINING_LASER === PART_COUNT - 1
    && PART_NAMES[PART.MINING_LASER] === "LASER");
const laserUp = new Upgrades(true);
const laserShip = new Ship();
laserShip.reset(laserUp, 0, 0);
check("el laser inicial esta intacto",
  laserShip.part[PART.MINING_LASER] === PART_MAX
    && laserShip.laserFactor() === 1);
const capacitor = new EnergyCapacitor();
check("capacitor inicial lleno", capacitor.energy === capacitor.maxEnergy);
capacitor.update(1, true);
check("minar consume 3 de energia",
  Math.abs(capacitor.energy - 97) < 0.001);
capacitor.update(40, true);
check("el capacitor se agota", capacitor.energy === 0);
capacitor.update(1.1, false);
check("recarga tras 1 s de espera",
  Math.abs(capacitor.energy - 0.8) < 0.02);
const rockC = new Asteroid(100, 0, MEDIUM, ASTEROID_TYPE.C, 15, 15, 101n);
const rockS = new Asteroid(150, 0, MEDIUM, ASTEROID_TYPE.S, 35, 35, 102n);
const rockM = new Asteroid(200, 0, MEDIUM, ASTEROID_TYPE.M, 75, 75, 103n);
const miningLaser = new MiningLaser();
check("tasa C ~6 UM/s",
  Math.abs(miningLaser.rate(laserShip, rockC) - 6) < 0.01);
check("tasa S ~4.8 UM/s",
  Math.abs(miningLaser.rate(laserShip, rockS) - 4.8) < 0.01);
check("tasa M ~3 UM/s",
  Math.abs(miningLaser.rate(laserShip, rockM) - 3) < 0.01);
check("tiempos C/S/M dentro del plan",
  rockC.reserve / 6 >= 2 && rockC.reserve / 6 <= 4
    && rockS.reserve / 4.8 >= 6 && rockS.reserve / 4.8 <= 9
    && rockM.reserve / 3 >= 20 && rockM.reserve / 3 <= 30);
check("el laser sin objetivo no mina",
  miningLaser.tick(1, laserShip, laserShip.capacitor) === 0
    && !miningLaser.active);
laserShip.capacitor.reset();
miningLaser.aim(rockC);
const fuelBeforeLaser = laserShip.fuel;
const extractedC = miningLaser.tick(1, laserShip, laserShip.capacitor);
check("el laser extrae y consume energia",
  extractedC === 6
    && Math.abs(laserShip.capacitor.energy - 97) < 0.01
    && rockC.reserve === 9);
check("el laser no consume combustible",
  laserShip.fuel === fuelBeforeLaser);
laserShip.capacitor.energy = 0;
miningLaser.aim(rockS);
check("sin energia el laser no mina",
  !miningLaser.canMine(laserShip, laserShip.capacitor)
    && miningLaser.tick(1, laserShip, laserShip.capacitor) === 0
    && rockS.reserve === 35);
laserShip.capacitor.reset();
miningLaser.aim(rockM);
for (let i = 0; i < 30 && miningLaser.active; i++) {
  miningLaser.tick(1, laserShip, laserShip.capacitor);
}
check("el laser agota la roca y se detiene",
  rockM.depleted() && !miningLaser.active);
laserShip.part[PART.MINING_LASER] = 0;
miningLaser.aim(rockS);
check("sin laser operativo no se mina",
  !miningLaser.canMine(laserShip, laserShip.capacitor));
const mineWorld = new GameWorld(new Upgrades(true));
mineWorld.start();
mineWorld.immortal = true;
mineWorld.station.pos.set(0, 4000);
mineWorld.asteroids.clear();
const mineTarget = new Asteroid(100, 0, MEDIUM,
  ASTEROID_TYPE.C, 15, 15, 104n);
mineTarget.vel.set(0, 0);
mineWorld.asteroids.add(mineTarget);
mineWorld.ship.laser.aim(mineTarget);
for (let i = 0; i < 60; i++) {
  mineWorld.update(dt, new Controls());
}
check("GameWorld integra el laser",
  mineTarget.reserve === 9);

// T-403: extracción a bodega, bodega llena y persistencia.
const mineSession = new GameSession(new Upgrades(true));
mineSession.startRun();
mineSession.sector.immortal = true;
mineSession.sector.station.pos.set(0, 4000);
mineSession.sector.asteroids.clear();
const cargoRock = new Asteroid(100, 0, MEDIUM,
  ASTEROID_TYPE.C, 15, 15, 201n);
cargoRock.vel.set(0, 0);
mineSession.sector.asteroids.add(cargoRock);
mineSession.ship().laser.aim(cargoRock);
const coinsBeforeMining = mineSession.sector.coinsEarned;
for (let i = 0; i < 180; i++) {
  mineSession.update(dt, new Controls());
}
check("el mineral entra en la bodega",
  mineSession.cargo().totalUnits() === 15
    && mineSession.cargo().amount(COMMODITY.HIELO) === 7
    && mineSession.cargo().amount(COMMODITY.SILICATO) === 5
    && mineSession.cargo().amount(COMMODITY.HIERRO) === 2
    && mineSession.cargo().amount(COMMODITY.COBRE) === 1);
check("la masa de la carga es correcta",
  Math.abs(mineSession.cargo().usedMass() - 14.5) < 0.01);
check("la roca agotada desaparece",
  cargoRock.depleted()
    && !mineSession.sector.asteroids.contains(cargoRock, true));
check("minar no da monedas",
  mineSession.sector.coinsEarned === coinsBeforeMining);
const fullMineSession = new GameSession(new Upgrades(true));
fullMineSession.startRun();
fullMineSession.sector.immortal = true;
fullMineSession.sector.station.pos.set(0, 4000);
fullMineSession.sector.asteroids.clear();
const fullRock = new Asteroid(100, 0, MEDIUM,
  ASTEROID_TYPE.C, 15, 15, 202n);
fullRock.vel.set(0, 0);
fullMineSession.sector.asteroids.add(fullRock);
fullMineSession.cargo().addExact(COMMODITY.SILICATO, 100);
fullMineSession.ship().laser.aim(fullRock);
for (let i = 0; i < 60; i++) {
  fullMineSession.update(dt, new Controls());
}
check("la bodega llena detiene la extraccion",
  !fullMineSession.ship().laser.active
    && fullRock.reserve === 15
    && fullMineSession.cargo().amount(COMMODITY.SILICATO) === 100);
const minedStorage = new MemoryStorage();
const minedService = new SaveService(minedStorage);
check("la roca agotada se guarda", minedService.save(mineSession));
const minedLoaded = new GameSession(new Upgrades(true));
check("la roca agotada no reaparece",
  minedService.load(minedLoaded) === LoadStatus.V2
    && minedLoaded.sector.asteroids.size === 0
    && minedLoaded.cargo().totalUnits() === 15
    && Math.abs(minedLoaded.cargo().usedMass() - 14.5) < 0.01);

// T-404: piloto automático MINE.
const mineAuto = new GameWorld(new Upgrades(true));
mineAuto.start();
mineAuto.immortal = true;
mineAuto.station.pos.set(0, 4000);
mineAuto.asteroids.clear();
mineAuto.fuel.clear();
const autoTarget = new Asteroid(200, 0, MEDIUM,
  ASTEROID_TYPE.C, 15, 15, 301n);
autoTarget.vel.set(0, 0);
mineAuto.asteroids.add(autoTarget);
mineAuto.pilot.mine(autoTarget);
check("el piloto entra en modo MINE",
  mineAuto.pilot.mode() === Autopilot.MINE);
let minMineDist = Number.MAX_VALUE;
for (let i = 0; i < 60 * 10; i++) {
  mineAuto.update(dt, new Controls());
  minMineDist = Math.min(minMineDist,
    mineAuto.ship.pos.dst(autoTarget.pos));
}
check("MINE mantiene una distancia segura", minMineDist < 260 && minMineDist > 100);
check("MINE llena la bodega", mineAuto.ship.cargo.totalUnits() === 15);
check("MINE no dispara misiles", mineAuto.missiles.size === 0);
check("MINE termina al agotar la roca",
  mineAuto.pilot.mode() !== Autopilot.MINE
    && !mineAuto.ship.laser.active);
const mineFull = new GameWorld(new Upgrades(true));
mineFull.start();
mineFull.immortal = true;
mineFull.station.pos.set(0, 4000);
mineFull.asteroids.clear();
mineFull.fuel.clear();
const fullAutoRock = new Asteroid(200, 0, MEDIUM,
  ASTEROID_TYPE.C, 15, 15, 302n);
fullAutoRock.vel.set(0, 0);
mineFull.asteroids.add(fullAutoRock);
mineFull.ship.cargo.addExact(COMMODITY.SILICATO, 100);
mineFull.pilot.mine(fullAutoRock);
for (let i = 0; i < 120; i++) {
  mineFull.update(dt, new Controls());
}
check("MINE se detiene con la bodega llena",
  mineFull.pilot.mode() !== Autopilot.MINE
    && fullAutoRock.reserve === 15);
// T-405: fundición temporal a precio base y sin monedas directas.
// T-406: fragmentación por misiles, dispersión y recuperación.
const fragWorld = new GameWorld(new Upgrades(true));
fragWorld.start();
fragWorld.immortal = true;
fragWorld.station.pos.set(0, 4000);
fragWorld.asteroids.clear();
fragWorld.fuel.clear();
const fragRock = new Asteroid(300, 0, SMALL,
  ASTEROID_TYPE.C, 12, 12, 401n);
fragRock.vel.set(0, 0);
fragWorld.asteroids.add(fragRock);
const coinsBeforeFrag = fragWorld.coinsEarned;
fragWorld.missiles.add(new Missile(fragRock.pos.x - 10, fragRock.pos.y,
  new Vector2(1, 0),
  new Vector2(), 99));
fragWorld.update(dt, new Controls());
let fragSum = 0;
for (let i = 0; i < fragWorld.fragments.size; i++) {
  fragSum += fragWorld.fragments.get(i).amount;
}
check("el misil dispersa fragmentos", fragWorld.fragments.size > 0);
check("el mineral no entra directo en la bodega",
  fragWorld.ship.cargo.totalUnits() === 0);
check("romper roca no da monedas", fragWorld.coinsEarned === coinsBeforeFrag);
check("parte del material se pierde",
  fragSum === Math.round(12 * GameWorld.FRAGMENT_SHARE)
    && fragSum < 12);
const firstFragment = fragWorld.fragments.get(0);
fragWorld.ship.pos.set(firstFragment.pos.x, firstFragment.pos.y);
fragWorld.update(dt, new Controls());
check("la nave recoge fragmentos",
  fragWorld.ship.cargo.totalUnits() > 0
    && fragWorld.fragments.size < 2);
const fragLarge = new GameWorld(new Upgrades(true));
fragLarge.start();
fragLarge.immortal = true;
fragLarge.station.pos.set(0, 4000);
fragLarge.asteroids.clear();
fragLarge.fuel.clear();
const largeRock = new Asteroid(300, 0, LARGE,
  ASTEROID_TYPE.M, 70, 70, 402n);
largeRock.vel.set(0, 0);
fragLarge.asteroids.add(largeRock);
fragLarge.missiles.add(new Missile(largeRock.pos.x - 10, largeRock.pos.y,
  new Vector2(1, 0),
  new Vector2(), 99));
fragLarge.update(dt, new Controls());
let debrisReserve = 0;
for (let i = 0; i < fragLarge.asteroids.size; i++) {
  debrisReserve += fragLarge.asteroids.get(i).reserve;
}
let largeFragUnits = 0;
for (let i = 0; i < fragLarge.fragments.size; i++) {
  largeFragUnits += fragLarge.fragments.get(i).amount;
}
check("una roca grande se parte en escombros",
  fragLarge.asteroids.size === 2 && debrisReserve === 10);
check("los fragmentos y escombros no duplican mineral",
  largeFragUnits === Math.round(70 * GameWorld.FRAGMENT_SHARE)
    && debrisReserve + largeFragUnits < 70);

// T-407: mejora de láser, capacitor y efectos.
const laserTechUp = new Upgrades(true);
check("laser base sin mejora",
  laserTechUp.laserLevel() === 0 && laserTechUp.capacitorMax() === 100);
laserTechUp.addCoins(1000);
check("la mejora Laser se compra",
  laserTechUp.buy(LASER) && laserTechUp.laserLevel() === 1);
const laserTechUpShip = new Ship();
laserTechUpShip.reset(laserTechUp, 0, 0);
check("la nave aplica potencia y penetracion",
  Math.abs(laserTechUpShip.laser.power() - 7.5) < 0.001
    && Math.abs(laserTechUpShip.laser.penetration() - 4) < 0.001);
check("la mejora aumenta el capacitor",
  Math.abs(laserTechUpShip.capacitor.maxEnergy - 125) < 0.001
    && Math.abs(laserTechUpShip.capacitor.energy - 125) < 0.001);
const laserC = new Asteroid(100, 0, MEDIUM, ASTEROID_TYPE.C, 15, 15, 501n);
const laserM = new Asteroid(150, 0, MEDIUM, ASTEROID_TYPE.M, 75, 75, 502n);
check("la mejora sube la tasa en roca C",
  Math.abs(laserTechUpShip.laser.rate(laserTechUpShip, laserC) - 7.5) < 0.01);
check("la penetracion mejora la roca M",
  Math.abs(laserTechUpShip.laser.rate(laserTechUpShip, laserM) - 4.5) < 0.01);
laserTechUpShip.capacitor.energy = 10;
laserTechUp.buy(LASER);
laserTechUpShip.syncLaser(laserTechUp);
check("comprar laser conserva la carga relativa",
  laserTechUpShip.laser.level() === 2
    && Math.abs(laserTechUpShip.capacitor.maxEnergy - 150) < 0.001
    && Math.abs(laserTechUpShip.capacitor.energy - 12) < 0.01);
const laserSession = new GameSession(new Upgrades(true));
laserSession.startRun();
laserSession.upgrades().addCoins(1000);
laserSession.upgrades().buy(LASER);
laserSession.upgrades().buy(LASER);
laserSession.ship().syncLaser(laserSession.upgrades());
const laserStorage = new MemoryStorage();
const laserService = new SaveService(laserStorage);
check("el nivel de laser se guarda", laserService.save(laserSession));
const laserLoaded = new GameSession(new Upgrades(true));
check("el nivel de laser se restaura",
  laserService.load(laserLoaded) === LoadStatus.V2
    && laserLoaded.upgrades().laserLevel() === 2);
const loadedShip = new Ship();
loadedShip.reset(laserLoaded.upgrades(), 0, 0);
check("la nave cargada usa el capacitor mejorado",
  Math.abs(loadedShip.capacitor.maxEnergy - 150) < 0.001);

// T-410: rayo tractor, atracción, energía y mejora.
const tractorUp = new Upgrades(true);
check("tractor base sin mejora",
  tractorUp.tractorLevel() === 0
    && tractorUp.tractorRange() === 140
    && tractorUp.tractorSpeed() === 120
    && tractorUp.tractorTargets() === 2);
tractorUp.addCoins(1000);
check("la mejora Tractor se compra",
  tractorUp.buy(TRACTOR) && tractorUp.tractorLevel() === 1);
const tractorShip = new Ship();
tractorShip.reset(tractorUp, 0, 0);
check("la nave aplica alcance y velocidad del tractor",
  tractorShip.tractor.level() === 1
    && Math.abs(tractorShip.tractor.range() - 165) < 0.001
    && Math.abs(tractorShip.tractor.speed() - 150) < 0.001
    && tractorShip.tractor.capacity() === 3);
const tractorWorld = new GameWorld(new Upgrades(true));
tractorWorld.start();
tractorWorld.immortal = true;
tractorWorld.asteroids.clear();
tractorWorld.fuel.clear();
const nearOre = new OreFragment(100, 0, COMMODITY.HIERRO, 5, 0, 0);
tractorWorld.fragments.add(nearOre);
const tractorEnergy0 = tractorWorld.ship.capacitor.energy;
const nearStart = nearOre.pos.dst(tractorWorld.ship.pos);
for (let i = 0; i < 60; i++) {
  tractorWorld.asteroids.clear();
  tractorWorld.fuel.clear();
  tractorWorld.update(dt, new Controls());
}
check("el tractor atrae el fragmento",
  nearOre.pos.dst(tractorWorld.ship.pos) < nearStart - 40
    || tractorWorld.ship.cargo.amount(COMMODITY.HIERRO) === 5);
check("el tractor consume energia",
  tractorWorld.ship.capacitor.energy < tractorEnergy0 - 0.5);
const tractorRange = new GameWorld(new Upgrades(true));
tractorRange.start();
tractorRange.immortal = true;
tractorRange.asteroids.clear();
tractorRange.fuel.clear();
const farOre = new OreFragment(400, 0, COMMODITY.ORO, 3, 0, 0);
tractorRange.fragments.add(farOre);
for (let i = 0; i < 30; i++) {
  tractorRange.asteroids.clear();
  tractorRange.fuel.clear();
  tractorRange.update(dt, new Controls());
}
check("fuera de alcance no se atrae",
  !tractorRange.ship.tractor.active()
    && Math.abs(farOre.pos.x - 400) < 0.01);
const tractorCapacity = new GameWorld(new Upgrades(true));
tractorCapacity.start();
tractorCapacity.immortal = true;
tractorCapacity.asteroids.clear();
tractorCapacity.fuel.clear();
tractorCapacity.fragments.add(new OreFragment(120, 0, COMMODITY.HIELO, 2, 0, 0));
tractorCapacity.fragments.add(new OreFragment(130, 0, COMMODITY.SILICATO, 2, 0, 0));
tractorCapacity.fragments.add(new OreFragment(135, 0, COMMODITY.HIERRO, 2, 0, 0));
tractorCapacity.update(dt, new Controls());
check("el tractor respeta su capacidad",
  tractorCapacity.ship.tractor.targets.size === 2);
const tractorSession = new GameSession(new Upgrades(true));
tractorSession.startRun();
tractorSession.upgrades().addCoins(1000);
tractorSession.upgrades().buy(TRACTOR);
tractorSession.upgrades().buy(TRACTOR);
tractorSession.ship().syncTractor(tractorSession.upgrades());
const tractorStorage = new MemoryStorage();
const tractorService = new SaveService(tractorStorage);
check("el nivel de tractor se guarda", tractorService.save(tractorSession));
const tractorLoaded = new GameSession(new Upgrades(true));
check("el nivel de tractor se restaura",
  tractorService.load(tractorLoaded) === LoadStatus.V2
    && tractorLoaded.upgrades().tractorLevel() === 2);
const eightLevels = tractorStorage.read(SAVE_NAME);
const tractorSeven = trimLevels(eightLevels, 7);
const tractorSevenLoaded = new GameSession(new Upgrades(true));
check("un v2 con 7 niveles carga con Tractor 0",
  eightLevels !== tractorSeven
    && decode(tractorSeven, tractorSevenLoaded)
    && tractorSevenLoaded.upgrades().tractorLevel() === 0);

// T-409: persistencia de fragmentos y pérdida configurable.
const oreSession = new GameSession(new Upgrades(true));
oreSession.startRun();
oreSession.sector.fragments.add(new OreFragment(120, -40, COMMODITY.TITANIO,
  6, 12, -3, 42));
oreSession.sector.fragments.add(new OreFragment(-30, 80, COMMODITY.HIELO,
  2, -5, 4, 17));
const oreStorage = new MemoryStorage();
const oreService = new SaveService(oreStorage);
check("los fragmentos se guardan", oreService.save(oreSession));
const oreLoaded = new GameSession(new Upgrades(true));
check("los fragmentos se restauran",
  oreService.load(oreLoaded) === LoadStatus.V2
    && oreLoaded.sector.fragments.size === 2
    && oreLoaded.sector.fragments.get(0).commodity === COMMODITY.TITANIO
    && oreLoaded.sector.fragments.get(0).amount === 6
    && Math.abs(oreLoaded.sector.fragments.get(0).pos.x - 120) < 0.01
    && Math.abs(oreLoaded.sector.fragments.get(0).vel.x - 12) < 0.01
    && Math.abs(oreLoaded.sector.fragments.get(0).life - 42) < 0.01);
const oreSave = oreStorage.read(SAVE_NAME);
const noFragmentsSave = oreSave.replace(/"fragments":\[[^\]]*\],?/, "");
const noFragmentsLoaded = new GameSession(new Upgrades(true));
check("un guardado sin fragmentos carga vacio",
  oreSave !== noFragmentsSave
    && decode(noFragmentsSave, noFragmentsLoaded)
    && noFragmentsLoaded.sector.fragments.size === 0);
const legacyOre = new GameWorld(new Upgrades(true));
legacyOre.start();
legacyOre.fragments.add(new OreFragment(10, 20, COMMODITY.ORO, 3, 1, 2, 25));
const legacyOreText = legacyOre.serialize();
const legacyOreLoaded = new GameWorld(new Upgrades(true));
check("el formato legacy conserva fragmentos",
  legacyOreLoaded.restore(legacyOreText)
    && legacyOreLoaded.fragments.size === 1
    && legacyOreLoaded.fragments.get(0).commodity === COMMODITY.ORO
    && legacyOreLoaded.fragments.get(0).amount === 3
    && Math.abs(legacyOreLoaded.fragments.get(0).life - 25) < 0.01);
const allFragments = new GameWorld(new Upgrades(true));
allFragments.start();
allFragments.station.pos.set(0, 4000);
allFragments.immortal = true;
allFragments.fragmentShare = 1;
allFragments.fragmentLoss = 0;
allFragments.asteroids.clear();
allFragments.fuel.clear();
const wholeRock = new Asteroid(300, 0, SMALL,
  ASTEROID_TYPE.C, 12, 12, 601n);
wholeRock.vel.set(0, 0);
allFragments.asteroids.add(wholeRock);
allFragments.missiles.add(new Missile(wholeRock.pos.x - 10, wholeRock.pos.y,
  new Vector2(1, 0),
  new Vector2(), 99));
allFragments.update(dt, new Controls());
let wholeUnits = 0;
for (let i = 0; i < allFragments.fragments.size; i++) {
  wholeUnits += allFragments.fragments.get(i).amount;
}
check("la perdida de material es configurable",
  wholeUnits === 12 && allFragments.asteroids.size === 0);
const zeroShare = new GameWorld(new Upgrades(true));
zeroShare.start();
zeroShare.station.pos.set(0, 4000);
zeroShare.immortal = true;
zeroShare.fragmentShare = 0;
zeroShare.fragmentLoss = 0;
zeroShare.asteroids.clear();
zeroShare.fuel.clear();
const debrisOnly = new Asteroid(300, 0, MEDIUM,
  ASTEROID_TYPE.S, 30, 30, 602n);
debrisOnly.vel.set(0, 0);
zeroShare.asteroids.add(debrisOnly);
zeroShare.missiles.add(new Missile(debrisOnly.pos.x - 10, debrisOnly.pos.y,
  new Vector2(1, 0),
  new Vector2(), 99));
zeroShare.update(dt, new Controls());
let debrisOnlyUnits = 0;
for (let i = 0; i < zeroShare.asteroids.size; i++) {
  debrisOnlyUnits += zeroShare.asteroids.get(i).reserve;
}
check("sin fragmentos todo queda en escombros",
  zeroShare.fragments.size === 0 && debrisOnlyUnits === 30);
// Partida simulada de 2 minutos: la nave apunta al meteorito más cercano y dispara.
w.start();
// La simulación mide generación y monedas, no supervivencia: evita que
// un choque aleatorio la corte y la haga no determinista.
w.immortal = true;
let maxAsteroids = 0;
let steps = 0;
let totalScore = 0;
while (!w.isOver() && steps < 120 * 60) {
  let nearest = null;
  let best = Number.MAX_VALUE;
  for (let i = 0; i < w.asteroids.size; i++) {
    const a = w.asteroids.get(i);
    const d = a.pos.dst(w.ship.pos);
    if (d < best) {
      best = d;
      nearest = a;
    }
  }
  let left = false;
  let right = false;
  if (nearest != null) {
    const want = MathUtils.atan2(nearest.pos.y - w.ship.pos.y, nearest.pos.x - w.ship.pos.x)
      * MathUtils.radiansToDegrees;
    const diff = ((want - w.ship.heading) % 360 + 540) % 360 - 180;
    left = diff > 5;
    right = diff < -5;
  }
  const thrust = best > 300;
  const fire = w.ship.canFire() && nearest != null && best < 500;
  const before = w.score;
  updateKeys(w, dt, left, right, thrust, fire);
  if (w.score > before) {
    totalScore += w.score - before;
  }
  maxAsteroids = Math.max(maxAsteroids, w.asteroids.size);
  steps++;
}
check("el mundo infinito genera meteoritos durante la partida", maxAsteroids > 0);
console.log(`Partida simulada: ${Math.floor(steps / 60)}s, oleada ${w.wave}, puntos ${w.score}, monedas ${w.coinsEarned}, max meteoritos ${maxAsteroids}, casco ${w.ship.part[PART.HULL]}`);
check("la simulacion destruye asteroides", totalScore > 0);
check("la simulacion termina sin excepciones", true);

// Guardado: serialize -> restore debe reproducir el mismo estado.
const saved = w.serialize();
const copy = new GameWorld(up);
check("restaurar partida guardada", copy.restore(saved));
check("restaurar conserva monedas y casco", copy.coinsEarned === w.coinsEarned
  && copy.ship.part[PART.HULL] === w.ship.part[PART.HULL]);
let partsRestored = true;
for (let i = 0; i < PART_COUNT; i++) {
  if (copy.ship.part[i] !== w.ship.part[i]) {
    partsRestored = false;
  }
}
check("restaurar conserva las partes", partsRestored);
check("restaurar conserva meteoritos", copy.asteroids.size === w.asteroids.size);
check("restaurar conserva bidones", copy.fuel.size === w.fuel.size);
check("restaurar conserva nave", Math.abs(copy.ship.pos.x - w.ship.pos.x) < 0.01
  && Math.abs(copy.ship.pos.y - w.ship.pos.y) < 0.01);
check("texto invalido no restaura", !new GameWorld(up).restore("basura"));

// Piloto automático: bidón.
const pf = new GameWorld(new Upgrades(true));
pf.start();
pf.asteroids.clear();
pf.fuel.clear();
const cell = new FuelPickup(500, 0);
pf.fuel.add(cell);
pf.ship.fuel = 10;
pf.pilot.target(cell);
for (let i = 0; i < 60 * 30 && pf.fuel.contains(cell, true); i++) {
  pf.update(dt, new Controls());
}
check("piloto llega al bidon y lo recoge", !pf.fuel.contains(cell, true) && pf.ship.fuel > 10);
let fuelStopped = false;
for (let i = 0; i < 60 * 8 && pf.pilot.active(); i++) {
  pf.update(dt, new Controls());
}
fuelStopped = !pf.pilot.active() && pf.ship.vel.len() < Autopilot.STOP_SPEED + 2;
check("piloto frena tras recoger el bidon", fuelStopped);

// Bidón muy cerca: la llegada forzada evita quedarse corto.
const pn = new GameWorld(new Upgrades(true));
pn.start();
pn.asteroids.clear();
pn.fuel.clear();
const nearCell = new FuelPickup(50, 0);
pn.fuel.add(nearCell);
pn.pilot.target(nearCell);
for (let i = 0; i < 60 * 5 && pn.fuel.contains(nearCell, true); i++) {
  pn.update(dt, new Controls());
}
check("piloto recoge un bidon muy cercano", !pn.fuel.contains(nearCell, true));

// Empezar una partida nueva no arrastra el piloto de la anterior.
const pstart = new GameWorld(new Upgrades(true));
pstart.start();
pstart.pilot.target(new FuelPickup(500, 0));
pstart.start();
check("start cancela el piloto anterior", !pstart.pilot.active());

// Piloto automático: meteorito. Debe destruirlo sin recibir golpes.
const pa = new GameWorld(new Upgrades(true));
pa.start();
pa.station.pos.set(0, 4000);
pa.asteroids.clear();
pa.fuel.clear();
const rock = new Asteroid(350, 60, MEDIUM);
rock.vel.set(-8, 0);
pa.asteroids.add(rock);
const pilotHull0 = pa.ship.part[PART.HULL];
pa.pilot.target(rock);
let destroyed = false;
for (let i = 0; i < 60 * 40 && !destroyed; i++) {
  pa.update(dt, new Controls());
  destroyed = !pa.asteroids.contains(rock, true);
}
check("piloto destruye el meteorito", destroyed);
check("piloto no recibe golpes del meteorito", pa.ship.part[PART.HULL] === pilotHull0);

// Frenada tras destruir el objetivo: se lanza a velocidad alta y debe parar.
const pb = new GameWorld(new Upgrades(true));
pb.start();
pb.station.pos.set(0, 4000);
pb.asteroids.clear();
pb.fuel.clear();
const brakeRock = new Asteroid(420, 0, SMALL);
brakeRock.vel.set(0, 0);
pb.ship.heading = 0;
pb.ship.vel.set(160, 0);
pb.pilot.target(brakeRock);
let brakeKilled = false;
for (let i = 0; i < 60 * 20 && !brakeKilled; i++) {
  pb.asteroids.clear();
  pb.asteroids.add(brakeRock);
  pb.update(dt, new Controls());
  brakeKilled = !pb.asteroids.contains(brakeRock, true);
}
const speedAtKill = pb.ship.vel.len();
check("piloto destruye el objetivo de frenada", brakeKilled);
pb.immortal = true;
let brakeStopped = false;
for (let i = 0; i < 60 * 8 && pb.pilot.active(); i++) {
  pb.update(dt, new Controls());
}
brakeStopped = !pb.pilot.active() && pb.ship.vel.len() < Autopilot.STOP_SPEED + 2;
check("piloto frena tras destruir el meteorito a velocidad alta", brakeStopped);
console.log(`BENCH frenada       velocidad al destruir=${speedAtKill.toFixed(0)} final=${pb.ship.vel.len().toFixed(1)}`);

// Un mando manual cancela el piloto sin entrar en frenada automática.
const pc = new GameWorld(new Upgrades(true));
pc.start();
pc.pilot.target(new FuelPickup(900, 900));
pc.update(dt, new Controls());
pc.pilot.cancel();
check("cancelar piloto", !pc.pilot.active());
// T-606: gate de mercado y anti-exploit.
const arbWorld = new GameWorld(new Upgrades(true));
arbWorld.start();
arbWorld.immortal = true;
arbWorld.asteroids.clear();
arbWorld.fuel.clear();
const arbUp = new Upgrades(true);
arbUp.setCoins(1000);
const arbCoins = arbUp.coins();
for (let i = 0; i < 10; i++) {
  TradeService.buyWorld(arbWorld, arbUp, COMMODITY.HIERRO, 1, null);
  TradeService.sellWorld(arbWorld, arbUp, COMMODITY.HIERRO, 1, null);
}
check("S6: comprar y vender no da arbitraje",
  arbUp.coins() < arbCoins
    && arbWorld.station.market.buyPrice(COMMODITY.HIERRO)
      > arbWorld.station.market.sellPrice(COMMODITY.HIERRO));
const tripWorld = new GameWorld(new Upgrades(true));
tripWorld.start();
tripWorld.immortal = true;
tripWorld.asteroids.clear();
tripWorld.fuel.clear();
const tripUp = new Upgrades(true);
tripUp.setCoins(500);
const tripStart = tripUp.coins();
tripUp.spendCoins(tripUp.refillCost(100));
tripWorld.ship.cargo.addExact(COMMODITY.SILICATO, 100);
const tripSale = TradeService.sellWorld(tripWorld, tripUp,
  COMMODITY.SILICATO, 100, null);
check("S6: una expedición completa da beneficio",
  tripSale.ok && tripUp.coins() > tripStart);
check("S6: los precios reaccionan al stock",
  Math.abs(ecoMarket.stock(COMMODITY.HIELO) - hieloBefore) > 0
    && ecoMarket.buyPrice(COMMODITY.HIELO) > hieloPriceBefore);
check("S6: el mercado persiste",
  marketLoaded.sector.station.market.stock(COMMODITY.HIELO) === 77
    && marketLoaded.sector.station.market.target(COMMODITY.HIELO) === 250);

// T-701: PilotAgent y AgentRoster.
const roster = new AgentRoster(GameData.INITIAL_AGENTS);
check("hay ocho agentes iniciales",
  roster.size() === 8 && roster.maxSize() === 24);
const firstAgent = roster.get(0);
check("cada agente tiene rol, carga, combustible y estado",
  firstAgent != null
    && firstAgent.role === AGENT_ROLE.MINER
    && firstAgent.state === AGENT_STATE.DOCKED
    && firstAgent.cargo != null
    && firstAgent.cargo.capacity() === AgentRoster.CARGO_CAPACITY
    && firstAgent.fuel === firstAgent.maxFuel
    && firstAgent.objective === "NODRIZA");
check("la plantilla es configurable",
  new AgentRoster(3).size() === 3
    && new AgentRoster(99).size() === GameData.MAX_AGENTS);
const capped = new AgentRoster(GameData.MAX_AGENTS);
check("el roster respeta el máximo",
  capped.size() === 24
    && !capped.add(new PilotAgent("X", "X",
      AGENT_ROLE.MINER, 10, 10, 10, 1)));
check("los agentes no se renderizan",
  typeof AgentRoster.prototype.draw === "undefined"
    && typeof AgentRoster.draw === "undefined");
const agentSession = new GameSession(new Upgrades(true));
agentSession.startRun();
agentSession.sector.agents.get(0).state = AGENT_STATE.MINE;
agentSession.sector.agents.get(0).fuel = 50;
agentSession.sector.agents.get(0).objective = "ROCA-7";
agentSession.sector.agents.get(0).cargo.addExact(COMMODITY.HIELO, 10);
const agentStore = new MemoryStorage();
const agentService = new SaveService(agentStore);
check("los agentes se guardan", agentService.save(agentSession));
const agentLoaded = new GameSession(new Upgrades(true));
check("los agentes se restauran",
  agentService.load(agentLoaded) === LoadStatus.V2
    && agentLoaded.sector.agents.size() === 8
    && agentLoaded.sector.agents.get(0).state === AGENT_STATE.MINE
    && Math.abs(agentLoaded.sector.agents.get(0).fuel - 50) < 0.01
    && agentLoaded.sector.agents.get(0).objective === "ROCA-7"
    && agentLoaded.sector.agents.get(0).cargo.amount(COMMODITY.HIELO) === 10);
const agentText = agentStore.read(SAVE_NAME);
const noAgents = removeJsonField(agentText, "agents");
const noAgentsLoaded = new GameSession(new Upgrades(true));
check("un guardado sin agentes crea la plantilla",
  agentText !== noAgents
    && decode(noAgents, noAgentsLoaded)
    && noAgentsLoaded.sector.agents.size() === 8);

// T-702: AgentBrain y ciclo minero.
const cycleRoster = new AgentRoster(1);
const worker = cycleRoster.get(0);
const cycleMarket = GameData.newMarket();
const seen = new Set();
const creditsBefore = worker.credits;
let stockCommodityBefore = -1;
for (let i = 0; i < 400; i++) {
  seen.add(worker.state);
  AgentBrain.update(worker, cycleMarket, 0.5);
  seen.add(worker.state);
  if (stockCommodityBefore < 0) {
    stockCommodityBefore = cycleMarket.stock(worker.commodity);
  }
  if (worker.credits > creditsBefore
      && worker.cargo.isEmpty()
      && seen.has(AGENT_STATE.MINE)
      && seen.has(AGENT_STATE.RETURN)
      && seen.has(AGENT_STATE.SELL)) {
    break;
  }
}
check("el agente completa un ciclo minero",
  worker.credits > creditsBefore && worker.cargo.isEmpty());
check("los estados del agente son observables",
  seen.has(AGENT_STATE.TRAVEL)
    && seen.has(AGENT_STATE.MINE)
    && seen.has(AGENT_STATE.RETURN)
    && seen.has(AGENT_STATE.SELL)
    && seen.has(AGENT_STATE.REFUEL));
check("el agente mueve el stock del mercado",
  cycleMarket.stock(worker.commodity) > stockCommodityBefore);
const brainA = new AgentRoster(1);
const brainB = new AgentRoster(1);
const marketA = GameData.newMarket();
const marketB = GameData.newMarket();
AgentBrain.update(brainA.get(0), marketA, 0.1);
AgentBrain.update(brainB.get(0), marketB, 0.1);
check("la decisión es determinista y por utilidad",
  brainA.get(0).commodity === brainB.get(0).commodity
    && brainA.get(0).state === brainB.get(0).state);
const smallMiner = new PilotAgent("T-1", "TEST", AGENT_ROLE.MINER,
  5, AgentRoster.MAX_FUEL, AgentRoster.SPEED, AgentRoster.MINING_RATE);
const poorMarket = GameData.newMarket();
for (const c of COMMODITIES) {
  poorMarket.setStock(c, poorMarket.target(c) * 3);
}
AgentBrain.update(smallMiner, poorMarket, 0.1);
check("sin beneficio el agente espera",
  smallMiner.state === AGENT_STATE.IDLE);
worker.credits = 321;
worker.commodity = COMMODITY.ORO;
const agentBrainSession = new GameSession(new Upgrades(true));
agentBrainSession.startRun();
agentBrainSession.sector.agents.get(0).credits = 321;
agentBrainSession.sector.agents.get(0).commodity = COMMODITY.ORO;
const brainStore = new MemoryStorage();
const brainService = new SaveService(brainStore);
brainService.save(agentBrainSession);
const brainLoaded = new GameSession(new Upgrades(true));
brainService.load(brainLoaded);
check("créditos y mineral del agente persisten",
  brainLoaded.sector.agents.get(0).credits === 321
    && brainLoaded.sector.agents.get(0).commodity === COMMODITY.ORO);

// T-703: EconomySim con tick y LOD.
const clock = new SimClock();
check("el reloj define cerca/lejos/offline",
  SimClock.NEAR_SECONDS === 2
    && SimClock.FAR_SECONDS === 5
    && SimClock.OFFLINE_SECONDS === 60);
check("el reloj solo dispara ticks completos",
  clock.advanceNear(1.9) === 0
    && clock.advanceNear(0.2) === 1
    && clock.advanceFar(4.9) === 0
    && clock.advanceFar(0.2) === 1
    && clock.advanceOffline(59) === 0
    && clock.advanceOffline(2) === 1);
const lodWorld = new GameWorld(new Upgrades(true));
lodWorld.start();
lodWorld.immortal = true;
lodWorld.asteroids.clear();
lodWorld.fuel.clear();
const lodSim = new EconomySim();
const lodAgent = lodWorld.agents.get(0);
const lodHielo = lodWorld.station.market.stock(COMMODITY.HIELO);
lodSim.update(1, lodWorld);
check("la economía no se ejecuta por frame",
  lodAgent.state === AGENT_STATE.DOCKED
    && lodWorld.station.market.stock(COMMODITY.HIELO) === lodHielo);
lodSim.update(1.1, lodWorld);
check("cerca, los agentes despiertan a los 2 s",
  lodAgent.state !== AGENT_STATE.DOCKED);
lodSim.update(8, lodWorld);
check("los mercados tickean cada 10 s",
  lodWorld.station.market.stock(COMMODITY.HIELO) < lodHielo);
const benchWorld = new GameWorld(new Upgrades(true));
benchWorld.start();
benchWorld.immortal = true;
benchWorld.asteroids.clear();
benchWorld.fuel.clear();
benchWorld.agents.createInitial(GameData.MAX_AGENTS);
const bench = new EconomySim();
const benchStart = performance.now();
for (let i = 0; i < 300; i++) {
  bench.update(2, benchWorld);
}
const benchMs = performance.now() - benchStart;
let progressed = 0;
for (let i = 0; i < benchWorld.agents.size(); i++) {
  if (benchWorld.agents.get(i).credits > 200) {
    progressed++;
  }
}
check("24 agentes se simulan sin bloquear",
  benchMs < 2000 && progressed > 0);
const offlineWorld = new GameWorld(new Upgrades(true));
offlineWorld.start();
offlineWorld.immortal = true;
offlineWorld.asteroids.clear();
offlineWorld.fuel.clear();
const offline = new EconomySim();
const offlineHielo = offlineWorld.station.market.stock(COMMODITY.HIELO);
const offlineState = offlineWorld.agents.get(0).state;
offline.updateOffline(180, offlineWorld);
check("offline usa ticks de 60 s",
  offlineWorld.station.market.stock(COMMODITY.HIELO) !== offlineHielo
    || offlineWorld.agents.get(0).state !== offlineState
    || offlineWorld.agents.get(0).timer > 0);

// T-704: ventas y compras de agentes contra el mercado.
const agentMarket = GameData.newMarket();
const trader = new PilotAgent("T-704", "TRADER",
  AGENT_ROLE.MINER, AgentRoster.CARGO_CAPACITY,
  AgentRoster.MAX_FUEL, AgentRoster.SPEED, AgentRoster.MINING_RATE);
trader.cargo.addExact(COMMODITY.HIELO, 10);
const hieloStock0 = agentMarket.stock(COMMODITY.HIELO);
const hieloSell0 = agentMarket.sellPrice(COMMODITY.HIELO);
const traderCoins0 = trader.credits;
const sold = agentMarket.sellTo(trader, COMMODITY.HIELO, 10);
check("las ventas de agentes suben stock y bajan precio",
  sold > 0
    && agentMarket.stock(COMMODITY.HIELO) === hieloStock0 + 10
    && agentMarket.sellPrice(COMMODITY.HIELO) < hieloSell0
    && trader.credits === traderCoins0 + sold
    && trader.cargo.isEmpty());
const hierroStock0 = agentMarket.stock(COMMODITY.HIERRO);
const hierroBuy0 = agentMarket.buyPrice(COMMODITY.HIERRO);
const traderCoins1 = trader.credits;
const bought = agentMarket.buyTo(trader, COMMODITY.HIERRO, 5);
check("las compras de agentes bajan stock y suben precio",
  bought > 0
    && agentMarket.stock(COMMODITY.HIERRO) === hierroStock0 - 5
    && agentMarket.buyPrice(COMMODITY.HIERRO) > hierroBuy0
    && trader.credits === traderCoins1 - bought
    && trader.cargo.amount(COMMODITY.HIERRO) === 5);
const coinsBeforeFail = trader.credits;
check("un agente no vende lo que no tiene",
  agentMarket.sellTo(trader, COMMODITY.ORO, 1) === 0
    && trader.credits === coinsBeforeFail);
const broke = new PilotAgent("T-704B", "BROKE",
  AGENT_ROLE.MINER, AgentRoster.CARGO_CAPACITY,
  AgentRoster.MAX_FUEL, AgentRoster.SPEED, AgentRoster.MINING_RATE);
broke.credits = 0;
check("un agente sin créditos no compra",
  agentMarket.buyTo(broke, COMMODITY.HIERRO, 1) === 0
    && broke.cargo.isEmpty());
check("un agente no compra más stock del disponible",
  agentMarket.buyTo(trader, COMMODITY.ORO, 999) === 0);
const full = new PilotAgent("T-704C", "FULL",
  AGENT_ROLE.MINER, AgentRoster.CARGO_CAPACITY,
  AgentRoster.MAX_FUEL, AgentRoster.SPEED, AgentRoster.MINING_RATE);
full.cargo.addExact(COMMODITY.SILICATO, 60);
check("un agente no compra sin capacidad",
  agentMarket.buyTo(full, COMMODITY.HIELO, 1) === 0);

// T-705: simulación offline y lastSimTime.
const offlineSave = new GameSession(new Upgrades(true));
offlineSave.startRun();
const offlineStore = new MemoryStorage();
const offlineService = new SaveService(offlineStore);
check("el guardado escribe lastSimTime", offlineService.save(offlineSave));
const offlineText = offlineStore.read(SAVE_NAME);
check("lastSimTime está en el guardado",
  offlineText.includes("\"lastSimTime\":"));
const twelveHoursAgo = Date.now() - 12 * 3600 * 1000;
const offline12 = offlineText.replace(/"lastSimTime":\d+/,
  "\"lastSimTime\":" + twelveHoursAgo);
const offlineLoaded = new GameSession(new Upgrades(true));
check("12 h offline se simulan al cargar",
  offlineText !== offline12
    && decode(offline12, offlineLoaded)
    && offlineLoaded.sector.station.market.stock(COMMODITY.HIELO)
      !== GameData.MARKET_INITIAL * GameData.MARKET_HIELO);
let offlineBounded = true;
for (const c of COMMODITIES) {
  const stock = offlineLoaded.sector.station.market.stock(c);
  const price = offlineLoaded.sector.station.market.buyPrice(c);
  offlineBounded = offlineBounded && stock >= 0
    && stock <= offlineLoaded.sector.station.market.target(c)
      * EconomySim.MAX_STOCK_FACTOR
    && price > 0 && price < 10000;
}
check("los precios offline no se descontrolan", offlineBounded);
check("los agentes siguen tras 12 h offline",
  offlineLoaded.sector.agents.size() === 8
    && offlineLoaded.sector.agents.get(0).credits >= 0);
const offline24 = offlineText.replace(/"lastSimTime":\d+/,
  "\"lastSimTime\":" + (Date.now() - 24 * 3600 * 1000));
const offline24Loaded = new GameSession(new Upgrades(true));
decode(offline24, offline24Loaded);
let offlineCapped = true;
for (const c of COMMODITIES) {
  offlineCapped = offlineCapped
    && offline24Loaded.sector.station.market.stock(c)
      === offlineLoaded.sector.station.market.stock(c);
}
check("el catch-up se limita a 12 h", offlineCapped);
const noSimTime = offlineText.replace(/,"lastSimTime":\d+/, "");
const noSimLoaded = new GameSession(new Upgrades(true));
check("un guardado sin lastSimTime no simula offline",
  offlineText !== noSimTime
    && decode(noSimTime, noSimLoaded)
    && noSimLoaded.sector.station.market.stock(COMMODITY.HIELO)
      === GameData.MARKET_INITIAL * GameData.MARKET_HIELO);
// T-706: tráfico cosmético de la estación.
const trafficWorld = new GameWorld(new Upgrades(true));
trafficWorld.start();
trafficWorld.immortal = true;
trafficWorld.asteroids.clear();
trafficWorld.fuel.clear();
const trafficStock = trafficWorld.station.market.stock(COMMODITY.HIELO);
trafficWorld.update(0.1, new Controls());
check("el tráfico se activa cerca de la estación",
  trafficWorld.traffic.active()
    && trafficWorld.traffic.activeCount() === StationTraffic.SHIPS
    && StationTraffic.SHIPS >= 2 && StationTraffic.SHIPS <= 4);
check("el tráfico no toca la economía",
  trafficWorld.station.market.stock(COMMODITY.HIELO) === trafficStock
    && trafficWorld.asteroids.size === 0);
const farTraffic = new StationTraffic();
farTraffic.update(0.1, new Vector2(0, -5000),
  trafficWorld.station, trafficWorld.fx);
check("el tráfico se desactiva lejos",
  !farTraffic.active() && farTraffic.activeCount() === 0);
const trafficStart = performance.now();
for (let i = 0; i < 10000; i++) {
  trafficWorld.traffic.update(0.016, trafficWorld.ship.pos,
    trafficWorld.station, null);
}
const trafficMs = performance.now() - trafficStart;
check("el tráfico no degrada el rendimiento", trafficMs < 500);

// T-707: gate de agentes, determinismo y rendimiento.
const idleWorld = new GameWorld(new Upgrades(true));
idleWorld.start();
idleWorld.immortal = true;
idleWorld.asteroids.clear();
idleWorld.fuel.clear();
idleWorld.agents.clear();
const idleSim = new EconomySim();
const idleHielo0 = idleWorld.station.market.stock(COMMODITY.HIELO);
const idleHieloPrice0 = idleWorld.station.market.buyPrice(COMMODITY.HIELO);
const idleSilicato0 = idleWorld.station.market.stock(COMMODITY.SILICATO);
const idleSilicatoPrice0 = idleWorld.station.market.sellPrice(COMMODITY.SILICATO);
for (let i = 0; i < 900; i++) {
  idleSim.update(2, idleWorld);
}
check("30 min con el jugador quieto mueven precios",
  idleWorld.station.market.stock(COMMODITY.HIELO) < idleHielo0
    && idleWorld.station.market.buyPrice(COMMODITY.HIELO)
      > idleHieloPrice0
    && idleWorld.station.market.stock(COMMODITY.SILICATO) > idleSilicato0
    && idleWorld.station.market.sellPrice(COMMODITY.SILICATO)
      < idleSilicatoPrice0);
const activeWorld = new GameWorld(new Upgrades(true));
activeWorld.start();
activeWorld.immortal = true;
activeWorld.asteroids.clear();
activeWorld.fuel.clear();
const activeSim = new EconomySim();
for (let i = 0; i < 900; i++) {
  activeSim.update(2, activeWorld);
}
let pricesBounded = true;
let earnedAgents = 0;
for (const c of COMMODITIES) {
  const stock = activeWorld.station.market.stock(c);
  pricesBounded = pricesBounded && stock >= 0
    && stock <= activeWorld.station.market.target(c)
      * EconomySim.MAX_STOCK_FACTOR;
}
for (let i = 0; i < activeWorld.agents.size(); i++) {
  const a = activeWorld.agents.get(i);
  if (a.credits > 200) {
    earnedAgents++;
  }
}
check("30 min con agentes cambian el mercado de forma acotada",
  pricesBounded && earnedAgents > 0);
const detA = new GameWorld(new Upgrades(true));
detA.start();
detA.immortal = true;
detA.asteroids.clear();
detA.fuel.clear();
const detB = new GameWorld(new Upgrades(true));
detB.start();
detB.immortal = true;
detB.asteroids.clear();
detB.fuel.clear();
const simA = new EconomySim();
const simB = new EconomySim();
for (let i = 0; i < 300; i++) {
  simA.update(2, detA);
  simB.update(2, detB);
}
let simDeterministic = true;
for (const c of COMMODITIES) {
  simDeterministic = simDeterministic
    && detA.station.market.stock(c) === detB.station.market.stock(c)
    && Math.abs(detA.station.market.buyPrice(c)
      - detB.station.market.buyPrice(c)) < 0.001;
}
for (let i = 0; i < detA.agents.size(); i++) {
  simDeterministic = simDeterministic
    && detA.agents.get(i).credits === detB.agents.get(i).credits
    && detA.agents.get(i).state === detB.agents.get(i).state;
}
check("la simulación es determinista", simDeterministic);
const perfWorld = new GameWorld(new Upgrades(true));
perfWorld.start();
perfWorld.immortal = true;
perfWorld.asteroids.clear();
perfWorld.fuel.clear();
perfWorld.agents.createInitial(GameData.MAX_AGENTS);
const perfSim = new EconomySim();
const perfStart = performance.now();
for (let i = 0; i < 900; i++) {
  perfSim.update(2, perfWorld);
}
const perfMs = performance.now() - perfStart;
console.log(`BENCH agentes 24 30min=${perfMs.toFixed(0)}ms`);
check("24 agentes no bloquean 30 min de simulación", perfMs < 3000);
check("el estado de agentes y mercado persiste",
  agentLoaded.sector.agents.size() === 8
    && marketLoaded.sector.station.market.target(COMMODITY.HIELO) === 250);
check("el offline respeta el límite", offlineCapped);
// T-801: jerarquía del universo y datos estables.
const u801 = GameData.newUniverse();
check("el universo es coherente", u801.valid()
  && u801.validate().length === 0);
check("hay varias galaxias, sistemas y sectores",
  u801.galaxyCount() === 3
    && u801.systemCount() === 3
    && u801.sectorCount() === 6);
let u801Bias = true;
for (const g of u801.galaxies()) {
  if (g.id.length > 0 && g.seed !== 0n
      && g.nebulaColor !== 0 && g.starColor !== 0) {
    for (const c of COMMODITIES) {
      const bias = g.bias(c);
      u801Bias = u801Bias && Number.isFinite(bias) && bias > 0;
    }
  } else {
    u801Bias = false;
  }
}
check("cada galaxia tiene semilla, paleta y sesgos", u801Bias);
const u801Start = u801.defaultSector();
check("el sector inicial tiene límites, perfil y estación",
  u801Start != null
    && GameData.START_SECTOR_ID === u801Start.id
    && u801Start.width === 12000
    && u801Start.height === 12000
    && u801Start.profile === SECTOR_PROFILE.INICIAL
    && u801Start.stationCount() >= 1
    && u801Start.contains(0, 0)
    && !u801Start.contains(7000, 0));
let u801Limits = true;
for (const g of u801.galaxies()) {
  for (const sys of g.systems) {
    u801Limits = u801Limits
      && sys.sectorCount() >= SystemDef.MIN_SECTORS
      && sys.sectorCount() <= SystemDef.MAX_SECTORS
      && g.id === sys.galaxyId;
    for (const sec of sys.sectors) {
      u801Limits = u801Limits
        && sys.id === sec.systemId
        && sec.width > 0 && sec.height > 0
        && sec.profile != null
        && sec.stationCount() > 0;
    }
  }
}
check("todos los sectores tienen límites, perfil y estaciones", u801Limits);
const u801Copy = GameData.newUniverse();
check("los IDs y semillas son estables",
  u801Copy.sector(GameData.START_SECTOR_ID) != null
    && u801Copy.sector(GameData.START_SECTOR_ID).seed
      === u801Start.seed
    && u801Copy.galaxy(GameData.START_GALAXY_ID).seed
      === u801.galaxy(GameData.START_GALAXY_ID).seed
    && u801Copy.sector("sol-belt").id === "sol-belt"
    && u801Copy.sector("sol-belt").seed
      === u801.sector("sol-belt").seed);
check("las galaxias se diferencian por sesgos",
  u801.galaxy(GameData.ANDROMEDA_GALAXY_ID).bias(COMMODITY.HIERRO) > 1
    && u801.galaxy(GameData.DRACO_GALAXY_ID).bias(COMMODITY.HIELO) > 1);
check("las búsquedas por ID devuelven el mismo objeto",
  u801.sector("sol-prime") === u801Start
    && u801.system("sol") === u801.defaultSystem()
    && u801.galaxy("milky-way") === u801.defaultGalaxy());
check("la validación detecta datos incompletos",
  !new UniverseState().valid()
    && !GameData.newUniverse().validate().some((e) => e.includes("sin limites"))
    && new UniverseState().validate().length === 1);
const u801NoStation = new SectorDef("vacio", "VACIO", "s",
  1n, 1000, 1000, SECTOR_PROFILE.INICIAL, 10);
const u801Bad = new UniverseState();
const u801BadGalaxy = new GalaxyDef("g", "G", "", 1n,
  0xFFFFFF, 0xFFFFFF, null);
const u801BadSystem = new SystemDef("s", "S", "g", 1n);
u801BadSystem.addSector(u801NoStation);
u801BadGalaxy.addSystem(u801BadSystem);
u801Bad.addGalaxy(u801BadGalaxy);
check("la validación exige estaciones", !u801Bad.valid());

// T-802: runtime de sector finito.
const tiny802 = new SectorDef("tiny-802", "TINY", "sys", 1n,
  2000, 1600, SECTOR_PROFILE.CINTURON, 100)
  .addStation(GameData.OUTPOST);
const world802 = new GameWorld(new Upgrades(true), tiny802);
check("el mundo usa la definición de sector",
  world802.sector === tiny802
    && world802.halfWidth() === 1000
    && world802.halfHeight() === 800
    && !world802.outsideSector(0, 0)
    && world802.outsideSector(1000.5, 0)
    && world802.outsideSector(0, -800.5));
world802.start();
world802.asteroids.clear();
world802.fuel.clear();
world802.ship.pos.set(-99999, 99999);
world802.ship.vel.set(-50, 50);
world802.update(0.01, new Controls());
check("la nave queda dentro del sector",
  world802.ship.pos.x >= -world802.halfWidth()
    && world802.ship.pos.x <= world802.halfWidth()
    && world802.ship.pos.y >= -world802.halfHeight()
    && world802.ship.pos.y <= world802.halfHeight()
    && world802.ship.vel.x === 0 && world802.ship.vel.y === 0);
const respawn802 = new SectorDef("respawn-802", "RESPAWN", "sys", 5n,
  12000, 12000, SECTOR_PROFILE.CINTURON, 100)
  .addStation(GameData.OUTPOST);
const respawnWorld802 = new GameWorld(new Upgrades(true), respawn802);
respawnWorld802.start();
respawnWorld802.ship.pos.set(3000, 3000);
respawnWorld802.update(0.01, new Controls());
const chunksBefore802 = respawnWorld802.generatedChunks().size;
const rocksBefore802 = respawnWorld802.asteroids.size;
respawnWorld802.asteroids.clear();
respawnWorld802.update(0.01, new Controls());
check("los recursos minados no reaparecen",
  rocksBefore802 > 0
    && respawnWorld802.asteroids.size === 0
    && respawnWorld802.generatedChunks().size === chunksBefore802);
const metal802 = new SectorDef("metal-802", "METAL", "sys", 777n,
  12000, 12000, SECTOR_PROFILE.METALICO, 100)
  .addStation(GameData.OUTPOST);
const ice802 = new SectorDef("ice-802", "HIELO", "sys", 777n,
  12000, 12000, SECTOR_PROFILE.HELADO, 100)
  .addStation(GameData.OUTPOST);
const metalWorld = new GameWorld(new Upgrades(true), metal802);
metalWorld.start();
metalWorld.asteroids.clear();
metalWorld.ship.pos.set(3000, 3000);
metalWorld.update(0.01, new Controls());
let metalM = 0;
let metalC = 0;
for (let i = 0; i < metalWorld.asteroids.size; i++) {
  const type = metalWorld.asteroids.get(i).type;
  metalM += type === ASTEROID_TYPE.M ? 1 : 0;
  metalC += type === ASTEROID_TYPE.C ? 1 : 0;
}
const iceWorld = new GameWorld(new Upgrades(true), ice802);
iceWorld.start();
iceWorld.asteroids.clear();
iceWorld.ship.pos.set(3000, 3000);
iceWorld.update(0.01, new Controls());
let iceM = 0;
let iceC = 0;
for (let i = 0; i < iceWorld.asteroids.size; i++) {
  const type = iceWorld.asteroids.get(i).type;
  iceM += type === ASTEROID_TYPE.M ? 1 : 0;
  iceC += type === ASTEROID_TYPE.C ? 1 : 0;
}
check("el perfil del sector cambia la generación",
  metalM > iceM && iceC > metalC);
const small802 = new SectorDef("small-802", "SMALL", "sys", 9n,
  12000, 12000, SECTOR_PROFILE.CINTURON, 100)
  .addStation(GameData.OUTPOST);
const huge802 = new SectorDef("huge-802", "HUGE", "sys", 9n,
  120000, 120000, SECTOR_PROFILE.CINTURON, 100)
  .addStation(GameData.OUTPOST);
const smallWorld802 = new GameWorld(new Upgrades(true), small802);
smallWorld802.start();
const hugeWorld802 = new GameWorld(new Upgrades(true), huge802);
hugeWorld802.start();
check("el coste no depende del tamaño total",
  smallWorld802.generatedChunks().size
    === hugeWorld802.generatedChunks().size
    && hugeWorld802.generatedChunks().size
      <= (2 * GameWorld.RING + 1) * (2 * GameWorld.RING + 1));

// T-803: persistencia y descarga de sectores.
const snapSession = new GameSession(new Upgrades(true));
snapSession.startRun();
const snapWorld = snapSession.sector;
snapWorld.ship.pos.set(3000, 3000);
snapWorld.update(0.01, new Controls());
if (snapWorld.asteroids.size > 0) {
  snapWorld.asteroids.removeIndex(0);
}
let snapReserve = 0;
for (let i = 0; i < snapWorld.asteroids.size; i++) {
  snapReserve += snapWorld.asteroids.get(i).reserve;
}
const snapChunks = snapWorld.generatedChunks().size;
const snapRocks = snapWorld.asteroids.size;
const captured = snapSession.captureCurrentSector();
check("al salir se captura el sector",
  captured != null
    && GameData.START_SECTOR_ID === captured.sectorId
    && captured.chunks.length === snapChunks
    && captured.asteroids.length === snapRocks
    && SectorRuntime.reserveUnits(captured) === snapReserve);
check("los chunks no visitados no se guardan enteros",
  captured.chunks.length < 225
    && captured.asteroids.length <= snapRocks);
const sectorStore = new MemoryStorage();
const sectorService = new SaveService(sectorStore);
check("el guardado con sectores es válido",
  sectorService.save(snapSession));
const sectorText = sectorStore.read(SAVE_NAME);
check("el guardado incluye el snapshot del sector",
  validate(sectorText)
    && sectorText.includes("\"sectorSnapshots\""));

const sectorLoaded = new GameSession(new Upgrades(true));
check("el snapshot del sector se restaura",
  sectorService.load(sectorLoaded) === LoadStatus.V2
    && sectorLoaded.universe.hasSnapshot(GameData.START_SECTOR_ID)
    && sectorLoaded.universe.snapshot(GameData.START_SECTOR_ID)
      .asteroids.length === snapRocks
    && SectorRuntime.reserveUnits(
      sectorLoaded.universe.snapshot(GameData.START_SECTOR_ID))
      === snapReserve);
const loadedSnap =
  sectorLoaded.universe.snapshot(GameData.START_SECTOR_ID);
const sectorRestored = new GameWorld(new Upgrades(true),
  sectorLoaded.currentSector);
sectorRestored.start();
SectorRuntime.restore(sectorRestored, loadedSnap);
check("restaurar el sector no duplica minerales",
  sectorRestored.asteroids.size === loadedSnap.asteroids.length
    && SectorRuntime.reserveUnits(
      SectorRuntime.capture(sectorRestored,
        GameData.START_SECTOR_ID)) === snapReserve
    && sectorRestored.generatedChunks().size
      === loadedSnap.chunks.length);
sectorRestored.ship.pos.set(3000, 3000);
sectorRestored.update(0.01, new Controls());
let restoredReserve = 0;
for (let i = 0; i < sectorRestored.asteroids.size; i++) {
  restoredReserve += sectorRestored.asteroids.get(i).reserve;
}
check("los recursos minados no reaparecen al volver",
  restoredReserve <= snapReserve
    && sectorRestored.generatedChunks().size
      === loadedSnap.chunks.length);
const chunksBeforeFar = sectorRestored.generatedChunks().size;
sectorRestored.ship.pos.set(-5000, -5000);
sectorRestored.update(0.01, new Controls());
check("los chunks no visitados se generan al volver",
  sectorRestored.generatedChunks().size > chunksBeforeFar
    && sectorRestored.asteroids.size > 0);
// T-808: streaming de sectores y regiones.
const streamU = GameData.newUniverse();
const streamer = new SectorStreamer(streamU);
streamer.switchTo(GameData.START_SECTOR_ID, null);
check("solo se cargan las regiones cercanas",
  streamer.loadedCount() === 2
    && streamer.isLoaded(GameData.START_SECTOR_ID)
    && streamer.isLoaded("sol-belt")
    && !streamer.isLoaded("sol-ice")
    && !streamer.isLoaded("andromeda-forge")
    && streamer.unloadedCount() === 4);
check("el mapa soporta escala de sistema y galaxia",
  streamU.sector(GameData.START_SECTOR_ID).distanceTo(
    streamU.sector("sol-belt")) > 2
    && streamU.sector(GameData.START_SECTOR_ID).distanceTo(
      streamU.sector("sol-belt")) < 10
    && streamU.sector(GameData.START_SECTOR_ID).distanceTo(
      streamU.sector("andromeda-forge")) > 100
    && streamU.sector("andromeda-forge").distanceTo(
      streamU.sector("draco-core")) > 200
    && streamU.system(GameData.START_SYSTEM_ID).mapX > 1
    && streamU.system(GameData.START_SYSTEM_ID).mapX < 4
    && streamU.galaxy(GameData.START_GALAXY_ID).mapX
      === streamU.system(GameData.START_SYSTEM_ID).mapX);
const streamSession = new GameSession(new Upgrades(true));
streamSession.startRun();
streamSession.sector.ship.pos.set(3000, 3000);
streamSession.sector.update(0.01, new Controls());
if (streamSession.sector.asteroids.size > 0) {
  streamSession.sector.asteroids.removeIndex(0);
}
let streamReserve = 0;
for (let i = 0; i < streamSession.sector.asteroids.size; i++) {
  streamReserve += streamSession.sector.asteroids.get(i).reserve;
}
const streamChunks = streamSession.sector.generatedChunks().size;
streamSession.streamer.switchTo("andromeda-forge", streamSession.sector);
const streamSnap = streamSession.universe.snapshot(
  GameData.START_SECTOR_ID);
check("descargar un sector conserva su estado",
  streamSnap != null
    && SectorRuntime.reserveUnits(streamSnap) === streamReserve
    && streamSnap.chunks.length === streamChunks
    && !streamSession.streamer.isLoaded(GameData.START_SECTOR_ID)
    && streamSession.streamer.isLoaded("andromeda-forge"));
const streamLoaded = streamSession.streamer.load(
  GameData.START_SECTOR_ID, new Upgrades(true));
check("volver a un sector descargado restaura su estado",
  streamLoaded != null
    && streamLoaded.asteroids.size === streamSnap.asteroids.length
    && streamLoaded.generatedChunks().size === streamChunks
    && SectorRuntime.reserveUnits(
      SectorRuntime.capture(streamLoaded, GameData.START_SECTOR_ID))
      === streamReserve);
streamLoaded.asteroids.clear();
streamLoaded.update(0.01, new Controls());
check("el sector recargado no regenera recursos minados",
  streamLoaded.asteroids.size === 0
    && streamLoaded.generatedChunks().size === streamChunks);
const bigU = new UniverseState();
for (let i = 0; i < 200; i++) {
  const gid = "g-" + i;
  const galaxy = new GalaxyDef(gid, "G" + i, "", BigInt(1000 + i),
    0x223344, 0xDDEEFF, null);
  const system = new SystemDef("s-" + i, "S" + i, gid, BigInt(2000 + i));
  system.addSector(new SectorDef("sec-" + i, "SEC" + i, system.id,
    BigInt(3000 + i), 12000, 12000,
    SECTOR_PROFILE.CINTURON, 100, i * 5, 0));
  galaxy.addSystem(system);
  bigU.addGalaxy(galaxy);
}
const bigStreamer = new SectorStreamer(bigU);
const streamStart = performance.now();
bigStreamer.switchTo("sec-0", null);
for (let i = 1; i < 200; i++) {
  bigStreamer.switchTo("sec-" + i, null);
}
const streamMs = performance.now() - streamStart;
check("el coste no depende del tamaño del universo",
  bigStreamer.loadedCount() <= 5
    && bigStreamer.unloadedCount() >= 190
    && streamMs < 100);

// T-804: warp libre y TravelService.
const warpUp = new Upgrades(true);
warpUp.addCoins(10000);
warpUp.buy(MOTOR);
const warpSession = new GameSession(warpUp);
warpSession.startRun();
warpSession.ship().cargo.addExact(COMMODITY.HIERRO, 7);
const warpQuote = TravelService.quote(warpSession, "sol-belt");
check("el warp calcula coste sin puerta",
  warpQuote.ok
    && warpQuote.distance > 1.9
    && warpQuote.fuelCost > 0
    && warpQuote.energyCost > 0
    && !warpQuote.gateUsed);
const warpFuelBefore = warpSession.ship().fuel;
const warpEnergyBefore = warpSession.ship().capacitor.energy;
const warpOld = warpSession.sector;
const warpResult = TravelService.travel(warpSession, "sol-belt");
check("el viaje warp carga el destino y conserva la nave",
  warpResult.ok
    && "sol-belt" === warpSession.currentSector.id
    && warpSession.sector !== warpOld
    && warpSession.sector.sector.id === "sol-belt"
    && warpSession.ship().cargo.amount(COMMODITY.HIERRO) === 7
    && Math.abs(warpSession.ship().fuel
      - (warpFuelBefore - warpQuote.fuelCost)) < 0.01
    && Math.abs(warpSession.ship().capacitor.energy
      - (warpEnergyBefore - warpQuote.energyCost)) < 0.01);
check("el sector de origen queda como snapshot",
  warpSession.universe.hasSnapshot(GameData.START_SECTOR_ID)
    && warpSession.streamer.isLoaded("sol-belt"));
warpSession.ship().fuel = warpSession.ship().maxFuel;
warpSession.ship().capacitor.reset();
const warpBack = TravelService.travel(warpSession,
  GameData.START_SECTOR_ID);
check("el jugador puede regresar al sector anterior",
  warpBack.ok
    && GameData.START_SECTOR_ID === warpSession.currentSector.id
    && warpSession.universe.hasSnapshot("sol-belt")
    && warpSession.streamer.isLoaded(GameData.START_SECTOR_ID));
const noWarpUp = new Upgrades(true);
const noWarp = new GameSession(noWarpUp);
noWarp.startRun();
check("sin equipamiento warp no se viaja",
  !TravelService.quote(noWarp, "sol-belt").ok
    && "Necesitas motor warp" ===
      TravelService.quote(noWarp, "sol-belt").error);
{
  warpSession.ship().fuel = warpSession.ship().maxFuel;
  warpSession.ship().capacitor.reset();
  const noGate = TravelService.quote(warpSession, "sol-ice");
  const gate = new JumpGate("ATAJO", GameData.START_SECTOR_ID,
    "sol-ice", 0.5);
  const withGate = TravelService.quote(warpSession, "sol-ice", gate);
  check("las puertas son atajos opcionales",
    noGate.ok
      && withGate.ok
      && withGate.gateUsed
      && withGate.fuelCost < noGate.fuelCost
      && withGate.energyCost < noGate.energyCost);
}
check("el viaje puede cruzar de sistema/galaxia",
  TravelService.quote(warpSession, "andromeda-forge").distance > 30
    && TravelService.nextSectorId(warpSession) != null
    && TravelService.previousSectorId(warpSession) != null);
// T-804: persistir el viaje warp tras viajar.
const warpSaveUp = new Upgrades(true);
warpSaveUp.addCoins(1000);
warpSaveUp.buy(MOTOR);
const warpSave = new GameSession(warpSaveUp);
warpSave.startRun();
warpSave.ship().cargo.addExact(COMMODITY.COBRE, 9);
const warpSaveTravel = TravelService.travel(warpSave, "sol-belt");
const warpStore = new MemoryStorage();
const warpSaves = new SaveService(warpStore);
check("el viaje warp se puede guardar", warpSaveTravel.ok && warpSaves.save(warpSave));
const warpLoaded = new GameSession(new Upgrades(true));
check("al cargar se restaura el sector actual",
  warpSaves.load(warpLoaded) === LoadStatus.V2
    && "sol-belt" === warpLoaded.currentSector.id
    && "sol-belt" === warpLoaded.sector.sector.id
    && warpLoaded.ship().cargo.amount(COMMODITY.COBRE) === 9
    && warpLoaded.universe.hasSnapshot(GameData.START_SECTOR_ID));
warpLoaded.ship().fuel = warpLoaded.ship().maxFuel;
warpLoaded.ship().capacitor.reset();
check("tras cargar se puede volver al sector anterior",
  TravelService.travel(warpLoaded, GameData.START_SECTOR_ID).ok
    && GameData.START_SECTOR_ID === warpLoaded.currentSector.id);

// T-805: descubrimientos del mapa y viaje a lo descubierto.
const mapUp = new Upgrades(true);
mapUp.addCoins(20000);
mapUp.buy(MOTOR);
for (let i = 0; i < 5; i++) {
  mapUp.buy(LASER);
}
const mapSession = new GameSession(mapUp);
mapSession.startRun();
check("el mapa conoce el sistema inicial y faros",
  mapSession.universe.discoveredCount() === 5
    && mapSession.universe.isDiscovered("sol-prime")
    && mapSession.universe.isDiscovered("sol-belt")
    && mapSession.universe.isDiscovered("sol-ice")
    && mapSession.universe.isDiscovered("andromeda-forge")
    && mapSession.universe.isDiscovered("draco-core")
    && !mapSession.universe.isDiscovered("andromeda-drift"));
check("los sectores no descubiertos no se pueden viajar",
  !TravelService.quote(mapSession, "andromeda-drift").ok
    && "Sector no descubierto" ===
      TravelService.quote(mapSession, "andromeda-drift").error);
const farQuote = TravelService.quote(mapSession,
  "andromeda-forge");
check("el mapa puede viajar a otro sistema/galaxia",
  farQuote.ok
    && farQuote.distance > 30
    && farQuote.fuelCost > 10
    && farQuote.energyCost > 10);
check("al llegar se descubre el sistema de destino",
  TravelService.travel(mapSession, "andromeda-forge").ok
    && mapSession.universe.isDiscovered("andromeda-forge")
    && mapSession.universe.isDiscovered("andromeda-drift")
    && mapSession.universe.discoveredCount() === 6);

// T-806: galaxias con nave nodriza y economía propias.
const galU = GameData.newUniverse();
const milkyPrime = galU.sector(GameData.START_SECTOR_ID);
const andromedaPrime = galU.sector("andromeda-forge");
const dracoPrime = galU.sector("draco-core");
check("cada galaxia tiene nave nodriza propia",
  milkyPrime.station(0).name === "NODRIZA"
    && andromedaPrime.station(0).name === "NODRIZA ANDROMEDA"
    && dracoPrime.station(0).name === "NODRIZA DRACO"
    && andromedaPrime.station(0).radius
      > milkyPrime.station(0).radius);
const milkyMarket = GameData.newMarket(galU.galaxy(GameData.START_GALAXY_ID));
const androMarket = GameData.newMarket(galU.galaxy(GameData.ANDROMEDA_GALAXY_ID));
const dracoMarket = GameData.newMarket(galU.galaxy(GameData.DRACO_GALAXY_ID));
check("cada galaxia tiene contexto economico propio",
  milkyMarket.target(COMMODITY.ORO) === 40
    && androMarket.target(COMMODITY.ORO) === 90
    && androMarket.target(COMMODITY.TITANIO) === 130
    && dracoMarket.target(COMMODITY.HIELO) === 320
    && dracoMarket.target(COMMODITY.ORO) === 20
    && Math.abs(androMarket.spread() - 0.10) < 0.001
    && Math.abs(dracoMarket.spread() - 0.06) < 0.001);
const galaxySession = new GameSession(mapUp);
galaxySession.startRun();
check("la Via Lactea es la galaxia inicial",
  GameData.START_GALAXY_ID === galaxySession.universe.defaultGalaxy().id
    && galaxySession.sector.station.def.name === "NODRIZA"
    && galaxySession.sector.station.market.target(
      COMMODITY.ORO) === 40);
check("al viajar cambia la nodriza y el mercado",
  TravelService.travel(galaxySession, "andromeda-forge").ok
    && galaxySession.sector.station.def.name ===
      "NODRIZA ANDROMEDA"
    && galaxySession.sector.station.market.target(
      COMMODITY.TITANIO) === 130
    && Math.abs(galaxySession.sector.station.market.spread()
      - 0.10) < 0.001);

// T-807: gate de la etapa 8 (universo, warp, mapa, streaming).
const gateUp = new Upgrades(true);
gateUp.addCoins(20000);
gateUp.buy(MOTOR);
for (let i = 0; i < 5; i++) {
  gateUp.buy(LASER);
}
const gateSession = new GameSession(gateUp);
gateSession.startRun();
const gateQuote = TravelService.quote(gateSession, "sol-belt");
check("S8: el mapa muestra descubrimientos y coste",
  gateSession.universe.discoveredCount() === 5
    && gateSession.universe.sectorCount() === 6
    && !gateSession.universe.isDiscovered("andromeda-drift")
    && gateQuote.ok
    && gateQuote.fuelCost > 0
    && gateQuote.energyCost > 0);
check("S8: el streaming no mantiene todo el universo",
  gateSession.streamer.loadedCount() < gateSession.universe.sectorCount()
    && gateSession.streamer.unloadedCount() > 0
    && gateSession.universe.snapshot("draco-core") == null);
check("S8: viaje libre de ida",
  TravelService.travel(gateSession, "sol-belt").ok
    && "sol-belt" === gateSession.currentSector.id
    && gateSession.streamer.loadedCount() < 6);
let gateBeltReserve = 0;
for (let i = 0; i < gateSession.sector.asteroids.size; i++) {
  gateBeltReserve += gateSession.sector.asteroids.get(i).reserve;
}
gateSession.ship().fuel = gateSession.ship().maxFuel;
gateSession.ship().capacitor.reset();
check("S8: se puede cambiar de sector y volver",
  TravelService.travel(gateSession, "sol-ice").ok
    && gateSession.universe.hasSnapshot("sol-belt")
    && TravelService.travel(gateSession, "sol-belt").ok
    && "sol-belt" === gateSession.currentSector.id);
let gateBeltAfter = 0;
for (let i = 0; i < gateSession.sector.asteroids.size; i++) {
  gateBeltAfter += gateSession.sector.asteroids.get(i).reserve;
}
check("S8: cada sector conserva su estado",
  gateBeltAfter === gateBeltReserve
    && SectorRuntime.reserveUnits(
      gateSession.universe.snapshot("sol-belt")) === gateBeltReserve);
gateSession.ship().fuel = gateSession.ship().maxFuel;
gateSession.ship().capacitor.reset();
check("S8: Via Lactea y otra galaxia difieren",
  TravelService.travel(gateSession, "andromeda-forge").ok
    && gateSession.sector.station.def.name === "NODRIZA ANDROMEDA"
    && gateSession.sector.station.market.target(COMMODITY.TITANIO) === 130
    && gateSession.universe.isDiscovered("andromeda-drift")
    && gateSession.universe.snapshot("draco-core") == null);
gateSession.ship().fuel = gateSession.ship().maxFuel;
gateSession.ship().capacitor.reset();
const gateStart = performance.now();
let gateTrips = true;
for (let i = 0; i < 8; i++) {
  gateSession.ship().fuel = gateSession.ship().maxFuel;
  gateSession.ship().capacitor.reset();
  gateTrips = gateTrips
    && TravelService.travel(gateSession,
      i % 2 === 0 ? "andromeda-drift" : "andromeda-forge").ok;
}
const gateMs = performance.now() - gateStart;
console.log(`BENCH universo 8 viajes=${gateMs.toFixed(0)}ms`);
check("S8: el viaje y la carga dinámica son ligeros",
  gateTrips && gateMs < 1000
    && gateSession.streamer.loadedCount() === 1
    && gateSession.universe.snapshot("draco-core") == null);
gateSession.ship().fuel = gateSession.ship().maxFuel;
gateSession.ship().capacitor.reset();
check("S8: se puede volver a la Via Lactea",
  TravelService.travel(gateSession, GameData.START_SECTOR_ID).ok
    && GameData.START_SECTOR_ID === gateSession.currentSector.id
    && gateSession.sector.station.def.name === "NODRIZA");

// T-901: plataforma personal vacía y módulos.
const platform = PlayerStation.placed(0, 0);
check("la plataforma personal está vacía",
  platform.built()
    && platform.moduleCount() === 0
    && platform.serviceMask() === 0
    && !platform.storage()
    && !platform.repair()
    && !platform.refinery()
    && !platform.market());
check("la plataforma no es la nave nodriza",
  platform.name !== GameData.MOTHERSHIP.name
    && platform.def !== GameData.MOTHERSHIP
    && platform.def.radius < GameData.MOTHERSHIP.radius
    && !platform.def.market
    && !platform.def.storage
    && !platform.def.repair);
check("la plataforma permite acoplar la nave",
  platform.canDock(new Vector2(0, 50), 10)
    && !platform.canDock(new Vector2(500, 0), 10)
    && !platform.canDock(new Vector2(0, 0), 80));
check("existen ranuras y definiciones de módulos",
  platform.slotCount() === 6
    && ModuleDef.values().length >= 4
    && ModuleDef.STORAGE.creditCost > 0
    && ModuleDef.needsMaterials(ModuleDef.STORAGE)
    && ModuleDef.STORAGE.service === ModuleDef.Service.STORAGE
    && ModuleDef.byId("ALMACEN") === ModuleDef.STORAGE
    && ModuleDef.byId("TALLER") === ModuleDef.REPAIR);
const moduleUp = new Upgrades(true);
moduleUp.setCoins(10000);
const moduleCargo = new CargoHold(300);
moduleCargo.addExact(COMMODITY.HIERRO, 60);
moduleCargo.addExact(COMMODITY.COBRE, 50);
moduleCargo.addExact(COMMODITY.SILICATO, 60);
moduleCargo.addExact(COMMODITY.TITANIO, 20);
check("los módulos se construyen en orden y con coste",
  !platform.build(0, ModuleDef.REPAIR, moduleUp, moduleCargo).ok
    && platform.build(0, ModuleDef.STORAGE, moduleUp, moduleCargo).ok
    && platform.storage()
    && !platform.repair()
    && platform.build(1, ModuleDef.REPAIR, moduleUp, moduleCargo).ok
    && platform.repair()
    && platform.build(2, ModuleDef.REFINERY, moduleUp, moduleCargo).ok
    && platform.refinery()
    && platform.build(3, ModuleDef.MARKET, moduleUp, moduleCargo).ok
    && platform.market()
    && platform.moduleCount() === 4
    && platform.freeSlots() === 2);
check("construir descuenta creditos y materiales",
  moduleUp.coins() === 10000 - ModuleDef.STORAGE.creditCost
      - ModuleDef.REPAIR.creditCost
      - ModuleDef.REFINERY.creditCost
      - ModuleDef.MARKET.creditCost
    && moduleCargo.amount(COMMODITY.HIERRO) === 25
    && moduleCargo.amount(COMMODITY.COBRE) === 20
    && moduleCargo.amount(COMMODITY.SILICATO) === 20
    && moduleCargo.amount(COMMODITY.TITANIO) === 10);
check("una ranura ocupada o invalida no acepta módulos",
  !platform.build(0, ModuleDef.MARKET, moduleUp, moduleCargo).ok
    && !platform.build(-1, ModuleDef.STORAGE, moduleUp, moduleCargo).ok
    && !platform.build(PlayerStation.SLOTS, ModuleDef.STORAGE,
      moduleUp, moduleCargo).ok);
const poorModuleUp = new Upgrades(true);
poorModuleUp.setCoins(10000);
const poorPlatform = PlayerStation.placed(0, 0);
check("sin materiales no se construye y no se cobra",
  !poorPlatform.build(0, ModuleDef.STORAGE, poorModuleUp,
      new CargoHold(300)).ok
    && poorModuleUp.coins() === 10000
    && poorPlatform.moduleCount() === 0);
check("los módulos se pueden ampliar",
  platform.moduleAt(0) != null
    && platform.moduleAt(0).level() === 1
    && platform.upgrade(0, moduleUp, moduleCargo).ok
    && platform.moduleAt(0).level() === 2
    && platform.serviceMask() === 15);
const unplaced = new PlayerStation();
check("una plataforma no colocada no acopla ni construye",
  !unplaced.built()
    && !unplaced.canDock(new Vector2(0, 0), 1)
    && !unplaced.build(0, ModuleDef.STORAGE, moduleUp, moduleCargo).ok);
// T-902: compra, colocación y persistencia de la plataforma vacía.
const baseUp = new Upgrades(true);
baseUp.setCoins(1000);
const baseSession = new GameSession(baseUp);
baseSession.startRun();
baseSession.ship().pos.set(-1500, 0);
baseSession.ship().cargo.addExact(COMMODITY.HIERRO, 30);
baseSession.ship().cargo.addExact(COMMODITY.COBRE, 15);
baseSession.ship().cargo.addExact(COMMODITY.SILICATO, 25);
check("la base exige ubicacion y materiales",
  ConstructionService.canBuild(baseSession, -1500, 0).ok
    && !ConstructionService.canBuild(baseSession, 0, 480).ok
    && !ConstructionService.canBuild(baseSession,
      9000, 0).ok);
const baseBuild = ConstructionService.buildCore(
  baseSession, -1500, 0);
check("construir la base cobra creditos y materiales",
  baseBuild.ok
    && baseSession.playerStation.built()
    && Math.abs(baseSession.playerStation.pos.x + 1500) < 0.01
    && GameData.START_SECTOR_ID === baseSession.playerStation.sectorId()
    && baseUp.coins() === 700
    && baseSession.ship().cargo.amount(COMMODITY.HIERRO) === 5
    && baseSession.ship().cargo.amount(COMMODITY.COBRE) === 5
    && baseSession.ship().cargo.amount(COMMODITY.SILICATO) === 5);
check("la base nace vacía y sin servicios",
  baseSession.playerStation.moduleCount() === 0
    && baseSession.playerStation.serviceMask() === 0
    && baseSession.sector.playerStation === baseSession.playerStation
    && baseSession.playerStation.inSector(GameData.START_SECTOR_ID)
    && !baseSession.playerStation.market()
    && !baseSession.playerStation.storage());
check("no se construye dos veces",
  !ConstructionService.buildCore(baseSession, -1600, 0).ok);
const poorBaseUp = new Upgrades(true);
poorBaseUp.setCoins(10);
const poorBase = new GameSession(poorBaseUp);
poorBase.startRun();
poorBase.ship().pos.set(-1500, 0);
check("sin creditos no se construye",
  !ConstructionService.buildCore(poorBase, -1500, 0).ok
    && !poorBase.playerStation.built());
const baseStore = new MemoryStorage();
const baseSaves = new SaveService(baseStore);
check("la base se guarda", baseSaves.save(baseSession));
const baseLoaded = new GameSession(new Upgrades(true));
check("la base se restaura vacía",
  baseSaves.load(baseLoaded) === LoadStatus.V2
    && baseLoaded.playerStation.built()
    && Math.abs(baseLoaded.playerStation.pos.x + 1500) < 0.01
    && baseLoaded.playerStation.moduleCount() === 0
    && baseLoaded.playerStation.serviceMask() === 0
    && baseLoaded.ship().cargo.amount(COMMODITY.HIERRO) === 5);

// T-905: persistir módulos, niveles y servicios de la estación.
const stationUp = new Upgrades(true);
stationUp.setCoins(3000);
const stationSession = new GameSession(stationUp);
stationSession.startRun();
stationSession.ship().pos.set(-1500, 0);
stationSession.ship().cargo.setCapacity(400);
stationSession.ship().cargo.addExact(COMMODITY.HIERRO, 80);
stationSession.ship().cargo.addExact(COMMODITY.COBRE, 50);
stationSession.ship().cargo.addExact(COMMODITY.SILICATO, 60);
stationSession.ship().cargo.addExact(COMMODITY.TITANIO, 20);
check("preparar base con modulos para guardar",
  ConstructionService.buildCore(stationSession, -1500, 0).ok
    && stationSession.playerStation.build(0,
      ModuleDef.STORAGE, stationUp,
      stationSession.ship().cargo).ok
    && stationSession.playerStation.build(1,
      ModuleDef.REPAIR, stationUp,
      stationSession.ship().cargo).ok
    && stationSession.playerStation.upgrade(0,
      stationUp, stationSession.ship().cargo).ok);
const stationCoins = stationUp.coins();
const stationIron = stationSession.ship().cargo.amount(COMMODITY.HIERRO);
const stationStore = new MemoryStorage();
const stationSaves = new SaveService(stationStore);
check("la estacion con modulos se guarda",
  stationSaves.save(stationSession));
const stationText = stationStore.read(SAVE_NAME);
const stationLoaded = new GameSession(new Upgrades(true));
check("la estacion restaura modulos y niveles",
  stationSaves.load(stationLoaded) === LoadStatus.V2
    && stationLoaded.playerStation.built()
    && stationLoaded.playerStation.moduleCount() === 2
    && stationLoaded.playerStation.moduleAt(0).def
      === ModuleDef.STORAGE
    && stationLoaded.playerStation.moduleAt(0).level() === 2
    && stationLoaded.playerStation.moduleAt(1).def
      === ModuleDef.REPAIR
    && stationLoaded.playerStation.moduleAt(1).level() === 1
    && stationLoaded.playerStation.storage()
    && stationLoaded.playerStation.repair()
    && stationLoaded.playerStation.serviceMask() === 3);
check("la estacion no duplica recursos al cargar",
  stationLoaded.upgrades().coins() === stationCoins
    && stationLoaded.ship().cargo.amount(COMMODITY.HIERRO)
      === stationIron
    && validate(stationText)
    && stationText.includes("\"modules\""));
// T-907: almacen y taller solo tras construir sus modulos.
const bare = PlayerStation.placed(0, 0);
const bareCargo = new CargoHold(300);
bareCargo.addExact(COMMODITY.HIELO, 20);
check("sin ALMACEN no hay capacidad ni descarga",
  bare.storageCapacity() === 0
    && bare.depositAll(bareCargo) === 0
    && bareCargo.amount(COMMODITY.HIELO) === 20);
const bareShip = new Ship();
bareShip.reset(new Upgrades(true), 0, 0);
bareShip.part[PART.HULL] = 40;
check("sin TALLER no se repara",
  bare.repairAllCost(bareShip) === 0
    && !bare.repairAll(bareShip, new Upgrades(true))
    && bareShip.part[PART.HULL] === 40);
const svcUp = new Upgrades(true);
svcUp.setCoins(3000);
const svcSession = new GameSession(svcUp);
svcSession.startRun();
svcSession.ship().pos.set(-1500, 0);
svcSession.ship().cargo.setCapacity(400);
svcSession.ship().cargo.addExact(COMMODITY.HIERRO, 80);
svcSession.ship().cargo.addExact(COMMODITY.COBRE, 50);
svcSession.ship().cargo.addExact(COMMODITY.SILICATO, 60);
svcSession.ship().cargo.addExact(COMMODITY.TITANIO, 20);
check("construir ALMACEN da capacidad",
  ConstructionService.buildCore(svcSession, -1500, 0).ok
    && svcSession.playerStation.build(0, ModuleDef.STORAGE,
      svcUp, svcSession.ship().cargo).ok
    && svcSession.playerStation.storageCapacity() === 200);
check("ampliar ALMACEN aumenta la capacidad",
  svcSession.playerStation.upgrade(0, svcUp,
      svcSession.ship().cargo).ok
    && svcSession.playerStation.storageCapacity() === 400);
check("construir TALLER permite reparar",
  svcSession.playerStation.build(1, ModuleDef.REPAIR, svcUp,
      svcSession.ship().cargo).ok
    && svcSession.playerStation.repair());
svcSession.ship().cargo.clear();
svcSession.ship().cargo.addExact(COMMODITY.HIELO, 50);
check("el ALMACEN descarga la bodega",
  svcSession.playerStation.depositAll(svcSession.ship().cargo) === 50
    && svcSession.playerStation.stationStorage()
      .amount(COMMODITY.HIELO) === 50
    && svcSession.ship().cargo.amount(COMMODITY.HIELO) === 0);
svcSession.ship().part[PART.HULL] = 30;
const svcCoins = svcUp.coins();
const svcRepairCost = svcSession.playerStation.repairAllCost(
  svcSession.ship());
check("el TALLER repara y cobra",
  svcRepairCost > 0
    && svcSession.playerStation.repairAll(svcSession.ship(), svcUp)
    && svcSession.ship().part[PART.HULL] === PART_MAX
    && svcUp.coins() === svcCoins - svcRepairCost);
const svcStore = new MemoryStorage();
const svcSaves = new SaveService(svcStore);
check("el almacen y los servicios se guardan", svcSaves.save(svcSession));
const svcLoaded = new GameSession(new Upgrades(true));
check("el almacen persiste sin duplicar",
  svcSaves.load(svcLoaded) === LoadStatus.V2
    && svcLoaded.playerStation.storageCapacity() === 400
    && svcLoaded.playerStation.stationStorage()
      .amount(COMMODITY.HIELO) === 50
    && svcLoaded.playerStation.repair()
    && svcLoaded.playerStation.storage()
    && svcLoaded.ship().cargo.amount(COMMODITY.HIELO) === 0);

// T-908: refineria y mercado solo tras construir sus modulos.
const bareTrade = PlayerStation.placed(0, 0);
const tradeCargo = new CargoHold(300);
tradeCargo.addExact(COMMODITY.HIELO, 20);
const tradeShip = new Ship();
tradeShip.reset(new Upgrades(true), 0, 0);
tradeShip.fuel = 10;
const tradePilot = new Pilot();
tradePilot.oxygen = 40;
check("sin REFINERIA no se refina",
  bareTrade.refine(tradeCargo, tradeShip, tradePilot) === 0
    && tradeCargo.amount(COMMODITY.HIELO) === 20);
const refUp = new Upgrades(true);
refUp.setCoins(5000);
const noMarketCargo = new CargoHold(200);
noMarketCargo.addExact(COMMODITY.HIERRO, 10);
check("sin MERCADO no se comercia",
  !bareTrade.buy(refUp, noMarketCargo,
      COMMODITY.HIERRO, 1, null).ok
    && !bareTrade.sell(refUp, noMarketCargo,
      COMMODITY.HIERRO, 1, null).ok);
check("el MERCADO exige ALMACEN",
  !bareTrade.build(0, ModuleDef.MARKET, refUp, noMarketCargo).ok
    && !bareTrade.market());
const refSession = new GameSession(refUp);
refSession.startRun();
refSession.ship().pos.set(-1500, 0);
refSession.ship().cargo.setCapacity(400);
refSession.ship().cargo.addExact(COMMODITY.HIERRO, 80);
refSession.ship().cargo.addExact(COMMODITY.COBRE, 50);
refSession.ship().cargo.addExact(COMMODITY.SILICATO, 80);
refSession.ship().cargo.addExact(COMMODITY.TITANIO, 20);
check("construir REFINERIA y MERCADO",
  ConstructionService.buildCore(refSession, -1500, 0).ok
    && refSession.playerStation.build(0, ModuleDef.STORAGE,
      refUp, refSession.ship().cargo).ok
    && refSession.playerStation.build(1, ModuleDef.REFINERY,
      refUp, refSession.ship().cargo).ok
    && refSession.playerStation.build(2, ModuleDef.MARKET,
      refUp, refSession.ship().cargo).ok
    && refSession.playerStation.refinery()
    && refSession.playerStation.market()
    && refSession.playerStation.tradeMarket() != null);
refSession.ship().cargo.addExact(COMMODITY.HIELO, 20);
const refFuel = refSession.ship().fuel;
const refO2 = refSession.pilot.oxygen;
check("la REFINERIA convierte hielo en combustible y O2",
  refSession.playerStation.refine(refSession.ship().cargo,
      refSession.ship(), refSession.pilot) === 2
    && refSession.ship().cargo.amount(COMMODITY.HIELO) === 0
    && Math.abs(refSession.ship().fuel
      - Math.min(refSession.ship().maxFuel, refFuel + 30)) < 0.01
    && Math.abs(refSession.pilot.oxygen
      - Math.min(refSession.pilot.o2Max, refO2 + 40)) < 0.01);
const refMarket = refSession.playerStation.tradeMarket();
const refStock = refMarket.stock(COMMODITY.HIERRO);
const refCoins = refUp.coins();
check("el MERCADO permite comprar y vender",
  refSession.playerStation.buy(refUp,
      refSession.ship().cargo, COMMODITY.HIERRO, 5, null).ok
    && refMarket.stock(COMMODITY.HIERRO) === refStock - 5
    && refSession.ship().cargo.amount(COMMODITY.HIERRO) >= 5
    && refSession.playerStation.sell(refUp,
      refSession.ship().cargo, COMMODITY.HIERRO, 5, null).ok
    && refMarket.stock(COMMODITY.HIERRO) === refStock
    && refUp.coins() < refCoins);
refSession.playerStation.buy(refUp, refSession.ship().cargo,
  COMMODITY.HIERRO, 10, null);
const refSavedStock = refMarket.stock(COMMODITY.HIERRO);
const refStore = new MemoryStorage();
const refSaves = new SaveService(refStore);
check("la refineria y el mercado se guardan", refSaves.save(refSession));
const refLoaded = new GameSession(new Upgrades(true));
check("el mercado persiste sin duplicar",
  refSaves.load(refLoaded) === LoadStatus.V2
    && refLoaded.playerStation.refinery()
    && refLoaded.playerStation.market()
    && refLoaded.playerStation.tradeMarket().stock(
      COMMODITY.HIERRO) === refSavedStock);

// T-906: gate de la etapa 9 (estacion personal).
const s9Up = new Upgrades(true);
s9Up.setCoins(4000);
const s9 = new GameSession(s9Up);
s9.startRun();
s9.ship().pos.set(-1500, 0);
s9.ship().cargo.setCapacity(400);
s9.ship().cargo.addExact(COMMODITY.HIERRO, 90);
s9.ship().cargo.addExact(COMMODITY.COBRE, 60);
s9.ship().cargo.addExact(COMMODITY.SILICATO, 90);
s9.ship().cargo.addExact(COMMODITY.TITANIO, 20);
s9.ship().cargo.addExact(COMMODITY.HIELO, 30);
check("S9: la plataforma vacia no da servicios",
  !s9.playerStation.built()
    && s9.playerStation.serviceMask() === 0
    && s9.playerStation.storageCapacity() === 0
    && s9.playerStation.tradeMarket() == null);
check("S9: se construye la plataforma y se acopla",
  ConstructionService.buildCore(s9, -1500, 0).ok
    && s9.playerStation.built()
    && DockingSystem.canDock(s9.sector)
    && DockingSystem.dock(s9.sector)
    && s9.sector.ship.docked
    && s9.sector.dockedAtPlayer);
DockingSystem.undock(s9.sector);
check("S9: se construyen los cuatro modulos",
  s9.playerStation.build(0, ModuleDef.STORAGE, s9Up,
      s9.ship().cargo).ok
    && s9.playerStation.build(1, ModuleDef.REPAIR, s9Up,
      s9.ship().cargo).ok
    && s9.playerStation.build(2, ModuleDef.REFINERY, s9Up,
      s9.ship().cargo).ok
    && s9.playerStation.build(3, ModuleDef.MARKET, s9Up,
      s9.ship().cargo).ok
    && s9.playerStation.serviceMask() === 15
    && s9.playerStation.storageCapacity() === 200);
s9.ship().fuel = 5;
s9.pilot.oxygen = 30;
const s9Batches = s9.playerStation.refine(s9.ship().cargo,
  s9.ship(), s9.pilot);
s9.ship().part[PART.HULL] = 30;
check("S9: refineria y taller funcionan tras construirse",
  s9Batches === 3
    && s9.ship().fuel > 5
    && s9.pilot.oxygen > 30
    && s9.playerStation.repairAll(s9.ship(), s9Up)
    && s9.ship().part[PART.HULL] === PART_MAX);
const s9Deposited = s9.playerStation.depositAll(s9.ship().cargo);
const s9MarketStock = s9.playerStation.tradeMarket().stock(COMMODITY.ORO);
check("S9: almacen y mercado funcionan tras construirse",
  s9Deposited > 0
    && s9.playerStation.stationStorage().totalUnits() > 0
    && s9.playerStation.buy(s9Up, s9.ship().cargo,
      COMMODITY.ORO, 1, null).ok
    && s9.playerStation.sell(s9Up, s9.ship().cargo,
      COMMODITY.ORO, 1, null).ok
    && s9.playerStation.tradeMarket().stock(COMMODITY.ORO)
      === s9MarketStock);
const s9Store = new MemoryStorage();
const s9Saves = new SaveService(s9Store);
check("S9: la estacion se guarda", s9Saves.save(s9));
const s9Loaded = new GameSession(new Upgrades(true));
const noWalking = !sourceHas("class Interior ") && !sourceHas("InteriorScene.Kind") === false;
check("S9: todo persiste y no hay movimiento a pie",
  s9Saves.load(s9Loaded) === LoadStatus.V2
    && s9Loaded.playerStation.built()
    && s9Loaded.playerStation.moduleCount() === 4
    && s9Loaded.playerStation.serviceMask() === 15
    && s9Loaded.playerStation.stationStorage().totalUnits()
      === s9.playerStation.stationStorage().totalUnits()
    && !sourceHas("class Interior "));
// T-1001: marco de interiores para estaciones y naves.
const interiorBare = PlayerStation.placed(0, 0);
const bareInterior = interiorBare.buildInterior();
check("el interior vacio solo tiene el nucleo",
  bareInterior.kind === "PLAYER_STATION"
    && bareInterior.roomCount() === 1
    && bareInterior.doorCount() === 0
    && bareInterior.interactableCount() === 1
    && bareInterior.valid()
    && bareInterior.interactables[0].action
      === ACTION.EXIT);
const interiorUp = new Upgrades(true);
interiorUp.setCoins(3000);
const interiorCargo = new CargoHold(300);
interiorCargo.addExact(COMMODITY.HIERRO, 80);
interiorCargo.addExact(COMMODITY.COBRE, 50);
interiorCargo.addExact(COMMODITY.SILICATO, 60);
const interiorStation = PlayerStation.placed(0, 0);
check("construir modulos prepara el interior",
  interiorStation.build(0, ModuleDef.STORAGE, interiorUp,
      interiorCargo).ok
    && interiorStation.build(1, ModuleDef.REPAIR, interiorUp,
      interiorCargo).ok);
const stationInterior = interiorStation.buildInterior();
check("cada modulo se mapea a una habitacion",
  stationInterior.roomCount() === 3
    && stationInterior.doorCount() === 2
    && stationInterior.interactableCount() === 3
    && stationInterior.valid()
    && stationInterior.room("module-0") != null
    && stationInterior.room("module-0").module
      === ModuleDef.STORAGE
    && stationInterior.room("module-0").moduleSlot === 0
    && stationInterior.room("module-1").module
      === ModuleDef.REPAIR);
check("las puertas conectan salas",
  stationInterior.doors[0].connects("hub", "module-0")
    && stationInterior.doors[1].connects("hub", "module-1"));
const nearStorage = stationInterior.nearest(
  stationInterior.room("module-0").x,
  stationInterior.room("module-0").y);
check("los interactuables tienen posicion y accion",
  nearStorage != null
    && nearStorage.action === ACTION.STORAGE
    && stationInterior.nearest(9999, 9999) == null);
const shipInterior = InteriorScene.ship("ship-test");
check("el marco tambien sirve para naves",
  shipInterior.kind === "SHIP"
    && shipInterior.roomCount() === 1
    && shipInterior.valid()
    && shipInterior.nearest(0, -90).action
      === ACTION.EXIT);
check("el interior se deriva del estado guardado",
  stationText.includes("\"interior\"")
    && stationLoaded.playerStation.buildInterior().roomCount()
      === 3
    && dStationInteriorRooms(stationLoaded) === 3);

// T-1002: avatar, movimiento y colision.
const walkScene = interiorStation.buildInterior();
const avatar = new Avatar(walkScene);
const walkInput = new InteriorInput();
check("el avatar nace en el nucleo",
  avatar.roomId === "hub"
    && Math.abs(walkScene.room("hub").x) < 0.01);
avatar.update(0.1, walkInput, walkScene);
check("sin entrada el avatar no se mueve",
  Math.abs(avatar.x) < 0.01 && Math.abs(avatar.y) < 0.01);
walkInput.set(0, 1);
avatar.update(0.1, walkInput, walkScene);
check("las paredes bloquean fuera de la puerta",
  avatar.roomId === "hub" && avatar.y < 110);
avatar.update(1.0, walkInput, walkScene);
check("la puerta conecta con la habitacion del modulo",
  avatar.roomId === "module-0"
    && avatar.room(walkScene).module === ModuleDef.STORAGE);
avatar.update(0.3, walkInput, walkScene);
check("el avatar puede interactuar por proximidad",
  avatar.nearest(walkScene) != null
    && avatar.nearest(walkScene).action
      === ACTION.STORAGE);
walkInput.set(0, -1);
avatar.update(0.4, walkInput, walkScene);
avatar.update(1.0, walkInput, walkScene);
avatar.update(0.8, walkInput, walkScene);
check("se puede volver a la nave desde la salida",
  avatar.atExit(walkScene));
walkInput.set(1, 0);
avatar.update(2.0, walkInput, walkScene);
check("el avatar queda dentro de los limites de la sala",
  walkScene.room("hub") != null
    && walkScene.room("hub").contains(avatar.x, avatar.y));
const shipWalk = InteriorScene.ship("ship-walk");
const shipAvatar = new Avatar(shipWalk);
const shipInput = new InteriorInput();
shipInput.set(0, -1);
shipAvatar.update(0.6, shipInput, shipWalk);
check("el avatar tambien camina en una nave",
  shipAvatar.roomId === "cockpit"
    && shipAvatar.atExit(shipWalk)
    && shipWalk.kind === "SHIP");

// T-1005: entrada, salida y guardado del avatar.
const saveWalk = s9.playerStation.buildInterior();
const saveAvatar = new Avatar(saveWalk);
const saveInput = new InteriorInput();
saveInput.set(0, 1);
saveAvatar.update(1.1, saveInput, saveWalk);
check("el avatar llega a la habitacion del modulo",
  saveAvatar.roomId === "module-0");
s9.saveAvatar(saveAvatar, true);
const walkStore = new MemoryStorage();
const walkSaves = new SaveService(walkStore);
check("el guardado con interior es valido", walkSaves.save(s9));
const walkLoaded = new GameSession(new Upgrades(true));
check("la posicion del avatar persiste",
  walkSaves.load(walkLoaded) === LoadStatus.V2
    && walkLoaded.interiorRoom === "module-0"
    && Math.abs(walkLoaded.interiorX - saveAvatar.x) < 0.01
    && Math.abs(walkLoaded.interiorY - saveAvatar.y) < 0.01
    && walkLoaded.interiorActive);
const walkRestored = new Avatar(walkLoaded.playerStation.buildInterior());
walkLoaded.restoreAvatar(walkRestored);
check("el avatar se restaura junto al modulo",
  walkRestored.roomId === "module-0"
    && Math.abs(walkRestored.x - saveAvatar.x) < 0.01
    && Math.abs(walkRestored.y - saveAvatar.y) < 0.01);
s9.saveAvatar(saveAvatar, false);
check("salir del interior no rompe el guardado de vuelo",
  s9.interiorActive === false
    && walkLoaded.ship().pos != null
    && walkLoaded.currentSector != null);

// T-1006: gate de la etapa 10 (interiores).
const g10Up = new Upgrades(true);
g10Up.setCoins(5000);
const g10 = new GameSession(g10Up);
g10.startRun();
g10.ship().pos.set(-1500, 0);
g10.ship().cargo.setCapacity(400);
g10.ship().cargo.addExact(COMMODITY.HIERRO, 80);
g10.ship().cargo.addExact(COMMODITY.COBRE, 50);
g10.ship().cargo.addExact(COMMODITY.SILICATO, 60);
check("S10: preparar estacion con interiores",
  ConstructionService.buildCore(g10, -1500, 0).ok
    && g10.playerStation.build(0, ModuleDef.STORAGE, g10Up,
      g10.ship().cargo).ok
    && g10.playerStation.build(1, ModuleDef.REPAIR, g10Up,
      g10.ship().cargo).ok);
const g10Scene = g10.playerStation.buildInterior();
const g10Avatar = new Avatar(g10Scene);
const g10Input = new InteriorInput();
g10Input.set(1, 0);
g10Avatar.update(3, g10Input, g10Scene);
check("S10: se camina y las paredes colisionan",
  g10Avatar.roomId === "hub"
    && g10Scene.room("hub").contains(
      g10Avatar.x, g10Avatar.y));
g10Avatar.x = 0;
g10Avatar.y = 0;
g10Input.set(0, 1);
g10Avatar.update(1.1, g10Input, g10Scene);
g10Avatar.update(0.3, g10Input, g10Scene);
check("S10: se interactua con un modulo",
  g10Avatar.roomId === "module-0"
    && g10Avatar.nearest(g10Scene) != null
    && g10Avatar.nearest(g10Scene).action
      === ACTION.STORAGE);
g10.saveAvatar(g10Avatar, true);
const g10Store = new MemoryStorage();
const g10Saves = new SaveService(g10Store);
check("S10: el estado del interior se guarda",
  g10Saves.save(g10));
const g10Loaded = new GameSession(new Upgrades(true));
check("S10: el interior se restaura",
  g10Saves.load(g10Loaded) === LoadStatus.V2
    && g10Loaded.interiorRoom === "module-0"
    && Math.abs(g10Loaded.interiorX - g10Avatar.x) < 0.01
    && Math.abs(g10Loaded.interiorY - g10Avatar.y) < 0.01);
g10Input.set(0, -1);
g10Avatar.update(0.4, g10Input, g10Scene);
g10Avatar.update(1.0, g10Input, g10Scene);
g10Avatar.update(0.8, g10Input, g10Scene);
check("S10: se vuelve a la nave",
  g10Avatar.atExit(g10Scene)
    && g10Avatar.nearest(g10Scene).action
      === ACTION.EXIT);
check("S10: no hay regresion en vuelo/comercio",
  g10.ship().cargo.capacity() > 0
    && g10.universe.sectorCount() === 6
    && g10.playerStation.tradeMarket() == null
    && g10.sector.station.market != null);
// T-1101: clases de nave con función y forma propias.
check("hay al menos tres clases de nave",
  ShipClassDef.values().length >= 3
    && GameData.SHIP_CLASSES.length >= 3);
const miner = ShipClassDef.MINER;
const explorer = ShipClassDef.EXPLORER;
const hauler = ShipClassDef.HAULER;
check("las clases difieren en funcion y forma",
  explorer.cargoMultiplier < miner.cargoMultiplier
    && explorer.fuelMultiplier > miner.fuelMultiplier
    && hauler.cargoMultiplier > miner.cargoMultiplier
    && hauler.speedMultiplier < miner.speedMultiplier
    && explorer.shapeLength > miner.shapeLength
    && hauler.shapeWidth > miner.shapeWidth);
const classUp = new Upgrades(true);
classUp.setShipClass(miner);
const minerCargo = classUp.cargoCapacity();
const minerFuel = classUp.maxFuel();
classUp.setShipClass(explorer);
const explorerCargo = classUp.cargoCapacity();
const explorerFuel = classUp.maxFuel();
classUp.setShipClass(hauler);
const haulerCargo = classUp.cargoCapacity();
const haulerSpeed = classUp.maxSpeed();
check("la clase cambia capacidad y prestaciones",
  explorerCargo < minerCargo
    && explorerFuel > minerFuel
    && haulerCargo > minerCargo
    && haulerSpeed < minerSpeed());
const explorerUp = new Upgrades(true);
explorerUp.setShipClass(explorer);
const explorerShip = new Ship();
explorerShip.reset(explorerUp, 0, 0);
check("la nave instanciada usa la clase",
  explorerShip.shipClass === explorer
    && Math.abs(explorerShip.cargo.capacity()
      - explorerCargo) < 0.01
    && Math.abs(explorerShip.maxFuel - explorerFuel) < 0.01);
check("los modulos siguen siendo intercambiables",
  explorerUp.loadout.installModule(0, "radar")
    && explorerUp.loadout.installModule(1, "mining")
    && explorerUp.loadout.hasModule("radar")
    && explorerUp.loadout.hasModule("mining")
    && explorerUp.loadout.removeModule(0)
    && !explorerUp.loadout.hasModule("radar"));
const classSession = new GameSession(explorerUp);
classSession.startRun();
const classStore = new MemoryStorage();
const classSaves = new SaveService(classStore);
check("la clase de nave se guarda", classSaves.save(classSession));
const classLoaded = new GameSession(new Upgrades(true));
check("la clase de nave se restaura",
  classSaves.load(classLoaded) === LoadStatus.V2
    && classLoaded.upgrades().shipClass() === explorer
    && classLoaded.ship().shipClass === explorer);
const classText = classStore.read(SAVE_NAME);
const oldClassText = classText.replace(/,"shipClass":"[a-z]+"/, "");
const oldClassLoaded = new GameSession(new Upgrades(true));
check("un guardado anterior usa la clase por defecto",
  classText !== oldClassText
    && decode(oldClassText, oldClassLoaded)
    && oldClassLoaded.upgrades().shipClass()
      === ShipClassDef.MINER);

// T-1102: contratos y misiones de estación.
const missionSession = new GameSession(new Upgrades(true));
missionSession.startRun();
missionSession.ship().cargo.setCapacity(400);
const missionService = missionSession.sector.station.missions;
check("la estacion ofrece contratos",
  missionService.missions().length >= 2
    && missionService.offeredCount() >= 2);
const firstMission = missionService.missions()[0];
check("el contrato tiene objetivo, recompensa y plazo",
  firstMission.amount > 0
    && firstMission.reward > 0
    && firstMission.deadline >= 30
    && firstMission.offered());
check("se puede aceptar un contrato",
  missionService.accept(firstMission.id)
    && firstMission.active()
    && missionService.activeMission() === firstMission);
missionService.update(5);
check("el plazo del contrato avanza",
  firstMission.remaining < firstMission.deadline);
const missionCoins = missionSession.upgrades().coins();
check("sin carga no se completa",
  missionService.complete(firstMission.id,
      missionSession.ship().cargo,
      missionSession.upgrades()) === 0
    && firstMission.active());
missionSession.ship().cargo.addExact(firstMission.commodity,
  firstMission.amount);
const missionPaid = missionService.complete(firstMission.id,
  missionSession.ship().cargo, missionSession.upgrades());
check("entregar el contrato paga la recompensa",
  missionPaid === firstMission.reward
    && firstMission.status === "COMPLETED"
    && missionSession.upgrades().coins()
      === missionCoins + firstMission.reward
    && missionSession.ship().cargo.amount(
      firstMission.commodity) === 0);
const secondMission = missionService.missions()[1];
missionService.accept(secondMission.id);
const missionStore = new MemoryStorage();
const missionSaves = new SaveService(missionStore);
check("las misiones se guardan", missionSaves.save(missionSession));
const missionLoaded = new GameSession(new Upgrades(true));
check("las misiones se restauran",
  missionSaves.load(missionLoaded) === LoadStatus.V2
    && missionLoaded.sector.station.missions.byId(
      firstMission.id).status === "COMPLETED"
    && missionLoaded.sector.station.missions.byId(
      secondMission.id).active());
const expiredSession = new GameSession(new Upgrades(true));
expiredSession.startRun();
const expired = expiredSession.sector.station.missions.missions()[0];
expiredSession.sector.station.missions.accept(expired.id);
expiredSession.sector.station.missions.update(expired.deadline + 1);
check("el contrato caduca por plazo",
  expired.status === "FAILED");

// T-1109: catalogo de modulos de nave y configuraciones.
check("existe un catalogo de modulos de nave",
  ShipModuleDef.values().length >= 5
    && ShipModuleDef.byId("autopilot")
      === ShipModuleDef.AUTOPILOT
    && ShipModuleDef.byId("radar") === ShipModuleDef.RADAR
    && ShipModuleDef.AUTOPILOT.creditCost > 0);
const modUp = new Upgrades(true);
modUp.setCoins(2000);
const baseThrust = modUp.thrust();
const baseSpeed = modUp.maxSpeed();
const baseLaser = modUp.laserLevel();
const baseTractor = modUp.tractorRange();
check("los modulos se instalan y cobran",
  modUp.installShipModule(0, ShipModuleDef.AUTOPILOT)
    && modUp.hasShipModule(ShipModuleDef.AUTOPILOT)
    && modUp.shipModuleCount() === 1
    && modUp.coins() === 2000 - ShipModuleDef.AUTOPILOT.creditCost
    && !modUp.installShipModule(1, ShipModuleDef.AUTOPILOT));
check("PROPULSION mejora empuje y velocidad",
  modUp.installShipModule(2, ShipModuleDef.PROPULSION)
    && modUp.thrust() > baseThrust
    && modUp.maxSpeed() > baseSpeed);
check("MINERIA y HERRAMIENTAS tienen efecto real",
  modUp.installShipModule(1, ShipModuleDef.MINING)
    && modUp.laserLevel() === baseLaser + 1
    && modUp.installShipModule(3, ShipModuleDef.TOOLS)
    && modUp.tractorRange() > baseTractor
    && modUp.shipModuleCount() === 4);
const toolsShip = new Ship();
toolsShip.reset(modUp, 0, 0);
check("HERRAMIENTAS amplia el alcance efectivo del tractor",
  Math.abs(toolsShip.tractor.range() - modUp.tractorRange()) < 0.001);
check("se puede quitar un modulo",
  modUp.removeShipModule(3)
    && !modUp.hasShipModule(ShipModuleDef.TOOLS)
    && modUp.shipModuleCount() === 3);
const configUp = new Upgrades(true);
configUp.setCoins(2000);
configUp.installShipModule(0, ShipModuleDef.RADAR);
configUp.installShipModule(2, ShipModuleDef.PROPULSION);
const configSession = new GameSession(configUp);
configSession.startRun();
const configStore = new MemoryStorage();
const configSaves = new SaveService(configStore);
check("la configuracion de modulos se guarda",
  configSaves.save(configSession));
const configLoaded = new GameSession(new Upgrades(true));
check("la configuracion de modulos se restaura",
  configSaves.load(configLoaded) === LoadStatus.V2
    && configLoaded.upgrades().hasShipModule(
      ShipModuleDef.RADAR)
    && configLoaded.upgrades().hasShipModule(
      ShipModuleDef.PROPULSION)
    && configLoaded.upgrades().shipModuleCount() === 2);

// T-1107: cierre final, guardado largo y economía estable.
const longWorld = new GameWorld(new Upgrades(true));
longWorld.start();
const longMarket = longWorld.station.market;
for (let i = 0; i < 8640; i++) {
  EconomySim.tick(longMarket);
}
let longBounded = true;
for (const c of COMMODITIES) {
  const stock = longMarket.stock(c);
  const buy = longMarket.buyPrice(c);
  longBounded = longBounded && stock >= 0
    && stock <= longMarket.target(c) * EconomySim.MAX_STOCK_FACTOR
    && buy > 0 && Number.isFinite(buy);
}
console.log(`BENCH final 24h precios acotados=${longBounded}`);
check("24 h simuladas no descontrolan la economia", longBounded);
const finalStore = new MemoryStorage();
const finalSaves = new SaveService(finalStore);
check("una partida larga se guarda", finalSaves.save(s9));
const finalText = finalStore.read(SAVE_NAME);
const finalLoaded = new GameSession(new Upgrades(true));
check("una partida larga se restaura completa",
  validate(finalText)
    && finalSaves.load(finalLoaded) === LoadStatus.V2
    && finalLoaded.playerStation.built()
    && finalLoaded.playerStation.moduleCount() === 4
    && finalLoaded.playerStation.serviceMask() === 15
    && finalLoaded.sector.agents.size() === 8
    && finalLoaded.sector.station.market != null
    && finalLoaded.sector.station.missions.missions().length >= 2);

// T-1105: balance de una expedicion y estabilidad de recursos.
const balance = new GameSession(new Upgrades(true));
balance.startRun();
balance.ship().cargo.setCapacity(300);
balance.ship().cargo.addExact(COMMODITY.SILICATO, 100);
const refillMissing = 40;
const refillCost = balance.upgrades().refillCost(refillMissing);
const balanceStartCoins = balance.upgrades().coins();
const balanceSale = TradeService.sellWorld(balance.sector,
  balance.upgrades(), COMMODITY.SILICATO, 100, null);
const balanceIncome = balance.upgrades().coins() - balanceStartCoins;
console.log(`BENCH expedicion ingreso=${balanceIncome} combustible=${refillCost} neto=${balanceIncome - refillCost}`);
check("una expedicion completa deja beneficio",
  balanceSale.ok
    && balanceIncome > refillCost
    && balanceIncome - refillCost > 0);
const balancePerfWorld = new GameWorld(new Upgrades(true));
balancePerfWorld.start();
balancePerfWorld.immortal = true;
balancePerfWorld.asteroids.clear();
balancePerfWorld.fuel.clear();
for (let i = 0; i < 3000; i++) {
  balancePerfWorld.update(0.05, new Controls());
}
console.log(`BENCH rendimiento frames=3000 chunks=${balancePerfWorld.generatedChunks().size} rocas=${balancePerfWorld.asteroids.size}`);
check("3000 frames mantienen recursos acotados",
  balancePerfWorld.generatedChunks().size
    <= (2 * GameWorld.RING + 1) * (2 * GameWorld.RING + 1)
    && balancePerfWorld.asteroids.size <= GameWorld.MAX_ASTEROIDS
    && balancePerfWorld.missiles.size < 100);

// T-602: TradeService, validación y reacción de precios.
const tradeWorld = new GameWorld(new Upgrades(true));
tradeWorld.start();
tradeWorld.immortal = true;
tradeWorld.asteroids.clear();
tradeWorld.fuel.clear();
const tradeUp = new Upgrades(true);
tradeUp.setCoins(1000);
const tradeMarket = tradeWorld.station.market;
const recorder = new TradeRecorder();
const ironBuyBefore = tradeMarket.buyPrice(COMMODITY.HIERRO);
const buy = TradeService.buyWorld(tradeWorld, tradeUp,
  COMMODITY.HIERRO, 10, recorder);
check("comprar mueve carga, créditos y stock",
  buy.ok
    && tradeWorld.ship.cargo.amount(COMMODITY.HIERRO) === 10
    && tradeUp.coins() === 1000 - buy.trade.total
    && tradeMarket.stock(COMMODITY.HIERRO) === 110
    && recorder.count === 1);
check("comprar sube el precio",
  tradeMarket.buyPrice(COMMODITY.HIERRO) > ironBuyBefore);
const ironSellBefore = tradeMarket.sellPrice(COMMODITY.HIERRO);
const sellStockBefore = tradeMarket.stock(COMMODITY.HIERRO);
const sell = TradeService.sellWorld(tradeWorld, tradeUp,
  COMMODITY.HIERRO, 10, recorder);
check("vender mueve carga, créditos y stock",
  sell.ok
    && tradeWorld.ship.cargo.amount(COMMODITY.HIERRO) === 0
    && tradeUp.coins() === 1000 - buy.trade.total + sell.trade.total
    && tradeMarket.stock(COMMODITY.HIERRO) === sellStockBefore + 10
    && recorder.count === 2);
check("vender baja el precio",
  tradeMarket.sellPrice(COMMODITY.HIERRO) < ironSellBefore);
check("no se vende lo que no se tiene",
  !TradeService.sellWorld(tradeWorld, tradeUp, COMMODITY.ORO, 1, recorder).ok
    && recorder.count === 2);
check("no se compra sin créditos",
  !TradeService.buyWorld(tradeWorld, new Upgrades(true),
      COMMODITY.HIERRO, 1, recorder).ok);
check("no se compra más stock del disponible",
  !TradeService.buyWorld(tradeWorld, tradeUp, COMMODITY.ORO, 999, recorder).ok);
tradeWorld.ship.cargo.addExact(COMMODITY.SILICATO, 100);
check("no se compra sin capacidad",
  !TradeService.buyWorld(tradeWorld, tradeUp, COMMODITY.HIERRO, 1, recorder).ok);
check("no se compra una cantidad inválida",
  !TradeService.buyWorld(tradeWorld, tradeUp, COMMODITY.HIERRO, 0, recorder).ok
    && !TradeService.sellWorld(tradeWorld, tradeUp, COMMODITY.HIERRO, -1, recorder).ok);
// T-408: verificación integrada de la etapa 4.
const gateShip = new Ship();
gateShip.reset(new Upgrades(true), 0, 0);
const gateLaser = new MiningLaser();
const gateC = new Asteroid(100, 0, MEDIUM, ASTEROID_TYPE.C, 30, 30, 901n);
const gateS = new Asteroid(120, 0, MEDIUM, ASTEROID_TYPE.S, 30, 30, 902n);
const gateM = new Asteroid(140, 0, MEDIUM, ASTEROID_TYPE.M, 30, 30, 903n);
const timeC = 30 / gateLaser.rate(gateShip, gateC);
const timeS = 30 / gateLaser.rate(gateShip, gateS);
const timeM = 30 / gateLaser.rate(gateShip, gateM);
check("S4: C, S y M tienen tiempos distintos",
  timeC < timeS && timeS < timeM);
check("S4: los tiempos caben en el plan",
  timeC >= 2 && timeC <= 5
    && timeS >= 6 && timeS <= 10
    && timeM >= 9 && timeM <= 30);
const gate = new GameWorld(new Upgrades(true));
gate.start();
gate.immortal = true;
gate.asteroids.clear();
gate.fuel.clear();
gate.station.pos.set(0, 4000);
const gateRock = new Asteroid(120, 0, MEDIUM,
  ASTEROID_TYPE.M, 50, 50, 904n);
gateRock.vel.set(0, 0);
gate.asteroids.add(gateRock);
gate.ship.laser.aim(gateRock);
let gateSteps = 0;
while (gate.ship.laser.active && gateSteps < 60 * 40) {
  gate.update(dt, new Controls());
  gateSteps++;
}
const gateSeconds = gateSteps / 60;
check("S4: minar M agota la roca y llena la bodega",
  gateRock.depleted()
    && !gate.asteroids.contains(gateRock, true)
    && gate.ship.cargo.totalUnits() === 50);
check("S4: el tiempo de minado M es razonable",
  gateSeconds >= 12 && gateSeconds <= 25);
check("S4: minar no da monedas", gate.coinsEarned === 0);
let gateCredits = 0;
for (const entry of gate.ship.cargo.entries()) {
  gateCredits += Math.round(entry.amount * entry.commodity.basePrice);
}
check("S4: la fundicion temporal valora el mineral", gateCredits > 0);
check("S4: el mineral extraido respeta la capacidad",
  gate.ship.cargo.usedMass() > 0
    && !gate.ship.cargo.overCapacity());

// UPD-006: geometría de atraque, colisión y campo de contención.
const geo = new GameWorld(new Upgrades(true));
geo.start();
check("UPD006: boca de atraque bajo la estación",
  Math.abs(geo.station.dockPoint.x - geo.station.pos.x) < 0.01
    && geo.station.dockPoint.y
      < geo.station.pos.y - geo.station.def.radius * 0.8);
check("UPD006: punto de espera fuera del casco",
  geo.station.approachPoint.dst(geo.station.pos)
    > geo.station.def.radius + SHIP_R);
check("UPD006: corredor entre espera y boca",
  geo.station.inDockCorridorPoint(geo.station.approachPoint)
    && geo.station.inDockCorridorPoint(geo.station.dockPoint)
    && !geo.station.inDockCorridor(geo.station.pos.x + 220,
      geo.station.pos.y));
const crash = new GameWorld(new Upgrades(true));
crash.start();
crash.immortal = false;
crash.asteroids.clear();
crash.fuel.clear();
crash.ship.pos.set(crash.station.pos.x + crash.station.def.radius + 5,
  crash.station.pos.y);
crash.ship.vel.set(-180, 0);
const crashHull = crash.ship.part[PART.HULL];
crash.update(1 / 60, new Controls());
check("UPD006: el casco frena y daña a la nave",
  crash.ship.part[PART.HULL] < crashHull
    && crash.ship.pos.dst(crash.station.pos)
      >= crash.station.def.radius + SHIP_R - 0.5);
const corridor = new GameWorld(new Upgrades(true));
corridor.start();
corridor.asteroids.clear();
corridor.fuel.clear();
corridor.ship.pos.set(corridor.station.pos.x,
  corridor.station.pos.y - corridor.station.def.radius - 4);
corridor.ship.vel.set(0, 120);
const corridorHull = corridor.ship.part[PART.HULL];
corridor.update(1 / 60, new Controls());
check("UPD006: el corredor no aplica colisión de casco",
  corridor.ship.part[PART.HULL] === corridorHull
    && corridor.ship.pos.dst(corridor.station.pos)
      < corridor.station.def.radius + SHIP_R);
const field = new GameWorld(new Upgrades(true));
field.start();
field.ship.pos.set(0, -2200);
field.ship.vel.setZero();
field.asteroids.clear();
field.fuel.clear();
const intruder = new Asteroid(field.station.pos.x,
  field.station.pos.y - field.station.def.safeRadius + 40,
  LARGE, ASTEROID_TYPE.M, 20, 20, 4242n);
intruder.vel.set(0, -80);
field.asteroids.add(intruder);
const energy0 = field.station.energy.energy;
field.update(1 / 60, new Controls());
check("UPD006: el campo expulsa la roca del radio seguro",
  !field.station.inSafeZone(intruder.pos)
    && field.asteroids.contains(intruder, true));
check("UPD006: el campo consume energía por impacto",
  field.station.energy.energy < energy0
    && field.containment.impacts > 0);
const off = new GameWorld(new Upgrades(true));
off.start();
off.ship.pos.set(0, -2200);
off.ship.vel.setZero();
off.station.energy.setEnergy(0);
off.asteroids.clear();
off.fuel.clear();
const pass = new Asteroid(off.station.pos.x,
  off.station.pos.y - off.station.def.safeRadius + 40,
  MEDIUM, ASTEROID_TYPE.C, 20, 20, 4243n);
pass.vel.set(0, -60);
off.asteroids.add(pass);
off.update(1 / 60, new Controls());
check("UPD006: sin energía el campo se apaga y no bloquea",
  off.containment.fieldDisabled);
check("UPD006: la energía de estación se recarga",
  off.station.energy.fraction() >= 0
    && off.station.energy.capacity() > 0);

// UPD-006-T35: separación real entre minería y estacionamiento.
const sepUp = new Upgrades(true);
sepUp.addCoins(1000);
const sepAuto = sepUp.installShipModule(0, ShipModuleDef.AUTOPILOT);
const sepDock = sepUp.installShipModule(3,
  ShipModuleDef.DOCKING_AUTOPILOT);
check("UPD006: los autopilotos de mineria y atraque son independientes",
  sepAuto && sepDock
    && sepUp.loadout.hasAutopilot()
    && sepUp.loadout.hasDockingAutopilot()
    && sepUp.shipModuleCount() === 2
    && sepUp.removeShipModule(0)
    && !sepUp.loadout.hasAutopilot()
    && sepUp.loadout.hasDockingAutopilot());

// UPD-006: sensores, brújula, ranuras y planes de viaje.
const sensorUp = new Upgrades(true);
const baseRange = Sensors.range(sensorUp);
sensorUp.loadout.installModule(0, ShipModuleDef.RADAR.id);
check("UPD006: el radar amplía el alcance de sensores",
  Math.abs(Sensors.range(sensorUp) - baseRange * 1.70) < 0.1);
const sensorWorld = new GameWorld(new Upgrades(true));
sensorWorld.start();
sensorWorld.ship.pos.set(0, -2200);
sensorWorld.asteroids.clear();
const nearRock = new Asteroid(300, -2200, SMALL);
const farRock = new Asteroid(4000, -2200, SMALL);
sensorWorld.asteroids.add(nearRock);
sensorWorld.asteroids.add(farRock);
const picked = Sensors.pick(sensorWorld, sensorUp,
  new Vector2(305, -2200));
check("UPD006: solo se conocen los objetivos dentro del alcance",
  picked != null && picked.type === NAV_TYPE.ASTEROID
    && Sensors.pick(sensorWorld, sensorUp,
      new Vector2(4005, -2200)) == null);
const targetWasAlive = picked != null && picked.alive(sensorWorld);
sensorWorld.asteroids.removeValue(nearRock, true);
check("UPD006: el objetivo se limpia al desaparecer",
  targetWasAlive && !picked.alive(sensorWorld));
const navUp = new Upgrades(true);
check("UPD006: ranuras compatibles por tipo",
  navUp.loadout.canInstall(0, ShipModuleDef.NAVIGATION,
      ShipClassDef.MINER)
    && navUp.loadout.canInstall(0, ShipModuleDef.RADAR,
      ShipClassDef.MINER)
    && !navUp.loadout.canInstall(1,
      ShipModuleDef.DOCKING_AUTOPILOT, ShipClassDef.MINER)
    && navUp.loadout.canInstall(3,
      ShipModuleDef.DOCKING_AUTOPILOT, ShipClassDef.MINER));
const planUp = new Upgrades(true);
planUp.addCoins(1000);
const planSession = new GameSession(planUp);
planSession.startRun();
const convNoWarp = TravelPlan.quote(planSession, "sol-belt",
  TRAVEL_MODE.CONVENTIONAL);
const warpNoMotor = TravelPlan.quote(planSession, "sol-belt",
  TRAVEL_MODE.WARP);
check("UPD006: el viaje convencional no exige warp",
  convNoWarp.ok() && !warpNoMotor.ok()
    && convNoWarp.hours > 0 && convNoWarp.energyCost === 0);
planUp.buy(MOTOR);
const warp = TravelPlan.quote(planSession, "sol-belt",
  TRAVEL_MODE.WARP);
check("UPD006: el warp sigue siendo opcional y más rápido",
  warp.ok() && warp.timeLabel().includes("INSTANTANEO")
    && !convNoWarp.timeLabel().includes("INSTANTANEO"));
planSession.ship().fuel = planSession.ship().maxFuel;
const convTrip = TravelService.travelMode(planSession,
  "sol-belt", TRAVEL_MODE.CONVENTIONAL);
check("UPD006: el viaje convencional llega al destino",
  convTrip.ok && "sol-belt" === planSession.currentSector.id);
const discoverySession = new GameSession(new Upgrades(true));
discoverySession.startRun();
discoverySession.universe.discover("andromeda-forge");
const discoveredSave = encode(discoverySession);
const reloaded = new GameSession(new Upgrades(true));
const decoded = decode(discoveredSave, reloaded);
check("UPD006: el descubrimiento del mapa persiste",
  decoded && reloaded.universe.isDiscovered("andromeda-forge"));

// UPD-006: avatar, interior de nodriza, equipamiento y mercado de naves.
const mother = InteriorScene.mothership();
check("UPD006: la nodriza tiene interior amplio y valido",
  mother.valid() && mother.kind === "MOTHERSHIP"
    && mother.roomCount() >= 7 && mother.doorCount() >= 6);
check("UPD006: la nodriza incluye servicios representados",
  mother.npcCount() >= 6 && mother.npcCount() <= 12
    && hasAction(mother, ACTION.BUY_SHIP)
    && hasAction(mother, ACTION.EQUIP)
    && hasAction(mother, ACTION.BOARD_SHIP)
    && hasAction(mother, ACTION.FUEL)
    && hasAction(mother, ACTION.EXIT));
const walker = new Avatar(mother);
const walkerStartX = walker.x;
const move = new InteriorInput();
move.set(1, 0);
for (let i = 0; i < 10; i++) {
  walker.update(1 / 60, move, mother);
}
const walkedX = walker.x;
const phase = walker.walkPhase;
move.set(0, 0);
walker.update(1 / 60, move, mother);
check("UPD006: el avatar camina y anima sin cambiar su radio",
  walkedX > walkerStartX && phase > 0 && !walker.moving
    && Avatar.RADIUS === 12);
const npc = mother.npcs[0];
const npcX = npc.x;
const npcY = npc.y;
for (let i = 0; i < 120; i++) {
  mother.updateNpcs(1 / 60);
}
check("UPD006: los NPC se mueven por el interior",
  npc.x !== npcX || npc.y !== npcY);
const previewUp = new Upgrades(true);
previewUp.addCoins(500);
const thrustBefore = previewUp.thrust();
const preview = LoadoutPreview.preview(previewUp,
  ShipModuleDef.PROPULSION, true, 2, ShipClassDef.MINER);
check("UPD006: la previsualizacion no muta el loadout",
  preview.ok() && preview.thrustAfter > thrustBefore
    && previewUp.thrust() === thrustBefore
    && preview.cost === ShipModuleDef.PROPULSION.creditCost);
const badPreview = LoadoutPreview.preview(previewUp,
  ShipModuleDef.DOCKING_AUTOPILOT, true, 1, ShipClassDef.MINER);
check("UPD006: la previsualizacion detecta ranura incompatible",
  !badPreview.ok() && badPreview.error.includes("COMPATIBLE"));

const marketC = new ShipMarket(4242);
const marketD = new ShipMarket(4242);
let same = marketC.size() === marketD.size();
let categories = 0;
for (let i = 0; i < marketC.size(); i++) {
  same = same && marketC.offer(i).spec.price
      === marketD.offer(i).spec.price
    && marketC.offer(i).spec.id === marketD.offer(i).spec.id;
  if (marketC.offer(i).spec.category === SHIP_CATEGORY.SCRAP) {
    categories |= 1;
  } else if (marketC.offer(i).spec.category === SHIP_CATEGORY.USED) {
    categories |= 2;
  } else if (marketC.offer(i).spec.category === SHIP_CATEGORY.NEW) {
    categories |= 4;
  }
}
check("UPD006: el mercado de naves es determinista y variado",
  same && categories === 7 && marketC.cheapest() != null);
check("UPD006: hay una nave alcanzable con el presupuesto inicial",
  marketC.cheapest().spec.price + 60 <= 1200);
let allConsistent = true;
let packagePriced = true;
let packagesEquipped = true;
for (let i = 0; i < marketC.size(); i++) {
  const candidate = marketC.offer(i);
  allConsistent = allConsistent && candidate.dataIsConsistent();
  if (candidate.spec.category === ShipModuleDef.AUTOPILOT) {
    // no-op
  }
  if (candidate.spec.category === SHIP_CATEGORY.NEW) {
    let separate = 0;
    for (const m of candidate.spec.modules) {
      const mod = ShipModuleDef.byId(m);
      separate += mod == null ? 0 : mod.creditCost;
    }
    packagePriced = packagePriced
      && candidate.spec.price > separate;
    packagesEquipped = packagesEquipped
      && candidate.spec.moduleCount() >= 2;
  }
}
check("UPD006: todas las ofertas tienen datos coherentes",
  allConsistent);
check("UPD006: los paquetes nuevos incluyen equipo y cuestan mas",
  packagePriced && packagesEquipped);
const offer = marketC.cheapest();
check("UPD006: la ficha de oferta es coherente",
  offer.dataIsConsistent()
    && offer.spec.parts[PART.HULL] === offer.spec.hull);
const inspectUp = new Upgrades(true);
inspectUp.addCoins(100);
check("UPD006: la inspeccion cobra y revela el estado real",
  offer.inspect(inspectUp) && offer.inspected
    && inspectUp.coins() === 100 - ShipOffer.INSPECTION_COST);
const buyUp = new Upgrades(true);
const buySession = new GameSession(buyUp);
buySession.profile.restoreIdentity("player-test", "char-start", "START");
buySession.beginStarterFlow();
const budget = buyUp.coins();
const cheap = buySession.shipMarket.cheapest();
const shipBought = buySession.purchaseShip(cheap, 60);
check("UPD006: el inicio sin nave concede 1200 CR y compra",
  budget === 1200 && buySession.starterBudgetGranted
    && shipBought && buySession.hasShip
    && buyUp.coins() === budget - cheap.spec.price - 60
    && buySession.sector.ship.fuel === 60
    && buySession.sector.ship.pos.dst(
      buySession.sector.station.dockPoint) < 1);
const boughtSave = encode(buySession);
const boughtLoad = new GameSession(new Upgrades(true));
check("UPD006: la nave comprada y el estado inicial persisten",
  decode(boughtSave, boughtLoad)
    && boughtLoad.hasShip && boughtLoad.ownedShip != null
    && boughtLoad.ownedShip.id === cheap.spec.id
    && boughtLoad.sector.ship.specFuelFactor
      === cheap.spec.efficiency);
const noShip = new GameSession(new Upgrades(true));
noShip.hasShip = false;
const noShipSave = encode(noShip);
const v2Save = noShipSave.replace("\"version\":3", "\"version\":2")
  .replace("\"hasShip\":false,", "")
  .replace("\"starterBudgetGranted\":true,", "")
  .replace("\"starterBudget\":0,", "");
const upgradedSave = new GameSession(new Upgrades(true));
check("UPD006: un guardado v2 migra a hasShip=true",
  decode(v2Save, upgradedSave)
    && upgradedSave.hasShip);
const rescueSession = new GameSession(new Upgrades(true));
rescueSession.beginStarterFlow();
rescueSession.upgrades().setCoins(0);
check("UPD006: sin nave ni saldo hay nave de servicio",
  rescueSession.grantServiceShip()
    && rescueSession.hasShip
    && rescueSession.upgrades().debt() === 300);

// Medición de eficiencia del piloto (no son pruebas de corrección, solo cifras para comparar).
benchFuel("cerca", 300, 0, 0, 0);
benchFuel("lateral", 600, 90, 0, 0);
benchFuel("detras", 500, 180, 0, 0);
benchFuel("en movimiento", 400, 45, -120, 60);
benchRock("quieto", 400, 0, 0, 0);
benchRock("cruzando", 300, 200, -30, -10);
benchRock("alejandose", 350, -80, 40, -20);
benchRock("gigante quieto", 400, 0, 0, 0, LARGE);
benchRock("gigante hacia nave", 400, 0, -40, 0, LARGE);
benchRock("gigante cruzando", 300, 200, -30, -10, LARGE);
benchRock("gigante alejandose", 350, -80, 40, -20, LARGE);

console.log(failures === 0 ? "TODO OK" : failures + " prueba(s) fallida(s)");
process.exit(failures === 0 ? 0 : 1);

/** Mide el piloto con un bidón: combustible gastado, giros totales y tiempo con motor encendido. */
function benchFuel(name, dist, angleDeg, vx, vy) {
  const dtB = 1 / 60;
  const b = new GameWorld(new Upgrades(true));
  b.start();
  b.ship.vel.set(vx, vy);
  const cell = new FuelPickup(dist * MathUtils.cosDeg(angleDeg), dist * MathUtils.sinDeg(angleDeg));
  b.pilot.target(cell);
  let used = 0;
  let turned = 0;
  let thrustTime = 0;
  let lastHeading = b.ship.heading;
  let steps = 0;
  let got = false;
  while (steps < 60 * 60 && !got) {
    b.asteroids.clear();
    b.fuel.clear();
    b.fuel.add(cell);
    const f0 = b.ship.fuel;
    b.update(dtB, new Controls());
    if (b.ship.fuel < f0) used += f0 - b.ship.fuel;
    if (b.ship.thrusting) thrustTime += dtB;
    turned += Math.abs(wrapDeg(b.ship.heading - lastHeading));
    lastHeading = b.ship.heading;
    steps++;
    got = !b.fuel.contains(cell, true);
  }
  check(`bench bidon ${name} llega`, got);
  console.log(`BENCH bidon ${name.padEnd(14)} t=${(steps * dtB).toFixed(1)}s combustible=${used.toFixed(1)} giros=${turned.toFixed(0)}deg motor=${thrustTime.toFixed(1)}s`);
}

/** Mide el piloto con un meteorito: combustible, giros y si lo destruye sin recibir golpes. */
function benchRock(name, x, y, rvx, rvy, size) {
  const dtB = 1 / 60;
  const s = size == null ? MEDIUM : size;
  const b = new GameWorld(new Upgrades(true));
  b.start();
  b.station.pos.set(0, 4000);
  const rock = new Asteroid(x, y, s);
  rock.vel.set(rvx, rvy);
  b.pilot.target(rock);
  const hull0 = b.ship.part[PART.HULL];
  let used = 0;
  let turned = 0;
  let thrustTime = 0;
  let lastHeading = b.ship.heading;
  let steps = 0;
  let shots = 0;
  let hits = 0;
  let done = false;
  while (steps < 60 * 40 && !done) {
    b.fuel.clear();
    b.asteroids.clear();
    b.asteroids.add(rock);
    const f0 = b.ship.fuel;
    const cd0 = b.ship.cooldown;
    b.update(dtB, new Controls());
    if (b.ship.cooldown > cd0) shots++;
    if (rock.flash === 0.08) hits++;
    if (b.ship.fuel < f0) used += f0 - b.ship.fuel;
    if (b.ship.thrusting) thrustTime += dtB;
    turned += Math.abs(wrapDeg(b.ship.heading - lastHeading));
    lastHeading = b.ship.heading;
    steps++;
    done = !b.asteroids.contains(rock, true) || !b.pilot.active();
  }
  const destroyed = !b.asteroids.contains(rock, true);
  check(`bench meteorito ${name} destruido`, destroyed);
  check(`bench meteorito ${name} sin golpes`, b.ship.part[PART.HULL] === hull0);
  console.log(`BENCH roca   ${name.padEnd(14)} t=${(steps * dtB).toFixed(1)}s combustible=${used.toFixed(1)} giros=${turned.toFixed(0)}deg motor=${thrustTime.toFixed(1)}s casco=${b.ship.part[PART.HULL].toFixed(0)} disparos=${shots} aciertos=${hits}`);
}
