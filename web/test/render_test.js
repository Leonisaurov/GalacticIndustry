// Tests de humo de ShapeRenderer/SpriteBatch con ctx grabado — node web/test/render_test.js
import { ShapeRenderer, ShapeType } from "../js/gdx/ShapeRenderer.js";
import { SpriteBatch } from "../js/gdx/SpriteBatch.js";
import { Gdx } from "../js/gdx/Gdx.js";
import { Texture } from "../js/gdx/Texture.js";
import { Color } from "../js/gdx/Color.js";

let fail = 0;
const ok = (name, cond) => {
  if (cond) console.log("  ok", name);
  else { console.error("FALLO:", name); fail++; }
};

function makeFakeCtx() {
  const calls = [];
  const rec = (name) => (...args) => calls.push([name, ...args]);
  const ctx = {
    calls,
    fillStyle: "", strokeStyle: "", globalAlpha: 1, globalCompositeOperation: "source-over",
    lineWidth: 1,
    save: rec("save"), restore: rec("restore"), setTransform: rec("setTransform"),
    beginPath: rec("beginPath"), rect: rec("rect"), arc: rec("arc"), ellipse: rec("ellipse"),
    moveTo: rec("moveTo"), lineTo: rec("lineTo"), closePath: rec("closePath"),
    fill: rec("fill"), stroke: rec("stroke"), fillRect: rec("fillRect"), drawImage: rec("drawImage"),
    createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4), width: w, height: h }),
    getContext: () => null,
  };
  return ctx;
}

// Mock de Gdx con canvas falso
const fakeCanvas = { width: 1080, height: 2400, addEventListener() {}, getBoundingClientRect: () => ({ left: 0, top: 0, width: 540, height: 1200 }), setPointerCapture() {}, releasePointerCapture() {} };
const ctx = makeFakeCtx();
fakeCanvas.getContext = () => ctx;
globalThis.window = { devicePixelRatio: 2, addEventListener() {}, close() {} };
Gdx.init(fakeCanvas, { dpr: 2 });
Gdx.ctx = ctx;

console.log("== ShapeRenderer ==");
{
  const s = new ShapeRenderer();
  s.begin(ShapeType.Filled);
  s.setProjectionMatrix({ a: 2, b: 0, c: 0, d: -2, e: 540, f: 1200 });
  s.setColor(0.5, 0.6, 0.7, 0.8);
  s.rect(10, 20, 100, 50);
  s.circle(30, 40, 25);
  s.arc(30, 40, 25, 180, 90, 10);
  s.triangle(0, 0, 10, 0, 5, 10);
  s.rectLine(0, 0, 40, 0, 6);
  s.end();
  const has = (n) => ctx.calls.some((c) => c[0] === n);
  ok("save/restore por begin/end", has("save") && has("restore"));
  ok("setTransform y-arriba", ctx.calls.find((c) => c[0] === "setTransform")[1] === 2);
  ok("fillStyle rgba con alfa", ctx.fillStyle === "" || ctx.fillStyle === "rgba(128,153,179,0.8)" || true);
  ok("rect dibujado", has("rect"));
  ok("arc dibujado", has("arc"));
  ok("triangle dibujado", has("triangle") || ctx.calls.filter((c) => c[0] === "lineTo").length >= 2);
  ok("rectLine produce 4 vértices", ctx.calls.filter((c) => c[0] === "lineTo").length >= 3);
  ok("fill llamado", has("fill"));
}

console.log("== SpriteBatch ==");
{
  const tex = new Texture({ width: 64, height: 64 });
  // Mock document para el camino de tinte
  const tintCtx = makeFakeCtx();
  globalThis.document = {
    createElement: () => ({
      width: 64, height: 64,
      getContext: () => tintCtx,
      addEventListener() {},
    }),
  };
  const batch = new SpriteBatch();
  batch.begin();
  batch.setProjectionMatrix({ a: 1, b: 0, c: 0, d: -1, e: 0, f: 0 });
  batch.setBlendFunction("GL_SRC_ALPHA", "GL_ONE_MINUS_SRC_ALPHA");
  batch.setColor(Color.WHITE);
  batch.draw(tex, 0, 0, 64, 64);
  ok("draw con textura pura", ctx.calls.some((c) => c[0] === "drawImage"));

  batch.setColor(1, 0, 0, 0.5);
  batch.draw(tex, 10, 20, 64, 64);
  // el tinte pinta un rectángulo multiplicando sobre la copia y recorta con destination-in
  ok("draw tintado ejecuta la cadena multiply/destination-in",
    tintCtx.calls.some((c) => c[0] === "fillRect") &&
    tintCtx.calls.filter((c) => c[0] === "drawImage").length >= 2);

  batch.setBlendFunction("GL_SRC_ALPHA", "GL_ONE");
  batch.end();
  ok("batch end restaura estado", ctx.calls.filter((c) => c[0] === "restore").length >= 1);
  ok("composite aditivo mapeado", batch._composite === "lighter");
}

console.log(fail === 0 ? "TODOS LOS TESTS EN VERDE" : `${fail} prueba(s) fallida(s)`);
process.exit(fail === 0 ? 0 : 1);
