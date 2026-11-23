// HUD de la partida (PlayHud): panel superior, combustible, energía, casco,
// supervivencia, avisos, joystick y barra de aceleración. Lee el estado del
// mundo y un HudView reutilizable; no conoce el flujo de pantallas.
import { Color } from "../gdx/Color.js";
import { MathUtils } from "../gdx/MathUtils.js";
import { HudView } from "./HudView.js";
import { GAME_STATE } from "./GameState.js";
import {
  ACCENT, BTN_PRIMARY, BTN_SECONDARY, BTN_WARM, GOLD, GOOD, INFO, O2, HEALTH,
  PANEL_EDGE, STEEL, STEEL_LIGHT, WARN, DANGER, TEXT_DIM, roundRect, Visuals,
} from "../render/Visuals.js";
import { Ship, wrapDeg } from "../core/Ship.js";
import { PART, PART_COUNT, PART_MAX, PART_NAMES } from "../core/ShipConstants.js";
import { UiKit } from "./UiKit.js";

const PANEL_BOTTOM_C = new Color(0.030, 0.042, 0.058, 0.94);
const PANEL_TOP_C = new Color(0.070, 0.095, 0.122, 0.96);
const FUEL_TRACK_C = new Color(0.025, 0.038, 0.052, 0.96);
const FUEL_EDGE_C = new Color(0.28, 0.38, 0.44, 0.65);
const CONTROL_TRACK_C = new Color(0.035, 0.055, 0.075, 0.72);
const CONTROL_EDGE_C = new Color(0.32, 0.44, 0.52, 0.45);
const COIN_CHIP_C = new Color(0.07, 0.09, 0.11, 0.94);
const tint = new Color();
const tint2 = new Color();
const COMPASS_PANEL = new Color(0.030, 0.042, 0.058, 0.90);
const WHITE = new Color(1, 1, 1, 1);

export class PlayHud {
  constructor(ui, world, session, upgrades, batch, shapes, art, hud) {
    this.ui = ui;
    this.world = world;
    this.session = session;
    this.upgrades = upgrades;
    this.batch = batch;
    this.shapes = shapes;
    this.art = art;
    this.hud = hud;
    this.u = 1;
    /** Estado cacheado de la brújula para no crear objetos por frame. */
    this.compassHas = false;
    this.compassLocal = true;
    this.compassBehind = false;
    this.compassHere = false;
    this.compassRel = 0;
    this.compassDist = 0;
    this._compassLabel = "";
  }

  setWorld(world) {
    if (world != null) this.world = world;
  }

  draw(w, h) {
    this.u = this.ui.u;
    this._drawPlayHud(w, h);
  }

  _topPanelH() {
    return 172 * this.u;
  }

  _drawPlayHud(w, h) {
    const u = this.u;
    const pad = 16 * u;
    const panelH = this._topPanelH();
    const shapes = this.shapes;
    const batch = this.batch;
    const ui = this.ui;
    const hud = this.hud;

    shapes.begin(0);
    shapes.setColor(PANEL_BOTTOM_C);
    shapes.rect(0, h - panelH, w, panelH);
    // Franja de consola: acento, canales de ventilación y tornillos.
    shapes.setColor(0.020, 0.030, 0.040, 0.96);
    shapes.rect(0, h - panelH, w, 12 * u);
    shapes.setColor(ACCENT.r, ACCENT.g, ACCENT.b, 0.70);
    shapes.rect(0, h - panelH + 12 * u, w, 2 * u);
    shapes.setColor(0, 0, 0, 0.45);
    shapes.rect(0, h - panelH - 4 * u, w, 4 * u);
    shapes.setColor(ACCENT.r, ACCENT.g, ACCENT.b, 0.50);
    shapes.rect(0, h - 2.5 * u, w, 1.5 * u);
    shapes.setColor(STEEL_LIGHT.r, STEEL_LIGHT.g, STEEL_LIGHT.b, 0.20);
    shapes.rect(0, h - 4 * u, w, 1 * u);
    shapes.setColor(1, 1, 1, 0.035);
    shapes.rect(0, h - panelH + 14 * u, w, 1.5 * u);
    shapes.setColor(STEEL_LIGHT.r, STEEL_LIGHT.g, STEEL_LIGHT.b, 0.30);
    shapes.circle(24 * u, h - panelH + 6 * u, 2 * u);
    shapes.circle(w - 24 * u, h - panelH + 6 * u, 2 * u);
    shapes.setColor(0, 0, 0, 0.35);
    for (let i = 0; i < 8; i++) {
      shapes.rect(w * 0.50 + i * 9 * u, h - panelH + 5 * u, 5 * u, 2 * u);
    }

    this._drawFuelBar(w, h, panelH);
    this._drawEnergyBar(w, h);
    this._drawHullChip(w, h);
    this._drawSurvivalBars(w, h);
    this._drawPartAlerts(w, h, panelH);
    this._updateCompass();
    this._drawCompassShapes(w, h);
    this._drawAdvancedCompassMarker(w, h);
    this._drawDockGuideShapes(w, h);
    if (hud.canRecover && hud.recover) ui.drawButton(hud.recover, BTN_PRIMARY, true);
    if (hud.canDock && hud.dock) ui.drawButton(hud.dock, BTN_PRIMARY, true);
    if (hud.canRescue && hud.rescue) ui.drawButton(hud.rescue, BTN_WARM, true);
    if (hud.canOpenMap && hud.map) ui.drawButton(hud.map, BTN_SECONDARY, true);
    if (hud.canOpenRadar && hud.radar) ui.drawButton(hud.radar, BTN_SECONDARY, true);
    if (hud.canBuildBase && hud.buildBase) ui.drawButton(hud.buildBase, BTN_PRIMARY, true);
    if (hud.state === GAME_STATE.PLAYING) this._drawIconButton(hud.pause);
    // Ajuste de zoom: ya no vive en la partida (R-001, UPD-020); ver PAUSA → ZOOM.
    ui.drawCoinIcon(pad + 18 * u, h - 54 * u, 13 * u);
    if (hud.state === GAME_STATE.PLAYING) {
      this._drawJoystick();
      this._drawThrottle();
    }
    shapes.end();

    this._drawHudGlow(w, h);

    batch.begin();
    ui.textLeftMiddle(String(this.upgrades.coins() + this.world.coinsEarned),
      pad + 38 * u, h - 54 * u, 1.15 * u, GOLD);
    const narrow = w < 600 * u;
    const statusText = "OLEADA " + this.world.wave + "   PUNTOS " + this.world.score;
    if (narrow) {
      const left = pad + 8 * u;
      const right = this._hullChipX(w) - 12 * u;
      ui.textCenteredFit(statusText, (left + right) * 0.5, h - 82 * u,
        0.72 * u, Math.max(40 * u, right - left), WHITE);
    } else {
      const left = pad + 56 * u;
      const right = this._hullChipX(w) - 12 * u;
      ui.textCenteredFit(statusText, (left + right) * 0.5, h - 60 * u,
        0.78 * u, Math.max(40 * u, right - left), WHITE);
    }
    // Seguimiento del contrato activo (contracts.md): mineral + plazo.
    const contractLabel = this.missionLabel();
    if (contractLabel.length > 0) {
      const left = narrow ? pad + 8 * u : pad + 56 * u;
      const right = this._hullChipX(w) - 12 * u;
      ui.textCenteredFit(contractLabel, (left + right) * 0.5,
        narrow ? h - 96 * u : h - 82 * u,
        0.66 * u, Math.max(40 * u, right - left), ACCENT);
    }
    const hullFrac = this.world.ship.part[PART.HULL] / this.world.ship.maxHull;
    const hx = this._hullChipX(w);
    const hy = this._hullChipY(h);
    ui.textLeft("CASCO", hx + 32 * u, hy + 36 * u, 0.46 * u, TEXT_DIM);
    ui.textLeft(Math.round(hullFrac * 100) + "%", hx + 32 * u, hy + 22 * u,
      0.74 * u, UiKit.partColor(hullFrac));
    ui.textLeftFit("CARGA " + Math.round(this.world.ship.cargo.usedMass()) + "/"
        + Math.round(this.world.ship.cargo.capacity()) + " UM"
        + "   MODS " + this.upgrades.shipModuleCount() + "/"
        + this.upgrades.loadout.moduleSlots(),
      pad + 8 * u, h - 134 * u, 0.60 * u, this._compassBarX(w) - 16 * u,
      TEXT_DIM);
    this._drawEnergyText(w, h);
    this._drawCompassText(w, h);
    this._drawDockGuideText(w, h);
    const frac = this.world.ship.maxFuel > 0 ? this.world.ship.fuel / this.world.ship.maxFuel : 0;
    ui.textCenteredMiddle(Math.round(frac * 100) + "%",
      pad + 44 * u + this.fuelBarW(w) * 0.5, h - 110 * u, 0.78 * u, WHITE);
    this._drawSurvivalText(w, h);
    if (this.world.ship.damageFlash > 0 && this.world.ship.lastDamaged > 0) {
      const hit = this.world.ship.lastDamaged;
      const hitFrac = this.world.ship.part[hit] / this.world.ship.partMax(hit);
      const pct = Math.round(hitFrac * 100);
      ui.textLeft("GOLPE EN " + PART_NAMES[hit] + "  " + pct + "%",
        pad + 8 * u, this._alertY(h, panelH, 0) + 15 * u, 0.78 * u, UiKit.partColor(hitFrac));
    }
    const o2Alert = this.session.pilot.o2AlertLevel();
    const o2Pct = Math.round(this.session.pilot.oxygenFraction() * 100);
    if (o2Alert === 2) {
      ui.textLeft("! O2 CRITICO " + o2Pct + "%",
        pad + 8 * u, h - 196 * u, 0.78 * u, DANGER);
    } else if (o2Alert === 1) {
      ui.textLeft("O2 BAJO " + o2Pct + "%",
        pad + 8 * u, h - 196 * u, 0.78 * u, WARN);
    }
    let partSlot = 0;
    for (let i = 1; i < PART_COUNT; i++) {
      const pf = this.world.ship.part[i] / this.world.ship.partMax(i);
      if (pf >= 0.72) continue;
      const ax = this._alertX(w);
      const ay = this._alertY(h, panelH, partSlot);
      const pct = Math.round(pf * 100);
      ui.textLeft(PART_NAMES[i] + " " + pct + "%", ax + 30 * u, ay + 15 * u,
        0.68 * u, UiKit.partColor(pf));
      partSlot++;
    }
    if (hud.canRecover) {
      ui.drawButtonText(hud.recover, true);
      ui.textCentered("NAVE LEGADO A "
          + Math.round(this.world.legacyDistance(this.world.ship.pos)) + " u",
        hud.recover.bounds.x + hud.recover.bounds.width * 0.5,
        hud.recover.bounds.y + hud.recover.bounds.height + 22 * u,
        0.72 * u, WARN);
    }
    if (hud.canDock) {
      ui.drawButtonText(hud.dock, true);
      ui.textCenteredFit("NODRIZA A "
          + Math.round(this.world.station.distanceTo(this.world.ship.pos)) + " u",
        hud.dock.bounds.x + hud.dock.bounds.width * 0.5,
        hud.dock.bounds.y + hud.dock.bounds.height + 22 * u,
        0.72 * u, w - 2 * pad, ACCENT);
    }
    if (hud.canOpenMap) ui.drawButtonText(hud.map, true);
    if (hud.canOpenRadar) ui.drawButtonText(hud.radar, true);
    if (hud.canBuildBase) {
      ui.drawButtonText(hud.buildBase, true);
      ui.textCentered("BASE: 300 CR + 25 HIERRO + 10 COBRE + 20 SILICATO",
        hud.buildBase.bounds.x + hud.buildBase.bounds.width * 0.5,
        hud.buildBase.bounds.y + hud.buildBase.bounds.height + 22 * u,
        0.62 * u, ACCENT);
    }
    if (hud.canRescue) {
      ui.drawButtonText(hud.rescue, true);
      ui.textCenteredFit("! SIN COMBUSTIBLE - RESCATE 100 CR + CARGA",
        hud.rescue.bounds.x + hud.rescue.bounds.width * 0.5,
        hud.rescue.bounds.y + hud.rescue.bounds.height + 22 * u,
        0.68 * u, w - 2 * pad, WARN);
    }
    if (hud.rescueActive) {
      ui.textCenteredFit("RESCATE EN " + this.hud.rescueSeconds.toFixed(1) + " s",
        w * 0.5, h * 0.55, 1.10 * u, w - 2 * pad, WARN);
    }
    if (hud.state === GAME_STATE.PLAYING) {
      ui.textCenteredMiddle("GIRO", hud.joyCx, hud.joyCy + hud.joyR + 28 * u,
        0.68 * u, TEXT_DIM);
      ui.textCenteredMiddle("ACEL", hud.thrust.bounds.x + hud.thrust.bounds.width * 0.5,
        hud.thrust.bounds.y + hud.thrust.bounds.height + 26 * u,
        0.68 * u, TEXT_DIM);
    }
    batch.end();
  }

  fuelBarW(w) {
    const u = this.u;
    const pad = 16 * u;
    return w - 2 * pad - 44 * u;
  }

  _drawFuelBar(w, h, panelH) {
    const u = this.u;
    const pad = 16 * u;
    const shapes = this.shapes;
    const ui = this.ui;
    const hud = this.hud;
    const barX = pad + 44 * u;
    const barY = h - 120 * u;
    const barH = 20 * u;
    const barW = this.fuelBarW(w);
    const frac = this.world.ship.maxFuel > 0 ? MathUtils.clamp(this.world.ship.fuel / this.world.ship.maxFuel, 0, 1) : 0;

    ui.drawFuelIcon(pad + 18 * u, barY + barH * 0.5, 12 * u);
    ui.panel(barX, barY, barW, barH, barH * 0.5, FUEL_TRACK_C, FUEL_EDGE_C);
    if (frac > 0.001) {
      let fill;
      if (frac > 0.5) {
        fill = tint.set(0.16, 0.82, 0.48, 1);
      } else if (frac > 0.25) {
        fill = tint.set(1, 0.70, 0.22, 1);
      } else {
        const pulse = Visuals.reduceFlash ? 1 : 0.75 + 0.25 * MathUtils.sin(hud.time * 9);
        fill = tint.set(1, 0.30, 0.34, 1);
      }
      const inset = 4 * u;
      const fw = Math.max(barH - inset * 2, (barW - inset * 2) * frac);
      shapes.setColor(fill);
      roundRect(shapes, barX + inset, barY + inset,
        fw, barH - inset * 2, (barH - inset * 2) * 0.5);
      shapes.setColor(1, 1, 1, 0.20);
      roundRect(shapes, barX + inset + 2 * u, barY + barH * 0.55,
        Math.max(0, fw - 4 * u), barH * 0.28, barH * 0.14);
    }
    // Graduación cada 10 %: lectura de instrumento, no barra decorativa.
    for (let i = 1; i < 10; i++) {
      shapes.setColor(0, 0, 0, 0.30);
      shapes.rect(barX + barW * i / 10, barY + 4 * u, 1.2 * u, barH - 8 * u);
    }
    shapes.setColor(STEEL_LIGHT.r, STEEL_LIGHT.g, STEEL_LIGHT.b, 0.35);
    shapes.rect(barX + barW - 3 * u, barY + 4 * u, 3 * u, barH - 8 * u);
  }

  /** El capacitor solo se muestra cuando el láser está en uso o acaba de minar. */
  energyVisible() {
    return this.hud.runActive && (this.world.ship.laser.active
      || this.world.ship.tractor.active()
      || this.world.ship.capacitor.fraction() < 0.999);
  }

  energyBarX() {
    return 16 * this.u + 30 * this.u;
  }

  energyBarY(h) {
    return h - 244 * this.u;
  }

  energyBarW() {
    return 110 * this.u;
  }

  energyColor() {
    const frac = this.world.ship.capacitor.fraction();
    if (frac > 0.5) return INFO;
    return frac > 0.25 ? WARN : DANGER;
  }

  _drawEnergyBar(w, h) {
    if (!this.energyVisible()) return;
    const u = this.u;
    const x = this.energyBarX();
    const y = this.energyBarY(h);
    const bw = this.energyBarW();
    const bh = 6 * u;
    const frac = MathUtils.clamp(this.world.ship.capacitor.fraction(), 0, 1);
    this.ui.panel(x, y, bw, bh, bh * 0.5, FUEL_TRACK_C, FUEL_EDGE_C);
    if (frac > 0.001) {
      this.shapes.setColor(this.energyColor());
      roundRect(this.shapes, x + 1.5 * u, y + 1.5 * u,
        Math.max(bh - 3 * u, (bw - 3 * u) * frac), bh - 3 * u,
        (bh - 3 * u) * 0.5);
    }
    // Rayo del icono.
    const bx = this.energyBarX() - 13 * u;
    const by = y + bh * 0.5;
    this.ui.drawEnergyIcon(bx, by, 6 * u, this.energyColor());
  }

  _drawEnergyText(w, h) {
    if (!this.energyVisible()) return;
    const pct = Math.round(this.world.ship.capacitor.fraction() * 100);
    const label = this.world.ship.tractor.active()
      ? "ENERGIA " + pct + "%  TRACTOR " + this.world.ship.tractor.targets.size
      : "ENERGIA " + pct + "%";
    this.ui.textLeft(label,
      this.energyBarX() + this.energyBarW() + 8 * this.u, this.energyBarY(h) + 6 * this.u,
      0.56 * this.u, this.energyColor());
  }

  _hullChipW() {
    return 104 * this.u;
  }

  _hullChipH() {
    return 46 * this.u;
  }

  _hullChipX(w) {
    return this.hud.pause.bounds.x - 12 * this.u - this._hullChipW();
  }

  _hullChipY(h) {
    return h - 89 * this.u;
  }

  _drawHullChip(w, h) {
    const u = this.u;
    const shapes = this.shapes;
    const x = this._hullChipX(w);
    const y = this._hullChipY(h);
    const cw = this._hullChipW();
    const ch = this._hullChipH();
    const frac = this.world.ship.part[PART.HULL] / this.world.ship.maxHull;
    this.ui.panel(x, y, cw, ch, ch * 0.34, COIN_CHIP_C, PANEL_EDGE);
    this._drawShield(x + 18 * u, y + ch * 0.60, 9 * u, UiKit.partColor(frac));
    this.ui.drawIntegrityBar(x + 32 * u, y + 3 * u, cw - 40 * u,
      Math.max(3.5 * u, ch * 0.09), frac);
    for (let i = 1; i < 4; i++) {
      shapes.setColor(0, 0, 0, 0.35);
      shapes.rect(x + 32 * u + (cw - 40 * u) * i / 4, y + 3 * u,
        1.2 * u, Math.max(3.5 * u, ch * 0.09));
    }
  }

  survivalBarH() {
    return 18 * this.u;
  }

  survivalGap() {
    return 10 * this.u;
  }

  survivalBarW(w) {
    return (w - 32 * this.u - this.survivalGap()) * 0.5;
  }

  survivalX1() {
    return 16 * this.u;
  }

  survivalX2(w) {
    return this.survivalX1() + this.survivalBarW(w) + this.survivalGap();
  }

  survivalY(h) {
    // Bajo la fila de carga/mods; el panel superior mide 172 u.
    return h - 162 * this.u;
  }

  _drawSurvivalBars(w, h) {
    const y = this.survivalY(h);
    const bh = this.survivalBarH();
    const bw = this.survivalBarW(w);
    const o2 = MathUtils.clamp(this.session.pilot.oxygenFraction(), 0, 1);
    const hp = MathUtils.clamp(this.session.pilot.healthFraction(), 0, 1);
    this._drawSurvivalBar(this.survivalX1(), y, bw, bh, o2, this._o2Color(o2), true);
    this._drawSurvivalBar(this.survivalX2(w), y, bw, bh, hp, this._healthColor(hp), false);
  }

  _drawSurvivalBar(x, y, w, h, frac, fill, oxygen) {
    const u = this.u;
    const leaking = oxygen && (this.session.lifeSupport.leak > 0.01
      || this.session.lifeSupport.breach);
    this.ui.panel(x, y, w, h, h * 0.5, COIN_CHIP_C,
      leaking ? DANGER : PANEL_EDGE);
    if (frac > 0.001) {
      const inset = 3 * u;
      const fw = Math.max(h - inset * 2, (w - inset * 2) * frac);
      this.shapes.setColor(fill);
      roundRect(this.shapes, x + inset, y + inset,
        fw, h - inset * 2, (h - inset * 2) * 0.5);
      this.shapes.setColor(1, 1, 1, 0.18);
      roundRect(this.shapes, x + inset + 2 * u, y + h * 0.56,
        Math.max(0, fw - 4 * u), h * 0.24, h * 0.12);
    }
    for (let i = 1; i < 4; i++) {
      this.shapes.setColor(0, 0, 0, 0.28);
      this.shapes.rect(x + w * i / 4, y + 3 * u, 1.2 * u, h - 6 * u);
    }
    const iconX = x + h * 0.62;
    const iconY = y + h * 0.5;
    if (oxygen) {
      this._drawO2Icon(iconX, iconY, h * 0.24, fill);
    } else {
      this._drawHealthIcon(iconX, iconY, h * 0.24, fill);
    }
  }

  _o2Color(frac) {
    if (this.session.pilot.o2AlertLevel() === 2) return DANGER;
    if (this.session.pilot.o2AlertLevel() === 1) return WARN;
    return O2;
  }

  _healthColor(frac) {
    return frac > 0.55 ? HEALTH : frac > 0.28 ? WARN : DANGER;
  }

  _drawO2Icon(cx, cy, r, c) {
    this.shapes.setColor(c);
    this.shapes.circle(cx, cy, r);
    this.shapes.setColor(0.02, 0.06, 0.11, 1);
    this.shapes.circle(cx, cy, r * 0.46);
  }

  _drawHealthIcon(cx, cy, r, c) {
    this.shapes.setColor(c);
    this.shapes.rect(cx - r * 0.22, cy - r, r * 0.44, r * 2);
    this.shapes.rect(cx - r, cy - r * 0.22, r * 2, r * 0.44);
  }

  _drawSurvivalText(w, h) {
    const y = this.survivalY(h) + this.survivalBarH() * 0.5;
    const x1 = this.survivalX1();
    const x2 = this.survivalX2(w);
    const o2Pct = Math.round(this.session.pilot.oxygenFraction() * 100);
    const hpPct = Math.round(this.session.pilot.healthFraction() * 100);
    this.ui.textLeftMiddle("O2 " + o2Pct + "%", x1 + 26 * this.u, y, 0.66 * this.u, WHITE);
    this.ui.textLeftMiddle("HP " + hpPct + "%", x2 + 26 * this.u, y, 0.66 * this.u, WHITE);
    if (this.session.lifeSupport.breach) {
      this.ui.textLeftMiddle("BRECHA", x1 + this.survivalBarW(w) - 72 * this.u, y,
        0.58 * this.u, DANGER);
    } else if (this.session.lifeSupport.leak > 0.01) {
      this.ui.textLeftMiddle("FUGA", x1 + this.survivalBarW(w) - 56 * this.u, y,
        0.58 * this.u, WARN);
    }
  }

  _drawShield(cx, cy, r, c) {
    this.shapes.setColor(0.03, 0.06, 0.12, 0.95);
    this._shieldShape(cx, cy, r * 1.18);
    this.shapes.setColor(c);
    this._shieldShape(cx, cy, r);
    this.shapes.setColor(1, 1, 1, 0.35);
    this.shapes.circle(cx - r * 0.30, cy + r * 0.30, r * 0.20);
  }

  _shieldShape(cx, cy, r) {
    this.shapes.rect(cx - r * 0.78, cy - r * 0.05, r * 1.56, r * 0.85);
    this.shapes.triangle(cx - r * 0.78, cy + r * 0.20,
      cx + r * 0.78, cy + r * 0.20, cx, cy - r * 1.10);
  }

  _alertW() {
    return 168 * this.u;
  }

  _alertH() {
    return 22 * this.u;
  }

  _alertX(w) {
    return w - 16 * this.u - this._alertW();
  }

  _alertY(h, panelH, slot) {
    return h - panelH - 32 * this.u - slot * 26 * this.u;
  }

  /** Avisos de los sistemas dañados (el casco tiene su propio indicador). */
  _drawPartAlerts(w, h, panelH) {
    let slot = 0;
    for (let i = 1; i < PART_COUNT; i++) {
      const frac = this.world.ship.part[i] / this.world.ship.partMax(i);
      if (frac >= 0.72) continue;
      const x = this._alertX(w);
      const y = this._alertY(h, panelH, slot);
      this.ui.panel(x, y, this._alertW(), this._alertH(), this._alertH() * 0.45, COIN_CHIP_C, PANEL_EDGE);
      this.shapes.setColor(UiKit.partColor(frac));
      roundRect(this.shapes, x + 4 * this.u, y + 4 * this.u, 4 * this.u, this._alertH() - 8 * this.u, 2 * this.u);
      this.ui.drawAlertIcon(x + 18 * this.u, y + this._alertH() * 0.5, 6 * this.u, UiKit.partColor(frac));
      slot++;
    }
  }

  _drawIconButton(b) {
    const u = this.u;
    const x = b.bounds.x;
    const y = b.bounds.y;
    const w = b.bounds.width;
    const h = b.bounds.height;
    const r = 5 * u;
    const pressed = this.ui.pressed != null && this.ui.pressed.is(b);
    this.ui.panel(x, y, w, h, r,
      pressed ? tint2.set(BTN_PRIMARY).lerp(WHITE, 0.12) : BTN_SECONDARY,
      PANEL_EDGE);
    this.shapes.setColor(ACCENT.r, ACCENT.g, ACCENT.b, 0.75);
    this.shapes.rect(x + 5 * u, y + 6 * u, 2.5 * u, h - 12 * u);
    const bw = w * 0.09;
    const bh = h * 0.38;
    this.shapes.setColor(0.88, 0.90, 0.88, 0.95);
    roundRect(this.shapes, x + w * 0.5 - bw * 1.7, y + h * 0.5 - bh * 0.5, bw, bh, 1 * u);
    roundRect(this.shapes, x + w * 0.5 + bw * 0.7, y + h * 0.5 - bh * 0.5, bw, bh, 1 * u);
  }

  _drawControls() {
    this._drawJoystick();
    this._drawThrottle();
  }

  /** Joystick reutilizable por la partida y por los interiores. */
  _drawJoystick() {
    const u = this.u;
    const shapes = this.shapes;
    const hud = this.hud;
    shapes.setColor(0.02, 0.03, 0.04, 0.55);
    shapes.circle(hud.joyCx, hud.joyCy, hud.joyR + 2 * u);
    shapes.setColor(STEEL.r, STEEL.g, STEEL.b, 0.34);
    shapes.circle(hud.joyCx, hud.joyCy, hud.joyR);
    shapes.setColor(0.045, 0.065, 0.085, 0.88);
    shapes.circle(hud.joyCx, hud.joyCy, hud.joyR - 2.5 * u);
    shapes.setColor(STEEL_LIGHT.r, STEEL_LIGHT.g, STEEL_LIGHT.b, 0.20);
    shapes.circle(hud.joyCx, hud.joyCy, hud.joyR * 0.70);
    // Ocho marcas de rumbo.
    for (let i = 0; i < 8; i++) {
      const a = i * 45;
      const len = i % 2 === 0 ? 6 * u : 3.5 * u;
      shapes.setColor(STEEL_LIGHT.r, STEEL_LIGHT.g, STEEL_LIGHT.b, 0.42);
      shapes.circle(hud.joyCx + MathUtils.cosDeg(a) * hud.joyR * 0.86,
        hud.joyCy + MathUtils.sinDeg(a) * hud.joyR * 0.86,
        len * 0.35);
    }
    if (hud.joyAiming) {
      shapes.setColor(ACCENT.r, ACCENT.g, ACCENT.b, 0.30);
      shapes.rectLine(hud.joyCx, hud.joyCy, hud.joyCx + hud.knobX, hud.joyCy + hud.knobY, 3 * u);
    }
    const knob = hud.joyAiming ? ACCENT : STEEL_LIGHT;
    shapes.setColor(0.02, 0.03, 0.04, 0.85);
    shapes.circle(hud.joyCx + hud.knobX, hud.joyCy + hud.knobY, hud.joyR * 0.47);
    shapes.setColor(knob.r * 0.55, knob.g * 0.55, knob.b * 0.55, 1);
    shapes.circle(hud.joyCx + hud.knobX, hud.joyCy + hud.knobY, hud.joyR * 0.38);
    shapes.setColor(knob);
    shapes.circle(hud.joyCx + hud.knobX, hud.joyCy + hud.knobY, hud.joyR * 0.29);
    shapes.setColor(1, 1, 1, 0.45);
    shapes.circle(hud.joyCx + hud.knobX - hud.joyR * 0.08,
      hud.joyCy + hud.knobY + hud.joyR * 0.08, hud.joyR * 0.08);
  }

  /** Solo joystick y su etiqueta: se usa en los interiores. */
  drawJoystickOnly(w, h) {
    // y-arriba para el HUD (idéntico a la hudCam del interior).
    const hudCam = { a: 1, b: 0, c: 0, d: -1, e: 0, f: h };
    const shapes = this.shapes;
    const batch = this.batch;
    const ui = this.ui;
    shapes.begin(0);
    shapes.setProjectionMatrix(hudCam);
    this._drawJoystick();
    shapes.end();
    batch.begin();
    batch.setProjectionMatrix(hudCam);
    ui.textCenteredMiddle("MOVER", this.hud.joyCx, this.hud.joyCy + this.hud.joyR + 28 * this.u,
      0.68 * this.u, TEXT_DIM);
    batch.end();
  }

  _drawThrottle() {
    const u = this.u;
    const shapes = this.shapes;
    const ui = this.ui;
    const hud = this.hud;
    // Barra de aceleración.
    const x = hud.thrust.bounds.x;
    const y = hud.thrust.bounds.y;
    const bw = hud.thrust.bounds.width;
    const bh = hud.thrust.bounds.height;
    const max = this.world.up.maxSpeed();
    const speedFrac = max > 0 ? MathUtils.clamp(this.world.ship.vel.len() / max, 0, 1) : 0;
    ui.panel(x, y, bw, bh, bw * 0.30, CONTROL_TRACK_C, CONTROL_EDGE_C);
    if (hud.throttle > 0.01) {
      shapes.setColor(0.42, 0.29, 0.12, 0.42);
      roundRect(shapes, x + 4 * u, y + 4 * u,
        bw - 8 * u, (bh - 8 * u) * hud.throttle, bw * 0.26);
      shapes.setColor(ACCENT.r, ACCENT.g, ACCENT.b, 0.55);
      shapes.rect(x + 8 * u, y + 8 * u, bw - 16 * u, (bh - 16 * u) * hud.throttle);
    }
    // Marcas de nivel.
    for (let i = 1; i < 5; i++) {
      const ly = y + bh * i / 5;
      shapes.setColor(1, 1, 1, 0.16);
      shapes.rect(x + bw * 0.18, ly, bw * 0.64, 1.5 * u);
    }
    // Marca blanca de velocidad actual.
    shapes.setColor(1, 1, 1, 0.90);
    shapes.rect(x - 6 * u, y + bh * speedFrac - 2 * u, bw + 12 * u, 3 * u);
    shapes.setColor(ACCENT);
    shapes.circle(x + bw * 0.5, y + bh * speedFrac, 3.5 * u);
    // Nudo del acelerador.
    const knobYLocal = y + bh * hud.throttle;
    shapes.setColor(0, 0, 0, 0.65);
    shapes.circle(x + bw * 0.5, knobYLocal, bw * 0.34);
    shapes.setColor(STEEL_LIGHT.r * 0.55, STEEL_LIGHT.g * 0.55,
      STEEL_LIGHT.b * 0.55, 1);
    shapes.circle(x + bw * 0.5, knobYLocal, bw * 0.27);
    shapes.setColor(ACCENT);
    shapes.circle(x + bw * 0.5, knobYLocal, bw * 0.19);
  }

  /** Datos de la brújula para telemetría y pruebas de aceptación. */
  compassLabel() { return this._compassLabel; }

  /**
   * Seguimiento del contrato activo en el HUD (docs/systems/contracts.md).
   * Vacío si no hay contrato en curso; si lo hay, cantidad + mineral + plazo.
   */
  missionLabel() {
    const station = this.world != null ? this.world.station : null;
    const m = station != null && station.missions != null
      ? station.missions.activeMission() : null;
    if (m == null) return "";
    const total = Math.max(0, Math.ceil(m.remaining));
    const mm = Math.floor(total / 60);
    const ss = String(total % 60).padStart(2, "0");
    return "CONTRATO " + m.amount + " " + m.commodity.displayName
      + "  " + mm + ":" + ss;
  }
  compassAngle() { return this.compassRel; }
  compassDistance() { return this.compassDist; }
  compassBehind() { return this.compassBehind; }
  compassHere() { return this.compassHere; }
  compassLocal() { return this.compassLocal; }

  /** Barra horizontal de rumbo a la nodriza más cercana (UPD-006-T08). */
  _updateCompass() {
    this.compassHas = false;
    this.compassBehind = false;
    this.compassHere = false;
    this.compassLocal = true;
    this._compassLabel = "";
    if (this.world == null || this.world.ship == null || this.world.station == null
        || this.session == null) {
      return;
    }
    const local = this.world.station;
    const localMother = isMothership(local.def);
    const remote = localMother ? null : this._nearestMothershipSector();
    let tx, ty;
    if (localMother) {
      tx = local.pos.x;
      ty = local.pos.y;
      this._compassLabel = "NODRIZA";
      this.compassLocal = true;
    } else if (remote != null && remote.id !==
        (this.session.currentSector == null ? "" : this.session.currentSector.id)) {
      tx = local.pos.x;
      ty = local.pos.y;
      this._compassLabel = "NAV " + remote.name;
      this.compassLocal = false;
    } else if (remote != null) {
      tx = local.pos.x;
      ty = local.pos.y;
      this._compassLabel = remote.name;
      this.compassLocal = true;
    } else {
      tx = local.pos.x;
      ty = local.pos.y;
      this._compassLabel = local.def.name;
      this.compassLocal = true;
    }
    const dx = tx - this.world.ship.pos.x;
    const dy = ty - this.world.ship.pos.y;
    this.compassDist = Math.sqrt(dx * dx + dy * dy);
    const absolute = MathUtils.atan2(dy, dx) * MathUtils.radiansToDegrees;
    this.compassRel = wrapDeg(absolute - this.world.ship.heading);
    this.compassBehind = Math.abs(this.compassRel) > 90;
    this.compassHere = this.compassDist < 60;
    this.compassHas = true;
  }

  /** Sector descubierto con nodriza más cercano por distancia de mapa. */
  _nearestMothershipSector() {
    if (this.session == null || this.session.universe == null) return null;
    let best = null;
    let bestDist = Number.MAX_VALUE;
    for (const galaxy of this.session.universe.galaxies()) {
      for (const system of galaxy.systems) {
        for (const sector of system.sectors) {
          if (!this.session.universe.isDiscovered(sector.id)) continue;
          let mother = false;
          for (let i = 0; i < sector.stationCount(); i++) {
            if (isMothership(sector.station(i))) {
              mother = true;
              break;
            }
          }
          if (!mother) continue;
          const d = this.session.currentSector == null ? 0
            : this.session.currentSector.distanceTo(sector);
          if (d < bestDist) {
            bestDist = d;
            best = sector;
          }
        }
      }
    }
    return best;
  }

  _compassBarW(w) {
    return Math.min(w * 0.50, 280 * this.u);
  }

  _compassBarX(w) {
    return (w - this._compassBarW(w)) * 0.5;
  }

  /** Brujula en la banda libre superior (bajo los chips); antes iba al fondo y el joystick la tapaba. */
  _compassBarY(h) {
    return h - 160 * this.u;
  }

  _drawCompassShapes(w, h) {
    if (!this.compassHas || this.hud.state !== GAME_STATE.PLAYING) return;
    const u = this.u;
    const x = this._compassBarX(w);
    const y = this._compassBarY(h);
    const bw = this._compassBarW(w);
    const bh = 22 * u;
    this.ui.panel(x, y, bw, bh, bh * 0.5, COMPASS_PANEL, PANEL_EDGE);
    // Marcas laterales y centro.
    for (let i = 1; i < 8; i++) {
      this.shapes.setColor(1, 1, 1, i === 4 ? 0.35 : 0.16);
      this.shapes.rect(x + bw * i / 8, y + 4 * u, 1.2 * u, bh - 8 * u);
    }
    this.shapes.setColor(ACCENT.r, ACCENT.g, ACCENT.b, 0.75);
    this.shapes.rect(x + bw * 0.5 - 1 * u, y + 2 * u, 2 * u, bh - 4 * u);

    let t = this.compassHere ? 0 : MathUtils.sinDeg(this.compassRel);
    if (this.compassBehind) {
      t = this.compassRel > 0 ? 1 : -1;
    }
    const dotX = x + bw * 0.5 + t * bw * 0.45;
    const dot = this.compassHere ? GOOD
      : this.compassLocal ? ACCENT : WARN;
    this.shapes.setColor(dot);
    this.shapes.circle(dotX, y + bh * 0.5, 4.4 * u);
    this.shapes.setColor(1, 1, 1, 0.55);
    this.shapes.circle(dotX, y + bh * 0.5, 1.4 * u);
    if (this.compassBehind) {
      this.shapes.setColor(WARN);
      const ex = this.compassRel > 0 ? x + bw - 6 * u : x + 2 * u;
      this.shapes.triangle(ex, y + bh * 0.5 + 5 * u,
        ex, y + bh * 0.5 - 5 * u,
        this.compassRel > 0 ? ex + 4 * u : ex - 4 * u, y + bh * 0.5);
    }
  }

  _drawCompassText(w, h) {
    if (!this.compassHas || this.hud.state !== GAME_STATE.PLAYING) return;
    const u = this.u;
    const x = this._compassBarX(w);
    const y = this._compassBarY(h);
    const bw = this._compassBarW(w);
    let label = this._compassLabel;
    if (this.compassHere) {
      label = "AQUI  " + label;
    } else if (this.compassBehind) {
      label = "DETRAS  " + label;
    }
    this.ui.textLeftFit(label, x + 8 * u, y + 30 * u, 0.58 * u,
      bw * 0.60, TEXT_DIM);
    this.ui.textRight(Math.round(this.compassDist) + " u", x + bw - 8 * u,
      y + 30 * u, 0.58 * u, TEXT_DIM);
    if (this.hud.hasNavigation && this.hud.navTarget != null) {
      this._drawAdvancedCompassText(w, h);
    }
  }

  /** Marca del objetivo avanzado sobre la barra (pasada de formas). */
  _drawAdvancedCompassMarker(w, h) {
    const target = this.hud.navTarget;
    if (!this.hud.hasNavigation || target == null) return;
    target.sync();
    const dx = target.pos.x - this.world.ship.pos.x;
    const dy = target.pos.y - this.world.ship.pos.y;
    const abs = MathUtils.atan2(dy, dx) * MathUtils.radiansToDegrees;
    const rel = wrapDeg(abs - this.world.ship.heading);
    const behind = Math.abs(rel) > 90;
    const bw = this._compassBarW(w);
    const t = behind ? (rel > 0 ? 1 : -1) : MathUtils.sinDeg(rel);
    this.shapes.setColor(GOLD.r, GOLD.g, GOLD.b, 0.85);
    this.shapes.circle(this._compassBarX(w) + bw * 0.5 + t * bw * 0.45,
      this._compassBarY(h) - 5 * this.u, 2.4 * this.u);
  }

  /** Brújula avanzada: solo con módulo NAVEGACION y objetivo conocido. */
  _drawAdvancedCompassText(w, h) {
    const target = this.hud.navTarget;
    if (target == null) return;
    target.sync();
    const dx = target.pos.x - this.world.ship.pos.x;
    const dy = target.pos.y - this.world.ship.pos.y;
    const dist = Math.sqrt(dx * dx + dy * dy);
    const abs = MathUtils.atan2(dy, dx) * MathUtils.radiansToDegrees;
    const rel = wrapDeg(abs - this.world.ship.heading);
    const behind = Math.abs(rel) > 90;
    const y = this._compassBarY(h) - 34 * this.u;
    this.ui.textLeftFit("OBJETIVO  " + target.label, this._compassBarX(w),
      y, 0.62 * this.u, this._compassBarW(w) * 0.72, GOLD);
    this.ui.textRight((behind ? "DETRAS " : "") + Math.round(dist) + " u",
      this._compassBarX(w) + this._compassBarW(w), y, 0.62 * this.u,
      behind ? WARN : TEXT_DIM);
  }

  /** Datos de la maniobra de atraque manual (UPD-006-T06). */
  _drawDockGuideShapes(w, h) {
    if (!this.hud.dockGuide || this.hud.state !== GAME_STATE.PLAYING) return;
    const u = this.u;
    const bw = Math.min(w * 0.82, 360 * u);
    const x = (w - bw) * 0.5;
    const y = h * 0.25;
    this.ui.panel(x, y, bw, 58 * u, 6 * u, COMPASS_PANEL,
      this.hud.inDockCorridor ? GOOD : PANEL_EDGE);
    // Indicador lateral: corredor y desviación.
    const cx = x + bw * 0.5;
    this.shapes.setColor(0.20, 0.30, 0.40, 0.55);
    this.shapes.rect(x + 10 * u, y + 10 * u, bw - 20 * u, 2 * u);
    const half = 90;
    const lat = MathUtils.clamp(this.hud.dockLateral, -half, half);
    const lx = cx + lat / half * (bw * 0.42);
    this.shapes.setColor(this.hud.inDockCorridor ? GOOD : WARN);
    this.shapes.circle(lx, y + 11 * u, 4 * u);
    this.shapes.setColor(ACCENT.r, ACCENT.g, ACCENT.b, 0.7);
    this.shapes.rect(cx - 1 * u, y + 5 * u, 2 * u, 12 * u);
  }

  _drawDockGuideText(w, h) {
    if (!this.hud.dockGuide || this.hud.state !== GAME_STATE.PLAYING) return;
    const u = this.u;
    const bw = Math.min(w * 0.82, 360 * u);
    const x = (w - bw) * 0.5;
    const y = h * 0.25;
    this.ui.textLeftFit("ATRAQUE  D " + Math.round(this.hud.dockDistance) + " u",
      x + 10 * u, y + 44 * u, 0.62 * u, bw * 0.44, ACCENT);
    this.ui.textRight("V " + Math.round(this.hud.dockSpeed) + "  ANG "
        + Math.round(this.hud.dockAngle) + "  LAT "
        + (this.hud.dockLateral >= 0 ? "+" : "")
        + Math.round(this.hud.dockLateral),
      x + bw - 10 * u, y + 44 * u, 0.58 * u,
      this.hud.inDockCorridor ? GOOD : TEXT_DIM);
    this.ui.textCenteredFit(this.hud.inDockCorridor ? "EN CORREDOR" : "FUERA DE CORREDOR",
      x + bw * 0.5, y + 27 * u, 0.54 * u, bw - 20 * u,
      this.hud.inDockCorridor ? GOOD : WARN);
  }

  _drawHudGlow(w, h) {
    const u = this.u;
    const batch = this.batch;
    const hud = this.hud;
    batch.begin();
    batch.setBlendFunction("GL_SRC_ALPHA", "GL_ONE");
    if (hud.state === GAME_STATE.PLAYING) {
      this.art.glow(batch, hud.joyCx + hud.knobX, hud.joyCy + hud.knobY, hud.joyR * 1.15, ACCENT, 0.10);
      const x = hud.thrust.bounds.x + hud.thrust.bounds.width * 0.5;
      const knobYLocal = hud.thrust.bounds.y + hud.thrust.bounds.height * hud.throttle;
      this.art.glow(batch, x, knobYLocal, hud.thrust.bounds.width * 0.85, ACCENT, 0.12);
    }
    const barX = 16 * u + 44 * u;
    const barY = h - 120 * u;
    const frac = this.world.ship.maxFuel > 0 ? this.world.ship.fuel / this.world.ship.maxFuel : 0;
    if (frac < 0.25) {
      const pulse = Visuals.reduceFlash ? 0.5 : 0.5 + 0.5 * MathUtils.sin(hud.time * 9);
      this.art.glow(batch, barX + this.fuelBarW(w) * 0.5, barY + 10 * u, 140 * u,
        DANGER, 0.10 * pulse);
    }
    const hullFrac = this.world.ship.part[PART.HULL] / this.world.ship.maxHull;
    if (hullFrac < 0.35) {
      const pulse = Visuals.reduceFlash ? 0.5 : 0.5 + 0.5 * MathUtils.sin(hud.time * 9);
      this.art.glow(batch, this._hullChipX(w) + this._hullChipW() * 0.5,
        this._hullChipY(h) + this._hullChipH() * 0.5,
        this._hullChipW() * 1.3, DANGER, 0.12 * pulse);
    }
    batch.end();
    batch.setBlendFunction("GL_SRC_ALPHA", "GL_ONE_MINUS_SRC_ALPHA");
  }
}

/** NODRIZA si el nombre empieza por NODRIZA (nave del sistema central). */
function isMothership(def) {
  return def != null && def.name != null && def.name.startsWith("NODRIZA");
}
