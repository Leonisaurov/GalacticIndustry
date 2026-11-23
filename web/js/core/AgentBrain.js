// Máquina de estados de un piloto autónomo (AgentBrain).
import { AGENT_STATE } from "./PilotAgent.js";
import { COMMODITIES } from "./Commodity.js";

export const AGENT_TRAVEL_SECONDS = 2;
export const AGENT_TRIP_FUEL = 20;
export const AGENT_FUEL_PRICE = 1;
export const AGENT_OPPORTUNITY_PER_SEC = 0.4;
export const AGENT_RISK = 5;
export const AGENT_IDLE_SECONDS = 6;

const COMMON = [COMMODITIES[0], COMMODITIES[1], COMMODITIES[2], COMMODITIES[3]]; // HIELO, SILICATO, HIERRO, COBRE

export const AgentBrain = {
  TRAVEL_SECONDS: AGENT_TRAVEL_SECONDS,
  TRIP_FUEL: AGENT_TRIP_FUEL,
  FUEL_PRICE: AGENT_FUEL_PRICE,
  OPPORTUNITY_PER_SEC: AGENT_OPPORTUNITY_PER_SEC,
  RISK: AGENT_RISK,
  IDLE_SECONDS: AGENT_IDLE_SECONDS,

  update(agent, market, dt) {
    if (!agent || !market || dt <= 0) return;
    switch (agent.state) {
      case AGENT_STATE.DOCKED:
        AgentBrain.decide(agent, market);
        break;
      case AGENT_STATE.TRAVEL:
        agent.timer -= dt;
        if (agent.timer <= 0) {
          agent.state = AGENT_STATE.MINE;
          agent.timer = AgentBrain.miningSeconds(agent);
          agent.objective = "ROCA-" + agent.commodity.name;
        }
        break;
      case AGENT_STATE.MINE:
        agent.timer -= dt;
        if (agent.timer <= 0) {
          let units = AgentBrain.tripUnits(agent);
          const fit = Math.floor((agent.cargo.freeMass() + 0.0001) / agent.commodity.massPerUnit);
          units = Math.min(units, Math.max(0, fit));
          if (units > 0) agent.cargo.addExact(agent.commodity, units);
          agent.state = AGENT_STATE.RETURN;
          agent.timer = AGENT_TRAVEL_SECONDS;
          agent.objective = "NODRIZA";
        }
        break;
      case AGENT_STATE.RETURN:
        agent.timer -= dt;
        if (agent.timer <= 0) {
          agent.state = AGENT_STATE.SELL;
          agent.timer = 0;
        }
        break;
      case AGENT_STATE.SELL:
        AgentBrain.sell(agent, market);
        agent.state = AGENT_STATE.REFUEL;
        agent.timer = 0;
        break;
      case AGENT_STATE.REFUEL:
        AgentBrain.refuel(agent);
        agent.state = AGENT_STATE.DOCKED;
        agent.timer = 0;
        break;
      case AGENT_STATE.IDLE:
        agent.timer -= dt;
        if (agent.timer <= 0) {
          agent.state = AGENT_STATE.DOCKED;
          agent.timer = 0;
        }
        break;
      default:
        break;
    }
  },

  decide(agent, market) {
    if (agent.fuel < AGENT_TRIP_FUEL) AgentBrain.refuel(agent);
    if (agent.fuel < AGENT_TRIP_FUEL) {
      agent.state = AGENT_STATE.IDLE;
      agent.timer = AGENT_IDLE_SECONDS;
      agent.objective = "ESPERAR";
      return;
    }
    let best = null;
    let bestUtility = 0;
    for (const commodity of COMMON) {
      const utility = AgentBrain.utility(agent, market, commodity);
      if (utility > bestUtility) {
        bestUtility = utility;
        best = commodity;
      }
    }
    if (best == null) {
      agent.state = AGENT_STATE.IDLE;
      agent.timer = AGENT_IDLE_SECONDS;
      agent.objective = "ESPERAR";
      return;
    }
    agent.commodity = best;
    agent.fuel = Math.max(0, agent.fuel - AGENT_TRIP_FUEL);
    agent.state = AGENT_STATE.TRAVEL;
    agent.timer = AGENT_TRAVEL_SECONDS;
    agent.objective = "CAMPO-" + best.name;
  },

  utility(agent, market, commodity) {
    if (!agent || !market || !commodity) return 0;
    const units = Math.max(0, Math.floor(agent.cargoCapacity / commodity.massPerUnit));
    const gross = market.sellPrice(commodity) * units;
    const fuelCost = AGENT_TRIP_FUEL * AGENT_FUEL_PRICE;
    const timeCost = (units / agent.miningRate) * AGENT_OPPORTUNITY_PER_SEC;
    return gross - fuelCost - timeCost - AGENT_RISK;
  },

  tripUnits(agent) {
    return Math.max(1, Math.floor(agent.cargoCapacity / agent.commodity.massPerUnit));
  },

  miningSeconds(agent) {
    return Math.max(0.5, AgentBrain.tripUnits(agent) / agent.miningRate);
  },

  sell(agent, market) {
    const units = agent.cargo.amount(agent.commodity);
    if (units <= 0) return;
    market.sellTo(agent, agent.commodity, units);
  },

  refuel(agent) {
    const missing = agent.maxFuel - agent.fuel;
    if (missing <= 0.01) return;
    const affordable = Math.floor(agent.credits / AGENT_FUEL_PRICE);
    const bought = Math.min(Math.floor(missing), Math.max(0, affordable));
    if (bought <= 0) return;
    agent.credits -= Math.round(bought * AGENT_FUEL_PRICE);
    agent.fuel = Math.min(agent.maxFuel, agent.fuel + bought);
  },
};
