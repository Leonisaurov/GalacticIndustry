// Regresión: los toggles de accesibilidad deben sincronizarse con los efectos
// globales de Visuals, igual que MyGame.updatePlaying (MyGame.java:1940-1941).
// Sin esto los botones MENOS FLASH/MENOS MOVIM cambian la etiqueta y el
// guardado, pero el flash de muerte, el temblor y el techo alfa siguen activos.
// node web/test/accessibility_sync_test.js
import { readFileSync } from "node:fs";
import { Gdx } from "../js/gdx/Gdx.js";
import { BitmapFont, BitmapFontData } from "../js/gdx/BitmapFont.js";
import { ShapeRenderer } from "../js/gdx/ShapeRenderer.js";
import { SpriteBatch } from "../js/gdx/SpriteBatch.js";
import { Visuals } from "../js/render/Visuals.js";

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
globalThis.document = {
  createElement: (tag) => tag === "canvas"
    ? { width: 8, height: 8, getContext: () => ctxStub } : {},
};
Gdx.init(canvas, { dpr: 1 });
const fnt = readFileSync(new URL("../../assets/fonts/lsans-15.fnt", import.meta.url), "utf8");
const font = new BitmapFont(BitmapFontData.load(fnt, false), { width: 256, height: 128 });

const { GameApp, PLAYING } = await import("../js/app/GameApp.js");
const { MemoryStorage } = await import("../js/save/Storage.js");
const { additiveAlpha, MAX_ADDITIVE_ALPHA } = await import("../js/render/Visuals.js");

let fail = 0;
const ok = (name, cond) => {
  if (cond) console.log("  ok", name);
  else { console.error("FALLO:", name); fail++; }
};

const app = new GameApp({ storage: new MemoryStorage(), font, debug: true });
app.resize(540, 960);
app.state = PLAYING;

console.log("== Estado inicial ==");
ok("reduceFlash arranca false", Visuals.reduceFlash === false);
ok("reduceMotion arranca false", Visuals.reduceMotion === false);

console.log("== Toggle ON y un frame en PLAYING ==");
app.upgrades.setReduceFlash(true);
app.upgrades.setReduceMotion(true);
app.renderFrame(1 / 60);
ok("Visuals.reduceFlash sigue a upgrades", Visuals.reduceFlash === true);
ok("Visuals.reduceMotion sigue a upgrades", Visuals.reduceMotion === true);
ok("techo alfa reducido con reduceFlash", additiveAlpha(0.9) <= 0.55 + 1e-9);

console.log("== Toggle OFF y otro frame ==");
app.upgrades.setReduceFlash(false);
app.upgrades.setReduceMotion(false);
app.renderFrame(1 / 60);
ok("Visuals.reduceFlash vuelve a false", Visuals.reduceFlash === false);
ok("Visuals.reduceMotion vuelve a false", Visuals.reduceMotion === false);
ok("techo alfa normal sin reduceFlash", additiveAlpha(0.9) === MAX_ADDITIVE_ALPHA);

if (fail) {
  console.error(`${fail} aserción(es) fallida(s)`);
  process.exit(1);
}
console.log("OK — sincronización de accesibilidad verificada");
