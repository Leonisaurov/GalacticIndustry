// Rescate por falta de combustible (RescueService): evita el softlock sin
// resucitar al piloto. Tiempo de espera, cobra créditos y provoca pérdida de
// carga; deja la nave junto a la estación con combustible de emergencia.
import { DockingSystem } from "./DockingSystem.js";
import { MathUtils } from "../gdx/MathUtils.js";
import { COMMODITIES } from "./Commodity.js";
import { STATION_DOCK_RADIUS } from "./PlayerStation.js";

export const FUEL_THRESHOLD = 0.5;
export const DELAY = 3;
export const CREDIT_COST = 100;
export const CARGO_LOSS = 0.25;
export const LATE_CARGO_LOSS = 0.50;
export const RESCUE_FUEL = 20;
/** Distancia extra fuera del radio de acople al dejar la nave. */
export const TOW_GAP = 40;

export class RescueService {
  static FUEL_THRESHOLD = FUEL_THRESHOLD;
  static DELAY = DELAY;
  static CREDIT_COST = CREDIT_COST;
  static CARGO_LOSS = CARGO_LOSS;
  static LATE_CARGO_LOSS = LATE_CARGO_LOSS;
  static RESCUE_FUEL = RESCUE_FUEL;
  static TOW_GAP = TOW_GAP;

  constructor() {
    this._active = false;
    this._timer = 0;
    this._paid = 0;
    this._lost = 0;
    this._fullPayment = false;
  }

  active() { return this._active; }
  remaining() { return Math.max(0, this._timer); }
  paid() { return this._paid; }
  lost() { return this._lost; }
  fullPayment() { return this._fullPayment; }

  static needsRescue(world) {
    return world != null && world.ship != null
      && !world.ship.docked
      && world.ship.fuel <= FUEL_THRESHOLD;
  }

  /** Se puede pedir si falta combustible y no se está ya en la zona de acople. */
  static canRequest(world, pilot) {
    return RescueService.needsRescue(world)
      && (pilot == null || pilot.alive())
      && !DockingSystem.canDock(world);
  }

  request(world, pilot) {
    if (this._active || !RescueService.canRequest(world, pilot)) return false;
    this._active = true;
    this._timer = DELAY;
    this._paid = 0;
    this._lost = 0;
    this._fullPayment = false;
    return true;
  }

  cancel() {
    this._active = false;
    this._timer = 0;
  }

  /**
   * Avanza la espera. Devuelve true cuando el rescate se ha completado en
   * este fotograma. Si el piloto muere, la nave se acopla o llega combustible,
   * se cancela.
   */
  update(dt, world, upgrades, pilot) {
    if (!this._active) return false;
    if (world == null || world.ship.docked || (pilot != null && !pilot.alive())) {
      this.cancel();
      return false;
    }
    if (world.ship.fuel > FUEL_THRESHOLD) {
      this.cancel();
      return false;
    }
    this._timer -= dt;
    if (this._timer > 0) return false;
    this._apply(world, upgrades);
    this._active = false;
    this._timer = 0;
    return true;
  }

  _apply(world, upgrades) {
    if (!world || !world.ship) return;
    let towPos = null;
    let towDockRadius = 0;
    if (world.station != null) {
      towPos = world.station.pos;
      towDockRadius = world.station.def.dockRadius;
    }
    const ps = world.playerStation;
    if (ps != null && ps.built() && world.sector != null && ps.inSector(world.sector.id)) {
      const dx = ps.pos.x - world.ship.pos.x;
      const dy = ps.pos.y - world.ship.pos.y;
      const d2Player = dx * dx + dy * dy;
      if (towPos == null) {
        towPos = ps.pos;
        towDockRadius = STATION_DOCK_RADIUS;
      } else {
        const sx = towPos.x - world.ship.pos.x;
        const sy = towPos.y - world.ship.pos.y;
        if (d2Player < sx * sx + sy * sy) {
          towPos = ps.pos;
          towDockRadius = STATION_DOCK_RADIUS;
        }
      }
    }
    if (towPos == null) return;
    const available = upgrades == null ? 0 : upgrades.coins();
    this._fullPayment = available >= CREDIT_COST;
    this._paid = this._fullPayment ? CREDIT_COST : Math.max(0, available);
    if (this._paid > 0 && upgrades != null) {
      upgrades.spendCoins(this._paid);
    }
    this._lost = RescueService.loseCargo(world.ship.cargo, this._fullPayment ? CARGO_LOSS : LATE_CARGO_LOSS);
    world.ship.pos.set(towPos.x, towPos.y - (towDockRadius + TOW_GAP));
    world.ship.vel.setZero();
    world.ship.heading = 90;
    world.ship.dir.set(0, 1);
    world.ship.fuel = Math.min(world.ship.maxFuel, RESCUE_FUEL);
    world.ship.thrusting = false;
    world.ship.laser.stop();
    world.ship.tractor.stop();
    world.pilot.cancel();
  }

  /** Descarta hasta `fraction` de las unidades de la bodega. */
  static loseCargo(cargo, fraction) {
    if (cargo == null || cargo.isEmpty() || fraction <= 0) {
      return 0;
    }
    const total = cargo.totalUnits();
    const toRemove = Math.min(total, Math.ceil(total * fraction));
    let removed = 0;
    for (const entry of cargo.entries()) {
      const take = Math.min(toRemove - removed, entry.amount);
      if (take <= 0) break;
      cargo.removeExact(entry.commodity, take);
      removed += take;
      if (removed >= toRemove) break;
    }
    return removed;
  }
}
