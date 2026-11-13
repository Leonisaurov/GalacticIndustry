// Modo rico pero mortal (?richman=1, solo depuración):
// partida de scratchpad desde el minuto 0 (MemoryStorage, nada se escribe en
// localStorage): pasas por intro → interior de la nodriza → concesionario
// como en una partida nueva, con dinero suficiente para revisar la compra y
// el mercado. La bodega se carga y el combustible se rellena en el momento de
// la compra. El casco, las alas y el O2 no se tocan: sigue siendo letal.
import { COMMODITIES } from "../core/Commodity.js";

/** Dinero (casi) infinito. Siempre queda dinero para cualquier compra. */
const RICH_COINS = 999999999;

export function applyRichman(app) {
  // Arranque idéntico al starter flow real (no se fuerza ningún estado).
  app.startRun();

  // Dinero infinito desde el minuto 0 (intro → concesionario).
  app.upgrades.setCoins(RICH_COINS);

  // Al comprar la primera nave se rellena la bodega (el 55 % de la
  // capacidad repartido por masa) y el depósito, y se restaura el dinero.
  const enrichShip = () => {
    const ship = app.world.ship;
    if (ship.cargo != null) {
      const perCommodity = (ship.cargo.capacity() * 0.55) / COMMODITIES.length;
      for (const c of COMMODITIES) {
        ship.cargo.add(c, Math.floor(perCommodity / c.massPerUnit));
      }
    }
    ship.fuel = ship.maxFuel;
    app.upgrades.setCoins(RICH_COINS);
  };

  const originalPurchase = app.purchaseShip.bind(app);
  app.purchaseShip = (offer, fuelUnits, extras) => {
    const ok = originalPurchase(offer, fuelUnits, extras);
    if (ok) enrichShip();
    return ok;
  };
}
