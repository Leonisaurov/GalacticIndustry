// Mercado de naves (ShipMarket): chatarra, usadas y nuevas, determinista por semilla.
import { Random } from "../gdx/Random.js";
import { SHIP_CLASS } from "./ShipClassDef.js";
import { SHIP_MODULE } from "./ShipModuleDef.js";
import { ShipSpec, SHIP_CATEGORY } from "./ShipSpec.js";
import { ShipOffer } from "./ShipOffer.js";

const wrap64 = (x) => {
  let h = x & 0xffffffffffffffffn;
  if (h >= 1n << 63n) h -= 1n << 64n;
  return h;
};

export class ShipMarket {
  static SCRAP_COUNT = 2;
  static USED_COUNT = 2;
  static NEW_COUNT = 2;

  constructor(seed = 0x5A17C0DE) {
    this.seed = BigInt(seed);
    this.refresh = 0;
    this.offers = [];
    this._generate();
  }

  offer(index) {
    return index >= 0 && index < this.offers.length ? this.offers[index] : null;
  }

  size() { return this.offers.length; }
  get sizeCount() { return this.offers.length; }

  cheapest() {
    let best = null;
    for (const offer of this.offers) {
      if (best == null || offer.spec.price < best.spec.price) best = offer;
    }
    return best;
  }

  /** Regenera el mercado con la misma semilla y una variación estable. */
  regenerate() {
    this.refresh++;
    this._generate();
  }

  _generate() {
    this.offers = [];
    const rnd = new Random(wrap64(this.seed + BigInt(this.refresh) * 7919n));
    this._addScrap(rnd, 0);
    this._addScrap(rnd, 1);
    this._addUsed(rnd, 0);
    this._addUsed(rnd, 1);
    this._addNew(rnd, 0);
    this._addNew(rnd, 1);
  }

  _addScrap(rnd, index) {
    const classes = [SHIP_CLASS.MINER, SHIP_CLASS.HAULER];
    const shipClass = classes[index % classes.length];
    const hull = (90 + 25 * rnd.nextFloat()) * shipClass.hullMultiplier;
    const integrity = 0.32 + 0.28 * rnd.nextFloat();
    const fuel = (105 + 35 * rnd.nextFloat()) * shipClass.fuelMultiplier;
    const efficiency = 1.10 + 0.25 * rnd.nextFloat();
    const mass = 1.02 + 0.18 * rnd.nextFloat();
    const cargo = (80 + 25 * rnd.nextFloat()) * shipClass.cargoMultiplier;
    const price = 240 + rnd.nextInt(150);
    const modules = index === 0 ? [SHIP_MODULE.TOOLS.id] : [];
    this.offers.push(new ShipOffer(new ShipSpec(
      "scrap-" + index, "CHATARRA " + shipClass.displayName, SHIP_CATEGORY.SCRAP,
      shipClass, hull, integrity, fuel, efficiency, mass, cargo, modules, price,
      "Casco gastado; requiere reparaciones antes de una expedition larga.")));
  }

  _addUsed(rnd, index) {
    const classes = [SHIP_CLASS.MINER, SHIP_CLASS.EXPLORER];
    const shipClass = classes[index % classes.length];
    const hull = (120 + 35 * rnd.nextFloat()) * shipClass.hullMultiplier;
    const integrity = 0.62 + 0.28 * rnd.nextFloat();
    const fuel = (140 + 45 * rnd.nextFloat()) * shipClass.fuelMultiplier;
    const efficiency = 0.95 + 0.22 * rnd.nextFloat();
    const mass = 0.95 + 0.18 * rnd.nextFloat();
    const cargo = (100 + 30 * rnd.nextFloat()) * shipClass.cargoMultiplier;
    const price = 480 + rnd.nextInt(230);
    const modules = index === 0
      ? [SHIP_MODULE.AUTOPILOT.id]
      : [SHIP_MODULE.MINING.id, SHIP_MODULE.TOOLS.id];
    this.offers.push(new ShipOffer(new ShipSpec(
      "used-" + index, "USADA " + shipClass.displayName, SHIP_CATEGORY.USED,
      shipClass, hull, integrity, fuel, efficiency, mass, cargo, modules, price,
      "Revision reciente; estado y desgaste visibles en la ficha.")));
  }

  _addNew(rnd, index) {
    const classes = [SHIP_CLASS.MINER, SHIP_CLASS.EXPLORER];
    const shipClass = classes[index % classes.length];
    const hull = 200 * shipClass.hullMultiplier;
    const fuel = (190 + 30 * rnd.nextFloat()) * shipClass.fuelMultiplier;
    const efficiency = 0.86 + 0.10 * rnd.nextFloat();
    const mass = 0.92 + 0.10 * rnd.nextFloat();
    const cargo = 125 * shipClass.cargoMultiplier;
    const price = 860 + rnd.nextInt(220);
    const modules = index === 0
      ? [SHIP_MODULE.AUTOPILOT.id, SHIP_MODULE.MINING.id]
      : [SHIP_MODULE.AUTOPILOT.id, SHIP_MODULE.TOOLS.id, SHIP_MODULE.DOCKING_AUTOPILOT.id];
    this.offers.push(new ShipOffer(new ShipSpec(
      "new-" + index, "PAQUETE " + shipClass.displayName, SHIP_CATEGORY.NEW,
      shipClass, hull, 1, fuel, efficiency, mass, cargo, modules, price,
      "Configuracion de comerciante lista para volar; precio con montaje.")));
  }
}
