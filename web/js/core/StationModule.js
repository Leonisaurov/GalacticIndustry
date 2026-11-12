// Módulo instalado en una ranura de la estación personal (StationModule).
import { MODULE_DEF } from "./ModuleDef.js";

export const MAX_MODULE_LEVEL = 3;

export class StationModule {
  static MAX_LEVEL = MAX_MODULE_LEVEL;

  constructor(def) {
    if (!def) throw new Error("modulo nulo");
    this.def = def;
    this._level = 1;
  }

  level() { return this._level; }
  canUpgrade() { return this._level < MAX_MODULE_LEVEL; }
  upgrade() { if (this.canUpgrade()) this._level++; }

  /** Coste de la siguiente ampliación (0 si está al máximo). */
  upgradeCredits() { return this.canUpgrade() ? this.def.creditCost * (this._level + 1) : 0; }

  /** Material extra de la siguiente ampliación, repartido del coste base. */
  upgradeMaterial(commodity) {
    if (!this.canUpgrade() || !commodity) return 0;
    const base = this.def.materials.get(commodity.name) ?? 0;
    return base <= 0 ? 0 : Math.max(1, Math.floor(base / 2));
  }

  service() { return this.def.service; }
}
