// Energía de una estación (StationEnergy).
import { StationDef } from "./StationDef.js";

export class StationEnergy {
  constructor(capacity, regenPerSecond, idleDrainPerSecond, perImpact) {
    this._capacity = Math.max(1, capacity);
    this.regenPerSecond = Math.max(0, regenPerSecond);
    this.idleDrainPerSecond = Math.max(0, idleDrainPerSecond);
    this.perImpact = Math.max(0, perImpact);
    this.energy = this._capacity;
    /** Energía consumida en el último segundo (telemetría y avisos). */
    this.lastSecondDrain = 0;
    this.secondAccumulator = 0;
  }

  static of(def) {
    return def == null
      ? new StationEnergy(1000, 9, 2.2, 0.010)
      : new StationEnergy(def.energyCapacity, def.energyRegen, def.energyIdleDrain, def.energyPerImpact);
  }

  capacity() { return this._capacity; }

  fraction() {
    return this._capacity <= 0 ? 0 : Math.max(0, Math.min(1, this.energy / this._capacity));
  }

  /** El campo puede funcionar con al menos un 5 % de carga. */
  active() { return this.fraction() > 0.05; }

  update(dt, fieldActive) {
    if (dt <= 0) return;
    const before = this.energy;
    this.energy = Math.min(this._capacity, this.energy + this.regenPerSecond * dt);
    if (fieldActive && this.idleDrainPerSecond > 0) {
      this.energy = Math.max(0, this.energy - this.idleDrainPerSecond * dt);
    }
    this.secondAccumulator += dt;
    this.lastSecondDrain += Math.max(0, before - this.energy);
    if (this.secondAccumulator >= 1) {
      this.secondAccumulator = 0;
      this.lastSecondDrain = 0;
    }
  }

  /** Consume la energía de un impacto. Devuelve false si no hay suficiente. */
  impact(magnitude) {
    const cost = Math.max(0.5, magnitude * this.perImpact);
    if (this.energy < cost) {
      this.energy = 0;
      return false;
    }
    this.energy -= cost;
    this.lastSecondDrain += cost;
    return true;
  }

  setEnergy(value) {
    this.energy = Math.max(0, Math.min(this._capacity, value));
  }
}
