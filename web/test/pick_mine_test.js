// S-165 · Paridad de _pickTarget con Java (MyGame.pickTarget, P-1/P-2 de la
// auditoría): tocar un asteroide con AUTOPILOTO activa el modo MINE (en Java
// siempre fue así; en la web el modo MINE no se activaba nunca), asteroide y
// bidón comparten la medición (empate -> asteroide, como Java) y el bidón se
// mide con -FuelPickup.RADIUS (tolerancia de 12 u, idéntica a Java).
// node web/test/pick_mine_test.js
import { readFileSync } from "node:fs";
import { Gdx } from "../js/gdx/Gdx.js";
import { BitmapFont, BitmapFontData } from "../js/gdx/BitmapFont.js";
import { ShapeRenderer, ShapeType } from "../js/gdx/ShapeRenderer.js";
import { SpriteBatch } from "../js/gdx/SpriteBatch.js";
import { Color } from "../js/gdx/Color.js";

const ctxStub = {
  save() {}, restore() {}, setTransform() {},
  globalCompositeOperation: "source-over", globalAlpha: 1,
  fillStyle: "", strokeStyle: "",
  beginPath() {}, rect() {}, arc() {}, ellipse() {}, moveTo() {}, lineTo() {}, closePath() {},
  fill() {}, stroke() {}, fillRect() {}, drawImage() {},
  measureText: () => ({ width: 10 }),
  putImageData() {}, createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4), width: w, height: h }),
  translate() {}, scale() {},
};
const canvasListeners = {};
const canvas = {
  width: 540,
  height: 960,
  listeners: canvasListeners,
  addEventListener(name, fn) { (canvasListeners[name] ??= []).push(fn); },
  getBoundingClientRect: () => ({ left: 0, top: 0, width: 540, height: 960 }),
  getContext: () => ctxStub,
  setPointerCapture() {}, releasePointerCapture() {},
};
const winListeners = {};
globalThis.window = {
  devicePixelRatio: 1,
  addEventListener(name, fn) { (winListeners[name] ??= []).push(fn); },
  close() {},
};
globalThis.document = {
  createElement: (tag) => tag === "canvas" ? ({
    width: 8, height: 8,
    getContext: () => ctxStub,
  }) : {},
};

Gdx.init(canvas, { dpr: 1 });

const fnt = readFileSync(new URL("../../assets/fonts/lsans-15.fnt", import.meta.url), "utf8");
const fontData = BitmapFontData.load(fnt, false);
const font = new BitmapFont(fontData, { width: 256, height: 128 });

import { MemoryStorage } from "../js/save/Storage.js";
import { GameApp, INTRO, DEALER, PLAYING } from "../js/app/GameApp.js";
import { Vector2 } from "../js/gdx/Vector2.js";
import { Asteroid } from "../js/core/Asteroid.js";
import { FuelPickup } from "../js/core/FuelPickup.js";
import { Autopilot } from "../js/core/Autopilot.js";
import { ShipModuleDef } from "../js/core/ShipModuleDef.js";

const firePointer = (type, { id, x, y }) => {
  for (const fn of canvasListeners[type] ?? []) fn({ pointerId: id, clientX: x, clientY: y, preventDefault() {} });
};
const yUpToRaw = (y) => 960 - y;

let fail = 0;
const ok = (name, cond) => {
  if (cond) console.log("  ok", name);
  else { console.error("FALLO:", name); fail++; }
};

// Partida nueva hasta PLAYING (misma receta de app_smoke_test.js).
const app = new GameApp({ storage: new MemoryStorage(), font, debug: true });
app.resize(540, 960);
Gdx.finishFrame();
firePointer("pointerdown", { id: 1, x: app.btnPlay.bounds.x + 10,
  y: yUpToRaw(app.btnPlay.bounds.y + app.btnPlay.bounds.height / 2) });
app.renderFrame(1 / 60);
firePointer("pointerup", { id: 1, x: 0, y: 0 });
if (app.state === INTRO) {
  firePointer("pointerdown", { id: 2, x: app.intro.btnContinue.bounds.x + 10,
    y: yUpToRaw(app.intro.btnContinue.bounds.y + 10) });
  app.renderFrame(1 / 60);
  firePointer("pointerup", { id: 2, x: 0, y: 0 });
}
const scr = app.interiorScreen;
scr.avatar.x = 480; scr.avatar.y = 190;  // COMPRAR NAVE
scr.update(0);
firePointer("pointerdown", { id: 3, x: scr.btnAction.bounds.x + 10,
  y: yUpToRaw(scr.btnAction.bounds.y + scr.btnAction.bounds.height / 2) });
app.renderFrame(1 / 60);
firePointer("pointerup", { id: 3, x: 0, y: 0 });
if (app.state === DEALER) {
  firePointer("pointerdown", { id: 4, x: app.dealerScreen.btnBuy.bounds.x + 10,
    y: yUpToRaw(app.dealerScreen.btnBuy.bounds.y + app.dealerScreen.btnBuy.bounds.height / 2) });
  app.renderFrame(1 / 60);
  firePointer("pointerup", { id: 4, x: 0, y: 0 });
}
// abordar desde el hangar
scr.avatar.x = 150; scr.avatar.y = 470;
scr.update(0);
firePointer("pointerdown", { id: 5, x: scr.btnAction.bounds.x + 10,
  y: yUpToRaw(scr.btnAction.bounds.y + scr.btnAction.bounds.height / 2) });
app.renderFrame(1 / 60);
firePointer("pointerup", { id: 5, x: 0, y: 0 });
for (let i = 0; i < 200 && app.state !== PLAYING; i++) app.renderFrame(1 / 60);
ok("la partida llega a PLAYING", app.state === PLAYING);

// Instalar AUTOPILOTO en una ranura compatible (la nave de serie trae
// ATRAQUE AUTO y HERRAMIENTAS; con canInstall puede no haber slot libre
// compatible, así que se libera uno compatible si hace falta).
app.upgrades.addCoins(500);
let freeSlot = [0, 1, 2, 3].find((s) =>
  app.upgrades.loadout.module(s) == null
  && app.upgrades.loadout.canInstall(s, ShipModuleDef.AUTOPILOT, app.upgrades.shipClass()));
if (freeSlot == null) {
  freeSlot = [0, 1, 2, 3].find((s) =>
    app.upgrades.loadout.canInstall(s, ShipModuleDef.AUTOPILOT, app.upgrades.shipClass()));
  if (freeSlot != null) app.upgrades.removeShipModule(freeSlot);
}
ok("hay ranura libre y AUTOPILOTO instalado",
  freeSlot != null
  && app.upgrades.installShipModule(freeSlot, ShipModuleDef.AUTOPILOT)
  && app.upgrades.hasShipModule(ShipModuleDef.AUTOPILOT));

const w = app.world;
const pick = (x, y) => app._pickTarget(new Vector2(x, y));
const resetScenario = () => {
  w.pilot.cancel();
  w.asteroids.clear();
  w.fuel.clear();
};

console.log("== _pickTarget: sin asteroide ni bidón cerca ==");
{
  resetScenario();
  ok("nada cerca devuelve false", pick(0, 0) === false);
  ok("el piloto se queda sin modo", w.pilot.mode() === Autopilot.NONE);
}

console.log("== P-1: tocar un asteroide activa el modo MINE ==");
{
  resetScenario();
  const rock = new Asteroid(120, -40, 0);
  w.asteroids.add(rock);
  ok("la roca cerca se mina sola (modo MINE, Java paridad)",
    pick(100, -40) === true && w.pilot.mode() === Autopilot.MINE);
  ok("la roca elegida es la tocada", w.pilot.rock === rock);
}

console.log("== P-2: bidón y asteroide comparten la medición (empate -> asteroide) ==");
{
  // Bidón claramente más cerca de la esquina del toque que la roca: Java va
  // al bidón (antes la web se iba a la roca sin comparar).
  resetScenario();
  w.asteroids.add(new Asteroid(160, 90, 0));
  const cell = new FuelPickup(110, 100);
  w.fuel.add(cell);
  ok("un bidón más cercano gana a la roca (modo FUEL, Java paridad)",
    pick(100, 100) === true && w.pilot.mode() === Autopilot.FUEL && w.pilot.cell === cell);

  // Y al revés: roca más cercana -> MINE.
  resetScenario();
  const rock2 = new Asteroid(115, 98, 0);
  w.asteroids.add(rock2);
  w.fuel.add(new FuelPickup(160, 90));
  ok("una roca más cercana gana al bidón (modo MINE)",
    pick(100, 100) === true && w.pilot.mode() === Autopilot.MINE && w.pilot.rock === rock2);
}

console.log("== P-2: el bidón se mide con -RADIUS (tolerancia de 12 u, Java paridad) ==");
{
  // Toque a 35 u del centro del bidón: fuera del slop de 30 a pelo, dentro
  // como Java (35 - 12 < 30). La web antigua lo ignoraba.
  resetScenario();
  const cell = new FuelPickup(35, 0);
  w.fuel.add(cell);
  ok("el toque a 35 u alcanza el bidón de radio 12 (distancia con -RADIUS)",
    pick(0, 0) === true && w.pilot.mode() === Autopilot.FUEL);
}

console.log("== Sin AUTOPILOTO no se recoge ningún blanco ==");
{
  // Quitar el módulo instalado y repetir el escenario P-1.
  resetScenario();
  w.asteroids.add(new Asteroid(120, -40, 0));
  app.upgrades.removeShipModule(freeSlot);
  ok("sin módulo, _pickTarget devuelve false y no hay modo",
    pick(100, -40) === false && w.pilot.mode() === Autopilot.NONE);
}

console.log(fail === 0 ? "TODO OK" : `FALLOS: ${fail}`);
process.exit(fail === 0 ? 0 : 1);
