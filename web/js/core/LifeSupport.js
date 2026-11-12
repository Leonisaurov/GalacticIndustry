// Estado del soporte vital (LifeSupport): filtro y fugas de O2.
import { PART, PART_MAX } from "./ShipConstants.js";

export const FILTER_MAX = 100;
const O2_USE_PER_MIN = 4;
const FILTER_BASE_PER_MIN = 1.5;
const LEAK_BASE_PER_MIN = 6;
const BREACH_LEAK_BONUS = 0.5;
const FILTER_MIN = 0.20;
const FILTER_LEVEL_BONUS = 0.10;

const clamp = (v, min, max) => (v < min ? min : v > max ? max : v);

export class LifeSupport {
  static FILTER_MAX = FILTER_MAX;
  constructor() { this.reset(); }

  reset() { this.filter = FILTER_MAX; this.leak = 0; this.breach = false; }
  filterFactor() { return this.filter / FILTER_MAX; }

  /** Filtro efectivo: integridad de LIFE_SUPPORT y estado del propio filtro. */
  filterEffectiveness(ship) {
    if (!ship) return 0;
    const integrity = ship.part[PART.LIFE_SUPPORT] / PART_MAX;
    const partFactor = FILTER_MIN + (1 - FILTER_MIN) * integrity;
    return partFactor * this.filterFactor();
  }

  /** Pérdida neta de O2 por minuto; negativa si el filtro regenera más de lo consumido. */
  netOxygenPerMinute(ship, supportLevel) {
    const regen = FILTER_BASE_PER_MIN * this.filterEffectiveness(ship)
      * (1 + FILTER_LEVEL_BONUS * Math.max(0, supportLevel));
    return O2_USE_PER_MIN - regen;
  }

  /** Recalcula la fuga según casco y brecha. */
  updateLeak(ship) {
    if (!ship || ship.maxHull <= 0) { this.leak = 0; return; }
    const hull = clamp(ship.part[PART.HULL] / ship.maxHull, 0, 1);
    this.leak = LEAK_BASE_PER_MIN * (1 - hull) * (1 + (this.breach ? BREACH_LEAK_BONUS : 0));
  }

  /** Registra un impacto; un golpe fuerte con el casco castigado abre brecha. */
  onHullDamage(ship, baseDamage) {
    if (!ship || ship.maxHull <= 0) return;
    const hull = clamp(ship.part[PART.HULL] / ship.maxHull, 0, 1);
    if ((baseDamage >= 30 && hull <= 0.70) || hull <= 0.20) {
      this.breach = true;
    }
    this.updateLeak(ship);
  }

  /** Repara la brecha; la usará el servicio de soporte vital. */
  repairBreach() { this.breach = false; }

  /** Avanza el O2 del piloto y la asfixia. */
  update(pilot, ship, dt) {
    if (!pilot || !ship || dt <= 0 || !pilot.alive()) return;
    this.updateLeak(ship);
    const netPerSecond = (this.netOxygenPerMinute(ship, 0) + this.leak) / 60;
    pilot.oxygen = clamp(pilot.oxygen - netPerSecond * dt, 0, pilot.o2Max);
    pilot.updateAsphyxia(dt);
  }

  /** Segundos estimados de O2 restante con el filtro y la fuga actuales. */
  estimatedSeconds(pilot, ship) {
    if (!pilot) return 0;
    this.updateLeak(ship);
    const netPerSecond = (this.netOxygenPerMinute(ship, 0) + this.leak) / 60;
    if (netPerSecond <= 0.00001) return Infinity;
    return pilot.oxygen / netPerSecond;
  }

  copyFrom(other) {
    if (!other) return;
    this.filter = other.filter;
    this.leak = other.leak;
    this.breach = other.breach;
  }

  serialize() { return `life ${this.filter} ${this.leak} ${this.breach}`; }

  restore(line) {
    if (typeof line !== "string" || !line.startsWith("life ")) return false;
    const p = line.trim().split(/\s+/);
    if (p.length < 3) return false;
    try {
      const savedFilter = parseFloat(p[1]);
      const savedLeak = parseFloat(p[2]);
      const savedBreach = p.length >= 4 && p[3].toLowerCase() === "true";
      this.filter = clamp(savedFilter, 0, FILTER_MAX);
      this.leak = Math.max(0, savedLeak);
      this.breach = savedBreach;
      return true;
    } catch (e) {
      return false;
    }
  }
}
