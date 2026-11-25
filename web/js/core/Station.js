// Estación nodriza (Station): posición, radio, zona segura, almacén y mercado.
import { Vector2 } from "../gdx/Vector2.js";
import { Color } from "../gdx/Color.js";
import { MathUtils } from "../gdx/MathUtils.js";
import { StationDef } from "./StationDef.js";
import { StationEnergy } from "./StationEnergy.js";
import { StationStorage } from "./StationStorage.js";
import { MissionService } from "./MissionService.js";
import { Market } from "./Market.js";
import { GameData } from "./GameData.js";
import { GOOD, DANGER, roundRect } from "../render/Visuals.js";

const STORAGE_CAPACITY = 2000;

const HULL_DARK = new Color(0.09, 0.11, 0.18, 1);
const HULL_MID = new Color(0.22, 0.28, 0.40, 1);
const HULL_LIGHT = new Color(0.42, 0.52, 0.68, 1);
const LIGHT = new Color(0.45, 0.95, 1, 1);
const LIGHT_WARM = new Color(1, 0.78, 0.35, 1);
const FIELD_OFF = new Color(1, 0.32, 0.30, 1);
const PANEL = new Color(0.225, 0.35, 0.525, 1);
const RIVET = new Color(0.52, 0.68, 0.86, 0.9);

const wrapDeg = (a) => ((a % 360) + 540) % 360 - 180;

export class Station {
  static STORAGE_CAPACITY = STORAGE_CAPACITY;

  constructor(def, x, y, market = null) {
    this.def = def;
    this.pos = new Vector2(x, y);
    /** Boca de atraque, fija respecto al centro. */
    this.dockPoint = new Vector2();
    /** Punto de espera del corredor de aproximación. */
    this.approachPoint = new Vector2();
    this.dockAxis = new Vector2(0, -1);
    /** Energía del campo de contención. */
    this.energy = StationEnergy.of(def);
    this.storage = new StationStorage(STORAGE_CAPACITY);
    this.market = market != null ? market : GameData.newMarket();
    this.missions = new MissionService();
    this.missions.ensureOffers(this.market, def == null ? "NODRIZA" : def.name);
    this.rotation = 0;
    this._updateDockGeometry();
  }

  _updateDockGeometry() {
    const angle = this.def == null ? StationDef.DEFAULT_DOCK_ANGLE : this.def.dockAngleDeg;
    this.dockAxis.set(MathUtils.cosDeg(angle), MathUtils.sinDeg(angle));
    const offset = this.def == null ? 0 : this.def.dockOffset;
    const approach = this.def == null ? offset + 220 : this.def.approachDistance;
    this.dockPoint.set(this.pos.x + this.dockAxis.x * offset, this.pos.y + this.dockAxis.y * offset);
    this.approachPoint.set(this.pos.x + this.dockAxis.x * approach, this.pos.y + this.dockAxis.y * approach);
  }

  distanceToDock(point) { return point == null ? -1 : point.dst(this.dockPoint); }

  /** Corredor de entrada: cápsula entre el punto de espera y la boca. */
  inDockCorridor(x, y) {
    const half = this.def == null ? StationDef.DEFAULT_APPROACH_HALF_WIDTH : this.def.approachHalfWidth;
    return Station._distanceToSegment(x, y, this.approachPoint.x, this.approachPoint.y,
      this.dockPoint.x, this.dockPoint.y) <= half;
  }

  inDockCorridorPoint(point) { return point != null && this.inDockCorridor(point.x, point.y); }
  /** Alias paridad Java Station.inDockCorridor(Vector2). */
  inDockCorridorVec(point) { return this.inDockCorridorPoint(point); }

  /** Desviación lateral con signo respecto al eje de entrada (u). */
  lateralDeviation(x, y) {
    const dx = x - this.pos.x;
    const dy = y - this.pos.y;
    return dx * -this.dockAxis.y + dy * this.dockAxis.x;
  }

  /** Ángulo que debe mirar la nave para entrar: hacia el centro. */
  dockHeading() { return wrapDeg((this.def == null ? StationDef.DEFAULT_DOCK_ANGLE : this.def.dockAngleDeg) + 180); }

  /** Ángulo que debe mirar la nave al salir: nariz hacia afuera (eje de atraque). */
  exitHeading() { return wrapDeg(this.def == null ? StationDef.DEFAULT_DOCK_ANGLE : this.def.dockAngleDeg); }

  /** Error de rumbo respecto al eje de entrada, en grados [0, 180]. */
  headingError(headingDeg) {
    const error = Math.abs(wrapDeg(headingDeg - this.dockHeading()));
    return Math.min(180, error);
  }

  canDock(point, speed) {
    if (point == null) return false;
    return this.distanceTo(point) <= this.def.dockRadius && speed < this.def.dockMaxSpeed;
  }

  canDockAngle(point, speed, headingDeg) {
    if (point == null) return false;
    return this.distanceToDock(point) <= this.def.dockPointRadius
      && speed < this.def.dockMaxSpeed
      && this.headingError(headingDeg) <= this.def.dockMaxAngle
      && this.inDockCorridorPoint(point);
  }

  /** Alias paridad Java Station.canDock(Vector2, speed, headingDeg). */
  canDock(point, speed, headingDeg) { return this.canDockAngle(point, speed, headingDeg); }

  snapToDock(shipPos) {
    if (shipPos != null) shipPos.set(this.dockPoint);
  }

  update(dt) {
    this.missions.update(dt);
    this.rotation += dt * 4;
    if (this.rotation >= 360) this.rotation -= 360;
  }

  distanceTo(point) { return point == null ? -1 : point.dst(this.pos); }

  inSafeZone(x, y) {
    const dx = x - this.pos.x;
    const dy = y - this.pos.y;
    return dx * dx + dy * dy < this.def.safeRadius * this.def.safeRadius;
  }

  inSafeZonePoint(point) { return point != null && this.inSafeZone(point.x, point.y); }

  draw(shapes, time) {
    const r = this.def.radius;
    const bob = MathUtils.sin(time * 0.6) * 3;

    this._drawContainmentRing(shapes, time);

    const forgeCore = this.def.upgrades;
    this._octagon(shapes, this.pos.x, this.pos.y - 8 + bob, r * 1.12, r * 1.06, r * 0.34, 0, 0, 0, 0.45);
    this._octagon(shapes, this.pos.x, this.pos.y + bob, r, r * 0.88, r * 0.30, HULL_DARK);
    this._octagon(shapes, this.pos.x, this.pos.y + bob, r * 0.90, r * 0.78, r * 0.26, HULL_MID);
    this._octagon(shapes, this.pos.x, this.pos.y + bob, r * 0.72, r * 0.62, r * 0.20, HULL_DARK);

    // Placas de casco alrededor del octágono con remaches. La variante
    // capital promete 16 paneles (stations.md:102-103): se reparten en dos
    // anillos alternos y se espacian las luces de mercado para no apiñar.
    const capital = r >= 180;
    const panels = capital ? 16 : 8;
    const outerK = capital ? 0.88 : 0.82;
    const outerYK = capital ? 0.76 : 0.70;
    const panelR = r * (capital ? 0.046 : 0.060);
    for (let i = 0; i < panels; i++) {
      const ringK = capital && i % 2 === 1 ? 0.70 : 1;
      const a = i * (360 / panels) + this.rotation;
      const px = this.pos.x + MathUtils.cosDeg(a) * r * outerK * ringK;
      const py = this.pos.y + bob + MathUtils.sinDeg(a) * r * outerYK * ringK;
      shapes.setColor(i % 2 === 0 ? HULL_LIGHT : HULL_MID);
      shapes.circle(px, py, panelR, 8);
      if (this.def.market && i % 2 === 1 && (!capital || i % 4 === 1)) {
        shapes.setColor(LIGHT_WARM.r, LIGHT_WARM.g, LIGHT_WARM.b,
          0.55 + 0.35 * MathUtils.sin(time * 2.6 + i));
        shapes.circle(px, py, r * 0.022, 6);
      }
    }

    for (let i = 0; i < 4; i++) {
      const a = 45 + i * 90 + this.rotation * 0.30;
      const ex = this.pos.x + MathUtils.cosDeg(a) * r * 0.60;
      const ey = this.pos.y + bob + MathUtils.sinDeg(a) * r * 0.52;
      shapes.setColor(HULL_LIGHT);
      shapes.rectLine(this.pos.x, this.pos.y + bob, ex, ey, r * 0.030);
      shapes.setColor(HULL_DARK);
      shapes.rectLine(this.pos.x + MathUtils.cosDeg(a + 6) * r * 0.18,
        this.pos.y + bob + MathUtils.sinDeg(a + 6) * r * 0.16,
        ex, ey, r * 0.014);
    }
    this._octagon(shapes, this.pos.x, this.pos.y + bob, r * 0.34, r * 0.30, r * 0.10, HULL_MID);
    this._octagon(shapes, this.pos.x, this.pos.y + bob, r * 0.26, r * 0.22, r * 0.08, HULL_DARK);
    shapes.setColor(forgeCore ? LIGHT_WARM : LIGHT);
    shapes.circle(this.pos.x, this.pos.y + bob, r * 0.115, 24);
    shapes.setColor(1, 1, 1, 0.9);
    shapes.circle(this.pos.x, this.pos.y + bob, r * 0.055, 18);

    if (r >= 180) {
      const spireBase = this.pos.y + bob + r * 0.88;
      const spireTop = this.pos.y + bob + r * 1.30;
      shapes.setColor(HULL_LIGHT);
      shapes.rectLine(this.pos.x, spireBase, this.pos.x, spireTop, r * 0.030);
      shapes.rectLine(this.pos.x - r * 0.10, this.pos.y + bob + r * 1.06,
        this.pos.x + r * 0.10, this.pos.y + bob + r * 1.06, r * 0.018);
      const tipBlink = 0.35 + 0.65 * (MathUtils.sin(time * 4.5) > 0 ? 1 : 0);
      shapes.setColor(1, 0.32, 0.30, tipBlink);
      shapes.circle(this.pos.x, spireTop + r * 0.02, r * 0.028, 8);
    }

    const bx = this.dockPoint.x;
    const by = this.dockPoint.y + bob;
    const doorHalf = r * 0.34;
    const doorH = r * 0.18;
    const frameT = r * 0.038;
    shapes.setColor(0.028, 0.042, 0.065, 1);
    roundRect(shapes, bx - doorHalf, by - doorH * 0.5, doorHalf * 2, doorH, frameT * 0.5);
    const blink = 0.55 + 0.45 * MathUtils.sin(time * 3.2);
    for (let i = 0; i < 6; i++) {
      const a = 30 + i * 60;
      shapes.setColor(0.35, 0.90, 1, 0.45 * blink);
      shapes.circle(this.pos.x + MathUtils.cosDeg(a) * r * 1.01,
        this.pos.y + bob + MathUtils.sinDeg(a) * r * 1.01, r * 0.022, 8);
    }

    this._drawDockGuides(shapes, time, blink);
  }

  /** Octágono rellen o por abanico de triángulos sobre los vértices. */
  _octagon(shapes, cx, cy, halfW, halfH, chamfer, ...rest) {
    let r, g, b, a;
    if (rest.length === 1 && rest[0] && typeof rest[0] === "object" && "r" in rest[0]) {
      ({ r, g, b, a } = rest[0]);
    } else {
      [r, g, b, a] = rest;
    }
    const l = cx - halfW;
    const rgt = cx + halfW;
    const bot = cy - halfH;
    const top = cy + halfH;
    const k = Math.min(chamfer, Math.min(halfW, halfH) * 0.8);
    const vx = [l + k, rgt - k, rgt, rgt, rgt - k, l + k, l, l];
    const vy = [top, top, top - k, bot + k, bot, bot, bot + k, top - k];
    shapes.setColor(r, g, b, a);
    for (let i = 0; i < 8; i++) {
      const j = (i + 1) % 8;
      shapes.triangle(cx, cy, vx[i], vy[i], vx[j], vy[j]);
    }
  }

  /** Anillo de contención con pulsos y marcas cada 45 grados. */
  _drawContainmentRing(shapes, time) {
    const ring = this.def.safeRadius;
    if (ring <= 0) return;
    const active = this.energy.active();
    const pulse = 0.55 + 0.45 * MathUtils.sin(time * 1.1);
    const c = active ? LIGHT : FIELD_OFF;
    shapes.setColor(c.r, c.g, c.b, active ? 0.06 + 0.04 * pulse : 0.035);
    shapes.circle(this.pos.x, this.pos.y, ring, 72);
    const DOTS = 36;
    for (let i = 0; i < DOTS; i++) {
      const a = i * (360 / DOTS) + this.rotation * 0.25;
      const dx = this.pos.x + MathUtils.cosDeg(a) * ring;
      const dy = this.pos.y + MathUtils.sinDeg(a) * ring;
      const on = (i % 6) < 4;
      let alpha;
      if (active) alpha = on ? 0.42 + 0.20 * pulse : 0.10;
      else alpha = MathUtils.sin(time * 2.1 + i * 0.8) > 0.55 ? 0.16 : 0.05;
      shapes.setColor(c.r, c.g, c.b, alpha);
      shapes.circle(dx, dy, active ? 2.0 : 1.5, 6);
    }
  }

  /** Luces de guía del corredor y de la boca de atraque. */
  _drawDockGuides(shapes, time, blink) {
    const half = this.def.approachHalfWidth;
    for (const side of [-1, 1]) {
      const ox = -this.dockAxis.y * half * side;
      const oy = this.dockAxis.x * half * side;
      for (let i = 0; i <= 4; i++) {
        const t = i / 4;
        const x = this.approachPoint.x + (this.dockPoint.x - this.approachPoint.x) * t + ox;
        const y = this.approachPoint.y + (this.dockPoint.y - this.approachPoint.y) * t + oy;
        let phase = ((i * 0.22 - time * 1.6) % 1 + 1) % 1;
        shapes.setColor(LIGHT_WARM.r, LIGHT_WARM.g, LIGHT_WARM.b,
          0.20 + 0.55 * (1 - phase) * blink);
        shapes.circle(x, y, 3.4, 8);
      }
    }
    shapes.setColor(LIGHT_WARM.r, LIGHT_WARM.g, LIGHT_WARM.b, 0.05);
    shapes.rectLine(this.approachPoint.x, this.approachPoint.y,
      this.dockPoint.x, this.dockPoint.y, half * 2);
  }

  /** Labio de la bahía: marco, hojas, patines y boca. DESPUÉS de la nave. */
  drawBayLip(shapes, time) {
    const r = this.def.radius;
    const bob = MathUtils.sin(time * 0.6) * 3;
    const bx = this.dockPoint.x;
    const by = this.dockPoint.y + bob;
    const doorHalf = r * 0.34;
    const doorH = r * 0.18;
    const frameT = r * 0.038;
    const outerX = bx - doorHalf - frameT;
    const outerY = by - doorH * 0.5 - frameT * 0.6;
    const outerW = (doorHalf + frameT) * 2;
    const outerH = doorH + frameT * 1.6;
    shapes.setColor(HULL_LIGHT);
    shapes.rect(outerX, outerY, frameT, outerH);
    shapes.rect(outerX + outerW - frameT, outerY, frameT, outerH);
    shapes.rect(outerX + frameT, outerY, outerW - 2 * frameT, frameT);
    shapes.rect(outerX + frameT, outerY + outerH - frameT, outerW - 2 * frameT, frameT);
    const mT = frameT * 0.45;
    const ix0 = bx - doorHalf - mT;
    const iy0 = by - doorH * 0.5 - frameT * 0.15;
    const iw = (doorHalf + mT) * 2;
    const ih = doorH + frameT * 0.75;
    shapes.setColor(HULL_MID);
    shapes.rect(ix0, iy0, mT, ih);
    shapes.rect(ix0 + iw - mT, iy0, mT, ih);
    shapes.rect(ix0 + mT, iy0 + ih - frameT * 0.35, iw - 2 * mT, frameT * 0.35);
    shapes.rect(ix0 + mT, iy0, iw - 2 * mT, frameT * 0.40);
    shapes.setColor(PANEL.r, PANEL.g, PANEL.b, 1);
    shapes.rect(bx - doorHalf, by - doorH * 0.5, doorHalf * 0.34, doorH);
    shapes.rect(bx + doorHalf * 0.66, by - doorH * 0.5, doorHalf * 0.34, doorH);
    shapes.setColor(HULL_LIGHT);
    shapes.rect(bx - doorHalf + doorHalf * 0.34 - 1.6, by - doorH * 0.5, 3.2, doorH);
    shapes.rect(bx + doorHalf * 0.66 - 1.6, by - doorH * 0.5, 3.2, doorH);
    shapes.setColor(RIVET);
    for (let rx = bx - doorHalf + 8; rx < bx + doorHalf - 4; rx += 22) {
      shapes.circle(rx, by - doorH * 0.30, 1.1, 6);
      shapes.circle(rx, by + doorH * 0.30, 1.1, 6);
    }
    shapes.setColor(0.94, 0.78, 0.20, 0.92);
    shapes.rect(bx - doorHalf * 0.45, by - doorH * 0.5 - frameT * 0.1, doorHalf * 0.9, frameT * 0.30);
    shapes.setColor(GOOD);
    shapes.circle(bx - doorHalf - frameT * 0.5, by, 2.1, 8);
    shapes.setColor(DANGER);
    shapes.circle(bx + doorHalf + frameT * 0.5, by, 2.1, 8);
    shapes.setColor(HULL_DARK);
    shapes.rectLine(bx - doorHalf * 0.72, by - doorH * 0.5 + 2,
      bx - doorHalf * 0.72, by + doorH * 0.55 + 20, r * 0.035);
    shapes.rectLine(bx + doorHalf * 0.72, by - doorH * 0.5 + 2,
      bx + doorHalf * 0.72, by + doorH * 0.55 + 20, r * 0.035);
    shapes.setColor(HULL_LIGHT);
    shapes.rectLine(bx - doorHalf * 0.72, by + doorH * 0.55 + 14,
      bx - doorHalf * 0.72, by + doorH * 0.55 + 20, r * 0.040);
    shapes.rectLine(bx + doorHalf * 0.72, by + doorH * 0.55 + 14,
      bx + doorHalf * 0.72, by + doorH * 0.55 + 20, r * 0.040);
    const mw = this.def.dockPointRadius * 1.45;
    shapes.setColor(HULL_LIGHT);
    shapes.rect(this.dockPoint.x - mw, this.dockPoint.y - 10, mw * 2, 4);
    shapes.rect(this.dockPoint.x - mw, this.dockPoint.y - 10, 4.4, 18);
    shapes.rect(this.dockPoint.x + mw - 4.4, this.dockPoint.y - 10, 4.4, 18);
    shapes.setColor(0.08, 0.11, 0.17, 1);
    shapes.rect(this.dockPoint.x - mw + 4.4, this.dockPoint.y - 7.6, mw * 2 - 8.8, 1.6);
    shapes.setColor(0.94, 0.78, 0.20, 0.85);
    for (const i of [-1, 0, 1]) {
      const cx = this.dockPoint.x + i * 14;
      shapes.triangle(cx, this.dockPoint.y - 2, cx + 5, this.dockPoint.y + 3, cx - 5, this.dockPoint.y + 3);
    }
    shapes.setColor(LIGHT_WARM.r, LIGHT_WARM.g, LIGHT_WARM.b, 0.42);
    shapes.rectLine(this.dockPoint.x, this.dockPoint.y + 6,
      this.dockPoint.x + this.dockAxis.x * 46, this.dockPoint.y + this.dockAxis.y * 46, 2);
  }

  drawGlow(batch, art, time) {
    const pulse = 0.7 + 0.3 * MathUtils.sin(time * 1.8);
    art.glow(batch, this.pos.x, this.pos.y - this.def.radius * 0.92,
      this.def.radius * 0.42, LIGHT_WARM, 0.16 * pulse);
    const active = this.energy.active();
    const ring = this.def.safeRadius;
    if (ring > 0) {
      const rp = 0.6 + 0.4 * MathUtils.sin(time * (active ? 1.1 : 2.1));
      const c = active ? LIGHT : FIELD_OFF;
      for (let i = 0; i < 4; i++) {
        const a = i * 90 + this.rotation * 0.10;
        art.glow(batch, this.pos.x + MathUtils.cosDeg(a) * ring,
          this.pos.y + MathUtils.sinDeg(a) * ring,
          26, c, (active ? 0.20 : 0.08) * rp);
      }
    }
  }

  static _distanceToSegment(px, py, ax, ay, bx, by) {
    const dx = bx - ax;
    const dy = by - ay;
    const len2 = dx * dx + dy * dy;
    if (len2 <= 0.0001) return Math.sqrt((px - ax) * (px - ax) + (py - ay) * (py - ay));
    let t = ((px - ax) * dx + (py - ay) * dy) / len2;
    t = Math.max(0, Math.min(1, t));
    const cx = ax + dx * t;
    const cy = ay + dy * t;
    return Math.sqrt((px - cx) * (px - cx) + (py - cy) * (py - cy));
  }
}
