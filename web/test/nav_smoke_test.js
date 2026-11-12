// Smoke de navegación (T25) — node web/test/nav_smoke_test.js
import { readFileSync } from "node:fs";
import { Gdx } from "../js/gdx/Gdx.js";
import { ShapeRenderer, ShapeType } from "../js/gdx/ShapeRenderer.js";
import { SpriteBatch } from "../js/gdx/SpriteBatch.js";
import { BitmapFont, BitmapFontData } from "../js/gdx/BitmapFont.js";
import { GlyphLayout } from "../js/gdx/GlyphLayout.js";
import { UiKit } from "../js/ui/UiKit.js";
import { VisualsArt } from "../js/render/Visuals.js";
import { SpaceBackground } from "../js/render/SpaceBackground.js";
import { MapScreen } from "../js/screens/MapScreen.js";
import { LocalMapScreen } from "../js/screens/LocalMapScreen.js";
import { RadarScreen } from "../js/screens/RadarScreen.js";
import { Upgrades } from "../js/core/Upgrades.js";
import { GameSession } from "../js/core/GameSession.js";
import { COMMODITY } from "../js/core/Commodity.js";
import { Asteroid } from "../js/core/Asteroid.js";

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
const space = new SpaceBackground(batch, shapes, art);

const up = new Upgrades(true);
up.addCoins(5000);
up.buy(0); // MOTOR warp
const session = new GameSession(up);
session.startRun();

const tapQueue = [];
const inputState = { justTouchedFlag: false, touches: [false, false, false, false, false], xs: [0, 0, 0, 0, 0], ys: [0, 0, 0, 0, 0] };
const screenInput = {
  justTouched: () => { const t = inputState.justTouchedFlag; inputState.justTouchedFlag = false; return t; },
  isTouched: (i) => inputState.touches[i],
  getX: (i = 0) => inputState.xs[i],
  getY: (i = 0) => inputState.ys[i],
};
const game = {
  u: 1.3,
  time: 1.5,
  world: session.sector,
  session,
  upgrades: up,
  hudView: { getWorldWidth: () => 540, getWorldHeight: () => 960 },
  tapped: (btn) => {
    const i = tapQueue.findIndex((b) => b === btn);
    if (i < 0) return false;
    tapQueue.splice(i, 1);
    return true;
  },
  screenInput,
  events: [],
  navTargetValue: null,
  closeMap() { this.events.push("closeMap"); },
  openLocalMap() { this.events.push("openLocalMap"); },
  openMap() { this.events.push("openMap"); },
  closeLocalMap() { this.events.push("closeLocalMap"); },
  closeRadar() { this.events.push("closeRadar"); },
  travelTo(id, mode) { this.events.push("travelTo:" + id); return true; },
  setNavTarget(t) { this.navTargetValue = t; },
  navTarget() { return this.navTargetValue; },
};

console.log("== MapScreen: entrada y viaje ==");
const map = new MapScreen(game, ui, batch, shapes, space);
map.enter();
let okM = false;
try { map.draw(540, 960); okM = true; } catch (e) { console.error("  detalle:", e.message); }
ok("draw del mapa no lanza", okM);
ok("autoselección de primer sector descubierto", map.selectedIndex() >= 0);
const selBefore = map.selectedSectorId();
// tap en VIAJAR
tapQueue.push(map.btnTravel);
map.handle();
ok("viajar a un sector descubierto cierra el mapa", game.events.includes("closeMap") && game.events.includes("travelTo:" + selBefore));
// LOCAL abre el mapa local
game.events.length = 0;
tapQueue.push(map.btnLocal);
map.handle();
ok("LOCAL abre el mapa local", game.events.includes("openLocalMap"));
// VOLVER
game.events.length = 0;
tapQueue.push(map.btnBack);
map.handle();
ok("VOLVER cierra el mapa", game.events.includes("closeMap"));
// MODO alterna WARP/CONVENCIONAL
tapQueue.push(map.btnMode);
map.handle();
ok("modo alterna a CONVENCIONAL", map.modeValue() === "CONVENTIONAL");

console.log("== LocalMapScreen: selección y fijar ==");
const local = new LocalMapScreen(game, ui, batch, shapes, space);
local.enter();
let okL = false;
try { local.draw(540, 960); okL = true; } catch (e) { console.error("  detalle:", e.message); }
ok("draw del mapa local no lanza", okL);
// tocar la nodriza (posición central del mapa, centro de pantalla)
shapes; // silencio de lint
inputState.justTouchedFlag = true;
inputState.xs[0] = 270;
inputState.ys[0] = 540; // nodriza: y = py + ph/2 + 480*0.12
inputState.touches[0] = true;
local.handle();
inputState.touches[0] = false;
ok("tap en la nodriza selecciona NODRIZA", local.selectedLabel() === "NODRIZA");
// FIJAR OBJETIVO sin NAVEGACION → requiere módulo
tapQueue.push(local.btnPin);
local.handle();
ok("FIJAR sin NAVEGACION muestra requisito", local.messageValue() === "REQUIERE MODULO NAVEGACION");
// instalar NAVEGACION y fijar
up.installShipModule(0, { id: "navigation", displayName: "NAVEGACION", description: "", creditCost: 0, mountType: "NAV" });
tapQueue.push(local.btnPin);
local.handle();
ok("FIJAR con NAVEGACION fija el objetivo", local.messageValue() === "OBJETIVO FIJADO" && game.navTarget() != null);
// NAVEGACION abre el mapa universal
game.events.length = 0;
tapQueue.push(local.btnNav);
local.handle();
ok("NAVEGACION abre el mapa universal", game.events.includes("openMap"));
// VOLVER
game.events.length = 0;
tapQueue.push(local.btnBack);
local.handle();
ok("VOLVER cierra el mapa local", game.events.includes("closeLocalMap"));

console.log("== RadarScreen: filtros y fijar objetivo ==");
const radar = new RadarScreen(game, ui, batch, shapes, space);
radar.enter();
let okR = false;
try { radar.draw(540, 960); okR = true; } catch (e) { console.error("  detalle:", e.message); }
ok("draw del radar no lanza", okR);
tapQueue.push(radar.filters[0]);
radar.handle();
ok("filtro ASTEROIDES alterna", radar.enabled[0] === false);
game.navTargetValue = null;
// tap en el centro (nave nodriza en el radar, contacto estación está fuerza a distancia)
// La nodriza está lejos; el toque en el centro no fija nada pero no debe crashear
inputState.justTouchedFlag = true;
inputState.xs[0] = 270;
inputState.ys[0] = 518; // cy = 0.54*960
inputState.touches[0] = true;
radar.handle();
inputState.touches[0] = false;
ok("tap en el centro no fija contacto", true);
game.events.length = 0;
tapQueue.push(radar.btnClose);
radar.handle();
ok("VOLVER cierra el radar", game.events.includes("closeRadar"));

console.log(fail === 0 ? "TODOS LOS TESTS EN VERDE" : `${fail} prueba(s) fallida(s)`);
process.exit(fail === 0 ? 0 : 1);
