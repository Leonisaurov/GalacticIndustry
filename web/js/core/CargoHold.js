// Bodega de la nave en unidades de masa (UM). Misma API y semántica que
// CargoHold.java (incluida la tolerancia EPSILON y la capacidad por defecto).
import { COMMODITIES } from "./Commodity.js";
import { Cargo } from "./Cargo.js";

const EPSILON = 0.0001;
export const DEFAULT_CARGO_CAPACITY = 100;

export class CargoHold {
  constructor(capacity = DEFAULT_CARGO_CAPACITY) {
    this.items = new Map(); // Commodity -> cantidad
    this._capacity = Math.max(0, capacity);
  }

  capacity() { return this._capacity; }
  setCapacity(capacity) { this._capacity = Math.max(0, capacity); }
  isEmpty() { return this.items.size === 0; }

  amount(commodity) {
    if (commodity == null) return 0;
    return this.items.get(commodity) ?? 0;
  }

  massOf(commodity) {
    return this.amount(commodity) * (commodity == null ? 0 : commodity.massPerUnit);
  }

  usedMass() {
    let total = 0;
    for (const [commodity, amount] of this.items) {
      total += amount * commodity.massPerUnit;
    }
    return total;
  }

  totalUnits() {
    let total = 0;
    for (const amount of this.items.values()) total += amount;
    return total;
  }

  freeMass() { return Math.max(0, this._capacity - this.usedMass()); }

  overCapacity() { return this.usedMass() > this._capacity + EPSILON; }

  /** Indica si la cantidad completa cabe en la bodega. */
  canAdd(commodity, amount) {
    if (commodity == null || amount <= 0) return amount === 0;
    const needed = amount * commodity.massPerUnit;
    return needed <= this.freeMass() + EPSILON;
  }

  /** Añade lo que quepa y devuelve la cantidad aceptada. */
  add(commodity, amount) {
    if (commodity == null || amount <= 0) return 0;
    const fit = Math.floor((this.freeMass() + EPSILON) / commodity.massPerUnit);
    const accepted = Math.min(amount, Math.max(0, fit));
    if (accepted <= 0) return 0;
    this.items.set(commodity, this.amount(commodity) + accepted);
    return accepted;
  }

  /** Añade la cantidad completa o no modifica la bodega. */
  addExact(commodity, amount) {
    if (!this.canAdd(commodity, amount)) return false;
    this.add(commodity, amount);
    return true;
  }

  canAddAll(batch) {
    if (!batch) return true;
    let needed = 0;
    for (const cargo of batch) {
      if (cargo && cargo.amount > 0) needed += cargo.mass();
    }
    return needed <= this.freeMass() + EPSILON;
  }

  /** Añade un lote completo o no modifica nada. */
  addAll(batch) {
    if (!this.canAddAll(batch)) return false;
    for (const cargo of batch) {
      if (cargo && cargo.amount > 0) {
        this.items.set(cargo.commodity, this.amount(cargo.commodity) + cargo.amount);
      }
    }
    return true;
  }

  /** Quita hasta la cantidad disponible y devuelve lo retirado. */
  remove(commodity, amount) {
    if (commodity == null || amount <= 0) return 0;
    const current = this.amount(commodity);
    const removed = Math.min(current, amount);
    if (removed <= 0) return 0;
    if (removed === current) this.items.delete(commodity);
    else this.items.set(commodity, current - removed);
    return removed;
  }

  removeExact(commodity, amount) {
    if (amount < 0 || this.amount(commodity) < amount) return false;
    if (amount > 0) this.remove(commodity, amount);
    return true;
  }

  /** Restaura sin aplicar capacidad actual (guardados antiguos). */
  restore(commodity, amount) {
    if (commodity == null || amount <= 0) this.items.delete(commodity);
    else this.items.set(commodity, amount);
  }

  /** Entradas ordenadas por mineral (orden de Commodity). */
  entries() {
    const result = [];
    for (const c of COMMODITIES) {
      const value = this.amount(c);
      if (value > 0) result.push(new Cargo(c, value));
    }
    return result;
  }

  totalValue() {
    let total = 0;
    for (const [commodity, amount] of this.items) {
      total += amount * commodity.basePrice;
    }
    return total;
  }

  clear() { this.items.clear(); }
}
