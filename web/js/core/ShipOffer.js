// Oferta del mercado de naves (ShipOffer).
import { PART } from "./ShipConstants.js";

export class ShipOffer {
  static INSPECTION_COST = 15;

  constructor(spec) {
    this.spec = spec;
    this.inspected = false;
  }

  /** Realiza la inspección; cobra el coste y devuelve true si se completó. */
  inspect(upgrades) {
    if (this.inspected) return true;
    if (upgrades == null || upgrades.coins() < ShipOffer.INSPECTION_COST) return false;
    upgrades.spendCoins(ShipOffer.INSPECTION_COST);
    this.inspected = true;
    return true;
  }

  /** La ficha es la misma antes y después de inspeccionar. */
  dataIsConsistent() {
    return this.spec != null && this.spec.price >= 0
      && this.spec.hull > 0 && this.spec.fuelCapacity > 0
      && this.spec.cargoCapacity > 0
      && this.spec.parts[PART.HULL] === this.spec.hull;
  }
}
