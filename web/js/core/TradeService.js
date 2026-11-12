// Transacciones del jugador con el mercado (TradeService).

export class Trade {
  constructor(bought, commodity, amount, unitPrice, total) {
    this.bought = bought;
    this.commodity = commodity;
    this.amount = amount;
    this.unitPrice = unitPrice;
    this.total = total;
  }

  toJson() {
    const side = this.bought ? "buy" : "sell";
    return `{"event":"trade","side":"${side}","commodity":"${this.commodity.name}","amount":${this.amount},"unitPrice":${this.unitPrice.toFixed(2)},"total":${this.total}}`;
  }
}

export const TradeResult = Object.freeze({
  ok: (trade) => ({ ok: true, trade, error: null }),
  error: (message) => ({ ok: false, trade: null, error: message }),
});

export const TradeService = {
  /** Atajo por mundo: usa station.market y world.ship.cargo. */
  buyWorld(world, upgrades, commodity, amount, listener = null) {
    if (world == null) return TradeResult.error("Cantidad invalida");
    return TradeService.buy(world.station.market, upgrades, world.ship.cargo,
      commodity, amount, listener);
  },

  sellWorld(world, upgrades, commodity, amount, listener = null) {
    if (world == null) return TradeResult.error("Cantidad invalida");
    return TradeService.sell(world.station.market, upgrades, world.ship.cargo,
      commodity, amount, listener);
  },

  buy(market, upgrades, cargo, commodity, amount, listener = null) {
    if (!market || !upgrades || !cargo || !commodity || amount <= 0) {
      return TradeResult.error("Cantidad invalida");
    }
    if (amount > market.stockOf(commodity)) {
      return TradeResult.error("Sin stock");
    }
    if (!cargo.canAdd(commodity, amount)) {
      return TradeResult.error("Sin espacio en bodega");
    }
    const unit = market.buyPrice(commodity);
    const total = Math.max(1, Math.round(unit * amount));
    if (!upgrades.spendCoins(total)) {
      return TradeResult.error("Sin creditos");
    }
    cargo.addExact(commodity, amount);
    market.addStock(commodity, -amount);
    const trade = new Trade(true, commodity, amount, unit, total);
    if (listener != null) listener.onTrade(trade);
    return TradeResult.ok(trade);
  },

  sell(market, upgrades, cargo, commodity, amount, listener = null) {
    if (!market || !upgrades || !cargo || !commodity || amount <= 0) {
      return TradeResult.error("Cantidad invalida");
    }
    if (cargo.amount(commodity) < amount) {
      return TradeResult.error("Sin carga suficiente");
    }
    const unit = market.sellPrice(commodity);
    const total = Math.max(1, Math.round(unit * amount));
    cargo.removeExact(commodity, amount);
    market.addStock(commodity, amount);
    upgrades.addCoins(total);
    const trade = new Trade(false, commodity, amount, unit, total);
    if (listener != null) listener.onTrade(trade);
    return TradeResult.ok(trade);
  },
};
