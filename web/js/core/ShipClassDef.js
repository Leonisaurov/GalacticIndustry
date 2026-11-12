// Clases de nave (ShipClassDef).
export const SHIP_CLASS = Object.freeze({
  MINER: Object.freeze({
    name: "MINER", id: "minero", displayName: "MINERO", role: "MINING",
    cargoMultiplier: 1.00, fuelMultiplier: 1.00, hullMultiplier: 1.00,
    thrustMultiplier: 1.00, speedMultiplier: 1.00, shapeWidth: 1.00, shapeLength: 1.00,
    description() { return "Equilibrada para minar"; },
  }),
  EXPLORER: Object.freeze({
    name: "EXPLORER", id: "explorador", displayName: "EXPLORADOR", role: "EXPLORATION",
    cargoMultiplier: 0.70, fuelMultiplier: 1.50, hullMultiplier: 0.85,
    thrustMultiplier: 1.25, speedMultiplier: 1.20, shapeWidth: 0.82, shapeLength: 1.12,
    description() { return "Rapida, mucho deposito y poca bodega"; },
  }),
  HAULER: Object.freeze({
    name: "HAULER", id: "transporte", displayName: "TRANSPORTE", role: "HAULING",
    cargoMultiplier: 1.80, fuelMultiplier: 0.85, hullMultiplier: 1.30,
    thrustMultiplier: 0.75, speedMultiplier: 0.82, shapeWidth: 1.32, shapeLength: 0.86,
    description() { return "Gran bodega y casco, lenta"; },
  }),
});

export const SHIP_CLASSES = Object.freeze(Object.values(SHIP_CLASS));

export const ShipClassDef = {
  MINER: SHIP_CLASS.MINER,
  EXPLORER: SHIP_CLASS.EXPLORER,
  HAULER: SHIP_CLASS.HAULER,

  values() { return SHIP_CLASSES; },
  byId(id) {
    if (id != null) {
      for (const def of SHIP_CLASSES) {
        if (def.id.toLowerCase() === String(id).toLowerCase()
            || def.name.toLowerCase() === String(id).toLowerCase()) {
          return def;
        }
      }
    }
    return SHIP_CLASS.MINER;
  },
};
