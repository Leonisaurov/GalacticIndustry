// Mejoras de la tienda y monedas guardadas entre partidas (Upgrades).
// Android usa Preferences; la web usa localStorage con el prefijo
// galacticindustry.prefs. (o memoria en pruebas/headless).
import { SHIP_CLASS } from "./ShipClassDef.js";
import { ShipClassDef } from "./ShipClassDef.js";
import { ShipModuleDef } from "./ShipModuleDef.js";
import { ShipLoadout } from "./ShipLoadout.js";
import { EnergyCapacitor } from "./EnergyCapacitor.js";
import { TractorBeam } from "./TractorBeam.js";
import { GameData } from "./GameData.js";

export const MOTOR = 0, DEPOSITO = 1, CANON = 2, BLINDAJE = 3, GASOLINA = 4, BODEGA = 5, LASER = 6, TRACTOR = 7;
const MAX_LEVEL = 5;
export const COUNT = 8;

const PREFS_PREFIX = "galacticindustry.prefs.";

/** Almacén de preferencias sobre localStorage (o memoria en tests). */
export class BrowserPrefs {
  constructor(storage = globalThis.localStorage, prefix = PREFS_PREFIX) {
    this._ls = storage ?? null;
    this.prefix = prefix;
    this._memory = new Map();
  }
  getInteger(key, def = 0) {
    if (this._ls) {
      const v = this._ls.getItem(this.prefix + key);
      const n = parseInt(v ?? "", 10);
      return Number.isFinite(n) ? n : def;
    }
    return this._memory.get(key) ?? def;
  }
  putInteger(key, value) {
    if (this._ls) this._ls.setItem(this.prefix + key, String(value));
    else this._memory.set(key, value);
  }
  getString(key, def = null) {
    if (this._ls) return this._ls.getItem(this.prefix + key);
    return this._memory.has(key) ? this._memory.get(key) : def;
  }
  putString(key, value) {
    if (value == null) {
      if (this._ls) this._ls.removeItem(this.prefix + key);
      else this._memory.delete(key);
      return;
    }
    if (this._ls) this._ls.setItem(this.prefix + key, value);
    else this._memory.set(key, value);
  }
  remove(key) {
    if (this._ls) this._ls.removeItem(this.prefix + key);
    else this._memory.delete(key);
  }
}

export class Upgrades {
  static MOTOR = MOTOR;
  static DEPOSITO = DEPOSITO;
  static CANON = CANON;
  static BLINDAJE = BLINDAJE;
  static GASOLINA = GASOLINA;
  static BODEGA = BODEGA;
  static LASER = LASER;
  static TRACTOR = TRACTOR;
  static COUNT = COUNT;
  static MAX_LEVEL = MAX_LEVEL;
  static FUEL_PRICE_PER_UNIT = 1;
  static FUEL_REFILL_MIN = 5;
  static REFILL_BASE = 10;
  static O2_PRICE_PER_UNIT = 0.5;
  static O2_REFILL_MIN = 5;
  static TOOLS_TRACTOR_BONUS = 30;

  static NAMES = ["Motor", "Deposito", "Canon", "Blindaje", "Gasolina", "Bodega", "Laser", "Tractor"];
  static DESCS = [
    "Mas aceleracion y velocidad", "Mas combustible maximo", "Mas dano y cadencia de disparo",
    "Refuerza la integridad del casco", "Menos consumo de combustible",
    "Mas capacidad de carga", "Mas potencia, penetracion y energia",
    "Atrae fragmentos de mas lejos",
  ];

  /** inMemory: sin persistencia (tests de lógica), como Upgrades(true) en Java. */
  constructor(inMemory = false) {
    this.prefs = inMemory ? null : new BrowserPrefs();
    if (inMemory) {
      this.memory = new Map();
      this.memoryText = new Map();
    }
    this._store = {
      getInteger: (k) => this._getInt(k),
      putInteger: (k, v) => this._putInt(k, v),
      getString: (k) => this._getText(k),
      putString: (k, v) => this._putText(k, v),
    };
    this.loadout = new ShipLoadout(this._store);
  }

  _getInt(key) {
    if (this.prefs) return this.prefs.getInteger(key, 0);
    return this.memory.get(key) ?? 0;
  }

  _putInt(key, value) {
    if (this.prefs) this.prefs.putInteger(key, value);
    else this.memory.set(key, value);
  }

  _getText(key) {
    if (this.prefs) return this.prefs.getString(key, null);
    return this.memoryText.has(key) ? this.memoryText.get(key) : null;
  }

  _putText(key, value) {
    if (this.prefs) { this.prefs.putString(key, value); return; }
    if (value == null) this.memoryText.delete(key);
    else this.memoryText.set(key, value);
  }

  coins() { return this._getInt("coins"); }

  addCoins(amount) { this._putInt("coins", this.coins() + amount); }

  setCoins(value) { this._putInt("coins", Math.max(0, value)); }

  setRefillCount(value) { this._putInt("refills", Math.max(0, value)); }

  debt() { return Math.max(0, this._getInt("debt")); }
  addDebt(amount) { this._putInt("debt", Math.max(0, this.debt() + amount)); }
  setDebt(value) { this._putInt("debt", Math.max(0, value)); }

  payDebt(amount) {
    const pay = Math.min(this.debt(), Math.min(this.coins(), Math.max(0, amount)));
    if (pay <= 0) return 0;
    this._putInt("coins", this.coins() - pay);
    this._putInt("debt", this.debt() - pay);
    return pay;
  }

  level(index) { return this.loadout.level(index); }

  cost(index) { const next = this.level(index) + 1; return 50 * next * next; }

  canBuy(index) { return this.level(index) < MAX_LEVEL && this.coins() >= this.cost(index); }

  refillCount() { return this._getInt("refills"); }

  /** Precio actual de la recarga: 1 crédito/unidad, mínimo 5. */
  refillCost(missingFuel) {
    if (missingFuel === undefined) return this.refillCost(this.maxFuel());
    if (missingFuel < 0.5) return 0;
    return Math.max(Upgrades.FUEL_REFILL_MIN, Math.ceil(missingFuel * Upgrades.FUEL_PRICE_PER_UNIT));
  }

  refillCostCompat() { return this.refillCost(this.maxFuel()); }

  recordRefill() { this._putInt("refills", this.refillCount() + 1); }

  /** Coste de rellenar O2: 0 si está lleno; 0,5 créditos por unidad con mínimo 5. */
  o2RefillCost(missingOxygen) {
    if (missingOxygen < 0.5) return 0;
    return Math.max(Upgrades.O2_REFILL_MIN, Math.ceil(missingOxygen * Upgrades.O2_PRICE_PER_UNIT));
  }

  /** Texto guardado (p. ej. la partida en curso). Con null borra la entrada. */
  getText(key) { return this._getText(key); }

  putText(key, value) { this._putText(key, value); }

  spendCoins(amount) {
    if (this.coins() < amount) return false;
    this._putInt("coins", this.coins() - amount);
    return true;
  }

  buy(index) {
    if (!this.canBuy(index)) return false;
    this._putInt("coins", this.coins() - this.cost(index));
    this.loadout.upgrade(index);
    return true;
  }

  thrust() {
    const thrust = (260 + 60 * this.level(MOTOR)) * this.shipClass().thrustMultiplier;
    return this.hasShipModule(ShipModuleDef.byId("PROPULSION")) ? thrust * 1.10 : thrust;
  }

  maxSpeed() {
    const speed = (220 + 40 * this.level(MOTOR)) * this.shipClass().speedMultiplier;
    return this.hasShipModule(ShipModuleDef.byId("PROPULSION")) ? speed * 1.08 : speed;
  }

  maxFuel() { return (160 + 30 * this.level(DEPOSITO)) * this.shipClass().fuelMultiplier; }

  damage() { return 1 + this.level(CANON); }

  fireCooldown() { return 0.35 - 0.04 * this.level(CANON); }

  /** Integridad máxima del casco: 100 sin mejora y 225 al nivel 5 de Blindaje. */
  hull() { return (100 + 25 * this.level(BLINDAJE)) * this.shipClass().hullMultiplier; }

  /** Multiplicador del consumo de combustible: 1 sin mejora, 0.6 con nivel máximo. */
  fuelUse() { return 1 - 0.08 * this.level(GASOLINA); }

  /** Capacidad de bodega: 100 UM base y +25 UM por nivel de Bodega. */
  cargoCapacity() {
    return (GameData.BASE_CARGO_CAPACITY + 25 * this.level(BODEGA)) * this.shipClass().cargoMultiplier;
  }

  /** Nivel del láser minero; afecta a potencia, penetración y capacitor. */
  laserLevel() { return this.level(LASER) + (this.hasShipModule(ShipModuleDef.byId("MINING")) ? 1 : 0); }

  /** Capacidad del capacitor: 100 base y +25 por nivel de Láser. */
  capacitorMax() { return EnergyCapacitor.BASE_MAX + 25 * this.level(LASER); }

  tractorLevel() { return this.level(TRACTOR); }

  tractorRange() {
    return TractorBeam.BASE_RANGE + TractorBeam.RANGE_PER_LEVEL * this.level(TRACTOR)
      + (this.hasShipModule(ShipModuleDef.byId("TOOLS")) ? Upgrades.TOOLS_TRACTOR_BONUS : 0);
  }

  tractorSpeed() { return TractorBeam.BASE_SPEED + TractorBeam.SPEED_PER_LEVEL * this.level(TRACTOR); }

  tractorTargets() { return TractorBeam.BASE_TARGETS + this.level(TRACTOR); }

  audioMuted() { return this._getInt("audioMuted") !== 0; }
  setAudioMuted(muted) { this._putInt("audioMuted", muted ? 1 : 0); }

  musicMuted() { return this._getInt("musicMuted") !== 0; }
  setMusicMuted(muted) { this._putInt("musicMuted", muted ? 1 : 0); }

  /** Reduce el movimiento cinético (shake, hit-stop, zoom de muerte). */
  reduceMotion() { return this._getInt("reduceMotion") !== 0; }
  setReduceMotion(enabled) { this._putInt("reduceMotion", enabled ? 1 : 0); }

  /** Reduce flashes y capas aditivas (sin fogonazos ni pulsos rápidos). */
  reduceFlash() { return this._getInt("reduceFlash") !== 0; }
  setReduceFlash(enabled) { this._putInt("reduceFlash", enabled ? 1 : 0); }

  hasShipModule(module) {
    return module != null && this.loadout.hasModule(module.id);
  }

  /** Instala un módulo cobrando su coste; devuelve false si no cabe o no hay saldo. */
  installShipModule(slot, module) {
    if (module == null || this.hasShipModule(module)
        || this.loadout.module(slot) != null
        || !this.spendCoins(module.creditCost)) {
      return false;
    }
    if (!this.loadout.installModuleChecked(slot, module, this.shipClass())) {
      this._putInt("coins", this.coins() + module.creditCost);
      return false;
    }
    return true;
  }

  removeShipModule(slot) { return this.loadout.removeModule(slot); }

  shipModuleCount() {
    let count = 0;
    for (let i = 0; i < this.loadout.moduleSlots(); i++) {
      if (this.loadout.module(i) != null) count++;
    }
    return count;
  }

  /** Clase de nave seleccionada; persistida en preferencias. */
  shipClass() { return ShipClassDef.byId(this._getText("shipClass")); }

  setShipClass(def) {
    this._putText("shipClass", def == null ? SHIP_CLASS.MINER.id : def.id);
  }

  /** Loadout activo de la nave. */
  shipLoadout() { return this.loadout; }
}
