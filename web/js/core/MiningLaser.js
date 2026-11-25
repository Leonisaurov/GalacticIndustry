// Láser minero continuo (MiningLaser).
import { PART } from "./ShipConstants.js";

const BASE_POWER = 6;
const POWER_PER_LEVEL = 1.5;
const BASE_PENETRATION = 3;
const PENETRATION_PER_LEVEL = 1;
export const MAX_RANGE = 260;

const clamp = (v, min, max) => (v < min ? min : v > max ? max : v);

export class MiningLaser {
  static BASE_POWER = BASE_POWER;
  static POWER_PER_LEVEL = POWER_PER_LEVEL;
  static BASE_PENETRATION = BASE_PENETRATION;
  static PENETRATION_PER_LEVEL = PENETRATION_PER_LEVEL;
  static MAX_RANGE = MAX_RANGE;

  constructor() {
    this.target = null;
    this.active = false;
    this.partial = 0;
    this._level = 0;
  }

  setLevel(level) { const n = Number(level); this._level = Number.isFinite(n) ? Math.max(0, n) : 0; }
  level() { return this._level; }

  aim(asteroid) {
    if (this.target !== asteroid) this.partial = 0;
    this.target = asteroid;
    this.active = this.target != null && !this.target.depleted();
  }

  stop() { this.active = false; this.target = null; this.partial = 0; }
  hasTarget() { return this.target != null && !this.target.depleted(); }

  power() { return BASE_POWER + POWER_PER_LEVEL * this._level; }
  penetration() { return BASE_PENETRATION + PENETRATION_PER_LEVEL * this._level; }

  resistance(asteroid) {
    if (!asteroid) return 0;
    const excess = Math.max(0, asteroid.hardness() - this.penetration());
    return clamp(1 - excess * 0.10, 0.15, 1);
  }

  /** Tasa de extracción en UM/s. */
  rate(ship, asteroid) {
    if (!ship || !asteroid) return 0;
    return this.power() * ship.laserFactor() * this.resistance(asteroid);
  }

  canMine(ship, capacitor, asteroid = null) {
    const target = arguments.length >= 3 ? asteroid : this.target;
    if (!this.active || !ship || !capacitor || !target) return false;
    if (target.depleted() || ship.part[PART.MINING_LASER] <= 0) return false;
    if (!capacitor.hasEnergy()) return false;
    if (ship.pos.dst(target.pos) > MAX_RANGE) return false;
    return this.rate(ship, target) > 0;
  }

  /**
   * Extrae hasta {@code dt} segundos del objetivo y consume energía.
   * Si se pasa una bodega, el mineral entra en ella respetando masa y capacidad.
   */
  tick(dt, ship, capacitor, cargo = null) {
    if (!this.canMine(ship, capacitor)) return 0;
    const rate = this.rate(ship, this.target);
    // Java guarda partial como float: misma semántica que libGDX.
    this.partial = Math.fround(this.partial + rate * dt);
    let units = Math.floor(this.partial);
    if (units <= 0) {
      capacitor.update(dt, true);
      return 0;
    }
    units = Math.min(units, this.target.reserve);
    let batch = null;
    if (cargo != null) {
      batch = this.target.compositionBatch(units);
      if (!cargo.canAddAll(batch)) {
        this.stop();
        return 0;
      }
    }
    this.partial = Math.fround(this.partial - units);
    const taken = this.target.commitExtraction(batch, units);
    if (cargo != null && taken > 0) {
      cargo.addAll(batch);
    }
    capacitor.update(dt, true);
    if (taken < units || this.target.depleted()) {
      this.partial = 0;
      this.stop();
    }
    return taken;
  }
}
