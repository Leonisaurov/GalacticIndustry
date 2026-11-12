// Mapa local 2D del sector (LocalMapScreen): proyección real del mundo, zoom,
// desplazamiento, iconos de entidades, niebla de chunks y selección de
// objetivos. No revela nada de chunks no generados.
import { Color } from "../gdx/Color.js";
import { MathUtils } from "../gdx/MathUtils.js";
import { Button } from "../ui/Button.js";
import { Ship, wrapDeg } from "../core/Ship.js";
import { SHIP_CATEGORY } from "../core/ShipSpec.js";
import { GameWorld } from "../core/GameWorld.js";
import { Sensors } from "../core/Sensors.js";
import { NavTarget, NAV_TYPE } from "../core/NavTarget.js";
import { PART } from "../core/ShipConstants.js";
import { FuelPickup } from "../core/FuelPickup.js";
import {
  Visuals, ACCENT, BTN_PRIMARY, BTN_SECONDARY, GOLD, GOOD, INFO,
  PANEL_EDGE, STEEL, STEEL_LIGHT, TEXT, TEXT_DIM, TEXT_OFF, WARN,
} from "../render/Visuals.js";

const PANEL_C = new Color(0.028, 0.040, 0.055, 0.94);
const FLOOR_C = new Color(0.020, 0.028, 0.042, 1);
const FOG_C = new Color(0.005, 0.008, 0.014, 0.92);
const GRID_C = new Color(0.10, 0.18, 0.26, 0.35);
const MAX_ICONS = 150;

export class LocalMapScreen {
  constructor(game, ui, batch, shapes, space) {
    this.game = game;
    this.ui = ui;
    this.batch = batch;
    this.shapes = shapes;
    this.space = space;
    this.btnZoomIn = new Button("+", 0, 0, 44, 44);
    this.btnZoomOut = new Button("-", 0, 0, 44, 44);
    this.btnPin = new Button("FIJAR OBJETIVO", 0, 0, 120, 46);
    this.btnBack = new Button("VOLVER", 0, 0, 120, 46);
    this.btnNav = new Button("NAVEGACION", 0, 0, 120, 46);
    this.buttons = [this.btnZoomIn, this.btnZoomOut, this.btnPin, this.btnBack, this.btnNav];
    this.px = 0; this.py = 0; this.pw = 0; this.ph = 0;
    this.scale = 0.12;
    this.camX = 0;
    this.camY = 0;
    this.lastTouchX = -1;
    this.lastTouchY = -1;
    this.dragPointer = -1;
    this.selected = null;
    this.message = "";
  }

  enter() {
    this.message = "";
    this.selected = null;
    this.camX = this.game.world.ship.pos.x;
    this.camY = this.game.world.ship.pos.y;
    this.scale = 0.12;
    this.layout();
  }

  layout(w2, h2) {
    const w = w2 ?? this.game.hudView.getWorldWidth();
    const h = h2 ?? this.game.hudView.getWorldHeight();
    const u = this.game.u;
    this.px = 8 * u;
    this.py = 8 * u;
    this.pw = w - 16 * u;
    this.ph = h - 16 * u;
    const bw = Math.min(w * 0.44, 180 * u);
    const bh = 44 * u;
    const gap = 6 * u;
    const x0 = (w - bw * 2 - gap) * 0.5;
    this.btnBack.bounds.set(x0, this.py + 12 * u, bw, bh);
    this.btnNav.bounds.set(x0 + bw + gap, this.py + 12 * u, bw, bh);
    this.btnPin.bounds.set(x0, this.py + 12 * u + bh + gap, bw * 1.2, bh);
    this.btnZoomIn.bounds.set(w - 62 * u, h - 130 * u, 46 * u, 46 * u);
    this.btnZoomOut.bounds.set(w - 62 * u, h - 184 * u, 46 * u, 46 * u);
  }

  discoveredCount() {
    return this.game.session.universe.discoveredCount();
  }

  scaleValue() { return this.scale; }
  messageValue() { return this.message; }
  selectedLabel() {
    return this.selected == null ? "" : this.selected.label;
  }

  handle() {
    if (this.btnBack == null) {
      this.layout();
    }
    if (this.game.tapped(this.btnBack)) {
      this.game.closeLocalMap();
      return true;
    }
    if (this.game.tapped(this.btnNav)) {
      this.game.openMap();
      return true;
    }
    if (this.game.tapped(this.btnZoomIn)) {
      this._zoomAt(1.35, this.game.hudView.getWorldWidth() * 0.5,
        this.game.hudView.getWorldHeight() * 0.5);
      return true;
    }
    if (this.game.tapped(this.btnZoomOut)) {
      this._zoomAt(1 / 1.35, this.game.hudView.getWorldWidth() * 0.5,
        this.game.hudView.getWorldHeight() * 0.5);
      return true;
    }
    if (this.game.tapped(this.btnPin)) {
      this._pinSelected();
      return true;
    }
    this._handleDrag();
    const input = this.game.screenInput;
    if (input.justTouched()) {
      for (let i = 0; i < 5; i++) {
        if (input.isTouched(i)) {
          const x = input.getX(i);
          const y = input.getY(i);
          if (!this._insidePanel(x, y) || this._overButton(x, y)) {
            continue;
          }
          this._selectAt(x, y);
          return true;
        }
      }
    }
    return false;
  }

  _overButton(x, y) {
    for (const b of this.buttons) {
      if (b.bounds.contains(x, y)) return true;
    }
    return false;
  }

  _insidePanel(x, y) {
    return x >= this.px && x <= this.px + this.pw && y >= this.py && y <= this.py + this.ph;
  }

  _handleDrag() {
    const input = this.game.screenInput;
    if (this.dragPointer >= 0 && !input.isTouched(this.dragPointer)) {
      this.dragPointer = -1;
    }
    if (this.dragPointer < 0) {
      for (let i = 0; i < 5; i++) {
        if (input.isTouched(i)) {
          const x = input.getX(i);
          const y = input.getY(i);
          if (this._insidePanel(x, y) && !this._overButton(x, y)) {
            this.dragPointer = i;
            this.lastTouchX = x;
            this.lastTouchY = y;
            break;
          }
        }
      }
      return;
    }
    const x = input.getX(this.dragPointer);
    const y = input.getY(this.dragPointer);
    const dx = x - this.lastTouchX;
    const dy = y - this.lastTouchY;
    if (Math.abs(dx) + Math.abs(dy) > 0.5) {
      this.camX -= dx / Math.max(0.001, this.scale);
      this.camY -= dy / Math.max(0.001, this.scale);
      this._clampCamera();
    }
    this.lastTouchX = x;
    this.lastTouchY = y;
  }

  _zoomAt(factor, sx, sy) {
    const beforeX = this.camX + (sx - (this.px + this.pw * 0.5)) / this.scale;
    const beforeY = this.camY + (sy - (this.py + this.ph * 0.5)) / this.scale;
    this.scale = MathUtils.clamp(this.scale * factor, 0.04, 2);
    this.camX = beforeX - (sx - (this.px + this.pw * 0.5)) / this.scale;
    this.camY = beforeY - (sy - (this.py + this.ph * 0.5)) / this.scale;
    this._clampCamera();
  }

  _clampCamera() {
    const hw = this.game.world.halfWidth();
    const hh = this.game.world.halfHeight();
    this.camX = MathUtils.clamp(this.camX, -hw, hw);
    this.camY = MathUtils.clamp(this.camY, -hh, hh);
  }

  _selectAt(sx, sy) {
    let best = 26 * this.game.u;
    let found = null;
    const world = this.game.world;
    if (this._near(sx, sy, world.station.pos, world.station.def.radius, best)) {
      found = NavTarget.ofStation(world.station, true);
      best = this._screenDistance(sx, sy, world.station.pos) - 12;
    }
    if (world.playerStation.inSector(world.sector.id)
        && this._near(sx, sy, world.playerStation.pos, 40, best)) {
      found = new NavTarget(NAV_TYPE.STATION, "player-station",
        "PLATAFORMA", world.playerStation.pos.x,
        world.playerStation.pos.y);
      best = this._screenDistance(sx, sy, world.playerStation.pos) - 12;
    }
    const range = Sensors.range(this.game.upgrades);
    if (found == null) {
      for (let i = 0; i < world.asteroids.size; i++) {
        const a = world.asteroids.get(i);
        if (!Sensors.inRange(a.pos.x, a.pos.y, world.ship.pos, range)) {
          continue;
        }
        if (this._near(sx, sy, a.pos, a.radius, best)) {
          found = NavTarget.ofAsteroid(a);
          best = this._screenDistance(sx, sy, a.pos) - 8;
        }
      }
    }
    if (found == null) {
      for (let i = 0; i < world.fuel.size; i++) {
        const f = world.fuel.get(i);
        if (!Sensors.inRange(f.pos.x, f.pos.y, world.ship.pos, range)) {
          continue;
        }
        if (this._near(sx, sy, f.pos, FuelPickup.RADIUS + 6, best)) {
          found = NavTarget.ofFuel(f);
          best = this._screenDistance(sx, sy, f.pos) - 8;
        }
      }
    }
    if (found == null) {
      if (world.legacyWreck && this._near(sx, sy, world.legacyWreckPos, 20, 26 * this.game.u)) {
        found = new NavTarget(NAV_TYPE.POINT, "wreck", "RESTOS",
          world.legacyWreckPos.x, world.legacyWreckPos.y);
      } else {
        this.message = "SIN OBJETIVO";
        return;
      }
    }
    this.selected = found;
    this.message = "SELECCIONADO";
  }

  _pinSelected() {
    if (this.selected == null) {
      this.message = "ELIGE UN OBJETIVO";
      return;
    }
    if (!this.game.upgrades.loadout.hasNavigation()) {
      this.message = "REQUIERE MODULO NAVEGACION";
      return;
    }
    this.game.setNavTarget(this.selected);
    this.message = "OBJETIVO FIJADO";
  }

  _near(sx, sy, worldPos, worldRadius, threshold) {
    const d = this._screenDistance(sx, sy, worldPos);
    return d <= Math.max(threshold, worldRadius * this.scale + 8 * this.game.u);
  }

  _screenX(worldX) {
    return this.px + this.pw * 0.5 + (worldX - this.camX) * this.scale;
  }

  _screenY(worldY) {
    return this.py + this.ph * 0.5 + (worldY - this.camY) * this.scale;
  }

  _screenDistance(sx, sy, worldPos) {
    const dx = sx - this._screenX(worldPos.x);
    const dy = sy - this._screenY(worldPos.y);
    return Math.sqrt(dx * dx + dy * dy);
  }

  draw(w, h) {
    if (this.btnBack == null) {
      this.layout(w, h);
    }
    const u = this.game.u;
    const shapes = this.shapes;
    shapes.begin(0);
    Visuals.skyGradient(shapes, 0, 0, w, h);
    shapes.end();
    this.batch.begin();
    Visuals.additive(this.batch);
    this.space.stars(w * 0.5, h * 0.5, w, h, u, 0.35);
    this.batch.end();
    Visuals.normal(this.batch);

    shapes.begin(0);
    this.ui.frame(this.px, this.py, this.pw, this.ph, 12 * u, PANEL_C, PANEL_EDGE, ACCENT);
    this._drawGridAndSector();
    this._drawFog();
    this._drawEntities();
    this._drawShip();
    this._drawSelected();
    for (const b of this.buttons) {
      this.ui.drawButton(b, b === this.btnPin ? BTN_PRIMARY : BTN_SECONDARY, true);
    }
    shapes.end();

    this.batch.begin();
    this.ui.textLeft("MAPA LOCAL", this.px + 22 * u, h - 26 * u, 0.94 * u, TEXT);
    this.ui.textRight("ESCALA 1:" + Math.round(1 / Math.max(0.0001, this.scale))
        + "  ZOOM " + Math.round(this.scale * 100) + "%",
      this.px + this.pw - 22 * u, h - 26 * u, 0.62 * u, TEXT_DIM);
    this.ui.textLeftFit("SECTOR " + (this.game.session.currentSector == null ? ""
        : this.game.session.currentSector.name) + "   CHUNKS "
        + this.game.world.generatedChunks().size,
      this.px + 22 * u, h - 50 * u, 0.62 * u, this.pw - 44 * u, TEXT_OFF);
    this._drawSelectedPanel(w, h);
    this.ui.textCenteredFit(this.message, w * 0.5, this.py + 150 * u, 0.64 * u,
      this.pw - 30 * u, WARN);
    for (const b of this.buttons) {
      this.ui.drawButtonText(b, true);
    }
    this.batch.end();
  }

  _drawGridAndSector() {
    const u = this.game.u;
    const shapes = this.shapes;
    const hw = this.game.world.halfWidth();
    const hh = this.game.world.halfHeight();
    shapes.setColor(GRID_C);
    const step = 1000;
    for (let x = -hw; x <= hw; x += step) {
      shapes.rect(this._screenX(x), this._screenY(-hh), 1.2 * u,
        hh * 2 * this.scale);
    }
    for (let y = -hh; y <= hh; y += step) {
      shapes.rect(this._screenX(-hw), this._screenY(y), hw * 2 * this.scale, 1.2 * u);
    }
    shapes.setColor(STEEL.r, STEEL.g, STEEL.b, 0.55);
    const left = this._screenX(-hw);
    const bottom = this._screenY(-hh);
    const width = hw * 2 * this.scale;
    const height = hh * 2 * this.scale;
    shapes.rect(left, bottom, width, 2 * u);
    shapes.rect(left, bottom + height - 2 * u, width, 2 * u);
    shapes.rect(left, bottom, 2 * u, height);
    shapes.rect(left + width - 2 * u, bottom, 2 * u, height);
  }

  /** Niebla: solo se iluminan los chunks realmente generados. */
  _drawFog() {
    const chunk = GameWorld.CHUNK;
    const halfW = this.game.world.halfWidth();
    const halfH = this.game.world.halfHeight();
    const minCx = Math.floor((this.camX - (this.pw * 0.5) / this.scale) / chunk);
    const maxCx = Math.ceil((this.camX + (this.pw * 0.5) / this.scale) / chunk);
    const minCy = Math.floor((this.camY - (this.ph * 0.5) / this.scale) / chunk);
    const maxCy = Math.ceil((this.camY + (this.ph * 0.5) / this.scale) / chunk);
    const max = 400;
    let drawn = 0;
    for (let cx = minCx; cx <= maxCx && drawn < max; cx++) {
      for (let cy = minCy; cy <= maxCy && drawn < max; cy++) {
        const key = (BigInt(cx) << 32n) | (BigInt(cy) & 0xffffffffn);
        if (this.game.world.generatedChunks().has(key)) {
          continue;
        }
        const wx = cx * chunk;
        const wy = cy * chunk;
        if (Math.abs(wx) > halfW + chunk || Math.abs(wy) > halfH + chunk) {
          continue;
        }
        this.shapes.setColor(FOG_C);
        this.shapes.rect(this._screenX(wx), this._screenY(wy), chunk * this.scale, chunk * this.scale);
        drawn++;
      }
    }
  }

  _drawEntities() {
    const world = this.game.world;
    const u = this.game.u;
    const shapes = this.shapes;
    // Estación principal.
    const sx = this._screenX(world.station.pos.x);
    const sy = this._screenY(world.station.pos.y);
    const sr = Math.max(6 * u, world.station.def.radius * this.scale);
    shapes.setColor(ACCENT.r, ACCENT.g, ACCENT.b, 0.25);
    shapes.circle(sx, sy, sr + 6 * u);
    shapes.setColor(ACCENT);
    shapes.circle(sx, sy, 5 * u);
    const ring = world.station.def.safeRadius * this.scale;
    shapes.setColor(ACCENT.r, ACCENT.g, ACCENT.b, 0.25);
    shapes.circle(sx, sy, ring);
    if (world.playerStation.inSector(world.sector.id)) {
      const plotX = this._screenX(world.playerStation.pos.x);
      const plotY = this._screenY(world.playerStation.pos.y);
      shapes.setColor(INFO);
      shapes.rect(plotX - 5 * u, plotY - 5 * u, 10 * u, 10 * u);
    }
    const range = Sensors.range(this.game.upgrades);
    let icons = 0;
    for (let i = 0; i < world.asteroids.size && icons < MAX_ICONS; i++) {
      const a = world.asteroids.get(i);
      if (!Sensors.inRange(a.pos.x, a.pos.y, world.ship.pos, range)) continue;
      const ax = this._screenX(a.pos.x);
      const ay = this._screenY(a.pos.y);
      if (ax < this.px || ax > this.px + this.pw || ay < this.py || ay > this.py + this.ph) {
        continue;
      }
      shapes.setColor(STEEL_LIGHT);
      shapes.circle(ax, ay, Math.max(2 * u, a.radius * this.scale));
      icons++;
    }
    for (let i = 0; i < world.fuel.size && icons < MAX_ICONS; i++) {
      const f = world.fuel.get(i);
      if (!Sensors.inRange(f.pos.x, f.pos.y, world.ship.pos, range)) continue;
      const fx = this._screenX(f.pos.x);
      const fy = this._screenY(f.pos.y);
      shapes.setColor(GOOD);
      shapes.triangle(fx, fy + 4 * u, fx - 4 * u, fy - 3 * u,
        fx + 4 * u, fy - 3 * u);
      icons++;
    }
    if (world.legacyWreck) {
      const wx = this._screenX(world.legacyWreckPos.x);
      const wy = this._screenY(world.legacyWreckPos.y);
      shapes.setColor(WARN);
      shapes.rect(wx - 6 * u, wy - 1 * u, 12 * u, 2 * u);
      shapes.rect(wx - 1 * u, wy - 6 * u, 2 * u, 12 * u);
    }
    if (this.game.navTarget() != null) {
      const t = this.game.navTarget();
      t.sync();
      const tx = this._screenX(t.pos.x);
      const ty = this._screenY(t.pos.y);
      const pulse = 1 + 0.12 * MathUtils.sin(this.game.time * 6);
      shapes.setColor(GOLD.r, GOLD.g, GOLD.b, 0.85);
      shapes.circle(tx, ty, 10 * u * pulse);
      shapes.setColor(FLOOR_C);
      shapes.circle(tx, ty, 6 * u * pulse);
    }
  }

  _drawShip() {
    const u = this.game.u;
    const sx = this._screenX(this.game.world.ship.pos.x);
    const sy = this._screenY(this.game.world.ship.pos.y);
    const angle = this.game.world.ship.heading;
    const size = 11 * u;
    // Icono = silueta real de tu clase con daño y categoría.
    const mapShip = this.game.world.ship;
    const cat = this.game.session.ownedShip != null
      ? this.game.session.ownedShip.category : SHIP_CATEGORY.USED;
    Ship._drawBody(this.shapes, sx, sy, angle, size, false, 1, this.game.time,
      mapShip.part[PART.WING_LEFT], mapShip.part[PART.WING_RIGHT],
      mapShip.shipClass, cat, null, null);
  }

  _drawSelected() {
    if (this.selected == null) return;
    this.selected.sync();
    const u = this.game.u;
    const x = this._screenX(this.selected.pos.x);
    const y = this._screenY(this.selected.pos.y);
    this.shapes.setColor(GOLD);
    this.shapes.circle(x, y, 13 * u);
  }

  _drawSelectedPanel(w, h) {
    const u = this.game.u;
    if (this.selected == null) {
      this.ui.textLeftFit("TOCA UN ICONO PARA VER SU FICHA",
        this.px + 22 * u, this.py + 118 * u, 0.60 * u, this.pw - 44 * u,
        TEXT_OFF);
      return;
    }
    this.selected.sync();
    const d = this.selected.pos.dst(this.game.world.ship.pos);
    const dx = this.selected.pos.x - this.game.world.ship.pos.x;
    const dy = this.selected.pos.y - this.game.world.ship.pos.y;
    const abs = MathUtils.atan2(dy, dx) * MathUtils.radiansToDegrees;
    const rel = wrapDeg(abs - this.game.world.ship.heading);
    this.ui.textLeftFit(this.selected.label, this.px + 22 * u, this.py + 118 * u,
      0.68 * u, this.pw - 44 * u, GOLD);
    this.ui.textLeftFit("DIST " + Math.round(d) + " u   RUMBO "
        + (rel >= 0 ? "+" : "") + Math.round(rel) + " deg",
      this.px + 22 * u, this.py + 96 * u, 0.58 * u, this.pw - 44 * u, TEXT);
    this.ui.textLeftFit(this.game.upgrades.loadout.hasNavigation()
        ? "FIJAR PARA LA BRUJULA AVANZADA"
        : "INSTALA NAVEGACION PARA FIJARLO",
      this.px + 22 * u, this.py + 74 * u, 0.52 * u, this.pw - 44 * u,
      TEXT_DIM);
  }
}
