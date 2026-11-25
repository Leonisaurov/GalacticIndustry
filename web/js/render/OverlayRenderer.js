// Pantallas superpuestas y de menú (OverlayRenderer): menú principal, fundido
// de muerte, pausa y fin de partida. Comparte UiKit y SpaceBackground, y lee
// el estado del contexto que le pasa la pantalla (aquí `game`).
import { Color } from "../gdx/Color.js";
import { MathUtils } from "../gdx/MathUtils.js";
import { SHIP_CATEGORY } from "../core/ShipSpec.js";
import { ShipClassDef } from "../core/ShipClassDef.js";
import { ShipModuleDef } from "../core/ShipModuleDef.js";
import { ShipLoadout, COUNT, MODULE_SLOTS } from "../core/ShipLoadout.js";
import { PART } from "../core/ShipConstants.js";
import { Ship } from "../core/Ship.js";
import {
  Visuals, ACCENT, GOOD, TEXT, TEXT_DIM, TEXT_OFF, GOLD, WARN, DANGER,
  BTN_PRIMARY, BTN_SECONDARY, BTN_OFF, BTN_WARM, CARD_EDGE, GLASS, PANEL, PANEL_EDGE,
} from "../render/Visuals.js";

const PLANET_GLOW = new Color(0.30, 0.50, 0.70, 1);
const ENGINE_GLOW = new Color(1, 0.55, 0.18, 1);
const HINT_TEXT = new Color(0.46, 0.52, 0.58, 1);
const OVER_EDGE_C = new Color(0.55, 0.24, 0.22, 0.70);
const ROW_COLOR = new Color(0.055, 0.075, 0.095, 0.80);
// WARN_TEXT eliminado: se usa el token Visuals.WARN (0.95,0.70,0.30) para
// no duplicar la paleta (D-015).
const STEEL_LIGHT_C = new Color(0.55, 0.66, 0.72, 1);
const WHITE_C = new Color(1, 1, 1, 1);

export class OverlayRenderer {
  constructor(game, ui, batch, shapes, art) {
    this.game = game;
    this.ui = ui;
    this.batch = batch;
    this.shapes = shapes;
    this.art = art;
    this.menuModuleScratch = new Array(MODULE_SLOTS).fill(null);
    this.menuLevelScratch = new Array(COUNT).fill(0);
  }

  _beginShapes() {
    this.shapes.begin(0);
  }

  drawMenu(w, h) {
    const game = this.game;
    const u = game.u;
    const camX = game.time * 16 * u;
    const camY = game.time * 7 * u;
    const planetX = w * 0.93;
    const planetY = h * 0.92;
    const planetR = w * 0.16;

    Visuals.reduceMotion = game.upgrades.reduceMotion();
    const bob = Visuals.reduceMotion ? 0 : MathUtils.sin(game.time * 1.1) * 5 * u;
    const shipX = w * 0.5;
    const shipY = h * 0.635 + bob;
    const shipHeading = Visuals.reduceMotion ? 22 : 22 + MathUtils.sin(game.time * 0.55) * 5;
    const shipSize = 52 * u;
    const engX = shipX - MathUtils.cosDeg(shipHeading) * shipSize * 1.05;
    const engY = shipY - MathUtils.sinDeg(shipHeading) * shipSize * 1.05;
    game.btnPlay.label = game.runActive ? "CONTINUAR" : "JUGAR";

    this._beginShapes();
    Visuals.skyGradient(this.shapes, 0, 0, w, h);
    this.shapes.end();

    this.batch.begin();
    Visuals.additive(this.batch);
    game.space.nebula(camX, camY, w, h, u, 1.15);
    game.space.stars(camX, camY, w, h, u, 1.05);
    this.art.glow(this.batch, planetX, planetY, planetR * 2.8, PLANET_GLOW, 0.20);
    this.art.glow(this.batch, w * 0.5, h * 0.835, w * 1.0, ACCENT, 0.055);
    this.art.glow(this.batch, engX, engY, shipSize * 2.6, ENGINE_GLOW, 0.48);
    this.art.glow(this.batch, engX, engY, shipSize * 1.1, WHITE_C, 0.50);
    this.batch.end();
    Visuals.normal(this.batch);

    const pad = 14 * u;
    const cw = Math.min(w - 2 * pad - 24 * u, 620 * u);
    const cx = (w - cw) * 0.5;
    const cy = h * 0.235;
    const ch = h * 0.300;

    this._beginShapes();
    game.space.planet(planetX, planetY, planetR);
    // El menú muestra TU nave: clase, categoría, daño, módulos y niveles.
    const playerShip = game.world != null ? game.world.ship : null;
    const menuClass = playerShip != null ? playerShip.shipClass : ShipClassDef.MINER;
    const menuCat = game.session != null && game.session.ownedShip != null
      ? game.session.ownedShip.category : SHIP_CATEGORY.NEW;
    const menuWingL = playerShip != null ? playerShip.part[PART.WING_LEFT] : 100;
    const menuWingR = playerShip != null ? playerShip.part[PART.WING_RIGHT] : 100;
    if (game.upgrades != null) {
      const lo = game.upgrades.loadout;
      for (let i = 0; i < this.menuModuleScratch.length; i++) {
        this.menuModuleScratch[i] = ShipModuleDef.byId(lo.module(i));
        this.menuLevelScratch[i] = lo.level(i);
      }
    }
    Ship._drawBody(this.shapes, shipX, shipY, shipHeading, shipSize, true, 1, game.time,
      menuWingL, menuWingR, menuClass, menuCat, this.menuModuleScratch, this.menuLevelScratch);
    this.ui.frame(pad, pad, w - 2 * pad, h - 2 * pad, 14 * u,
      GLASS, PANEL_EDGE, ACCENT);
    this.ui.frame(cx, cy, cw, ch, 16 * u,
      PANEL, PANEL_EDGE, ACCENT);
    this.ui.drawButton(game.btnPlay, BTN_PRIMARY, true);
    this.ui.coinChipShape(w * 0.5, h * 0.43);
    // Indicadores laterales del marco: datos de la nave, no decoración.
    this.ui.led(pad + 34 * u, h - 62 * u, 3 * u, GOOD);
    this.ui.led(w - pad - 34 * u, h - 62 * u, 3 * u, ACCENT);
    this.shapes.end();

    this.batch.begin();
    this.ui.textLeft("CONSOLA DE MANDO", pad + 48 * u, h - 58 * u,
      0.80 * u, TEXT);
    this.ui.textRight(game.runActive ? "SESION ACTIVA" : "SISTEMA EN ESPERA",
      w - pad - 48 * u, h - 58 * u, 0.68 * u,
      game.runActive ? GOOD : TEXT_DIM);

    this.ui.drawTitle("ASTEROIDES", w * 0.5, h * 0.905, 2.25 * u);
    this.ui.textCentered("SIMULADOR DE MINERIA, EXPLORACION Y SUPERVIVENCIA",
      w * 0.5, h * 0.862, 0.76 * u, ACCENT);

    const rowW = cw - 72 * u;
    const rowX = cx + 36 * u;
    const rowY1 = cy + ch - 78 * u;
    this.ui.textCentered("OPERACION", w * 0.5, cy + ch - 26 * u,
      0.72 * u, TEXT_DIM);
    this.batch.end();

    this._beginShapes();
    this.ui.panel(rowX, rowY1, rowW, 34 * u, 6 * u,
      ROW_COLOR, CARD_EDGE);
    this.ui.panel(rowX, rowY1 - 40 * u, rowW, 34 * u, 6 * u,
      ROW_COLOR, CARD_EDGE);
    this.ui.divider(cx + 36 * u, cy + 66 * u, cw - 72 * u,
      PANEL_EDGE, ACCENT);
    this.shapes.end();

    this.batch.begin();
    this.ui.textLeft("MISION", rowX + 14 * u, rowY1 + 24 * u, 0.62 * u, TEXT_DIM);
    this.ui.textRight("EXTRACCION / SUPERVIVENCIA", rowX + rowW - 14 * u,
      rowY1 + 24 * u, 0.64 * u, TEXT);
    this.ui.textLeft("CARGA", rowX + 14 * u, rowY1 - 16 * u, 0.62 * u, TEXT_DIM);
    this.ui.textRight(game.runActive ? "PARTIDA GUARDADA" : "SIN PARTIDA",
      rowX + rowW - 14 * u, rowY1 - 16 * u, 0.64 * u,
      game.runActive ? GOLD : TEXT_OFF);
    this.ui.coinChipText(w * 0.5, h * 0.43, game.upgrades.coins());
    this.ui.textCentered("SECTOR 01   -   NAVE DE EXTRACCION   -   MODO SUPERVIVENCIA",
      w * 0.5, h * 0.405, 0.56 * u, TEXT_OFF);
    this.ui.drawButtonText(game.btnPlay, true);

    this.ui.textCentered("JOYSTICK GIRA  -  BARRA ACELERA", w * 0.5, cy + 44 * u,
      0.64 * u, TEXT_DIM);
    this.ui.textCentered("TOCA EL VACIO PARA DISPARAR  -  TOCA UNA ROCA PARA EL PILOTO",
      w * 0.5, 34 * u, 0.58 * u, HINT_TEXT);
    if (game.exitArmed) {
      this.ui.textCentered("PULSA ATRAS DE NUEVO PARA SALIR", w * 0.5, h * 0.83,
        0.78 * u, WARN);
    }
    this.batch.end();
  }

  /** Destello blanco, viñeta roja y fundido mientras la nave explota. */
  drawDeathFlourish(w, h) {
    const u = this.game.u;
    void u;
    const deathTimer = this.game.deathTimer;
    Visuals.reduceFlash = this.game.upgrades.reduceFlash();
    const flash = MathUtils.clamp(1 - deathTimer / 0.30, 0, 1);
    const dim = MathUtils.clamp((deathTimer - 1.20) / 1.20, 0, 1) * 0.60;
    this._beginShapes();
    if (flash > 0 && !Visuals.reduceFlash) {
      this.shapes.setColor(1, 0.96, 0.86, flash * 0.62);
      this.shapes.rect(0, 0, w, h);
    }
    if (dim > 0) {
      this.shapes.setColor(0, 0, 0, dim);
      this.shapes.rect(0, 0, w, h);
    }
    this.shapes.end();

    this.batch.begin();
    Visuals.normal(this.batch);
    if (deathTimer < 0.75 && !Visuals.reduceFlash) {
      const p = 1 - deathTimer / 0.75;
      this.art.vignetteTint(this.batch, w, h, 1, 0.20, 0.16, 0.30 * p * p);
    }
    this.batch.end();
  }

  drawPause(w, h) {
    const game = this.game;
    const u = game.u;
    const pad = 16 * u;
    const pw = Math.min(w - 4 * pad, 520 * u);
    // D-058/S-160: la pausa es SOLO navegación; los ajustes van en drawConfig.
    const ph = 320 * u;
    const px = (w - pw) * 0.5;
    const py = (h - ph) * 0.5;

    this._beginShapes();
    this.shapes.setColor(0, 0, 0, 0.64);
    this.shapes.rect(0, 0, w, h);
    this.ui.frame(px, py, pw, ph, 18 * u, PANEL, PANEL_EDGE, ACCENT);
    this.ui.drawButton(game.btnResume, BTN_PRIMARY, true);
    this.ui.drawButton(game.btnConfig, BTN_SECONDARY, true);
    this.ui.drawButton(game.btnMenu, BTN_SECONDARY, true);
    this.ui.led(px + 34 * u, py + ph - 34 * u, 3 * u, WARN);
    const iconX = game.btnResume.bounds.x + 24 * u;
    this.ui.drawWarpIcon(iconX, game.btnResume.bounds.y + 28 * u, 8 * u, ACCENT);
    this._drawMenuGlyph(iconX, game.btnMenu.bounds.y + 26 * u, 8 * u, STEEL_LIGHT_C);
    this.shapes.end();

    this.batch.begin();
    this.ui.textLeft("SISTEMA / PAUSA", px + 54 * u, py + ph - 22 * u,
      0.66 * u, TEXT_DIM);
    this.ui.textCenteredMiddle("PAUSA", w * 0.5, py + ph - 58 * u,
      1.70 * u, WHITE_C);
    this.ui.textCenteredMiddle("OLEADA " + game.world.wave + "   -   PUNTOS " + game.world.score,
      w * 0.5, py + ph - 98 * u, 0.82 * u, ACCENT);
    this.ui.drawButtonText(game.btnResume, true);
    this.ui.drawButtonText(game.btnConfig, true);
    this.ui.drawButtonText(game.btnMenu, true);
    this.ui.textCenteredMiddle("PARTIDA GUARDADA",
      w * 0.5, py + 18 * u, 0.54 * u, GOLD);
    this.batch.end();
  }

  /** Configuraciones (D-058/S-160): ajustes + exportar/importar (D-050). */
  drawConfig(w, h) {
    const game = this.game;
    const u = game.u;
    const pad = 16 * u;
    const pw = Math.min(w - 4 * pad, 520 * u);
    const ph = 680 * u;
    const px = (w - pw) * 0.5;
    const py = (h - ph) * 0.5;

    const soundOn = !game.audioMuted();
    const musicOn = !game.musicMuted();
    const fsOn = game.fullscreenPreferred === true;

    this._beginShapes();
    this.shapes.setColor(0, 0, 0, 0.64);
    this.shapes.rect(0, 0, w, h);
    this.ui.frame(px, py, pw, ph, 18 * u, PANEL, PANEL_EDGE, ACCENT);
    this.ui.drawButton(game.btnMute, soundOn ? BTN_SECONDARY : BTN_OFF, true);
    this.ui.drawButton(game.btnMusic, musicOn ? BTN_SECONDARY : BTN_OFF, true);
    this.ui.drawButton(game.btnReduceFlash,
      game.upgrades.reduceFlash() ? BTN_PRIMARY : BTN_OFF, true);
    this.ui.drawButton(game.btnReduceMotion,
      game.upgrades.reduceMotion() ? BTN_PRIMARY : BTN_OFF, true);
    this.ui.drawButton(game.btnFullscreen, fsOn ? BTN_PRIMARY : BTN_OFF, true);
    this.ui.drawButton(game.btnZoom, BTN_SECONDARY, true);
    this.ui.drawButton(game.btnExport, BTN_SECONDARY, true);
    this.ui.drawButton(game.btnImport, BTN_SECONDARY, true);
    this.ui.drawButton(game.btnConfigBack, BTN_PRIMARY, true);
    this.ui.led(px + 34 * u, py + ph - 34 * u, 3 * u, WARN);
    const iconX = game.btnMute.bounds.x + 24 * u;
    this._drawSpeakerGlyph(iconX, game.btnMute.bounds.y + 24 * u, 8 * u,
      soundOn ? GOOD : TEXT_OFF);
    this._drawNoteGlyph(iconX, game.btnMusic.bounds.y + 24 * u, 8 * u,
      musicOn ? GOOD : TEXT_OFF);
    this.shapes.end();

    this.batch.begin();
    this.ui.textLeft("SISTEMA / CONFIGURACIONES", px + 54 * u, py + ph - 22 * u,
      0.66 * u, TEXT_DIM);
    this.ui.textCenteredMiddle("CONFIGURACIONES", w * 0.5, py + ph - 58 * u,
      1.25 * u, WHITE_C);
    this.ui.drawButtonText(game.btnMute, true);
    this.ui.drawButtonText(game.btnMusic, true);
    this.ui.drawButtonText(game.btnReduceFlash, true);
    this.ui.drawButtonText(game.btnReduceMotion, true);
    this.ui.drawButtonText(game.btnFullscreen, true);
    this.ui.drawButtonText(game.btnZoom, true);
    this.ui.drawButtonText(game.btnExport, true);
    this.ui.drawButtonText(game.btnImport, true);
    this.ui.drawButtonText(game.btnConfigBack, true);
    this.ui.textCenteredMiddle("GUARDADO LOCAL · SLOT1.JSON",
      w * 0.5, py + 18 * u, 0.54 * u, GOLD);
    this.batch.end();
  }

  /**
   * Modo ajuste de zoom (R-001, UPD-020): el juego se ve detrás con solo los
   * botones +/- del contexto y un ACEPTAR que devuelve al menú de
   * configuraciones. Nada más responde al toque (lo consume GameApp).
   */
  drawZoomConfig(w, h, context) {
    const game = this.game;
    const u = game.u;
    const ext = context !== "interior";
    const btZoomIn = ext ? game.btnZoomIn : game.interiorScreen.btnZoomIn;
    const btZoomOut = ext ? game.btnZoomOut : game.interiorScreen.btnZoomOut;
    const pressed = this.ui.pressed;

    this._beginShapes();
    // Franja superior translúcida: contexto + ayuda mínima.
    this.shapes.setColor(0.030, 0.042, 0.058, 0.82);
    this.shapes.rect(0, h - 64 * u, w, 64 * u);
    this.shapes.setColor(ACCENT.r, ACCENT.g, ACCENT.b, 0.70);
    this.shapes.rect(0, h - 66 * u, w, 2 * u);
    // Botones +/- del contexto (mismo lenguaje visual que el HUD).
    this._drawZoomButton(btZoomIn, pressed);
    this._drawZoomButton(btZoomOut, pressed);
    // ACEPTAR
    this.ui.drawButton(game.btnZoomAccept, BTN_PRIMARY, true);
    this.shapes.end();

    this.batch.begin();
    this.ui.textLeft("SISTEMA / ZOOM", 42 * u, h - 44 * u, 0.74 * u, TEXT_DIM);
    this.ui.textRight(ext ? "EXTERIOR" : "INTERIOR", w - 24 * u, h - 44 * u,
      0.74 * u, ACCENT);
    this.ui.textCenteredMiddle("SOLO + / - Y ACEPTAR RESPONDEN", w * 0.5, 128 * u,
      0.60 * u, HINT_TEXT);
    this.ui.textCenteredMiddle("+", btZoomIn.bounds.x + btZoomIn.bounds.width * 0.5,
      btZoomIn.bounds.y + btZoomIn.bounds.height * 0.5, 1.9 * u, WHITE_C);
    this.ui.textCenteredMiddle("-", btZoomOut.bounds.x + btZoomOut.bounds.width * 0.5,
      btZoomOut.bounds.y + btZoomOut.bounds.height * 0.5, 2.4 * u, WHITE_C);
    this.ui.drawButtonText(game.btnZoomAccept, true);
    this.batch.end();
  }

  _drawZoomButton(b, pressed) {
    const u = this.game.u;
    const x = b.bounds.x;
    const y = b.bounds.y;
    const w = b.bounds.width;
    const h = b.bounds.height;
    const r = 5 * u;
    const down = pressed != null && pressed.is(b);
    this.ui.panel(x, y, w, h, r,
      down ? BTN_WARM : BTN_SECONDARY, PANEL_EDGE);
    this.shapes.setColor(ACCENT.r, ACCENT.g, ACCENT.b, 0.75);
    this.shapes.rect(x + 5 * u, y + 6 * u, 2.5 * u, h - 12 * u);
  }

  drawOver(w, h) {
    const game = this.game;
    const u = game.u;
    const pad = 16 * u;
    const pw = Math.min(w - 4 * pad, 520 * u);
    const ph = 400 * u;
    const px = (w - pw) * 0.5;
    const py = (h - ph) * 0.5;

    this._beginShapes();
    this.shapes.setColor(0, 0, 0, 0.66);
    this.shapes.rect(0, 0, w, h);
    this.ui.frame(px, py, pw, ph, 18 * u, PANEL, OVER_EDGE_C, DANGER);
    this.ui.divider(px + 30 * u, py + 212 * u, pw - 60 * u,
      PANEL_EDGE, DANGER);
    this.ui.drawButton(game.btnRetry, BTN_PRIMARY, true);
    this.ui.drawButton(game.btnOverMenu, BTN_SECONDARY, true);
    this.ui.led(px + 34 * u, py + ph - 34 * u, 3 * u, DANGER);
    this._drawMenuGlyph(game.btnOverMenu.bounds.x + 24 * u,
      game.btnOverMenu.bounds.y + 26 * u, 8 * u, STEEL_LIGHT_C);
    this.shapes.end();

    this.batch.begin();
    this.ui.textLeft("SISTEMA / FIN DE OPERACION", px + 54 * u, py + ph - 22 * u,
      0.72 * u, DANGER);
    this.ui.textCenteredMiddle("PERSONAJE PERDIDO", w * 0.5, py + ph - 58 * u,
      1.55 * u, WHITE_C);
    // Panel de resultados.
    const rowX = px + 36 * u;
    const rowW = pw - 72 * u;
    this.batch.end();
    this._beginShapes();
    this.ui.panel(rowX, py + 232 * u, rowW, 54 * u, 7 * u,
      ROW_COLOR, CARD_EDGE);
    this.shapes.end();
    this.batch.begin();
    this.ui.textLeft("MONEDAS GANADAS", rowX + 14 * u, py + 278 * u,
      0.60 * u, TEXT_DIM);
    this.ui.textRight("+" + game.overCoins, rowX + rowW - 14 * u,
      py + 278 * u, 0.90 * u, GOLD);
    this.ui.textLeft("PUNTOS " + game.world.score + "   -   OLEADA " + game.world.wave,
      rowX + 14 * u, py + 248 * u, 0.68 * u, TEXT_DIM);
    this.ui.drawButtonText(game.btnRetry, true);
    this.ui.drawButtonText(game.btnOverMenu, true);
    this.ui.textCenteredMiddle("EMPIEZA OTRA PARTIDA CUANDO QUIERAS",
      w * 0.5, py + 44 * u, 0.58 * u, TEXT_OFF);
    this.batch.end();
  }

  _drawMenuGlyph(cx, cy, r, c) {
    this.shapes.setColor(c);
    this.shapes.rect(cx - r, cy - r * 0.72, r * 2, r * 0.28);
    this.shapes.rect(cx - r, cy - r * 0.14, r * 2, r * 0.28);
    this.shapes.rect(cx - r, cy + r * 0.44, r * 2, r * 0.28);
  }

  _drawSpeakerGlyph(cx, cy, r, c) {
    this.shapes.setColor(c);
    this.shapes.rect(cx - r * 0.95, cy - r * 0.28, r * 0.55, r * 0.56);
    this.shapes.triangle(cx - r * 0.40, cy - r * 0.72,
      cx - r * 0.40, cy + r * 0.72, cx + r * 0.35, cy);
    if (c !== TEXT_OFF) {
      this.shapes.rect(cx + r * 0.62, cy - r * 0.34, r * 0.16, r * 0.68);
      this.shapes.rect(cx + r * 0.98, cy - r * 0.58, r * 0.16, r * 1.16);
    }
  }

  _drawNoteGlyph(cx, cy, r, c) {
    this.shapes.setColor(c);
    this.shapes.rect(cx - r * 0.05, cy - r * 0.18, r * 0.16, r * 1.10);
    this.shapes.triangle(cx + r * 0.10, cy + r * 0.92,
      cx + r * 0.10, cy + r * 0.42, cx + r * 0.80, cy + r * 0.62);
    this.shapes.circle(cx - r * 0.18, cy - r * 0.24, r * 0.28);
  }
}
