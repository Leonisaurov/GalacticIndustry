// Punto interactuable dentro de una habitación (Interactable).
export const ACTION = Object.freeze({
  STORAGE: "STORAGE",
  REPAIR: "REPAIR",
  REFINERY: "REFINERY",
  MARKET: "MARKET",
  EXIT: "EXIT",
  BUY_SHIP: "BUY_SHIP",
  EQUIP: "EQUIP",
  FUEL: "FUEL",
  CONTRACTS: "CONTRACTS",
  BOARD_SHIP: "BOARD_SHIP",
  REST: "REST",
});

export class Interactable {
  static ACTION = ACTION;

  constructor(id, roomId, label, x, y, radius, action) {
    this.id = id;
    this.roomId = roomId;
    this.label = label;
    this.x = x;
    this.y = y;
    this.radius = Math.max(8, radius);
    this.action = action;
  }

  inRange(px, py) {
    const dx = px - this.x;
    const dy = py - this.y;
    return dx * dx + dy * dy <= this.radius * this.radius;
  }
}
