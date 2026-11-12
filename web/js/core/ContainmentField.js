// Campo de contención de una estación (ContainmentField).
import { Vector2 } from "../gdx/Vector2.js";
import { MathUtils } from "../gdx/MathUtils.js";
import { Color } from "../gdx/Color.js";
import { Asteroid } from "./Asteroid.js";
import { OreFragment } from "./OreFragment.js";
import { COMMODITY } from "./Commodity.js";

export const SHATTER_SPEED = 42;
export const MAX_FRAGMENTS = 90;

const IMPACT_CORE = new Color(0.75, 0.95, 1, 1);
const IMPACT_WARM = new Color(1, 0.82, 0.42, 1);
const IMPACT_COLD = new Color(0.45, 0.72, 1, 1);

export class ContainmentField {
  static SHATTER_SPEED = SHATTER_SPEED;
  static MAX_FRAGMENTS = MAX_FRAGMENTS;

  constructor() {
    this.normal = new Vector2();
    this.tmp = new Vector2();
    /** Último punto de impacto, para HUD y telemetría. */
    this.lastImpact = new Vector2();
    this.impactFlash = 0;
    this.impacts = 0;
    this.lastBlocked = false;
    this.fieldDisabled = false;
  }

  clear() {
    this.impactFlash = 0;
    this.impacts = 0;
    this.lastBlocked = false;
    this.fieldDisabled = false;
    this.lastImpact.set(0, 0);
  }

  update(dt, world) {
    if (!world || !world.station) return;
    this.impactFlash = Math.max(0, this.impactFlash - dt);
    const station = world.station;
    const ring = station.def.safeRadius;
    if (ring <= 0) return;
    const ring2 = ring * ring;
    this.fieldDisabled = !station.energy.active();
    for (let i = world.asteroids.size - 1; i >= 0; i--) {
      const a = world.asteroids.get(i);
      const dx = a.pos.x - station.pos.x;
      const dy = a.pos.y - station.pos.y;
      const d2 = dx * dx + dy * dy;
      if (d2 >= ring2) {
        a.contained = false;
        continue;
      }
      const dist = Math.max(0.001, Math.sqrt(d2));
      this.normal.set(dx / dist, dy / dist);
      const incoming = a.vel.x * this.normal.x + a.vel.y * this.normal.y < 0;
      if (!a.contained) {
        a.contained = true;
        if (!this._block(a, world, this.normal, incoming, dist, ring)) {
          continue;
        }
        if (this._shatter(a, world, incoming)) {
          world.asteroids.removeIndex(i);
          continue;
        }
      } else if (incoming) {
        if (!this._block(a, world, this.normal, true, dist, ring)) {
          continue;
        }
      }
      this._pushOut(a, station, ring, this.normal);
    }
  }

  _block(a, world, n, incoming, dist, ring) {
    const radialSpeed = Math.max(0, -(a.vel.x * n.x + a.vel.y * n.y));
    const tangential = Math.abs(a.vel.x * -n.y + a.vel.y * n.x);
    const magnitude = radialSpeed + tangential * 0.35;
    const sizeFactor = a.size === Asteroid.SMALL ? 0.6 : a.size === Asteroid.MEDIUM ? 1.4 : 2.6;
    if (!world.station.energy.impact(Math.max(0.4, magnitude * sizeFactor))) {
      this.lastBlocked = false;
      this.fieldDisabled = true;
      return false;
    }
    this.lastBlocked = true;
    this.impacts++;
    this.impactFlash = 0.45;
    const ix = world.station.pos.x + n.x * ring;
    const iy = world.station.pos.y + n.y * ring;
    this.lastImpact.set(ix, iy);

    world.fx.shock(ix, iy, IMPACT_CORE, 90 + a.radius * 2.2);
    world.fx.burst(ix, iy, IMPACT_WARM, 12 + a.size * 5, 190 + a.radius * 4);
    world.fx.burst(ix, iy, IMPACT_COLD, 8 + a.size * 3, 150);
    world.shake = Math.max(world.shake, a.size === Asteroid.LARGE ? 13 : 7);

    const vn = a.vel.x * n.x + a.vel.y * n.y;
    const tx = -n.y;
    const ty = n.x;
    const vt = a.vel.x * tx + a.vel.y * ty;
    const radialOut = Math.max(18, -vn);
    a.vel.set(n.x * radialOut + tx * vt * 0.72,
      n.y * radialOut + ty * vt * 0.72);
    a.vel.mulAdd(n, 14);
    a.flash = 0.10;
    return true;
  }

  _shatter(a, world, incoming) {
    if (a.size !== Asteroid.SMALL) return false;
    const speed = a.vel.len();
    if (speed < SHATTER_SPEED) return false;
    world.fx.burst(a.pos.x, a.pos.y, IMPACT_COLD, 14, 220);
    world.fx.burst(a.pos.x, a.pos.y, IMPACT_WARM, 8, 150);
    if (world.fragments.size < MAX_FRAGMENTS && a.reserve > 0) {
      const units = Math.min(a.reserve, 2);
      let total = 0;
      for (let i = 0; i < a.mineralUnits.length && total < units; i++) {
        const amount = Math.min(units - total, a.mineralUnits[i]);
        if (amount <= 0) continue;
        const commodity = a.type.minerals[i];
        this.tmp.set(a.vel).nor().scl(35).rotateDeg(MathUtils.random(-40, 40));
        world.fragments.add(new OreFragment(a.pos.x, a.pos.y, commodity, amount, this.tmp.x, this.tmp.y));
        total += amount;
      }
    }
    return true;
  }

  _pushOut(a, station, ring, n) {
    const limit = ring + a.radius * 0.5 + 2;
    a.pos.set(station.pos.x + n.x * limit, station.pos.y + n.y * limit);
  }
}
