// Smoke de StationScreen y MarketScreen (T24) — node web/test/station_smoke_test.js
import { readFileSync } from "node:fs";
import { Gdx } from "../js/gdx/Gdx.js";
import { ShapeRenderer, ShapeType } from "../js/gdx/ShapeRenderer.js";
import { SpriteBatch } from "../js/gdx/SpriteBatch.js";
import { BitmapFont, BitmapFontData } from "../js/gdx/BitmapFont.js";
import { GlyphLayout } from "../js/gdx/GlyphLayout.js";
import { UiKit } from "../js/ui/UiKit.js";
import { VisualsArt } from "../js/render/Visuals.js";
import { SpaceBackground } from "../js/render/SpaceBackground.js";
import { StationScreen } from "../js/screens/StationScreen.js";
import { MarketScreen } from "../js/screens/MarketScreen.js";
import { Upgrades } from "../js/core/Upgrades.js";
import { GameSession } from "../js/core/GameSession.js";
import { COMMODITY } from "../js/core/Commodity.js";
import { PART } from "../js/core/ShipConstants.js";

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
up.setCoins(5000);
const session = new GameSession(up);
session.startRun();
session.ship().cargo.addExact(COMMODITY.HIERRO, 30);
session.ship().cargo.addExact(COMMODITY.HIELO, 20);
session.playerStation.place(-800, 600, "sol-prime");

const tapQueue = [];
const game = {
  u: 1.3,
  time: 1.2,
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
  events: [],
  saveRun() {},
  logEvent(s) { this.events.push(s); },
  openMarket() { this.events.push("openMarket"); },
  openEquipment() { this.events.push("openEquipment"); },
  enterMothershipInterior() { this.events.push("enterMothershipInterior"); },
  undockFromStation() { this.events.push("undockFromStation"); },
  closeMarket() { this.events.push("closeMarket"); },
  logTrade(t) { this.events.push(t.toJson()); },
  repairPart(i) { session.ship().part[i] = 100; },
  repairCost: (i) => session.ship().part[i] < 100 ? 10 : 0,
  applyUpgradeToRun(i) { this.events.push("applyUpgradeToRun:" + i); },
  shipModuleSlot: () => -1,
  freeShipModuleSlot: () => 0,
  installShipModule: () => true,
  removeShipModule: () => true,
  activeMarket: () => session.sector.station.market,
  marketName: () => "NODRIZA",
};

console.log("== StationScreen: draw y handle ==");
const st = new StationScreen(game, ui, batch, shapes, space);
st.enter();
let okDraw = false;
try { st.draw(540, 960); okDraw = true; } catch (e) { console.error("  detalle:", e.message); }
ok("draw no lanza", okDraw);
st.layout(540, 960);
// 1) tap en fila 0 (DESCARGAR BODEGA)
const row0 = st.rowButtons[0];
tapQueue.push(row0);
ok("tap DESCARGAR despacha", st.handle() === true);
ok("mineral descargado en la nodriza", session.sector.station.storage.totalUnits() === 50);
// 2) tap en fila 2 (REPOSTAR sin nada equivocado)
const fuelBefore = session.ship().fuel;
session.ship().fuel = session.ship().maxFuel * 0.5;
tapQueue.push(st.rowButtons[2]);
st.handle();
ok("reposte cobrado", session.ship().fuel === session.ship().maxFuel);
// 3) tab MEJORAS
tapQueue.push(st.tabButtons[1]);
st.handle();
ok("tab MEJORAS activo", st.tab === 1);
tapQueue.push(st.rowButtons[0]);
const before = up.coins();
st.handle();
ok("comprar mejora reduce créditos", up.coins() < before && st.message === "MEJORA COMPRADA");
// 4) tab MODULOS
tapQueue.push(st.tabButtons[2]);
st.handle();
tapQueue.push(st.rowButtons[0]);
st.handle();
ok("instalar módulo respondió", typeof st.message === "string" && st.message.length > 0);
// 5) tab MERCADO (tras añadir CONTRATOS en [3], MERCADO pasó a [4])
tapQueue.push(st.tabButtons[4]);
st.handle();
ok("MERCADO abre el mercado", game.events.includes("openMarket"));
// 6) DESPEGAR
st.layout(540, 960);
game.events.length = 0;
tapQueue.push(st.btnUndock);
st.handle();
ok("DESPEGAR funciona", game.events.includes("undockFromStation"));

console.log("== MarketScreen: flujo completo ==");
const ms = new MarketScreen(game, ui, batch, shapes, space);
ms.enter();
let okM = false;
try { ms.draw(540, 960); okM = true; } catch (e) { console.error("  detalle:", e.message); }
ok("market draw no lanza", okM);
// seleccionar fila de HIERRO (índice 2... findIndex de HIERRO es 2)
const hierroIdx = 2;
tapQueue.push(ms.rowButtons[hierroIdx]);
ms.handle();
ok("fila HIERRO seleccionada", ms.selected === hierroIdx);
// +10 cantidad
tapQueue.push(ms.qtyButtons[4]);
ms.handle();
ok("cantidad +10", ms.quantity === 10);
// TODO
tapQueue.push(ms.btnTodo);
ms.handle();
ok("TODO = max cantidad", ms.quantity === ms._maxSell());
// NADA
tapQueue.push(ms.btnNada);
ms.handle();
ok("NADA reinicia", ms.quantity === 0);
// comprar: armar y confirmar
session.sector.station.market.setStock(COMMODITY.HIERRO, 50);
session.ship().cargo.removeExact(COMMODITY.HIERRO, 30);
ms._setQuantity(5);
const coinsBefore = up.coins();
tapQueue.push(ms.btnBuy);
ms.handle();
ok("botón COMPRAR arma", ms.pending === true && ms.pendingBuy === true);
tapQueue.push(ms.btnBuy);
ms.handle();
ok("CONFIRMAR ejecuta la compra", ms.pending === false
  && session.ship().cargo.amount(COMMODITY.HIERRO) === 5
  && up.coins() < coinsBefore);
// vender: armar y cancelar
tapQueue.push(ms.qtyButtons[3]); // +1
ms.handle();
const cargoBefore = session.ship().cargo.amount(COMMODITY.HIERRO);
tapQueue.push(ms.btnSell);
ms.handle();
ok("botón VENDER arma", ms.pending === true);
tapQueue.push(ms.btnBuy);
ms.handle();
ok("CANCELAR deshaz armado", ms.pending === false && ms.message === "Cancelado");
ok("cargo sin vender", session.ship().cargo.amount(COMMODITY.HIERRO) === cargoBefore);
// volver
game.events.length = 0;
tapQueue.push(ms.btnBack);
ms.handle();
ok("VOLVER cierra el mercado", game.events.includes("closeMarket"));

console.log(fail === 0 ? "TODOS LOS TESTS EN VERDE" : `${fail} prueba(s) fallida(s)`);
process.exit(fail === 0 ? 0 : 1);
