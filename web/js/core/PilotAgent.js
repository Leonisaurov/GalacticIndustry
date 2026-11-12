// Piloto autónomo resumido (PilotAgent).
import { CargoHold } from "./CargoHold.js";
import { COMMODITY } from "./Commodity.js";

export const AGENT_ROLE = Object.freeze({ MINER: "MINER", HAULER: "HAULER" });
export const AGENT_STATE = Object.freeze({
  DOCKED: "DOCKED", TRAVEL: "TRAVEL", MINE: "MINE", RETURN: "RETURN",
  SELL: "SELL", REFUEL: "REFUEL", IDLE: "IDLE",
});

export class PilotAgent {
  static Role = AGENT_ROLE;
  static State = AGENT_STATE;
  static CARGO_CAPACITY = 60;

  constructor(id, name, role, cargoCapacity, maxFuel, speed, miningRate) {
    this.id = id;
    this.name = name;
    this.role = role;
    this.cargoCapacity = Math.max(1, cargoCapacity);
    this.maxFuel = Math.max(1, maxFuel);
    this.speed = Math.max(1, speed);
    this.miningRate = Math.max(0.1, miningRate);
    this.cargo = new CargoHold(this.cargoCapacity);
    this.state = AGENT_STATE.DOCKED;
    this.fuel = this.maxFuel;
    /** Reloj interno del estado actual. */
    this.timer = 0;
    /** Créditos del agente; nunca negativos. */
    this.credits = 200;
    /** Mineral que decidió minar el cerebro. */
    this.commodity = COMMODITY.SILICATO;
    this.objective = "NODRIZA";
  }

  fuelFraction() { return this.maxFuel <= 0 ? 0 : this.fuel / this.maxFuel; }

  resetForNewRun() {
    this.state = AGENT_STATE.DOCKED;
    this.fuel = this.maxFuel;
    this.cargo.clear();
    this.credits = 200;
    this.commodity = COMMODITY.SILICATO;
    this.timer = 0;
    this.objective = "NODRIZA";
  }

  docked() { return this.state === AGENT_STATE.DOCKED; }
}
