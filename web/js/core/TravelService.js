// Viaje warp libre entre sectores: no requiere puertas. El coste depende de
// la distancia de mapa, del motor warp (equipamiento) y de una puerta opcional.
// Al viajar se captura el sector de origen y se carga el destino desde el
// streaming, conservando la nave.
import {
  FUEL_PER_UNIT, ENERGY_PER_UNIT, MIN_WARP_LEVEL, MIN_FUEL, MIN_ENERGY,
} from "./TravelConstants.js";
import { TRAVEL_MODE, TravelPlan } from "./TravelPlan.js";
import { MOTOR } from "./Upgrades.js";

export { FUEL_PER_UNIT, ENERGY_PER_UNIT, MIN_WARP_LEVEL, MIN_FUEL, MIN_ENERGY };

/** Resultado de una operación de viaje. */
export class TravelResult {
  constructor(ok, error, quote) {
    this.ok = ok;
    this.error = error;
    this.quote = quote;
  }
}

/** Presupuesto de un salto. */
export class TravelQuote {
  constructor() {
    this.ok = false;
    this.error = "";
    this.fromSectorId = null;
    this.toSectorId = null;
    this.distance = 0;
    this.fuelCost = 0;
    this.energyCost = 0;
    this.warpLevel = 0;
    this.gateUsed = false;
  }

  affordable() { return this.ok; }
}

export const TravelService = {
  FUEL_PER_UNIT,
  ENERGY_PER_UNIT,
  MIN_WARP_LEVEL,
  MIN_FUEL,
  MIN_ENERGY,

  quote(session, targetId, gate = null) {
    const quote = new TravelQuote();
    if (session == null || session.currentSector == null) {
      quote.error = "Sin sesion";
      return quote;
    }
    const target = session.universe.sector(targetId);
    if (target == null) {
      quote.error = "Destino desconocido";
      return quote;
    }
    if (target.id === session.currentSector.id) {
      quote.error = "Ya estas en ese sector";
      return quote;
    }
    if (!session.universe.isDiscovered(target.id)) {
      quote.error = "Sector no descubierto";
      return quote;
    }
    const warp = session.upgrades().level(MOTOR);
    quote.warpLevel = warp;
    quote.fromSectorId = session.currentSector.id;
    quote.toSectorId = target.id;
    quote.distance = session.currentSector.distanceTo(target);
    if (warp < MIN_WARP_LEVEL) {
      quote.error = "Necesitas motor warp";
      return quote;
    }
    const divisor = 1 + 0.15 * warp;
    let fuel = Math.max(MIN_FUEL,
      Math.ceil(quote.distance * FUEL_PER_UNIT / divisor));
    let energy = Math.max(MIN_ENERGY,
      Math.ceil(quote.distance * ENERGY_PER_UNIT / divisor));
    if (gate != null && gate.connects(quote.fromSectorId, quote.toSectorId)) {
      fuel *= gate.costFactor;
      energy *= gate.costFactor;
      quote.gateUsed = true;
    }
    quote.fuelCost = Math.max(1, Math.round(fuel));
    quote.energyCost = Math.max(1, Math.round(energy));
    if (session.ship().docked) {
      quote.error = "Despega antes de viajar";
      return quote;
    }
    if (session.sector.ship.fuel < quote.fuelCost) {
      quote.error = "Sin combustible";
      return quote;
    }
    if (session.sector.ship.capacitor.energy < quote.energyCost) {
      quote.error = "Sin energia";
      return quote;
    }
    quote.ok = true;
    return quote;
  },

  travel(session, targetId, gate = null) {
    const quote = TravelService.quote(session, targetId, gate);
    if (!quote.ok) {
      return new TravelResult(false, quote.error, quote);
    }
    const ship = session.sector.ship;
    const prevFuel = ship.fuel;
    const prevEnergy = ship.capacitor.energy;
    ship.fuel = Math.max(0, ship.fuel - quote.fuelCost);
    ship.capacitor.drain(quote.energyCost);
    const next = session.switchSector(targetId);
    if (next == null) {
      ship.fuel = prevFuel;
      ship.capacitor.energy = prevEnergy;
      return new TravelResult(false, "No se pudo cargar el destino", quote);
    }
    ship.thrusting = false;
    ship.laser.stop();
    ship.tractor.stop();
    session.sector.pilot.cancel();
    return new TravelResult(true, "", quote);
  },

  /** Plan unificado para la UI y el servicio (UPD-006-T17). */
  plan(session, targetId, mode) {
    return TravelPlan.quote(session, targetId, mode);
  },

  /** Viaje en el modo solicitado; la UI y el servicio comparten el plan. */
  travelMode(session, targetId, mode) {
    const plan = TravelPlan.quote(session, targetId, mode);
    if (!plan.ok()) {
      const quote = new TravelQuote();
      quote.fromSectorId = plan.fromSectorId;
      quote.toSectorId = plan.toSectorId;
      quote.distance = plan.distance;
      quote.fuelCost = plan.fuelCost;
      quote.energyCost = plan.energyCost;
      quote.warpLevel = plan.shipWarpLevel;
      quote.error = plan.error;
      return new TravelResult(false, plan.error, quote);
    }
    const ship = session.sector.ship;
    const prevFuel = ship.fuel;
    const prevEnergy = ship.capacitor.energy;
    ship.fuel = Math.max(0, ship.fuel - plan.fuelCost);
    if (plan.mode === TRAVEL_MODE.WARP) {
      ship.capacitor.drain(plan.energyCost);
    }
    const next = session.switchSector(targetId);
    if (next == null) {
      ship.fuel = prevFuel;
      ship.capacitor.energy = prevEnergy;
      return new TravelResult(false, "No se pudo cargar el destino", null);
    }
    ship.thrusting = false;
    ship.laser.stop();
    ship.tractor.stop();
    session.sector.pilot.cancel();
    const quote = new TravelQuote();
    quote.ok = true;
    quote.fromSectorId = plan.fromSectorId;
    quote.toSectorId = plan.toSectorId;
    quote.distance = plan.distance;
    quote.fuelCost = plan.fuelCost;
    quote.energyCost = plan.energyCost;
    quote.warpLevel = plan.shipWarpLevel;
    return new TravelResult(true, "", quote);
  },

  /** Siguiente sector del universo, para el mapa y las pruebas de viaje. */
  nextSectorId(session) {
    return TravelService._neighbourSectorId(session, 1);
  },

  /** Sector anterior del universo, para volver. */
  previousSectorId(session) {
    return TravelService._neighbourSectorId(session, -1);
  },

  _neighbourSectorId(session, delta) {
    if (session == null || session.currentSector == null) return null;
    const ids = [];
    for (const galaxy of session.universe.galaxies()) {
      for (const system of galaxy.systems) {
        for (const sector of system.sectors) {
          ids.push(sector.id);
        }
      }
    }
    const index = ids.indexOf(session.currentSector.id);
    if (index < 0 || ids.length < 2) return null;
    const next = (index + delta + ids.length) % ids.length;
    return ids[next];
  },
};
