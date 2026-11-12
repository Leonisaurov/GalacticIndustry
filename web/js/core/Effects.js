// Partículas de explosiones, estelas y ondas de choque (Effects).
// Pool fijo preasignado; sin allocaciones por spawn.
import { MathUtils } from "../gdx/MathUtils.js";

export const MAX_PARTICLES = 520;
const MAX_SHOCKS = 24;

export const EFFECT_CATEGORY = Object.freeze({
  ENGINE: Object.freeze({ name: "ENGINE", quota: 120 }),
  MISSILE: Object.freeze({ name: "MISSILE", quota: 80 }),
  LEAK: Object.freeze({ name: "LEAK", quota: 60 }),
  IMPACT: Object.freeze({ name: "IMPACT", quota: 140 }),
  DEATH: Object.freeze({ name: "DEATH", quota: 120 }),
});

const CATEGORIES = [EFFECT_CATEGORY.ENGINE, EFFECT_CATEGORY.MISSILE, EFFECT_CATEGORY.LEAK, EFFECT_CATEGORY.IMPACT, EFFECT_CATEGORY.DEATH];
const CATEGORY_ORDINAL = new Map(CATEGORIES.map((c, i) => [c.name, i]));
const quotaOf = (category) => category.quota;
export const effectQuota = quotaOf;

export class Effects {
  static MAX_PARTICLES = MAX_PARTICLES;
  static MAX_SHOCKS = MAX_SHOCKS;
  static Category = EFFECT_CATEGORY;

  constructor() {
    this.pool = new Array(MAX_PARTICLES);
    this.alive = 0;
    this.catCount = new Array(CATEGORIES.length).fill(0);
    this.shockPool = new Array(MAX_SHOCKS);
    for (let i = 0; i < MAX_PARTICLES; i++) {
      this.pool[i] = { x: 0, y: 0, vx: 0, vy: 0, life: 0, maxLife: 1, size: 1, color: null, category: EFFECT_CATEGORY.IMPACT };
    }
    for (let i = 0; i < MAX_SHOCKS; i++) {
      this.shockPool[i] = { active: false, x: 0, y: 0, maxRadius: 0, life: 0, maxLife: 1, color: null };
    }
  }

  obtain(category) {
    const c = CATEGORY_ORDINAL.get(category.name);
    if (this.alive >= MAX_PARTICLES || this.catCount[c] >= category.quota) return null;
    const p = this.pool[this.alive];
    this.alive++;
    this.catCount[c]++;
    p.category = category;
    return p;
  }

  free(i) {
    const p = this.pool[i];
    this.catCount[CATEGORY_ORDINAL.get(p.category.name)]--;
    this.alive--;
    const last = this.pool[this.alive];
    this.pool[i] = last;
    this.pool[this.alive] = p;
  }

  activeCount(category) { return this.catCount[CATEGORY_ORDINAL.get(category.name)]; }
  quota(category) { return category.quota; }

  burst(x, y, color, count, speed, category = EFFECT_CATEGORY.IMPACT) {
    for (let i = 0; i < count; i++) {
      const p = this.obtain(category);
      if (p == null) return;
      p.x = x;
      p.y = y;
      const a = MathUtils.random(360);
      const s = MathUtils.random(speed * 0.25, speed);
      p.vx = MathUtils.cosDeg(a) * s;
      p.vy = MathUtils.sinDeg(a) * s;
      p.maxLife = MathUtils.random(0.28, 0.65);
      p.life = p.maxLife;
      p.size = MathUtils.random(2, 5.5);
      p.color = color;
      p.category = category;
    }
  }

  /** Chispa suelta para estelas de motor y de misiles. */
  trail(x, y, vx, vy, color, size, life, category = EFFECT_CATEGORY.IMPACT) {
    const p = this.obtain(category);
    if (p == null) return;
    p.x = x + MathUtils.random(-2, 2);
    p.y = y + MathUtils.random(-2, 2);
    p.vx = vx + MathUtils.random(-14, 14);
    p.vy = vy + MathUtils.random(-14, 14);
    p.maxLife = life;
    p.life = life;
    p.size = size;
    p.color = color;
    p.category = category;
  }

  /** Fogonazo: partícula grande, sin velocidad, para destellos iniciales. */
  flash(x, y, color, size, life) {
    const p = this.obtain(EFFECT_CATEGORY.DEATH);
    if (p == null) return;
    p.x = x;
    p.y = y;
    p.vx = 0;
    p.vy = 0;
    p.maxLife = life;
    p.life = life;
    p.size = size;
    p.color = color;
    p.category = EFFECT_CATEGORY.DEATH;
  }

  /** Onda expansiva circular. */
  shock(x, y, color, maxRadius) {
    for (let i = 0; i < MAX_SHOCKS; i++) {
      const s = this.shockPool[i];
      if (s.active) continue;
      s.active = true;
      s.x = x;
      s.y = y;
      s.maxRadius = maxRadius;
      s.maxLife = 0.42;
      s.life = s.maxLife;
      s.color = color;
      return;
    }
  }

  update(dt) {
    for (let i = this.alive - 1; i >= 0; i--) {
      const p = this.pool[i];
      p.life -= dt;
      if (p.life <= 0) { this.free(i); continue; }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      const drag = Math.max(0, 1 - 2.4 * dt);
      p.vx *= drag;
      p.vy *= drag;
    }
    for (const s of this.shockPool) {
      if (!s.active) continue;
      s.life -= dt;
      if (s.life <= 0) s.active = false;
    }
  }

  draw(shapes) {
    for (let i = 0; i < this.alive; i++) {
      const p = this.pool[i];
      const t = p.life / p.maxLife;
      shapes.setColor(p.color.r, p.color.g, p.color.b, t * t);
      shapes.circle(p.x, p.y, p.size * (0.35 + 0.65 * t) + 0.4, 6);
    }
    for (const s of this.shockPool) {
      if (!s.active) continue;
      const p = 1 - s.life / s.maxLife;
      const ease = 1 - (1 - p) * (1 - p);
      const radius = s.maxRadius * (0.12 + 0.88 * ease);
      const alpha = (1 - p) * (1 - p);
      for (let k = 0; k < 22; k++) {
        const a = k * (360 / 22) + p * 30;
        shapes.setColor(s.color.r, s.color.g, s.color.b, alpha * 0.85);
        shapes.circle(s.x + MathUtils.cosDeg(a) * radius,
          s.y + MathUtils.sinDeg(a) * radius, 1.8 + 2.2 * (1 - p), 5);
      }
    }
  }

  /** Versión luminosa de las partículas para la pasada aditiva. */
  drawGlow(batch, art) {
    for (let i = 0; i < this.alive; i++) {
      const p = this.pool[i];
      const t = p.life / p.maxLife;
      const size = p.size * (2.4 + 1.8 * t);
      if (p.category === EFFECT_CATEGORY.LEAK) {
        art.smoke(batch, p.x, p.y, size * 1.5, p.color, t * 0.32);
      } else if (p.category === EFFECT_CATEGORY.DEATH || p.category === EFFECT_CATEGORY.IMPACT) {
        art.spark(batch, p.x, p.y, size, p.color, t * 0.6);
      } else {
        art.glow(batch, p.x, p.y, size, p.color, t * 0.55);
      }
    }
    for (const s of this.shockPool) {
      if (!s.active) continue;
      const p = 1 - s.life / s.maxLife;
      const ease = 1 - (1 - p) * (1 - p);
      const radius = s.maxRadius * (0.12 + 0.88 * ease);
      const alpha = (1 - p) * (1 - p);
      for (let k = 0; k < 22; k++) {
        const a = k * (360 / 22) + p * 30;
        art.glow(batch, s.x + MathUtils.cosDeg(a) * radius,
          s.y + MathUtils.sinDeg(a) * radius, 10 * (1 - p) + 4, s.color, alpha * 0.5);
      }
    }
  }

  clear() {
    this.alive = 0;
    this.catCount.fill(0);
    for (const s of this.shockPool) s.active = false;
  }

  particleCount() { return this.alive; }
}

export const EFFECTS_MAX_PARTICLES = MAX_PARTICLES;
