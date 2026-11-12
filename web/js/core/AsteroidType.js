// Tipos de asteroide C/S/M (AsteroidType).
import { COMMODITY } from "./Commodity.js";

const make = (name, displayName, hardness, minReserve, maxReserve, frequency, minerals, fractions) =>
  Object.freeze({ name, displayName, hardness, minReserve, maxReserve, frequency, minerals, fractions });

export const ASTEROID_TYPE = Object.freeze({
  C: make("C", "C carbonaceo/helado", 2, 12, 18, 55,
    [COMMODITY.HIELO, COMMODITY.SILICATO, COMMODITY.HIERRO, COMMODITY.COBRE],
    [0.45, 0.35, 0.15, 0.05]),
  S: make("S", "S silicaceo", 5, 28, 42, 33,
    [COMMODITY.SILICATO, COMMODITY.HIERRO, COMMODITY.COBRE, COMMODITY.TITANIO, COMMODITY.ORO],
    [0.40, 0.30, 0.20, 0.08, 0.02]),
  M: make("M", "M metalico", 8, 60, 90, 12,
    [COMMODITY.HIERRO, COMMODITY.COBRE, COMMODITY.TITANIO, COMMODITY.ORO],
    [0.40, 0.25, 0.30, 0.05]),
});

export const ASTEROID_TYPES = Object.freeze(Object.values(ASTEROID_TYPE));

export const AsteroidType = {
  values() { return ASTEROID_TYPES; },
  fraction(type, commodity) {
    const i = type.minerals.indexOf(commodity);
    return i >= 0 ? type.fractions[i] : 0;
  },
  rollReserve(type, random) {
    return type.minReserve + random.nextInt(type.maxReserve - type.minReserve + 1);
  },
  roll(random) {
    const roll = random.nextInt(100);
    if (roll < ASTEROID_TYPE.C.frequency) return ASTEROID_TYPE.C;
    if (roll < ASTEROID_TYPE.C.frequency + ASTEROID_TYPE.S.frequency) return ASTEROID_TYPE.S;
    return ASTEROID_TYPE.M;
  },
  byName(name) {
    if (name == null) return ASTEROID_TYPE.C;
    for (const type of ASTEROID_TYPES) {
      if (type.name.toLowerCase() === String(name).toLowerCase()
          || type.displayName.toLowerCase() === String(name).toLowerCase()) {
        return type;
      }
    }
    return ASTEROID_TYPE.C;
  },
};
