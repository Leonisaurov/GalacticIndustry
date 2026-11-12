// Capacitor de energía del láser minero (EnergyCapacitor).
const BASE_MAX = 100;
const DRAIN_PER_SEC = 3;
const RECHARGE_PER_SEC = 8;
const RECHARGE_DELAY = 1;

export class EnergyCapacitor {
  static BASE_MAX = BASE_MAX;
  static DRAIN_PER_SEC = DRAIN_PER_SEC;
  static RECHARGE_PER_SEC = RECHARGE_PER_SEC;
  static RECHARGE_DELAY = RECHARGE_DELAY;

  constructor(maxEnergy = BASE_MAX) {
    this.maxEnergy = Math.max(0, maxEnergy);
    this.energy = this.maxEnergy;
    this.rechargeDelay = 0;
  }

  reset() { this.energy = this.maxEnergy; this.rechargeDelay = 0; }
  hasEnergy() { return this.energy > 0; }
  fraction() { return this.maxEnergy <= 0 ? 0 : this.energy / this.maxEnergy; }

  setMaxEnergy(maxEnergy) {
    this.maxEnergy = Math.max(0, maxEnergy);
    if (this.energy > this.maxEnergy) this.energy = this.maxEnergy;
  }

  drain(amount) {
    if (amount <= 0) return;
    this.energy = Math.max(0, this.energy - amount);
    this.rechargeDelay = RECHARGE_DELAY;
  }

  update(dt, mining) {
    if (dt <= 0) return;
    if (mining) {
      this.energy = Math.max(0, this.energy - DRAIN_PER_SEC * dt);
      this.rechargeDelay = RECHARGE_DELAY;
      return;
    }
    let remaining = dt;
    if (this.rechargeDelay > 0) {
      const used = Math.min(this.rechargeDelay, remaining);
      this.rechargeDelay -= used;
      remaining -= used;
    }
    if (remaining > 0) {
      this.energy = Math.min(this.maxEnergy, this.energy + RECHARGE_PER_SEC * remaining);
    }
  }
}
