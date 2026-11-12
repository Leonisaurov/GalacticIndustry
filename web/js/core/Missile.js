// Misil disparado por la nave (Missile).
import { Vector2 } from "../gdx/Vector2.js";
import { Color } from "../gdx/Color.js";

export const SPEED = 560;
export const LIFE = 1.1;
export const RADIUS = 3;

const GLOW = new Color(1, 0.55, 0.15, 1);

export class Missile {
  static SPEED = SPEED;
  static LIFE = LIFE;
  static RADIUS = RADIUS;

  constructor(x, y, dir, shipVel, damage) {
    this.pos = new Vector2(x, y);
    this.vel = dir.cpy().scl(SPEED).add(shipVel);
    this.damage = damage;
    this.life = LIFE;
  }

  remaining() { return this.life; }

  update(dt) {
    this.pos.mulAdd(this.vel, dt);
    this.life -= dt;
    return this.life > 0;
  }

  /** Brillo del misil (como en el APK). */
  drawGlow(batch, art) {
    const size = 16 + this.damage * 4;
    art.glow(batch, this.pos.x, this.pos.y, size, GLOW, 0.55);
    art.glow(batch, this.pos.x, this.pos.y, size * 0.45, Color.WHITE, 0.75);
  }

  draw(shapes) {
    const len = this.vel.len();
    const dx = len > 0.001 ? this.vel.x / len : 1;
    const dy = len > 0.001 ? this.vel.y / len : 0;
    const tail = 16 + this.damage * 2;

    shapes.setColor(1, 0.42, 0.10, 0.30);
    shapes.rectLine(this.pos.x, this.pos.y, this.pos.x - dx * tail, this.pos.y - dy * tail, 4.5);
    shapes.setColor(1, 0.78, 0.35, 0.55);
    shapes.rectLine(this.pos.x, this.pos.y, this.pos.x - dx * tail * 0.6, this.pos.y - dy * tail * 0.6, 2.2);

    shapes.setColor(1, 0.55, 0.15, 0.85);
    shapes.circle(this.pos.x, this.pos.y, RADIUS + this.damage * 0.55 + 1.5);
    shapes.setColor(1, 0.95, 0.65, 1);
    shapes.circle(this.pos.x, this.pos.y, RADIUS + this.damage * 0.35);
    shapes.setColor(Color.WHITE);
    shapes.circle(this.pos.x + dx * 1.2, this.pos.y + dy * 1.2, 1.6);
  }
}
