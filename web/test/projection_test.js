// Tests de proyección y viewports — node web/test/projection_test.js
import { ExtendViewport, ScreenViewport } from "../js/gdx/Viewport.js";
import { Vector2 } from "../js/gdx/Vector2.js";
import { fitU } from "../js/gdx/fitU.js";
import { Gdx, Keys } from "../js/gdx/Gdx.js";

let fail = 0;
const ok = (name, cond) => {
  if (cond) console.log("  ok", name);
  else { console.error("FALLO:", name); fail++; }
};
const near = (a, b, eps = 1e-6) => Math.abs(a - b) < eps;

console.log("== fitU ==");
{
  ok("teléfono denso 1x", near(fitU(430, 760, 1), 1));
  ok("teléfono denso 2x", near(fitU(860, 1520, 2), 2));
  ok("tope superior 1.15", near(fitU(2000, 2000, 2), 2 * 1.15));
  ok("tope inferior 0.72", near(fitU(100, 100, 1), 0.72));
}

console.log("== ExtendViewport ==");
{
  const vp = new ExtendViewport(480, 800);
  vp.update(1080, 2400, true);
  ok("mundo 1080x2400: ancho 480", vp.worldWidth === 480);
  ok("mundo 1080x2400: alto ~1066", near(vp.worldHeight, 1066.667, 0.01));
  ok("escala 2.25", near(vp.scale, 2.25, 1e-9));
  // Inversa: centro de pantalla → posición de cámara
  vp.camera.position.set(100, 100);
  vp.camera.update();
  const c = vp.unproject(new Vector2(540, 1200));
  ok("centro → cámara", near(c.x, 100) && near(c.y, 100));
  // El punto y-arriba más alto (y=worldHeight) se projeta a y=0 device px
  const top = vp.unproject(new Vector2(540, 0));
  ok("unproject y-flip", near(top.y, 100 + 2400 / 2 / vp.scale, 1e-4));
  // Unproject de la esquina superior izquierda y-arriba
  const left = vp.unproject(new Vector2(0, 0));
  ok("esquina izquierda", near(left.x, 100 - 240, 1e-6));
}

console.log("== ExtendViewport ancho (landscape) ==");
{
  const vp = new ExtendViewport(480, 800);
  vp.update(2400, 1080, true);
  ok("mundo landscape: alto 800", vp.worldHeight === 800);
  ok("mundo landscape: ancho > 480", vp.worldWidth > 480);
  ok("escala ~1.35", near(vp.scale, 1080 / 800, 1e-9));
}

console.log("== ScreenViewport ==");
{
  const vp = new ScreenViewport();
  vp.update(1080, 2400, true);
  ok("1:1", vp.getWorldWidth() === 1080 && vp.getWorldHeight() === 2400);
  const p = vp.unproject(new Vector2(0, 0));
  ok("y-flip arriba", p.x === 0 && p.y === 2400);
}

console.log("== Gdx (mock canvas) ==");
{
  const listeners = {};
  const canvas = {
    width: 1080,
    height: 2400,
    style: {},
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 540, height: 1200 }),
    addEventListener: (type, fn) => { listeners[type] = fn; },
    setPointerCapture() {},
    releasePointerCapture() {},
    getContext: () => null,
  };
  const prevDpr = globalThis.window?.devicePixelRatio;
  globalThis.window = { devicePixelRatio: 2, addEventListener() {}, close() {} };
  Gdx.init(canvas, { dpr: 2 });
  ok("ancho canvas px", Gdx.graphics.getWidth() === 1080);
  ok("densidad = dpr", Gdx.graphics.getDensity() === 2);

  // Simular dos punteros
  listeners.pointerdown({ pointerId: 11, clientX: 100, clientY: 100, preventDefault() {} });
  listeners.pointerdown({ pointerId: 22, clientX: 200, clientY: 200, preventDefault() {} });
  ok("2 punteros", Gdx.input.isTouched(0) && Gdx.input.isTouched(1));
  ok("x/y en device px", Gdx.input.getX(0) === 200 && Gdx.input.getY(0) === 200);
  ok("justTouched=true en el frame", Gdx.input.justTouched(0) && Gdx.input.justTouched(1));
  Gdx.finishFrame();
  ok("justTouched=false tras finishFrame", !Gdx.input.justTouched(0));
  listeners.pointerup({ pointerId: 11, preventDefault() {} });
  ok("slot liberado", !Gdx.input.isTouched(0) && Gdx.input.isTouched(1));
  Gdx.tick(16.7);
  ok("deltaTime", Gdx.graphics.deltaTime > 0);
  if (prevDpr === undefined) delete globalThis.window;
  else globalThis.window.devicePixelRatio = prevDpr;
}

console.log(fail === 0 ? "TODOS LOS TESTS EN VERDE" : `${fail} prueba(s) fallida(s)`);
process.exit(fail === 0 ? 0 : 1);
