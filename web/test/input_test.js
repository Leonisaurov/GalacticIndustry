// Tests de entrada (T29): puntero multitáctil (5 slots), joystick, slider del
// acelerador, tapped/held, teclado y zona de debug — node web/test/input_test.js
import { Gdx, Keys } from "../js/gdx/Gdx.js";
import { Rectangle } from "../js/gdx/Rectangle.js";
import { Button } from "../js/ui/Button.js";
import { GameInput } from "../js/input/GameInput.js";

let fail = 0;
const ok = (name, cond) => {
  if (cond) console.log("  ok", name);
  else { console.error("FALLO:", name); fail++; }
};

// ---------- mock del entorno: canvas con Pointer Events + ventana para teclado ----------
const ctxStub = {
  setTransform() {}, save() {}, restore() {},
  globalCompositeOperation: "source-over", globalAlpha: 1,
  fillStyle: "", strokeStyle: "",
  beginPath() {}, rect() {}, fill() {}, fillRect() {},
};
const canvasListeners = {};
const canvas = {
  width: 540,
  height: 960,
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
globalThis.document = { createElement: () => ({ width: 8, height: 8, getContext: () => ctxStub }) };

Gdx.init(canvas, { dpr: 1 });

const firePointer = (type, { id, x, y }) => {
  for (const fn of canvasListeners[type] ?? []) {
    fn({ pointerId: id, clientX: x, clientY: y, preventDefault() {} });
  }
};
const fireKey = (code, { repeat = false, up = false } = {}) => {
  const list = winListeners[up ? "keyup" : "keydown"] ?? [];
  for (const fn of list) fn({ code, repeat, preventDefault() {} });
};
/** y-arriba (convención del HUD) → y-abajo de Pointer Events. */
const yUp = (y) => 960 - y;
const finishFrame = () => Gdx.finishFrame();

console.log("== Layout y zonas ==");
const gi = new GameInput(false);
gi.layout(540, 960, 1.3, { x: 440, y: 30, width: 60, height: 200 });
ok("joystick en la zona inferior", gi.joyCy < 200 && gi.joyCx < 300);
ok("radio del joystick limitado por alto/ancho", gi.joyR <= 91 && gi.joyR > 0);
ok("zona de slider cubre el botón + margen",
  Math.abs(gi.sliderZone.x - (440 - 23.4)) < 0.001 && gi.sliderZone.y < 30);

const btnThumb = new Button("THRUST", 440, 30, 60, 200);
ok("huella del acelerador en y-arriba", btnThumb.bounds.x === 440 && btnThumb.bounds.y === 30);

console.log("== Puntero multitéctil: slots ==");
firePointer("pointerdown", { id: 11, x: 200, y: yUp(480) });
firePointer("pointerdown", { id: 22, x: 300, y: yUp(480) });
const [s0, s1] = [0, 1];
ok("dos dedos activos en slots distintos", Gdx.input.isTouched(s0) && Gdx.input.isTouched(s1));
ok("justTouched detecta el toque nuevo", Gdx.input.justTouched());
ok("isTouched devuelve coordenadas", Gdx.input.getX(0) === 200 && Gdx.input.getY(0) === yUp(480));
// Un sexto dedo no tiene slot
for (let i = 3; i <= 7; i++) firePointer("pointerdown", { id: 100 + i, x: 10 * i, y: yUp(100) });
const sixDown = [0, 1, 2, 3, 4].map((i) => Gdx.input.isTouched(i));
ok("no se desbordan los 5 slots", sixDown.filter(Boolean).length === 5);
firePointer("pointerup", { id: 11, x: 200, y: yUp(480) });
ok("al soltar, el slot se libera", !Gdx.input.isTouched(0));
// reordenar: nuevos dedos reciben los slots libres
firePointer("pointerdown", { id: 33, x: 250, y: yUp(500) });
ok("un dedo nuevo reutiliza el slot libre", Gdx.input.isTouched(0) && Gdx.input.getX(0) === 250);
// Soltar todos los dedos: los escenarios siguientes empiezan con slots libres
for (const id of [22, 103, 104, 105, 33]) {
  firePointer("pointerup", { id, x: 0, y: 0 });
}

console.log("== wasDown y tapped/held ==");
finishFrame();
gi.updateTouchState();
const tapButton = new Button("OK", 400, 30, 100, 44);
firePointer("pointerdown", { id: 44, x: 450, y: yUp(52) });
ok("pulsación nueva sobre el botón: tapped true", gi.tapped(tapButton));
gi.updateTouchState();
finishFrame();
ok("pulsación mantenida: tapped false pero held true", !gi.tapped(tapButton) && gi.held(tapButton));
gi.updateTouchState();
firePointer("pointerup", { id: 44, x: 450, y: yUp(52) });
finishFrame();
gi.updateTouchState();
firePointer("pointerdown", { id: 55, x: 450, y: yUp(-100) });
ok("toque fuera del botón: tapped false", !gi.tapped(tapButton));
firePointer("pointerup", { id: 55, x: 450, y: yUp(-100) });
finishFrame();
gi.updateTouchState();

console.log("== Joystick: adquisición y anclado ==");
finishFrame();
gi.resetControls();
// Toque fresco dentro del círculo del joystick
firePointer("pointerdown", { id: 66, x: gi.joyCx + 10, y: yUp(gi.joyCy + 10) });
gi.updateJoystick();
ok("el joystick se ancla al puntero correcto", gi.joyPointer === 0);
// Mover el dedo lejos: el knob se clampa al radio
firePointer("pointermove", { id: 66, x: gi.joyCx + gi.joyR * 4, y: yUp(gi.joyCy + gi.joyR * 4) });
gi.updateJoystick();
const len = Math.hypot(gi.knobX, gi.knobY);
ok("el knob se clampa al radio", Math.abs(len - gi.joyR) < 0.001);
ok("joyAiming por encima del 20%", gi.joyAiming);
ok("ángulo del knob coherente", gi.joyAimDeg > 0);
// Un segundo dedo dentro del círculo NO roba el joystick
firePointer("pointerdown", { id: 77, x: gi.joyCx, y: yUp(gi.joyCy) });
gi.updateJoystick();
ok("el joystick no salta a otro puntero", gi.joyPointer === 0);
// Soltar el puntero del joystick: se libera (y el dedo 2, aún abajo, no lo reclama)
firePointer("pointerup", { id: 66, x: gi.joyCx, y: yUp(gi.joyCy) });
gi.updateTouchState();
finishFrame();
gi.updateJoystick();
ok("al soltar, el joystick se libera", gi.joyPointer === -1);
firePointer("pointerup", { id: 77, x: gi.joyCx, y: yUp(gi.joyCy) });

console.log("== Slider del acelerador: sigue y persiste ==");
finishFrame();
gi.resetControls();
gi.updateTouchState();
const midSliderYUp = gi.thrustBounds.y + gi.thrustBounds.height * 0.5;
firePointer("pointerdown", { id: 88, x: 465, y: yUp(midSliderYUp) });
gi.updateSlider();
ok("slider adquirido al tocar la zona del acelerador", gi.sliderPointer === 0);
ok("el slider sigue al dedo (nivel 0.5)", Math.abs(gi.thrustLevel - 0.5) < 0.05);
// Mover hacia arriba → nivel completo
firePointer("pointermove", { id: 88, x: 465, y: yUp(gi.thrustBounds.y + gi.thrustBounds.height) });
gi.updateSlider();
ok("slider arriba = nivel 1", Math.abs(gi.thrustLevel - 1) < 0.02);
// Soltar conserva el nivel
firePointer("pointerup", { id: 88, x: 465, y: yUp(gi.thrustBounds.y + gi.thrustBounds.height) });
gi.updateSlider();
ok("al soltar, el nivel se conserva", Math.abs(gi.thrustLevel - 1) < 0.02);
ok("el slider no bloquea el joystick", gi.joyPointer === -1);

console.log("== Un toque al joystick no dispara el slider ==");
finishFrame();
gi.resetControls();
gi.updateTouchState();
firePointer("pointerdown", { id: 99, x: gi.joyCx, y: yUp(gi.joyCy) });
gi.updateJoystick();
gi.updateSlider();
ok("el joystick es el que se imanta", gi.joyPointer === 0 && gi.sliderPointer === -1);
firePointer("pointerup", { id: 99, x: gi.joyCx, y: yUp(gi.joyCy) });

console.log("== handleTaps: toques nuevos fuera de controles ==");
finishFrame();
gi.resetControls();
gi.updateTouchState();
const controls = [];
const onControl = (i) => controls.includes(i);
const p = null;
const worldPoint = (i) => ({ x: 0, y: 0 });
controls.push(2);
const before = [];
// Simular 3 punteros: 0 joystick, 1 fuera, 2 control
firePointer("pointerdown", { id: 101, x: gi.joyCx, y: yUp(gi.joyCy) });
firePointer("pointerdown", { id: 102, x: 500, y: yUp(600) });
firePointer("pointerdown", { id: 103, x: 533, y: yUp(430) });
gi.updateJoystick();
ok("puntero 2 marcado como control y no genera disparo libre",
  gi.handleTaps(onControl, worldPoint, () => false) === true
  && gi.handleTaps(onControl, worldPoint, () => false) === true);
firePointer("pointerup", { id: 101, x: 0, y: 0 });
firePointer("pointerup", { id: 102, x: 0, y: 0 });
firePointer("pointerup", { id: 103, x: 0, y: 0 });

console.log("== Teclado: flechas/espacio y Escape = atrás ==");
fireKey("ArrowLeft");
ok("LEFT activa giro izquierda", gi.keys().turnLeft && !gi.keys().turnRight);
fireKey("ArrowRight", { up: true });
fireKey("ArrowLeft", { up: true });
fireKey("ArrowRight");
ok("RIGHT activa giro derecha", gi.keys().turnRight);
fireKey("ArrowRight", { up: true });
fireKey("ArrowUp");
ok("UP acelera", gi.keys().thrust && gi.throttle() === 1);
fireKey("ArrowUp", { up: true });
fireKey("Space");
ok("ESPACIO dispara", gi.keys().fire);
fireKey("Space", { up: true });
finishFrame();
fireKey("Escape");
ok("Escape solicita atrás (1 frame)", gi.backRequested());
finishFrame();
ok("y se consume al limpiar el frame", !gi.backRequested());
// Escape mapea también a BACK
fireKey("Escape", { up: true });
fireKey("Escape");
ok("BACK de Android activo en el mismo frame que Escape",
  Gdx.input.isKeyJustPressed(Keys.BACK) && Gdx.input.isKeyJustPressed(Keys.ESCAPE));
finishFrame();

console.log("== T/Y solo con flag de debug ==");
ok("sin debug: T/Y ignoradas", gi.debugWarp() === null);
fireKey("KeyT");
ok("sin debug: T nunca viaja", gi.debugWarp() === null);
finishFrame();
fireKey("KeyY");
ok("sin debug: Y nunca viaja", gi.debugWarp() === null);
finishFrame();
const giDebug = new GameInput(true);
fireKey("KeyT");
ok("con debug: T → sector siguiente", giDebug.debugWarp() === "next");
finishFrame();
fireKey("KeyY");
ok("con debug: Y → sector anterior", giDebug.debugWarp() === "prev");
finishFrame();

console.log("== blur de ventana: teclas soltadas (S-157) ==");
fireKey("ArrowUp");
finishFrame();
ok("tecla pulsada antes del blur", Gdx.input.isKeyPressed(Keys.UP));
for (const fn of winListeners["blur"] ?? []) fn({});
ok("blur limpia las teclas mantenidas", !Gdx.input.isKeyPressed(Keys.UP));
ok("blur limpia las teclas de 'just pressed'", !Gdx.input.isKeyJustPressed(Keys.UP));
finishFrame();

console.log(fail === 0 ? "TODOS LOS TESTS EN VERDE" : `${fail} prueba(s) fallida(s)`);
process.exit(fail === 0 ? 0 : 1);
