// Ranuras visuales y de compatibilidad de módulos (ShipSlotDef).
import { SHIP_CLASS } from "./ShipClassDef.js";

export const MOUNT = Object.freeze({
  NAV: "NAV", SENSOR: "SENSOR", MINING: "MINING",
  PROPULSION: "PROPULSION", UTILITY: "UTILITY", UNIVERSAL: "UNIVERSAL",
});

export class ShipSlotDef {
  constructor(index, mount, localX, localY, label) {
    this.index = index;
    this.id = "slot-" + index;
    this.mount = mount ?? MOUNT.UNIVERSAL;
    this.localX = localX;
    this.localY = localY;
    this.label = label;
  }

  static acceptsMount(slotMount, moduleMount) {
    if (moduleMount == null) return false;
    return slotMount === MOUNT.UNIVERSAL || moduleMount === MOUNT.UNIVERSAL
      || slotMount === moduleMount
      || (slotMount === MOUNT.SENSOR && moduleMount === MOUNT.NAV)
      || (slotMount === MOUNT.NAV && moduleMount === MOUNT.SENSOR);
  }

  accepts(module) {
    return module != null && ShipSlotDef.acceptsMount(this.mount, module.mountType);
  }

  static forClass(shipClass) {
    if (shipClass === SHIP_CLASS.EXPLORER) return SHIP_SLOTS.EXPLORER;
    if (shipClass === SHIP_CLASS.HAULER) return SHIP_SLOTS.HAULER;
    return SHIP_SLOTS.MINER;
  }

  static slotFor(shipClass, index) {
    const slots = ShipSlotDef.forClass(shipClass);
    return index >= 0 && index < slots.length ? slots[index] : null;
  }
}

export const SHIP_SLOTS = Object.freeze({
  MINER: Object.freeze([
    new ShipSlotDef(0, MOUNT.NAV, 0.18, 0.02, "NAV"),
    new ShipSlotDef(1, MOUNT.MINING, 0.30, 0.30, "MIN"),
    new ShipSlotDef(2, MOUNT.PROPULSION, -0.34, 0.00, "PROP"),
    new ShipSlotDef(3, MOUNT.UNIVERSAL, 0.10, -0.30, "UTIL"),
  ]),
  EXPLORER: Object.freeze([
    new ShipSlotDef(0, MOUNT.NAV, 0.20, 0.00, "NAV"),
    new ShipSlotDef(1, MOUNT.SENSOR, 0.34, 0.16, "SENSOR"),
    new ShipSlotDef(2, MOUNT.PROPULSION, -0.34, 0.00, "PROP"),
    new ShipSlotDef(3, MOUNT.UTILITY, 0.08, -0.28, "UTIL"),
  ]),
  HAULER: Object.freeze([
    new ShipSlotDef(0, MOUNT.NAV, 0.14, 0.00, "NAV"),
    new ShipSlotDef(1, MOUNT.UTILITY, 0.30, 0.30, "UTIL"),
    new ShipSlotDef(2, MOUNT.PROPULSION, -0.34, 0.00, "PROP"),
    new ShipSlotDef(3, MOUNT.UTILITY, 0.10, -0.30, "CARGA"),
  ]),
});
