// Objetivo de navegación conocido (NavTarget). La brújula avanzada y el
// mapa local comparten este registro; no revela entidades fuera del
// alcance.
import { Vector2 } from "../gdx/Vector2.js";

export const NAV_TYPE = Object.freeze({
  MOTHERSHIP: "MOTHERSHIP",
  STATION: "STATION",
  ASTEROID: "ASTEROID",
  FUEL: "FUEL",
  DESTINATION: "DESTINATION",
  POINT: "POINT",
});

export class NavTarget {
  static Type = NAV_TYPE;

  constructor(type, id, label, x, y) {
    this.type = type == null ? NAV_TYPE.POINT : type;
    this.id = id == null ? "" : id;
    this.label = label == null ? "" : label;
    this.pos = new Vector2(x, y);
    /** Referencia viva para validar que el objetivo sigue existiendo. */
    this.ref = null;
  }

  static ofStation(station, mothership) {
    if (station == null) return null;
    const target = new NavTarget(mothership ? NAV_TYPE.MOTHERSHIP : NAV_TYPE.STATION,
      station.def.name, station.def.name, station.pos.x, station.pos.y);
    target.ref = station;
    return target;
  }

  static ofAsteroid(asteroid) {
    if (asteroid == null) return null;
    const target = new NavTarget(NAV_TYPE.ASTEROID,
      "rock@" + asteroid.seed, "ASTEROIDE " + asteroid.type.name,
      asteroid.pos.x, asteroid.pos.y);
    target.ref = asteroid;
    return target;
  }

  static ofFuel(pickup) {
    if (pickup == null) return null;
    const target = new NavTarget(NAV_TYPE.FUEL,
      "fuel@" + (pickup.pos.x + ":" + pickup.pos.y),
      "BIDON", pickup.pos.x, pickup.pos.y);
    target.ref = pickup;
    return target;
  }

  sync() {
    if (this.ref && this.ref.pos) this.pos.set(this.ref.pos);
  }

  /** Comprueba que la entidad referenciada sigue viva en el mundo. */
  alive(world) {
    if (world == null) return false;
    if (this.ref == null) return true;
    const r = this.ref;
    if (this.type === NAV_TYPE.STATION || this.type === NAV_TYPE.MOTHERSHIP) {
      return r === world.station || r === world.playerStation;
    }
    if (this.type === NAV_TYPE.ASTEROID) {
      return world.asteroids && typeof world.asteroids.contains === "function"
        && world.asteroids.contains(r, true);
    }
    if (this.type === NAV_TYPE.FUEL) {
      return world.fuel && typeof world.fuel.contains === "function"
        && world.fuel.contains(r, true);
    }
    return true;
  }
}
