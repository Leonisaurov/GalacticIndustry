// Mercado de una estación (Market): stock/objetivo por mineral y precios.
import { COMMODITIES } from "./Commodity.js";
import { PriceModel, DEFAULT_SPREAD } from "./PriceModel.js";

export const DEFAULT_MARKET_TARGET = 100;

export class Market {
  static DEFAULT_TARGET = DEFAULT_MARKET_TARGET;

  constructor(targets = null, initialFraction = 1) {
    const fraction = Math.max(0, initialFraction);
    this._stock = new Map();
    this._target = new Map();
    this._production = new Map();
    this._consumption = new Map();
    this._spread = DEFAULT_SPREAD;
    for (const commodity of COMMODITIES) {
      const targetValue = targets == null ? DEFAULT_MARKET_TARGET
        : Math.max(1, targets.get?.(commodity) ?? targets[commodity.name] ?? DEFAULT_MARKET_TARGET);
      this._target.set(commodity, targetValue);
      this._stock.set(commodity, Math.max(0, Math.round(targetValue * fraction)));
      this._production.set(commodity, 0);
      this._consumption.set(commodity, 0);
    }
  }

  stockOf(c) { return this._stock.get(c) ?? 0; }
  targetOf(c) { return this._target.get(c) ?? DEFAULT_MARKET_TARGET; }
  setStock(c, value) { if (c) this._stock.set(c, Math.max(0, value | 0)); }
  setTarget(c, value) { if (c) this._target.set(c, Math.max(1, value | 0)); }

  productionOf(c) { return this._production.get(c) ?? 0; }
  consumptionOf(c) { return this._consumption.get(c) ?? 0; }
  setProduction(c, value) { if (c) this._production.set(c, Math.max(0, value | 0)); }
  setConsumption(c, value) { if (c) this._consumption.set(c, Math.max(0, value | 0)); }

  /** Suma (o resta) stock; nunca baja de cero. Devuelve el stock resultante. */
  addStock(c, delta) {
    const next = Math.max(0, this.stockOf(c) + delta);
    this.setStock(c, next);
    return next;
  }

  // Alias Java (mismas funciones del Market Android)
  stock(c) { return this.stockOf(c); }
  target(c) { return this.targetOf(c); }
  production(c) { return this.productionOf(c); }
  consumption(c) { return this.consumptionOf(c); }
  spread() { return this.spreadValue(); }

  spreadValue() { return this._spread; }
  setSpread(spread) { this._spread = Math.max(0, Math.min(0.5, spread)); }

  buyPrice(c) { return PriceModel.buyPrice(c.basePrice, this.stockOf(c), this.targetOf(c), this._spread); }
  sellPrice(c) { return PriceModel.sellPrice(c.basePrice, this.stockOf(c), this.targetOf(c), this._spread); }
  midPrice(c) { return PriceModel.midPrice(c.basePrice, this.stockOf(c), this.targetOf(c)); }

  /** Un agente vende units al mercado (misma fórmula que Java). */
  sellTo(agent, c, units) {
    if (!agent || !c || units <= 0 || agent.cargo.amount(c) < units) return 0;
    const total = Math.max(1, Math.round(this.sellPrice(c) * units));
    agent.cargo.removeExact(c, units);
    this.addStock(c, units);
    agent.credits += total;
    return total;
  }

  /** Un agente compra units al mercado (misma fórmula que Java). */
  buyTo(agent, c, units) {
    if (!agent || !c || units <= 0 || this.stockOf(c) < units || !agent.cargo.canAdd(c, units)) return 0;
    const total = Math.max(1, Math.round(this.buyPrice(c) * units));
    if (agent.credits < total) return 0;
    agent.credits -= total;
    this.addStock(c, -units);
    agent.cargo.addExact(c, units);
    return total;
  }
}
