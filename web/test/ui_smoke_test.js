// Smoke de UiKit y PlayHud — node web/test/ui_smoke_test.js
import { readFileSync } from "node:fs";
import { Gdx } from "../js/gdx/Gdx.js";
import { ShapeRenderer, ShapeType } from "../js/gdx/ShapeRenderer.js";
import { SpriteBatch } from "../js/gdx/SpriteBatch.js";
import { Color } from "../js/gdx/Color.js";
import { VisualsArt } from "../js/render/Visuals.js";
import { BitmapFont, BitmapFontData } from "../js/gdx/BitmapFont.js";
import { GlyphLayout } from "../js/gdx/GlyphLayout.js";
import { UiKit } from "../js/ui/UiKit.js";
import { Button } from "../js/ui/Button.js";
import { HudView } from "../js/ui/HudView.js";
import { PlayHud } from "../js/ui/PlayHud.js";
import { GAME_STATE } from "../js/ui/GameState.js";
import { Upgrades } from "../js/core/Upgrades.js";
import { GameSession } from "../js/core/GameSession.js";
import { PilotStatus } from "../js/core/Pilot.js";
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
};
globalThis.window = { devicePixelRatio: 1, addEventListener() {}, close() {} };
globalThis.document = {
  createElement: (tag) => tag === "canvas" ? ({
    width: 8, height: 8,
    getContext: () => ({
      putImageData() {}, fillRect() {}, drawImage() {},
      fillStyle: "", globalCompositeOperation: "source-over", globalAlpha: 1,
      createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4), width: w, height: h }),
      translate() {}, scale() {}, drawImage() {},
    }),
  }) : {},
};
Gdx.init({ width: 100, height: 200, addEventListener() {}, getBoundingClientRect: () => ({ left: 0, top: 0, width: 100, height: 200 }), getContext: () => ctx }, { dpr: 1 });
Gdx.ctx = ctx;

const fnt = readFileSync(new URL("../../assets/fonts/lsans-15.fnt", import.meta.url), "utf8");
const fontData = BitmapFontData.load(fnt, false);
const font = new BitmapFont(fontData, { width: 256, height: 128 });
const layout = new GlyphLayout();

console.log("== UiKit básico ==");
const shapes = new ShapeRenderer();
const batch = new SpriteBatch();
const art = new VisualsArt();
art.create();
const ui = new UiKit(batch, shapes, font, layout);
ui.u = 1.2;
shapes.begin(ShapeType.Filled);
ui.panel(10, 10, 200, 80, 8, new Color(0.06, 0.08, 0.11, 1), new Color(0.2, 0.3, 0.4, 1));
ui.frame(0, 0, 300, 600, 12, new Color(0.05, 0.07, 0.1, 1), new Color(0.3, 0.4, 0.5, 0.5), new Color(0.9, 0.7, 0.2, 1));
ui.grid(300, 600, 20, 0.4);
ui.led(20, 20, 4, new Color(0, 1, 0, 1));
ui.drawCoinIcon(40, 40, 10);
ui.drawFuelIcon(70, 40, 10);
ui.drawLevelPips(100, 40, 3);
ui.drawIntegrityBar(100, 60, 80, 5, 0.75);
ui.drawOreIcon(40, 80, 8, new Color(0.8, 0.4, 0.3, 1));
ui.drawCargoIcon(70, 80, 8, new Color(0.5, 0.6, 0.7, 1));
ui.drawStationIcon(100, 80, 8, new Color(0.4, 0.8, 0.9, 1));
ui.drawWarpIcon(130, 80, 8, new Color(0.9, 0.7, 0.2, 1));
ui.drawAlertIcon(160, 80, 8, new Color(1, 0.8, 0.2, 1));
ui.drawGearIcon(190, 80, 8, new Color(0.7, 0.7, 0.7, 1));
ui.drawEnergyIcon(220, 80, 8, new Color(0.4, 0.9, 1, 1));
ui.divider(10, 200, 100, new Color(0.3, 0.4, 0.5, 0.5), new Color(0.9, 0.7, 0.2, 1));
shapes.end();
batch.begin();
ui.drawTitle("ASTEROIDES", 150, 400, 1.5);
ui.textCentered("MINANDO", 150, 300, 1, new Color(1, 1, 1, 1));
ui.textCenteredFit("TEXTO MUY LARGO QUE DEBE ENCAJAR EN EL HUD SIN IMPORTAR LO QUE DIGA", 150, 250, 0.8, 120, new Color(1, 1, 1, 1));
ui.textCenteredMiddle("CABIN", 150, 200, 1, new Color(1, 1, 1, 1));
ui.textLeft("IZQ", 20, 150, 1, new Color(1, 1, 1, 1));
ui.textLeftFit("ANCHO DE TEXTO DE IZQUIERDA EXCESIVO PARA SU CAJA DE TEXTO", 20, 120, 0.8, 150, new Color(1, 1, 1, 1));
ui.textLeftMiddle("IZQ-MED", 20, 80, 1, new Color(1, 1, 1, 1));
ui.textRight("DER", 280, 220, 1, new Color(1, 1, 1, 1));
ui.textRightMiddle("DER-MED", 280, 180, 1, new Color(1, 1, 1, 1));
ui.coinChipText(150, 160, 1234);
batch.end();
ok("UiKit dibuja sin errores", true);
ok("textCenteredFit encoge el texto", layout.width <= 120);

console.log("== Botón ==");
{
  const btn = new Button("JUGAR", 50, 50, 120, 44);
  ok("contains dentro", btn.contains(100, 70));
  ok("contains fuera", !btn.contains(10, 10));
  batch.begin();
  btn.drawText(batch, font, layout, 1.2, new Color(1, 1, 1, 1));
  batch.end();
  ok("Button.drawText dibuja", true);
}

console.log("== PlayHud con partida ==");
{
  const up = new Upgrades(true);
  up.addCoins(4242);
  const session = new GameSession(up);
  session.startRun();
  // estado de HUD completo
  const hud = new HudView();
  hud.state = GAME_STATE.PLAYING;
  hud.runActive = true;
  hud.time = 1.5;
  hud.throttle = 0.7;
  hud.joyCx = 80;
  hud.joyCy = 80;
  hud.joyR = 40;
  hud.knobX = 12;
  hud.knobY = 8;
  hud.joyAiming = true;
  hud.pause = new Button("PAUSA", 460, 880, 60, 50);
  hud.thrust = new Button("THRUST", 480, 100, 40, 120);
  hud.recover = new Button("REC", 10, 10, 50, 30);
  hud.dock = new Button("ACOPLAR", 60, 10, 90, 34);
  hud.canDock = true;
  hud.rescue = new Button("RESCATE", 200, 10, 100, 34);
  hud.canRescue = true;
  hud.map = new Button("MAPA", 320, 10, 70, 34);
  hud.canOpenMap = true;
  hud.radar = new Button("RADAR", 430, 10, 70, 34);
  hud.canOpenRadar = true;
  hud.buildBase = new Button("BASE", 200, 60, 80, 34);
  hud.canBuildBase = true;
  const playHud = new PlayHud(ui, session.sector, session, up, batch, shapes, art, hud);
  ui.u = 1.2;
  session.sector.ship.fuel = 100;
  session.sector.ship.part[PART.HULL] = 60;
  session.pilot.health = 70;
  session.pilot.oxygen = 20; // aviso O2 BAJO
  session.pilot.status = PilotStatus.HYPOXIC;
  session.sector.ship.damageFlash = 1;
  session.sector.ship.lastDamaged = PART.ENGINE;
  session.sector.ship.part[PART.ENGINE] = 30;
  session.sector.ship.cargo.addExact(COMMODITY.HIERRO, 10);
  let okHud = false;
  try {
    playHud.draw(540, 960);
    okHud = true;
  } catch (e) {
    console.error("  detalle:", e.message);
  }
  ok("PlayHud.draw no lanza", okHud);
  const label = playHud.compassLabel();
  ok("la brújula calcula rumbo", typeof label === "string");
  ok("compassAngle numérica", Number.isFinite(playHud.compassAngle()));
  ok("compassDistance ≥ 60 u de la nodriza", playHud.compassDistance() > 60);
}

console.log("== PlayHud con O2 crítico y láser activo ==");
{
  const up = new Upgrades(true);
  const session = new GameSession(up);
  session.startRun();
  const hud = new HudView();
  hud.state = GAME_STATE.PLAYING;
  hud.runActive = true;
  hud.time = 2.0;
  hud.pause = new Button("PAUSA", 460, 880, 60, 50);
  hud.thrust = new Button("THRUST", 480, 100, 40, 120);
  const playHud = new PlayHud(ui, session.sector, session, up, batch, shapes, art, hud);
  session.pilot.oxygen = 5; // crítico 2
  session.pilot.status = PilotStatus.HYPOXIC;
  session.sector.ship.laser.active = true; // forzar visibilidad de energía
  session.sector.ship.capacitor.energy = 50;
  let okHud = false;
  try {
    playHud.draw(540, 960);
    okHud = true;
  } catch (e) {
    console.error("  detalle:", e.message);
  }
  ok("PlayHud con O2 crítico y láser no lanza", okHud);
  ok("energía visible con láser activo", playHud.energyVisible());
}

console.log(fail === 0 ? "TODOS LOS TESTS EN VERDE" : `${fail} prueba(s) fallida(s)`);
process.exit(fail === 0 ? 0 : 1);
