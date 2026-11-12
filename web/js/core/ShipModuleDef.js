// Catálogo de módulos de nave (ShipModuleDef).
import { MOUNT, ShipSlotDef } from "./ShipSlotDef.js";

const def = (id, displayName, description, creditCost, mountType) =>
  Object.freeze({ id, displayName, description, creditCost: Math.max(0, creditCost), mountType });

export const SHIP_MODULE = Object.freeze({
  AUTOPILOT:        def("autopilot", "AUTOPILOTO", "Elige blancos y vuela solo", 150, MOUNT.NAV),
  MINING:           def("mining", "MINERIA", "Laser mas potente", 180, MOUNT.MINING),
  RADAR:            def("radar", "RADAR", "Sensores y radar circular", 140, MOUNT.SENSOR),
  PROPULSION:       def("propulsion", "PROPULSION", "Mas empuje y velocidad", 200, MOUNT.PROPULSION),
  TOOLS:            def("tools", "HERRAMIENTAS", "Mayor alcance del tractor", 160, MOUNT.UTILITY),
  NAVIGATION:       def("navigation", "NAVEGACION", "Brujula avanzada y objetivos", 190, MOUNT.NAV),
  DOCKING_AUTOPILOT:def("docking", "ATRAQUE AUTO", "Aproxima, alinea y acopla", 220, MOUNT.NAV),
});

export const SHIP_MODULES = Object.freeze(Object.values(SHIP_MODULE));

export const ShipModuleDef = {
  AUTOPILOT: SHIP_MODULE.AUTOPILOT,
  MINING: SHIP_MODULE.MINING,
  RADAR: SHIP_MODULE.RADAR,
  PROPULSION: SHIP_MODULE.PROPULSION,
  TOOLS: SHIP_MODULE.TOOLS,
  NAVIGATION: SHIP_MODULE.NAVIGATION,
  DOCKING_AUTOPILOT: SHIP_MODULE.DOCKING_AUTOPILOT,

  values() { return SHIP_MODULES; },
  byId(id) {
    if (id == null) return null;
    for (const [key, d] of Object.entries(SHIP_MODULE)) {
      if (d.id.toLowerCase() === String(id).toLowerCase()
          || key.toLowerCase() === String(id).toLowerCase()) {
        return d;
      }
    }
    return null;
  },
  compatibleCount(slot) {
    let count = 0;
    for (const d of SHIP_MODULES) {
      if (slot && slot.accepts(d)) count++;
    }
    return count;
  },
};
