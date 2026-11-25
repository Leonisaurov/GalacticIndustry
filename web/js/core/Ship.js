// Nave del jugador (Ship): gira hacia el joystick o con teclado, acelera con
// inercia y gasta combustible. Incluye el dibujo completo (silueta facetada,
// alas con integridad, cabina, mejoras visibles y módulos).
import { PART, PART_COUNT } from "./ShipConstants.js";
import { Vector2 } from "../gdx/Vector2.js";
import { Color } from "../gdx/Color.js";
import { MathUtils } from "../gdx/MathUtils.js";
import { CargoHold } from "./CargoHold.js";
import { EnergyCapacitor } from "./EnergyCapacitor.js";
import { MiningLaser } from "./MiningLaser.js";
import { TractorBeam } from "./TractorBeam.js";
import { Missile } from "./Missile.js";
import { MassModel } from "./MassModel.js";
import { SHIP_CLASS } from "./ShipClassDef.js";
import { SHIP_SLOTS, ShipSlotDef } from "./ShipSlotDef.js";
import { SHIP_MODULE } from "./ShipModuleDef.js";
import { ShipModuleDef } from "./ShipModuleDef.js";
import { ShipLoadout, MOTOR } from "./ShipLoadout.js";
import { Upgrades } from "./Upgrades.js";
import { SHIP_CATEGORY } from "./ShipSpec.js";
import {
  ACCENT, TRACTOR, INFO, WARN, GOOD, O2, GOLD,
} from "../render/Visuals.js";
import { GameData } from "./GameData.js";

export const RADIUS = 16;
export const TURN_SPEED = 220;
export const FUEL_PER_SEC_THRUST = 10;
export const FUEL_PER_SHOT = 2;

const PART_MAX = 100;
const TANK_LEAK = 2.2;
const clamp = (v, min, max) => (v < min ? min : v > max ? max : v);
export const wrapDeg = (a) => ((a % 360) + 540) % 360 - 180;

export class Ship {
  static RADIUS = RADIUS;
  static TURN_SPEED = TURN_SPEED;
  static FUEL_PER_SEC_THRUST = FUEL_PER_SEC_THRUST;
  static FUEL_PER_SHOT = FUEL_PER_SHOT;
  static PART_MAX = PART_MAX;
  static TANK_LEAK = TANK_LEAK;
  static PART_NAMES = ["CASCO", "MOTOR", "DEPOSITO", "CANON", "TIMON", "ALA IZQ", "ALA DER", "SOPORTE", "LASER"];

  constructor() {
    this.cargo = GameData.newCargoHold();
    this.capacitor = new EnergyCapacitor();
    this.laser = new MiningLaser();
    this.tractor = new TractorBeam();
    this.pos = new Vector2();
    this.vel = new Vector2();
    this.dir = new Vector2(0, 1);
    this.heading = 90;
    this.fuel = 0;
    this.maxFuel = 0;
    this.maxHull = 100;
    /** Integridad de cada parte: 0 = destruida. */
    this.part = new Array(9).fill(PART_MAX);
    this.lastDamaged = -1;
    this.damageFlash = 0;
    this.cooldown = 0;
    this.invulnerable = 0;
    this.thrusting = false;
    /** La nave ha explotado; no se dibuja hasta la siguiente partida. */
    this.wrecked = false;
    /** La nave está acoplada a una estación. */
    this.docked = false;
    /** Clase de nave; afecta a estadísticas y silueta. */
    this.shipClass = SHIP_CLASS.MINER;
    /** Capacidad de depósito propia de la nave comprada (UPD-006-T39). */
    this.specFuelCapacity = 0;
    /** Multiplicador de consumo propio de la nave (1 = normal). */
    this.specFuelFactor = 1;
    /** Multiplicador de masa base (1 = normal). */
    this.specMassFactor = 1;
    /** Categoría comercial de la nave (SCRAP/USED/NEW); la fija ShipSpec.applyTo. */
    this.shipCategory = SHIP_CATEGORY.NEW;
    /** Instantánea de los módulos instalados para el casco (sincronizada por frame). */
    this.visualModules = new Array(4).fill(null);
    /** Instantánea de los niveles de mejora (MOTOR..TRACTOR) para el casco. */
    this.visualLevels = new Array(8).fill(0);
    /** Evento: índice del sistema que acaba de llegar a 0 (-1 = ninguno); lo consume GameWorld. */
    this.systemDownEvent = -1;
  }

  reset(up, x, y) {
    this.pos.set(x, y);
    this.vel.set(0, 0);
    this.heading = 90;
    this.dir.set(0, 1);
    this.shipClass = up.shipClass();
    this.maxHull = up.hull();
    for (let i = 0; i < 9; i++) this.part[i] = i === PART.HULL ? this.maxHull : PART_MAX;
    this.specFuelCapacity = up.maxFuel();
    this.specFuelFactor = 1;
    this.specMassFactor = 1;
    this.maxFuel = up.maxFuel();
    this.fuel = this.maxFuel;
    this.cargo.setCapacity(up.cargoCapacity());
    this.cargo.clear();
    this.laser.setLevel(up.laserLevel());
    this.capacitor.setMaxEnergy(up.capacitorMax());
    this.capacitor.reset();
    this.laser.stop();
    this.tractor.setLevel(up.tractorLevel());
    this.tractor.setRangeBonus(up.hasShipModule(SHIP_MODULE.TOOLS) ? Upgrades.TOOLS_TRACTOR_BONUS : 0);
    this.tractor.stop();
    this.cooldown = 0;
    this.invulnerable = 0;
    this.lastDamaged = -1;
    this.damageFlash = 0;
    this.wrecked = false;
    this.docked = false;
    this.shipCategory = SHIP_CATEGORY.NEW;
    this.visualModules.fill(null);
    this.visualLevels.fill(0);
  }

  /** Sincroniza la vista de módulos y niveles (arrays en memoria; sin allocs). */
  syncCustomization(loadout) {
    for (let i = 0; i < this.visualModules.length; i++) {
      this.visualModules[i] = loadout == null ? null : ShipModuleDef.byId(loadout.module(i));
    }
    for (let i = 0; i < this.visualLevels.length; i++) {
      this.visualLevels[i] = loadout == null ? 0 : loadout.level(i);
    }
  }

  visualLevel(index) {
    return index >= 0 && index < this.visualLevels.length ? this.visualLevels[index] : 0;
  }

  cargoHold() { return this.cargo; }

  /**
   * Copia el estado de la nave del jugador al llegar a otro sector.
   */
  copyTravelStateFrom(other) {
    if (!other) return;
    this.fuel = Math.max(0, Math.min(other.fuel, this.maxFuel));
    for (let i = 0; i < 9; i++) this.part[i] = other.part[i];
    this.maxHull = other.maxHull;
    this.cargo.clear();
    for (const entry of other.cargo.entries()) {
      this.cargo.restore(entry.commodity, entry.amount);
    }
    this.capacitor.energy = Math.max(0, Math.min(other.capacitor.energy, this.capacitor.maxEnergy));
    this.laser.setLevel(other.laser.level());
    this.tractor.setLevel(other.tractor.level());
    this.cooldown = 0;
    this.invulnerable = 0;
    this.lastDamaged = -1;
    this.damageFlash = 0;
    this.thrusting = false;
    this.wrecked = false;
    this.docked = false;
    this.pos.set(0, -220);
    this.vel.set(0, 0);
    this.heading = 90;
    this.dir.set(0, 1);
  }

  /** Gira, acelera según el nivel del acelerador y mueve la nave. */
  update(dt, up, c) {
    const wing = this.wingFactor();
    const steer = this.steerFactor() * (0.55 + 0.45 * wing);
    const massTurn = MassModel.turnFactor(this.cargo);
    const massAccel = MassModel.accelerationFactor(this.cargo) / Math.max(0.5, this.specMassFactor);
    const massSpeed = MassModel.speedFactor(this.cargo);
    const massFuel = MassModel.fuelFactor(this.cargo);
    if (c.aiming) {
      const step = TURN_SPEED * steer * massTurn * dt;
      this.heading += clamp(wrapDeg(c.aimDeg - this.heading), -step, step);
    } else {
      this.heading += c.turn * TURN_SPEED * steer * massTurn * dt;
    }
    this.heading = wrapDeg(this.heading + this.wingBalance() * 9 * dt);
    this.dir.set(MathUtils.cosDeg(this.heading), MathUtils.sinDeg(this.heading));

    const level = clamp(c.thrust, 0, 1);
    const engine = this.engineFactor();
    this.thrusting = level > 0.01 && this.fuel > 0;
    if (this.thrusting) {
      this.vel.mulAdd(this.dir, up.thrust() * engine * level * massAccel * dt);
      this.fuel = Math.max(0, this.fuel - FUEL_PER_SEC_THRUST * up.fuelUse()
        * massFuel * Math.max(0.6, this.specFuelFactor) * level * dt);
    }
    const max = up.maxSpeed() * (0.35 + 0.65 * engine)
      * (0.78 + 0.22 * wing) * massSpeed
      / Math.sqrt(Math.max(0.6, this.specMassFactor));
    if (this.vel.len2() > max * max) {
      this.vel.setLength(max);
    }
    this.pos.mulAdd(this.vel, dt);

    this.maxFuel = Math.max(this.specFuelCapacity, up.maxFuel()) * this.tankFactor();
    if (this.fuel > this.maxFuel) this.fuel = this.maxFuel;
    const tank = this.part[PART.TANK] / PART_MAX;
    if (tank < 0.999) {
      this.fuel = Math.max(0, this.fuel - TANK_LEAK * (1 - tank) * dt);
    }

    this.cooldown = Math.max(0, this.cooldown - dt);
    this.invulnerable = Math.max(0, this.invulnerable - dt);
    this.damageFlash = Math.max(0, this.damageFlash - dt);
  }

  engineFactor() { return 0.10 + 0.90 * this.part[PART.ENGINE] / PART_MAX; }
  steerFactor() { return 0.20 + 0.80 * this.part[PART.STEERING] / PART_MAX; }
  cannonFactor() { return this.part[PART.CANNON] / PART_MAX; }
  tankFactor() { return 0.40 + 0.60 * this.part[PART.TANK] / PART_MAX; }
  laserFactor() { return this.part[PART.MINING_LASER] / PART_MAX; }

  /** Media de integridad de las dos alas; afecta a giro y velocidad. */
  wingFactor() { return (this.part[PART.WING_LEFT] + this.part[PART.WING_RIGHT]) / (2 * PART_MAX); }

  /** Desequilibrio entre alas: negativo si falta la derecha, positivo si falta la izquierda. */
  wingBalance() { return (this.part[PART.WING_RIGHT] - this.part[PART.WING_LEFT]) / PART_MAX; }

  partMax(index) { return index === PART.HULL ? this.maxHull : PART_MAX; }
  hullGone() { return this.part[PART.HULL] <= 0; }

  damage(index, amount) {
    if (index < 0 || index >= PART_COUNT || amount <= 0) return;
    const prev = this.part[index];
    this.part[index] = Math.max(0, this.part[index] - amount);
    if (prev > 0 && this.part[index] <= 0) this.systemDownEvent = index;
    this.lastDamaged = index;
    this.damageFlash = 1.4;
  }

  repair(index) {
    this.part[index] = this.partMax(index);
    this.damageFlash = 0;
    this.lastDamaged = -1;
  }

  /** Recalcula la capacidad del depósito tras una reparación o un cambio de mejora. */
  syncFuel(up) {
    this.maxFuel = Math.max(this.specFuelCapacity, up.maxFuel()) * this.tankFactor();
    if (this.fuel > this.maxFuel) this.fuel = this.maxFuel;
  }

  syncCargo(up) { this.cargo.setCapacity(up.cargoCapacity()); }

  syncLaser(up) {
    this.laser.setLevel(up.laserLevel());
    const oldMax = this.capacitor.maxEnergy;
    const fraction = oldMax > 0 ? this.capacitor.energy / oldMax : 1;
    this.capacitor.setMaxEnergy(up.capacitorMax());
    this.capacitor.energy = this.capacitor.maxEnergy * clamp(fraction, 0, 1);
  }

  syncTractor(up) {
    this.tractor.setLevel(up.tractorLevel());
    this.tractor.setRangeBonus(up.hasShipModule(SHIP_MODULE.TOOLS) ? Upgrades.TOOLS_TRACTOR_BONUS : 0);
  }

  canFire() {
    return !this.docked && this.cooldown <= 0 && this.fuel >= FUEL_PER_SHOT * 0.6 && this.part[PART.CANNON] > 0;
  }

  fire(up) {
    const cannon = this.cannonFactor();
    this.cooldown = up.fireCooldown() * (1 + 1.6 * (1 - cannon));
    this.fuel = Math.max(0, this.fuel - FUEL_PER_SHOT * up.fuelUse());
    const damage = Math.max(1, Math.round(up.damage() * (0.35 + 0.65 * cannon)));
    return new Missile(this.pos.x + this.dir.x * RADIUS, this.pos.y + this.dir.y * RADIUS,
      this.dir, this.vel, damage);
  }

  refuel(amount) { this.fuel = Math.min(this.maxFuel, this.fuel + amount); }

  draw(shapes, time) {
    if (this.wrecked) return;
    const flicker = this.invulnerable > 0 && (Math.floor(this.invulnerable * 4) % 2 === 0) ? 0.4 : 1;
    const size = RADIUS * 1.28;
    Ship._drawBody(shapes, this.pos.x, this.pos.y, this.heading, size, this.thrusting, flicker, time,
      this.part[PART.WING_LEFT], this.part[PART.WING_RIGHT], this.shipClass, this.shipCategory,
      this.visualModules, this.visualLevels);
  }

  drawGlow(batch, art, time) {
    if (this.wrecked) return;
    const c = MathUtils.cosDeg(this.heading);
    const s = MathUtils.sinDeg(this.heading);
    const ex = this.pos.x - c * RADIUS * 1.32;
    const ey = this.pos.y - s * RADIUS * 1.32;
    if (this.thrusting) {
      const f = 0.72 + 0.28 * MathUtils.sin(time * 9);
      const motorBoost = 1 + 0.12 * this.visualLevel(MOTOR);
      art.glow(batch, ex, ey, RADIUS * 3.8 * motorBoost, FLAME, 0.55 * f);
      art.glow(batch, ex, ey, RADIUS * 1.8 * motorBoost, Color.WHITE, 0.70 * f);
    } else {
      art.glow(batch, ex, ey, RADIUS * 1.7, ACCENT, 0.18);
    }
    if (this.invulnerable > 0) {
      const pulse = 0.55 + 0.45 * MathUtils.sin(time * 8);
      art.glow(batch, this.pos.x, this.pos.y, RADIUS * 7.0, ACCENT, 0.16 * pulse);
    }
  }

  static _drawBody(shapes, x, y, headingDeg, size, thrusting, alpha, time,
                   wingLeft, wingRight, shipClass, category, modules, levels) {
    const cls = shipClass ?? SHIP_CLASS.MINER;
    const cat = category ?? SHIP_CATEGORY.NEW;
    const hullB = cat === SHIP_CATEGORY.SCRAP ? 0.62 : cat === SHIP_CATEGORY.USED ? 0.85 : 1.06;
    const c = MathUtils.cosDeg(headingDeg);
    const sn = MathUtils.sinDeg(headingDeg);
    const sw = cls.shapeWidth;
    const sl = cls.shapeLength;
    const outline = Ship._outlineFor(cls);
    const leftScale = wingLeft <= 0 ? 0 : 0.55 + 0.45 * wingLeft / PART_MAX;
    const rightScale = wingRight <= 0 ? 0 : 0.55 + 0.45 * wingRight / PART_MAX;

    const flameSize = size * (levels != null ? 1 + 0.10 * levels[MOTOR] : 1);
    if (thrusting) {
      const f = 0.72 + 0.28 * MathUtils.sin(time * 9);
      Ship._tri(shapes, x, y, c, sn, flameSize, -0.72, 0.22, -1.48, 0, -0.72, -0.22,
        1, 0.40, 0.10, 0.80 * f * alpha);
      Ship._tri(shapes, x, y, c, sn, flameSize, -0.70, 0.12, -1.12, 0, -0.70, -0.12,
        0.55, 0.85, 1, 0.90 * f * alpha);
      Ship._tri(shapes, x, y, c, sn, flameSize, -0.68, 0.05, -0.96, 0, -0.68, -0.05,
        1, 1, 1, 0.95 * f * alpha);
    }

    const n = outline.length / 2;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      let ax = outline[i * 2] * sw;
      let ay = outline[i * 2 + 1] * sl;
      let bx = outline[j * 2] * sw;
      let by = outline[j * 2 + 1] * sl;
      if ((i === 2 || i === 3) && leftScale < 1) { ax = 0.35 + (ax - 0.35) * leftScale; ay = 0.13 + (ay - 0.13) * leftScale; }
      if ((j === 2 || j === 3) && leftScale < 1) { bx = 0.35 + (bx - 0.35) * leftScale; by = 0.13 + (by - 0.13) * leftScale; }
      if ((i === 8 || i === 9) && rightScale < 1) { ax = 0.35 + (ax - 0.35) * rightScale; ay = -0.13 + (ay + 0.13) * rightScale; }
      if ((j === 8 || j === 9) && rightScale < 1) { bx = 0.35 + (bx - 0.35) * rightScale; by = -0.13 + (by + 0.13) * rightScale; }
      Ship._tri(shapes, x, y, c, sn, size * 1.085, ax, ay, bx, by,
        0, 0, 0.015, 0.05, 0.11, 0.95 * alpha);
    }

    Ship._tri(shapes, x, y, c, sn, size, 0.98, 0, 0.30, 0.17, -0.62, 0.13,
      0.82 * hullB, 0.94 * hullB, Math.min(1, hullB), 0.98 * alpha);
    Ship._tri(shapes, x, y, c, sn, size, 0.98, 0, -0.62, 0.13, -0.62, -0.13,
      0.68 * hullB, 0.84 * hullB, 0.98 * hullB, 0.98 * alpha);
    Ship._tri(shapes, x, y, c, sn, size, 0.98, 0, -0.62, -0.13, 0.30, -0.17,
      0.52 * hullB, 0.72 * hullB, 0.92 * hullB, 0.98 * alpha);
    Ship._tri(shapes, x, y, c, sn, size, 0.94, 0, 0.22, 0.055, 0.22, -0.055,
      1, 1, 1, (cat === SHIP_CATEGORY.NEW ? 0.9 : 0.62) * alpha);

    for (let wi = 0; wi < Ship.WING_SHAPES.length; wi++) {
      const w = Ship.WING_SHAPES[wi];
      const sc = wi === 0 ? leftScale : rightScale;
      const rx = w[0];
      const ry = w[1];
      if (sc <= 0) {
        const sg = w[1] > 0 ? 1 : -1;
        Ship._tri(shapes, x, y, c, sn, size, 0.34, sg * 0.12, 0.16, sg * 0.34,
          0.10, sg * 0.05, 0.18, 0.15, 0.18, 0.95 * alpha);
        Ship._tri(shapes, x, y, c, sn, size, 0.30, sg * 0.13, 0.18, sg * 0.30,
          0.14, sg * 0.12, 1, 0.42, 0.12, 0.75 * alpha);
        continue;
      }
      const ax = rx, ay = ry;
      const bx = rx + (w[2] - rx) * sc, by = ry + (w[3] - ry) * sc;
      const cx = rx + (w[4] - rx) * sc, cy = ry + (w[5] - ry) * sc;
      const dx = rx + (w[6] - rx) * sc, dy = ry + (w[7] - ry) * sc;
      const ex = rx + (w[0] * 0.62 - rx) * sc, ey = ry + (w[1] * 1.45 - ry) * sc;
      const tx = rx + (w[4] * 1.22 - rx) * sc, ty = ry + (w[5] * 1.15 - ry) * sc;
      const wear = (0.45 + 0.55 * sc) * (cat === SHIP_CATEGORY.SCRAP ? 0.72
        : cat === SHIP_CATEGORY.USED ? 0.88 : 1);
      Ship._tri(shapes, x, y, c, sn, size, ax, ay, bx, by, cx, cy,
        0.19 * wear, 0.46 * wear, 0.82 * wear, 0.97 * alpha);
      Ship._tri(shapes, x, y, c, sn, size, ax, ay, cx, cy, dx, dy,
        0.10 * wear, 0.30 * wear, 0.62 * wear, 0.97 * alpha);
      Ship._tri(shapes, x, y, c, sn, size, ax, ay, bx, by, ex, ey,
        0.48 * wear, 0.82 * wear, wear, 0.65 * alpha);
      Ship._tri(shapes, x, y, c, sn, size, bx, by, cx, cy, tx, ty,
        1, 0.58, 0.20, 0.90 * alpha);
    }

    if (cat === SHIP_CATEGORY.SCRAP) {
      Ship._tri(shapes, x, y, c, sn, size, 0.30, 0.10, 0.06, 0.16, 0.16, 0.02,
        0.14, 0.11, 0.09, 0.9 * alpha);
      Ship._tri(shapes, x, y, c, sn, size, -0.10, -0.12, -0.34, -0.10, -0.12, -0.02,
        0.16, 0.09, 0.07, 0.85 * alpha);
    } else if (cat === SHIP_CATEGORY.USED) {
      Ship._tri(shapes, x, y, c, sn, size, 0.22, -0.06, 0.05, -0.13, 0.12, 0.05,
        0.16, 0.14, 0.12, 0.75 * alpha);
    }

    Ship._tri(shapes, x, y, c, sn, size, -0.30, 0.15, -0.74, 0.10, -0.74, -0.10,
      0.14, 0.24, 0.48, 0.98 * alpha);
    Ship._tri(shapes, x, y, c, sn, size, -0.30, -0.15, -0.74, -0.10, -0.74, 0.10,
      0.10, 0.18, 0.40, 0.98 * alpha);
    Ship._tri(shapes, x, y, c, sn, size, -0.62, 0.11, -0.78, 0.07, -0.78, -0.07,
      0.05, 0.09, 0.16, alpha);
    Ship._tri(shapes, x, y, c, sn, size, -0.62, -0.11, -0.78, -0.07, -0.78, 0.07,
      0.05, 0.09, 0.16, alpha);

    if (levels != null) {
      Ship._drawUpgradeDecals(shapes, x, y, c, sn, size, time, alpha, levels);
    }

    if (modules != null) {
      const slots = ShipSlotDef.forClass(cls);
      for (let i = 0; i < modules.length && i < slots.length; i++) {
        const def = modules[i];
        if (def == null) continue;
        const slot = slots[i];
        const px = x + (slot.localX * c - slot.localY * sn) * size;
        const py = y + (slot.localX * sn + slot.localY * c) * size;
        shapes.setColor(0.08, 0.11, 0.15, 0.95 * alpha);
        shapes.circle(px, py, 0.085 * size, 8);
        const mc = Ship._moduleColor(def);
        shapes.setColor(mc.r, mc.g, mc.b, 0.95 * alpha);
        shapes.circle(px, py, 0.045 * size, 8);
      }
    }

    const ccx = x + 0.30 * c * size;
    const ccy = y + 0.30 * sn * size;
    shapes.setColor(0.10, 0.75, 0.95, 0.98 * alpha);
    shapes.circle(ccx, ccy, 0.145 * size, 14);
    shapes.setColor(0.70, 1, 1, 0.95 * alpha);
    shapes.circle(ccx + 0.035 * size * c, ccy + 0.035 * size * sn, 0.075 * size, 10);
  }

  static _drawUpgradeDecals(shapes, x, y, c, sn, size, time, alpha, levels) {
    if (!levels) return;
    const motor = levels[MOTOR];
    const deposito = levels[1];
    const canon = levels[2];
    const blindaje = levels[3];
    const bodega = levels[5];
    const laser = levels[6];
    const tractor = levels[7];

    if (blindaje >= 2) {
      Ship._tri(shapes, x, y, c, sn, size, 0.30, 0.17, 0.10, 0.22, -0.18, 0.17,
        0.34, 0.42, 0.50, 0.98 * alpha);
      Ship._tri(shapes, x, y, c, sn, size, 0.30, -0.17, 0.10, -0.22, -0.18, -0.17,
        0.34, 0.42, 0.50, 0.98 * alpha);
      if (blindaje >= 4) {
        Ship._tri(shapes, x, y, c, sn, size, -0.10, 0.18, -0.32, 0.23, -0.44, 0.15,
          0.30, 0.37, 0.45, 0.98 * alpha);
        Ship._tri(shapes, x, y, c, sn, size, -0.10, -0.18, -0.32, -0.23, -0.44, -0.15,
          0.30, 0.37, 0.45, 0.98 * alpha);
      }
    }

    if (bodega >= 1) {
      shapes.setColor(0.28, 0.33, 0.40, 0.98 * alpha);
      shapes.circle(x + (0.02 * c - 0.30 * sn) * size, y + (0.02 * sn + 0.30 * c) * size, 0.10 * size, 10);
      shapes.circle(x + (0.02 * c + 0.30 * sn) * size, y + (0.02 * sn - 0.30 * c) * size, 0.10 * size, 10);
      shapes.setColor(0.55, 0.66, 0.75, 0.95 * alpha);
      shapes.circle(x + (0.02 * c - 0.30 * sn) * size, y + (0.02 * sn + 0.30 * c) * size, 0.055 * size, 8);
      shapes.circle(x + (0.02 * c + 0.30 * sn) * size, y + (0.02 * sn - 0.30 * c) * size, 0.055 * size, 8);
    }

    if (canon >= 1) {
      const len = 0.26 + 0.055 * canon;
      Ship._tri(shapes, x, y, c, sn, size, 0.98, 0.035, 0.98 + len, 0.02, 0.98 + len, -0.02,
        0.16, 0.20, 0.26, alpha);
      Ship._tri(shapes, x, y, c, sn, size, 0.98, -0.035, 0.98 + len, -0.02, 0.98 + len, 0.02,
        0.10, 0.13, 0.18, alpha);
      shapes.setColor(0.36, 0.44, 0.55, alpha);
      shapes.circle(x + (0.98 + len) * c * size, y + (0.98 + len) * sn * size, 0.035 * size, 8);
    }

    if (deposito >= 1) {
      shapes.setColor(0.20, 0.25, 0.33, 0.98 * alpha);
      shapes.circle(x + (0.05 * c - 0.27 * sn) * size, y + (0.05 * sn + 0.27 * c) * size, 0.085 * size, 10);
      shapes.setColor(0.50, 0.58, 0.66, 0.95 * alpha);
      shapes.circle(x + (0.05 * c - 0.27 * sn) * size, y + (0.05 * sn + 0.27 * c) * size, 0.048 * size, 8);
    }

    if (laser >= 1) {
      const tint = Math.min(1, 0.55 + 0.09 * laser);
      shapes.setColor(0.16, 0.34, 0.44, 0.98 * alpha);
      shapes.circle(x + 0.42 * c * size, y + 0.42 * sn * size, 0.075 * size, 10);
      shapes.setColor(0.35 * tint, 0.75 * tint, 0.95 * tint, 0.95 * alpha);
      shapes.circle(x + 0.42 * c * size, y + 0.42 * sn * size, 0.042 * size, 8);
    }

    if (tractor >= 1) {
      const spread = 0.42 + 0.05 * tractor;
      Ship._tri(shapes, x, y, c, sn, size, -0.46, 0.10,
        -0.46 - 0.16, spread, -0.30, 0.26, 0.16, 0.24, 0.32, 0.98 * alpha);
      Ship._tri(shapes, x, y, c, sn, size, -0.46, -0.10,
        -0.46 - 0.16, -spread, -0.30, -0.26, 0.16, 0.24, 0.32, 0.98 * alpha);
      shapes.setColor(0.35, 1, 0.78, 0.5 * alpha);
      shapes.circle(x + ((-0.46 - 0.16) * c - spread * sn) * size,
        y + ((-0.46 - 0.16) * sn + spread * c) * size, 0.028 * size, 8);
      shapes.circle(x + ((-0.46 - 0.16) * c + spread * sn) * size,
        y + ((-0.46 - 0.16) * sn - spread * c) * size, 0.028 * size, 8);
    }
  }

  static _outlineFor(cls) {
    if (cls === SHIP_CLASS.EXPLORER) return Ship.EXPLORER_OUTLINE;
    if (cls === SHIP_CLASS.HAULER) return Ship.HAULER_OUTLINE;
    return Ship.OUTLINE;
  }

  static _moduleColor(def) {
    switch (def.id) {
      case SHIP_MODULE.MINING.id: return TRACTOR;
      case SHIP_MODULE.RADAR.id: return INFO;
      case SHIP_MODULE.PROPULSION.id: return WARN;
      case SHIP_MODULE.TOOLS.id: return GOOD;
      case SHIP_MODULE.NAVIGATION.id: return O2;
      case SHIP_MODULE.DOCKING_AUTOPILOT.id: return GOLD;
      default: return ACCENT;
    }
  }

  static _tri(shapes, x, y, c, sn, size, ax, ay, bx, by, cx, cy, r, g, b, a) {
    const x0 = x + (ax * c - ay * sn) * size;
    const y0 = y + (ax * sn + ay * c) * size;
    const x1 = x + (bx * c - by * sn) * size;
    const y1 = y + (bx * sn + by * c) * size;
    const x2 = x + (cx * c - cy * sn) * size;
    const y2 = y + (cx * sn + cy * c) * size;
    shapes.setColor(r, g, b, a);
    shapes.triangle(x0, y0, x1, y1, x2, y2);
  }
}

const FLAME = new Color(1, 0.42, 0.12, 1);

Ship.WING_SHAPES = Object.freeze([
  Object.freeze([0.35, 0.13, 0.16, 0.62, -0.29, 0.55, -0.31, 0.16]),
  Object.freeze([0.35, -0.13, 0.16, -0.62, -0.29, -0.55, -0.31, -0.16]),
]);

Ship.OUTLINE = Object.freeze([
  1.00, 0.00, 0.42, 0.18, 0.16, 0.64, -0.30, 0.58, -0.34, 0.16, -0.78, 0.10,
  -0.78, -0.10, -0.34, -0.16, -0.30, -0.58, 0.16, -0.64, 0.42, -0.18,
]);

Ship.EXPLORER_OUTLINE = Object.freeze([
  1.12, 0.00, 0.34, 0.11, 0.10, 0.36, -0.30, 0.31, -0.46, 0.13, -0.74, 0.08,
  -0.74, -0.08, -0.46, -0.13, -0.30, -0.31, 0.10, -0.36, 0.34, -0.11,
]);

Ship.HAULER_OUTLINE = Object.freeze([
  0.74, 0.00, 0.56, 0.19, 0.47, 0.29, -0.12, 0.44, -0.30, 0.44, -0.30, 0.19,
  -0.76, 0.13, -0.76, -0.13, -0.30, -0.19, -0.30, -0.44, -0.12, -0.44,
  0.47, -0.29, 0.56, -0.19,
]);
