// Previsualización de estadísticas de equipamiento (LoadoutPreview).
// Calcula el valor actual y el resultante tras instalar o retirar un
// módulo sin mutar el loadout real.
import { Sensors } from "./Sensors.js";
import { SHIP_MODULE } from "./ShipModuleDef.js";
import { ShipSlotDef } from "./ShipSlotDef.js";
import { ShipModuleDef } from "./ShipModuleDef.js";

export class LoadoutPreview {
  constructor(upgrades, module, installing, slot, error) {
    this.module = module;
    this.installing = installing;
    this.slot = slot;
    this.error = error == null ? "" : error;
    this.thrust = upgrades.thrust();
    this.maxSpeed = upgrades.maxSpeed();
    this.maxFuel = upgrades.maxFuel();
    this.hull = upgrades.hull();
    this.fuelUse = upgrades.fuelUse();
    this.cargo = upgrades.cargoCapacity();
    this.laserLevel = upgrades.laserLevel();
    this.tractorRange = upgrades.tractorRange();
    this.sensorRange = Sensors.range(upgrades);
    this.cost = installing && module != null ? module.creditCost : 0;
    this.thrustAfter = this.thrust * LoadoutPreview._factor(module, installing, ShipModuleDef.PROPULSION, 1.10);
    this.maxSpeedAfter = this.maxSpeed * LoadoutPreview._factor(module, installing, ShipModuleDef.PROPULSION, 1.08);
    this.maxFuelAfter = this.maxFuel;
    this.hullAfter = this.hull;
    this.fuelUseAfter = this.fuelUse;
    this.cargoAfter = this.cargo;
    const laserAfter = this.laserLevel
      + (module === ShipModuleDef.MINING ? (installing ? 1 : -1) : 0);
    this.laserLevelAfter = Math.max(0, laserAfter);
    this.tractorRangeAfter = this.tractorRange + (module === ShipModuleDef.TOOLS
      ? (installing ? 30 : -30) : 0);
    this.sensorRangeAfter = this.sensorRange * (module === ShipModuleDef.RADAR
      ? (installing ? 1 + Sensors.RADAR_BONUS
        : 1 / (1 + Sensors.RADAR_BONUS)) : 1);
  }

  static preview(upgrades, module, installing, slot, shipClass) {
    if (upgrades == null) return null;
    let error = "";
    if (module == null) {
      error = "ELIGE UN MODULO";
    } else if (installing) {
      const def = ShipSlotDef.slotFor(shipClass, slot);
      if (def == null || !def.accepts(module)) {
        error = "RANURA NO COMPATIBLE";
      } else if (upgrades.hasShipModule(module)) {
        error = "YA INSTALADO";
      } else if (upgrades.loadout.module(slot) != null) {
        error = "RANURA OCUPADA";
      } else if (upgrades.coins() < module.creditCost) {
        error = "SIN CREDITOS";
      }
    }
    return new LoadoutPreview(upgrades, module, installing, slot, error);
  }

  static _factor(module, installing, target, value) {
    if (module !== target) return 1;
    return installing ? value : 1 / value;
  }

  ok() { return this.error.length === 0; }

  effectLabel() {
    if (this.module == null) return "";
    switch (this.module) {
      case SHIP_MODULE.PROPULSION: return "EMPUJE Y VELOCIDAD +10%";
      case SHIP_MODULE.RADAR: return "ALCANCE DE SENSORES +70%";
      case SHIP_MODULE.MINING: return "LASER +1 NIVEL";
      case SHIP_MODULE.TOOLS: return "TRACTOR +30 u";
      case SHIP_MODULE.NAVIGATION: return "BRUJULA AVANZADA";
      case SHIP_MODULE.DOCKING_AUTOPILOT: return "ATRAQUE AUTOMATICO";
      case SHIP_MODULE.AUTOPILOT:
      default: return "SELECCION AUTOMATICA DE BLANCOS";
    }
  }
}
