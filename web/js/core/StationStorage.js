// Almacén de la estación (StationStorage).
import { CargoHold } from "./CargoHold.js";
import { COMMODITIES } from "./Commodity.js";

export class StationStorage {
  constructor(capacity) {
    this.hold = new CargoHold(capacity);
  }

  capacity() { return this.hold.capacity(); }
  usedMass() { return this.hold.usedMass(); }
  freeMass() { return this.hold.freeMass(); }
  isEmpty() { return this.hold.isEmpty(); }
  totalUnits() { return this.hold.totalUnits(); }
  amount(commodity) { return this.hold.amount(commodity); }
  totalValue() { return this.hold.totalValue(); }

  /** Descarga la bodega en el almacén; mueve lo que quepa y deja el resto. */
  depositAll(cargo) {
    if (!cargo || cargo.isEmpty()) return 0;
    let moved = 0;
    for (const entry of cargo.entries()) {
      const fit = Math.floor((this.hold.freeMass() + 0.0001) / entry.commodity.massPerUnit);
      const amount = Math.min(entry.amount, Math.max(0, fit));
      if (amount <= 0) continue;
      cargo.removeExact(entry.commodity, amount);
      this.hold.addExact(entry.commodity, amount);
      moved += amount;
    }
    return moved;
  }

  /** Vende todo el almacén a precio base y devuelve los créditos. */
  sellAll() {
    let credits = 0;
    for (const entry of this.hold.entries()) {
      credits += Math.round(entry.amount * entry.commodity.basePrice);
    }
    this.hold.clear();
    return credits;
  }
}
