// Contenedor universo → galaxia → sistema → sector (UniverseState).
// IDs estables del universo inicial (ver GameData); snapshots llegan en T10/T11.
const START_GALAXY_ID = "milky-way";

export class UniverseState {
  constructor() {
    this.galaxies_ = [];
    /** Estado resumido de sectores ya visitados, por ID estable. */
    this.snapshots_ = new Map();
    /** Sectores descubiertos; el mapa oculta el resto. */
    this.discovered = new Set();
  }

  recomputePositions() {
    for (const galaxy of this.galaxies_) galaxy.updatePosition();
  }

  addGalaxy(galaxy) {
    if (galaxy && !this.galaxy(galaxy.id)) this.galaxies_.push(galaxy);
    return galaxy;
  }

  galaxies() { return [...this.galaxies_]; }
  galaxyCount() { return this.galaxies_.length; }
  systemCount() { return this.galaxies_.reduce((acc, g) => acc + g.systemCount(), 0); }
  sectorCount() { return this.galaxies_.reduce((acc, g) => acc + g.sectorCount(), 0); }

  galaxy(galaxyId) {
    if (!galaxyId) return null;
    return this.galaxies_.find((g) => g.id === galaxyId) ?? null;
  }

  system(systemId) {
    if (!systemId) return null;
    for (const galaxy of this.galaxies_) {
      const s = galaxy.system(systemId);
      if (s) return s;
    }
    return null;
  }

  sector(sectorId) {
    if (!sectorId) return null;
    for (const galaxy of this.galaxies_) {
      for (const system of galaxy.systems) {
        const s = system.sector(sectorId);
        if (s) return s;
      }
    }
    return null;
  }

  /** Galaxia a la que pertenece un sector, o null si no existe. */
  galaxyOfSector(sectorId) {
    const target = this.sector(sectorId);
    if (!target) return null;
    return this.galaxies_.find((g) => g.system(target.systemId) != null) ?? null;
  }

  /** Galaxia de arranque: la Vía Láctea. */
  defaultGalaxy() {
    return this.galaxy(START_GALAXY_ID) ?? this.galaxies_[0] ?? null;
  }

  defaultSystem() {
    const galaxy = this.defaultGalaxy();
    return galaxy == null || galaxy.systems.length === 0 ? null : galaxy.systems[0];
  }

  defaultSector() {
    const system = this.defaultSystem();
    return system == null || system.sectors.length === 0 ? null : system.sectors[0];
  }

  /** Persistencia de sector visitado (snapshot). */
  putSnapshot(snapshot) {
    if (snapshot != null && this.sector(snapshot.sectorId)) {
      this.snapshots_.set(snapshot.sectorId, snapshot);
    }
  }

  snapshot(sectorId) { return sectorId == null ? null : (this.snapshots_.get(sectorId) ?? null); }
  hasSnapshot(sectorId) { return this.snapshot(sectorId) != null; }
  snapshots() { return [...this.snapshots_.values()]; }
  clearSnapshots() { this.snapshots_.clear(); }

  /** Restaura el conjunto de sectores descubiertos de un guardado. */
  restoreDiscovered(ids) {
    this.discovered.clear();
    if (ids == null) return;
    for (const id of ids) this.discover(id);
  }

  discover(sectorId) {
    if (sectorId != null && this.sector(sectorId)) this.discovered.add(sectorId);
  }

  isDiscovered(sectorId) { return sectorId != null && this.discovered.has(sectorId); }
  discoveredCount() { return this.discovered.size; }
  discoveredSectorIds() { return [...this.discovered]; }

  /** Todos los sectores del sistema de un sector y el primer sector de cada otra galaxia. */
  discoverSystem(systemId) {
    const system = this.system(systemId);
    if (!system) return;
    for (const s of system.sectors) this.discovered.add(s.id);
  }

  discoverInitial(currentSectorId) {
    const current = this.sector(currentSectorId);
    if (!current) return;
    this.discoverSystem(current.systemId);
    for (const galaxy of this.galaxies_) {
      if (galaxy.systems.length === 0) continue;
      const first = galaxy.systems[0];
      if (first.sectors.length > 0) this.discovered.add(first.sectors[0].id);
    }
    this.discovered.add(currentSectorId);
  }

  /** Lista de errores de validación; vacía si los datos son coherentes. */
  validate() {
    const errors = [];
    if (this.galaxies_.length === 0) {
      errors.push("el universo no tiene galaxias");
      return errors;
    }
    const galaxyIds = [], systemIds = [], sectorIds = [];
    for (const galaxy of this.galaxies_) {
      if (galaxyIds.includes(galaxy.id)) errors.push("id de galaxia duplicado: " + galaxy.id);
      galaxyIds.push(galaxy.id);
      if (galaxy.seed === 0n) errors.push("galaxia sin semilla: " + galaxy.id);
      if (galaxy.nebulaColor === 0 || galaxy.starColor === 0) errors.push("galaxia sin paleta: " + galaxy.id);
      for (const c of [...galaxy.mineralBias.keys()]) {
        const bias = galaxy.bias(c);
        if (!Number.isFinite(bias) || bias <= 0) errors.push("sesgo invalido en " + galaxy.id + ": " + c.name);
      }
      if (galaxy.systems.length < 1) errors.push("galaxia sin sistemas: " + galaxy.id);
      for (const system of galaxy.systems) {
        if (systemIds.includes(system.id)) errors.push("id de sistema duplicado: " + system.id);
        systemIds.push(system.id);
        if (system.galaxyId != null && galaxy.id !== system.galaxyId) {
          errors.push("sistema con galaxia incoherente: " + system.id);
        }
        if (system.sectorCount() < 1 || system.sectorCount() > 3) {
          errors.push("sistema con numero de sectores invalido: " + system.id);
        }
        for (const sector of system.sectors) {
          if (sectorIds.includes(sector.id)) errors.push("id de sector duplicado: " + sector.id);
          sectorIds.push(sector.id);
          if (sector.systemId != null && system.id !== sector.systemId) {
            errors.push("sector con sistema incoherente: " + sector.id);
          }
          if (sector.width <= 0 || sector.height <= 0) errors.push("sector sin limites: " + sector.id);
          if (sector.safeRadius >= Math.min(sector.width, sector.height) * 0.5) {
            errors.push("zona segura mayor que el sector: " + sector.id);
          }
          if (sector.profile == null) errors.push("sector sin perfil: " + sector.id);
          if (sector.stationCount() <= 0) errors.push("sector sin estaciones: " + sector.id);
        }
      }
    }
    return errors;
  }

  valid() { return this.validate().length === 0; }
}
