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
import { GameApp, DOCKED, PLAYING } from "../js/app/GameApp.js";
import { MISSION_STATUS } from "../js/core/Mission.js";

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

console.log(fail === 0 ? "TODOS LOS TESTS EN VERDE" : `${fail} prueba(s) fallida(s)`);
process.exit(fail === 0 ? 0 : 1);
