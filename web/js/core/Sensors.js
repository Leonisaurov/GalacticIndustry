// Alcance y conocimiento de sensores (Sensors). RADAR amplía un 70 % el
// alcance base; asteroides y bidones solo se conocen dentro del alcance.
import { Vector2 } from "../gdx/Vector2.js";
import { NavTarget, NAV_TYPE } from "./NavTarget.js";
import { FuelPickup } from "./FuelPickup.js";

export const BASE_RANGE = 1100;
export const RADAR_BONUS = 0.70;
/** Margen táctil mínimo para seleccionar un contacto. */
export const TOUCH_SLOP = 44;

export const Sensors = {
  BASE_RANGE,
  RADAR_BONUS,
  TOUCH_SLOP,

  range(upgrades) {
    let range = BASE_RANGE;
    if (upgrades != null && upgrades.loadout && upgrades.loadout.hasRadar()) {
      range *= 1 + RADAR_BONUS;
    }
    return range;
  },

  inRange(x, y, origin, range) {
    if (origin == null) return false;
    const dx = x - origin.x;
    const dy = y - origin.y;
    return dx * dx + dy * dy <= range * range;
  },

  inRangeWorld(world, upgrades, x, y) {
    return world != null && Sensors.inRange(x, y, world.ship.pos,
      Sensors.range(upgrades));
  },

  /** Asteroide o bidón más cercano al toque, dentro del alcance. */
  pick(world, upgrades, point) {
    if (world == null || point == null) return null;
    const range = Sensors.range(upgrades);
    let bestRock = null;
    let bestDist = TOUCH_SLOP;
    for (let i = 0; i < world.asteroids.size; i++) {
      const a = world.asteroids.get(i);
      if (!Sensors.inRange(a.pos.x, a.pos.y, world.ship.pos, range)) continue;
      const d = a.pos.dst(point) - a.radius;
      if (d < bestDist) {
        bestDist = d;
        bestRock = a;
      }
    }
    let bestFuel = null;
    let bestFuelDist = TOUCH_SLOP;
    for (let i = 0; i < world.fuel.size; i++) {
      const f = world.fuel.get(i);
      if (!Sensors.inRange(f.pos.x, f.pos.y, world.ship.pos, range)) continue;
      const d = f.pos.dst(point) - FuelPickup.RADIUS;
      if (d < bestFuelDist) {
        bestFuelDist = d;
        bestFuel = f;
      }
    }
    if (bestRock != null && (bestFuel == null || bestDist <= bestFuelDist)) {
      return NavTarget.ofAsteroid(bestRock);
    }
    return bestFuel == null ? null : NavTarget.ofFuel(bestFuel);
  },
};
