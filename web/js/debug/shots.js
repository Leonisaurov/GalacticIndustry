// Escenarios de paridad visual (T35): cada entrada construye, de forma
// determinista, la pantalla que se quiere fotografiar para compararla con
// las referencias del APK (web/test/reference/*.png).
// Se activan con ?shot=<nombre>; el bucle principal no arranca.
// Uso: chromium --headless=new --screenshot=NAME.png "http://127.0.0.1:8317/index.html?shot=NAME"
import { PART } from "../core/ShipConstants.js";
import { COMMODITY } from "../core/Commodity.js";
import { MODULE_DEF } from "../core/ModuleDef.js";
import { ShipModuleDef } from "../core/ShipModuleDef.js";

function freeShipAndStart(app) {
  // Siempre vía arranque normal (starter flow): concede 1200 CR la primera vez.
  app.startRun();
  // Compra determinista de la nave más barata para los escenarios de vuelo.
  const market = app.session.shipMarket;
  let idx = 0;
  for (let i = 1; i < market.size(); i++) {
    if (market.offer(i).spec.price < market.offer(idx).spec.price) idx = i;
  }
  const offer = market.offer(idx);
  const fuel = Math.min(60, Math.floor(offer.spec.fuelCapacity));
  app.purchaseShip(offer, fuel, []);
  app.state = 1; // PLAYING
}

export const SHOTS = {
  menu(app) {},

  intro(app) {
    app.state = 14;
    app.intro.enter();
    app.layout();
  },

  play(app) {
    freeShipAndStart(app);
    app.state = 1;
  },

  play_thrust(app) {
    freeShipAndStart(app);
    app.state = 1;
    app.gameInput.thrustLevel = 0.75;
  },

  pause(app) {
    freeShipAndStart(app);
    app.state = 2;
  },

  over(app) {
    freeShipAndStart(app);
    app.deathTimer = 2.0;
    app.state = 4;
  },

  station(app) {
    freeShipAndStart(app);
    const ship = app.world.ship;
    ship.part[PART.HULL] = 48;
    ship.part[PART.WING_RIGHT] = 0;
    ship.cargo.addExact(COMMODITY.SILICATO, 40);
    app.world.dockedAtPlayer = false;
    ship.docked = true;
    app.state = 6;
    app.stationScreen.enter();
    app.layout();
  },

  market(app) {
    freeShipAndStart(app);
    app.state = 7;
    app.marketScreen.enter();
    app.layout();
  },

  map(app) {
    freeShipAndStart(app);
    app.state = 8;
    app.mapScreen.enter();
    app.layout();
  },

  radar(app) {
    freeShipAndStart(app);
    // instalar RADAR para que la pantalla esté disponible
    const def = ShipModuleDef.byId("RADAR");
    if (def) {
      const slot = app.upgrades.loadout.freeCompatibleSlot(def, app.upgrades.shipClass());
      if (slot >= 0) app.upgrades.loadout.installModule(slot, def.id);
    }
    app.state = 10;
    app.radarScreen.enter();
    app.layout();
  },

  equipment(app) {
    freeShipAndStart(app);
    app.state = 12;
    app.equipmentScreen.enter();
    app.layout();
  },

  dealer(app) {
    // El concesionario aparece tras el starter flow: genera el mercado de naves.
    app.session.beginStarterFlow(true);
    app.state = 13;
    app.dealerScreen.enter();
    app.layout();
  },

  local_map(app) {
    freeShipAndStart(app);
    app.state = 11;
    app.localMapScreen.enter();
    app.layout();
  },

  interior(app) {
    // estación personal con ALMACEN + TALLER construidos: NUCLEO + 2 salas
    app.session.beginStarterFlow(true); // concede 1200 CR la primera vez
    const session = app.session;
    const ship = session.sector.ship;
    ship.cargo.setCapacity(500);
    ship.cargo.addExact(COMMODITY.HIERRO, 60);
    ship.cargo.addExact(COMMODITY.COBRE, 40);
    ship.cargo.addExact(COMMODITY.SILICATO, 60);
    ship.cargo.addExact(COMMODITY.TITANIO, 30);
    session.playerStation.place(-800, 600, "sol-prime");
    session.playerStation.build(0, MODULE_DEF.STORAGE, app.upgrades, ship.cargo);
    session.playerStation.build(1, MODULE_DEF.REPAIR, app.upgrades, ship.cargo);
    app.state = 9;
    app.enterInterior();
  },

  management(app) {
    app.session.beginStarterFlow(true); // concede 1200 CR la primera vez
    const session = app.session;
    const ship = session.sector.ship;
    ship.cargo.setCapacity(500);
    ship.cargo.addExact(COMMODITY.HIERRO, 80);
    ship.cargo.addExact(COMMODITY.COBRE, 40);
    session.playerStation.place(-800, 600, "sol-prime");
    session.playerStation.build(0, MODULE_DEF.STORAGE, app.upgrades, ship.cargo);
    app.world.dockedAtPlayer = true;
    app.world.ship.docked = true;
    app.state = 6; // DOCKED
    app.managementScreen.enter();
    app.layout();
  },
};
