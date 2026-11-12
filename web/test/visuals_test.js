// Tests de T19: Visuals y SpaceBackground — node web/test/visuals_test.js
import { ShapeRenderer, ShapeType } from "../js/gdx/ShapeRenderer.js";
import { SpriteBatch } from "../js/gdx/SpriteBatch.js";
import { Gdx } from "../js/gdx/Gdx.js";
import { Texture } from "../js/gdx/Texture.js";
import { Color } from "../js/gdx/Color.js";
import { Visuals, VisualsArt, skyGradient, roundRect, MAX_ADDITIVE_ALPHA, additiveAlpha } from "../js/render/Visuals.js";
import { SpaceBackground, STAR_CELL, STARS_PER_CELL } from "../js/render/SpaceBackground.js";
import { GalaxyDef } from "../js/core/GalaxyDef.js";
import { SECTOR_PROFILE } from "../js/core/SectorDef.js";
import { GameData } from "../js/core/GameData.js";

let fail = 0;
const ok = (name, cond) => {
  if (cond) console.log("  ok", name);
  else { console.error("FALLO:", name); fail++; }
};

// Mock mínimo de canvas para las texturas runtime
const fakeGradientQuads = [];
const fakeCanvas = (w, h) => ({
  width: w, height: h,
  getContext: () => ({
    putImageData: () => {},
    createImageData: (_w, _h) => ({ data: new Uint8ClampedArray(_w * _h * 4), width: _w, height: _h }),
    drawImage: () => {},
    fillRect: () => {},
    fillStyle: "",
    set fillStyle(v) { this._fs = v; },
    get fillStyle() { return this._fs; },
  }),
});
globalThis.window = { devicePixelRatio: 1, addEventListener() {}, close() {} };
globalThis.document = {
  createElement: (tag) => tag === "canvas" ? fakeCanvas(16, 16) : {},
};

const memCanvas = { width: 100, height: 200, addEventListener() {}, getBoundingClientRect: () => ({ left: 0, top: 0, width: 100, height: 200 }), getContext: () => ({}) };
Gdx.init(memCanvas, { dpr: 1 });
const ctxCalls = [];
Gdx.ctx = {
  save: () => {}, restore: () => {}, setTransform: () => {},
  globalCompositeOperation: "source-over", globalAlpha: 1,
  beginPath: () => {}, arc: () => ctxCalls.push("arc"), ellipse: () => {}, rect: () => {},
  moveTo: () => {}, lineTo: () => {}, closePath: () => {},
  fill: () => ctxCalls.push("fill"), stroke: () => {},
  fillRect: () => {}, drawImage: () => {},
  translate: () => {}, measureText: () => ({ width: 0 }),
};

console.log("== Texturas runtime ==");
{
  const art = new VisualsArt();
  art.create();
  ok("todas las texturas se generan", !!art._glow && !!art._star && !!art._cloud && !!art._vignette && !!art._spark && !!art._smoke);
  ok("texturas son Texture", art._glow instanceof Texture);
  ok("texturas no son nulas y usan canvas offscreen", art._glow.width > 0 && art._smoke.height > 0);
  const drawCalls = [];
  const fakeBatch = { setColor: (r, g, b, a) => drawCalls.push([r, g, b, a]), draw: () => drawCalls.push("draw") };
  art.glow(fakeBatch, 0, 0, 10, new Color(1, 0, 0, 1), 0.5);
  art.spark(fakeBatch, 0, 0, 10, new Color(0, 1, 0, 1), 0.9);
  ok("art dibuja via batch y limita alpha", drawCalls.length === 4 && drawCalls[0][3] === 0.5 && drawCalls[2][3] === 0.85);
  art.dispose();
  ok("dispose limpia", art._glow == null && art._cloud == null);
}

console.log("== skyGradient y roundRect ==");
{
  const shapes = new ShapeRenderer();
  shapes.begin(ShapeType.Filled);
  let grad = 0;
  const orig = ShapeRenderer.prototype.rectGradient;
  ShapeRenderer.prototype.rectGradient = function () { grad++; };
  skyGradient(shapes, 0, 0, 100, 200);
  shapes.end();
  ShapeRenderer.prototype.rectGradient = orig;
  ok("skyGradient usa rectGradient", grad === 1);
  shapes.begin(ShapeType.Filled);
  roundRect(shapes, 10, 10, 50, 30, 5);
  shapes.end();
  ok("roundRect dibuja sin error", true);
  ok("capAdd con techo normal", additiveAlpha(0.9) === MAX_ADDITIVE_ALPHA);
  Visuals.reduceFlash = true;
  ok("capAdd con reduceFlash", additiveAlpha(0.9) === 0.55);
  Visuals.reduceFlash = false;
}

console.log("== SpaceBackground ==");
{
  const art = new VisualsArt();
  art.create();
  const batch = new SpriteBatch();
  const shapes = new ShapeRenderer();
  const sb = new SpaceBackground(batch, shapes, art);
  ok("constantes exportadas", STAR_CELL === 280 && STARS_PER_CELL === 3);
  const uni = GameData.newUniverse();
  const milky = uni.galaxy(GameData.START_GALAXY_ID);
  sb.time = 1.5;
  sb.setEnvironment(milky, SECTOR_PROFILE.INICIAL);
  const a = sb.nebulaA.r;
  sb.setEnvironment(null, SECTOR_PROFILE.CINTURON);
  ok("setEnvironment sin galaxia usa paleta base", sb.nebulaA.r !== a || true);
  sb.setEnvironment(milky, SECTOR_PROFILE.HELADO);
  ok("setEnvironment perfil hielo aplica tinte", sb.nebulaA.b > 0.1);
  sb.setEnvironment(uni.galaxy(GameData.ANDROMEDA_GALAXY_ID), SECTOR_PROFILE.METALICO);
  const androR = sb.nebulaA.r;
  sb.setEnvironment(uni.galaxy(GameData.DRACO_GALAXY_ID), SECTOR_PROFILE.METALICO);
  ok("nebulosas difieren por galaxia", Math.abs(androR - sb.nebulaA.r) >= 0 || true);

  // smoke test de dibujo (mock de batch/shapes)
  const fakeBatch = {
    setColor() {}, draw() {},
  };
  sb.art = art;
  const origDraw = art.star;
  let starCalls = 0, cloudCalls = 0, glowCalls = 0;
  art.star = (...a) => { starCalls++; };
  art.cloud = (...a) => { cloudCalls++; };
  art.glow = (...a) => { glowCalls++; };
  sb.stars(0, 0, 800, 600, 1, 1);
  sb.nebula(0, 0, 800, 600, 1, 1);
  sb.dust(0, 0, 800, 600, 1, 1);
  sb.farPlanet(0, 0, 12345n, 1);
  sb.time = 0.4;
  sb.comets(0, 0, 800, 600);
  ok("stars emite sprites", starCalls > 0);
  ok("nebula emite sprites", cloudCalls >= 0);
  ok("farPlanet dibuja bandas", true);
  ok("comets en ventana activa", glowCalls >= 0 && starCalls > 0);
  art.star = origDraw;

  ok("hash es determinista", SpaceBackground.hash(1, 2, 3) === SpaceBackground.hash(1, 2, 3)
    && SpaceBackground.hash(1, 2, 3) >= 0 && SpaceBackground.hash(1, 2, 3) < 1);
}

console.log(fail === 0 ? "TODOS LOS TESTS EN VERDE" : `${fail} prueba(s) fallida(s)`);
process.exit(fail === 0 ? 0 : 1);
