// Personaje a pie dentro de un interior (Avatar). Se mueve sin gravedad ni
// combate; las paredes bloquean y solo se cambia de sala a través de una puerta.
import { ACTION } from "./Interactable.js";

export const AVATAR_RADIUS = 12;
export const AVATAR_SPEED = 170;
export const AVATAR_DOOR_REACH = 120;
/** Longitud de zancada para el ciclo de caminata. */
export const AVATAR_STRIDE = 34;

export class Avatar {
  static RADIUS = AVATAR_RADIUS;
  static SPEED = AVATAR_SPEED;
  static DOOR_REACH = AVATAR_DOOR_REACH;
  static STRIDE = AVATAR_STRIDE;

  constructor(scene) {
    this.x = 0;
    this.y = 0;
    this.facingX = 0;
    this.facingY = 1;
    /** Dirección de mirada en grados (0 = derecha). */
    this.facingAngle = 90;
    /** Fase de caminata en radianes. */
    this.walkPhase = 0;
    /** Tiempo detenido, para la respiración del reposo. */
    this.idleTime = 0;
    /** Distancia recorrida desde el último cambio de sala. */
    this.travelled = 0;
    this.moving = false;
    if (scene == null || scene.rooms.length === 0) {
      this.roomId = "hub";
      return;
    }
    let room = scene.room("hub");
    if (room == null) room = scene.rooms[0];
    this.roomId = room.id;
    this.x = room.x;
    this.y = room.y;
  }

  update(dt, input, scene) {
    if (scene == null || input == null || dt <= 0) return;
    let dx = input.moveX;
    let dy = input.moveY;
    const len = Math.sqrt(dx * dx + dy * dy);
    if (len < 0.001) {
      this.moving = false;
      this.idleTime += dt;
      // N-11: sin decay de fase muerta; en reposo walkPhase queda
      // congelado (así lo lee el dibujo) y el wrap guard del andar
      // sigue siendo seguro al reanudar (la fase aparece donde quedó).
      return;
    }
    if (len > 1) {
      dx /= len;
      dy /= len;
    }
    this.facingX = dx;
    this.facingY = dy;
    this.facingAngle = Math.fround(Math.atan2(dy, dx) * 180 / Math.PI);
    const step = AVATAR_SPEED * dt;
    const beforeX = this.x;
    const beforeY = this.y;
    let moved = false;
    if (!this._tryMove(dx * step, dy * step, scene)) {
      moved = this._tryMove(dx * step, 0, scene);
      moved = this._tryMove(0, dy * step, scene) || moved;
    } else {
      moved = true;
    }
    const dist = Math.sqrt((this.x - beforeX) * (this.x - beforeX)
      + (this.y - beforeY) * (this.y - beforeY));
    this.moving = moved && dist > 0.01;
    if (this.moving) {
      this.travelled += dist;
      this.walkPhase += (dist / AVATAR_STRIDE) * Math.PI * 2;
      if (this.walkPhase > Math.PI * 2) this.walkPhase -= Math.PI * 2;
      this.idleTime = 0;
    } else {
      this.idleTime += dt;
    }
  }

  _tryMove(dx, dy, scene) {
    const current = scene.room(this.roomId);
    if (current == null) return false;
    const nx = this.x + dx;
    const ny = this.y + dy;
    if (current.containsMargin(nx, ny, AVATAR_RADIUS)) {
      this.x = nx;
      this.y = ny;
      return true;
    }
    for (const door of scene.doors) {
      if (door.fromRoomId !== this.roomId && door.toRoomId !== this.roomId) continue;
      const target = scene.room(door.fromRoomId === this.roomId
        ? door.toRoomId : door.fromRoomId);
      if (target == null) continue;
      const near = this._distance(door.x, door.y);
      if (near > AVATAR_DOOR_REACH
          && distanceTo(door.x, door.y, nx, ny) > AVATAR_DOOR_REACH) {
        continue;
      }
      if (target.containsMargin(nx, ny, AVATAR_RADIUS)) {
        this.roomId = target.id;
        this.x = nx;
        this.y = ny;
        return true;
      }
      const tx = clamp(door.x, target.x - target.width * 0.5 + AVATAR_RADIUS,
        target.x + target.width * 0.5 - AVATAR_RADIUS);
      const ty = clamp(door.y, target.y - target.height * 0.5 + AVATAR_RADIUS,
        target.y + target.height * 0.5 - AVATAR_RADIUS);
      if (target.containsMargin(tx, ty, AVATAR_RADIUS)) {
        this.roomId = target.id;
        this.x = tx;
        this.y = ty;
        return true;
      }
    }
    const cx = clamp(nx, current.x - current.width * 0.5 + AVATAR_RADIUS,
      current.x + current.width * 0.5 - AVATAR_RADIUS);
    const cy = clamp(ny, current.y - current.height * 0.5 + AVATAR_RADIUS,
      current.y + current.height * 0.5 - AVATAR_RADIUS);
    if (Math.abs(cx - this.x) > 0.001 || Math.abs(cy - this.y) > 0.001) {
      this.x = cx;
      this.y = cy;
      return true;
    }
    return false;
  }

  atExit(scene) {
    const item = this.nearest(scene);
    return item != null && item.action === ACTION.EXIT;
  }

  nearest(scene) {
    return scene == null ? null : scene.nearest(this.x, this.y);
  }

  room(scene) {
    return scene == null ? null : scene.room(this.roomId);
  }

  _distance(px, py) {
    return distanceTo(px, py, this.x, this.y);
  }
}

function distanceTo(ax, ay, bx, by) {
  const dx = ax - bx;
  const dy = ay - by;
  return Math.sqrt(dx * dx + dy * dy);
}

function clamp(value, min, max) {
  return value < min ? min : value > max ? max : value;
}
