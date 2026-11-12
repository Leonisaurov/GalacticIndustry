// Ficha real de una nave del mercado (ShipSpec).
import { PART_COUNT, PART_MAX, PART } from "./ShipConstants.js";
import { SHIP_CLASS } from "./ShipClassDef.js";
import { ShipModuleDef } from "./ShipModuleDef.js";

export const SHIP_CATEGORY = Object.freeze({ SCRAP: "SCRAP", USED: "USED", NEW: "NEW" });

export class ShipSpec {
  constructor(id, label, category, shipClass, hull, componentIntegrity,
              fuelCapacity, efficiency, massFactor, cargoCapacity,
              modules, price, description) {
    this.id = id;
    this.label = label;
    this.category = category ?? SHIP_CATEGORY.USED;
    this.shipClass = shipClass ?? SHIP_CLASS.MINER;
    const maxHull = Math.max(20, hull);
    this.hull = maxHull;
    this.parts = new Array(PART_COUNT).fill(0);
    this.parts[PART.HULL] = maxHull;
    const integrity = Math.max(0, Math.min(1, componentIntegrity));
    for (let i = PART.ENGINE; i < PART_COUNT; i++) {
      this.parts[i] = Math.max(0, integrity * PART_MAX);
    }
    this.fuelCapacity = Math.max(40, fuelCapacity);
    this.efficiency = Math.max(0.6, efficiency);
    this.massFactor = Math.max(0.7, massFactor);
    this.cargoCapacity = Math.max(40, cargoCapacity);
    this.modules = modules ?? [];
    this.price = Math.max(0, Math.round(price));
    this.description = description ?? "";
  }

  moduleCount() { return this.modules.length; }

  hasModule(def) {
    if (!def) return false;
    return this.modules.includes(def.id);
  }

  categoryLabel() {
    switch (this.category) {
      case SHIP_CATEGORY.SCRAP: return "CHATARRA";
      case SHIP_CATEGORY.NEW: return "NUEVA";
      default: return "USADA";
    }
  }

  conditionLabel() {
    const f = this.hull / Math.max(1, this.shipClass.hullMultiplier * 225);
    const pct = Math.round(Math.max(0, Math.min(1, f)) * 100);
    return pct + "%";
  }

  /** Aplica la ficha a la nave real después de la compra. */
  applyTo(ship, upgrades) {
    if (!ship || !upgrades) return;
    upgrades.setShipClass(this.shipClass);
    // Módulos incluidos: se instalan en una ranura compatible sin cobrar.
    for (const id of this.modules) {
      const def = ShipModuleDef.byId(id);
      if (!def || upgrades.hasShipModule(def)) continue;
      const slot = upgrades.shipLoadout().freeCompatibleSlot(def, this.shipClass);
      if (slot >= 0) upgrades.shipLoadout().installModuleChecked(slot, def, this.shipClass);
    }
    ship.reset(upgrades, ship.pos.x, ship.pos.y);
    ship.shipClass = this.shipClass;
    ship.maxHull = this.hull;
    for (let i = 0; i < PART_COUNT; i++) ship.part[i] = this.parts[i];
    ship.specFuelCapacity = this.fuelCapacity;
    ship.specFuelFactor = this.efficiency;
    ship.specMassFactor = this.massFactor;
    ship.shipCategory = this.category;
    ship.syncCustomization(upgrades.shipLoadout());
    ship.maxFuel = this.fuelCapacity;
    ship.fuel = Math.min(ship.fuel, this.fuelCapacity);
    ship.cargo.setCapacity(this.cargoCapacity);
    ship.syncLaser(upgrades);
    ship.syncTractor(upgrades);
  }
}
