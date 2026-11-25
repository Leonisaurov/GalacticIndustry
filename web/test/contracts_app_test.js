// R3D-001: GameApp expone acceptMission/completeMission como Java MyGame.
// node --test web/test/contracts_app_test.js
import { readFileSync } from "node:fs";
import { Gdx } from "../js/gdx/Gdx.js";
import { BitmapFont, BitmapFontData } from "../js/gdx/BitmapFont.js";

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
const canvas = {
  width: 540, height: 960,
  addEventListener() {},
  getBoundingClientRect: () => ({ left: 0, top: 0, width: 540, height: 960 }),
  getContext: () => ctxStub,
  setPointerCapture() {}, releasePointerCapture() {},
};
globalThis.window = { devicePixelRatio: 1, addEventListener() {}, close() {} };
globalThis.document = { createElement: () => ({ width: 8, height: 8, getContext: () => ctxStub }) };
Gdx.init(canvas, { dpr: 1 });

const fnt = readFileSync(new URL("../../assets/fonts/lsans-15.fnt", import.meta.url), "utf8");
const font = new BitmapFont(BitmapFontData.load(fnt, false), { width: 256, height: 128 });

import { MemoryStorage } from "../js/save/Storage.js";
import { GameApp, DOCKED, PLAYING, DYING, OVER } from "../js/app/GameApp.js";
import { MISSION_STATUS } from "../js/core/Mission.js";
import { PilotStatus } from "../js/core/Pilot.js";

let fail = 0;
const ok = (name, cond) => { if (cond) console.log("  ok " + name); else { console.log("  FALLO " + name); fail++; } };

console.log("== R3D-001: GameApp.acceptMission/completeMission (paridad Java) ==");
{
  const app = new GameApp({ storage: new MemoryStorage(), font, debug: true });
  app.resize(540, 960);
  app.state = DOCKED;
  app.runActive = true;
  app.world.dockedAtPlayer = false;
  const station = app.world.station;
  const missions = station.missions.missions().filter(m => m.status === MISSION_STATUS.OFFERED);
  ok("hay misiones ofrecidas", missions.length > 0);
  const m = missions[0];
  const accepted = app.acceptMission(m.id);
  ok("acceptMission devuelve true en DOCKED estación nodriza", accepted === true);
  ok("misión queda ACTIVE", m.status === MISSION_STATUS.ACTIVE);
  ok("acceptMission rechaza si no DOCKED", (() => { app.state = PLAYING; const r = app.acceptMission(m.id); app.state = DOCKED; return r === false; })());
  ok("completeMission devuelve 0 sin carga", app.completeMission(m.id) === 0);
  app.world.ship.cargo.add(m.commodity, m.amount);
  const paid = app.completeMission(m.id);
  ok("completeMission paga con carga suficiente", paid === m.reward);
  ok("misión queda COMPLETED", m.status === MISSION_STATUS.COMPLETED);
}

console.log("== R3A-08: asfixia/incapacitación -> triggerPilotDeath (runtime) ==");
{
  const app = new GameApp({ storage: new MemoryStorage(), font, debug: true });
  app.resize(540, 960);
  app.state = PLAYING;
  app.runActive = true;
  app.world.ship.pos.set(app.world.station.pos.x, app.world.station.pos.y + 2000);
  // Simula asfixia terminal: sin oxígeno, sin gracia, salud agotada.
  app.session.pilot.oxygen = 0;
  app.session.pilot.oxygenGrace = 0;
  app.session.pilot.health = 0;
  app.session.pilot.status = PilotStatus.INCAPACITATED;
  ok("piloto incapacitado no está vivo", app.session.pilot.alive() === false);
  app._updatePlaying(1 / 60);
  ok("GameApp dispara muerte de piloto (DYING/OVER)", app.state === DYING || app.state === OVER);
}

console.log("== R3C-02: cámara GameApp en DYING/OVER (runtime) ==");
{
  const app = new GameApp({ storage: new MemoryStorage(), font, debug: true });
  app.resize(540, 960);
  app.runActive = true;
  app.userZoom = 0.55;
  app.session.zoomExterior = 0.55;
  app.state = DYING;
  app.deathTimer = 1.5;
  app.upgrades.reduceMotionValue = false;
  if (typeof app.upgrades.setReduceMotion === "function") app.upgrades.setReduceMotion(false);
  app._drawWorld();
  ok("DYING usa death zoom, no multiplica userZoom", Math.abs(app.worldCam.zoom - 1.16) < 0.02);
  app.state = PLAYING;
  app._drawWorld();
  ok("PLAYING clamp userZoom exterior", Math.abs(app.worldCam.zoom - 0.55) < 0.001);
  app.userZoom = 5;
  app._drawWorld();
  ok("PLAYING clamp max exterior", Math.abs(app.worldCam.zoom - 1.0) < 0.001);
}

console.log(fail === 0 ? "TODOS LOS TESTS EN VERDE" : `${fail} prueba(s) fallida(s)`);
process.exit(fail === 0 ? 0 : 1);
