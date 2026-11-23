// Marco genérico de interiores (InteriorScene): salas, puertas e
// interactuables. Se aplica a la estación personal y a naves. El interior de
// la estación se deriva de sus módulos construidos.
import { Color } from "../gdx/Color.js";
import { Room } from "./Room.js";
import { Door } from "./Door.js";
import { Interactable, ACTION } from "./Interactable.js";
import { NpcActor } from "./NpcActor.js";
import { MODULE_SERVICE } from "./ModuleDef.js";

export const INTERIOR_KIND = Object.freeze({
  PLAYER_STATION: "PLAYER_STATION",
  SHIP: "SHIP",
  MOTHERSHIP: "MOTHERSHIP",
});

export const HUB_W = 300;
export const HUB_H = 220;
export const ROOM_W = 220;
export const ROOM_H = 170;

export class InteriorScene {
  static HUB_W = HUB_W;
  static HUB_H = HUB_H;
  static ROOM_W = ROOM_W;
  static ROOM_H = ROOM_H;
  static Kind = INTERIOR_KIND;

  constructor(id, kind) {
    this.id = id == null ? "interior" : id;
    this.kind = kind ?? INTERIOR_KIND.PLAYER_STATION;
    this.rooms = [];
    this.doors = [];
    this.interactables = [];
    this.npcs = [];
  }

  addRoom(room) {
    if (room != null && this.room(room.id) == null) this.rooms.push(room);
    return room;
  }

  addDoor(door) {
    if (door != null && this.room(door.fromRoomId) != null && this.room(door.toRoomId) != null) {
      this.doors.push(door);
    }
    return door;
  }

  addInteractable(interactable) {
    if (interactable != null && this.room(interactable.roomId) != null) {
      this.interactables.push(interactable);
    }
    return interactable;
  }

  room(roomId) {
    if (roomId == null) return null;
    return this.rooms.find((r) => r.id === roomId) ?? null;
  }

  /** Sala que contiene un punto, o null. */
  roomAt(x, y) {
    return this.rooms.find((r) => r.contains(x, y)) ?? null;
  }

  addNpc(npc) {
    if (npc != null) this.npcs.push(npc);
    return npc;
  }

  npcCount() { return this.npcs.length; }
  updateNpcs(dt) { for (const npc of this.npcs) npc.update(dt, this); }
  roomCount() { return this.rooms.length; }
  doorCount() { return this.doors.length; }
  interactableCount() { return this.interactables.length; }

  nearest(x, y) {
    let best = null;
    let bestDist = Infinity;
    for (const item of this.interactables) {
      if (!item.inRange(x, y)) continue;
      const dx = item.x - x;
      const dy = item.y - y;
      const dist = dx * dx + dy * dy;
      if (dist < bestDist) {
        bestDist = dist;
        best = item;
      }
    }
    return best;
  }

  /** Valida IDs únicos, puertas e interactuables dentro de salas. */
  valid() {
    const ids = new Set();
    for (const room of this.rooms) {
      if (ids.has(room.id)) return false;
      ids.add(room.id);
    }
    for (const door of this.doors) {
      if (this.room(door.fromRoomId) == null || this.room(door.toRoomId) == null) return false;
    }
    for (const item of this.interactables) {
      const room = this.room(item.roomId);
      if (room == null || !room.contains(item.x, item.y)) return false;
    }
    return true;
  }

  /** Interior de la estación personal derivado de sus módulos. */
  static fromPlayerStation(station) {
    const scene = new InteriorScene(station == null ? "player-station" : station.id,
      INTERIOR_KIND.PLAYER_STATION);
    scene.addRoom(new Room("hub", "NUCLEO", 0, 0, HUB_W, HUB_H, -1, null));
    scene.addInteractable(new Interactable("exit", "hub", "SALIR A LA NAVE",
      0, -HUB_H * 0.5 + 24, 34, ACTION.EXIT));
    if (station == null) return scene;
    for (let i = 0; i < station.slotCount(); i++) {
      const module = station.moduleAt(i);
      if (module == null) continue;
      const side = i % 4;
      const x = side === 0 ? 0 : side === 1 ? 300 : side === 2 ? 0 : -300;
      const y = side === 0 ? 300 : side === 1 ? 0 : side === 2 ? -300 : 0;
      const roomId = "module-" + i;
      scene.addRoom(new Room(roomId, module.def.displayName,
        x, y, ROOM_W, ROOM_H, i, module.def));
      const dx = side === 0 ? 0 : side === 1 ? 190 : side === 2 ? 0 : -190;
      const dy = side === 0 ? 190 : side === 1 ? 0 : side === 2 ? -190 : 0;
      scene.addDoor(new Door("door-" + i, "hub", roomId, dx, dy));
      scene.addInteractable(new Interactable("service-" + i, roomId,
        module.def.displayName, x, y, 46, actionOf(module.def)));
    }
    return scene;
  }

  /** Interior mínimo de una nave: cabina y salida. */
  static ship(shipId) {
    const scene = new InteriorScene(shipId, INTERIOR_KIND.SHIP);
    scene.addRoom(new Room("cockpit", "CABINA", 0, 0, 260, 200, -1, null));
    scene.addInteractable(new Interactable("exit", "cockpit", "SALIR",
      0, -90, 34, ACTION.EXIT));
    return scene;
  }

  /**
   * Interior amplio de la nave nodriza (hangar, concesionario, taller,
   * comercios, instalaciones técnicas, pasillos y zona habitable).
   */
  static mothership() {
    const scene = new InteriorScene("mothership", INTERIOR_KIND.MOTHERSHIP);

    const hub = new Room("hub", "PASILLO CENTRAL", 0, 0, 480, 420, -1, null);
    const hangar = new Room("hangar", "HANGAR", 0, 460, 520, 300, -1, null);
    const dealer = new Room("dealer", "CONCESIONARIO", 480, 180, 280, 300, -1, null);
    const workshop = new Room("workshop", "TALLER", -480, 180, 280, 300, -1, null);
    const commerce = new Room("commerce", "COMERCIOS", 480, -200, 280, 280, -1, null);
    const technical = new Room("technical", "SISTEMAS", -480, -200, 280, 280, -1, null);
    const living = new Room("living", "ZONA HABITABLE", 0, -460, 520, 280, -1, null);
    scene.addRoom(hub);
    scene.addRoom(hangar);
    scene.addRoom(dealer);
    scene.addRoom(workshop);
    scene.addRoom(commerce);
    scene.addRoom(technical);
    scene.addRoom(living);

    scene.addDoor(new Door("door-hangar", "hub", "hangar", 0, 300));
    scene.addDoor(new Door("door-dealer", "hub", "dealer", 300, 180));
    scene.addDoor(new Door("door-workshop", "hub", "workshop", -300, 180));
    scene.addDoor(new Door("door-commerce", "hub", "commerce", 300, -200));
    scene.addDoor(new Door("door-technical", "hub", "technical", -300, -200));
    scene.addDoor(new Door("door-living", "hub", "living", 0, -300));

    scene.addInteractable(new Interactable("hangar-exit", "hangar",
      "SALIR A LA NAVE", -160, 430, 40, ACTION.EXIT));
    scene.addInteractable(new Interactable("hangar-board", "hangar",
      "ABORDAR NAVE", 150, 470, 44, ACTION.BOARD_SHIP));
    scene.addInteractable(new Interactable("dealer-buy", "dealer",
      "COMPRAR NAVE", 480, 190, 50, ACTION.BUY_SHIP));
    scene.addInteractable(new Interactable("workshop-equip", "workshop",
      "EQUIPAMIENTO", -480, 190, 50, ACTION.EQUIP));
    scene.addInteractable(new Interactable("commerce-fuel", "commerce",
      "COMBUSTIBLE", 408, -190, 40, ACTION.FUEL));
    scene.addInteractable(new Interactable("commerce-market", "commerce",
      "MERCADO", 548, -190, 40, ACTION.MARKET));
    scene.addInteractable(new Interactable("technical-repair", "technical",
      "REPARAR", -480, -190, 44, ACTION.REPAIR));
    scene.addInteractable(new Interactable("hub-contracts", "hub",
      "CONTRATOS", 150, -160, 42, ACTION.CONTRACTS));
    scene.addInteractable(new Interactable("living-rest", "living",
      "ZONA DE DESCANSO", 0, -460, 46, ACTION.REST));

    // Población reducida: 8 NPC con rutinas cortas entre salas.
    addNpc(scene, "hub", -60, 40, [-60, 40, 0, 220, 0, 380, 0, 220]);
    addNpc(scene, "dealer", 430, 140, [430, 140, 480, 180, 300, 180, 240, 160]);
    addNpc(scene, "commerce", 520, -230, [520, -230, 480, -200, 300, -200, 240, -150]);
    addNpc(scene, "workshop", -430, 140, [-430, 140, -480, 180, -300, 180, -240, 120]);
    addNpc(scene, "living", 120, -430, [120, -430, 0, -380, 0, -300, 80, -220]);
    addNpc(scene, "technical", -500, -240, [-500, -240, -480, -200, -300, -200, -240, -160]);
    addNpc(scene, "hangar", -60, 380, [-60, 380, 0, 300, 0, 220, 80, 180]);
    addNpc(scene, "hub", 90, -60, [90, -60, 150, -160, 0, -300, 0, -380]);
    return scene;
  }
}

function roleFor(roomId) {
  if (roomId === "dealer") return "DEALER";
  // UPD-007-T11 / N-5: taller tiene rol propio, distinto de TECH.
  if (roomId === "workshop") return "WORKSHOP";
  if (roomId === "technical") return "TECH";
  return "CIVIL";
}

function addNpc(scene, roomId, x, y, waypoints) {
  const npc = new NpcActor(roomId, x, y, waypoints,
    npcColor(scene.npcCount()), "NPC");
  npc.role = roleFor(roomId);
  scene.addNpc(npc);
}

function npcColor(index) {
  switch (index % 4) {
    case 0: return new Color(0.82, 0.55, 0.32, 1);
    case 1: return new Color(0.45, 0.70, 0.55, 1);
    case 2: return new Color(0.60, 0.50, 0.78, 1);
    default: return new Color(0.72, 0.68, 0.42, 1);
  }
}

function actionOf(module) {
  switch (module.service) {
    case MODULE_SERVICE.STORAGE: return ACTION.STORAGE;
    case MODULE_SERVICE.REPAIR: return ACTION.REPAIR;
    case MODULE_SERVICE.REFINERY: return ACTION.REFINERY;
    case MODULE_SERVICE.MARKET:
    default: return ACTION.MARKET;
  }
}
