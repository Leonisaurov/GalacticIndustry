// Smoke del interior jugable (T28) — node web/test/interior_flow_test.js
import { readFileSync } from "node:fs";
import { Gdx } from "../js/gdx/Gdx.js";
import { ShapeRenderer, ShapeType } from "../js/gdx/ShapeRenderer.js";
import { SpriteBatch } from "../js/gdx/SpriteBatch.js";
import { BitmapFont, BitmapFontData } from "../js/gdx/BitmapFont.js";
import { GlyphLayout } from "../js/gdx/GlyphLayout.js";
import { UiKit } from "../js/ui/UiKit.js";
import { VisualsArt } from "../js/render/Visuals.js";
import { InteriorScreen } from "../js/screens/InteriorScreen.js";
import { Upgrades } from "../js/core/Upgrades.js";
import { GameSession } from "../js/core/GameSession.js";
import { COMMODITY } from "../js/core/Commodity.js";
import { MODULE_DEF } from "../js/core/ModuleDef.js";
import { PART } from "../js/core/ShipConstants.js";
import { ACTION } from "../js/core/Interactable.js";

let fail = 0;
const ok = (name, cond) => {
  if (cond) console.log("  ok", name);
  else { console.error("FALLO:", name); fail++; }
};

const ctx = {
  save() {}, restore() {}, setTransform() {},
  globalCompositeOperation: "source-over", globalAlpha: 1,
  fillStyle: "", strokeStyle: "",
  beginPath() {}, rect() {}, arc() {}, ellipse() {}, moveTo() {}, lineTo() {}, closePath() {},
  fill() {}, stroke() {}, fillRect() {}, drawImage() {},
  putImageData() {}, createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4), width: w, height: h }),
  translate() {}, scale() {},
};
globalThis.window = { devicePixelRatio: 1, addEventListener() {}, close() {} };
globalThis.document = {
  createElement: (tag) => tag === "canvas" ? ({
    width: 8, height: 8,
    getContext: () => ({
      putImageData() {}, fillRect() {}, drawImage() {},
      fillStyle: "", globalCompositeOperation: "source-over", globalAlpha: 1,
      createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4), width: w, height: h }),
      translate() {}, scale() {},
    }),
  }) : {},
};
Gdx.init({ width: 100, height: 200, addEventListener() {}, getBoundingClientRect: () => ({ left: 0, top: 0, width: 100, height: 200 }), getContext: () => ctx }, { dpr: 1 });
Gdx.ctx = ctx;

const fnt = readFileSync(new URL("../../assets/fonts/lsans-15.fnt", import.meta.url), "utf8");
const fontData = BitmapFontData.load(fnt, false);
const font = new BitmapFont(fontData, { width: 256, height: 128 });
const ui = new UiKit(new SpriteBatch(), new ShapeRenderer(), font, new GlyphLayout());
ui.u = 1.3;
const batch = ui.batch;
const shapes = ui.shapes;
const art = new VisualsArt();
art.create();

const up = new Upgrades(true);
up.addCoins(5000);
const session = new GameSession(up);
session.startRun();
session.playerStation.place(-800, 600, "sol-prime");
const ship = session.sector.ship;
ship.cargo.setCapacity(500);
ship.cargo.addExact(COMMODITY.HIERRO, 60);
ship.cargo.addExact(COMMODITY.COBRE, 40);
ship.cargo.addExact(COMMODITY.SILICATO, 60);
ship.cargo.addExact(COMMODITY.TITANIO, 30);

const tapQueue = [];
const inputState = { justTouchedFlag: false, touches: [false, false, false, false, false], xs: [0, 0, 0, 0, 0], ys: [0, 0, 0, 0, 0] };
const screenInput = {
  justTouched: () => { const t = inputState.justTouchedFlag; inputState.justTouchedFlag = false; return t; },
  isTouched: (i) => inputState.touches[i],
  getX: (i = 0) => inputState.xs[i],
  getY: (i = 0) => inputState.ys[i],
};
const hud = { joyCx: 80, joyCy: 240, joyR: 44, knobX: 0, knobY: 0, joyAiming: false, joyPointer: -1, time: 0 };
const events = [];
const game = {
  u: 1.3,
  time: 1.5,
  world: session.sector,
  session,
  upgrades: up,
  hud,
  gameInput: hud,
  font,
  hudView: { getWorldWidth: () => 540, getWorldHeight: () => 960 },
  tapped: (btn) => {
    const i = tapQueue.findIndex((b) => b === btn);
    if (i < 0) return false;
    tapQueue.splice(i, 1);
    return true;
  },
  screenInput,
  events,
  starterTest: true,
  drawJoystickOnly() { events.push("drawJoystickOnly"); },
  logEvent(s) { events.push(s); },
  closeInterior() { events.push("closeInterior"); },
  exitInterior() { events.push("exitInterior"); },
  leaveMothershipToShip() { events.push("leaveMothershipToShip"); },
  boardShip() { events.push("boardShip"); },
  openEquipment() { events.push("openEquipment"); },
  openShipDealer() { events.push("openShipDealer"); },
  openMothershipService(action) { events.push("openMothershipService:" + action); },
  openInteriorManagement() { events.push("openInteriorManagement"); },
};

console.log("== Escena derivada de módulos ==");
// Construir ALMACEN y TALLER para tener dos salas además del NUCLEO
ok("build ALMACEN", session.playerStation.build(0, MODULE_DEF.STORAGE, up, ship.cargo).ok);
ok("build TALLER", session.playerStation.build(1, MODULE_DEF.REPAIR, up, ship.cargo).ok);
const screen = new InteriorScreen(game, ui, batch, shapes, art);
screen.enterPlayerStation();
ok("la escena deriva NUCLEO + 1 sala por módulo", screen.scene.rooms.length === 3);
ok("las salas tienen los módulos como ID",
  screen.scene.room("module-0") != null && screen.scene.room("module-1") != null);
ok("puertas NUCLEO ↔ módulos", screen.scene.doors.length === 2);
ok("interactables: SALIDA + 2 servicios", screen.scene.interactables.length === 3);
ok("el avatar arranca en NUCLEO", screen.avatar.roomId === "hub" && screen.avatar.x === 0 && screen.avatar.y === 0);
ok("interiorActive persistido al entrar", session.interiorActive === true && session.interiorRoom === "hub");

console.log("== Guardado y restauración del avatar ==");
screen.avatar.roomId = "module-0";
screen.avatar.x = 123;
screen.avatar.y = -45;
session.saveAvatar(screen.avatar, true);
const screen2 = new InteriorScreen(game, ui, batch, shapes, art);
screen2.enterPlayerStation();
ok("restauración 1:1 de sala y coordenadas",
  screen2.avatar.roomId === "module-0" && screen2.avatar.x === 123 && screen2.avatar.y === -45);
ok("interiorRoom sigue persistido", session.interiorRoom === "module-0" && session.interiorX === 123);

console.log("== Movimiento con joystick (hacia la salida, abajo) ==");
screen2.avatar.roomId = "hub";
screen2.avatar.x = 0;
screen2.avatar.y = 0;
const y0 = screen2.avatar.y;
hud.joyAiming = true;
hud.knobY = -hud.joyR; // empuje hacia abajo en y-arriba
screen2.update(0.5);
hud.joyAiming = false;
hud.knobY = 0;
ok("el avatar baja con el joystick", screen2.avatar.y < y0);
screen2.update(0);
ok("la sala se detecta por posición", typeof screen2.avatar.roomId === "string");

console.log("== Botón contextual SALIR A LA NAVE (estación personal) ==");
screen2.avatar.x = 0;
screen2.avatar.y = -110 + 24; // posición del interactable exit
screen2.update(0);
ok("cerca del botón de salida: label SALIR A LA NAVE", screen2.btnAction.label === "SALIR A LA NAVE");
const beforeExit = events.length;
tapQueue.push(screen2.btnAction);
screen2.update(0);
ok("tap en el botón → exitInterior", events.slice(beforeExit).includes("exitInterior"));

console.log("== Botón contextual ABRIR <MODULO>: gestión abierta sin salir ==");
const salvageRoom = screen2.scene.room("module-0");
screen2.avatar.x = salvageRoom.x;
screen2.avatar.y = salvageRoom.y;
screen2.update(0);
ok("cerca del módulo: label ABRIR ALMACEN", screen2.btnAction.label === "ABRIR ALMACEN");
const beforeModule = events.length;
const avatarBefore = { roomId: screen2.avatar.roomId, x: screen2.avatar.x, y: screen2.avatar.y };
tapQueue.push(screen2.btnAction);
screen2.update(0);
ok("tap → openInteriorManagement (sin salir)", events.slice(beforeModule).includes("openInteriorManagement"));
ok("la escena NO se vacía al abrir la gestión", screen2.scene != null && screen2.avatar != null
  && screen2.avatar.x === avatarBefore.x && screen2.avatar.y === avatarBefore.y
  && screen2.fromInteriorManagement === true);

console.log("== Tap libre fuera del joystick también interactúa ==");
inputState.justTouchedFlag = true;
inputState.touches[3] = true;
inputState.xs[3] = 400;
inputState.ys[3] = 600;
const beforeFree = events.length;
screen2.update(0);
inputState.touches[3] = false;
ok("tap libre interactúa con el módulo", events.slice(beforeFree).includes("openInteriorManagement"));
// tap sobre el joystick NO interactúa
screen2.avatar.x = salvageRoom.x;
screen2.avatar.y = salvageRoom.y;
hud.joyCx = 80; hud.joyCy = 240; hud.joyR = 44;
inputState.justTouchedFlag = true;
inputState.touches[3] = true;
inputState.xs[3] = 80;
inputState.ys[3] = 240;
const beforeJoy = events.length;
screen2.update(0);
inputState.touches[3] = false;
ok("tap en el joystick no interactúa", events.length === beforeJoy);

console.log("== draw completo (mundo + HUD) ==");
let okDraw = false;
try { screen2.draw(540, 960); okDraw = true; } catch (e) { console.error("  detalle:", e.message); }
ok("draw del interior no lanza", okDraw);

console.log("== Nodriza: hangar y acciones ==");
const mScreen = new InteriorScreen(game, ui, batch, shapes, art);
mScreen.enterMothership();
ok("la nodriza arranca en el hangar", mScreen.avatar.roomId === "hangar" && mScreen.scene.kind === "MOTHERSHIP");
ok("sin nave + starterTest: el avatar arranca en el concesionario",
  (() => { const s2 = new GameSession(new Upgrades(true)); s2.beginStarterFlow();
          const g2 = { ...game, session: s2, starterTest: true, hudView: { getWorldWidth: () => 540, getWorldHeight: () => 960 } };
          const m2 = new InteriorScreen(g2, ui, batch, shapes, art); m2.enterMothership();
          return m2.avatar.roomId === "dealer"; })());
// ABRIR concesionario
mScreen.avatar.x = 480; mScreen.avatar.y = 190;
mScreen.update(0);
ok("cerca del concesionario: ABRIR COMPRAR NAVE", mScreen.btnAction.label === "ABRIR COMPRAR NAVE");
const beforeMs = events.length;
tapQueue.push(mScreen.btnAction);
mScreen.update(0);
ok("tap → openShipDealer", events.slice(beforeMs).includes("openShipDealer"));
// SALIR A LA NAVE sin nave asignada y sin dock → leaveMothershipToShip (no crash)
mScreen.avatar.x = -160; mScreen.avatar.y = 430; // hangar-exit
game.world = { ...game.world, ship: { ...game.world.ship, docked: false } };
mScreen.update(0);
ok("cerca de la salida: SALIR A LA NAVE", mScreen.btnAction.label === "SALIR A LA NAVE");
const beforeMother = events.length;
tapQueue.push(mScreen.btnAction);
mScreen.update(0);
ok("tap con nave sin acoplar → leaveMothershipToShip", events.slice(beforeMother).includes("leaveMothershipToShip"));
// ABORDAR NAVE → boardShip
mScreen.avatar.x = 150; mScreen.avatar.y = 470;
mScreen.update(0);
const beforeBoard = events.length;
tapQueue.push(mScreen.btnAction);
mScreen.update(0);
ok("tap en ABORDAR NAVE → boardShip", events.slice(beforeBoard).includes("boardShip"));
// draw completo de la nodriza
let okDrawMs = false;
try { mScreen.draw(540, 960); okDrawMs = true; } catch (e) { console.error("  detalle:", e.message); }
ok("draw de la nodriza no lanza", okDrawMs);

console.log("== Persistencia 1:1 con el codec ==");
{
  const { SaveService } = await import("../js/save/SaveService.js");
  const { MemoryStorage } = await import("../js/save/Storage.js");
  const store = new MemoryStorage();
  const svc = new SaveService(store);
  session.interiorActive = true;
  session.interiorRoom = "module-0";
  session.interiorX = 123;
  session.interiorY = -45;
  svc.save(session);
  const fresh = new GameSession(new Upgrades(true));
  const status = svc.load(fresh);
  ok("almacenamiento V2 cargado", status === 1 || status === "V2");
  ok("interior avatar sobrevive al codec",
    fresh.interiorActive === true && fresh.interiorRoom === "module-0"
    && fresh.interiorX === 123 && fresh.interiorY === -45);
}

console.log(fail === 0 ? "TODOS LOS TESTS EN VERDE" : `${fail} prueba(s) fallida(s)`);
process.exit(fail === 0 ? 0 : 1);
