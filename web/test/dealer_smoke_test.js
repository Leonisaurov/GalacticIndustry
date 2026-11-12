// Smoke de equipamiento y concesionario (T26) — node web/test/dealer_smoke_test.js
import { readFileSync } from "node:fs";
import { Gdx } from "../js/gdx/Gdx.js";
import { ShapeRenderer, ShapeType } from "../js/gdx/ShapeRenderer.js";
import { SpriteBatch } from "../js/gdx/SpriteBatch.js";
import { BitmapFont, BitmapFontData } from "../js/gdx/BitmapFont.js";
import { GlyphLayout } from "../js/gdx/GlyphLayout.js";
import { UiKit } from "../js/ui/UiKit.js";
import { VisualsArt } from "../js/render/Visuals.js";
import { SpaceBackground } from "../js/render/SpaceBackground.js";
import { EquipmentScreen } from "../js/screens/EquipmentScreen.js";
import { ShipDealerScreen } from "../js/screens/ShipDealerScreen.js";
import { Upgrades } from "../js/core/Upgrades.js";
import { GameSession } from "../js/core/GameSession.js";
import { ShipModuleDef, SHIP_MODULE } from "../js/core/ShipModuleDef.js";
import { ShipSlotDef } from "../js/core/ShipSlotDef.js";
import { ShipClassDef } from "../js/core/ShipClassDef.js";
import { MODULE_SLOTS } from "../js/core/ShipLoadout.js";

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

const tapQueue = [];
const inputState = { justTouchedFlag: false, touches: [false, false, false, false, false], xs: [0, 0, 0, 0, 0], ys: [0, 0, 0, 0, 0] };
const screenInput = {
  justTouched: () => { const t = inputState.justTouchedFlag; inputState.justTouchedFlag = false; return t; },
  isTouched: (i) => inputState.touches[i],
  getX: (i = 0) => inputState.xs[i],
  getY: (i = 0) => inputState.ys[i],
};
const makeGame = (up, session) => ({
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
  space,
  events: [],
  closeEquipment() { this.events.push("closeEquipment"); },
  closeShipDealer() { this.events.push("closeShipDealer"); },
  shipModuleSlot: (def) => up.loadout.slotOf(def.id),
  freeShipModuleSlot: (def) => {
    for (let slot = 0; slot < MODULE_SLOTS; slot++) {
      const slotDef = ShipSlotDef.slotFor(up.shipClass(), slot);
      if (slotDef == null || !slotDef.accepts(def)) continue;
      if (up.loadout.module(slot) == null) return slot;
    }
    return -1;
  },
  slotAccepts(slot, def) {
    const slotDef = ShipSlotDef.slotFor(up.shipClass(), slot);
    return slotDef != null && slotDef.accepts(def);
  },
  installShipModule: (slot, def) => up.installShipModule(slot, def),
  removeShipModule: (slot) => up.removeShipModule(slot),
  purchaseShip: (offer, fuel, extras) => session.purchaseShip(offer, fuel, extras),
  grantServiceShip: () => session.grantServiceShip(),
});

console.log("== EquipmentScreen: preview, instalación y retirada ==");
const up = new Upgrades(true);
up.addCoins(5000);
const session = new GameSession(up);
session.startRun();
const game = makeGame(up, session);
const equip = new EquipmentScreen(game, ui, batch, shapes);
equip.enter();
let okE = false;
try { equip.draw(540, 960); okE = true; } catch (e) { console.error("  detalle:", e.message); }
ok("draw del equipamiento no lanza", okE);
// seleccionar el módulo AUTOPILOT (índice 0) y previsualizar
tapQueue.push(equip.rows[0]);
equip.handle();
ok("AUTOPILOT seleccionado", equip.selectedModule === 0);
equip._drawPreview(540, 960);
ok("preview existe sin instalar", equip.preview != null && equip.preview.thrustAfter >= equip.preview.thrust);
const loadoutBefore = up.loadout.module(0);
ok("preview NO instala", loadoutBefore == null);
// instalar en ranura 0 (NAV de MINER: acepta NAV modules)
tapQueue.push(equip.btnAction);
equip.handle();
ok("instalar AUTOPILOT en ranura 0", up.hasShipModule(ShipModuleDef.AUTOPILOT) && equip.message.includes("INSTALADO"));
equip._drawPreview(540, 960);
ok("preview tras instalar muestra RETIRAR", equip.btnAction.label === "RETIRAR");
// retirar
tapQueue.push(equip.btnAction);
equip.handle();
ok("retirar AUTOPILOT", !up.hasShipModule(ShipModuleDef.AUTOPILOT) && equip.message === "RETIRADO SIN REEMBOLSO");
// intentar instalar en ranura 1 (MINING) — AUTOPILOT es NAV → incompatible
equip.selectedSlot = 1;
tapQueue.push(equip.rows[0]);
equip.handle();
tapQueue.push(equip.btnAction);
equip.handle();
ok("ranura incompatible muestra el error", equip.message === "RANURA NO COMPATIBLE");
// seleccionar módulo TOOLS y su previsualización
tapQueue.push(equip.rows[4]);
equip.handle();
equip._drawPreview(540, 960);
ok("preview de TOOLS tiene tractor mayor", equip.preview != null && equip.preview.tractorRangeAfter > equip.preview.tractorRange);
game.events.length = 0;
tapQueue.push(equip.btnBack);
equip.handle();
ok("VOLVER cierra equipamiento", game.events.includes("closeEquipment"));

console.log("== ShipDealerScreen: examen, compra y persistencia ==");
const dealerUp = new Upgrades(true);
const starter = new GameSession(dealerUp);
starter.beginStarterFlow(); // 1200 CR, sin nave
const dealerGame = makeGame(dealerUp, starter);
const dealer = new ShipDealerScreen(dealerGame, ui, batch, shapes);
dealer.enter();
let okD = false;
try { dealer.draw(540, 960); okD = true; } catch (e) { console.error("  detalle:", e.message); }
ok("draw del concesionario no lanza", okD);
ok("ofertas del mercado visibles", dealer.offerCount() === 6);
const cheapest = starter.shipMarket.cheapest();
// inspeccionar: la más barata costaría 15 CR
const coinsBefore = dealerUp.coins();
tapQueue.push(dealer.rows[0]);
dealer.handle();
tapQueue.push(dealer.btnInspect);
dealer.handle();
const rowOffer = starter.shipMarket.offer(0);
const expectedInspectCoins = rowOffer.inspect(0) === false ? coinsBefore : coinsBefore - 15;
ok("inspección cobra 15 CR y desbloquea datos",
  starter.shipMarket.offer(0).inspected && dealerUp.coins() === expectedInspectCoins);
// seleccionar la más barata
let idx = 0;
for (let i = 0; i < starter.shipMarket.size(); i++) {
  if (starter.shipMarket.offer(i).spec.price < starter.shipMarket.offer(idx).spec.price) idx = i;
}
tapQueue.push(dealer.rows[idx]);
dealer.handle();
// bajar el combustible inicial a 60 UM
for (let k = 0; k < 6; k++) {
  tapQueue.push(dealer.btnFuelMinus);
  dealer.handle();
}
ok("combustible inicial en el mínimo (60)", dealer.fuelUnits === 60);
const chips = starter.purchaseCost(starter.shipMarket.offer(idx), 60);
tapQueue.push(dealer.btnBuy);
dealer.handle();
ok("compra de la nave inicial", starter.hasShip && dealerUp.coins() === 1200 - 15 - chips
  && starter.sector.ship.fuel === 60);
ok("clase de nave aplicada", starter.upgrades().shipClass() != null);
ok("cierre del concesionario tras compra", dealerGame.events.includes("closeShipDealer"));
// segunda compra denegada
dealer.layout(540, 960);
tapQueue.push(dealer.btnBuy);
dealer.handle();
ok("segunda compra denegada", dealer.message === "YA TIENES NAVE");
// SAVE/LOAD de la clase comprada
{
  const { SaveService, LoadStatus } = await import("../js/save/SaveService.js");
  const { MemoryStorage } = await import("../js/save/Storage.js");
  const store = new MemoryStorage();
  const svc = new SaveService(store);
  const reloaded = new GameSession(new Upgrades(true));
  reloaded.beginStarterFlow();
  svc.save(starter);
  const loaded = new GameSession(new Upgrades(true));
  ok("clase persistida al guardar/cargar",
    svc.load(loaded) === LoadStatus.V2 && loaded.upgrades().shipClass() != null);
}

console.log(fail === 0 ? "TODOS LOS TESTS EN VERDE" : `${fail} prueba(s) fallida(s)`);
process.exit(fail === 0 ? 0 : 1);
