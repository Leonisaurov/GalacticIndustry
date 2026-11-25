// D-050 (S-160): prueba funcional del cableado exportar/importar en GameApp.
// No comprueba solo que "no lanza": verifica que el botón exporta el slot real,
// que el import valida, rota el .bak y recarga la sesión en PAUSA.
// node web/test/save_export_import_test.js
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
const canvasListeners = {};
const canvas = {
  width: 540, height: 960, listeners: canvasListeners,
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
  fullscreenElement: null,
  createElement: (tag) => tag === "canvas"
    ? { width: 8, height: 8, getContext: () => ctxStub } : {},
};
Gdx.init(canvas, { dpr: 1 });

const fnt = readFileSync(new URL("../../assets/fonts/lsans-15.fnt", import.meta.url), "utf8");
const font = new BitmapFont(BitmapFontData.load(fnt, false), { width: 256, height: 128 });

import { MemoryStorage } from "../js/save/Storage.js";
import { GameApp, MENU, INTRO, PAUSED, CONFIG, ZOOM_CONFIG } from "../js/app/GameApp.js";
import { SaveService } from "../js/save/SaveService.js";
import { validate } from "../js/save/SaveCodec.js";

let fail = 0;
const ok = (name, cond) => {
  if (cond) console.log("  ok", name);
  else { console.error("FALLO:", name); fail++; }
};
const firePointer = (type, { id, x, y }) => {
  for (const fn of canvasListeners[type] ?? []) {
    fn({ pointerId: id, clientX: x, clientY: y, preventDefault() {} });
  }
};
/** Un toque real sobre un botón (y-arriba del JS → clientY crudo). */
const tap = (btn) => {
  const x = btn.bounds.x + btn.bounds.width * 0.5;
  const y = 960 - (btn.bounds.y + btn.bounds.height * 0.5);
  firePointer("pointerdown", { id: 1, x, y });
  Gdx.input.justTouched();
  app.renderFrame(1 / 60);
  firePointer("pointerup", { id: 1, x, y });
};

const store = new MemoryStorage();
const app = new GameApp({ storage: store, font, debug: false });
app.resize(540, 960);

console.log("== Partida semilla ==");
ok("arranca en MENU", app.state === MENU);
app.startStarterFlow(true);
ok("arranque entra en INTRO", app.state === INTRO);
const original = store.read(SaveService.SAVE_NAME);
ok("saveRun escribió slot1.json", original != null);
ok("el guardado semilla es válido", original != null && validate(original));
const seedName = JSON.parse(original).profile.name;

console.log("== Exportar (D-050) ==");
let exported = null;
window.__exportSaveText = (text, filename) => { exported = { text, filename }; return true; };
ok("exportSave devuelve true con puente", app.exportSave() === true);
// R1D-01: exportSave persiste el estado vivo antes de exportar (paridad Java),
// así que el slot en disco puede reescribirse; el texto exportado debe ser el
// slot real actual.
const slotAfterExport = store.read(SaveService.SAVE_NAME);
ok("exporta el texto del slot real", exported?.text === slotAfterExport);
ok("exporta con nombre de fichero slot1", exported?.filename === "galacticindustry-slot1.json");
ok("telemetría save_export OK", window.__TELEMETRY.events.some(
  (e) => e.includes('"save_export"') && e.includes('"OK"')));
delete window.__exportSaveText;
ok("exportSave sin puente devuelve false", app.exportSave() === false);
ok("telemetría save_export NO_BRIDGE", window.__TELEMETRY.events.some(
  (e) => e.includes('"save_export"') && e.includes('"NO_BRIDGE"')));

console.log("== Importar rechaza basura (D-050) ==");
const beforeInvalid = store.read(SaveService.SAVE_NAME);
ok("rechaza texto no-JSON", app.importSaveText("esto-no-es-json") === false);
ok("rechaza JSON que no es guardado", app.importSaveText('{"foo":1}') === false);
ok("un rechazo no toca el slot", store.read(SaveService.SAVE_NAME) === beforeInvalid);
ok("telemetría save_import INVALID", window.__TELEMETRY.events.some(
  (e) => e.includes('"save_import"') && e.includes('"INVALID"')));

console.log("== Importar guardado válido ==");
const incomingObj = JSON.parse(original);
incomingObj.profile.name = "IMPORTADO";
const incoming = JSON.stringify(incomingObj);
const slotBeforeImport = store.read(SaveService.SAVE_NAME);
ok("el guardado entrante es válido", validate(incoming));
ok("importSaveText aplica el guardado", app.importSaveText(incoming) === true);
ok("import escribió en el slot real", store.read(SaveService.SAVE_NAME) === incoming);
ok("import conservó el slot anterior como .bak",
  store.read(SaveService.BACKUP_NAME) === slotBeforeImport);
ok("la sesión cargó el personaje importado", app.session.profile.name === "IMPORTADO");
ok("el import deja la partida en PAUSA", app.state === PAUSED);
ok("telemetría save_import IMPORTED", window.__TELEMETRY.events.some(
  (e) => e.includes('"save_import"') && e.includes('"IMPORTED"')));

console.log("== Selector de fichero (D-050) ==");
let picked = null;
window.__importSavePick = (cb) => { picked = cb; };
app.requestImportSave();
ok("requestImportSave usa el puente DOM", typeof picked === "function");
ok("el callback del selector importa", picked(incoming) === true);
ok("el callback aplicó el guardado", store.read(SaveService.SAVE_NAME) === incoming);
delete window.__importSavePick;
ok("requestImportSave sin puente no lanza", app.requestImportSave() === undefined);

console.log("== Navegación PAUSA → CONFIG → PAUSA (D-058) ==");
app.state = PAUSED;
app.layout();
Gdx.finishFrame();
tap(app.btnConfig);
ok("CONFIGURACION lleva a CONFIG", app.state === CONFIG);
tap(app.btnConfigBack);
ok("VOLVER devuelve a PAUSA", app.state === PAUSED);
app.state = CONFIG;
app.layout();
Gdx.finishFrame();
tap(app.btnZoom);
ok("ZOOM desde CONFIG entra en modo zoom", app.state === ZOOM_CONFIG);
ok("el zoom vuelve a CONFIG", app.zoomConfigReturn === CONFIG);
tap(app.btnZoomAccept);
ok("ACEPTAR devuelve a CONFIG", app.state === CONFIG);
ok("la partida sigue viva", app.runActive && app.session.profile.name === "IMPORTADO");
ok("la semilla no se perdió en el backup", seedName !== "IMPORTADO");

console.log(fail === 0 ? "TODOS LOS TESTS EN VERDE" : `${fail} prueba(s) fallida(s)`);
process.exit(fail === 0 ? 0 : 1);
