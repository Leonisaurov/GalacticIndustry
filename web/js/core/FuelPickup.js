// Bidón de combustible flotando en el mundo (FuelPickup).
import { Vector2 } from "../gdx/Vector2.js";
import { Color } from "../gdx/Color.js";
import { MathUtils } from "../gdx/MathUtils.js";
import { roundRect } from "../render/Visuals.js";

export const FUEL_RADIUS = 12;
export const FUEL_LIFE = 30;
export const FUEL_AMOUNT = 40;
export const FUEL_CAPTURE_PAD = 6;

const GLOW = new Color(0.30, 1, 0.55, 1);

export class FuelPickup {
  static RADIUS = FUEL_RADIUS;
  static LIFE = FUEL_LIFE;
  static AMOUNT = FUEL_AMOUNT;
  static CAPTURE_PAD = FUEL_CAPTURE_PAD;

  constructor(x, y, life = FUEL_LIFE) {
    this.pos = new Vector2(x, y);
    this.life = life;
    this.bob = MathUtils.random(0, MathUtils.PI2);
  }

  lifeRemaining() { return this.life; }

  update(dt) {
    this.life -= dt;
    this.bob += dt * 3;
    return this.life > 0;
  }

  draw(shapes) {
    const y = this.pos.y + MathUtils.sin(this.bob) * 4;
    const blink = this.life < 5 && (Math.floor(this.life * 4) % 2 === 0) ? 0.45 : 1;
    const pulse = 0.75 + 0.25 * MathUtils.sin(this.bob * 1.7);

    for (let i = 0; i < 10; i++) {
      const a = i * 36 + this.bob * 8;
      const rr = FUEL_RADIUS * 1.85 + MathUtils.sin(this.bob * 2 + i) * 2;
      shapes.setColor(0.25, 0.95, 0.5, 0.18 * pulse * blink);
      shapes.circle(this.pos.x + MathUtils.cosDeg(a) * rr, y + MathUtils.sinDeg(a) * rr, 2.4, 5);
    }

    shapes.setColor(0.03, 0.10, 0.06, 0.9 * blink);
    roundRect(shapes, this.pos.x - 10, y - 14, 20, 28, 6);
    shapes.setColor(0.16, 0.78, 0.38, 0.98 * blink);
    roundRect(shapes, this.pos.x - 8.5, y - 12.5, 17, 25, 5);
    shapes.setColor(0.55, 1, 0.70, 0.55 * blink);
    roundRect(shapes, this.pos.x - 6.5, y - 9.5, 4, 19, 2);
    shapes.setColor(0.06, 0.35, 0.18, 0.9 * blink);
    shapes.rect(this.pos.x - 8.5, y + 2.5, 17, 4);
    shapes.setColor(0.65, 1, 0.75, 0.95 * blink);
    shapes.rect(this.pos.x - 3.5, y + 12, 7, 4);
    shapes.setColor(1, 1, 1, 0.95 * blink);
    shapes.rect(this.pos.x - 5, y - 1.5, 10, 3);
    shapes.rect(this.pos.x - 1.5, y - 5, 3, 10);
  }

  drawGlow(batch, art) {
    const y = this.pos.y + MathUtils.sin(this.bob) * 4;
    const pulse = 0.72 + 0.28 * MathUtils.sin(this.bob * 1.7);
    const blink = this.life < 5 && (Math.floor(this.life * 4) % 2 === 0) ? 0.4 : 1;
    art.glow(batch, this.pos.x, y, FUEL_RADIUS * 5.2, GLOW, 0.22 * pulse * blink);
    art.glow(batch, this.pos.x, y, FUEL_RADIUS * 2.4, Color.WHITE, 0.16 * pulse * blink);
  }
}
