// Estación personal del jugador: plataforma vacía y acoplable (PlayerStation).
import { Vector2 } from "../gdx/Vector2.js";
import { MathUtils } from "../gdx/MathUtils.js";
import { StationDef } from "./StationDef.js";
import { StationStorage } from "./StationStorage.js";
import { StationModule } from "./StationModule.js";
import { MODULE_DEF, MODULE_SERVICE, ModuleDef } from "./ModuleDef.js";
import { Market } from "./Market.js";
import { GameData } from "./GameData.js";
import { COMMODITY, COMMODITIES } from "./Commodity.js";
import { PART, PART_COUNT } from "./ShipConstants.js";
import { TradeService } from "./TradeService.js";
import { O2_GRACE_SECONDS, PilotStatus } from "./Pilot.js";
import { InteriorScene } from "./InteriorScene.js";

export const PARTNER_STATION_ID = "player-station";
export const STATION_SLOTS = 6;
export const STATION_RADIUS = 60;
export const STATION_DOCK_RADIUS = 110;
export const STATION_SAFE_RADIUS = 150;

export const REFINE_ICE = 10;
export const REFINE_FUEL = 15;
export const REFINE_O2 = 20;

const SERVICE_ORDER = [
  MODULE_SERVICE.STORAGE,
  MODULE_SERVICE.REPAIR,
  MODULE_SERVICE.REFINERY,
  MODULE_SERVICE.MARKET,
];

export class PlayerStation {
  static ID = PARTNER_STATION_ID;
  static SLOTS = STATION_SLOTS;
  static RADIUS = STATION_RADIUS;
  static DOCK_RADIUS = STATION_DOCK_RADIUS;
  static SAFE_RADIUS = STATION_SAFE_RADIUS;

  constructor() {
    this.id = PARTNER_STATION_ID;
    this.name = "PLATAFORMA";
    this.pos = new Vector2();
    /** Definición visual/servicios base: todo desactivado. */
    this.def = GameData.PLAYER_PLATFORM;
    /** Almacén propio; capacidad 0 hasta construir ALMACEN. */
    this._stationStorage = new StationStorage(0);
    this._slots = new Array(STATION_SLOTS).fill(null);
    /** Mercado propio; null hasta construir MERCADO. */
    this._tradeMarket = null;
    this.REFINE_ICE = REFINE_ICE;
    this.REFINE_FUEL = REFINE_FUEL;
    this.REFINE_O2 = REFINE_O2;
    this._built = false;
    this._sectorId = GameData.START_SECTOR_ID;
  }

  /** Plataforma ya colocada en el mundo. */
  static placed(x, y) {
    const s = new PlayerStation();
    s.place(x, y, GameData.START_SECTOR_ID);
    return s;
  }

  place(x, y, sectorId) {
    this.pos.set(x, y);
    this._sectorId = sectorId ?? GameData.START_SECTOR_ID;
    this._built = true;
  }

  restore(built, x, y, sectorId) {
    this._built = built;
    this.pos.set(x, y);
    this._sectorId = sectorId ?? GameData.START_SECTOR_ID;
  }

  /** Limpia el estado para carga de save o sesión reutilizada. */
  clear() {
    this._built = false;
    this.pos.set(0, 0);
    this._sectorId = GameData.START_SECTOR_ID;
    for (let i = 0; i < STATION_SLOTS; i++) {
      this._slots[i] = null;
    }
    this._tradeMarket = null;
    this._stationStorage.hold.clear();
    this.refreshStorageCapacity();
  }

  /** Interior cenital de la plataforma personal; derivado de los módulos. */
  buildInterior() { return InteriorScene.fromPlayerStation(this); }

  sectorId() { return this._sectorId; }
  inSector(id) { return this._built && this._sectorId === id; }
  built() { return this._built; }
  slotCount() { return STATION_SLOTS; }
  moduleAt(slot) { return slot >= 0 && slot < STATION_SLOTS ? this._slots[slot] : null; }
  moduleCount() { return this._slots.filter((m) => m != null).length; }

  hasModule(def) {
    if (!def) return false;
    return this._slots.some((m) => m != null && m.def === def);
  }

  /** Máscara de servicios disponibles (0 = plataforma vacía). */
  serviceMask() {
    let mask = 0;
    for (const m of this._slots) {
      if (m != null) mask |= 1 << SERVICE_ORDER.indexOf(m.service());
    }
    return mask;
  }

  hasService(service) {
    return service != null && (this.serviceMask() & (1 << SERVICE_ORDER.indexOf(service))) !== 0;
  }

  storage() { return this.hasService(MODULE_SERVICE.STORAGE); }
  repair() { return this.hasService(MODULE_SERVICE.REPAIR); }
  refinery() { return this.hasService(MODULE_SERVICE.REFINERY); }
  market() { return this.hasService(MODULE_SERVICE.MARKET); }

  freeSlots() { return STATION_SLOTS - this.moduleCount(); }

  stationStorage() { return this._stationStorage; }

  /** Convierte hasta 10 de hielo por lote en combustible y O2. */
  refine(cargo, ship, pilot) {
    if (!this.refinery() || !cargo || !ship || !pilot) return 0;
    const batches = Math.floor(cargo.amount(COMMODITY.HIELO) / REFINE_ICE);
    if (batches <= 0) return 0;
    for (let i = 0; i < batches; i++) {
      cargo.removeExact(COMMODITY.HIELO, REFINE_ICE);
      ship.refuel(REFINE_FUEL);
      pilot.oxygen = Math.min(pilot.o2Max, pilot.oxygen + REFINE_O2);
    }
    if (pilot.oxygen >= pilot.o2Max) {
      pilot.oxygenGrace = O2_GRACE_SECONDS;
      if (pilot.status === PilotStatus.HYPOXIC) {
        pilot.status = PilotStatus.OK;
      }
    }
    return batches;
  }

  /** Mercado operativo solo si existe el módulo MERCADO. */
  tradeMarket() {
    if (!this.market()) return null;
    if (this._tradeMarket == null) this._tradeMarket = GameData.newMarket();
    return this._tradeMarket;
  }

  /** Mercado existente sin crear uno nuevo (para simulación/persistencia). */
  tradeMarketIfPresent() {
    return this.market() ? this._tradeMarket : null;
  }

  restoreMarket(market) {
    this._tradeMarket = market ?? this._tradeMarket;
  }

  /** Limpia el mercado propio (save sin bloque playerMarket). */
  clearMarket() {
    this._tradeMarket = null;
  }

  /** 200 UM por nivel de ALMACEN; 0 si no existe. */
  storageCapacity() {
    let capacity = 0;
    for (const m of this._slots) {
      if (m != null && m.def === MODULE_DEF.STORAGE) capacity += 200 * m.level();
    }
    return capacity;
  }

  refreshStorageCapacity() {
    this._stationStorage.hold.setCapacity(this.storageCapacity());
  }

  /** Descarga la bodega solo si hay módulo de almacenamiento construido. */
  depositAll(cargo) {
    this.refreshStorageCapacity();
    if (this.storageCapacity() <= 0) return 0;
    return this._stationStorage.depositAll(cargo);
  }

  /** Compra; exige el módulo MERCADO. */
  buy(upgrades, cargo, commodity, amount, listener = null) {
    const market = this.tradeMarket();
    if (market == null) return { ok: false, error: "SIN MERCADO", trade: null };
    return TradeService.buy(market, upgrades, cargo, commodity, amount, listener);
  }

  /** Venta; exige el módulo MERCADO. */
  sell(upgrades, cargo, commodity, amount, listener = null) {
    const market = this.tradeMarket();
    if (market == null) return { ok: false, error: "SIN MERCADO", trade: null };
    return TradeService.sell(market, upgrades, cargo, commodity, amount, listener);
  }

  /** Coste de reparar todas las partes; 0 si no hay TALLER o no hay daño. */
  repairAllCost(ship) {
    if (!this.repair() || !ship) return 0;
    let total = 0;
    for (let i = 0; i < PART_COUNT; i++) {
      const missing = ship.partMax(i) - ship.part[i];
      if (missing >= 1) total += Math.max(5, Math.round(missing * 0.70));
    }
    return total;
  }

  /** Repara la nave solo si el TALLER existe y hay saldo. */
  repairAll(ship, upgrades) {
    const cost = this.repairAllCost(ship);
    if (cost <= 0 || !upgrades || !upgrades.spendCoins(cost)) return false;
    for (let i = 0; i < PART_COUNT; i++) ship.repair(i);
    ship.syncFuel(upgrades);
    return true;
  }

  /** Construye un módulo en una ranura vacía. */
  build(slot, module, upgrades, cargo) {
    if (!this._built || module == null || slot < 0 || slot >= STATION_SLOTS || this._slots[slot] != null) {
      return { ok: false, error: "RANURA INVALIDA", module: null };
    }
    const required = ModuleDef.requiresOf(module);
    if (required && !this.hasModule(required)) {
      return { ok: false, error: "FALTA MODULO PREVIO", module: null };
    }
    if (!upgrades || upgrades.coins() < module.creditCost) {
      return { ok: false, error: "FALTAN CREDITOS", module: null };
    }
    if (!cargo) return { ok: false, error: "SIN CARGA", module: null };
    for (const commodity of COMMODITIES) {
      if (cargo.amount(commodity) < (module.materials.get(commodity.name) ?? 0)) {
        return { ok: false, error: "FALTAN MATERIALES", module: null };
      }
    }
    upgrades.spendCoins(module.creditCost);
    for (const commodity of COMMODITIES) {
      const amount = module.materials.get(commodity.name) ?? 0;
      if (amount > 0) cargo.removeExact(commodity, amount);
    }
    const installed = new StationModule(module);
    this._slots[slot] = installed;
    if (module === MODULE_DEF.MARKET) this.tradeMarket();
    this.refreshStorageCapacity();
    return { ok: true, error: "", module: installed };
  }

  /** Amplía un módulo existente; el servicio no cambia. */
  upgrade(slot, upgrades, cargo) {
    const module = this.moduleAt(slot);
    if (module == null) return { ok: false, error: "RANURA VACIA", module: null };
    if (!module.canUpgrade()) return { ok: false, error: "NIVEL MAXIMO", module };
    const credits = module.upgradeCredits();
    if (!upgrades || upgrades.coins() < credits) {
      return { ok: false, error: "FALTAN CREDITOS", module };
    }
    if (!cargo) return { ok: false, error: "SIN CARGA", module: null };
    for (const commodity of COMMODITIES) {
      if (cargo.amount(commodity) < module.upgradeMaterial(commodity)) {
        return { ok: false, error: "FALTAN MATERIALES", module };
      }
    }
    upgrades.spendCoins(credits);
    for (const commodity of COMMODITIES) {
      const amount = module.upgradeMaterial(commodity);
      if (amount > 0) cargo.removeExact(commodity, amount);
    }
    module.upgrade();
    this.refreshStorageCapacity();
    return { ok: true, error: "", module };
  }

  /** Restaura un módulo ya construido (carga de partida). */
  restoreModule(slot, def, level) {
    if (!this._built || def == null || slot < 0 || slot >= STATION_SLOTS || this._slots[slot] != null) {
      return false;
    }
    const module = new StationModule(def);
    const target = Math.max(1, Math.min(StationModule.MAX_LEVEL, level));
    while (module.level() < target) module.upgrade();
    this._slots[slot] = module;
    if (def === MODULE_DEF.MARKET) this.tradeMarket();
    this.refreshStorageCapacity();
    return true;
  }

  modules() {
    return this._slots.filter((m) => m != null);
  }

  remove(slot) {
    if (slot < 0 || slot >= STATION_SLOTS) return null;
    const removed = this._slots[slot];
    this._slots[slot] = null;
    return removed;
  }

  distanceTo(point) {
    return point == null || !this._built ? -1 : point.dst(this.pos);
  }

  canDock(point, speed) {
    return this._built && this.distanceTo(point) <= STATION_DOCK_RADIUS && speed < 30;
  }

  inSafeZone(x, y) {
    if (x != null && typeof x === "object") {
      return this.inSafeZone(x.x, x.y);
    }
    if (!this._built) return false;
    const dx = x - this.pos.x;
    const dy = y - this.pos.y;
    return dx * dx + dy * dy < STATION_SAFE_RADIUS * STATION_SAFE_RADIUS;
  }

  /** Alias paridad Java PlayerStation.inSafeZone(Vector2). */
  inSafeZonePoint(point) { return point != null && this.inSafeZone(point.x, point.y); }

  draw(shapes, time) {
    if (!this._built || !shapes) return;
    const RADIUS = STATION_RADIUS;
    const pulse = 0.72 + 0.28 * MathUtils.sin(time * 2.2);
    shapes.setColor(0.08, 0.14, 0.24, 0.95);
    shapes.rect(this.pos.x - RADIUS, this.pos.y - RADIUS, RADIUS * 2, RADIUS * 2);
    shapes.setColor(0.22, 0.42, 0.68, 0.85);
    shapes.rect(this.pos.x - RADIUS + 8, this.pos.y - RADIUS + 8, RADIUS * 2 - 16, RADIUS * 2 - 16);
    shapes.setColor(0.08, 0.14, 0.24, 1);
    shapes.rect(this.pos.x - RADIUS + 14, this.pos.y - RADIUS + 14, RADIUS * 2 - 28, RADIUS * 2 - 28);
    shapes.setColor(0.45, 0.95, 1, 0.35 * pulse);
    shapes.rectLine(this.pos.x - RADIUS, this.pos.y + RADIUS, this.pos.x + RADIUS, this.pos.y + RADIUS, 3);
    shapes.rectLine(this.pos.x - RADIUS, this.pos.y - RADIUS, this.pos.x - RADIUS, this.pos.y + RADIUS, 3);
    shapes.rectLine(this.pos.x + RADIUS, this.pos.y - RADIUS, this.pos.x + RADIUS, this.pos.y + RADIUS, 3);
    shapes.rectLine(this.pos.x - RADIUS, this.pos.y - RADIUS, this.pos.x + RADIUS, this.pos.y - RADIUS, 3);
    shapes.setColor(0.45, 0.95, 1, 0.20 + 0.15 * pulse);
    shapes.circle(this.pos.x, this.pos.y, 16 + 3 * pulse, 18);
    shapes.setColor(0.30, 0.48, 0.72, 0.80);
    const c = RADIUS - 4;
    for (const i of [-1, 1]) {
      for (const j of [-1, 1]) {
        shapes.rectLine(this.pos.x + i * RADIUS, this.pos.y + j * RADIUS,
          this.pos.x + i * (RADIUS - 14), this.pos.y + j * (RADIUS - 14), 2);
        shapes.rectLine(this.pos.x + i * RADIUS, this.pos.y + j * (RADIUS - 14),
          this.pos.x + i * (RADIUS - 14), this.pos.y + j * RADIUS, 1.4);
      }
    }
    shapes.setColor(0.40, 0.56, 0.74, 1);
    shapes.rectLine(this.pos.x + c * 0.55, this.pos.y + RADIUS,
      this.pos.x + c * 0.55, this.pos.y + RADIUS + 26, 2.4);
    const tip = 0.35 + 0.65 * (MathUtils.sin(time * 5.2) > 0 ? 1 : 0.15);
    shapes.setColor(1, 0.36, 0.32, tip);
    shapes.circle(this.pos.x + c * 0.55, this.pos.y + RADIUS + 28, 2.6, 8);
    for (let i = 0; i < STATION_SLOTS; i++) {
      const mx = this.pos.x - RADIUS + (i + 0.5) * (RADIUS * 2 / STATION_SLOTS);
      const occupied = this._slots[i] != null;
      shapes.setColor(0.10, 0.16, 0.26, 0.95);
      shapes.circle(mx, this.pos.y - RADIUS + 10, 5, 8);
      shapes.setColor(0.98, 0.78, 0.36, occupied ? 0.9 : 0.10);
      shapes.circle(mx, this.pos.y - RADIUS + 10, occupied ? 2.6 : 1.6, 8);
    }
  }
}
