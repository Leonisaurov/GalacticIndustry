// Codec del guardado v2 (SaveCodec): convierte una GameSession completa a
// JSON y viceversa. La decodificación se valida primero; solo se aplica a la
// sesión cuando todo el texto es válido. Misma estructura y semántica que el
// códec Java: version=3, profile, pilot, ship, sector, station, agents,
// playerStation, playerMarket, sectorSnapshots, interior.

import { Pilot, PilotStatus } from "../core/Pilot.js";
import { LifeSupport } from "../core/LifeSupport.js";
import { MathUtils } from "../gdx/MathUtils.js";
import { GameSession, RUN_KEY } from "../core/GameSession.js";
import { ZOOM_EXTERIOR_MIN, ZOOM_EXTERIOR_MAX,
         ZOOM_INTERIOR_MIN, ZOOM_INTERIOR_MAX } from "../core/ZoomLimits.js";
import { GameData } from "../core/GameData.js";
import { UniverseState } from "../core/UniverseState.js";
import { PlayerProfile } from "../core/PlayerProfile.js";
import { PlayerStation } from "../core/PlayerStation.js";
import { Upgrades } from "../core/Upgrades.js";
import { ShipLoadout, COUNT, MODULE_SLOTS } from "../core/ShipLoadout.js";
import { Ship } from "../core/Ship.js";
import { ShipClassDef, SHIP_CLASS } from "../core/ShipClassDef.js";
import { ShipSpec, SHIP_CATEGORY } from "../core/ShipSpec.js";
import { ShipModuleDef } from "../core/ShipModuleDef.js";
import { COMMODITY, COMMODITIES } from "../core/Commodity.js";
import { Market } from "../core/Market.js";
import { PilotAgent, AGENT_STATE } from "../core/PilotAgent.js";
import { AgentRoster } from "../core/AgentRoster.js";
import { Mission, MISSION_STATUS } from "../core/Mission.js";
import { Station } from "../core/Station.js";
import { StationModule } from "../core/StationModule.js";
import { MODULE_DEF, ModuleDef } from "../core/ModuleDef.js";
import { CargoHold } from "../core/CargoHold.js";
import { SectorRuntime } from "../core/SectorRuntime.js";
import { Asteroid } from "../core/Asteroid.js";
import { AsteroidType, ASTEROID_TYPE } from "../core/AsteroidType.js";
import { FuelPickup } from "../core/FuelPickup.js";
import { OreFragment } from "../core/OreFragment.js";
import { PART, PART_COUNT, PART_MAX } from "../core/ShipConstants.js";

export const VERSION = 3;

const finiteNum = (v, d) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : d;
};

// ---------- encode ----------

export function encode(session) {
  const world = session.sector;
  const ship = world.ship;
  const spec = session.ownedShip;
  const market = world.station?.market;
  const interiorScene = session.playerStation.buildInterior();
  const interiorCount = interiorScene ? interiorScene.moduleCount?.() ?? session.playerStation.moduleCount() : session.playerStation.moduleCount();

  const out = {
    version: VERSION,
    currentSector: session.currentSector?.id ?? GameData.START_SECTOR_ID,
    discovered: session.universe.discoveredSectorIds(),
    stationEnergy: world?.station == null ? -1 : world.station.energy.energy,
    profile: {
      playerId: session.profile.playerId,
      characterId: session.profile.id,
      id: session.profile.id, // compat: v2 leía "id"
      name: session.profile.name,
      coins: session.profile.upgrades.coins(),
      refills: session.profile.upgrades.refillCount(),
      debt: session.profile.upgrades.debt(),
      hasShip: session.hasShip,
      starterBudgetGranted: session.starterBudgetGranted,
      starterBudget: session.starterBudget,
      ...(spec == null ? {} : {
        ownedShip: {
          id: spec.id,
          label: spec.label,
          category: spec.category,
          shipClass: spec.shipClass.id,
          hull: spec.hull,
          fuelCapacity: spec.fuelCapacity,
          efficiency: spec.efficiency,
          massFactor: spec.massFactor,
          cargo: spec.cargoCapacity,
          price: spec.price,
          description: spec.description,
          parts: [...spec.parts],
          modules: [...spec.modules],
        },
      }),
      levels: Array.from({ length: COUNT }, (_, i) => session.profile.upgrades.loadout.level(i)),
      modules: Array.from({ length: MODULE_SLOTS }, (_, i) => session.profile.upgrades.loadout.module(i)),
    },
    pilot: {
      health: session.pilot.health,
      maxHealth: session.pilot.maxHealth,
      oxygen: session.pilot.oxygen,
      o2Max: session.pilot.o2Max,
      status: session.pilot.status,
      aboard: session.pilot.aboard,
      grace: session.pilot.oxygenGrace,
    },
    lifeSupport: {
      filter: session.lifeSupport.filter,
      leak: session.lifeSupport.leak,
      breach: session.lifeSupport.breach,
    },
    // Zoom del jugador por contexto (v3 aditivo: Java lo lee/escribe/aplica;
    // en versiones anteriores se ignoraba y se usaba el clamp por defecto).
    zoom: {
      exterior: session.zoomExterior,
      interior: session.zoomInterior,
    },
    ship: {
      x: ship.pos.x,
      y: ship.pos.y,
      vx: ship.vel.x,
      vy: ship.vel.y,
      heading: ship.heading,
      fuel: ship.fuel,
      hull: ship.part[PART.HULL],
      invulnerable: ship.invulnerable,
      docked: ship.docked,
      shipClass: session.upgrades().shipClass().id,
      specFuelCapacity: ship.specFuelCapacity,
      specFuelFactor: ship.specFuelFactor,
      specMassFactor: ship.specMassFactor,
      parts: [...ship.part],
      cargo: ship.cargo.entries().map((c) => ({ commodity: c.commodity.name, amount: c.amount })),
    },
    sector: {
      sectorId: session.currentSector?.id ?? GameData.START_SECTOR_ID,
      coinsEarned: world.coinsEarned,
      score: world.score,
      elapsed: world.elapsed,
      lastSimTime: Date.now(),
      legacyWreck: world.legacyWreck,
      legacyX: world.legacyWreckPos.x,
      legacyY: world.legacyWreckPos.y,
      legacyHeading: world.legacyWreckHeading,
      legacyHull: world.legacyWreckHull,
      legacyClass: world.legacyWreckClass.id,
      legacyParts: [...world.legacyWreckParts],
      chunks: [...world.generatedChunks()].map((k) => Number(k)),
      asteroids: (() => {
        const out = [];
        for (let i = 0; i < world.asteroids.size; i++) {
          const a = world.asteroids.get(i);
          out.push({ x: a.pos.x, y: a.pos.y, vx: a.vel.x, vy: a.vel.y,
            size: a.size, hp: a.hp, type: a.type.name, reserve: a.reserve, maxReserve: a.maxReserve });
        }
        return out;
      })(),
      pickups: (() => {
        const out = [];
        for (let i = 0; i < world.fuel.size; i++) {
          const f = world.fuel.get(i);
          out.push({ x: f.pos.x, y: f.pos.y, life: f.lifeRemaining() });
        }
        return out;
      })(),
      fragments: (() => {
        const out = [];
        for (let i = 0; i < world.fragments.size; i++) {
          const o = world.fragments.get(i);
          out.push({ x: o.pos.x, y: o.pos.y, vx: o.vel.x, vy: o.vel.y,
            commodity: o.commodity.name, amount: o.amount, life: o.lifeRemaining() });
        }
        return out;
      })(),
      agents: Array.from({ length: world.agents.size() }, (_, i) => world.agents.get(i)).map((a) => ({
        id: a.id,
        name: a.name,
        role: a.role,
        state: a.state,
        fuel: a.fuel,
        maxFuel: a.maxFuel,
        credits: a.credits,
        commodity: a.commodity.name,
        timer: a.timer,
        objective: a.objective,
        cargo: a.cargo.entries().map((c) => ({ commodity: c.commodity.name, amount: c.amount })),
      })),
      station: {
        x: world.station.pos.x,
        y: world.station.pos.y,
        name: world.station.def.name,
        storage: world.station.storage.hold.entries().map((c) => ({ commodity: c.commodity.name, amount: c.amount })),
        market: {
          spread: market.spreadValue(),
          stock: COMMODITIES.map((c) => market.stockOf(c)),
          target: COMMODITIES.map((c) => market.targetOf(c)),
          production: COMMODITIES.map((c) => market.productionOf(c)),
          consumption: COMMODITIES.map((c) => market.consumptionOf(c)),
        },
        missions: world.station.missions.missions().map((m) => ({
          id: m.id,
          commodity: m.commodity.name,
          amount: m.amount,
          reward: m.reward,
          deadline: m.deadline,
          remaining: m.remaining,
          status: m.status,
        })),
      },
      playerStation: {
        built: session.playerStation.built(),
        x: session.playerStation.pos.x,
        y: session.playerStation.pos.y,
        sectorId: session.playerStation.sectorId(),
        modules: Array.from({ length: session.playerStation.slotCount() }, (_, i) => i)
          .map((slot) => {
            const m = session.playerStation.moduleAt(slot);
            return m ? { slot, def: m.def.displayName, level: m.level() } : null;
          })
          .filter((m) => m != null),
        storage: session.playerStation.stationStorage().hold.entries()
          .filter((c) => c.amount > 0)
          .map((c) => ({ commodity: c.commodity.name, amount: c.amount })),
        interior: {
          id: interiorScene?.id ?? "player-station",
          kind: interiorScene?.kind ?? "PLAYER_STATION",
          rooms: interiorScene ? interiorScene.roomCount() : 1 + interiorCount,
          doors: interiorScene ? interiorScene.doorCount() : interiorCount,
          interactables: interiorScene ? interiorScene.interactableCount() : interiorCount + 1,
          // Avatar fields (T17/T28)
          ...(session.interiorRoom != null ? {
            avatarRoom: session.interiorRoom,
            avatarX: session.interiorX,
            avatarY: session.interiorY,
            avatarActive: session.interiorActive,
          } : {}),
        },
        ...(session.playerStation.tradeMarket() == null ? {} : {
          playerMarket: {
            spread: session.playerStation.tradeMarket().spreadValue(),
            stock: COMMODITIES.map((c) => session.playerStation.tradeMarket().stockOf(c)),
            target: COMMODITIES.map((c) => session.playerStation.tradeMarket().targetOf(c)),
            production: COMMODITIES.map((c) => session.playerStation.tradeMarket().productionOf(c)),
            consumption: COMMODITIES.map((c) => session.playerStation.tradeMarket().consumptionOf(c)),
          },
        }),
      },
      sectorSnapshots: session.universe.snapshots().map(writeSnapshot),
    },
  };
  return JSON.stringify(out, null, 0);
}

function writeSnapshot(snapshot) {
  return {
    id: snapshot.sectorId,
    chunks: snapshot.chunks.map((k) => Number(k)),
    asteroids: snapshot.asteroids.map((a) => ({
      x: a.x, y: a.y, vx: a.vx, vy: a.vy,
      size: a.size, hp: a.hp, type: a.type.name, reserve: a.reserve, maxReserve: a.maxReserve,
      seed: a.seed.toString(),
    })),
    pickups: snapshot.fuel.map((f) => ({ x: f.x, y: f.y, life: f.life })),
  };
}

// ---------- decode/validate ----------

const intArray = (a) => (Array.isArray(a) ? a.map((n) => Math.trunc(n)) : null);
const clamp = (v, min, max) => (v < min ? min : v > max ? max : v);
const clampSize = (s) => (s < 0 ? 0 : s > 2 ? 2 : s | 0);

export function validate(text) {
  return parse(text) != null;
}

// Claves de chunk (long de Java) como enteros seguros de JS: en juego normal
// |key| < 2^53 siempre (cx,cy acotados); una clave fuera del rango exacto solo
// llega de un JSON manipulado a mano y se rechaza (S-167).
function chunkKey(k) {
  const n = typeof k === "number" ? k : Number(String(k).trim());
  if (!Number.isSafeInteger(n)) return null;
  return BigInt(n);
}

// Número de campo de asteroide: finito exigido (Java rechazaría el string con
// NumberFormatException → save INVALID; un NaN aquí daría rocas inmatables).
function rockNumber(v, fallback) {
  const n = Math.trunc(Number(v ?? fallback));
  return Number.isFinite(n) ? n : null;
}

// Entero seguro: rechaza Infinity/NaN/1e309 (JSON.parse los produce) en vez de
// propagarlos; paridad defensiva con Java getInt/NumberFormatException (R2E-01).
function safeInt(v, fallback = 0) {
  const n = Math.trunc(Number(v ?? fallback));
  return Number.isFinite(n) ? n : fallback;
}

export function decode(text, session) {
  const d = parse(text);
  return d != null && apply(d, session);
}

function parse(text) {
  if (text == null || text === "") return null;
  let root;
  try {
    root = JSON.parse(text);
  } catch (e) {
    return null;
  }
  if (!root || typeof root !== "object") return null;
  try {
    return parseCore(root);
  } catch (e) {
    // Paridad con Java (SaveCodec.catch RuntimeException → INVALID): un JSON
    // sintácticamente válido pero numéricamente hostil se rechaza, no lanza (S-167).
    console.warn("SaveCodec.parse: save rechazado", e?.name ?? e);
    return null;
  }
}

function parseCore(root) {
  const version = Number(root.version ?? 0);
  if (!(version >= 2 && version <= VERSION)) return null;
  const profile = root.profile, pilot = root.pilot, ship = root.ship, sector = root.sector, lifeSupport = root.lifeSupport;
  if (!profile || !pilot || !ship || !sector) return null;

  const d = {};
  d.playerId = String(profile.playerId ?? PlayerProfile.DEFAULT_PLAYER_ID);
  d.profileId = String(profile.characterId ?? profile.id ?? PlayerProfile.DEFAULT_ID);
  d.profileName = String(profile.name ?? PlayerProfile.DEFAULT_NAME);
  // Rango [0, 2^31-1]: Java satura el entero al cargar (d2i) y luego clampa a
  // >=0 (Upgrades); la web guardaba hasta 2^53 (S-167).
  const INT32_MAX = 2147483647;
  d.coins = clamp(safeInt(profile.coins, 0), 0, INT32_MAX);
  d.refills = clamp(safeInt(profile.refills, 0), 0, INT32_MAX);
  d.debt = clamp(safeInt(profile.debt, 0), 0, INT32_MAX);
  d.hasShip = profile.hasShip !== false; // missing → true (v2)
  d.starterBudgetGranted = profile.starterBudgetGranted !== false;
  d.starterBudget = Math.max(0, safeInt(profile.starterBudget, 0));

  // Zoom del jugador por contexto (v3): defaults 1/1 si falta el bloque.
  const zoom = root.zoom;
  d.zoomExterior = Number(zoom?.exterior ?? 1);
  d.zoomInterior = Number(zoom?.interior ?? 1);
  if (!Number.isFinite(d.zoomExterior)) d.zoomExterior = 1;
  if (!Number.isFinite(d.zoomInterior)) d.zoomInterior = 1;

  // ownedShip
  const owned = profile.ownedShip;
  if (owned && typeof owned === "object" && owned !== null) {
    let category = SHIP_CATEGORY.USED;
    const cat = String(owned.category ?? "USED").toUpperCase();
    if (cat === "SCRAP") category = SHIP_CATEGORY.SCRAP;
    else if (cat === "NEW") category = SHIP_CATEGORY.NEW;
    const specModules = Array.isArray(owned.modules)
      ? owned.modules.filter((m) => typeof m === "string" && m.length > 0) : [];
    const specParts = Array.isArray(owned.parts) ? owned.parts.map((n) => finiteNum(n, 0)) : [];
    const component = specParts.length > 1 ? (finiteNum(specParts[1], PART_MAX) / PART_MAX) : 1;
    d.ownedShip = new ShipSpec(
      String(owned.id ?? "owned"),
      String(owned.label ?? "NAVE"),
      category,
      ShipClassDef.byId(owned.shipClass ?? SHIP_CLASS.MINER.id),
      finiteNum(owned.hull, 100),
      Number.isFinite(component) ? component : 1,
      finiteNum(owned.fuelCapacity, 160),
      finiteNum(owned.efficiency, 1),
      finiteNum(owned.massFactor, 1),
      finiteNum(owned.cargo, 100),
      specModules,
      Math.trunc(finiteNum(owned.price, 0)) || 0,
      String(owned.description ?? ""));
  } else {
    d.ownedShip = null;
  }

  // levels
  const levels = profile.levels;
  if (!Array.isArray(levels) || levels.length < 5 || levels.length > COUNT) return null;
  d.levels = Array.from({ length: COUNT }, (_, i) =>
    i < levels.length ? safeInt(levels[i], 0) : 0);

  // modules
  d.modules = new Array(MODULE_SLOTS).fill(null);
  if (Array.isArray(profile.modules)) {
    for (let i = 0; i < Math.min(profile.modules.length, MODULE_SLOTS); i++) {
      const v = profile.modules[i];
      if (typeof v === "string" && v.length > 0) d.modules[i] = v;
    }
  }

  const strictFinite = (v, fallback) => {
    const n = Number(v ?? fallback);
    if (!Number.isFinite(n)) throw new Error("non-finite");
    return n;
  };
  d.health = strictFinite(pilot.health, Pilot.START_MAX);
  d.maxHealth = strictFinite(pilot.maxHealth, Pilot.START_MAX);
  d.oxygen = strictFinite(pilot.oxygen, Pilot.START_MAX);
  d.o2Max = strictFinite(pilot.o2Max, Pilot.START_MAX);
  d.status = String(pilot.status ?? PilotStatus.OK);
  d.aboard = pilot.aboard !== false;
  d.grace = strictFinite(pilot.grace, Pilot.O2_GRACE_SECONDS);
  if (lifeSupport && typeof lifeSupport === "object") {
    d.filter = clamp(strictFinite(lifeSupport.filter, LifeSupport.FILTER_MAX), 0, LifeSupport.FILTER_MAX);
    d.leak = Math.max(0, strictFinite(lifeSupport.leak, 0));
    d.breach = lifeSupport.breach === true;
  } else {
    d.filter = LifeSupport.FILTER_MAX;
    d.leak = 0;
    d.breach = false;
  }

  d.x = finiteNum(ship.x, 0);
  d.y = finiteNum(ship.y, 0);
  d.vx = finiteNum(ship.vx, 0);
  d.vy = finiteNum(ship.vy, 0);
  d.heading = finiteNum(ship.heading, 90);
  d.fuel = finiteNum(ship.fuel, 0);
  d.hull = finiteNum(ship.hull, 0);
  d.invulnerable = finiteNum(ship.invulnerable, 0);
  d.docked = ship.docked === true || ship.docked === 1 || ship.docked === "true";
  d.shipClass = String(ship.shipClass ?? SHIP_CLASS.MINER.id);
  d.specFuelCapacity = finiteNum(ship.specFuelCapacity, -1);
  d.specFuelFactor = finiteNum(ship.specFuelFactor, 1);
  d.specMassFactor = finiteNum(ship.specMassFactor, 1);
  const parts = ship.parts;
  if (!Array.isArray(parts) || parts.length < 7) return null;
  d.parts = Array.from({ length: PART_COUNT }, (_, i) =>
    i < parts.length ? strictFinite(parts[i], PART_MAX) : PART_MAX);

  d.cargo = [];
  if (Array.isArray(ship.cargo)) {
    for (const entry of ship.cargo) {
      if (!entry) continue;
      const commodity = COMMODITY.byDisplayName(entry.commodity);
      const amount = safeInt(entry.amount, 0);
      if (commodity && amount > 0) d.cargo.push({ commodity, amount });
    }
  }

  d.sectorId = String(sector.sectorId ?? GameData.START_SECTOR_ID);
  if (typeof root.currentSector === "string" && root.currentSector) d.sectorId = root.currentSector;
  d.discovered = [];
  if (Array.isArray(root.discovered)) {
    for (const id of root.discovered) {
      if (typeof id === "string" && id.length > 0) d.discovered.push(id);
    }
  }
  d.stationEnergy = strictFinite(root.stationEnergy, -1);
  d.coinsEarned = Math.trunc(strictFinite(sector.coinsEarned, 0)) || 0;
  d.score = Math.trunc(strictFinite(sector.score, 0)) || 0;
  d.elapsed = Math.max(0, strictFinite(sector.elapsed, 0));
  d.lastSimTime = strictFinite(sector.lastSimTime, 0);
  d.legacyWreck = sector.legacyWreck === true;
  d.legacyX = strictFinite(sector.legacyX, 0);
  d.legacyY = strictFinite(sector.legacyY, 0);
  d.legacyHeading = strictFinite(sector.legacyHeading, 0);
  d.legacyHull = strictFinite(sector.legacyHull, 0);
  // Partidas viejas sin el campo caen a MINER (retrocompatible).
  d.legacyClass = typeof sector.legacyClass === "string" && sector.legacyClass.length
    ? sector.legacyClass : SHIP_CLASS.MINER.id;
  if (Array.isArray(sector.legacyParts)) {
    d.legacyParts = sector.legacyParts.map((v) => strictFinite(v, 0));
  } else {
    d.legacyParts = new Array(PART_COUNT).fill(0);
  }

  if (!Array.isArray(sector.chunks)) return null;
  d.chunks = [];
  for (const k of sector.chunks) {
    const key = chunkKey(k);
    if (key == null) return null;
    d.chunks.push(key);
  }

  if (!Array.isArray(sector.asteroids)) return null;
  d.asteroids = [];
  for (const rock of sector.asteroids) {
    if (!rock) return null;
    const ax = rockNumber(rock.x, 0), ay = rockNumber(rock.y, 0),
      avx = rockNumber(rock.vx, 0), avy = rockNumber(rock.vy, 0),
      ahp = rockNumber(rock.hp, 1), ares = rockNumber(rock.reserve, -1),
      amax = rockNumber(rock.maxReserve ?? rock.reserve, -1),
      asize = rockNumber(rock.size, 0);
    if (ax == null || ay == null || avx == null || avy == null || ahp == null
        || ares == null || amax == null || asize == null) return null;
    d.asteroids.push({
      x: ax, y: ay,
      vx: avx, vy: avy,
      size: clampSize(asize),
      hp: ahp,
      type: AsteroidType.byName(rock.type ?? "C"),
      reserve: ares,
      maxReserve: amax,
    });
  }

  if (!Array.isArray(sector.pickups)) return null;
  d.pickups = [];
  for (const p of sector.pickups) {
    if (!p) return null;
    d.pickups.push({
      x: finiteNum(Number(p.x ?? 0), 0),
      y: finiteNum(Number(p.y ?? 0), 0),
      life: Math.max(0, finiteNum(Number(p.life ?? FuelPickup.LIFE), FuelPickup.LIFE)),
    });
  }

  d.fragments = [];
  if (Array.isArray(sector.fragments)) {
    for (const o of sector.fragments) {
      if (!o) continue;
      const commodity = COMMODITY.byDisplayName(o.commodity);
      const amount = safeInt(o.amount, 0);
      if (!commodity || amount <= 0) continue;
      d.fragments.push({
        x: finiteNum(Number(o.x ?? 0), 0), y: finiteNum(Number(o.y ?? 0), 0),
        vx: finiteNum(Number(o.vx ?? 0), 0), vy: finiteNum(Number(o.vy ?? 0), 0),
        commodity, amount,
        life: Math.max(0.01, finiteNum(Number(o.life ?? OreFragment.LIFE), OreFragment.LIFE)),
      });
    }
  }

  d.station = sector.station && typeof sector.station === "object" ? sector.station : null;
  if (d.station) {
    d.stationX = finiteNum(Number(d.station.x ?? GameData.MOTHERSHIP_X), GameData.MOTHERSHIP_X);
    d.stationY = finiteNum(Number(d.station.y ?? GameData.MOTHERSHIP_Y), GameData.MOTHERSHIP_Y);
    d.stationName = String(d.station.name ?? GameData.MOTHERSHIP.name);
    d.stationStorage = [];
    if (Array.isArray(d.station.storage)) {
      for (const entry of d.station.storage) {
        if (!entry) continue;
        const commodity = COMMODITY.byDisplayName(entry.commodity);
        const amount = safeInt(entry.amount, 0);
        if (commodity && amount > 0) d.stationStorage.push({ commodity, amount });
      }
    }
    d.agents = [];
    const rawAgents = Array.isArray(sector.agents)
      ? sector.agents
      : (sector.station && Array.isArray(sector.station.agents) ? sector.station.agents : null);
    if (Array.isArray(rawAgents)) {
      d.hasAgents = true;
      for (const a of rawAgents) {
        if (!a) continue;
        const data = {
          id: String(a.id ?? "M-0"),
          name: String(a.name ?? a.id ?? "M-0"),
          role: (a.role == null ? "MINER"
            : (a.role === "HAULER" || a.role === "MINER" ? a.role : null)),
          state: (a.state == null ? "DOCKED"
            : (AGENT_STATE[a.state] != null ? AGENT_STATE[a.state] : null)),
          fuel: finiteNum(Number(a.fuel ?? 120), 120),
          maxFuel: finiteNum(Number(a.maxFuel ?? 120), 120),
          credits: Math.max(0, Math.trunc(finiteNum(Number(a.credits ?? 200), 200))) || 0,
          commodity: COMMODITY.byDisplayName(a.commodity) ?? COMMODITY.SILICATO,
          timer: Math.max(0, finiteNum(Number(a.timer ?? 0), 0)),
          objective: String(a.objective ?? "NODRIZA"),
          cargo: [],
        };
        if (data.role == null || data.state == null) return null;
        if (Array.isArray(a.cargo)) {
          for (const entry of a.cargo) {
            if (!entry) continue;
            const commodity = COMMODITY.byDisplayName(entry.commodity);
            const amount = safeInt(entry.amount, 0);
            if (commodity && amount > 0) data.cargo.push({ commodity, amount });
          }
        }
        d.agents.push(data);
      }
    }
    d.missions = [];
    if (Array.isArray(d.station.missions)) {
      d.hasMissions = true;
      for (const m of d.station.missions) {
        if (!m) continue;
        const commodity = COMMODITY.byDisplayName(m.commodity);
        if (!commodity) continue;
        const _missionStatus = (m.status == null ? "OFFERED"
            : (MISSION_STATUS[m.status] != null ? MISSION_STATUS[m.status] : null));
        if (_missionStatus == null) return null;
        d.missions.push({
          id: String(m.id ?? "M-0"),
          commodity,
          amount: Math.max(1, Math.trunc(finiteNum(Number(m.amount ?? 1), 1)) || 1),
          reward: Math.max(1, Math.trunc(finiteNum(Number(m.reward ?? 1), 1)) || 1),
          deadline: finiteNum(Number(m.deadline ?? 600), 600),
          remaining: finiteNum(Number(m.remaining ?? m.deadline ?? 600), 600),
          status: _missionStatus,
        });
      }
    }
    d.hasMarket = typeof d.station.market === "object" && d.station.market != null;
    if (d.hasMarket) {
      d.marketSpread = Number(d.station.market.spread ?? 0.08);
      d.marketStock = intArray(d.station.market.stock);
      d.marketTarget = intArray(d.station.market.target);
      d.marketProduction = intArray(d.station.market.production);
      d.marketConsumption = intArray(d.station.market.consumption);
    }
  } else {
    d.hasAgents = false;
    d.hasMissions = false;
    d.hasMarket = false;
    d.stationX = GameData.MOTHERSHIP_X;
    d.stationY = GameData.MOTHERSHIP_Y;
    d.stationName = GameData.MOTHERSHIP.name;
    d.stationStorage = [];
    d.agents = [];
    d.missions = [];
  }

  d.playerStation = sector.playerStation && typeof sector.playerStation === "object" ? sector.playerStation : null;
  if (d.playerStation) {
    d.hasPlayerStation = true;
    d.playerStationBuilt = d.playerStation.built === true;
    d.playerStationX = Number(d.playerStation.x ?? 0);
    d.playerStationY = Number(d.playerStation.y ?? 0);
    d.playerStationSector = String(d.playerStation.sectorId ?? GameData.START_SECTOR_ID);
    d.stationModules = [];
    if (Array.isArray(d.playerStation.modules)) {
      for (const m of d.playerStation.modules) {
        if (!m) continue;
        const def = ModuleDef.byId(m.def);
        if (!def) continue;
        d.stationModules.push({
          slot: safeInt(m.slot, -1),
          def,
          level: Math.max(1, Math.min(3, safeInt(m.level, 1))),
        });
      }
    }
    d.interior = d.playerStation.interior && typeof d.playerStation.interior === "object" ? d.playerStation.interior : null;
    if (d.interior) {
      d.hasInterior = true;
      d.interiorId = String(d.interior.id ?? "player-station");
      d.interiorKind = String(d.interior.kind ?? "PLAYER_STATION");
      d.interiorRooms = safeInt(d.interior.rooms, 0);
      d.interiorDoors = safeInt(d.interior.doors, 0);
      d.interiorInteractables = safeInt(d.interior.interactables, 0);
      d.interiorAvatarRoom = typeof d.interior.avatarRoom === "string" ? d.interior.avatarRoom : null;
      d.interiorAvatarX = Number(d.interior.avatarX ?? 0);
      d.interiorAvatarY = Number(d.interior.avatarY ?? 0);
      d.interiorAvatarActive = d.interior.avatarActive === true;
    } else {
      d.hasInterior = false;
    }
    d.playerMarket = d.playerStation.playerMarket && typeof d.playerStation.playerMarket === "object" ? d.playerStation.playerMarket : null;
    d.hasPlayerMarket = d.playerMarket != null;
    if (d.hasPlayerMarket) {
      d.playerMarketSpread = Number(d.playerMarket.spread ?? 0.08);
      d.playerMarketStock = intArray(d.playerMarket.stock);
      d.playerMarketTarget = intArray(d.playerMarket.target);
      d.playerMarketProduction = intArray(d.playerMarket.production);
      d.playerMarketConsumption = intArray(d.playerMarket.consumption);
    }
    d.playerStationStorage = [];
    if (Array.isArray(d.playerStation.storage)) {
      for (const entry of d.playerStation.storage) {
        if (!entry) continue;
        const commodity = COMMODITY.byDisplayName(entry.commodity);
        const amount = safeInt(entry.amount, 0);
        if (commodity && amount > 0) d.playerStationStorage.push({ commodity, amount });
      }
    }
  } else {
    d.hasPlayerStation = false;
    d.hasInterior = false;
    d.hasPlayerMarket = false;
    d.playerStationBuilt = false;
    d.playerStationX = 0;
    d.playerStationY = 0;
    d.playerStationSector = GameData.START_SECTOR_ID;
    d.stationModules = [];
    d.playerStationStorage = [];
  }

  d.snapshots = [];
  if (Array.isArray(sector.sectorSnapshots)) {
    for (const sp of sector.sectorSnapshots) {
      if (!sp || typeof sp.id !== "string" || sp.id === "") continue;
      const snap = new SectorRuntime.Snapshot(sp.id);
      if (Array.isArray(sp.chunks)) {
        for (const k of sp.chunks) {
          const key = chunkKey(k);
          if (key == null) return null;
          snap.chunks.push(key);
        }
      }
      if (Array.isArray(sp.asteroids)) {
        for (const rock of sp.asteroids) {
          if (!rock) continue;
          const ax = rockNumber(rock.x, 0), ay = rockNumber(rock.y, 0),
            avx = rockNumber(rock.vx, 0), avy = rockNumber(rock.vy, 0),
            ahp = rockNumber(rock.hp, 1), ares = rockNumber(rock.reserve, -1),
            amax = rockNumber(rock.maxReserve ?? rock.reserve, -1),
            asize = rockNumber(rock.size, 0);
          if (ax == null || ay == null || avx == null || avy == null || ahp == null
              || ares == null || amax == null || asize == null) return null;
          let seed;
          try {
            seed = BigInt(String(rock.seed ?? "1").trim());
          } catch (e) {
            return null;
          }
          const a = new SectorRuntime.Rock();
          a.x = ax; a.y = ay;
          a.vx = avx; a.vy = avy;
          a.size = clampSize(asize);
          a.hp = ahp;
          a.type = AsteroidType.byName(rock.type ?? "C");
          a.reserve = ares;
          a.maxReserve = amax;
          a.seed = seed;
          snap.asteroids.push(a);
        }
      }
      if (Array.isArray(sp.pickups)) {
        for (const p of sp.pickups) {
          if (!p) continue;
          const f = new SectorRuntime.Fuel();
          f.x = Number(p.x ?? 0); f.y = Number(p.y ?? 0);
          f.life = Math.max(0.01, Number(p.life ?? FuelPickup.LIFE));
          snap.fuel.push(f);
        }
      }
      d.snapshots.push(snap);
    }
  }

  return d;
}

// ---------- apply ----------

function apply(d, session) {
  // Valida el piloto antes de tocar la sesión.
  const pilot = new Pilot();
  const pilotLine = `pilot ${d.health} ${d.maxHealth} ${d.oxygen} ${d.o2Max} ${d.status} ${d.grace}`;
  if (!pilot.restore(pilotLine)) return false;
  pilot.aboard = d.aboard;

  const life = new LifeSupport();
  life.filter = clamp(d.filter, 0, LifeSupport.FILTER_MAX);
  life.leak = Math.max(0, d.leak);
  life.breach = d.breach;

  const up = session.upgrades();
  up.setCoins(d.coins);
  up.setRefillCount(d.refills);
  up.setDebt(d.debt);
  session.hasShip = d.hasShip;
  session.starterBudgetGranted = d.starterBudgetGranted;
  session.starterBudget = d.starterBudget;
  session.ownedShip = d.ownedShip;
  for (let i = 0; i < COUNT; i++) up.loadout.setLevel(i, d.levels[i]);
  up.setShipClass(ShipClassDef.byId(d.shipClass));
  for (let i = 0; i < MODULE_SLOTS; i++) {
    if (d.modules[i] == null) up.loadout.removeModule(i);
    else up.loadout.installModule(i, d.modules[i]);
  }
  session.profile.restoreIdentity(d.playerId, d.profileId, d.profileName);

  if (d.sectorId && (!session.currentSector || session.currentSector.id !== d.sectorId)) {
    session.switchSector(d.sectorId);
  }
  if (d.discovered.length > 0) session.universe.restoreDiscovered(d.discovered);

  if (d.stationEnergy >= 0 && session.sector?.station != null) {
    session.sector.station.energy.setEnergy(d.stationEnergy);
  }
  const world = session.sector;
  world.start();
  const ship = world.ship;
  ship.pos.set(d.x, d.y);
  ship.vel.set(d.vx, d.vy);
  ship.heading = d.heading;
  ship.dir.set(MathUtils.cosDeg(d.heading), MathUtils.sinDeg(d.heading));
  ship.maxHull = up.hull();
  ship.part[PART.HULL] = clamp(d.hull, 0, ship.maxHull);
  for (let i = 1; i < PART_COUNT; i++) ship.part[i] = clamp(d.parts[i], 0, PART_MAX);
  ship.syncFuel(up);
  ship.fuel = clamp(d.fuel, 0, ship.maxFuel);
  ship.invulnerable = Math.max(0, d.invulnerable);
  if (d.specFuelCapacity > 0) {
    ship.specFuelCapacity = d.specFuelCapacity;
    ship.specFuelFactor = Math.max(0.6, d.specFuelFactor);
    ship.specMassFactor = Math.max(0.6, d.specMassFactor);
    ship.maxFuel = Math.max(ship.specFuelCapacity, up.maxFuel());
    ship.fuel = Math.min(ship.fuel, ship.maxFuel);
  }
  ship.wrecked = !session.hasShip;
  ship.cargo.clear();
  for (const c of d.cargo) ship.cargo.restore(c.commodity, c.amount);
  session.pilot.copyFrom(pilot);
  session.lifeSupport.copyFrom(life);

  world.coinsEarned = d.coinsEarned;
  world.score = d.score;
  world.elapsed = Math.max(0, d.elapsed);
  world.wave = 1 + Math.floor(world.elapsed / 45);
  world.legacyWreck = d.legacyWreck;
  world.legacyWreckPos.set(d.legacyX, d.legacyY);
  world.legacyWreckHeading = d.legacyHeading;
  world.legacyWreckHull = d.legacyHull;
  // Clase real del naufragio; byId vuelve a MINER si el valor es desconocido.
  world.legacyWreckClass = ShipClassDef.byId(d.legacyClass);
  for (let i = 0; i < PART_COUNT; i++) world.legacyWreckParts[i] = d.legacyParts[i] ?? 0;
  world.generatedChunks().clear();
  for (const k of d.chunks) world.generatedChunks().add(k);
  world.asteroids.clear();
  for (const a of d.asteroids) {
    const type = a.type ?? ASTEROID_TYPE.C;
    const rock = new Asteroid(a.x, a.y, clampSize(a.size), type, a.reserve, a.maxReserve,
      Asteroid.seedFrom(a.x, a.y, clampSize(a.size), type));
    rock.vel.set(a.vx, a.vy);
    rock.hp = Math.max(1, a.hp);
    world.asteroids.add(rock);
  }
  world.fuel.clear();
  for (const f of d.pickups) {
    world.fuel.add(new FuelPickup(f.x, f.y, Math.max(0.01, f.life)));
  }
  world.fragments.clear();
  for (const o of d.fragments) {
    world.fragments.add(new OreFragment(o.x, o.y, o.commodity, o.amount, o.vx, o.vy, Math.max(0.01, o.life)));
  }
  if (world.station != null) {
    world.station.pos.set(d.stationX, d.stationY);
    world.station.storage.hold.clear();
    for (const entry of d.stationStorage) {
      world.station.storage.hold.restore(entry.commodity, entry.amount);
    }
    if (d.hasAgents) {
      world.agents.clear();
      for (const data of d.agents) {
        const agent = new PilotAgent(data.id, data.name, data.role,
          AgentRoster.CARGO_CAPACITY,
          data.maxFuel,
          AgentRoster.SPEED,
          AgentRoster.MINING_RATE);
        agent.state = data.state;
        agent.fuel = Math.max(0, Math.min(data.fuel, data.maxFuel));
        agent.credits = Math.max(0, data.credits);
        if (data.commodity != null) agent.commodity = data.commodity;
        agent.timer = Math.max(0, data.timer);
        agent.objective = data.objective;
        agent.cargo.clear();
        for (const entry of data.cargo) agent.cargo.restore(entry.commodity, entry.amount);
        world.agents.add(agent);
      }
    }
    if (d.hasMissions) {
      const missions = [];
      for (const data of d.missions) {
        const mission = new Mission(data.id, data.commodity, data.amount, data.reward, data.deadline);
        mission.restoreState(data.status, data.remaining);
        missions.push(mission);
      }
      world.station.missions.replace(missions);
    }
    if (d.hasMarket) {
      world.station.market.setSpread(d.marketSpread);
      for (let i = 0; i < COMMODITIES.length; i++) {
        const commodity = COMMODITIES[i];
        if (d.marketStock?.[i] != null) world.station.market.setStock(commodity, d.marketStock[i]);
        if (d.marketTarget?.[i] != null) world.station.market.setTarget(commodity, d.marketTarget[i]);
        if (d.marketProduction?.[i] != null) world.station.market.setProduction(commodity, d.marketProduction[i]);
        if (d.marketConsumption?.[i] != null) world.station.market.setConsumption(commodity, d.marketConsumption[i]);
      }
    }
  }
  world.ship.docked = d.docked;
  if (d.lastSimTime > 0) {
    const seconds = Math.max(0, (Date.now() - d.lastSimTime) / 1000);
    if (seconds >= 60) world.economy.updateOffline(seconds, world);
  }
  world.missiles.clear();
  world.fx.clear();
  world.pilot.cancel();
  world.shake = 0;
  if (d.hasInterior) {
    session.interiorRoom = d.interiorAvatarRoom;
    session.interiorX = d.interiorAvatarX;
    session.interiorY = d.interiorAvatarY;
    session.interiorActive = d.interiorAvatarActive;
  } else {
    session.interiorRoom = null;
    session.interiorX = 0;
    session.interiorY = 0;
    session.interiorActive = false;
  }
  if (d.hasPlayerStation) {
    session.playerStation.clear();
    session.playerStation.restore(d.playerStationBuilt, d.playerStationX, d.playerStationY, d.playerStationSector);
    for (const m of d.stationModules) {
      session.playerStation.restoreModule(m.slot, m.def, m.level);
    }
    session.playerStation.refreshStorageCapacity();
    session.playerStation.stationStorage().hold.clear();
    for (const c of d.playerStationStorage) {
      session.playerStation.stationStorage().hold.restore(c.commodity, c.amount);
    }
    if (d.hasPlayerMarket) {
      const market = GameData.newMarket();
      market.setSpread(d.playerMarketSpread);
      for (let i = 0; i < COMMODITIES.length; i++) {
        const commodity = COMMODITIES[i];
        if (d.playerMarketStock?.[i] != null) market.setStock(commodity, d.playerMarketStock[i]);
        if (d.playerMarketTarget?.[i] != null) market.setTarget(commodity, d.playerMarketTarget[i]);
        if (d.playerMarketProduction?.[i] != null) market.setProduction(commodity, d.playerMarketProduction[i]);
        if (d.playerMarketConsumption?.[i] != null) market.setConsumption(commodity, d.playerMarketConsumption[i]);
      }
      session.playerStation.restoreMarket(market);
    } else {
      session.playerStation.clearMarket();
    }
  } else {
    session.playerStation.clear();
  }
  session.universe.clearSnapshots();
  for (const s of d.snapshots) session.universe.putSnapshot(s);
  // Zooms del jugador: mismos límites que GameApp e InteriorScreen
  // (core/ZoomLimits.js, fuente única compartida).
  session.zoomExterior = clamp(d.zoomExterior, ZOOM_EXTERIOR_MIN, ZOOM_EXTERIOR_MAX);
  session.zoomInterior = clamp(d.zoomInterior, ZOOM_INTERIOR_MIN, ZOOM_INTERIOR_MAX);
  session.markActive();
  return true;
}

// ---------- SaveService equivalente ----------
// (la rotación .bak vive en SaveStore — mismo servicio que el slot1.json)

export const SaveService = {
  encode,
  decode,
  validate,
  VERSION,
};
