// Entrada inmutable de carga (Cargo del juego).
export class Cargo {
  constructor(commodity, amount) {
    if (commodity == null) throw new Error("commodity nulo");
    if (!Number.isFinite(amount) || amount < 0) throw new Error("cantidad negativa");
    this.commodity = commodity;
    this.amount = amount;
  }
  /** Masa total de la entrada, en UM. */
  mass() { return this.amount * this.commodity.massPerUnit; }
  /** Valor base de la entrada, en créditos. */
  value() { return this.amount * this.commodity.basePrice; }
}
