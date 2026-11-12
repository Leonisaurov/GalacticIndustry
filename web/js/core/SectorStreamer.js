// Streaming de sectores (SectorStreamer): carga/descarga por radio.
import { SectorRuntime } from "./SectorRuntime.js";
import { GameWorld } from "./GameWorld.js";
import { PlayerStation } from "./PlayerStation.js";

/** Radio de carga en unidades del mapa de universo. */
export const LOAD_RADIUS = 10;

export class SectorStreamer {
  static LOAD_RADIUS = LOAD_RADIUS;

  constructor(universe, playerStation = null) {
    this.universe = universe;
    this.playerStation = playerStation ?? new PlayerStation();
    this.loaded = new Set();
    this.activeId = null;
  }

  activeIdValue() { return this.activeId; }
  isLoaded(sectorId) { return sectorId != null && this.loaded.has(sectorId); }
  loadedSectors() { return [...this.loaded]; }
  loadedCount() { return this.loaded.size; }
  unloadedCount() { return this.universe.sectorCount() - this.loaded.size; }

  /**
   * Cambia el sector activo. Si había otro, guarda su estado resumido antes
   * de descargarlo.
   */
  switchTo(sectorId, oldWorld) {
    if (sectorId == null || !this.universe.sector(sectorId)) return;
    if (this.activeId != null && this.activeId !== sectorId && oldWorld != null) {
      this.universe.putSnapshot(SectorRuntime.capture(oldWorld, this.activeId));
    }
    this.activeId = sectorId;
    this._recomputeLoaded();
  }

  /** Recalcula qué sectores están dentro del radio del activo. */
  _recomputeLoaded() {
    this.loaded.clear();
    const active = this.universe.sector(this.activeId);
    if (!active) return;
    for (const galaxy of this.universe.galaxies()) {
      for (const system of galaxy.systems) {
        for (const sector of system.sectors) {
          if (sector.distanceTo(active) <= LOAD_RADIUS) this.loaded.add(sector.id);
        }
      }
    }
  }

  /** Carga (o recarga) un sector desde su snapshot, si existe. */
  load(sectorId, upgrades) {
    const def = this.universe.sector(sectorId);
    if (!def) return null;
    const world = new GameWorld(upgrades, def,
      this.universe.galaxyOfSector(def.id), this.playerStation);
    world.start();
    const snapshot = this.universe.snapshot(sectorId);
    if (snapshot != null) SectorRuntime.restore(world, snapshot);
    this.loaded.add(sectorId);
    return world;
  }
}
