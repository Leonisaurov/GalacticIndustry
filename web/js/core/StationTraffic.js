// Tráfico cosmético alrededor de la estación (StationTraffic).
import { MathUtils } from "../gdx/MathUtils.js";
import { SHIP_CLASS } from "./ShipClassDef.js";
import { Ship } from "./Ship.js";
import { WARN, INFO, GOOD } from "../render/Visuals.js";

export const TRAFFIC_SHIPS = 3;
export const TRAFFIC_ACTIVE_RADIUS = 1400;

const ANGLES = [260, 270, 290];
const RANGES = [300, 380, 300];
const SPEEDS = [0.055, 0.070, 0.045];
const SHIP_SIZE = 11;
const CLASSES = [SHIP_CLASS.MINER, SHIP_CLASS.EXPLORER, SHIP_CLASS.HAULER];
const GLOWS = [WARN, INFO, GOOD];

export class StationTraffic {
  static SHIPS = TRAFFIC_SHIPS;
  static ACTIVE_RADIUS = TRAFFIC_ACTIVE_RADIUS;

  constructor() {
    this.cycle = new Array(TRAFFIC_SHIPS).fill(0);
    this.x = new Array(TRAFFIC_SHIPS).fill(0);
    this.y = new Array(TRAFFIC_SHIPS).fill(0);
    this.heading = new Array(TRAFFIC_SHIPS).fill(0);
    this.trailTimer = 0;
    this.activeFlag = false;
    this.reset();
  }

  reset() {
    for (let i = 0; i < TRAFFIC_SHIPS; i++) this.cycle[i] = i * 0.31;
    this.trailTimer = 0;
    this.activeFlag = false;
  }

  active() { return this.activeFlag; }

  /** Naves visibles ahora (todas o ninguna). */
  activeCount() { return this.activeFlag ? TRAFFIC_SHIPS : 0; }

  update(dt, playerPos, station, effects) {
    if (!playerPos || !station || dt <= 0) return;
    this.activeFlag = playerPos.dst(station.pos) <= TRAFFIC_ACTIVE_RADIUS;
    if (!this.activeFlag) return;
    this.trailTimer += dt;
    const emit = this.trailTimer >= 0.06;
    if (emit) this.trailTimer = 0;
    for (let i = 0; i < TRAFFIC_SHIPS; i++) {
      this.cycle[i] += SPEEDS[i] * dt;
      while (this.cycle[i] >= 2) this.cycle[i] -= 2;
      const phase = this.cycle[i] <= 1 ? this.cycle[i] : 2 - this.cycle[i];
      const outbound = this.cycle[i] <= 1;
      const angle = ANGLES[i];
      const radius = station.def.radius + 55 + phase * RANGES[i];
      this.x[i] = station.pos.x + MathUtils.cosDeg(angle) * radius;
      this.y[i] = station.pos.y + MathUtils.sinDeg(angle) * radius;
      this.heading[i] = outbound ? angle : angle + 180;
      if (emit && effects) {
        const back = SHIP_SIZE * 1.05;
        const ex = this.x[i] - MathUtils.cosDeg(this.heading[i]) * back;
        const ey = this.y[i] - MathUtils.sinDeg(this.heading[i]) * back;
        effects.trail(ex, ey, -MathUtils.cosDeg(this.heading[i]) * 20,
          -MathUtils.sinDeg(this.heading[i]) * 20, WARN, 1.6, 0.18);
      }
    }
  }

  draw(shapes, station, time) {
    if (!this.activeFlag || !station) return;
    for (let i = 0; i < TRAFFIC_SHIPS; i++) {
      Ship._drawBody(shapes, this.x[i], this.y[i], this.heading[i], SHIP_SIZE, true, 0.92,
        time + i * 0.7, 100, 100, CLASSES[i]);
    }
  }

  drawGlow(batch, art, station, time) {
    if (!this.activeFlag || !station) return;
    for (let i = 0; i < TRAFFIC_SHIPS; i++) {
      const back = SHIP_SIZE * 1.15;
      art.glow(batch, this.x[i] - MathUtils.cosDeg(this.heading[i]) * back,
        this.y[i] - MathUtils.sinDeg(this.heading[i]) * back,
        SHIP_SIZE * 2.0, GLOWS[i], 0.22);
    }
  }
}
