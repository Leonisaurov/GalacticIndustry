// Construcción y colocación del núcleo de la estación personal (ConstructionService).
import { COMMODITY } from "./Commodity.js";
import { Vector2 } from "../gdx/Vector2.js";

export const CORE_CREDITS = 300;
export const CORE_HIERRO = 25;
export const CORE_COBRE = 10;
export const CORE_SILICATO = 20;
export const STATION_CLEARANCE = 200;
export const BORDER_MARGIN = 180;

export const ConstructionService = {
  CORE_CREDITS, CORE_HIERRO, CORE_COBRE, CORE_SILICATO, STATION_CLEARANCE, BORDER_MARGIN,

  canBuild(session, x, y) {
    if (!session || !session.playerStation) return { ok: false, error: "SIN ESTACION" };
    if (session.playerStation.built()) return { ok: false, error: "YA EXISTE UNA BASE" };
    const world = session.sector;
    if (!world || !session.currentSector) return { ok: false, error: "SIN SECTOR" };
    if (world.outsideSector(x, y)
        || x < -world.halfWidth() + BORDER_MARGIN
        || x > world.halfWidth() - BORDER_MARGIN
        || y < -world.halfHeight() + BORDER_MARGIN
        || y > world.halfHeight() - BORDER_MARGIN) {
      return { ok: false, error: "FUERA DEL SECTOR" };
    }
    if (world.station != null
        && world.station.distanceTo(new Vector2(x, y)) < world.station.def.dockRadius + STATION_CLEARANCE) {
      return { ok: false, error: "DEMASIADO CERCA DE LA NODRIZA" };
    }
    if (session.upgrades().coins() < CORE_CREDITS) return { ok: false, error: "FALTAN CREDITOS" };
    const cargo = session.ship().cargo;
    if (cargo.amount(COMMODITY.HIERRO) < CORE_HIERRO
        || cargo.amount(COMMODITY.COBRE) < CORE_COBRE
        || cargo.amount(COMMODITY.SILICATO) < CORE_SILICATO) {
      return { ok: false, error: "FALTAN MATERIALES" };
    }
    return { ok: true, error: "" };
  },

  buildCore(session, x, y) {
    const check = ConstructionService.canBuild(session, x, y);
    if (!check.ok) return check;
    session.upgrades().spendCoins(CORE_CREDITS);
    session.ship().cargo.removeExact(COMMODITY.HIERRO, CORE_HIERRO);
    session.ship().cargo.removeExact(COMMODITY.COBRE, CORE_COBRE);
    session.ship().cargo.removeExact(COMMODITY.SILICATO, CORE_SILICATO);
    session.playerStation.place(x, y, session.currentSector.id);
    return { ok: true, error: "" };
  },

  built(session) {
    return session != null && session.playerStation != null && session.playerStation.built();
  },
};
