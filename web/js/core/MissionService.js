// Contratos de una estación (MissionService).
import { COMMODITIES } from "./Commodity.js";
import { CargoHold } from "./CargoHold.js";
import { Mission, MISSION_STATUS } from "./Mission.js";

export const OFFERS = 2;
export const DEADLINE = 600;
export const REWARD_FACTOR = 1.35;

import { javaStringHash } from "../gdx/JavaString.js";

export class MissionService {
  static OFFERS = OFFERS;
  static DEADLINE = DEADLINE;
  static REWARD_FACTOR = REWARD_FACTOR;

  constructor() {
    this.missions_ = [];
  }

  ensureOffers(market, stationName) {
    const allFinished = this.missions_.length > 0
      && this.missions_.every((m) => m.finished());
    if (this.missions_.length > 0 && !allFinished) return;
    if (allFinished) this.missions_ = [];
    const seed = stationName == null ? 7 : javaStringHash(stationName);
    const values = COMMODITIES;
    for (let i = 0; i < OFFERS; i++) {
      const index = Math.abs(Number(BigInt(seed) + BigInt(i * 31)) % values.length);
      const commodity = values[index];
      const amount = 15 + Math.abs(Number(BigInt(seed) + BigInt(i * 17)) % 26);
      const price = market == null ? commodity.basePrice : market.sellPrice(commodity);
      const reward = Math.max(20, Math.round(price * amount * REWARD_FACTOR));
      this.missions_.push(new Mission(`M-${Math.abs(seed)}-${i}`, commodity, amount, reward, DEADLINE));
    }
  }

  update(dt) {
    if (dt <= 0) return;
    for (const m of this.missions_) {
      if (m.status !== MISSION_STATUS.ACTIVE) continue;
      m.remaining -= dt;
      if (m.remaining <= 0) {
        m.remaining = 0;
        m.status = MISSION_STATUS.FAILED;
      }
    }
  }

  byId(id) {
    if (id == null) return null;
    return this.missions_.find((m) => m.id === id) ?? null;
  }

  accept(id) {
    const m = this.byId(id);
    if (!m || m.status !== MISSION_STATUS.OFFERED) return false;
    if (this.missions_.some((mm) => mm.status === MISSION_STATUS.ACTIVE)) return false;
    m.status = MISSION_STATUS.ACTIVE;
    m.remaining = m.deadline;
    return true;
  }

  /** Entrega la carga y paga la recompensa. Devuelve el total pagado o 0. */
  complete(id, cargo, upgrades) {
    const m = this.byId(id);
    if (!m || m.status !== MISSION_STATUS.ACTIVE || m.remaining <= 0 || !cargo || !upgrades
        || cargo.amount(m.commodity) < m.amount) {
      return 0;
    }
    cargo.removeExact(m.commodity, m.amount);
    upgrades.addCoins(m.reward);
    m.status = MISSION_STATUS.COMPLETED;
    m.remaining = 0;
    return m.reward;
  }

  missions() { return [...this.missions_]; }
  offeredCount() { return this.missions_.filter((m) => m.status === MISSION_STATUS.OFFERED).length; }

  activeMission() {
    return this.missions_.find((m) => m.status === MISSION_STATUS.ACTIVE) ?? null;
  }

  replace(saved) {
    this.missions_ = saved ? [...saved] : [];
  }

  count() { return this.missions_.length; }
}
