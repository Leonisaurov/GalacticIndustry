// Smoke de gestión de la estación personal (T27) — node web/test/station_build_smoke_test.js
import { readFileSync } from "node:fs";
import { Gdx } from "../js/gdx/Gdx.js";
import { ShapeRenderer, ShapeType } from "../js/gdx/ShapeRenderer.js";
import { SpriteBatch } from "../js/gdx/SpriteBatch.js";
import { BitmapFont, BitmapFontData } from "../js/gdx/BitmapFont.js";
import { GlyphLayout } from "../js/gdx/GlyphLayout.js";
import { UiKit } from "../js/ui/UiKit.js";
import { VisualsArt } from "../js/render/Visuals.js";
import { SpaceBackground } from "../js/render/SpaceBackground.js";
import { StationManagementScreen } from "../js/screens/StationManagementScreen.js";
import { Upgrades } from "../js/core/Upgrades.js";
import { GameSession } from "../js/core/GameSession.js";
import { COMMODITY } from "../js/core/Commodity.js";
import { PART } from "../js/core/ShipConstants.js";
import { MODULE_DEF } from "../js/core/ModuleDef.js";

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
up.addCoins(5000);
const session = new GameSession(up);
session.startRun();
// Colocar la estación personal y preparar la bodega con materiales
session.playerStation.place(-800, 600, "sol-prime");
const ship = session.sector.ship;
ship.cargo.setCapacity(500);
ship.cargo.addExact(COMMODITY.HIERRO, 60);
ship.cargo.addExact(COMMODITY.COBRE, 60);
ship.cargo.addExact(COMMODITY.SILICATO, 60);
ship.cargo.addExact(COMMODITY.TITANIO, 30);
ship.cargo.addExact(COMMODITY.HIELO, 30);
ship.part[PART.HULL] = 50;
// Recetas: ALM 20Fe · TALLER 15Fe+10Cu · REF 30Si+10Ti · MER 10Si+20Cu · mejora ALM 1->2: 10Fe

const tapQueue = [];
const game = {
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
  space,
  events: [],
  enterInterior() { this.events.push("enterInterior"); },
  managementBack() { this.events.push("managementBack"); },
  openPlayerMarket() { this.events.push("openPlayerMarket"); },
  playSfx(s) { this.events.push("sfx:" + s); },
  saveRun() {},
};

console.log("== StationManagementScreen: flujo de gestión fijo ==");
const screen = new StationManagementScreen(game, ui, batch, shapes, space);
screen.enter();
let okS = false;
try { screen.draw(540, 960); okS = true; } catch (e) { console.error("  detalle:", e.message); }
ok("draw del panel no lanza", okS);
ok("0 módulos al empezar", session.playerStation.moduleCount() === 0);
// Tab ALMACEN (catálogo 0) → construir ALMACEN en ranura 0
tapQueue.push(screen.slotButtons[0]);
screen.handle();
tapQueue.push(screen.catalogButtons[0]);
screen.handle();
tapQueue.push(screen.btnBuild);
screen.handle();
ok("ALMACEN construido en ranura 0",
  session.playerStation.moduleAt(0) != null
  && session.playerStation.moduleAt(0).def === MODULE_DEF.STORAGE
  && screen.message === "CONSTRUIDO");
// Construir TALLER (catálogo 1) en ranura 1
tapQueue.push(screen.slotButtons[1]);
screen.handle();
tapQueue.push(screen.catalogButtons[1]);
screen.handle();
tapQueue.push(screen.btnBuild);
screen.handle();
ok("TALLER construido en ranura 1",
  session.playerStation.moduleAt(1) != null
  && session.playerStation.repair()
  && screen.message === "CONSTRUIDO");
// Reparar la nave (el casco quedó dañado al empezar)
ship.part[PART.HULL] = 40;
tapQueue.push(screen.btnRepair);
screen.handle();
ok("REPARAR restaura el casco", ship.part[PART.HULL] === ship.partMax(PART.HULL) && screen.message === "NAVE REPARADA");
// Construir REFINERIA (catálogo 2) en ranura 2
tapQueue.push(screen.slotButtons[2]);
screen.handle();
tapQueue.push(screen.catalogButtons[2]);
screen.handle();
tapQueue.push(screen.btnBuild);
screen.handle();
ok("REFINERIA construida en ranura 2",
  session.playerStation.moduleAt(2) != null && session.playerStation.refinery());
// Refinar (30 hielo = 3 lotes)
session.pilot.oxygen = 50;
tapQueue.push(screen.btnRefine);
screen.handle();
ok("REFINAR convierte hielo", session.pilot.oxygen > 50 && screen.message.startsWith("REFINADOS"));
// Construir MERCADO (catálogo 3) en ranura 3
tapQueue.push(screen.slotButtons[3]);
screen.handle();
tapQueue.push(screen.catalogButtons[3]);
screen.handle();
tapQueue.push(screen.btnBuild);
screen.handle();
ok("MERCADO construido en ranura 3",
  session.playerStation.market() && session.playerStation.moduleAt(3) != null);
// Botón MERCADO abre el mercado de la plataforma
tapQueue.push(screen.btnMarket);
screen.handle();
ok("MERCADO abre el mercado de la plataforma", game.events.includes("openPlayerMarket"));
// Mejorar ALMACEN a nivel 2
tapQueue.push(screen.slotButtons[0]);
screen.handle();
const antes = session.playerStation.moduleAt(0).level();
tapQueue.push(screen.btnUpgrade);
screen.handle();
ok("MEJORAR ALMACEN sube el nivel", session.playerStation.moduleAt(0).level() === antes + 1);
// Descargar bodega
tapQueue.push(screen.btnDeposit);
screen.handle();
ok("descarga en el almacén", session.playerStation.stationStorage().totalUnits() > 0);
// ENTRAR al interior
game.events.length = 0;
tapQueue.push(screen.btnEnter);
screen.handle();
ok("ENTRAR mueve al interior", game.events.includes("enterInterior"));
// DESPEGAR/VOLVER
game.events.length = 0;
screen.layout(540, 960);
tapQueue.push(screen.btnUndock);
screen.handle();
ok("VOLVER/DESPEGAR funciona", game.events.includes("managementBack"));

console.log("== Mercado de la plataforma: opera por activeMarket() ==");
{
  const fee = session.playerStation.tradeMarket();
  ok("la plataforma tiene mercado operativo", fee != null);
  const { TradeService } = await import("../js/core/TradeService.js");
  session.ship().cargo.addExact(COMMODITY.HIERRO, 10);
  const sell = TradeService.sell(fee, up, session.ship().cargo, COMMODITY.HIERRO, 5, null);
  ok("vender al mercado propio paga créditos", sell.ok && up.coins() > 0);
}

console.log(fail === 0 ? "TODOS LOS TESTS EN VERDE" : `${fail} prueba(s) fallida(s)`);
process.exit(fail === 0 ? 0 : 1);
