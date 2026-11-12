// Sistema de una galaxia: nodo con semilla y 1-3 sectores (SystemDef).
import { SectorDef } from "./SectorDef.js";

export class SystemDef {
  static MIN_SECTORS = 1;
  static MAX_SECTORS = 3;

  constructor(id, name, galaxyId, seed) {
    if (!id) throw new Error("id de sistema vacio");
    this.id = id;
    this.name = name ?? id;
    this.galaxyId = galaxyId;
    this.seed = BigInt(seed);
    this.sectors = [];
    this.mapX = 0;
    this.mapY = 0;
  }

  addSector(sector) {
    if (sector && this.sectors.length < SystemDef.MAX_SECTORS && !this.sector(sector.id)) {
      this.sectors.push(sector);
      this.updatePosition();
    }
    return sector;
  }

  /** Centroide determinista de las posiciones de sus sectores. */
  updatePosition() {
    if (this.sectors.length === 0) { this.mapX = 0; this.mapY = 0; return; }
    let sx = 0, sy = 0;
    for (const sector of this.sectors) {
      sx += sector.mapX;
      sy += sector.mapY;
    }
    this.mapX = sx / this.sectors.length;
    this.mapY = sy / this.sectors.length;
  }

  sector(sectorId) {
    if (!sectorId) return null;
    return this.sectors.find((s) => s.id === sectorId) ?? null;
  }

  sectorCount() { return this.sectors.length; }
}
