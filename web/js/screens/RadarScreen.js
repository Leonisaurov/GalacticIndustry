// Radar circular (RadarScreen): el jugador en el centro, alcance real de los
// sensores y contactos conocidos. No revela entidades fuera del alcance ni
// inventa pilotos sin posición.
import { Color } from "../gdx/Color.js";
import { MathUtils } from "../gdx/MathUtils.js";
import { Button } from "../ui/Button.js";
import { SHIP_CATEGORY } from "../core/ShipSpec.js";
import { Ship, wrapDeg } from "../core/Ship.js";
import { PART } from "../core/ShipConstants.js";
import { Sensors } from "../core/Sensors.js";
import { FuelPickup } from "../core/FuelPickup.js";
import {
  Visuals, ACCENT, BTN_PRIMARY, BTN_SECONDARY, GOLD, GOOD, INFO,
  PANEL_EDGE, STEEL_LIGHT, TEXT, TEXT_DIM, TEXT_OFF, WARN,
} from "../render/Visuals.js";

const FLOOR = new Color(0.020, 0.030, 0.045, 1);
const RING = new Color(0.24, 0.52, 0.62, 0.55);
const GRID = new Color(0.16, 0.34, 0.40, 0.30);
const FINE_PANEL = new Color(0.030, 0.042, 0.058, 0.92);
const MAX_CONTACTS = 150;

export class RadarScreen {
  constructor(game, ui, batch, shapes, space) {
    this.game = game;
    this.ui = ui;
    this.batch = batch;
    this.shapes = shapes;
    this.space = space;
    this.filters = new Array(4).fill(null);
    this.btnClose = null;
    this.enabled = [true, true, true, true];
    this.message = "";
    this.cx = 0;
    this.cy = 0;
    this.radius = 1;
  }

  enter() {
    this.message = "";
    this.layout();
  }

  layout(w2, h2) {
    const w = w2 ?? this.game.hudView.getWorldWidth();
    const h = h2 ?? this.game.hudView.getWorldHeight();
    const u = this.game.u;
    this.cx = w * 0.5;
    this.cy = h * 0.54;
    this.radius = Math.min(w * 0.40, h * 0.30);
    const bw = Math.min(w * 0.42, 170 * u);
    const bh = 40 * u;
    const gap = 8 * u;
    const x0 = (w - bw * 2 - gap) * 0.5;
    const y0 = this.cy - this.radius - 96 * u;
    this.filters[0] = new Button("ASTEROIDES", x0, y0, bw, bh);
    this.filters[1] = new Button("BIDONES", x0 + bw + gap, y0, bw, bh);
    this.filters[2] = new Button("ESTACIONES", x0, y0 - bh - gap, bw, bh);
    this.filters[3] = new Button("OBJETIVO", x0 + bw + gap, y0 - bh - gap, bw, bh);
    this.btnClose = new Button("VOLVER", (w - bw) * 0.5, 30 * u, bw, 46 * u);
  }

  handle() {
    if (this.btnClose == null) {
      this.layout();
    }
    if (this.game.tapped(this.btnClose)) {
      this.game.closeRadar();
      return true;
    }
    for (let i = 0; i < this.filters.length; i++) {
      if (this.game.tapped(this.filters[i])) {
        this.enabled[i] = !this.enabled[i];
        return true;
      }
    }
    const input = this.game.screenInput;
    if (input.justTouched()) {
      for (let i = 0; i < 5; i++) {
        if (!input.isTouched(i)) continue;
        if (this._pick(input.getX(i), input.getY(i))) return true;
      }
    }
    return false;
  }

  /** Selecciona el contacto más cercano al toque dentro del radar. */
  _pick(sx, sy) {
    const dx = sx - this.cx;
    const dy = sy - this.cy;
    if (dx * dx + dy * dy > this.radius * this.radius) {
      return false;
    }
    const range = Sensors.range(this.game.upgrades);
    const scale = range / this.radius;
    const worldPoint = {
      x: this.game.world.ship.pos.x + dx * scale,
      y: this.game.world.ship.pos.y - dy * scale,
    };
    const target = Sensors.pick(this.game.world, this.game.upgrades, worldPoint);
    if (target == null) {
      return false;
    }
    this.game.setNavTarget(target);
    this.message = "OBJETIVO FIJADO";
    return true;
  }

  draw(w, h) {
    if (this.btnClose == null) {
      this.layout(w, h);
    }
    const u = this.game.u;
    const shapes = this.shapes;
    shapes.begin(0);
    Visuals.skyGradient(shapes, 0, 0, w, h);
    shapes.end();
    this.batch.begin();
    Visuals.additive(this.batch);
    this.space.stars(w * 0.5 + this.game.time * 4, h * 0.5 - this.game.time * 2, w, h, u, 0.55);
    this.batch.end();
    Visuals.normal(this.batch);

    shapes.begin(0);
    this.ui.grid(w, h, 90 * u, 0.012);
    this.ui.frame(12 * u, 12 * u, w - 24 * u, h - 24 * u, 12 * u,
      FINE_PANEL,
      PANEL_EDGE, ACCENT);
    // Anillos y ejes.
    shapes.setColor(RING);
    shapes.circle(this.cx, this.cy, this.radius);
    shapes.setColor(GRID);
    for (let i = 1; i <= 3; i++) {
      shapes.circle(this.cx, this.cy, this.radius * i / 3);
    }
    shapes.setColor(RING.r, RING.g, RING.b, 0.35);
    shapes.rect(this.cx - this.radius, this.cy, this.radius * 2, 1.2);
    shapes.rect(this.cx, this.cy - this.radius, 1.2, this.radius * 2);
    shapes.setColor(GOOD);
    shapes.circle(this.cx, this.cy, 5 * u);
    // Nave orientada.
    const hx = MathUtils.cosDeg(this.game.world.ship.heading);
    const hy = MathUtils.sinDeg(this.game.world.ship.heading);
    shapes.setColor(ACCENT);
    const radarShip = this.game.world.ship;
    const rcat = this.game.session.ownedShip != null
      ? this.game.session.ownedShip.category : SHIP_CATEGORY.USED;
    Ship._drawBody(shapes, this.cx, this.cy, this.game.world.ship.heading, 12 * u, false, 1, this.game.time,
      radarShip.part[PART.WING_LEFT], radarShip.part[PART.WING_RIGHT],
      radarShip.shipClass, rcat, null, null);
    shapes.triangle(this.cx + hx * 12 * u, this.cy + hy * 12 * u,
      this.cx - hy * 6 * u, this.cy + hx * 6 * u,
      this.cx + hy * 6 * u, this.cy - hx * 6 * u);
    this._drawContacts();
    for (let i = 0; i < this.filters.length; i++) {
      this.ui.drawButton(this.filters[i], i < 2 ? BTN_SECONDARY : BTN_PRIMARY,
        this.enabled[i]);
    }
    this.ui.drawButton(this.btnClose, BTN_SECONDARY, true);
    shapes.end();

    this.batch.begin();
    this.ui.textLeft("RADAR", 30 * u, h - 30 * u, 0.94 * u, TEXT);
    this.ui.textRight("ALCANCE " + Math.round(Sensors.range(this.game.upgrades)) + " u",
      w - 30 * u, h - 30 * u, 0.64 * u, TEXT_DIM);
    this.ui.textCenteredFit("CONTACTOS DENTRO DEL ALCANCE REAL",
      w * 0.5, h - 58 * u, 0.58 * u, w - 60 * u, TEXT_OFF);
    this.ui.textLeft("FILTROS", 30 * u, this.cy - this.radius - 46 * u, 0.60 * u,
      TEXT_DIM);
    this.ui.textLeft("N", this.cx, this.cy + this.radius + 18 * u, 0.60 * u, TEXT_OFF);
    this.ui.textRight("E", this.cx + this.radius + 12 * u, this.cy + 4 * u, 0.60 * u,
      TEXT_OFF);
    if (this.message.length > 0) {
      this.ui.textCenteredFit(this.message, w * 0.5, 96 * u, 0.66 * u,
        w - 40 * u, GOLD);
    }
    for (let i = 0; i < this.filters.length; i++) {
      this.ui.drawButtonText(this.filters[i], true);
    }
    this.ui.drawButtonText(this.btnClose, true);
    this.batch.end();
  }

  _drawContacts() {
    const world = this.game.world;
    const range = Sensors.range(this.game.upgrades);
    const scale = this.radius / Math.max(1, range);
    let drawn = 0;
    if (this.enabled[2]) {
      drawn = this._contact(world.station.pos.x, world.station.pos.y, scale,
        ACCENT, 5, drawn, true);
      if (world.playerStation.inSector(world.sector.id)) {
        drawn = this._contact(world.playerStation.pos.x, world.playerStation.pos.y,
          scale, INFO, 4, drawn, true);
      }
    }
    if (this.enabled[0]) {
      for (let i = 0; i < world.asteroids.size && drawn < MAX_CONTACTS; i++) {
        const a = world.asteroids.get(i);
        if (!Sensors.inRange(a.pos.x, a.pos.y, world.ship.pos, range)) {
          continue;
        }
        drawn = this._contact(a.pos.x, a.pos.y, scale, STEEL_LIGHT,
          a.size === 2 ? 4 : 2.6, drawn, false);
      }
    }
    if (this.enabled[1]) {
      for (let i = 0; i < world.fuel.size && drawn < MAX_CONTACTS; i++) {
        const f = world.fuel.get(i);
        if (!Sensors.inRange(f.pos.x, f.pos.y, world.ship.pos, range)) {
          continue;
        }
        drawn = this._contact(f.pos.x, f.pos.y, scale, GOOD, 2.6,
          drawn, false);
      }
    }
    if (this.enabled[3] && this.game.navTarget() != null) {
      const t = this.game.navTarget();
      t.sync();
      if (Sensors.inRange(t.pos.x, t.pos.y, world.ship.pos, range)) {
        drawn = this._contact(t.pos.x, t.pos.y, scale, GOLD, 5, drawn, false);
      }
    }
  }

  _contact(x, y, scale, color, size, drawn, always) {
    if (drawn >= MAX_CONTACTS) {
      return drawn;
    }
    const dx = x - this.game.world.ship.pos.x;
    const dy = y - this.game.world.ship.pos.y;
    const px = this.cx + dx * scale;
    const py = this.cy - dy * scale;
    if (!always && (px - this.cx) * (px - this.cx) + (py - this.cy) * (py - this.cy)
        > this.radius * this.radius) {
      return drawn;
    }
    this.shapes.setColor(color);
    this.shapes.circle(px, py, size);
    return drawn + 1;
  }
}
