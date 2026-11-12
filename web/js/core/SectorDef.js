// Sector finito (SectorDef): límites, semilla, perfil y estaciones.
export const SECTOR_PROFILE = Object.freeze({
  INICIAL: "INICIAL", CINTURON: "CINTURON", METALICO: "METALICO", HELADO: "HELADO",
});

export class SectorDef {
  static DEFAULT_WIDTH = 12000;
  static DEFAULT_HEIGHT = 12000;

  constructor(id, name, systemId, seed, width, height, profile, safeRadius,
              mapX = 0, mapY = 0) {
    if (!id) throw new Error("id de sector vacio");
    if (width <= 0 || height <= 0) throw new Error("limites de sector invalidos");
    this.id = id;
    this.name = name ?? id;
    this.systemId = systemId;
    this.seed = BigInt(seed);
    this.width = width;
    this.height = height;
    this.profile = profile ?? SECTOR_PROFILE.INICIAL;
    this.safeRadius = Math.max(0, safeRadius);
    this.mapX = mapX;
    this.mapY = mapY;
    this.stations_ = [];
  }

  distanceTo(other) {
    if (!other) return Number.MAX_VALUE;
    const dx = this.mapX - other.mapX;
    const dy = this.mapY - other.mapY;
    return Math.sqrt(dx * dx + dy * dy);
  }

  addStation(station) {
    if (station && !this.stations_.includes(station)) {
      this.stations_.push(station);
    }
    return this;
  }

  stations() { return [...this.stations_]; }
  station(index) { return index >= 0 && index < this.stations_.length ? this.stations_[index] : null; }
  stationCount() { return this.stations_.length; }

  centerX() { return 0; }
  centerY() { return 0; }

  contains(x, y) {
    return x >= -this.width * 0.5 && x <= this.width * 0.5
      && y >= -this.height * 0.5 && y <= this.height * 0.5;
  }
}
