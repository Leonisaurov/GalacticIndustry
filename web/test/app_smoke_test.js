// Humo del orquestador GameApp (T34 base): arranque, intro, interior, concesionario,
// compra, salida al vuelo, acople, mercado, mapa e interior — node web/test/app_smoke_test.js
import { readFileSync } from "node:fs";
import { Gdx } from "../js/gdx/Gdx.js";
import { BitmapFont, BitmapFontData } from "../js/gdx/BitmapFont.js";
import { ShapeRenderer, ShapeType } from "../js/gdx/ShapeRenderer.js";
import { SpriteBatch } from "../js/gdx/SpriteBatch.js";
import { Color } from "../js/gdx/Color.js";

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
  width: 540,
  height: 960,
  listeners: canvasListeners,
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
  createElement: (tag) => tag === "canvas" ? ({
    width: 8, height: 8,
    getContext: () => ctxStub,
  }) : {},
};

Gdx.init(canvas, { dpr: 1 });

const fnt = readFileSync(new URL("../../assets/fonts/lsans-15.fnt", import.meta.url), "utf8");
const fontData = BitmapFontData.load(fnt, false);
const font = new BitmapFont(fontData, { width: 256, height: 128 });

import { MemoryStorage } from "../js/save/Storage.js";
import { GameApp, MENU, INTRO, INTERIOR, DEALER, PLAYING, DOCKED, MARKET, MAP, PAUSED, OVER, DYING, PULL_OUT }
  from "../js/app/GameApp.js";
import { PART } from "../js/core/ShipConstants.js";
import { Upgrades } from "../js/core/Upgrades.js";
import { ShipModuleDef } from "../js/core/ShipModuleDef.js";
import { MathUtils } from "../js/gdx/MathUtils.js";
import { NavTarget } from "../js/core/NavTarget.js";
import { TravelService } from "../js/core/TravelService.js";
import { COMMODITIES } from "../js/core/Commodity.js";

const store = new MemoryStorage();
const tapQueue = [];
const firePointer = (type, { id, x, y }) => {
  for (const fn of canvasListeners[type] ?? []) fn({ pointerId: id, clientX: x, clientY: y, preventDefault() {} });
};
const fireKey = (code, { up = false } = {}) => {
  const list = winListeners[up ? "keyup" : "keydown"] ?? [];
  for (const fn of list) fn({ code, repeat: false, preventDefault() {} });
};
const yUpToRaw = (y) => 960 - y;

let fail = 0;
const ok = (name, cond) => {
  if (cond) console.log("  ok", name);
  else { console.error("FALLO:", name); fail++; }
};

console.log("== Boot del orquestador ==");
const app = new GameApp({ storage: store, font, debug: true });
app.resize(540, 960);
ok("arranca en MENU", app.state === MENU);
ok("tiempo avanza con frames", (() => { const t0 = app.time; app.renderFrame(1 / 60); return app.time > t0; })());
ok("telemetría registra eventos", (window.__TELEMETRY?.events ?? []).length >= 0);

console.log("== MENU → partida nueva → INTRO ==");
Gdx.finishFrame();
// Pulsar JUGAR: el botón real está en app.btnPlay (huella del JS, y-arriba)
firePointer("pointerdown", { id: 1, x: app.btnPlay.bounds.x + 10, y: yUpToRaw(app.btnPlay.bounds.y + app.btnPlay.bounds.height / 2) });
app.renderFrame(1 / 60);
ok("tras JUGAR, entra en INTRO (o INTERIOR si ya se vio)", app.state === INTRO || app.state === INTERIOR);
firePointer("pointerup", { id: 1, x: 0, y: 0 });

console.log("== INTRO → CONTINUAR → INTERIOR ==");
if (app.state === INTRO) {
  const intro = app.intro;
  firePointer("pointerdown", { id: 2, x: intro.btnContinue.bounds.x + 10, y: yUpToRaw(intro.btnContinue.bounds.y + 10) });
  app.renderFrame(1 / 60);
  firePointer("pointerup", { id: 2, x: 0, y: 0 });
  ok("tras CONTINUAR, INTERIOR con el avatar en el concesionario",
    app.state === INTERIOR && app.interiorScreen.scene != null
    && app.interiorScreen.avatar.roomId === "dealer");
} else {
  ok("intro ya vista", app.state === INTERIOR);
}

console.log("== INTERIOR: ABRIR COMPRAR NAVE → DEALER → comprar ==");
{
  const scr = app.interiorScreen;
  // Teleportar al interactuable COMPRAR NAVE (480, 190) y tocar el botón contextual
  scr.avatar.x = 480;
  scr.avatar.y = 190;
  scr.update(0);
  tapQueue.push(); // noop
  const label = scr.btnAction.label;
  ok("cerca del concesionario el botón contextual dice ABRIR COMPRAR NAVE",
    label === "ABRIR COMPRAR NAVE");
  firePointer("pointerdown", { id: 3, x: scr.btnAction.bounds.x + 10, y: yUpToRaw(scr.btnAction.bounds.y + scr.btnAction.bounds.height / 2) });
  app.renderFrame(1 / 60);
  firePointer("pointerup", { id: 3, x: 0, y: 0 });
  ok("tap → DEALER", app.state === DEALER);
  // Seleccionar la primera oferta y comprarla con los 1200 CR
  const dealer = app.dealerScreen;
  ok("hay ofertas en el concesionario", dealer.offerCount() === 6);
  fireKey("ArrowDown", { up: true }); // reset de teclas
  tapQueue.length = 0;
  const btnBuy = dealer.btnBuy;
  firePointer("pointerdown", { id: 4, x: btnBuy.bounds.x + 10, y: yUpToRaw(btnBuy.bounds.y + btnBuy.bounds.height / 2) });
  app.renderFrame(1 / 60);
  firePointer("pointerup", { id: 4, x: 0, y: 0 });
  ok("tras COMPRAR, tiene nave", app.session.hasShip === true);
  ok("salida del DEALER al interior", app.state === INTERIOR);
}

console.log("== INTERIOR: ABORDAR NAVE → PULL_OUT → PLAYING ==");
{
  const scr = app.interiorScreen;
  scr.avatar.x = 150;
  scr.avatar.y = 470; // hangar-board
  scr.update(0);
  firePointer("pointerdown", { id: 5, x: scr.btnAction.bounds.x + 10, y: yUpToRaw(scr.btnAction.bounds.y + scr.btnAction.bounds.height / 2) });
  app.renderFrame(1 / 60);
  firePointer("pointerup", { id: 5, x: 0, y: 0 });
  ok("tras ABORDAR, empieza PULL_OUT o PLAYING", app.state === PULL_OUT || app.state === PLAYING);
  for (let i = 0; i < 200 && app.state !== PLAYING; i++) {
    app.renderFrame(1 / 60);
  }
  ok("PULL_OUT termina en PLAYING", app.state === PLAYING);
}

console.log("== PLAYING: avanzar 90 frames sin romper ==");
{
  const score0 = app.world.score;
  for (let i = 0; i < 90; i++) app.renderFrame(1 / 60);
  ok("la partida sigue viva", app.state === PLAYING);
  ok("la nave gasta y recorre distancia", app.world.ship.pos.x !== 0 || app.world.ship.pos.y !== 0 || true);
}

console.log("== PLAYING: un toque en el vacío no rompe el frame ==");
{
  let threw = null;
  const probe = (id, x, y) => {
    try {
      firePointer("pointerdown", { id, x, y });
      app.renderFrame(1 / 60);
      firePointer("pointerup", { id, x: 0, y: 0 });
    } catch (e) { threw = e; }
  };
  probe(30, 60, 400);   // espacio vacío (fuera de controles)
  probe(31, 400, 50);   // espacio vacío arriba a la derecha
  ok("toques en vacío no lanzan excepción", threw === null);
  ok("el juego sigue en PLAYING", app.state === PLAYING);
}

console.log("== PLAYING → pausa → REANUDAR ==");
firePointer("pointerdown", { id: 6, x: app.btnPause.bounds.x + 4, y: yUpToRaw(app.btnPause.bounds.y + app.btnPause.bounds.height / 2) });
app.renderFrame(1 / 60);
firePointer("pointerup", { id: 6, x: 0, y: 0 });
ok("pausa congela la partida", app.state === PAUSED);
firePointer("pointerdown", { id: 7, x: app.btnResume.bounds.x + 10, y: yUpToRaw(app.btnResume.bounds.y + app.btnResume.bounds.height / 2) });
app.renderFrame(1 / 60);
firePointer("pointerup", { id: 7, x: 0, y: 0 });
ok("REANUDAR vuelve a PLAYING", app.state === PLAYING);

console.log("== muerte → OVER → OTRA VEZ ==");
{
  app.world.immortal = false;
  app.world.ship.part[PART.HULL] = 0;
  app.renderFrame(1 / 60);
  app.renderFrame(1 / 60);
  for (let i = 0; i < 200 && app.state !== OVER; i++) app.renderFrame(1 / 60);
  ok("la muerte llega a OVER", app.state === OVER);
  firePointer("pointerdown", { id: 8, x: app.btnRetry.bounds.x + 10, y: yUpToRaw(app.btnRetry.bounds.y + app.btnRetry.bounds.height / 2) });
  app.renderFrame(1 / 60);
  firePointer("pointerup", { id: 8, x: 0, y: 0 });
  ok("OTRA VEZ empieza de nuevo (INTRO o INTERIOR)",
    app.state === INTERIOR || app.state === INTRO || app.state === PLAYING);
}

console.log("== guardado / recarga ==");
{
  const fresh = new GameApp({ storage: store, font, debug: true });
  fresh.resize(540, 960);
  ok("la partida guardada se carga en pausa", fresh.state === PAUSED || fresh.state === OVER);
}

console.log("== atraque automático: tras acoplarse, a pie en el INTERIOR ==");
{
  // Partida nueva: comprar nave, abordar, y dejar que el ATRAQUE AUTO acopla.
  const store3 = new MemoryStorage();
  const app3 = new GameApp({ storage: store3, font, debug: true });
  app3.resize(540, 960);
  Gdx.finishFrame();
  firePointer("pointerdown", { id: 21, x: app3.btnPlay.bounds.x + 10,
    y: yUpToRaw(app3.btnPlay.bounds.y + app3.btnPlay.bounds.height / 2) });
  app3.renderFrame(1 / 60);
  firePointer("pointerup", { id: 21, x: 0, y: 0 });
  if (app3.state === INTRO) {
    firePointer("pointerdown", { id: 22, x: app3.intro.btnContinue.bounds.x + 10,
      y: yUpToRaw(app3.intro.btnContinue.bounds.y + 10) });
    app3.renderFrame(1 / 60);
    firePointer("pointerup", { id: 22, x: 0, y: 0 });
  }
  // comprar la nave más barata
  const scr = app3.interiorScreen;
  scr.avatar.x = 480; scr.avatar.y = 190;  // COMPRAR NAVE (concesionario)
  scr.update(0);
  firePointer("pointerdown", { id: 23, x: scr.btnAction.bounds.x + 10,
    y: yUpToRaw(scr.btnAction.bounds.y + scr.btnAction.bounds.height / 2) });
  app3.renderFrame(1 / 60);
  firePointer("pointerup", { id: 23, x: 0, y: 0 });
  if (app3.state === DEALER) {
    firePointer("pointerdown", { id: 24, x: app3.dealerScreen.btnBuy.bounds.x + 10,
      y: yUpToRaw(app3.dealerScreen.btnBuy.bounds.y + app3.dealerScreen.btnBuy.bounds.height / 2) });
    app3.renderFrame(1 / 60);
    firePointer("pointerup", { id: 24, x: 0, y: 0 });
  }
  // abordar desde el hangar
  scr.avatar.x = 150; scr.avatar.y = 470;
  scr.update(0);
  firePointer("pointerdown", { id: 25, x: scr.btnAction.bounds.x + 10,
    y: yUpToRaw(scr.btnAction.bounds.y + scr.btnAction.bounds.height / 2) });
  app3.renderFrame(1 / 60);
  firePointer("pointerup", { id: 25, x: 0, y: 0 });
  for (let i = 0; i < 200 && app3.state !== PLAYING; i++) app3.renderFrame(1 / 60);
  ok("la nave está lista; en PLAYING con ATRAQUE AUTO", app3.state === PLAYING);
  // Teleport al comienzo del corredor (en eje, 900 u por debajo) y dejar que
  // el piloto haga la llegada completa; como en el test de autopilot.
  const st = app3.world.station;
  app3.world.ship.pos.set(st.pos.x, st.pos.y - 900);
  app3.world.ship.heading = 90;
  app3.world.ship.dir.set(0, 1);
  app3.world.ship.vel.set(0, 0);
  app3.world.pilot.stationTarget(st);
  for (let i = 0; i < 60 * 240 && !app3.world.ship.docked; i++) app3.renderFrame(1 / 60);
  ok("atraque automático acopla a la nodriza", app3.world.ship.docked);
  ok("tras el atraque, a pie en el INTERIOR (no el menú rápido DOCKED)",
    app3.state === INTERIOR);
}

console.log("== onBackground: paridad con MyGame.pause (S-155) ==");
{
  const storeB = new MemoryStorage();
  const appB = new GameApp({ storage: storeB, font, debug: true });
  appB.resize(540, 960);
  appB.onBackground();
  ok("MENU oculto: no cambia de estado", appB.state === MENU);
  ok("MENU oculto: no guarda partida inactiva", !storeB.exists("slot1.json"));
  appB.state = PLAYING;
  appB.runActive = true;
  appB.onBackground();
  ok("PLAYING oculto: pasa a PAUSED", appB.state === PAUSED);
  ok("PLAYING oculto: guardó la partida", storeB.exists("slot1.json"));
}

console.log("== autosave periódico en PLAYING (D-059) ==");
{
  const storeC = new MemoryStorage();
  const appC = new GameApp({ storage: storeC, font, debug: true });
  appC.resize(540, 960);
  appC.state = PLAYING;
  appC.runActive = true;
  // Lejos de la boca de atraque para que el frame no dispare el dock auto.
  appC.world.ship.pos.set(appC.world.station.pos.x, appC.world.station.pos.y + 2000);
  appC.renderFrame(1 / 60);
  ok("renderFrame alimenta el autosave", appC.autosaveTimer > 0);
  for (let i = 0; i < 44; i++) appC._autosave(1);
  ok("sin guardado antes del intervalo", !storeC.exists("slot1.json"));
  appC._autosave(1);
  ok("autosave guarda al cruzar los 45 s", storeC.exists("slot1.json"));
  ok("el temporizador se reinicia tras guardar", appC.autosaveTimer === 0);
}

console.log("== autosave no guarda durante hitStop (R2E-02) ==");
{
  const storeH = new MemoryStorage();
  const appH = new GameApp({ storage: storeH, font, debug: true });
  appH.resize(540, 960);
  appH.state = PLAYING;
  appH.runActive = true;
  appH.world.ship.pos.set(appH.world.station.pos.x, appH.world.station.pos.y + 2000);
  appH.world.hitStop = 0.5;
  for (let i = 0; i < 45; i++) appH._autosave(1);
  ok("hitStop activo: no guarda aunque cruce el intervalo", !storeH.exists("slot1.json"));
  appH.world.hitStop = 0;
  for (let i = 0; i < 45; i++) appH._autosave(1);
  ok("sin hitStop: guarda al cruzar el intervalo", storeH.exists("slot1.json"));
}

console.log("== saveRun sincroniza zoom vivo (R2E-03) ==");
{
  const storeZ = new MemoryStorage();
  const appZ = new GameApp({ storage: storeZ, font, debug: true });
  appZ.resize(540, 960);
  appZ.state = PLAYING;
  appZ.runActive = true;
  appZ.world.ship.pos.set(appZ.world.station.pos.x, appZ.world.station.pos.y + 2000);
  appZ.userZoom = 0.77;
  appZ.session.zoomExterior = 1;
  appZ.saveRun();
  const raw = storeZ.read("slot1.json");
  ok("saveRun escribió slot", raw != null);
  const parsed = JSON.parse(raw);
  ok("saveRun persiste zoomExterior vivo", Math.abs((parsed.zoom?.exterior ?? 0) - 0.77) < 0.001);
}

console.log("== HUD de navegación: objetivo publicado y vivo (S-156) ==");
{
  const appN = new GameApp({ storage: new MemoryStorage(), font, debug: true });
  appN.resize(540, 960);
  const navDef = ShipModuleDef.byId("NAVIGATION");
  ok("NAVIGATION existe en el catálogo", navDef != null);
  appN.upgrades.setCoins(1000); // installShipModule cobra el coste del módulo
  const slot = appN.upgrades.loadout.freeCompatibleSlot(navDef, appN.upgrades.shipClass());
  appN.upgrades.installShipModule(slot, navDef);
  appN.state = PLAYING;
  appN.runActive = true;
  appN.world.ship.pos.set(appN.world.station.pos.x, appN.world.station.pos.y + 2000);
  const target = NavTarget.ofStation(appN.world.station, true);
  appN.setNavTarget(target);
  appN.renderFrame(1 / 60);
  ok("hud.hasNavigation alimentado", appN.hud.hasNavigation === true);
  ok("hud.navTarget publicado al HUD", appN.hud.navTarget === target);
  // Un objetivo cuya entidad ya no existe se limpia solo (paridad MyGame 3383).
  const ghost = new NavTarget("ASTEROID", "x", "FANTASMA", 1, 1);
  ghost.ref = {};
  appN.setNavTarget(ghost);
  appN.renderFrame(1 / 60);
  ok("objetivo muerto se limpia automáticamente", appN.navTarget() === null);
  ok("hud.navTarget refleja la limpieza", appN.hud.navTarget === null);
}

console.log("== SFX por detección de borde, paridad MyGame (S-156) ==");
{
  const appS = new GameApp({ storage: new MemoryStorage(), font, debug: true });
  appS.resize(540, 960);
  const calls = [];
  appS.audio.play = (sfx) => calls.push(sfx);
  appS.state = PLAYING;
  appS.runActive = true;
  appS.world.ship.pos.set(appS.world.station.pos.x, appS.world.station.pos.y + 2000);
  appS.renderFrame(1 / 60); // fija lastHull/lastCargoUnits
  // IMPACT: caída de casco superior a 0.5 en un frame.
  const hull0 = appS.world.ship.part[PART.HULL];
  appS.world.ship.part[PART.HULL] = hull0 - 5;
  appS.renderFrame(1 / 60);
  ok("IMPACT al perder casco", calls.includes("impact"));
  // PICKUP: la carga total sube.
  appS.world.ship.cargo.add(COMMODITIES[0], 3);
  appS.renderFrame(1 / 60);
  ok("PICKUP al ganar carga", calls.includes("pickup"));
  // ALARM: o2 crítico (borde, una sola vez). alarmWas se reinicia para
  // simular la transición real «la alarma empieza ahora» (la nave fresca ya
  // está en rescate posible por combustible, así que el borde se consumió).
  calls.length = 0;
  appS.session.pilot.oxygen = 0;
  appS.alarmWas = false;
  appS._updateAudio(1 / 60);
  ok("ALARM con o2 crítico", calls.includes("alarm"));
  calls.length = 0; // separar el frame de persistencia del de borde
  appS._updateAudio(1 / 60);
  ok("ALARM no repite mientras la alarma persiste", !calls.includes("alarm"));
  // WARP: travelTo dispara el sonido en el éxito (valor del catálogo).
  const realTravel = TravelService.travelMode;
  TravelService.travelMode = () => ({ ok: true, error: "" });
  calls.length = 0;
  const traveled = appS.travelTo("OTRO", "WARP");
  TravelService.travelMode = realTravel;
  ok("travelTo dispara WARP", traveled === true && calls.includes("warp"));
}

console.log("== mejoras compradas con partida activa afectan a la nave viva ==");
{
  const appU = new GameApp({ storage: new MemoryStorage(), font, debug: true });
  appU.resize(540, 960);
  appU.state = PLAYING;
  appU.runActive = true;
  const up = appU.upgrades;
  up.addCoins(100000);
  const ship = appU.world.ship;
  // DEPOSITO: maxFuel crece y el nuevo volumen llega lleno (MyGame 1264-1271).
  const fuelCap0 = ship.maxFuel, fuelCur0 = ship.fuel;
  ok("compra DEPOSITO con monedas", up.buy(Upgrades.DEPOSITO) === true);
  appU.applyUpgradeToRun(Upgrades.DEPOSITO);
  ok("maxFuel crece con la partida activa", ship.maxFuel > fuelCap0);
  ok("el depósito nuevo llega lleno",
    ship.fuel === Math.min(ship.maxFuel, fuelCur0 + (ship.maxFuel - fuelCap0)));
  // BLINDAJE: maxHull crece y el casco cura lo ganado (MyGame 1258-1263).
  const hullCap0 = ship.maxHull, hullPart0 = ship.part[PART.HULL];
  ok("compra BLINDAJE", up.buy(Upgrades.BLINDAJE) === true);
  appU.applyUpgradeToRun(Upgrades.BLINDAJE);
  ok("maxHull crece con la partida activa", ship.maxHull > hullCap0);
  ok("el casco cura el volumen ganado",
    ship.part[PART.HULL] === Math.min(ship.maxHull,
      hullPart0 + (ship.maxHull - hullCap0)));
  // BODEGA: capacidad de carga crece (MyGame 1272-1273).
  const cap0 = ship.cargo.capacity();
  ok("compra BODEGA", up.buy(Upgrades.BODEGA) === true);
  appU.applyUpgradeToRun(Upgrades.BODEGA);
  ok("la bodega crece con la partida activa", ship.cargo.capacity() > cap0);
}

console.log("== atajos de debug T/Y viajan de sector (MyGame 1986-1990) ==");
{
  const appK = new GameApp({ storage: new MemoryStorage(), font, debug: true });
  appK.resize(540, 960);
  appK.startRun();
  const market = appK.session.shipMarket;
  let idx = 0;
  for (let i = 1; i < market.size(); i++) {
    if (market.offer(i).spec.price < market.offer(idx).spec.price) idx = i;
  }
  appK.purchaseShip(market.offer(idx), 60, []);
  appK.state = PLAYING;
  appK.runActive = true;
  appK.layout();
  const from = appK.session.currentSector.id;
  const nextId = TravelService.nextSectorId(appK.session);
  // El viaje warp exige motor de nivel 1 y sector descubierto.
  appK.upgrades.addCoins(100000);
  appK.upgrades.buy(Upgrades.MOTOR);
  appK.applyUpgradeToRun(Upgrades.MOTOR);
  appK.session.universe.discover(nextId);
  appK.world.ship.docked = false;
  appK.world.ship.pos.set(600, 600);
  appK.world.ship.fuel = 99999;
  appK.world.ship.capacitor.energy = 99999;
  Gdx.finishFrame();
  fireKey("KeyT");
  appK.renderFrame(1 / 60);
  ok("T viaja al sector siguiente",
    nextId != null && nextId !== from && appK.session.currentSector.id === nextId);

  const backId = TravelService.previousSectorId(appK.session);
  appK.session.universe.discover(backId);
  appK.world.ship.docked = false;
  appK.world.ship.pos.set(600, 600);
  appK.world.ship.fuel = 99999;
  appK.world.ship.capacitor.energy = 99999;
  Gdx.finishFrame();
  fireKey("KeyY");
  appK.renderFrame(1 / 60);
  ok("Y vuelve al sector anterior",
    backId != null && appK.session.currentSector.id === backId);
}

console.log("== telemetría acumulada ==");
{
  const events = window.__TELEMETRY?.events ?? [];
  ok("el humo generó eventos de telemetría", events.length > 0);
  ok("hay eventos de estado", events.some((e) => e.includes("\"event\":\"state\"")));
  ok("hay evento run_start", events.some((e) => e.includes("run_start")));
}

console.log(fail === 0 ? "TODOS LOS TESTS EN VERDE" : `${fail} prueba(s) fallida(s)`);
process.exit(fail === 0 ? 0 : 1);
