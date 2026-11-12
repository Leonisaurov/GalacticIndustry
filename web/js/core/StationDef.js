// Definición de una estación (StationDef). Datos estáticos; la instancia con
// posición y almacén vive en Station (F3).
export const DEFAULT_DOCK_ANGLE = 270;
export const DEFAULT_APPROACH_HALF_WIDTH = 62;
export const DEFAULT_APPROACH_EXTRA = 220;

export class StationDef {
  constructor(name, radius, dockRadius, safeRadius,
              repair, refuel, oxygen, upgrades, market, storage,
              dockAngleDeg = DEFAULT_DOCK_ANGLE,
              dockOffset, approachDistance, approachHalfWidth,
              dockPointRadius, dockMaxSpeed, dockMaxAngle,
              energyCapacity, energyRegen, energyIdleDrain, energyPerImpact) {
    this.name = name;
    this.radius = radius;
    this.dockRadius = dockRadius;
    this.safeRadius = safeRadius;
    this.repair = !!repair;
    this.refuel = !!refuel;
    this.oxygen = !!oxygen;
    this.upgrades = !!upgrades;
    this.market = !!market;
    this.storage = !!storage;
    this.dockAngleDeg = dockAngleDeg;
    this.dockOffset = Math.max(0, dockOffset ?? Math.max(0, radius * 0.92));
    this.approachDistance = Math.max(this.dockOffset + 20,
      approachDistance ?? Math.max(dockRadius, radius + DEFAULT_APPROACH_EXTRA));
    this.approachHalfWidth = Math.max(20, approachHalfWidth ?? DEFAULT_APPROACH_HALF_WIDTH);
    this.dockPointRadius = Math.max(8, dockPointRadius ?? 28);
    this.dockMaxSpeed = Math.max(1, dockMaxSpeed ?? 26);
    this.dockMaxAngle = Math.max(1, dockMaxAngle ?? 11);
    this.energyCapacity = Math.max(1, energyCapacity ?? 1000);
    this.energyRegen = Math.max(0, energyRegen ?? 9);
    this.energyIdleDrain = Math.max(0, energyIdleDrain ?? 2.2);
    this.energyPerImpact = Math.max(0, energyPerImpact ?? 0.010);
  }

  serviceCount() {
    let n = 0;
    if (this.repair) n++;
    if (this.refuel) n++;
    if (this.oxygen) n++;
    if (this.upgrades) n++;
    if (this.market) n++;
    if (this.storage) n++;
    return n;
  }
}
