// Definición de un módulo construible de la estación personal (ModuleDef).
import { COMMODITY, COMMODITIES } from "./Commodity.js";

export const MODULE_SERVICE = Object.freeze({
  STORAGE: "STORAGE", REPAIR: "REPAIR", REFINERY: "REFINERY", MARKET: "MARKET",
});

const makeModule = (displayName, description, creditCost, tier, requires, service, materials) =>
  Object.freeze({
    displayName, description, creditCost: Math.max(0, creditCost), tier: Math.max(0, tier),
    requires, service,
    materials: Object.freeze(new Map(Object.entries(materials).map(([k, v]) => [k, Math.max(0, v)]))),
  });

export const MODULE_DEF = Object.freeze({
  STORAGE: makeModule("ALMACEN", "Guardar mineral", 120, 0, null, MODULE_SERVICE.STORAGE,
    { HIELO: 0, SILICATO: 0, HIERRO: 20, COBRE: 0, TITANIO: 0, ORO: 0 }),
  REPAIR: makeModule("TALLER", "Reparar casco y sistemas", 180, 0, "STORAGE", MODULE_SERVICE.REPAIR,
    { HIELO: 0, SILICATO: 0, HIERRO: 15, COBRE: 10, TITANIO: 0, ORO: 0 }),
  REFINERY: makeModule("REFINERIA", "Refinar mineral", 260, 0, "STORAGE", MODULE_SERVICE.REFINERY,
    { HIELO: 0, SILICATO: 30, HIERRO: 0, COBRE: 0, TITANIO: 10, ORO: 0 }),
  MARKET: makeModule("MERCADO", "Comprar y vender", 220, 0, "STORAGE", MODULE_SERVICE.MARKET,
    { HIELO: 0, SILICATO: 10, HIERRO: 0, COBRE: 20, TITANIO: 0, ORO: 0 }),
});

export const MODULE_DEFS = Object.freeze(Object.values(MODULE_DEF));

const byName = new Map(MODULE_DEFS.map((d) => [d.displayName, d]));
const byKey = new Map(MODULE_DEFS.map((d) => [d.displayName, d]));

export const ModuleDef = {
  STORAGE: MODULE_DEF.STORAGE,
  REPAIR: MODULE_DEF.REPAIR,
  REFINERY: MODULE_DEF.REFINERY,
  MARKET: MODULE_DEF.MARKET,
  Service: MODULE_SERVICE,

  values() { return MODULE_DEFS; },
  byId(id) {
    if (!id) return null;
    const upper = String(id).toUpperCase();
    return MODULE_DEF[upper] ?? byName.get(upper) ?? null;
  },
  materialOf(def, commodity) {
    return def == null || commodity == null ? 0 : (def.materials.get(commodity.name) ?? 0);
  },
  materialsOf(def) { return new Map(def?.materials ?? []); },
  needsMaterials(def) {
    if (!def) return false;
    for (const v of def.materials.values()) if (v > 0) return true;
    return false;
  },
  requiresOf(def) {
    return def?.requires ? MODULE_DEF[def.requires] : null;
  },
};
