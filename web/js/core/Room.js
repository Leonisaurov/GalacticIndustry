// Habitación rectangular de un interior (Room). Puede mapearse a un módulo.
import { MODULE_SERVICE } from "./ModuleDef.js";

export class Room {
  constructor(id, name, x, y, width, height, moduleSlot, module) {
    this.id = id;
    this.name = name;
    this.x = x;
    this.y = y;
    this.width = Math.max(40, width);
    this.height = Math.max(40, height);
    /** Ranura de módulo asociada, o -1 para el núcleo. */
    this.moduleSlot = moduleSlot;
    this.module = module ?? null;
  }

  contains(px, py) {
    return px >= this.x - this.width * 0.5 && px <= this.x + this.width * 0.5
      && py >= this.y - this.height * 0.5 && py <= this.y + this.height * 0.5;
  }

  containsMargin(px, py, margin) {
    return px >= this.x - this.width * 0.5 + margin
      && px <= this.x + this.width * 0.5 - margin
      && py >= this.y - this.height * 0.5 + margin
      && py <= this.y + this.height * 0.5 - margin;
  }

  centerX() { return this.x; }
  centerY() { return this.y; }
}
