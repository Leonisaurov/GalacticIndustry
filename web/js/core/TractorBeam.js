// Rayo tractor (TractorBeam): atrae fragmentos cercanos para recogerlos por contacto.
import { GdxArray } from "../gdx/GdxArray.js";
import { MathUtils } from "../gdx/MathUtils.js";

export const BASE_RANGE = 140;
export const RANGE_PER_LEVEL = 25;
export const BASE_SPEED = 120;
export const SPEED_PER_LEVEL = 30;
export const MAX_PULL_SPEED = 260;
/** Energía por segundo mientras atrae al menos un fragmento. */
export const DRAIN_PER_SEC = 1.5;
export const BASE_TARGETS = 2;

export class TractorBeam {
  static BASE_RANGE = BASE_RANGE;
  static RANGE_PER_LEVEL = RANGE_PER_LEVEL;
  static BASE_SPEED = BASE_SPEED;
  static SPEED_PER_LEVEL = SPEED_PER_LEVEL;
  static MAX_PULL_SPEED = MAX_PULL_SPEED;
  static DRAIN_PER_SEC = DRAIN_PER_SEC;
  static BASE_TARGETS = BASE_TARGETS;

  constructor() {
    /** Fragmentos atraídos en el último frame (array reutilizado). */
    this.targets = new GdxArray();
    this._level = 0;
    this.rangeBonus = 0;
    this._active = false;
  }

  /** Java: tractor.active() — método. */
  active() { return this._active; }

  setLevel(level) { this._level = Math.max(0, level | 0); }
  level() { return this._level; }
  setRangeBonus(bonus) { this.rangeBonus = Math.max(0, bonus); }
  range() { return BASE_RANGE + RANGE_PER_LEVEL * this._level + this.rangeBonus; }
  speed() { return BASE_SPEED + SPEED_PER_LEVEL * this._level; }

  /** Fragmentos que puede atraer a la vez. */
  capacity() { return BASE_TARGETS + this._level; }

  update(dt, ship, fragments) {
    this.targets.clear();
    this._active = false;
    if (dt <= 0 || !ship || !fragments || fragments.size === 0) return false;
    if (!ship.capacitor.hasEnergy()) return false;
    const range = this.range();
    const speed = this.speed();
    const accel = speed * 1.8;
    const candidates = [];
    for (let i = 0; i < fragments.size; i++) {
      const f = fragments.get(i);
      const dx = ship.pos.x - f.pos.x;
      const dy = ship.pos.y - f.pos.y;
      const dist2 = dx * dx + dy * dy;
      if (dist2 > range * range) continue;
      candidates.push({ f, dist2 });
    }
    candidates.sort((a, b) => a.dist2 - b.dist2);
    for (const c of candidates) {
      if (this.targets.size >= this.capacity()) break;
      const f = c.f;
      const dx = ship.pos.x - f.pos.x;
      const dy = ship.pos.y - f.pos.y;
      const dist = Math.sqrt(c.dist2);
      if (dist > 0.001) {
        f.vel.x += (dx / dist) * accel * dt;
        f.vel.y += (dy / dist) * accel * dt;
        const vlen = f.vel.len();
        if (vlen > MAX_PULL_SPEED) f.vel.scl(MAX_PULL_SPEED / vlen);
      }
      this.targets.add(f);
    }
    this._active = this.targets.size > 0;
    return this._active;
  }

  stop() { this._active = false; this.targets.clear(); }
}
