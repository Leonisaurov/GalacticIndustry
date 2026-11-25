// Plan de viaje con dos modos (TravelPlan): convencional (sin warp, más
// lento y con consumo según masa y eficiencia) y warp (exige motor y
// energía). La UI y el servicio usan el mismo plan.
import { MassModel } from "./MassModel.js";
import { MOTOR, GASOLINA } from "./Upgrades.js";
import {
  FUEL_PER_UNIT, ENERGY_PER_UNIT, MIN_WARP_LEVEL, MIN_FUEL, MIN_ENERGY,
} from "./TravelConstants.js";

export const TRAVEL_MODE = Object.freeze({ WARP: "WARP", CONVENTIONAL: "CONVENTIONAL" });

export class TravelPlan {
  static Mode = TRAVEL_MODE;

  constructor(mode, from, to, error, distance, fuel, energy, hours, requiredWarp, shipWarp, gateUsed = false) {
    this.mode = mode;
    this.fromSectorId = from;
    this.toSectorId = to;
    this.error = error == null ? "" : error;
    this.distance = distance;
    this.fuelCost = Math.max(0, fuel);
    this.energyCost = Math.max(0, energy);
    this.hours = Math.max(0, hours);
    this.requiredWarpLevel = requiredWarp;
    this.shipWarpLevel = shipWarp;
    this.gateUsed = gateUsed === true;
  }

  ok() { return this.error.length === 0; }

  /** Presupuesto de viaje para un destino y un modo. */
  static quote(session, targetId, mode, gate = null) {
    const m = mode == null ? TRAVEL_MODE.WARP : mode;
    if (session == null || session.currentSector == null) {
      return TravelPlan._fail(m, "Sin sesion");
    }
    const target = session.universe.sector(targetId);
    if (target == null) {
      return TravelPlan._fail(m, "Destino desconocido");
    }
    if (target.id === session.currentSector.id) {
      return TravelPlan._fail(m, "Ya estas en ese sector");
    }
    if (!session.universe.isDiscovered(target.id)) {
      return TravelPlan._fail(m, "Sector no descubierto");
    }
    const distance = session.currentSector.distanceTo(target);
    const warp = session.upgrades().level(MOTOR);
    const ship = session.ship();
    if (ship.docked) {
      return TravelPlan._fail(m, "Despega antes de viajar");
    }
    if (m === TRAVEL_MODE.WARP) {
      if (warp < MIN_WARP_LEVEL) {
        return new TravelPlan(m, session.currentSector.id, target.id,
          "Necesitas motor warp", distance, 0, 0, 0,
          MIN_WARP_LEVEL, warp, false);
      }
      const divisor = 1 + 0.15 * warp;
      let fuel = Math.max(MIN_FUEL,
        Math.ceil(distance * FUEL_PER_UNIT / divisor));
      let energy = Math.max(MIN_ENERGY,
        Math.ceil(distance * ENERGY_PER_UNIT / divisor));
      let gateUsed = false;
      if (gate != null && gate.connects(session.currentSector.id, target.id)) {
        fuel *= gate.costFactor;
        energy *= gate.costFactor;
        gateUsed = true;
      }
      const fuelCost = Math.max(1, Math.round(fuel));
      const energyCost = Math.max(1, Math.round(energy));
      const error = ship.fuel < fuelCost ? "Sin combustible"
        : ship.capacitor.energy < energyCost ? "Sin energia" : "";
      return new TravelPlan(m, session.currentSector.id, target.id, error,
        distance, fuelCost, energyCost, 0.5,
        MIN_WARP_LEVEL, warp, gateUsed);
    }
    // Convencional: sin warp, consumo por distancia, masa y eficiencia.
    const mass = MassModel.fuelFactor(ship.cargo);
    const efficiency = 1 + 0.08 * session.upgrades().level(GASOLINA);
    const fuel = Math.max(MIN_FUEL,
      Math.ceil(distance * 0.62 * mass / efficiency));
    const fuelCost = Math.max(1, Math.round(fuel));
    const error = ship.fuel < fuelCost ? "Sin combustible" : "";
    const hours = Math.max(0.5, distance * 0.75);
    return new TravelPlan(m, session.currentSector.id, target.id, error,
      distance, fuelCost, 0, hours, 0, warp, false);
  }

  static _fail(mode, error) {
    return new TravelPlan(mode, "", "", error, 0, 0, 0, 0, 0, 0, false);
  }

  modeLabel() {
    return this.mode === TRAVEL_MODE.WARP ? "WARP" : "CONVENCIONAL";
  }

  timeLabel() {
    if (this.mode === TRAVEL_MODE.WARP) return "INSTANTANEO";
    return `${this.hours.toFixed(1)} h`;
  }
}
