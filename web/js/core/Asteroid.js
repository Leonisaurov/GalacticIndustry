// Meteorito irregular con facetas, cráteres y vetas (Asteroid).
import { Vector2 } from "../gdx/Vector2.js";
import { Color } from "../gdx/Color.js";
import { MathUtils } from "../gdx/MathUtils.js";
import { Random } from "../gdx/Random.js";
import { ASTEROID_TYPE, AsteroidType } from "./AsteroidType.js";
import { COMMODITY } from "./Commodity.js";
import { Cargo } from "./Cargo.js";

export const SMALL = 0, MEDIUM = 1, LARGE = 2;
const SIDES = 9;
const LIGHT_DEG = 135;
const VEINS = 3;
const VEIN_STEPS = 4;

const f2i = (() => {
  const buf = new ArrayBuffer(4);
  const f32 = new Float32Array(buf);
  const i32 = new Int32Array(buf);
  return (f) => { f32[0] = f; return i32[0]; };
})();

const ASTEROID_TYPES_ORDINAL = [ASTEROID_TYPE.C, ASTEROID_TYPE.S, ASTEROID_TYPE.M];

const VEIN_C = new Color(0.48, 0.95, 1, 1);
const VEIN_S = new Color(0.83, 0.80, 0.60, 1);
const VEIN_M = new Color(0.98, 0.72, 0.26, 1);
const FLASH_GLOW = new Color(1, 0.95, 0.75, 1);

const wrap64 = (x) => {
  let h = x & 0xffffffffffffffffn;
  if (h >= 1n << 63n) h -= 1n << 64n;
  return h;
};


export class Asteroid {
  static SMALL = SMALL;
  static MEDIUM = MEDIUM;
  static LARGE = LARGE;

  /** (x, y, size) — roca C con semilla por posición. */
  static create(x, y, size) {
    return new Asteroid(x, y, size, ASTEROID_TYPE.C, -1, -1, Asteroid.seedFrom(x, y, size, ASTEROID_TYPE.C));
  }

  constructor(x, y, size, type = ASTEROID_TYPE.C, reserve = -1, maxReserve = -1, seed = null) {
    this.pos = new Vector2(x, y);
    this.vel = new Vector2();
    this.size = size;
    this.seed = seed == null ? Asteroid.seedFrom(x, y, size, type) : BigInt(seed);
    this.type = type ?? ASTEROID_TYPE.C;
    this.radius = size === SMALL ? 12 : size === MEDIUM ? 22 : 34;
    this.hp = size === SMALL ? 1 : size === MEDIUM ? 2 : 4;
    const random = new Random(this.seed);
    const rolledReserve = reserve >= 0 ? reserve : AsteroidType.rollReserve(this.type, random);
    this.maxReserve = Math.max(rolledReserve, maxReserve);
    this.reserve = Math.min(rolledReserve, this.maxReserve);
    this.mineralUnits = new Array(this.type.minerals.length).fill(0);
    this._rebuildComposition();
    this.vel.set(random.nextFloat() * 2 - 1, random.nextFloat() * 2 - 1)
      .nor().scl(15 + random.nextFloat() * 65);
    this.spin = -60 + random.nextFloat() * 120;
    const minOff = this.type === ASTEROID_TYPE.C ? 0.80 : this.type === ASTEROID_TYPE.M ? 0.62 : 0.74;
    const rangeOff = this.type === ASTEROID_TYPE.C ? 0.20 : this.type === ASTEROID_TYPE.M ? 0.46 : 0.26;
    this.offsets = new Array(SIDES);
    for (let i = 0; i < SIDES; i++) {
      this.offsets[i] = minOff + random.nextFloat() * rangeOff;
    }
    this.craterCount = 1 + (size === LARGE ? 3 : size === MEDIUM ? 1 : 0);
    this.craterAng = new Array(this.craterCount);
    this.craterDist = new Array(this.craterCount);
    this.craterRad = new Array(this.craterCount);
    for (let i = 0; i < this.craterCount; i++) {
      this.craterAng[i] = random.nextFloat() * 360;
      this.craterDist[i] = 0.12 + random.nextFloat() * 0.43;
      this.craterRad[i] = 0.13 + random.nextFloat() * 0.13;
    }
    this.veinA = new Array(VEINS * VEIN_STEPS);
    this.veinR = new Array(VEINS * VEIN_STEPS);
    for (let v = 0; v < VEINS; v++) {
      let ang = random.nextFloat() * 360;
      let rad = 0.10 + random.nextFloat() * 0.20;
      for (let k = 0; k < VEIN_STEPS; k++) {
        this.veinA[v * VEIN_STEPS + k] = ang;
        this.veinR[v * VEIN_STEPS + k] = rad;
        rad = Math.min(0.92, rad + 0.16 + random.nextFloat() * 0.10);
        ang += random.nextFloat() * 40 - 20;
      }
    }
    this.flash = 0;
    /** La roca ya ha cruzado el campo de contención. */
    this.contained = false;
    this._rot = 0;
    this.poly = new Array(SIDES * 2).fill(0);
  }

  /** Semilla estable para que una roca sea reproducible desde su posición y tipo. */
  static seedFrom(x, y, size, type) {
    const seed = wrap64(
      BigInt(f2i(x)) * 73856093n
      ^ BigInt(f2i(y)) * 19349663n
      ^ BigInt(size + 1) * 83492791n
      ^ BigInt((type ? ASTEROID_TYPES_ORDINAL.indexOf(type) : 0) + 1) * 2654435761n
    );
    return seed === 0n ? 1n : seed;
  }

  hardness() { return this.type.hardness; }
  compositionFraction(c) { return AsteroidType.fraction(this.type, c); }

  /** Extrae hasta {@code amount} UM de reserva y devuelve lo extraído. */
  takeReserve(amount) {
    const requested = Math.min(this.reserve, Math.max(0, amount));
    if (requested <= 0) return 0;
    const batch = this.compositionBatch(requested);
    return this.commitExtraction(batch, requested);
  }

  depleted() { return this.reserve <= 0; }

  /**
   * Reparte {@code units} UM tomando de la composición precalculada de la
   * roca. No modifica la reserva; el llamador confirma con commitExtraction().
   */
  compositionBatch(units) {
    const requested = Math.min(Math.max(0, units), this.reserve);
    const batch = new Array(this.type.minerals.length);
    let left = requested;
    for (let i = 0; i < this.type.minerals.length; i++) {
      const amount = Math.min(left, this.mineralUnits[i]);
      batch[i] = new Cargo(this.type.minerals[i], amount);
      left -= amount;
    }
    return batch;
  }

  /** Confirma una extracción ya repartida. */
  commitExtraction(batch, units) {
    const committed = Math.min(Math.max(0, units), this.reserve);
    if (batch != null) {
      for (let i = 0; i < this.mineralUnits.length && i < batch.length; i++) {
        this.mineralUnits[i] = Math.max(0, this.mineralUnits[i] - batch[i].amount);
      }
    }
    this.reserve -= committed;
    return committed;
  }

  /**
   * Recalcula la composición pendiente a partir de la reserva extraída.
   */
  _rebuildComposition() {
    const full = new Array(this.type.minerals.length).fill(0);
    const remainders = new Array(this.type.minerals.length).fill(0);
    let assigned = 0;
    for (let i = 0; i < this.type.minerals.length; i++) {
      const exact = this.maxReserve * this.type.fractions[i];
      const base = Math.floor(exact + 0.0001);
      full[i] = base;
      remainders[i] = exact - base;
      assigned += base;
    }
    let left = this.maxReserve - assigned;
    const used = new Array(this.type.minerals.length).fill(false);
    while (left > 0) {
      let pick = -1;
      let best = -1;
      for (let i = 0; i < remainders.length; i++) {
        if (!used[i] && remainders[i] > best) { best = remainders[i]; pick = i; }
      }
      if (pick < 0) {
        used.fill(false);
        continue;
      }
      full[pick]++;
      used[pick] = true;
      left--;
    }
    let mined = Math.max(0, this.maxReserve - this.reserve);
    for (let i = 0; i < this.mineralUnits.length; i++) {
      const take = Math.min(mined, full[i]);
      full[i] -= take;
      mined -= take;
      this.mineralUnits[i] = full[i];
    }
  }

  update(dt) {
    this.pos.mulAdd(this.vel, dt);
    this._rot += this.spin * dt;
    if (this.flash > 0) this.flash -= dt;
  }

  hit(point, otherRadius) {
    const r = this.radius + otherRadius;
    return this.pos.dst2(point) < r * r;
  }

  draw(shapes) {
    for (let i = 0; i < SIDES; i++) {
      const r = this.radius * this.offsets[i];
      const a = this._rot + i * 360 / SIDES;
      this.poly[i * 2] = this.pos.x + MathUtils.cosDeg(a) * r;
      this.poly[i * 2 + 1] = this.pos.y + MathUtils.sinDeg(a) * r;
    }

    const flashT = MathUtils.clamp(this.flash / 0.08, 0, 1);

    // Silueta exterior algo mayor, para separar la roca del fondo.
    const sil = 0.95;
    if (this.type === ASTEROID_TYPE.C) shapes.setColor(0.16, 0.19, 0.24, sil);
    else if (this.type === ASTEROID_TYPE.M) shapes.setColor(0.21, 0.18, 0.13, sil);
    else shapes.setColor(0.22, 0.19, 0.16, sil);
    for (let i = 0; i < SIDES; i++) {
      const next = (i + 1) % SIDES;
      const ax = this.pos.x + (this.poly[i * 2] - this.pos.x) * 1.06;
      const ay = this.pos.y + (this.poly[i * 2 + 1] - this.pos.y) * 1.06;
      const bx = this.pos.x + (this.poly[next * 2] - this.pos.x) * 1.06;
      const by = this.pos.y + (this.poly[next * 2 + 1] - this.pos.y) * 1.06;
      shapes.triangle(this.pos.x, this.pos.y, ax, ay, bx, by);
    }

    const tint = [0, 0, 0];
    Asteroid._typeTint(this.type, tint);
    for (let i = 0; i < SIDES; i++) {
      const next = (i + 1) % SIDES;
      const mid = this._rot + (i + 0.5) * 360 / SIDES;
      const lit = 0.50 + 0.50 * Math.max(0, MathUtils.cosDeg(mid - LIGHT_DEG));
      let r = 0.72 * lit * tint[0];
      let g = 0.66 * lit * tint[1];
      let b = 0.62 * lit * tint[2];
      r += 0.04 * (1 - lit);
      g += 0.05 * (1 - lit);
      b += 0.08 * (1 - lit);
      if (flashT > 0) {
        r += (1 - r) * flashT;
        g += (1 - g) * flashT;
        b += (1 - b) * flashT;
      }
      shapes.setColor(r, g, b, 1);
      shapes.triangle(this.pos.x, this.pos.y,
        this.poly[i * 2], this.poly[i * 2 + 1],
        this.poly[next * 2], this.poly[next * 2 + 1]);
      if (lit > 0.82) {
        shapes.setColor(0.88, 0.83, 0.74, 0.40 + 0.3 * flashT);
        shapes.rectLine(this.poly[i * 2], this.poly[i * 2 + 1],
          this.poly[next * 2], this.poly[next * 2 + 1], 1.4);
      }
    }

    // Vetas de mineral: el brillo se agota con la reserva.
    const vf = this.maxReserve > 0 ? MathUtils.clamp(this.reserve / this.maxReserve, 0, 1) : 0;
    if (vf > 0.04) {
      const vc = Asteroid._veinColor(this.type);
      const vAlpha = (0.25 + 0.75 * vf) * (0.75 + 0.55 * flashT);
      shapes.setColor(vc.r, vc.g, vc.b, Math.min(1, vAlpha));
      for (let v = 0; v < VEINS; v++) {
        for (let k = 0; k < VEIN_STEPS - 1; k++) {
          const a0 = this._rot + this.veinA[v * VEIN_STEPS + k];
          const r0 = this.radius * this.veinR[v * VEIN_STEPS + k];
          const a1 = this._rot + this.veinA[v * VEIN_STEPS + k + 1];
          const r1 = this.radius * this.veinR[v * VEIN_STEPS + k + 1];
          shapes.rectLine(this.pos.x + MathUtils.cosDeg(a0) * r0,
            this.pos.y + MathUtils.sinDeg(a0) * r0,
            this.pos.x + MathUtils.cosDeg(a1) * r1,
            this.pos.y + MathUtils.sinDeg(a1) * r1, 1.6);
        }
      }
    }

    for (let i = 0; i < this.craterCount; i++) {
      const a = this._rot + this.craterAng[i];
      const cx = this.pos.x + MathUtils.cosDeg(a) * this.radius * this.craterDist[i];
      const cy = this.pos.y + MathUtils.sinDeg(a) * this.radius * this.craterDist[i];
      const cr = this.radius * this.craterRad[i];
      shapes.setColor(0.20, 0.18, 0.19, 0.85);
      shapes.circle(cx, cy, cr, 12);
      shapes.setColor(0.78, 0.72, 0.66, 0.35 + 0.3 * flashT);
      shapes.circle(cx - cr * 0.22, cy + cr * 0.20, cr * 0.62, 10);
      shapes.setColor(0.30, 0.27, 0.27, 0.9);
      shapes.circle(cx - cr * 0.18, cy + cr * 0.16, cr * 0.45, 10);
    }
  }

  drawGlow(batch, art) {
    if (this.flash > 0) {
      const t = MathUtils.clamp(this.flash / 0.08, 0, 1);
      art.glow(batch, this.pos.x, this.pos.y, this.radius * 3.2, FLASH_GLOW, 0.45 * t);
    }
    const vf = this.maxReserve > 0 ? MathUtils.clamp(this.reserve / this.maxReserve, 0, 1) : 0;
    if (vf > 0.06) {
      const vc = Asteroid._veinColor(this.type);
      for (let v = 0; v < VEINS; v++) {
        const a = this._rot + this.veinA[v * VEIN_STEPS + VEIN_STEPS - 1];
        const r = this.radius * this.veinR[v * VEIN_STEPS + VEIN_STEPS - 1];
        art.glow(batch, this.pos.x + MathUtils.cosDeg(a) * r,
          this.pos.y + MathUtils.sinDeg(a) * r, this.radius * 0.9, vc, 0.17 * vf);
      }
    }
  }

  static _veinColor(type) {
    if (type === ASTEROID_TYPE.S) return VEIN_S;
    if (type === ASTEROID_TYPE.M) return VEIN_M;
    return VEIN_C;
  }

  static _typeTint(type, tint) {
    if (type === ASTEROID_TYPE.S) {
      tint[0] = 1.06; tint[1] = 0.97; tint[2] = 0.82;
    } else if (type === ASTEROID_TYPE.M) {
      tint[0] = 1.02; tint[1] = 0.94; tint[2] = 0.74;
    } else {
      tint[0] = 0.72; tint[1] = 0.83; tint[2] = 1.05;
    }
    return tint;
  }
}

