// Tests de T21: fundido de muerte y cámara — node web/test/death_overlay_test.js
import { Gdx } from "../js/gdx/Gdx.js";
import { ShapeRenderer, ShapeType } from "../js/gdx/ShapeRenderer.js";
import { SpriteBatch } from "../js/gdx/SpriteBatch.js";
import { VisualsArt, Visuals } from "../js/render/Visuals.js";
import { DeathOverlay, deathCameraZoom, DYING_DURATION } from "../js/render/DeathOverlay.js";
import { MathUtils } from "../js/gdx/MathUtils.js";

let fail = 0;
const ok = (name, cond) => {
  if (cond) console.log("  ok", name);
  else { console.error("FALLO:", name); fail++; }
};

const calls = [];
const ctx = {
  save() {}, restore() {}, setTransform() {},
  globalCompositeOperation: "source-over", globalAlpha: 1,
  fillStyle: "", strokeStyle: "",
  beginPath() {}, arc() {}, ellipse() {}, rect() {}, moveTo() {}, lineTo() {}, closePath() {},
  fill: (...a) => calls.push("fill"), stroke() {},
  fillRect: (...a) => calls.push(["fillRect", ...a]),
  drawImage: (...a) => calls.push("drawImage"),
  putImageData() {}, createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4), width: w, height: h }),
};
globalThis.window = { devicePixelRatio: 1, addEventListener() {}, close() {} };
Gdx.init({ width: 100, height: 200, addEventListener() {}, getBoundingClientRect: () => ({ left: 0, top: 0, width: 100, height: 200 }), getContext: () => ctx }, { dpr: 1 });
Gdx.ctx = ctx;
const fakeOffscreenCtx = {
  putImageData() {}, fillRect() {}, drawImage() {},
  fillStyle: "#fff", globalCompositeOperation: "source-over", globalAlpha: 1,
  createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4), width: w, height: h }),
};
globalThis.document = {
  createElement: (tag) => tag === "canvas" ? ({
    width: 8, height: 8,
    getContext: () => fakeOffscreenCtx,
  }) : {},
};

console.log("== Cámara de muerte ==");
ok("zoom inicial 1", deathCameraZoom(0) === 1);
ok("zoom al 75% del camino ≈ 1,08", Math.abs(deathCameraZoom(1.125) - 1.12) < 0.02);
ok("zoom final 1,16", Math.abs(deathCameraZoom(1.5) - 1.16) < 0.001 && Math.abs(deathCameraZoom(2.45) - 1.16) < 0.001);
ok("reduceMotion desactiva el zoom", deathCameraZoom(2.45, true) === 1);
ok("duración 2,45 s", DYING_DURATION === 2.45);

console.log("== drawFlourish ==");
{
  const art = new VisualsArt();
  art.create();
  const shapes = new ShapeRenderer();
  const batch = new SpriteBatch();
  calls.length = 0;
  shapes.begin(ShapeType.Filled);
  batch.begin();
  DeathOverlay.drawFlourish(shapes, batch, art, 0, 100, 200);
  shapes.end();
  ok("t=0: flash rojo + viñeta roja (1 fill, 1 drawImage)",
    calls.filter((c) => c === "fill").length === 1 && calls.filter((c) => c === "drawImage").length === 1);
  calls.length = 0;
  shapes.begin(ShapeType.Filled);
  batch.begin();
  DeathOverlay.drawFlourish(shapes, batch, art, 1.5, 100, 200);
  shapes.end();
  ok("t=1.5: atenuación, sin viñeta roja (1 fill, 0 drawImage)",
    calls.filter((c) => c === "fill").length === 1 && calls.filter((c) => c === "drawImage").length === 0);
  calls.length = 0;
  shapes.begin(ShapeType.Filled);
  batch.begin();
  DeathOverlay.drawFlourish(shapes, batch, art, 3.0, 100, 200);
  shapes.end();
  ok("t=3.0: dim máximo estable (1 fill, 0 drawImage)",
    calls.filter((c) => c === "fill").length === 1 && calls.filter((c) => c === "drawImage").length === 0);
}

console.log("== beginDeath/updateDeath ==");
{
  const { GameWorld } = await import("../js/core/GameWorld.js");
  const { Upgrades } = await import("../js/core/Upgrades.js");
  const world = new GameWorld(new Upgrades(true));
  world.start();
  world.beginDeath();
  ok("muerte marca el barco como wrecked", world.ship.wrecked === true);
  ok("muerte reinicia muerteTimer", world.deathTimer === 0);
  for (let i = 0; i < 150; i++) world.updateDeath(1 / 60);
  ok("2,5 s de updateDeath lanzan tres explosiones", world.deathStage >= 3 && world.deathTimer > 2);
  world.updateDeath(1 / 60);
  ok("updateDeath sigue funcionando hasta el final", world.deathStage === 4);
}

console.log(fail === 0 ? "TODOS LOS TESTS EN VERDE" : `${fail} prueba(s) fallida(s)`);
process.exit(fail === 0 ? 0 : 1);
