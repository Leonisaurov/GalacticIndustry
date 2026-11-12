// Modo rico pero mortal (?richman=1, solo depuración):
// partida de scratchpad — el juego reparte dinero EN CANTIDAD suficiente y la
// bodega va llena para revisar compra/venta/instalación sin tocar el
// guardado real. El casco, las alas y el O2 NO se tocan: sigue siendo letal.
// El guardado va a MemoryStorage (nada se escribe en localStorage).
import { COMMODITIES } from "../core/Commodity.js";

export function applyRichman(app) {
  // Arranque idéntico al starter flow real (crédito inicial del concesionario).
  app.startRun();

  // Compra determinista de la nave más barata (igual que los escenarios ?shot).
  const market = app.session.shipMarket;
  if (market != null && market.size() > 0) {
    let idx = 0;
    for (let i = 1; i < market.size(); i++) {
      if (market.offer(i).spec.price < market.offer(idx).spec.price) idx = i;
    }
    const offer = market.offer(idx);
    const fuel = Math.min(60, Math.floor(offer.spec.fuelCapacity));
    app.purchaseShip(offer, fuel, []);
  }

  // Dinero suficiente para comprar/vender/instalar sin límite práctico.
  app.upgrades.setCoins(999999999);

  // Bodega llena, repartida por masa: cada mineral ocupa una fracción
  // equitativa de la capacidad (para poder vender cualquier cosa).
  const cargo = app.world.ship.cargo;
  if (cargo != null) {
    const perCommodity = (cargo.freeMass() * 0.55) / COMMODITIES.length;
    for (const c of COMMODITIES) {
      cargo.add(c, Math.floor(perCommodity / c.massPerUnit));
    }
  }
  app.world.ship.fuel = app.world.ship.maxFuel;

  app.state = 1; // PLAYING
  app.layout();
}
