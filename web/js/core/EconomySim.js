// Simulación económica ligera con tick y LOD (EconomySim).
import { SimClock } from "./SimClock.js";
import { AgentBrain } from "./AgentBrain.js";
import { COMMODITIES } from "./Commodity.js";

export const MARKET_TICK_SECONDS = 10;
/** Tick de agentes cerca del jugador. */
export const AGENT_TICK_SECONDS = SimClock.NEAR_SECONDS;
/** Fracción del hueco con el objetivo que se corrige por tick. */
export const REVERSION = 0.02;
/** Tope de stock: nunca supera 3 veces el objetivo. */
export const MAX_STOCK_FACTOR = 3;
/** Tope de simulación offline: 12 h. */
export const MAX_OFFLINE_SECONDS = 12 * 3600;

export class EconomySim {
  static MARKET_TICK_SECONDS = MARKET_TICK_SECONDS;
  static AGENT_TICK_SECONDS = AGENT_TICK_SECONDS;
  static MAX_STOCK_FACTOR = MAX_STOCK_FACTOR;

  constructor() {
    this.clock = new SimClock();
    this.marketAccumulator = 0;
  }

  reset() {
    this.clock.reset();
    this.marketAccumulator = 0;
  }

  /** Acumula tiempo y ejecuta agentes cada 2 s y mercados cada 10 s. */
  update(dt, world) {
    if (!world || dt <= 0) return;
    const agentTicks = this.clock.advanceNear(dt);
    for (let i = 0; i < agentTicks && i < 20000; i++) {
      EconomySim.tickAgents(world, AGENT_TICK_SECONDS);
    }
    this.marketAccumulator += dt;
    let marketTicks = Math.min(Math.floor(this.marketAccumulator / MARKET_TICK_SECONDS), 20000);
    if (marketTicks > 0) {
      this.marketAccumulator -= marketTicks * MARKET_TICK_SECONDS;
      const playerMarket = world.playerStation?.tradeMarketIfPresent?.() ?? null;
      for (let i = 0; i < marketTicks; i++) {
        EconomySim.tick(world.station.market);
        if (playerMarket) EconomySim.tick(playerMarket);
      }
    }
  }

  /** Simulación offline: ticks de 60 s, limitada a 12 h. */
  updateOffline(seconds, world) {
    if (!world || seconds <= 0) return;
    const ticks = this.clock.advanceOffline(Math.min(seconds, MAX_OFFLINE_SECONDS));
    const playerMarket = world.playerStation?.tradeMarketIfPresent?.() ?? null;
    for (let i = 0; i < ticks; i++) {
      EconomySim.tickAgents(world, SimClock.OFFLINE_SECONDS);
      EconomySim.tick(world.station.market);
      if (playerMarket) EconomySim.tick(playerMarket);
    }
  }

  static tickAgents(world, dt) {
    for (let i = 0; i < world.agents.size(); i++) {
      AgentBrain.update(world.agents.get(i), world.station.market, dt);
    }
  }

  static tick(market) {
    if (!market) return;
    for (const commodity of COMMODITIES) {
      const stock = market.stockOf(commodity);
      const target = market.targetOf(commodity);
      const delta = market.productionOf(commodity) - market.consumptionOf(commodity);
      const reversion = Math.round((target - stock) * REVERSION);
      const max = target * MAX_STOCK_FACTOR;
      market.setStock(commodity, Math.max(0, Math.min(stock + delta + reversion, max)));
    }
  }
}
