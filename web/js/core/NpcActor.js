// NPC básico de interior (NpcActor): recorre una lista corta de puntos,
// sin colisión compleja y sin bloquear al jugador (sin LOD: dt por frame,
// ver interiors.md — S-169 N-7).
import { MathUtils } from "../gdx/MathUtils.js";
import { Color } from "../gdx/Color.js";
import { AVATAR_STRIDE } from "./Avatar.js";

export const NPC_SPEED = 42;
export const NPC_WAYPOINT_RADIUS = 14;

export class NpcActor {
  static SPEED = NPC_SPEED;
  static WAYPOINT_RADIUS = NPC_WAYPOINT_RADIUS;

  constructor(roomId, startX, startY, waypoints, color, name) {
    this.roomId = roomId;
    this.x = startX;
    this.y = startY;
    this.facingAngle = 90;
    this.walkPhase = 0;
    this.moving = false;
    this.color = color ?? new Color(0.75, 0.55, 0.35, 1);
    this.name = name ?? "NPC";
    /** Rol derivado del origen: DEALER/WORKSHOP/TECH/CIVIL. */
    this.role = "CIVIL";
    this.waypoints = waypoints == null ? new Array(0) : waypoints;
    if (!Array.isArray(this.waypoints)) this.waypoints = Array.from(this.waypoints);
    this.current = 0;
    this.pause = 0;
  }

  update(dt, scene) {
    if (this.waypoints.length < 2 || dt <= 0) return;
    if (this.pause > 0) {
      this.pause -= dt;
      this.moving = false;
      return;
    }
    const tx = this.waypoints[this.current * 2];
    const ty = this.waypoints[this.current * 2 + 1];
    const dx = tx - this.x;
    const dy = ty - this.y;
    const dist = Math.sqrt(dx * dx + dy * dy);
    if (dist < NPC_WAYPOINT_RADIUS) {
      this.current = (this.current + 1) % (this.waypoints.length / 2);
      this.pause = 0.4 + MathUtils.random() * 1.6;
      this.moving = false;
      return;
    }
    let step = NPC_SPEED * dt;
    if (step > dist) step = dist;
    this.x += (dx / dist) * step;
    this.y += (dy / dist) * step;
    this.facingAngle = MathUtils.atan2(dy, dx) * MathUtils.radiansToDegrees;
    // Zancada alineada con la del avatar (dist/STRIDE*2PI, Avatar) para que
    // a igual velocidad las extremidades oscilen igual (N-10). La fase
    // avanza continua al girar y el wrap 2PI se mantiene.
    this.walkPhase += (step / AVATAR_STRIDE) * Math.PI * 2;
    if (this.walkPhase > Math.PI * 2) this.walkPhase -= Math.PI * 2;
    this.moving = true;
    if (scene != null) {
      const room = scene.roomAt(this.x, this.y);
      if (room != null) this.roomId = room.id;
    }
  }
}
