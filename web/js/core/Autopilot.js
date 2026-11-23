// Piloto automático (Autopilot): lleva la nave hasta un bidón o meteorito y
// lo dispara, o a la estación a acoplarse.
import { Vector2 } from "../gdx/Vector2.js";
import { MathUtils } from "../gdx/MathUtils.js";
import { Missile } from "./Missile.js";
import { FuelPickup } from "./FuelPickup.js";
import { MiningLaser } from "./MiningLaser.js";
import { Ship, RADIUS as SHIP_RADIUS, wrapDeg } from "./Ship.js";
import { PART } from "./ShipConstants.js";
import { DockingSystem } from "./DockingSystem.js";
import { GOLD, ACCENT, WARN, GOOD } from "../render/Visuals.js";

export const NONE = 0, FUEL = 1, ASTEROID = 2, STOP = 3, MINE = 4, STATION = 5;
export const APPROACH = 0, ALIGN = 1, FINAL = 2;

export const ALIGN_DIST = 55;
export const ALIGN_ANGLE = 9;
export const MINE_DIST = 180;
export const FIRE_DIST = 220;
export const SAFE_CLEARANCE = 90;
export const FIRE_RANGE = 420;
export const FIRE_HIT_FRACTION = 0.6;
export const SAFE_GAP = 40;
export const LOOKAHEAD = 2.5;
export const COAST_BAND = 90;
export const BRAKE_MARGIN = 0.7;
export const THRUST_CONE = 35;
export const STOP_SPEED = 10;
export const STOP_TIMEOUT = 5;
export const BRAKE_TAPER = 45;
export const FUEL_ARRIVAL_BAND = 30;
export const FUEL_MIN_APPROACH = 55;

export class Autopilot {
  static NONE = NONE;
  static FUEL = FUEL;
  static ASTEROID = ASTEROID;
  static STOP = STOP;
  static MINE = MINE;
  static STATION = STATION;
  static APPROACH = APPROACH;
  static ALIGN = ALIGN;
  static STOP_SPEED = STOP_SPEED;
  static STOP_TIMEOUT = STOP_TIMEOUT;
  static FINAL = FINAL;

  constructor() {
    this.kind = NONE;
    this.rock = null;
    this.cell = null;
    this.station = null;
    this.dockPhase = APPROACH;
    this.stopTime = 0;
    this._targetVel = new Vector2();
    this._toTarget = new Vector2();
    this._relVel = new Vector2();
    this._desired = new Vector2();
    this._need = new Vector2();
  }

  active() { return this.kind !== NONE; }

  /** Modo actual, para telemetría y pruebas. */
  mode() { return this.kind; }

  cancel() {
    this.kind = NONE;
    this.rock = null;
    this.cell = null;
    this.station = null;
    this.dockPhase = APPROACH;
    this.stopTime = 0;
  }

  /** target(Asteroid|FuelPickup) — como los overloads de Java. */
  target(something) {
    this.cancel();
    if (something instanceof FuelPickup) {
      this.kind = FUEL;
      this.cell = something;
      return;
    }
    this.kind = ASTEROID;
    this.rock = something;
  }

  /** Selecciona una roca para minería automática. */
  mine(asteroid) { this.cancel(); this.kind = MINE; this.rock = asteroid; }

  targetCell(cell) { this.cancel(); this.kind = FUEL; this.cell = cell; }

  /** Vuela a la estación, recorre el corredor y acopla. */
  stationTarget(station) { this.cancel(); this.kind = STATION; this.station = station; this.dockPhase = APPROACH; }

  /** Fase actual del atraque automático, para telemetría. */
  dockPhaseValue() { return this.dockPhase; }

  /** Rellena los controles de este frame. Si el objetivo desaparece, pasa a frenar. */
  steer(c, w, dt) {
    if (this.kind === NONE) return;
    c.fire = false;
    c.turn = 0;
    c.aiming = false;
    c.thrust = 0;
    if (this.kind === STOP) { this._steerStop(c, w, dt); return; }
    if (!this._stillThere(w)) {
      w.ship.laser.stop();
      this._beginStop();
      this._steerStop(c, w, dt);
      return;
    }
    if (this.kind === STATION) { this._steerStation(c, w, dt); return; }
    this._steerToTarget(c, w, dt);
  }

  _steerToTarget(c, w, dt) {
    const ship = w.ship;
    const accel = w.up.thrust();
    const vmax = w.up.maxSpeed();

    let goal, stop;
    if (this.kind === ASTEROID || this.kind === MINE) {
      goal = this.rock.pos;
      this._targetVel.set(this.rock.vel);
      stop = this.kind === MINE
        ? MINE_DIST
        : Math.max(FIRE_DIST, this.rock.radius + SHIP_RADIUS + SAFE_CLEARANCE);
    } else if (this.kind === STATION) {
      goal = this.station.pos;
      this._targetVel.set(0, 0);
      stop = Math.max(this.station.def.radius + 40, this.station.def.dockRadius - 20);
    } else {
      goal = this.cell.pos;
      this._targetVel.set(0, 0);
      stop = 0;
    }
    this._toTarget.set(goal).sub(ship.pos);
    const dist = this._toTarget.len();
    const d = dist > 1e-3 ? this._toTarget.scl(1 / dist) : this._toTarget.set(MathUtils.cosDeg(ship.heading), MathUtils.sinDeg(ship.heading));
    if (this.kind === STATION && dist <= stop + 30) {
      this._beginStop();
      this._steerStop(c, w, dt);
      return;
    }

    const brake = (this.kind === ASTEROID || this.kind === MINE || this.kind === STATION) ? accel * BRAKE_MARGIN : accel;
    const slow = dist - stop;
    let approach = slow > 0
      ? Math.min(vmax, Math.sqrt(2 * brake * slow))
      : -Math.min(vmax * 0.3, Math.sqrt(2 * brake * -slow) * 0.5);
    if (this.kind === STATION && dist < 700) approach = Math.min(approach, 90);
    if (this.kind === FUEL && dist < FuelPickup.RADIUS + SHIP_RADIUS + FUEL_ARRIVAL_BAND) {
      approach = Math.max(approach, FUEL_MIN_APPROACH);
    }
    this._desired.set(d).scl(approach).add(this._targetVel);

    if (this.kind === ASTEROID || this.kind === MINE || this.kind === STATION) {
      for (let i = 0; i < w.asteroids.size; i++) {
        const a = w.asteroids.get(i);
        if (a !== this.rock) this._avoid(a, ship, vmax);
      }
    }
    this._avoidStation(w.station, ship, vmax);

    this._relVel.set(ship.vel).sub(this._targetVel);
    this._need.set(this._desired).sub(this._relVel);
    const needLen = this._need.len();
    const band = this.kind === STATION ? 25 : COAST_BAND;

    if (needLen > band) {
      const aimDeg = MathUtils.atan2(this._need.y, this._need.x) * MathUtils.radiansToDegrees;
      const misalign = Math.abs(wrapDeg(aimDeg - ship.heading));
      c.aiming = true;
      c.aimDeg = aimDeg;
      if (misalign < THRUST_CONE) {
        c.thrust = MathUtils.clamp(needLen / accel, 0, 1);
      }
    }

    if (this.kind === ASTEROID && dist < FIRE_RANGE && ship.canFire() && c.thrust <= 0
        && this._pendingDamage(w) < this.rock.hp) {
      const px = this.rock.pos.x - ship.pos.x;
      const py = this.rock.pos.y - ship.pos.y;
      const vx = this.rock.vel.x - ship.vel.x;
      const vy = this.rock.vel.y - ship.vel.y;
      const t = Autopilot.interceptTime(px, py, vx, vy, Missile.SPEED);
      if (t > 0 && t <= Missile.LIFE) {
        const leadX = px + vx * t;
        const leadY = py + vy * t;
        const leadDeg = MathUtils.atan2(leadY, leadX) * MathUtils.radiansToDegrees;
        c.aiming = true;
        c.aimDeg = leadDeg;
        const fx = MathUtils.cosDeg(ship.heading);
        const fy = MathUtils.sinDeg(ship.heading);
        const along = fx * leadX + fy * leadY;
        const lateral = Math.abs(fx * leadY - fy * leadX);
        if (along > 0 && lateral < this.rock.radius * FIRE_HIT_FRACTION) c.fire = true;
      }
    }

    if (this.kind === MINE) {
      const room = ship.cargo.freeMass() > 0.01;
      if (!room) {
        ship.laser.stop();
        this._beginStop();
        this._steerStop(c, w, dt);
        return;
      }
      if (dist <= MiningLaser.MAX_RANGE && ship.capacitor.hasEnergy()
          && ship.part[PART.MINING_LASER] > 0 && !this.rock.depleted()) {
        ship.laser.aim(this.rock);
      } else {
        ship.laser.stop();
      }
    }
  }

  _steerStation(c, w, dt) {
    const ship = w.ship;
    const accel = w.up.thrust();
    if (!this.station || this.station !== w.station) { this.cancel(); return; }
    const alignment = this.station.headingError(ship.heading);
    const speed = ship.vel.len();
    const distApproach = ship.pos.dst(this.station.approachPoint);
    const distDock = this.station.distanceToDock(ship.pos);
    if (this.dockPhase === APPROACH && distApproach < ALIGN_DIST && speed < 50) this.dockPhase = ALIGN;
    if (this.dockPhase === ALIGN && alignment <= ALIGN_ANGLE && speed < 20) this.dockPhase = FINAL;
    if (this.dockPhase === FINAL && DockingSystem.canDock(w)) {
      DockingSystem.dock(w);
      this.cancel();
      return;
    }
    if (this.dockPhase === FINAL && !this.station.inDockCorridorPoint(ship.pos)
        && distDock > this.station.def.approachDistance) {
      this.dockPhase = APPROACH;
    }

    if (this.dockPhase === APPROACH) {
      const goal = this.station.approachPoint;
      this._toTarget.set(goal).sub(ship.pos);
      const dist = this._toTarget.len();
      const d = dist > 1e-3 ? this._toTarget.scl(1 / dist)
        : this._toTarget.set(MathUtils.cosDeg(this.station.dockHeading()),
          MathUtils.sinDeg(this.station.dockHeading()));
      const slow = dist - 12;
      const targetSpeed = slow > 0 ? Math.min(130, Math.sqrt(2 * accel * 0.55 * slow)) : 0;
      this._desired.set(d).scl(targetSpeed);
      for (let i = 0; i < w.asteroids.size; i++) this._avoid(w.asteroids.get(i), ship, w.up.maxSpeed());
      if (!this.station.inDockCorridorPoint(ship.pos)) this._avoidStation(this.station, ship, w.up.maxSpeed());
      this._relVel.set(ship.vel);
      // Retrofrenada anticipada (D-057, UPD-018): la nave no tiene rozamiento,
      // de modo que si viene más rápido que el perfil de frenado, el empuje
      // de avance nunca llega a frenarla (cono de empuje) y se pasa de largo.
      // Si la distancia de frenado v²/(2·a·0.55) supera a la que queda, se
      // apunta contra la velocidad y se retroquema con taper, como _steerStop.
      const retroDist = (speed * speed) / (2 * accel * 0.55);
      if (speed > STOP_SPEED && retroDist * 0.8 > dist) {
        const aimDeg = MathUtils.atan2(-this._relVel.y, -this._relVel.x) * MathUtils.radiansToDegrees;
        c.aiming = true;
        c.aimDeg = aimDeg;
        const misalign = Math.abs(wrapDeg(aimDeg - ship.heading));
        if (misalign < THRUST_CONE) {
          c.thrust = speed > BRAKE_TAPER ? 1 : MathUtils.clamp(speed / BRAKE_TAPER, 0.08, 1);
        }
        return;
      }
      this._need.set(this._desired).sub(this._relVel);
      const needLen = this._need.len();
      if (needLen > 4) {
        const aimDeg = MathUtils.atan2(this._need.y, this._need.x) * MathUtils.radiansToDegrees;
        const misalign = Math.abs(wrapDeg(aimDeg - ship.heading));
        c.aiming = true;
        c.aimDeg = aimDeg;
        if (misalign < THRUST_CONE) {
          c.thrust = MathUtils.clamp(needLen / accel, 0, 1);
        }
      }
      return;
    }

    // ALIGN y FINAL: guiado por el EJE de muelle (D-057, UPD-018). El vector
    // `desired` queda anclado al eje (perfil de velocidad a lo largo del
    // eje + corrección lateral de deriva/desplazamiento), así que `need`
    // rota de forma continua y el rumbo converge solo hacia el corredor.
    // Sólo se aplica retrofrenada si venimos demasiado rápido (cara contra
    // la velocidad); fuera de eso el rumbo sigue a `need`, sin el
    // bang-bang proa-eje/proa-necesidad del APK que bloqueaba la nave.
    const ang = this.station.dockHeading();
    const ux = MathUtils.cosDeg(ang), uy = MathUtils.sinDeg(ang);
    const nx = -uy, ny = ux;
    const dockPt = this.station.dockPoint;
    const dxp = dockPt.x - ship.pos.x, dyp = dockPt.y - ship.pos.y;
    const dAlong = dxp * ux + dyp * uy;
    // Desfase lateral de la nave respecto del eje que pasa por el muelle
    // (positivo = nave a offset propio de `n`). La corrección se manda en -n.
    const latErr = ship.pos.x * nx + ship.pos.y * ny - (dockPt.x * nx + dockPt.y * ny);
    const vAlong = ship.vel.x * ux + ship.vel.y * uy;
    const vNorm = ship.vel.x * nx + ship.vel.y * ny;
    const target = this.dockPhase === FINAL
      ? (dAlong > 4 ? Math.min(26, Math.max(9, dAlong * 0.9)) : 0)
      : (dAlong > 6 ? Math.min(18, Math.max(4, dAlong * 0.6)) : 0);
    // Retrofrenada a lo largo del eje: si venimos demasiado rápido, cara
    // contra la velocidad (taper) hasta quedar por debajo del perfil.
    if (vAlong > target + 2.5
        || (dAlong > 2 && vAlong > Math.sqrt(2 * accel * 0.55 * dAlong) * 1.05 + STOP_SPEED)) {
      this._relVel.set(ship.vel);
      const aimDeg = MathUtils.atan2(-this._relVel.y, -this._relVel.x) * MathUtils.radiansToDegrees;
      c.aiming = true;
      c.aimDeg = aimDeg;
      const misalign = Math.abs(wrapDeg(aimDeg - ship.heading));
      if (misalign < THRUST_CONE) {
        c.thrust = speed > BRAKE_TAPER ? 1 : MathUtils.clamp(speed / BRAKE_TAPER, 0.08, 1);
      }
      return;
    }
    // Velocidad lateral deseada: se opone al desplazamiento lateral y
    // cancela la deriva. Limitada para no serpentear cerca del corredor.
    const latVel = MathUtils.clamp(-0.9 * latErr, -18, 18) - 1.6 * vNorm;
    this._desired.set(ux * target + nx * latVel, uy * target + ny * latVel);
    for (let i = 0; i < w.asteroids.size; i++) this._avoid(w.asteroids.get(i), ship, w.up.maxSpeed());
    if (!this.station.inDockCorridorPoint(ship.pos)) this._avoidStation(this.station, ship, w.up.maxSpeed());
    this._relVel.set(ship.vel);
    this._need.set(this._desired).sub(this._relVel);
    const needLen = this._need.len();
    if (needLen > 4) {
      const aimDeg = MathUtils.atan2(this._need.y, this._need.x) * MathUtils.radiansToDegrees;
      const misalign = Math.abs(wrapDeg(aimDeg - ship.heading));
      c.aiming = true;
      c.aimDeg = aimDeg;
      if (misalign < THRUST_CONE) {
        c.thrust = MathUtils.clamp(needLen / accel, 0, 1);
      }
    } else {
      // Casi en el perfil: mantener el rumbo de muelle para entrar en el corredor.
      c.aiming = true;
      c.aimDeg = ang;
    }
  }

  _beginStop() {
    this.kind = STOP;
    this.rock = null;
    this.cell = null;
    this.station = null;
    this.stopTime = 0;
  }

  _steerStop(c, w, dt) {
    const ship = w.ship;
    this.stopTime += dt;
    const speed = ship.vel.len();
    if (speed < STOP_SPEED || this.stopTime > STOP_TIMEOUT) {
      ship.vel.setZero();
      this.cancel();
      return;
    }
    const aimDeg = MathUtils.atan2(-ship.vel.y, -ship.vel.x) * MathUtils.radiansToDegrees;
    const misalign = Math.abs(wrapDeg(aimDeg - ship.heading));
    c.aiming = true;
    c.aimDeg = aimDeg;
    if (misalign < THRUST_CONE) {
      const level = speed > BRAKE_TAPER ? 1 : MathUtils.clamp(speed / BRAKE_TAPER, 0.08, 1);
      c.thrust = level;
    }
  }

  _pendingDamage(w) {
    let sum = 0;
    const reach = this.rock.radius + Missile.RADIUS;
    for (let i = 0; i < w.missiles.size; i++) {
      const m = w.missiles.get(i);
      const dx = this.rock.pos.x - m.pos.x;
      const dy = this.rock.pos.y - m.pos.y;
      const dvx = this.rock.vel.x - m.vel.x;
      const dvy = this.rock.vel.y - m.vel.y;
      const dv2 = dvx * dvx + dvy * dvy;
      const t = dv2 > 1e-4 ? MathUtils.clamp(-(dx * dvx + dy * dvy) / dv2, 0, m.remaining()) : 0;
      const ex = dx + dvx * t;
      const ey = dy + dvy * t;
      if (ex * ex + ey * ey < reach * reach) sum += m.damage;
    }
    return sum;
  }

  /**
   * Menor tiempo positivo t tal que un proyectil que sale de (0,0) a velocidad s alcanza
   * (px + vx t, py + vy t). Devuelve -1 si no hay solución.
   */
  static interceptTime(px, py, vx, vy, s) {
    const a = vx * vx + vy * vy - s * s;
    const b = 2 * (px * vx + py * vy);
    const c = px * px + py * py;
    if (Math.abs(a) < 1e-4) {
      if (Math.abs(b) < 1e-4) return -1;
      const t = -c / b;
      return t > 0 ? t : -1;
    }
    const disc = b * b - 4 * a * c;
    if (disc < 0) return -1;
    const sq = Math.sqrt(disc);
    const t1 = (-b - sq) / (2 * a);
    const t2 = (-b + sq) / (2 * a);
    let best = -1;
    if (t1 > 0) best = t1;
    if (t2 > 0 && (best < 0 || t2 < best)) best = t2;
    return best;
  }

  /** Si un meteorito se acerca a la nave dentro de su margen, empuja la velocidad deseada para apartarse. */
  _avoid(a, ship, vmax) {
    const rx = ship.pos.x - a.pos.x;
    const ry = ship.pos.y - a.pos.y;
    const vx = ship.vel.x - a.vel.x;
    const vy = ship.vel.y - a.vel.y;
    const v2 = vx * vx + vy * vy;
    const t = v2 > 1e-4 ? MathUtils.clamp(-(rx * vx + ry * vy) / v2, 0, LOOKAHEAD) : 0;
    let mx = rx + vx * t;
    let my = ry + vy * t;
    let miss = Math.sqrt(mx * mx + my * my);
    const clearance = a.radius + SHIP_RADIUS + SAFE_GAP;
    if (miss >= clearance) return;
    if (miss < 0.001) {
      mx = -vy;
      my = vx;
      miss = Math.sqrt(mx * mx + my * my);
      if (miss < 0.001) { mx = 1; my = 0; miss = 1; }
    }
    const push = (clearance - miss) / clearance * vmax * 0.6;
    this._desired.x += (mx / miss) * push;
    this._desired.y += (my / miss) * push;
  }

  /** Empuja la velocidad deseada fuera del casco de la estación. */
  _avoidStation(station, ship, vmax) {
    if (!station) return;
    let dx = ship.pos.x - station.pos.x;
    let dy = ship.pos.y - station.pos.y;
    let dist = Math.sqrt(dx * dx + dy * dy);
    const clearance = station.def.radius + 55;
    if (dist >= clearance) return;
    if (dist < 0.001) { dx = 0; dy = -1; dist = 1; }
    const push = (clearance - dist) / clearance * vmax * 0.9;
    this._desired.x += (dx / dist) * push;
    this._desired.y += (dy / dist) * push;
  }

  _stillThere(w) {
    if (this.kind === ASTEROID) return w.asteroids.contains(this.rock, true);
    if (this.kind === MINE) return w.asteroids.contains(this.rock, true) && !this.rock.depleted();
    if (this.kind === FUEL) return w.fuel.contains(this.cell, true);
    if (this.kind === STATION) return this.station != null && this.station === w.station && !w.ship.docked;
    return false;
  }

  /** Anillo de puntos alrededor del objetivo, para verlo en el juego. */
  draw(shapes, ship, time) {
    if (this.kind === NONE) return;
    if (this.kind === STOP) {
      const r = SHIP_RADIUS * 2.15 + MathUtils.sin(time * 6) * 1.5;
      shapes.setColor(1, 0.62, 0.22, 0.80);
      for (let i = 0; i < 8; i++) {
        const a = i * 45 + time * 70;
        shapes.circle(ship.pos.x + MathUtils.cosDeg(a) * r,
          ship.pos.y + MathUtils.sinDeg(a) * r, 2.2, 4);
      }
      return;
    }
    const p = (this.kind === ASTEROID || this.kind === MINE) ? this.rock.pos
      : this.kind === STATION ? this.station.pos : this.cell.pos;
    const r = (this.kind === ASTEROID || this.kind === MINE) ? this.rock.radius + 12
      : this.kind === STATION ? this.station.def.radius + 24 : FuelPickup.RADIUS + 14;
    const pulse = 1 + 0.06 * MathUtils.sin(time * 5);
    if (this.kind === MINE) shapes.setColor(1, 0.78, 0.28, 0.90);
    else if (this.kind === ASTEROID) shapes.setColor(0.45, 0.85, 1, 0.85);
    else if (this.kind === STATION) shapes.setColor(0.45, 0.75, 1, 0.85);
    else shapes.setColor(0.40, 1, 0.62, 0.85);
    for (let i = 0; i < 12; i++) {
      const a = i * 30 + time * 45;
      shapes.circle(p.x + MathUtils.cosDeg(a) * r * pulse,
        p.y + MathUtils.sinDeg(a) * r * pulse, 2.2, 4);
    }
    shapes.setColor(1, 1, 1, 0.35);
    for (let i = 0; i < 6; i++) {
      const a = i * 60 - time * 30;
      shapes.circle(p.x + MathUtils.cosDeg(a) * r * 1.22,
        p.y + MathUtils.sinDeg(a) * r * 1.22, 1.4, 4);
    }
  }

  /** Halo del objetivo, en la pasada aditiva. */
  drawGlow(batch, art, ship, time) {
    if (this.kind === NONE) return;
    if (this.kind === STOP) {
      const pulse = 0.6 + 0.4 * MathUtils.sin(time * 6);
      art.glow(batch, ship.pos.x, ship.pos.y, SHIP_RADIUS * 5.5, WARN, 0.10 * pulse);
      const r = SHIP_RADIUS * 2.15 + MathUtils.sin(time * 6) * 1.5;
      for (let i = 0; i < 8; i++) {
        const a = i * 45 + time * 70;
        art.glow(batch, ship.pos.x + MathUtils.cosDeg(a) * r,
          ship.pos.y + MathUtils.sinDeg(a) * r, 9, WARN, 0.28);
      }
      return;
    }
    const p = (this.kind === ASTEROID || this.kind === MINE) ? this.rock.pos
      : this.kind === STATION ? this.station.pos : this.cell.pos;
    const r = (this.kind === ASTEROID || this.kind === MINE) ? this.rock.radius + 12
      : this.kind === STATION ? this.station.def.radius + 24 : FuelPickup.RADIUS + 14;
    const pulse = 0.6 + 0.4 * MathUtils.sin(time * 5);
    const c = this.kind === MINE ? GOLD
      : this.kind === ASTEROID ? ACCENT
      : this.kind === STATION ? ACCENT : GOOD;
    art.glow(batch, p.x, p.y, r * 3.2, c, 0.10 * pulse);
    for (let i = 0; i < 12; i++) {
      const a = i * 30 + time * 45;
      art.glow(batch, p.x + MathUtils.cosDeg(a) * r,
        p.y + MathUtils.sinDeg(a) * r, 10, c, 0.35);
    }
  }
}
