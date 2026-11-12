// Puerta de salto opcional (JumpGate): nunca es requisito para viajar. Si
// conecta origen y destino, reduce el coste del warp.
export class JumpGate {
  constructor(name, fromSectorId, toSectorId, costFactor) {
    this.name = name == null ? "PUERTA" : name;
    this.fromSectorId = fromSectorId;
    this.toSectorId = toSectorId;
    /** Multiplicador de coste (0,5 = mitad de combustible/energía). */
    this.costFactor = Math.max(0.1, Math.min(1, costFactor));
  }

  connects(from, to) {
    return from != null && to != null
      && ((from === this.fromSectorId && to === this.toSectorId)
        || (from === this.toSectorId && to === this.fromSectorId));
  }
}
