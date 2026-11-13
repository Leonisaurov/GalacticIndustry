// Tests de T17: interiores y avatar — node web/test/interior_test.js
import { Upgrades } from "../js/core/Upgrades.js";
import { CargoHold } from "../js/core/CargoHold.js";
import { PlayerStation } from "../js/core/PlayerStation.js";
import { MODULE_DEF } from "../js/core/ModuleDef.js";
import { COMMODITY } from "../js/core/Commodity.js";
import { InteriorScene, INTERIOR_KIND, HUB_W, HUB_H, ROOM_W, ROOM_H } from "../js/core/InteriorScene.js";
import { interiorCamera } from "../js/screens/InteriorScreen.js";
import { Room } from "../js/core/Room.js";
import { Door } from "../js/core/Door.js";
import { Interactable, ACTION } from "../js/core/Interactable.js";
import { Avatar, AVATAR_SPEED, AVATAR_RADIUS } from "../js/core/Avatar.js";
import { InteriorInput } from "../js/core/InteriorInput.js";
import { NpcActor } from "../js/core/NpcActor.js";
import { GameSession } from "../js/core/GameSession.js";

let fail = 0;
const ok = (name, cond) => {
  if (cond) console.log("  ok", name);
  else { console.error("FALLO:", name); fail++; }
};

console.log("== Escena desde estación vacía ==");
{
  const ps = new PlayerStation();
  const scene = InteriorScene.fromPlayerStation(ps);
  ok("hub creado", scene.room("hub")?.name === "NUCLEO");
  ok("hub dimensiones", scene.room("hub").width === HUB_W && scene.room("hub").height === HUB_H);
  ok("sin puertas sin módulos", scene.doorCount() === 0);
  ok("solo salida interactuable", scene.interactableCount() === 1 && scene.interactables[0].action === ACTION.EXIT);
  ok("escena válida", scene.valid());
  ok("kind PLAYER_STATION", scene.kind === INTERIOR_KIND.PLAYER_STATION);
}

console.log("== Escena derivada de módulos construidos ==");
{
  const ps = new PlayerStation();
  ps.place(100, 200, "sol-prime");
  const up = new Upgrades(true);
  up.addCoins(1000);
  const cargo = new CargoHold(300);
  cargo.addExact(COMMODITY.HIERRO, 60);
  cargo.addExact(COMMODITY.SILICATO, 40);
  cargo.addExact(COMMODITY.COBRE, 30);
  ps.build(0, MODULE_DEF.STORAGE, up, cargo);
  ps.build(1, MODULE_DEF.REPAIR, up, cargo);
  const scene = ps.buildInterior();
  ok("hub + 2 salas", scene.roomCount() === 3 && scene.room("module-0") != null && scene.room("module-1") != null);
  ok("2 puertas", scene.doorCount() === 2);
  ok("3 interactuables (exit + 2 servicios)", scene.interactableCount() === 3);
  ok("sala NUCLEO conectada a ALMACEN", scene.doors.some((d) => d.connects("hub", "module-0")));
  ok("acciones de servicio correctas",
    scene.interactables.find((i) => i.id === "service-0")?.action === ACTION.STORAGE
    && scene.interactables.find((i) => i.id === "service-1")?.action === ACTION.REPAIR);
  ok("escena válida", scene.valid());
  ok("sala de módulo asocia el slot", scene.room("module-1").moduleSlot === 1
    && scene.room("module-1").module === MODULE_DEF.REPAIR);
}

console.log("== Nodriza y nave ==");
{
  const ship = InteriorScene.ship("ship-1");
  ok("ship: cabina + salida", ship.roomCount() === 1 && ship.interactableCount() === 1 && ship.valid());
  const mothership = InteriorScene.mothership();
  ok("nodriza: 7 salas", mothership.roomCount() === 7);
  ok("nodriza: 6 puertas", mothership.doorCount() === 6);
  ok("nodriza: 9 interactuables", mothership.interactableCount() === 9);
  ok("nodriza válida", mothership.valid());
  ok("nodriza con 8 NPCs", mothership.npcCount() === 8);
  ok("acciones de la nodriza", mothership.interactables.find((i) => i.id === "dealer-buy")?.action === ACTION.BUY_SHIP
    && mothership.interactables.find((i) => i.id === "hangar-exit")?.action === ACTION.EXIT
    && mothership.interactables.find((i) => i.id === "living-rest")?.action === ACTION.REST
    && mothership.interactables.find((i) => i.id === "hub-contracts")?.action === ACTION.CONTRACTS);
}

console.log("== Avatar: posición inicial y colisión ==");
{
  const ps = new PlayerStation();
  ps.place(0, 0, "sol-prime");
  const scene = InteriorScene.fromPlayerStation(ps);
  const avatar = new Avatar(scene);
  ok("arranca en el hub", avatar.roomId === "hub" && avatar.x === 0 && avatar.y === 0);
  const input = new InteriorInput();
  input.set(0, 1);
  for (let i = 0; i < 600; i++) avatar.update(1 / 60, input, scene);
  ok("avanza hacia arriba sin salir del hub", avatar.y <= HUB_H * 0.5 - AVATAR_RADIUS + 0.001);
  ok("caminó", avatar.travelled > 0 && avatar.walkPhase !== 0);
  ok("orientación hacia arriba", Math.abs(avatar.facingAngle - 90) < 0.01);
  input.set(1, 0);
  const before = avatar.x;
  avatar.update(1 / 60, input, scene);
  ok("se mueve en X", avatar.x > before);
}

console.log("== Avatar: cruzar una puerta a otra sala ==");
{
  const ps = new PlayerStation();
  ps.place(0, 0, "sol-prime");
  const up = new Upgrades(true);
  up.addCoins(1000);
  const cargo = new CargoHold(300);
  cargo.addExact(COMMODITY.HIERRO, 40);
  ps.build(0, MODULE_DEF.STORAGE, up, cargo); // sala module-0 arriba, puerta (0, 190)
  const scene = ps.buildInterior();
  const avatar = new Avatar(scene);
  const input = new InteriorInput();
  input.set(0, 1);
  let roomAfter = null;
  for (let i = 0; i < 60 * 20; i++) {
    avatar.update(1 / 60, input, scene);
    if (avatar.roomId !== "hub") { roomAfter = avatar.roomId; break; }
  }
  ok("atravesó la puerta del módulo 0", roomAfter === "module-0");
  ok("escena sigue válida", scene.valid());
}

console.log("== Avatar: hall deslizando en la pared ==");
{
  const ps = new PlayerStation();
  const scene = InteriorScene.fromPlayerStation(ps);
  const avatar = new Avatar(scene);
  const input = new InteriorInput();
  input.set(1, 1);
  for (let i = 0; i < 600; i++) avatar.update(1 / 60, input, scene);
  ok("esquina SE del hub respetada",
    avatar.x <= HUB_W * 0.5 - AVATAR_RADIUS + 0.001
    && avatar.y <= HUB_H * 0.5 - AVATAR_RADIUS + 0.001);
}

console.log("== Avatares y persistencia de sesión ==");
{
  const s = new GameSession(new Upgrades(true));
  const av = new Avatar(s.sector ? s.playerStation.buildInterior() : null);
  av.roomId = "module-2";
  av.x = 123;
  av.y = -45;
  s.saveAvatar(av, true);
  ok("sesión guarda avatar",
    s.interiorRoom === "module-2" && s.interiorX === 123 && s.interiorY === -45 && s.interiorActive);
  const fresh = new Avatar(new PlayerStation().buildInterior());
  s.restoreAvatar(fresh);
  ok("sesión restaura avatar", fresh.roomId === "module-2" && fresh.x === 123 && fresh.y === -45);
  av.roomId = null;
  s.saveAvatar(null, false);
  ok("saveAvatar(null) solo marca inactivo", s.interiorActive === false && s.interiorRoom === "module-2");
}

console.log("== Cámara del interior (sigue al avatar al hacer zoom) ==");
{
  // Escena pequeña: wholeScene (el caso de la estación del jugador).
  const minX = 0, maxX = 1000, minY = 0, maxY = 600;
  const avatar = { x: 900, y: 100 };
  const w = 1080, h = 2400;
  const nat = interiorCamera(minX, maxX, minY, maxY, avatar, 1, w, h);
  ok("zoom natural 1 ⇒ encuadre en el centro de la escena",
    Math.abs(nat.camX - 500) < 1e-9 && Math.abs(nat.camY - 300) < 1e-9);
  const z1 = interiorCamera(minX, maxX, minY, maxY, avatar, 0.8, w, h);
  // Tras un toque «+» (userZoom 0.8), la cámara va ≥ 75% hacia el avatar.
  const expectedNear = nat.camX + (avatar.x - nat.camX) * 0.75;
  ok("tras un toque de + la cámara va ≥ 75% hacia el avatar",
    z1.camX >= expectedNear && z1.camX < avatar.x && z1.camY < nat.camY);
  const z2 = interiorCamera(minX, maxX, minY, maxY, avatar, 0.5, w, h);
  ok("zoom in máximo ⇒ cámara pegada al avatar",
    Math.abs(z2.camX - avatar.x) < 1e-9 && Math.abs(z2.camY - avatar.y) < 1e-9);
  const z3 = interiorCamera(minX, maxX, minY, maxY, avatar, 2.0, w, h);
  ok("zoom out extremo no pasa de ver toda la escena",
    Math.abs(z3.zoom - nat.naturalZoom) < 1e-9);
  // Escena grande (fit > 2.0): close-up natural sobre el avatar.
  const big = interiorCamera(0, 4000, 0, 1200, { x: 3600, y: 600 }, 1, w, h);
  ok("escena grande natural ⇒ cámara en el avatar",
    Math.abs(big.camX - 3600) < 1e-9 && Math.abs(big.camY - 600) < 1e-9);
  const bigOut = interiorCamera(0, 4000, 0, 1200, { x: 3600, y: 600 }, 2.0, w, h);
  ok("escena grande alejada ⇒ tiende al centro de la escena",
    bigOut.camX <= big.camX && bigOut.camX >= 2000 - 1e-9);
}

console.log("== NPCs ==");
{
  const scene = InteriorScene.mothership();
  const npc = scene.npcs[0];
  const x0 = npc.x;
  const y0 = npc.y;
  const input = null; // los NPC no usan input
  for (let i = 0; i < 120; i++) npc.update(1 / 30, scene);
  ok("NPC recorre su rutina", Math.abs(npc.x - x0) + Math.abs(npc.y - y0) > 0.5);
  ok("rol DEALER en su sala", scene.npcs.some((n) => n.role === "DEALER")
    && scene.npcs.some((n) => n.role === "TECH") && scene.npcs.some((n) => n.role === "CIVIL"));
}

console.log("== Interactable e Input ==");
{
  const scene = InteriorScene.fromPlayerStation(new PlayerStation());
  const near = scene.nearest(0, -HUB_H / 2 + 24);
  ok("salida en rango", near?.action === ACTION.EXIT);
  const far = scene.nearest(HUB_W, HUB_H);
  ok("nada en rango lejos", far === null);
  ok("Interactable.radius mínimo 8", new Interactable("t", "hub", "T", 0, 0, 1, ACTION.EXIT).radius === 8);
  const input = new InteriorInput();
  input.set(0.5, 0.25);
  ok("input set", input.moveX === 0.5 && input.moveY === 0.25 && !input.exit);
  input.reset();
  ok("input reset", input.moveX === 0 && input.moveY === 0 && !input.exit);
}

console.log(fail === 0 ? "TODOS LOS TESTS EN VERDE" : `${fail} prueba(s) fallida(s)`);
process.exit(fail === 0 ? 0 : 1);
