// Smoke de menú/pausa/fin/intro (T23) — node web/test/screens_smoke_test.js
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
import { OverlayRenderer } from "../js/render/OverlayRenderer.js";
import { IntroSequence } from "../js/render/IntroSequence.js";
import { SpaceBackground } from "../js/render/SpaceBackground.js";
import { Upgrades } from "../js/core/Upgrades.js";
import { GameSession } from "../js/core/GameSession.js";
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
      translate() {}, scale() {}, drawImage2: undefined,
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
up.addCoins(1500);
const session = new GameSession(up);
session.startRun();
session.sector.ship.part[PART.HULL] = 55;
const game = {
  u: 1.3,
  time: 2.4,
  runActive: true,
  deathTimer: 0,
  overCoins: 123,
  space,
  world: session.sector,
  session,
  upgrades: up,
  btnPlay: new Button("CONTINUAR", 140, 100, 260, 72),
  btnResume: new Button("REANUDAR", 140, 100, 260, 72),
  btnMenu: new Button("MENU", 140, 20, 200, 54),
  btnConfig: new Button("CONFIGURACION", 140, 150, 200, 54),
  btnMute: new Button("SONIDO", 140, 100, 240, 54),
  btnMusic: new Button("MUSICA", 140, 30, 240, 54),
  btnReduceFlash: new Button("DESTELLOS", 140, 200, 240, 54),
  btnReduceMotion: new Button("MOVIMIENTO", 140, 270, 240, 54),
  btnFullscreen: new Button("PANTALLA COMPLETA", 140, 320, 240, 54),
  btnZoom: new Button("ZOOM", 140, 370, 240, 54),
  btnExport: new Button("EXPORTAR SAVE", 140, 420, 240, 54),
  btnImport: new Button("IMPORTAR SAVE", 140, 470, 240, 54),
  btnConfigBack: new Button("VOLVER", 140, 520, 240, 54),
  fullscreenPreferred: false,
  btnZoomIn: new Button("", 470, 480, 54, 54),
  btnZoomOut: new Button("", 470, 420, 54, 54),
  btnZoomAccept: new Button("ACEPTAR", 140, 40, 260, 56),
  interiorScreen: {
    btnZoomIn: new Button("", 470, 480, 54, 54),
    btnZoomOut: new Button("", 470, 420, 54, 54),
  },
  btnRetry: new Button("OTRA VEZ", 140, 100, 240, 60),
  btnOverMenu: new Button("MENU", 140, 30, 240, 54),
  audioMuted: () => false,
  musicMuted: () => true,
};

const renderer = new OverlayRenderer(game, ui, batch, shapes, art);

console.log("== Menú ==");
let okMenu = false;
try { renderer.drawMenu(540, 960); okMenu = true; } catch (e) { console.error("  detalle:", e.stack?.split("\n").slice(0, 3).join("\n")); }
ok("drawMenu no lanza", okMenu);
ok("botón CONTINUAR cuando hay partida", game.btnPlay.label === "CONTINUAR");
game.runActive = false;
renderer.drawMenu(540, 960);
ok("botón JUGAR sin partida", game.btnPlay.label === "JUGAR");

console.log("== Pausa (solo navegación, D-058) ==");
let okPause = false;
try { renderer.drawPause(540, 960); okPause = true; } catch (e) { console.error("  detalle:", e.message); }
ok("drawPause no lanza", okPause);

console.log("== Configuraciones (D-058) ==");
let okConfig = false;
try { renderer.drawConfig(540, 960); okConfig = true; } catch (e) { console.error("  detalle:", e.message); }
ok("drawConfig no lanza", okConfig);
game.musicMuted = () => false;
game.audioMuted = () => true;
let okConfig2 = false;
try { renderer.drawConfig(540, 960); okConfig2 = true; } catch (e) { console.error("  detalle:", e.message); }
ok("drawConfig con sonido/musica muteados no lanza", okConfig2);

console.log("== Ajuste de zoom (R-001) ==");
let okZoomExt = false;
try { renderer.drawZoomConfig(540, 960, "exterior"); okZoomExt = true; } catch (e) { console.error("  detalle:", e.message); }
ok("drawZoomConfig exterior no lanza", okZoomExt);
let okZoomInt = false;
try { renderer.drawZoomConfig(540, 960, "interior"); okZoomInt = true; } catch (e) { console.error("  detalle:", e.message); }
ok("drawZoomConfig interior no lanza", okZoomInt);

console.log("== Fin de partida ==");
let okOver = false;
try { renderer.drawOver(540, 960); okOver = true; } catch (e) { console.error("  detalle:", e.message); }
ok("drawOver no lanza", okOver);

console.log("== Fundido de muerte (integración) ==");
game.deathTimer = 0.1;
let okFlourish = false;
try { renderer.drawDeathFlourish(540, 960); okFlourish = true; } catch (e) { console.error("  detalle:", e.message); }
ok("drawDeathFlourish en t=0.1 no lanza", okFlourish);
game.deathTimer = 2.0;
let okFlourish2 = false;
try { renderer.drawDeathFlourish(540, 960); okFlourish2 = true; } catch (e) { console.error("  detalle:", e.message); }
ok("drawDeathFlourish en t=2.0 no lanza", okFlourish2);

console.log("== Intro ==");
const intro = new IntroSequence();
ok("seen() false al inicio", !intro.seen(up));
intro.markSeen(up);
ok("markSeen persiste", intro.seen(up));
intro.enter();
let okIntro = false;
try {
  intro.draw(540, 960, ui, batch, shapes, art, 1.5, 540, 960, 1);
  okIntro = true;
} catch (e) { console.error("  detalle:", e.message); }
ok("intro.draw no lanza", okIntro);
ok("intro marca seen en prefs", up.getText("introSeen") === "1");
// intro handle con tap en CONTINUAR
intro.layout(540, 960, 540, 960, 1);
const hit = intro.handle([{ x: intro.btnContinue.bounds.x + 5, y: intro.btnContinue.bounds.y + 5 }], 540, 960);
ok("handle true con tap en CONTINUAR", hit);
const miss = intro.handle([{ x: 0, y: 0 }], 540, 960);
ok("handle false con tap fuera", !miss);

console.log(fail === 0 ? "TODOS LOS TESTS EN VERDE" : `${fail} prueba(s) fallida(s)`);
process.exit(fail === 0 ? 0 : 1);
