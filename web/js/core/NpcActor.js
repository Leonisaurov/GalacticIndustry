// NPC básico de interior (NpcActor): recorre una lista corta de puntos a
// baja frecuencia, sin colisión compleja y sin bloquear al jugador.
import { MathUtils } from "../gdx/MathUtils.js";
import { Color } from "../gdx/Color.js";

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
    /** Rol derivado del origen: DEALER/TECH/CIVIL. */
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
    this.walkPhase += (step / 26) * Math.PI * 2;
    if (this.walkPhase > Math.PI * 2) this.walkPhase -= Math.PI * 2;
    this.moving = true;
    if (scene != null) {
      const room = scene.roomAt(this.x, this.y);
      if (room != null) this.roomId = room.id;
    }
  }
}
