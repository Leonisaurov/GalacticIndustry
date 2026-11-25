package com.example.codegame;

/**
 * Viaje warp libre entre sectores: no requiere puertas. El coste depende de la
 * distancia de mapa, del motor warp (equipamiento) y de una puerta opcional.
 * Al viajar se captura el sector de origen y se carga el destino desde el
 * streaming, conservando la nave.
 */
final class TravelService {

    /** Coste por unidad de mapa; la escala del universo se amplió en UPD-006-T15. */
    static final float FUEL_PER_UNIT = 0.5f;
    static final float ENERGY_PER_UNIT = 1.2f;
    static final int MIN_WARP_LEVEL = 1;
    static final float MIN_FUEL = 2f;
    static final float MIN_ENERGY = 4f;

    private TravelService() {
    }

    /** Presupuesto de un salto. */
    static final class Quote {
        boolean ok;
        String error = "";
        String fromSectorId;
        String toSectorId;
        float distance;
        int fuelCost;
        int energyCost;
        int warpLevel;
        boolean gateUsed;

        boolean affordable() {
            return ok;
        }
    }

    static final class Result {
        final boolean ok;
        final String error;
        final Quote quote;

        private Result(boolean ok, String error, Quote quote) {
            this.ok = ok;
            this.error = error;
            this.quote = quote;
        }
    }

    static Quote quote(GameSession session, String targetId) {
        return quote(session, targetId, null);
    }

    static Quote quote(GameSession session, String targetId, JumpGate gate) {
        TravelPlan plan = TravelPlan.quote(session, targetId, TravelPlan.Mode.WARP, gate);
        Quote quote = new Quote();
        quote.ok = plan.ok();
        quote.error = plan.error;
        if (plan.fromSectorId != null && !plan.fromSectorId.isEmpty()) {
            quote.fromSectorId = plan.fromSectorId;
        }
        if (plan.toSectorId != null && !plan.toSectorId.isEmpty()) {
            quote.toSectorId = plan.toSectorId;
        }
        quote.distance = plan.distance;
        quote.fuelCost = plan.fuelCost;
        quote.energyCost = plan.energyCost;
        quote.warpLevel = plan.shipWarpLevel;
        quote.gateUsed = plan.gateUsed;
        // Compat: TravelPlan.fail() no porta warpLevel/from/to; rellenar si hay sesión.
        if (quote.warpLevel == 0 && session != null && session.upgrades() != null) {
            quote.warpLevel = session.upgrades().level(Upgrades.MOTOR);
        }
        if (quote.fromSectorId == null && session != null && session.currentSector != null) {
            quote.fromSectorId = session.currentSector.id;
        }
        if (quote.toSectorId == null && session != null && session.universe != null) {
            SectorDef target = session.universe.sector(targetId);
            if (target != null) quote.toSectorId = target.id;
        }
        return quote;
    }

    static Result travel(GameSession session, String targetId) {
        return travel(session, targetId, (JumpGate) null);
    }

    /** Plan unificado para la UI y el servicio (UPD-006-T17). */
    static TravelPlan plan(GameSession session, String targetId,
                           TravelPlan.Mode mode) {
        return TravelPlan.quote(session, targetId, mode);
    }

    /** Viaje en el modo solicitado; la UI y el servicio comparten el plan. */
    static Result travel(GameSession session, String targetId,
                         TravelPlan.Mode mode) {
        TravelPlan plan = TravelPlan.quote(session, targetId, mode);
        if (!plan.ok()) {
            Quote quote = new Quote();
            quote.fromSectorId = plan.fromSectorId;
            quote.toSectorId = plan.toSectorId;
            quote.distance = plan.distance;
            quote.fuelCost = plan.fuelCost;
            quote.energyCost = plan.energyCost;
            quote.warpLevel = plan.shipWarpLevel;
            quote.error = plan.error;
            return new Result(false, plan.error, quote);
        }
        Ship ship = session.sector.ship;
        float prevFuel = ship.fuel;
        float prevEnergy = ship.capacitor.energy;
        ship.fuel = Math.max(0f, ship.fuel - plan.fuelCost);
        if (plan.mode == TravelPlan.Mode.WARP) {
            ship.capacitor.drain(plan.energyCost);
        }
        GameWorld next = session.switchSector(targetId);
        if (next == null) {
            ship.fuel = prevFuel;
            ship.capacitor.energy = prevEnergy;
            return new Result(false, "No se pudo cargar el destino", null);
        }
        ship.thrusting = false;
        ship.laser.stop();
        ship.tractor.stop();
        session.sector.pilot.cancel();
        Quote quote = new Quote();
        quote.ok = true;
        quote.fromSectorId = plan.fromSectorId;
        quote.toSectorId = plan.toSectorId;
        quote.distance = plan.distance;
        quote.fuelCost = plan.fuelCost;
        quote.energyCost = plan.energyCost;
        quote.warpLevel = plan.shipWarpLevel;
        return new Result(true, "", quote);
    }

    static Result travel(GameSession session, String targetId, JumpGate gate) {
        Quote quote = quote(session, targetId, gate);
        if (!quote.ok) {
            return new Result(false, quote.error, quote);
        }
        Ship ship = session.sector.ship;
        float prevFuel = ship.fuel;
        float prevEnergy = ship.capacitor.energy;
        ship.fuel = Math.max(0f, ship.fuel - quote.fuelCost);
        ship.capacitor.drain(quote.energyCost);
        GameWorld next = session.switchSector(targetId);
        if (next == null) {
            ship.fuel = prevFuel;
            ship.capacitor.energy = prevEnergy;
            return new Result(false, "No se pudo cargar el destino", quote);
        }
        ship.thrusting = false;
        ship.laser.stop();
        ship.tractor.stop();
        session.sector.pilot.cancel();
        return new Result(true, "", quote);
    }

    /** Siguiente sector del universo, para el mapa y las pruebas de viaje. */
    static String nextSectorId(GameSession session) {
        return neighbourSectorId(session, 1);
    }

    /** Sector anterior del universo, para volver. */
    static String previousSectorId(GameSession session) {
        return neighbourSectorId(session, -1);
    }

    private static String neighbourSectorId(GameSession session, int delta) {
        if (session == null || session.currentSector == null) {
            return null;
        }
        java.util.List<String> ids = new java.util.ArrayList<>();
        for (GalaxyDef galaxy : session.universe.galaxies()) {
            for (SystemDef system : galaxy.systems) {
                for (SectorDef sector : system.sectors) {
                    ids.add(sector.id);
                }
            }
        }
        int index = ids.indexOf(session.currentSector.id);
        if (index < 0 || ids.size() < 2) {
            return null;
        }
        int next = (index + delta + ids.size()) % ids.size();
        return ids.get(next);
    }
}
