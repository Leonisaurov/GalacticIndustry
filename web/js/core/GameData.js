// Datos compartidos de minerales, asteroides, mercado y universo (GameData).
import { COMMODITIES, COMMODITY } from "./Commodity.js";
import { CargoHold } from "./CargoHold.js";
import { SHIP_CLASSES } from "./ShipClassDef.js";
import { ASTEROID_TYPES, AsteroidType } from "./AsteroidType.js";
import { UniverseState } from "./UniverseState.js";
import { GalaxyDef } from "./GalaxyDef.js";
import { SystemDef } from "./SystemDef.js";
import { SectorDef, SECTOR_PROFILE } from "./SectorDef.js";
import { StationDef } from "./StationDef.js";
import { Market } from "./Market.js";
import { DEFAULT_SPREAD } from "./PriceModel.js";

export const BASE_CARGO_CAPACITY = 100;
export { COMMODITIES, ASTEROID_TYPES, SHIP_CLASSES };

/** Nave nodriza del sector inicial: gran estación con todos los servicios. */
export const MOTHERSHIP_X = 0;
export const MOTHERSHIP_Y = 480;
export const MOTHERSHIP = new StationDef(
  "NODRIZA", 340, 440, 810, true, true, true, true, true, true,
  270, 313, 420, 62, 28, 26, 11, 1000, 9, 2.2, 0.010);

/** Objetivos de stock del mercado inicial. */
export const MARKET_HIELO = 200;
export const MARKET_SILICATO = 200;
export const MARKET_HIERRO = 150;
export const MARKET_COBRE = 100;
export const MARKET_TITANIO = 60;
export const MARKET_ORO = 40;
/** El stock inicial arranca al 80 % del objetivo. */
export const MARKET_INITIAL = 0.8;

/** Objetivo por defecto de un mineral (economía base de la Vía Láctea). */
export function defaultMarketTarget(commodity) {
  if (!commodity) return 100;
  switch (commodity.name) {
    case "HIELO": return MARKET_HIELO;
    case "SILICATO": return MARKET_SILICATO;
    case "HIERRO": return MARKET_HIERRO;
    case "COBRE": return MARKET_COBRE;
    case "TITANIO": return MARKET_TITANIO;
    case "ORO": return MARKET_ORO;
    default: return 100;
  }
}

/** Agentes autónomos iniciales y máximo. */
export const INITIAL_AGENTS = 8;
export const MAX_AGENTS = 24;

/** IDs estables del universo inicial (no cambiar sin migración). */
export const START_GALAXY_ID = "milky-way";
export const START_SYSTEM_ID = "sol";
export const START_SECTOR_ID = "sol-prime";
export const ANDROMEDA_GALAXY_ID = "andromeda";
export const DRACO_GALAXY_ID = "nebula-draco";

/** Semillas estables por galaxia, sistema y sector. */
export const SEED_MILKY_WAY = 0x4D494C4B59;
export const SEED_SOL = 0x534F4C;
export const SEED_SOL_PRIME = 0x5052494D45;
export const SEED_SOL_BELT = 0x42454C54;
export const SEED_SOL_ICE = 0x494345;
export const SEED_ANDROMEDA = 0x414E44524F;
export const SEED_ANDROMEDA_CORE = 0x414E44434F;
export const SEED_ANDROMEDA_FORGE = 0x464F524745;
export const SEED_ANDROMEDA_DRIFT = 0x4452494654;
export const SEED_DRACO = 0x445241434F;
export const SEED_DRACO_EYE = 0x445241434F45;

/** Estaciones secundarias de los sectores del universo inicial. */
export const OUTPOST = new StationDef("PUESTO", 130, 170, 340, true, true, false, false, true, true);
export const MINING_RELAY = new StationDef("RELEVO MINERO", 120, 160, 320, false, true, false, false, true, true);
export const FORGE = new StationDef("FORJA", 150, 190, 380, true, true, false, true, true, true);
/** Plataforma personal vacía: sin servicios de serie; se construyen módulos progresivamente. */
export const PLAYER_PLATFORM = new StationDef(
  "PLATAFORMA", 60, 110, 150, false, false, false, false, false, false);
/** Naves nodriza propias de cada galaxia. */
export const ANDROMEDA_MOTHERSHIP = new StationDef(
  "NODRIZA ANDROMEDA", 345, 432, 800, true, true, true, true, true, true);
export const DRACO_MOTHERSHIP = new StationDef(
  "NODRIZA DRACO", 305, 402, 736, true, true, true, false, true, true);

const biases = (hielo, silicato, hierro, cobre, titanio, oro) => new Map([
  [COMMODITY.HIELO, hielo], [COMMODITY.SILICATO, silicato], [COMMODITY.HIERRO, hierro],
  [COMMODITY.COBRE, cobre], [COMMODITY.TITANIO, titanio], [COMMODITY.ORO, oro],
]);

const targets = (hielo, silicato, hierro, cobre, titanio, oro) => new Map([
  [COMMODITY.HIELO, hielo], [COMMODITY.SILICATO, silicato], [COMMODITY.HIERRO, hierro],
  [COMMODITY.COBRE, cobre], [COMMODITY.TITANIO, titanio], [COMMODITY.ORO, oro],
]);

/** Construye el universo inicial con IDs y semillas estables. */
export function newUniverse() {
  const universe = new UniverseState();

  const milkyWay = new GalaxyDef(START_GALAXY_ID, "VIA LACTEA",
    "Galaxia de arranque; equilibrada y con la nodriza.",
    SEED_MILKY_WAY, 0x2A3A6A, 0xD8E6FF,
    biases(1.10, 1.00, 1.00, 1.00, 0.95, 0.90),
    targets(200, 200, 150, 100, 60, 40),
    MARKET_INITIAL, DEFAULT_SPREAD);
  const sol = new SystemDef(START_SYSTEM_ID, "SOL", START_GALAXY_ID, SEED_SOL);
  sol.addSector(new SectorDef(START_SECTOR_ID, "SECTOR INICIAL",
    START_SYSTEM_ID, SEED_SOL_PRIME,
    SectorDef.DEFAULT_WIDTH, SectorDef.DEFAULT_HEIGHT,
    SECTOR_PROFILE.INICIAL, MOTHERSHIP.safeRadius, 0, 0)
    .addStation(MOTHERSHIP));
  sol.addSector(new SectorDef("sol-belt", "CINTURON",
    START_SYSTEM_ID, SEED_SOL_BELT,
    SectorDef.DEFAULT_WIDTH, SectorDef.DEFAULT_HEIGHT,
    SECTOR_PROFILE.CINTURON, 340, 8, 0)
    .addStation(MINING_RELAY));
  sol.addSector(new SectorDef("sol-ice", "CAMPO HELADO",
    START_SYSTEM_ID, SEED_SOL_ICE,
    10000, 10000, SECTOR_PROFILE.HELADO, 300, 0, 10.4)
    .addStation(OUTPOST));
  milkyWay.addSystem(sol);
  universe.addGalaxy(milkyWay);

  const andromeda = new GalaxyDef(ANDROMEDA_GALAXY_ID, "ANDROMEDA",
    "Galaxia rica en metales y titanio.",
    SEED_ANDROMEDA, 0x4A2A5A, 0xFFE0C8,
    biases(0.85, 1.00, 1.25, 1.15, 1.30, 1.10),
    targets(120, 160, 220, 150, 130, 90),
    0.75, 0.10);
  const andromedaCore = new SystemDef("andromeda-core", "NUCLEO",
    ANDROMEDA_GALAXY_ID, SEED_ANDROMEDA_CORE);
  andromedaCore.addSector(new SectorDef("andromeda-forge", "FORJA",
    "andromeda-core", SEED_ANDROMEDA_FORGE,
    14000, 14000, SECTOR_PROFILE.METALICO, 380, 160, 40)
    .addStation(ANDROMEDA_MOTHERSHIP));
  andromedaCore.addSector(new SectorDef("andromeda-drift", "DERIVA",
    "andromeda-core", SEED_ANDROMEDA_DRIFT,
    SectorDef.DEFAULT_WIDTH, SectorDef.DEFAULT_HEIGHT,
    SECTOR_PROFILE.CINTURON, 340, 176, 40)
    .addStation(OUTPOST));
  andromeda.addSystem(andromedaCore);
  universe.addGalaxy(andromeda);

  const draco = new GalaxyDef(DRACO_GALAXY_ID, "NEBULOSA DRACO",
    "Galaxia ficticia helada, rica en hielo y silicato.",
    SEED_DRACO, 0x1F4A4A, 0xC8FFF0,
    biases(1.50, 1.20, 0.90, 0.85, 0.80, 0.70),
    targets(320, 280, 90, 70, 40, 20),
    0.85, 0.06);
  const dracoEye = new SystemDef("draco-eye", "OJO",
    DRACO_GALAXY_ID, SEED_DRACO_EYE);
  dracoEye.addSector(new SectorDef("draco-core", "NUCLEO HELADO",
    "draco-eye", SEED_DRACO_EYE,
    SectorDef.DEFAULT_WIDTH, SectorDef.DEFAULT_HEIGHT,
    SECTOR_PROFILE.HELADO, 320, -120, -80)
    .addStation(DRACO_MOTHERSHIP));
  draco.addSystem(dracoEye);
  universe.addGalaxy(draco);

  universe.recomputePositions();
  return universe;
}

/** Mercado con los objetivos, stock inicial y spread de la galaxia. */
export function newMarket(galaxy = null) {
  const targetsMap = new Map();
  for (const commodity of COMMODITIES) {
    targetsMap.set(commodity, galaxy == null
      ? defaultMarketTarget(commodity)
      : galaxy.marketTarget(commodity));
  }
  const initial = galaxy == null ? MARKET_INITIAL : galaxy.marketInitial;
  const spread = galaxy == null ? DEFAULT_SPREAD : galaxy.marketSpread;
  const market = new Market(targetsMap, initial);
  market.setSpread(spread);
  // Cada nodriza consume hielo para soporte vital y hierro/cobre para
  // mantenimiento; produce algo de silicato. El resto queda estable.
  market.setConsumption(COMMODITY.HIELO, 2);
  market.setConsumption(COMMODITY.HIERRO, 1);
  market.setConsumption(COMMODITY.COBRE, 1);
  market.setProduction(COMMODITY.SILICATO, 1);
  return market;
}

/** Bodega inicial de la nave, todavía sin mejoras. */
export function newCargoHold() {
  return new CargoHold(100);
}

export function commodity(name) {
  return COMMODITIES.find(
    (c) => c.displayName.toLowerCase() === String(name ?? "").toLowerCase()
      || c.name.toLowerCase() === String(name ?? "").toLowerCase()
  ) ?? null;
}

export function asteroidType(name) {
  return AsteroidType.byName(name);
}

export function rollAsteroidType(random) {
  return AsteroidType.roll(random);
}

/** Tipo de asteroide según el perfil del sector. */
export function rollAsteroidTypeProfile(random, profile) {
  if (profile == null || profile === SECTOR_PROFILE.INICIAL) {
    return AsteroidType.roll(random);
  }
  const roll = random.nextInt(100);
  switch (profile) {
    case SECTOR_PROFILE.HELADO:
      return roll < 75 ? ASTEROID_TYPES[0] : roll < 95 ? ASTEROID_TYPES[1] : ASTEROID_TYPES[2];
    case SECTOR_PROFILE.METALICO:
      return roll < 15 ? ASTEROID_TYPES[0] : roll < 55 ? ASTEROID_TYPES[1] : ASTEROID_TYPES[2];
    case SECTOR_PROFILE.CINTURON:
    default:
      return roll < 30 ? ASTEROID_TYPES[0] : roll < 85 ? ASTEROID_TYPES[1] : ASTEROID_TYPES[2];
  }
}

/** Probabilidad de bidón según el perfil del sector. */
export function fuelChance(profile) {
  if (profile == null) return 0.75; // GameWorld.FUEL_CHANCE
  switch (profile) {
    case SECTOR_PROFILE.HELADO: return 0.90;
    case SECTOR_PROFILE.METALICO: return 0.50;
    case SECTOR_PROFILE.CINTURON: return 0.70;
    case SECTOR_PROFILE.INICIAL:
    default:
      return 0.75; // GameWorld.FUEL_CHANCE
  }
}

export const GameData = {
  BASE_CARGO_CAPACITY,
  MOTHERSHIP_X,
  MOTHERSHIP_Y,
  MARKET_SILICATO,
  MARKET_HIERRO,
  MARKET_COBRE,
  MARKET_TITANIO,
  MARKET_ORO,
  MARKET_HIELO,
  COMMODITIES,
  ASTEROID_TYPES,
  SHIP_CLASSES,
  MOTHERSHIP,
  MARKET_INITIAL,
  defaultMarketTarget,
  INITIAL_AGENTS,
  MAX_AGENTS,
  START_GALAXY_ID,
  START_SYSTEM_ID,
  START_SECTOR_ID,
  ANDROMEDA_GALAXY_ID,
  DRACO_GALAXY_ID,
  SEED_MILKY_WAY,
  SEED_SOL,
  SEED_SOL_PRIME,
  SEED_SOL_BELT,
  SEED_SOL_ICE,
  SEED_ANDROMEDA,
  SEED_ANDROMEDA_CORE,
  SEED_ANDROMEDA_FORGE,
  SEED_ANDROMEDA_DRIFT,
  SEED_DRACO,
  SEED_DRACO_EYE,
  OUTPOST,
  MINING_RELAY,
  FORGE,
  PLAYER_PLATFORM,
  ANDROMEDA_MOTHERSHIP,
  DRACO_MOTHERSHIP,
  newUniverse,
  newMarket,
  newCargoHold,
  commodity,
  asteroidType,
  rollAsteroidType,
  rollAsteroidTypeProfile,
  fuelChance,
};
