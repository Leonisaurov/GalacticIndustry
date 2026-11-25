// Fragmento de mineral flotando en el espacio (OreFragment).
import { Vector2 } from "../gdx/Vector2.js";
import { Color } from "../gdx/Color.js";
import { MathUtils } from "../gdx/MathUtils.js";
import { COMMODITY } from "./Commodity.js";

export const FRAGMENT_RADIUS = 7;
export const FRAGMENT_LIFE = 90;
export const FRAGMENT_CAPTURE_PAD = 6;

const HIELO_C = new Color(0.68, 0.90, 1, 1);
const SILICATO_C = new Color(0.78, 0.80, 0.82, 1);
const HIERRO_C = new Color(0.82, 0.55, 0.42, 1);
const COBRE_C = new Color(1, 0.62, 0.32, 1);
const TITANIO_C = new Color(0.62, 0.76, 0.92, 1);
const ORO_C = new Color(1, 0.85, 0.35, 1);

export class OreFragment {
  static RADIUS = FRAGMENT_RADIUS;
  static LIFE = FRAGMENT_LIFE;
  static CAPTURE_PAD = FRAGMENT_CAPTURE_PAD;

  constructor(x, y, commodity, amount, vx, vy, life = FRAGMENT_LIFE) {
    this.pos = new Vector2(x, y);
    this.commodity = commodity;
    this.amount = Math.max(1, amount);
    this.vel = new Vector2(vx, vy);
    this.life = Math.max(0.01, life);
    this.spin = MathUtils.random(-140, 140);
    this.rot = MathUtils.random(360);
    // Buffers del prisma reutilizados (S-167: sin alloc new Array(6) por frame).
    this.px = new Array(6);
    this.py = new Array(6);
  }

  lifeRemaining() { return this.life; }
  /** Alias paridad Java OreFragment.life(). */
  life() { return this.life; }

  update(dt) {
    this.pos.mulAdd(this.vel, dt);
    this.vel.scl(0.995);
    this.rot += this.spin * dt;
    this.life -= dt;
    return this.life > 0;
  }

  /** Intenta meter el fragmento completo en la bodega. */
  collect(cargo) {
    return cargo != null && cargo.addExact(this.commodity, this.amount);
  }

  draw(shapes) {
    const blink = this.life < 8 && (Math.floor(this.life * 4) % 2 === 0) ? 0.45 : 1;
    const base = OreFragment.colorFor(this.commodity);
    const size = FRAGMENT_RADIUS * (0.85 + 0.25 * MathUtils.sin(this.rot * MathUtils.degreesToRadians * 2));

    shapes.setColor(0.02, 0.03, 0.06, 0.75 * blink);
    shapes.circle(this.pos.x, this.pos.y + 1.5, size * 1.15, 8);

    const a0 = this.rot * MathUtils.degreesToRadians;
    const vx = this.px, vy = this.py;
    for (let i = 0; i < 6; i++) {
      const ang = a0 + i * 60 * MathUtils.degreesToRadians;
      const r = size * (i % 2 === 0 ? 1 : 0.62);
      vx[i] = this.pos.x + MathUtils.cos(ang) * r;
      vy[i] = this.pos.y + MathUtils.sin(ang) * r;
    }
    shapes.setColor(base.r * 0.30, base.g * 0.30, base.b * 0.32, 0.95 * blink);
    for (let i = 0; i < 6; i++) {
      const j = (i + 1) % 6;
      shapes.triangle(this.pos.x, this.pos.y, vx[i], vy[i], vx[j], vy[j]);
    }
    shapes.setColor(base.r, base.g, base.b, 0.96 * blink);
    shapes.triangle(this.pos.x, this.pos.y, vx[5], vy[5], vx[0], vy[0]);
    shapes.triangle(this.pos.x, this.pos.y, vx[0], vy[0], vx[1], vy[1]);
    shapes.setColor(base.r * 0.52, base.g * 0.52, base.b * 0.55, 0.96 * blink);
    shapes.triangle(this.pos.x, this.pos.y, vx[2], vy[2], vx[3], vy[3]);
    shapes.triangle(this.pos.x, this.pos.y, vx[3], vy[3], vx[4], vy[4]);
    shapes.setColor(1, 1, 1, 0.75 * blink);
    shapes.rectLine(vx[5], vy[5], vx[0], vy[0], 1.4);
    shapes.setColor(1, 1, 1, 0.85 * blink);
    shapes.circle(this.pos.x, this.pos.y, size * 0.18, 8);
  }

  drawGlow(batch, art) {
    const base = OreFragment.colorFor(this.commodity);
    const blink = this.life < 8 && (Math.floor(this.life * 4) % 2 === 0) ? 0.4 : 1;
    art.glow(batch, this.pos.x, this.pos.y, FRAGMENT_RADIUS * 3.6, base, 0.20 * blink);
    art.glow(batch, this.pos.x, this.pos.y, FRAGMENT_RADIUS * 1.5, Color.WHITE, 0.10 * blink);
  }

  static colorFor(commodity) {
    if (commodity == null) return SILICATO_C;
    switch (commodity.name) {
      case "HIELO": return HIELO_C;
      case "HIERRO": return HIERRO_C;
      case "COBRE": return COBRE_C;
      case "TITANIO": return TITANIO_C;
      case "ORO": return ORO_C;
      default: return SILICATO_C;
    }
  }
}
