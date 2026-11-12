// Galaxia con semilla estable, paleta y sesgos de minerales (GalaxyDef).
import { COMMODITIES } from "./Commodity.js";
import { GameData } from "./GameData.js";
import { DEFAULT_SPREAD } from "./PriceModel.js";

export class GalaxyDef {
  constructor(id, name, description, seed, nebulaColor, starColor, biases,
              targets = null, marketInitial = GameData.MARKET_INITIAL,
              marketSpread = DEFAULT_SPREAD) {
    if (!id) throw new Error("id de galaxia vacio");
    this.id = id;
    this.name = name ?? id;
    this.description = description ?? "";
    this.seed = BigInt(seed);
    this.nebulaColor = nebulaColor;
    this.starColor = starColor;
    this.mineralBias = new Map();
    this.marketTargetsMap = new Map();
    for (const commodity of COMMODITIES) {
      const biasValue = biases == null ? 1 : (biases.get?.(commodity) ?? biases[commodity.name] ?? 1);
      this.mineralBias.set(commodity, biasValue > 0 ? biasValue : 1);
      const targetValue = targets == null
        ? GameData.defaultMarketTarget(commodity)
        : Math.max(1, targets.get?.(commodity) ?? targets[commodity.name] ?? GameData.defaultMarketTarget(commodity));
      this.marketTargetsMap.set(commodity, targetValue);
    }
    this.marketInitial = Math.max(0, marketInitial);
    this.marketSpread = Math.max(0.01, Math.min(0.5, marketSpread));
    this.systems = [];
    this.mapX = 0;
    this.mapY = 0;
  }

  addSystem(system) {
    if (system && !this.system(system.id)) {
      this.systems.push(system);
      this.updatePosition();
    }
    return system;
  }

  /** Centroide determinista de las posiciones de sus sistemas. */
  updatePosition() {
    if (this.systems.length === 0) { this.mapX = 0; this.mapY = 0; return; }
    let sx = 0, sy = 0;
    for (const system of this.systems) {
      system.updatePosition();
      sx += system.mapX;
      sy += system.mapY;
    }
    this.mapX = sx / this.systems.length;
    this.mapY = sy / this.systems.length;
  }

  system(systemId) {
    if (!systemId) return null;
    return this.systems.find((s) => s.id === systemId) ?? null;
  }

  bias(commodity) { return this.mineralBias.get(commodity) ?? 1; }
  biases() { return new Map(this.mineralBias); }
  marketTarget(commodity) {
    return this.marketTargetsMap.get(commodity) ?? GameData.defaultMarketTarget(commodity);
  }
  marketTargets() { return new Map(this.marketTargetsMap); }
  systemCount() { return this.systems.length; }
  sectorCount() { return this.systems.reduce((acc, s) => acc + s.sectorCount(), 0); }
}
