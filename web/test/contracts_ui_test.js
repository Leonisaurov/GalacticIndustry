// Contratos alcanzables por el jugador (pestaña CONTRATOS + HUD) — node web/test/contracts_ui_test.js
// Regresión del fallo de S-163: MissionService.accept()/complete() no tenían
// ninguna llamada de producción en Java ni en web; contracts.md anunciaba
// "Aceptación: Implementado — MyGame y StationScreen" sin ser cierto.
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
import { Button } from "../js/ui/Button.js";
import { Upgrades } from "../js/core/Upgrades.js";
import { GameSession } from "../js/core/GameSession.js";
import { PlayHud } from "../js/ui/PlayHud.js";
import { HudView } from "../js/ui/HudView.js";
import { GAME_STATE } from "../js/ui/GameState.js";
import { COMMODITY } from "../js/core/Commodity.js";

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
  repairPart(i) { session.ship().part[i] = 100; },
  repairCost: (i) => session.ship().part[i] < 100 ? 10 : 0,
  applyUpgradeToRun(i) { this.events.push("applyUpgradeToRun:" + i); },
  shipModuleSlot: () => -1,
  freeShipModuleSlot: () => 0,
  installShipModule: () => true,
  removeShipModule: () => true,
  activeMarket: () => session.sector.station.market,
  marketName: () => "NODRIZA",
  // Espejo exacto de MyGame.acceptMission/completeMission (MyGame.java:2723/2738).
  acceptMission(id) {
    const done = session.sector.station.missions.accept(id);
    this.events.push("acceptMission:" + id);
    return done;
  },
  completeMission(id) {
    const paid = session.sector.station.missions.complete(id, session.ship().cargo, up);
    this.events.push("completeMission:" + id + ":" + paid);
    return paid;
  },
};

const st = new StationScreen(game, ui, batch, shapes, space);
st.enter();

console.log("== StationScreen: pestaña CONTRATOS ==");
ok("5 pestañas (antes: 4, MERCADO en [3])", st.tabButtons.length === 5);
ok("pestaña [3] se llama CONTRATOS", st.tabButtons[3].label === "CONTRATOS");
ok("pestaña [4] sigue siendo MERCADO", st.tabButtons[4].label === "MERCADO");

tapQueue.push(st.tabButtons[3]);
st.handle();
ok("tap en CONTRATOS cambia de pestaña", st.tab === 3);
ok("CONTRATOS lista las ofertas (2 filas)", st.rowButtons.length === 2);

const missions = session.sector.station.missions.missions();
ok("la nodriza genera 2 ofertas", missions.length === 2);
ok("ofertas deterministas NODRIZA (SILICATO 24 / HIELO 33)", missions[0].commodity === COMMODITY.SILICATO
  && missions[0].amount === 24 && missions[1].commodity === COMMODITY.HIELO
  && missions[1].amount === 33);

console.log("== Aceptar y entregar desde la pestaña ==");
const m0 = missions[0];
tapQueue.push(st.rowButtons[0]);
st.handle();
ok("tap ACEPTAR llama a acceptMission", game.events.includes("acceptMission:" + m0.id));
ok("confirmación visible", /ACEPTADO/.test(st.message));
ok("la oferta pasa a ACTIVA", m0.status === "ACTIVE");

// Sin la carga del contrato, la fila queda bloqueada (no se entrega a ciegas).
tapQueue.push(st.rowButtons[0]);
st.handle();
ok("sin carga la entrega se bloquea", /CARGA INSUFICIENTE/.test(st.message));
ok("el contrato sigue activo", m0.status === "ACTIVE");

session.ship().cargo.addExact(m0.commodity, m0.amount);
const coinsBefore = up.coins();
tapQueue.push(st.rowButtons[0]);
st.handle();
ok("con carga la entrega llama a completeMission",
  game.events.includes("completeMission:" + m0.id + ":" + m0.reward));
ok("recompensa pagada", up.coins() === coinsBefore + m0.reward);
ok("contrato completado", m0.status === "COMPLETED");
ok("mensaje de entrega", /ENTREGADO/.test(st.message));

console.log("== MERCADO sigue en [4] ==");
tapQueue.push(st.tabButtons[4]);
st.handle();
ok("MERCADO abre el mercado", game.events.includes("openMarket"));

console.log("== Servicios: repostaje cuenta refills (recordRefill, S-163) ==");
tapQueue.push(st.tabButtons[0]);
st.handle();
ok("vuelta a SERVICIOS", st.tab === 0);
const fuelBefore = session.ship().fuel;
session.ship().fuel = fuelBefore - 40;
const refillsBefore = up.refillCount();
tapQueue.push(st.rowButtons[2]);
st.handle();
ok("repostaje pasa por recordRefill", up.refillCount() === refillsBefore + 1);
ok("deposito completo tras repostar", session.ship().fuel === session.ship().maxFuel);
ok("mensaje de repostaje", /COMBUSTIBLE COMPLETO/.test(st.message));

console.log("== HUD: seguimiento del contrato activo ==");
const hud = new HudView();
hud.state = GAME_STATE.PLAYING;
hud.runActive = true;
hud.pause = new Button("PAUSA", 460, 880, 60, 50);
const playHud = new PlayHud(ui, session.sector, session, up, batch, shapes, art, hud);
ok("sin contrato activo no hay etiqueta", playHud.missionLabel() === "");
session.sector.station.missions.accept(missions[1].id);
const label = playHud.missionLabel();
ok("con contrato activo el HUD lo muestra", /CONTRATO/.test(label));
ok("la etiqueta cita el mineral", label.includes(missions[1].commodity.displayName));
ok("la etiqueta cita la cantidad", label.includes(String(missions[1].amount)));

console.log(fail === 0 ? "TODOS LOS TESTS EN VERDE" : `${fail} prueba(s) fallida(s)`);
process.exit(fail === 0 ? 0 : 1);
