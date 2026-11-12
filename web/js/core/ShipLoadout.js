// Loadout activo: niveles de mejora y ranuras genéricas de módulos (ShipLoadout).
// Upgrades (fachada de tienda, T10) implementará el Store sobre localStorage.
import { ShipModuleDef } from "./ShipModuleDef.js";
import { ShipSlotDef } from "./ShipSlotDef.js";

export const MOTOR = 0, DEPOSITO = 1, CANON = 2, BLINDAJE = 3,
             GASOLINA = 4, BODEGA = 5, LASER = 6, TRACTOR = 7;
export const COUNT = 8;
export const MAX_LEVEL = 5;
export const MODULE_SLOTS = 4;
export const AUTOPILOT_MODULE = "autopilot";

export class ShipLoadout {
  static MOTOR = MOTOR;
  static DEPOSITO = DEPOSITO;
  static CANON = CANON;
  static BLINDAJE = BLINDAJE;
  static GASOLINA = GASOLINA;
  static BODEGA = BODEGA;
  static LASER = LASER;
  static TRACTOR = TRACTOR;
  static COUNT = COUNT;
  static MAX_LEVEL = MAX_LEVEL;
  static MODULE_SLOTS = MODULE_SLOTS;
  static AUTOPILOT_MODULE = AUTOPILOT_MODULE;

  /** store: { getInteger(key), putInteger(key, v), getString(key), putString(key, v) } */
  constructor(store) {
    if (!store) throw new Error("store nulo");
    this.store = store;
    this.levels = new Array(COUNT).fill(0);
    this.modules = new Array(MODULE_SLOTS).fill(null);
    this.load();
  }

  load() {
    for (let i = 0; i < COUNT; i++) {
      this.levels[i] = clamp(this.store.getInteger("lvl" + i) ?? 0, 0, MAX_LEVEL);
    }
    for (let i = 0; i < MODULE_SLOTS; i++) {
      this.modules[i] = normalize(this.store.getString("mod" + i));
    }
  }

  level(index) { return validIndex(index) ? this.levels[index] : 0; }

  canUpgrade(index) { return validIndex(index) && this.levels[index] < MAX_LEVEL; }

  upgrade(index) {
    if (!this.canUpgrade(index)) return false;
    this.setLevel(index, this.levels[index] + 1);
    return true;
  }

  setLevel(index, value) {
    if (!validIndex(index)) return;
    this.levels[index] = clamp(value, 0, MAX_LEVEL);
    this.store.putInteger("lvl" + index, this.levels[index]);
  }

  moduleSlots() { return MODULE_SLOTS; }
  module(slot) { return slot >= 0 && slot < MODULE_SLOTS ? this.modules[slot] : null; }

  installModule(slot, id) {
    if (slot < 0 || slot >= MODULE_SLOTS || !id) return false;
    this.modules[slot] = id;
    this.store.putString("mod" + slot, id);
    return true;
  }

  removeModule(slot) {
    if (slot < 0 || slot >= MODULE_SLOTS) return false;
    this.modules[slot] = null;
    this.store.putString("mod" + slot, null);
    return true;
  }

  hasModule(id) { return this.slotOf(id) >= 0; }

  slotOf(id) {
    if (!id) return -1;
    for (let i = 0; i < MODULE_SLOTS; i++) {
      if (this.modules[i] === id) return i;
    }
    return -1;
  }

  hasAutopilot() { return this.hasModule(AUTOPILOT_MODULE); }
  hasDockingAutopilot() { return this.hasModule(ShipModuleDef.byId("DOCKING_AUTOPILOT").id); }
  hasNavigation() { return this.hasModule(ShipModuleDef.byId("NAVIGATION").id); }
  hasRadar() { return this.hasModule(ShipModuleDef.byId("RADAR").id); }

  /** Módulo instalado en una ranura, o null. */
  moduleDef(slot) { return ShipModuleDef.byId(this.module(slot)); }

  /** Compatibilidad de una ranura con un módulo para una clase de nave. */
  canInstall(slot, module, shipClass) {
    if (slot < 0 || slot >= MODULE_SLOTS || module == null) return false;
    const def = ShipSlotDef.slotFor(shipClass, slot);
    return def != null && def.accepts(module);
  }

  /** Primera ranura libre compatible, o -1. */
  freeCompatibleSlot(module, shipClass) {
    if (module == null) return -1;
    for (let i = 0; i < MODULE_SLOTS; i++) {
      if (this.modules[i] == null && this.canInstall(i, module, shipClass)) return i;
    }
    return -1;
  }

  /** Instalación con compatibilidad. */
  installModuleChecked(slot, module, shipClass) {
    if (!this.canInstall(slot, module, shipClass) || this.modules[slot] != null) return false;
    return this.installModule(slot, module.id);
  }

  installedModules() {
    let count = 0;
    for (let i = 0; i < MODULE_SLOTS; i++) if (this.modules[i] != null) count++;
    return count;
  }
}

function validIndex(index) { return index >= 0 && index < COUNT; }
function normalize(value) { return value == null || value === "" ? null : value; }
function clamp(value, min, max) { return value < min ? min : value > max ? max : value; }
