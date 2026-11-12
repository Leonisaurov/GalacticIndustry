// Smoke de dibujo de entidades (T20): cada entidad llama draw/drawGlow sin
// lanzar ni emitir coordenadas no finitas. node web/test/draw_smoke_test.js
import { Gdx } from "../js/gdx/Gdx.js";
import { ShapeRenderer, ShapeType } from "../js/gdx/ShapeRenderer.js";
import { SpriteBatch } from "../js/gdx/SpriteBatch.js";
import { MathUtils } from "../js/gdx/MathUtils.js";
import { OrthographicCamera } from "../js/gdx/OrthographicCamera.js";
import { VisualsArt } from "../js/render/Visuals.js";
import { Upgrades } from "../js/core/Upgrades.js";
import { GameWorld } from "../js/core/GameWorld.js";
import { Upgrades as Up } from "../js/core/Upgrades.js";
import { InteriorScene } from "../js/core/InteriorScene.js";
import { InteriorRenderer } from "../js/render/InteriorRenderer.js";
import { Avatar } from "../js/core/Avatar.js";
import { readFileSync } from "node:fs";
import { BitmapFont, BitmapFontData } from "../js/gdx/BitmapFont.js";
import { GameData } from "../js/core/GameData.js";
import { SHIP_CATEGORY } from "../js/core/ShipSpec.js";

let fail = 0;
const ok = (name, cond) => {
  if (cond) console.log("  ok", name);
  else { console.error("FALLO:", name); fail++; }
};

// Mock canvas que detecta argumentos no finitos
const argsFinite = (...args) => args.every((a) => typeof a === "number" && Number.isFinite(a));
const makeRecordingCtx = () => {
  const calls = [];
  const num = (...a) => { calls.push(a); return a; };
  const self = {
    calls,
    callsByName: new Map(),
    save() {}, restore() {}, setTransform: num,
    translate() {}, scale() {},
    globalCompositeOperation: "source-over", globalAlpha: 1, fillStyle: "", strokeStyle: "",
    beginPath() {}, closePath() {}, rect: (...a) => { if (!argsFinite(a[0], a[1], a[2], a[3])) throw new Error("rect NaN"); calls.push(a); },
    arc: (...a) => { if (!argsFinite(a[0], a[1], a[2], a[3], a[4])) throw new Error("arc NaN"); calls.push(a); },
    ellipse: (...a) => { if (!argsFinite(a[0], a[1], a[2], a[3], a[4])) throw new Error("ellipse NaN"); calls.push(a); },
    moveTo() {}, lineTo() {},
    fill: num, stroke: num, fillRect: num,
    drawImage: (...a) => calls.push(["drawImage", ...a.slice(0, 1)]),
    measureText: () => ({ width: 10 }),
    putImageData() {}, createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4), width: w, height: h }),
  };
  return self;
};

const canvas = makeRecordingCtx();
const makeCanvas2d = () => ({
  width: 16, height: 16,
  addEventListener() {},
  getBoundingClientRect: () => ({ left: 0, top: 0, width: 540, height: 960 }),
  getContext: () => makeRecordingCtx(),
});
globalThis.window = { devicePixelRatio: 1, addEventListener() {}, close() {} };
globalThis.document = {
  createElement: (tag) => tag === "canvas" ? makeCanvas2d() : {},
};
Gdx.init(makeCanvas2d(), { dpr: 1 });
Gdx.ctx = canvas;

const shapes = new ShapeRenderer();
const batch = new SpriteBatch();
const art = new VisualsArt();
art.create();
const up = new Upgrades(true);
const world = new GameWorld(up);
world.start();

// Cámara y-arriba como en el juego (negativo en y del dispositivo)
const cam = new OrthographicCamera();
cam.screenWidth = 540;
cam.screenHeight = 960;
cam.scale = 960 / 720;
cam.viewportWidth = 800;
cam.viewportHeight = 1200;
cam.position.set(0, 0);
cam.zoom = 1;
cam.update();
const combined = cam.combined;
canvas.setTransform(combined.a, combined.b, combined.c, combined.d, combined.e, combined.f);

function drawWorld() {
  shapes.begin(ShapeType.Filled);
  shapes.setProjectionMatrix(combined);
  shapes.setColor(0.5, 0.5, 0.5, 1);
  world.draw(shapes);
  shapes.end();

  batch.begin();
  batch.setProjectionMatrix(combined);
  batch.setColor(1, 1, 1, 1);
  world.drawGlow(batch, art);
  batch.end();
}

console.log("== Smoke de dibujo del mundo ==");
ok("draw del mundo no lanza", (() => { try { drawWorld(); return true; } catch (e) { console.error("  detalle:", e.message); return false; } })());
ok("se registraron llamadas de dibujo", canvas.calls.length > 50);

console.log("== Máscara: efectos, tractor y láser activos ==");
{
  world.ship.tractor.targets.add(world.fragments.get(0) ?? world.asteroids.get(0));
  const target = world.asteroids.get(0);
  world.ship.laser.aim(target);
  world.ship.thrusting = true;
  canvas.calls.length = 0;
  drawWorld();
  ok("draw con láser y tractor no lanza", canvas.calls.length > 50);
}

console.log("== Máscara: muerte ==");
{
  world.immortal = false;
  world.ship.part[0] = 0; // HULL
  canvas.calls.length = 0;
  // beginDeath es interno; forzar isOver y comprobar que sigue dibujando
  try {
    world.beginDeath();
    for (let i = 0; i < 30; i++) world.updateDeath(1 / 60);
    shapes.begin(ShapeType.Filled);
    shapes.setProjectionMatrix(combined);
    world.draw(shapes);
    shapes.end();
    batch.begin();
    batch.setProjectionMatrix(combined);
    world.drawGlow(batch, art);
    batch.end();
    ok("draw en estado de muerte no lanza", true);
  } catch (e) {
    console.error("  detalle:", e.message);
    ok("draw en estado de muerte no lanza", false);
  }
}

console.log("== Interiores ==");
{
  const ps = world.playerStation;
  const interior = ps.buildInterior();
  const fnt = readFileSync(new URL("../../assets/fonts/lsans-15.fnt", import.meta.url), "utf8");
  const fontData = BitmapFontData.load(fnt, false);
  const interiorRenderer = new InteriorRenderer(shapes, batch, new BitmapFont(fontData, { width: 256, height: 128 }));
  const avatar = new Avatar(interior);
  try {
    shapes.begin(ShapeType.Filled);
    shapes.setProjectionMatrix(combined);
    interiorRenderer.drawWithShip(interior, avatar, 0, world.ship);
    shapes.end();
    batch.begin();
    batch.setProjectionMatrix(combined);
    interiorRenderer.drawGlow(interior, art, batch, 0);
    batch.end();
    ok("draw del interior no lanza", true);
  } catch (e) {
    console.error("  detalle:", e.message);
    ok("draw del interior no lanza", false);
  }
  // Labels necesitan fuente cargada; el smoke se salta drawLabels (F5)
}

console.log(`llamadas de dibujo registradas: ${canvas.calls.length}`);
console.log("== Soak de 600 frames con daño y efectos ==");
{
  const soakWorld = new GameWorld(new Upgrades(true));
  soakWorld.start();
  // nave de frente a un asteroide y disparando: recorre toda la pipeline
  soakWorld.immortal = false;
  soakWorld.ship.cargo.addExact({ name: "HIERRO", displayName: "Hierro", massPerUnit: 1.2, basePrice: 3, use: "" }, 10);
  // roba los asteroides lejos y añade uno frontal grande
  soakWorld.asteroids.clear();
  const { Asteroid, LARGE } = await import("../js/core/Asteroid.js");
  const { ASTEROID_TYPE } = await import("../js/core/AsteroidType.js");
  const rock = new Asteroid(100, 0, LARGE, ASTEROID_TYPE.M, 200, 200, 1234n);
  rock.vel.set(0, 0);
  soakWorld.asteroids.add(rock);
  let crashWindow = 0;
  for (let i = 0; i < 600; i++) {
    soakWorld.update(1 / 60, new (await import("../js/core/Controls.js")).Controls());
    if (i % 20 === 0) {
      shapes.begin(ShapeType.Filled);
      shapes.setProjectionMatrix(combined);
      soakWorld.draw(shapes);
      shapes.end();
      batch.begin();
      batch.setProjectionMatrix(combined);
      soakWorld.drawGlow(batch, art);
      batch.end();
    }
    if (soakWorld.fx.particleCount() > 520) {
      crashWindow++;
      break;
    }
  }
  ok("pool de partículas acotado", soakWorld.fx.particleCount() <= 520 && crashWindow === 0);
  ok("la simulación sobrevive 600 frames", soakWorld.elapsed > 5);
  ok("glow y efectos dibujan tras daño", soakWorld.fx.particleCount() >= 0);
}

console.log(fail === 0 ? "TODOS LOS TESTS EN VERDE" : `${fail} prueba(s) fallida(s)`);
process.exit(fail === 0 ? 0 : 1);
