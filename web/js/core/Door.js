// Puerta que conecta dos habitaciones por sus IDs (Door).
export class Door {
  constructor(id, fromRoomId, toRoomId, x, y) {
    this.id = id;
    this.fromRoomId = fromRoomId;
    this.toRoomId = toRoomId;
    /** Posición del centro de la puerta en el interior. */
    this.x = x;
    this.y = y;
  }

  connects(a, b) {
    return a != null && b != null
      && ((a === this.fromRoomId && b === this.toRoomId)
        || (a === this.toRoomId && b === this.fromRoomId));
  }
}
