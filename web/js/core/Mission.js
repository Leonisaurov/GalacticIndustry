// Contrato de estación (Mission).
import { COMMODITY } from "./Commodity.js";

export const MISSION_STATUS = Object.freeze({
  OFFERED: "OFFERED", ACTIVE: "ACTIVE", COMPLETED: "COMPLETED", FAILED: "FAILED",
});

export class Mission {
  constructor(id, commodity, amount, reward, deadline) {
    this.id = id;
    this.commodity = commodity ?? COMMODITY.HIERRO;
    this.amount = Math.max(1, amount | 0);
    this.reward = Math.max(1, reward | 0);
    /** Plazo total en segundos. */
    this.deadline = Math.max(30, deadline);
    this.status = MISSION_STATUS.OFFERED;
    this.remaining = this.deadline;
  }

  restoreState(status, remaining) {
    this.status = status ?? MISSION_STATUS.OFFERED;
    this.remaining = Math.max(0, Math.min(this.deadline, remaining));
    if (this.status === MISSION_STATUS.ACTIVE && this.remaining <= 0) {
      this.status = MISSION_STATUS.FAILED;
    }
  }

  title() {
    return `ENTREGAR ${this.amount} ${this.commodity.displayName.toUpperCase()}`;
  }

  offered() { return this.status === MISSION_STATUS.OFFERED; }
  active() { return this.status === MISSION_STATUS.ACTIVE; }
  finished() { return this.status === MISSION_STATUS.COMPLETED || this.status === MISSION_STATUS.FAILED; }
}
