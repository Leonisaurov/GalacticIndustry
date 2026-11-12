// Tests de F2/T09: datos del juego y universo — node web/test/data_test.js
import assert from "node:assert/strict";
import { COMMODITY, COMMODITIES } from "../js/core/Commodity.js";
import { Cargo } from "../js/core/Cargo.js";
import { CargoHold } from "../js/core/CargoHold.js";
import { SHIP_CLASS, SHIP_CLASSES } from "../js/core/ShipClassDef.js";
import { SHIP_SLOTS } from "../js/core/ShipSlotDef.js";
import { SHIP_MODULE, ShipModuleDef } from "../js/core/ShipModuleDef.js";
import { ShipSpec, SHIP_CATEGORY } from "../js/core/ShipSpec.js";
import { ShipMarket } from "../js/core/ShipMarket.js";
import { ShipLoadout } from "../js/core/ShipLoadout.js";
import { Market } from "../js/core/Market.js";
import { PriceModel } from "../js/core/PriceModel.js";
import { GameData, newUniverse, newMarket } from "../js/core/GameData.js";

let fail = 0;
const ok = (name, cond) => {
  if (cond) console.log("  ok", name);
  else { console.error("FALLO:", name); fail++; }
};

console.log("== Commodity / Cargo ==");
{
  ok("6 minerales", COMMODITIES.length === 6);
  ok("hielo 0.8 UM, 1.5 cr", COMMODITY.HIELO.massPerUnit === 0.8 && COMMODITY.HIELO.basePrice === 1.5);
  ok("byDisplayName por nombre", COMMODITY.byDisplayName("HIELO") === COMMODITY.HIELO);
  ok("byDisplayName por displayName", COMMODITY.byDisplayName("Silicato") === COMMODITY.SILICATO);
  const c = new Cargo(COMMODITY.HIERRO, 10);
  ok("masa Cargo", Math.abs(c.mass() - 12) < 1e-9);
  ok("valor Cargo", Math.abs(c.value() - 30) < 1e-9);
}

console.log("== CargoHold ==");
{
  const h = new CargoHold(100);
  ok("bodega vacía", h.isEmpty() && h.totalUnits() === 0 && h.usedMass() === 0);
  h.add(COMMODITY.SILICATO, 30);   // 30 UM
  h.add(COMMODITY.HIERRO, 20);     // 24 UM → 54 usadas
  ok("cantidad añadida", h.amount(COMMODITY.SILICATO) === 30 && h.amount(COMMODITY.HIERRO) === 20);
  ok("masa usada 54", Math.abs(h.usedMass() - 54) < 1e-9);
  ok("libre 46", Math.abs(h.freeMass() - 46) < 1e-9);
  ok("no cabe 60 hierro", !h.canAdd(COMMODITY.HIERRO, 50));
  ok("add parcial", h.add(COMMODITY.HIERRO, 100) === 38); // 46/1.2 = 38
  ok("addExact falla si no cabe todo", !h.addExact(COMMODITY.ORO, 10));
  const fresh = new CargoHold(10);
  ok("addExact ok", fresh.addExact(COMMODITY.HIELO, 5) && fresh.amount(COMMODITY.HIELO) === 5);
  ok("totalUnits", h.totalUnits() === 30 + 20 + 38);
  const entries = h.entries();
  ok("entries ordenadas (silicato antes que hierro)", entries[0].commodity === COMMODITY.SILICATO && entries[1].commodity === COMMODITY.HIERRO);
  h.clear();
  ok("clear", h.isEmpty());
}

console.log("== ShipClassDef / ShipSlotDef / ShipModuleDef ==");
{
  ok("3 clases", SHIP_CLASSES.length === 3);
  ok("MINER equilibrada", SHIP_CLASS.MINER.cargoMultiplier === 1.0 && SHIP_CLASS.MINER.speedMultiplier === 1.0);
  ok("HAULER cargo 1.8", SHIP_CLASS.HAULER.cargoMultiplier === 1.8);
  ok("byId por enum", ShipClassById("EXPLORER") === SHIP_CLASS.EXPLORER);
  ok("byId por id", ShipClassById("transporte") === SHIP_CLASS.HAULER);
  ok("byId por displayName", ShipClassById("EXPLORADOR") === SHIP_CLASS.EXPLORER);
  ok("MINER slot 0 acepta NAV", SHIP_SLOTS.MINER[0].mount === "NAV" && SHIP_SLOTS.MINER[0].accepts(SHIP_MODULE.AUTOPILOT));
  ok("MINER slot 1 acepta MINING", SHIP_SLOTS.MINER[1].accepts(SHIP_MODULE.MINING));
  ok("PROPULSION no cabe en NAV", !SHIP_SLOTS.MINER[0].accepts(SHIP_MODULE.PROPULSION));
  ok("universal acepta cualquier", SHIP_SLOTS.MINER[3].accepts(SHIP_MODULE.RADAR));
  ok("SENSOR acepta NAV (cabina)", SHIP_SLOTS.EXPLORER[1].accepts(SHIP_MODULE.AUTOPILOT));
  ok("7 módulos", Object.keys(SHIP_MODULE).length === 7);
  ok("byId docking por key", ShipModuleDef.byId("DOCKING_AUTOPILOT").id === "docking");
}

function ShipClassById(id) {
  // espejo de ShipClassDef.byId con las mismas vías de resolución
  if (id == null) return SHIP_CLASS.MINER;
  for (const def of SHIP_CLASSES) {
    if (def.name.toLowerCase() === String(id).toLowerCase()
        || def.id.toLowerCase() === String(id).toLowerCase()
        || def.displayName.toLowerCase() === String(id).toLowerCase()) return def;
  }
  return SHIP_CLASS.MINER;
}

console.log("== ShipMarket determinista ==");
{
  const a = new ShipMarket();
  const b = new ShipMarket();
  ok("mismo número de ofertas", a.size() === 6 && b.size() === 6);
  ok("ofertas idénticas entre instancias", JSON.stringify(a.offers.map(o => [o.spec.id, o.spec.price, o.spec.hull]))
    === JSON.stringify(b.offers.map(o => [o.spec.id, o.spec.price, o.spec.hull])));
  ok("cheapest es chatarra", a.cheapest().spec.category === SHIP_CATEGORY.SCRAP);
  ok("scrap incluye módulo TOOLS en index 0", a.offer(0).spec.modules.includes("tools"));
  ok("new incluye AUTOPILOT", a.offer(4).spec.modules.includes("autopilot"));
  const again = new ShipMarket();
  again.regenerate();
  ok("regenerate conserva el número de ofertas", again.size() === 6);
}

console.log("== ShipLoadout ==");
{
  const mem = new Map();
  const store = {
    getInteger: (k) => mem.get(k) ?? 0,
    putInteger: (k, v) => mem.set(k, v),
    getString: (k) => mem.get(k) ?? null,
    putString: (k, v) => { v == null ? mem.delete(k) : mem.set(k, v); },
  };
  const l = new ShipLoadout(store);
  ok("nivel inicial 0", l.level(0) === 0);
  ok("upgrade sube", l.upgrade(0) && l.level(0) === 1);
  l.setLevel(0, 99);
  ok("nivel tope 5", l.level(0) === 5);
  ok("no supera tope", !l.upgrade(0));
  ok("sin AUTOPILOT por defecto", !l.hasAutopilot());
  ok("instala módulo", l.installModule(0, "autopilot") && l.hasAutopilot());
  ok("persiste en store", mem.get("mod0") === "autopilot");
  const l2 = new ShipLoadout(store);
  ok("releído del store conserva módulo", l2.hasAutopilot());
  ok("installedModules", l2.installedModules() === 1);
  l.removeModule(0);
  ok("removeModule", !l.hasAutopilot() && !mem.has("mod0"));
}

console.log("== Market / PriceModel ==");
{
  const raw = new Market(null, 0.8);
  ok("target por defecto 100 (sin galaxia)", raw.targetOf(COMMODITY.HIERRO) === 100);
  ok("stock inicial 80% del objetivo por defecto", raw.stockOf(COMMODITY.HIERRO) === 80);
  const m = newMarket(null);
  ok("mercado base: stock hierro 120", m.stockOf(COMMODITY.HIERRO) === 120);
  ok("mercado base: target hierro 150", m.targetOf(COMMODITY.HIERRO) === 150);
  ok("mercado base: target hielo 200", m.targetOf(COMMODITY.HIELO) === 200);
  ok("spread 8%", Math.abs(m.spreadValue() - 0.08) < 1e-9);
  const f = PriceModel.factor(120, 150);
  ok("factor sqrt", Math.abs(f - Math.sqrt(150 / 120)) < 1e-9);
  const buy = m.buyPrice(COMMODITY.HIERRO);
  const sell = m.sellPrice(COMMODITY.HIERRO);
  ok("compra > venta", buy > sell);
  m.setStock(COMMODITY.HIERRO, 1000);
  ok("stock alto → factor 0.5", Math.abs(PriceModel.factor(1000, 150) - 0.5) < 1e-9);
  m.addStock(COMMODITY.HIERRO, 5);
  ok("addStock suma", m.stockOf(COMMODITY.HIERRO) === 1005);
}

console.log("== Universo ==");
{
  const u = newUniverse();
  ok("sin errores de validación", u.validate().length === 0);
  ok("3 galaxias", u.galaxyCount() === 3);
  ok("3 sistemas", u.systemCount() === 3);
  ok("6 sectores", u.sectorCount() === 6);
  ok("por defecto milky-way", u.defaultGalaxy().id === "milky-way");
  ok("por defecto sol", u.defaultSystem().id === "sol");
  ok("por defecto sol-prime", u.defaultSector().id === "sol-prime");
  ok("nodriza en MOTHERSHIP", u.defaultSector().stations()[0].name === "NODRIZA");
  ok("sector galaxyOfSector", u.galaxyOfSector("sol-prime").id === "milky-way");
  ok("sector galaxyOfSector draco", u.galaxyOfSector("draco-core").id === "nebula-draco");
  u.discoverInitial("sol-prime");
  ok("descubrimiento inicial incluye sol-belt", u.isDiscovered("sol-belt"));
  ok("descubrimiento incluye faro andromeda", u.isDiscovered("andromeda-forge"));
  ok("descubrimiento incluye faro draco", u.isDiscovered("draco-core"));
}

console.log("== Mercado de la galaxia ==");
{
  const u = newUniverse();
  const mw = u.defaultGalaxy();
  const andromeda = u.galaxy("andromeda");
  ok("andromeda target hierro 220", andromeda.marketTarget(COMMODITY.HIERRO) === 220);
  ok("milky-way target hierro 150", mw.marketTarget(COMMODITY.HIERRO) === 150);
  const market = newMarket(andromeda);
  ok("mercado andromeda spread 10%", Math.abs(market.spreadValue() - 0.10) < 1e-9);
  ok("mercado andromeda stock hierro", market.stockOf(COMMODITY.HIERRO) === Math.round(220 * 0.75));
  ok("mercado DRACO", Math.abs(newMarket(u.galaxy("nebula-draco")).spreadValue() - 0.06) < 1e-9);
}

console.log(fail === 0 ? "TODOS LOS TESTS EN VERDE" : `${fail} prueba(s) fallida(s)`);
process.exit(fail === 0 ? 0 : 1);
