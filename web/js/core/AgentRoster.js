// Pilotos autónomos del sector (AgentRoster).
import { GdxArray } from "../gdx/GdxArray.js";
import { GameData } from "./GameData.js";
import { AGENT_ROLE } from "./PilotAgent.js";
import { PilotAgent } from "./PilotAgent.js";

export const AGENT_CARGO_CAPACITY = 60;
export const AGENT_MAX_FUEL = 120;
export const AGENT_SPEED = 180;
export const AGENT_MINING_RATE = 4;

export class AgentRoster {
  static CARGO_CAPACITY = AGENT_CARGO_CAPACITY;
  static MAX_SIZE = GameData.MAX_AGENTS;
  static MAX_FUEL = AGENT_MAX_FUEL;
  static SPEED = AGENT_SPEED;
  static MINING_RATE = AGENT_MINING_RATE;

  constructor(count = GameData.INITIAL_AGENTS) {
    this.agents = new GdxArray();
    this.createInitial(count);
  }

  /** Crea (o recrea) una plantilla de mineros determinista. */
  createInitial(count) {
    this.clear();
    const n = Math.max(0, Math.min(count, GameData.MAX_AGENTS));
    for (let i = 0; i < n; i++) {
      const number = String(i + 1).padStart(2, "0");
      this.agents.add(new PilotAgent(`M-${number}`, `MINERO ${number}`, AGENT_ROLE.MINER,
        AGENT_CARGO_CAPACITY, AGENT_MAX_FUEL, AGENT_SPEED, AGENT_MINING_RATE));
    }
  }

  resetForNewRun() {
    for (let i = 0; i < this.agents.size; i++) this.agents.get(i).resetForNewRun();
  }

  size() { return this.agents.size; }
  maxSize() { return GameData.MAX_AGENTS; }
  get(index) { return index >= 0 && index < this.agents.size ? this.agents.get(index) : null; }

  add(agent) {
    if (!agent || this.agents.size >= GameData.MAX_AGENTS) return false;
    this.agents.add(agent);
    return true;
  }

  remove(agent) { return this.agents.removeValue(agent, true); }

  byId(id) {
    if (!id) return null;
    for (let i = 0; i < this.agents.size; i++) {
      if (this.agents.get(i).id === id) return this.agents.get(i);
    }
    return null;
  }

  dockedCount() {
    let count = 0;
    for (let i = 0; i < this.agents.size; i++) {
      if (this.agents.get(i).docked()) count++;
    }
    return count;
  }

  clear() { this.agents.clear(); }
}
