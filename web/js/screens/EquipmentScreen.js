// Pantalla visual de equipamiento (EquipmentScreen): nave central, ranuras
// tocables, compatibilidad, ficha del componente y previsualización antes de
// confirmar. Usa el loadout real, no una copia.
import { Color } from "../gdx/Color.js";
import { MathUtils } from "../gdx/MathUtils.js";
import { Button } from "../ui/Button.js";
import { SHIP_CATEGORY } from "../core/ShipSpec.js";
import { ShipClassDef } from "../core/ShipClassDef.js";
import { ShipModuleDef, SHIP_MODULES as MODULE_DEFS } from "../core/ShipModuleDef.js";
import { ShipLoadout, MODULE_SLOTS, COUNT } from "../core/ShipLoadout.js";
import { ShipSlotDef } from "../core/ShipSlotDef.js";
import { LoadoutPreview } from "../core/LoadoutPreview.js";
import { Ship } from "../core/Ship.js";
import { PART } from "../core/ShipConstants.js";
import {
  ACCENT, BTN_OFF, BTN_PRIMARY, BTN_SECONDARY, GOLD, GOOD, LED_OFF,
  PANEL_EDGE, TEXT, TEXT_DIM, TEXT_OFF, WARN,
} from "../render/Visuals.js";
import { Visuals } from "../render/Visuals.js";

const PANEL_C = new Color(0.030, 0.042, 0.058, 0.95);
const CARD_C = new Color(0.060, 0.080, 0.100, 0.94);
const CARD_SEL_C = new Color(0.12, 0.115, 0.085, 0.96);
const EDGE_C = new Color(0.24, 0.33, 0.40, 0.50);

export class EquipmentScreen {
  constructor(game, ui, batch, shapes) {
    this.game = game;
    this.ui = ui;
    this.batch = batch;
    this.shapes = shapes;
    this.rows = [];
    for (let i = 0; i < MODULE_DEFS.length; i++) {
      this.rows.push(new Button("", 0, 0, 100, 40));
    }
    this.moduleScratch = new Array(MODULE_SLOTS).fill(null);
    this.btnAction = null;
    this.btnBack = null;
    this.selectedSlot = 0;
    this.selectedModule = -1;
    this.preview = null;
    this.message = "";
    this.px = 0; this.py = 0; this.pw = 0; this.ph = 0;
    this.shipCx = 0;
    this.shipCy = 0;
  }

  enter() {
    this.selectedSlot = 0;
    this.selectedModule = -1;
    this.message = "";
    this.layout();
  }

  layout(w2, h2) {
    const w = w2 ?? this.game.hudView.getWorldWidth();
    const h = h2 ?? this.game.hudView.getWorldHeight();
    const u = this.game.u;
    const pad = 16 * u;
    this.px = pad * 0.5;
    this.py = pad * 0.5;
    this.pw = w - pad;
    this.ph = h - pad;
    this.shipCx = w * 0.5;
    this.shipCy = h * 0.62;
    const rowH = Math.min(46 * u, (h * 0.28) / Math.max(1, this.rows.length));
    const gap = 5 * u;
    const top = h * 0.38;
    for (let i = 0; i < this.rows.length; i++) {
      this.rows[i].bounds.set(this.px + 22 * u, top - (i + 1) * rowH - i * gap,
        this.pw - 44 * u, rowH);
    }
    const bw = Math.min(w * 0.34, 150 * u);
    this.btnAction = new Button("", this.px + 22 * u, this.py + 16 * u, bw, 50 * u);
    this.btnBack = new Button("VOLVER", this.px + 22 * u + bw + 8 * u,
      this.py + 16 * u, bw, 50 * u);
  }

  handle() {
    if (this.btnAction == null) {
      this.layout();
    }
    if (this.game.tapped(this.btnBack)) {
      this.game.closeEquipment();
      return true;
    }
    // Ranuras: puntos sobre la silueta.
    const shipSize = 92 * this.game.u;
    for (let i = 0; i < 4; i++) {
      const slot = ShipSlotDef.slotFor(this.game.upgrades.shipClass(), i);
      if (slot == null) continue;
      const sx = this.shipCx + slot.localX * shipSize;
      const sy = this.shipCy + slot.localY * shipSize;
      if (this._tapCircle(sx, sy, 26 * this.game.u) && this.selectedSlot !== i) {
        this.selectedSlot = i;
        this.selectedModule = -1;
        this.message = "";
        return true;
      }
    }
    for (let i = 0; i < this.rows.length; i++) {
      if (this.game.tapped(this.rows[i])) {
        this.selectedModule = i;
        this.message = "";
        return true;
      }
    }
    if (this.game.tapped(this.btnAction)) {
      this._act();
      return true;
    }
    return false;
  }

  _act() {
    const module = this._selectedModule();
    if (module == null) {
      this.message = "ELIGE UN MODULO";
      return;
    }
    const installed = this.game.shipModuleSlot(module);
    if (installed >= 0) {
      if (this.game.removeShipModule(installed)) {
        this.message = "RETIRADO SIN REEMBOLSO";
        this.selectedSlot = installed;
      } else {
        this.message = "NO SE PUDO RETIRAR";
      }
      return;
    }
    if (!this.game.slotAccepts(this.selectedSlot, module)) {
      this.message = "RANURA NO COMPATIBLE";
      return;
    }
    if (this.game.upgrades.coins() < module.creditCost) {
      this.message = "SIN CREDITOS";
      return;
    }
    if (this.game.installShipModule(this.selectedSlot, module)) {
      this.message = "INSTALADO EN " + (this.selectedSlot + 1);
    } else {
      this.message = "NO SE PUDO INSTALAR";
    }
  }

  _selectedModule() {
    return this.selectedModule >= 0 && this.selectedModule < MODULE_DEFS.length
      ? MODULE_DEFS[this.selectedModule] : null;
  }

  previewModule() {
    return this.preview == null || this.preview.module == null
      ? "" : this.preview.module.displayName;
  }

  previewOk() {
    return this.preview != null && this.preview.ok();
  }

  previewThrust() {
    return this.preview == null ? 0 : this.preview.thrust;
  }

  previewThrustAfter() {
    return this.preview == null ? 0 : this.preview.thrustAfter;
  }

  _tapCircle(cx, cy, r) {
    const input = this.game.screenInput;
    if (!input.justTouched()) return false;
    for (let i = 0; i < 5; i++) {
      if (!input.isTouched(i)) continue;
      const x = input.getX(i);
      const y = input.getY(i);
      if ((x - cx) * (x - cx) + (y - cy) * (y - cy) <= r * r) return true;
    }
    return false;
  }

  draw(w, h) {
    if (this.btnAction == null) {
      this.layout(w, h);
    }
    const u = this.game.u;
    const shapes = this.shapes;
    shapes.begin(0);
    Visuals.skyGradient(shapes, 0, 0, w, h);
    shapes.end();

    this.batch.begin();
    Visuals.additive(this.batch);
    this.game.space.stars(0, h * 0.5, w, h, u, 0.7);
    this.batch.end();
    Visuals.normal(this.batch);
    shapes.begin(0);
    this.ui.grid(w, h, 80 * u, 0.014);
    this.ui.frame(this.px, this.py, this.pw, this.ph, 14 * u, PANEL_C, PANEL_EDGE, ACCENT);
    this.ui.divider(this.px + 22 * u, h - 96 * u, this.pw - 44 * u,
      PANEL_EDGE, ACCENT);
    // Silueta de TU nave: clase, categoría y daño de alas reales.
    const owned = this.moduleScratch;
    const lo = this.game.upgrades.loadout;
    for (let i = 0; i < owned.length; i++) {
      owned[i] = ShipModuleDef.byId(lo.module(i));
    }
    const playerShip = this.game.world.ship;
    const ownedCat = this.game.session.ownedShip != null
      ? this.game.session.ownedShip.category : SHIP_CATEGORY.USED;
    Ship._drawBody(shapes, this.shipCx, this.shipCy, 90, 92 * u, false, 1,
      this.game.time, playerShip.part[PART.WING_LEFT], playerShip.part[PART.WING_RIGHT],
      this.game.upgrades.shipClass(), ownedCat, owned);
    this._drawSlots();
    this._drawRows();
    this._drawPreviewPanel(w, h);
    const can = this._selectedModule() != null;
    this.ui.drawButton(this.btnAction, can ? BTN_PRIMARY : BTN_OFF, can);
    this.ui.drawButton(this.btnBack, BTN_SECONDARY, true);
    shapes.end();

    this.batch.begin();
    this.ui.textLeft("EQUIPAMIENTO", this.px + 24 * u, h - 30 * u, 0.94 * u,
      TEXT);
    this.ui.textRight(this.game.upgrades.coins() + " CR", this.px + this.pw - 24 * u,
      h - 30 * u, 0.82 * u, GOLD);
    this.ui.textLeftFit("CLASE " + this.game.upgrades.shipClass().displayName,
      this.px + 24 * u, h - 58 * u, 0.62 * u, this.pw * 0.6, TEXT_DIM);
    this.ui.textRight("RANURA " + (this.selectedSlot + 1) + " / 4",
      this.px + this.pw - 24 * u, h - 58 * u, 0.62 * u, ACCENT);
    this._drawRowTexts();
    this._drawPreview(w, h);
    this.ui.drawButtonText(this.btnAction, can);
    this.ui.drawButtonText(this.btnBack, true);
    if (this.message.length > 0) {
      this.ui.textCenteredFit(this.message, w * 0.5, this.py + 82 * u, 0.62 * u,
        this.pw - 40 * u, WARN);
    }
    this.batch.end();
  }

  _drawSlots() {
    const u = this.game.u;
    const shipSize = 92 * u;
    const shapes = this.shapes;
    for (let i = 0; i < 4; i++) {
      const slot = ShipSlotDef.slotFor(this.game.upgrades.shipClass(), i);
      if (slot == null) continue;
      const sx = this.shipCx + slot.localX * shipSize;
      const sy = this.shipCy + slot.localY * shipSize;
      const selected = i === this.selectedSlot;
      const installed = this.game.upgrades.loadout.moduleDef(i);
      const c = installed != null ? GOOD : TEXT_OFF;
      if (selected) {
        shapes.setColor(ACCENT.r, ACCENT.g, ACCENT.b, 0.22);
        shapes.circle(sx, sy, 30 * u);
      }
      shapes.setColor(c.r, c.g, c.b, 0.35);
      shapes.circle(sx, sy, 19 * u);
      shapes.setColor(c);
      shapes.circle(sx, sy, 13 * u);
      shapes.setColor(0.03, 0.05, 0.08, 0.9);
      shapes.circle(sx, sy, 7 * u);
    }
  }

  _drawRows() {
    const u = this.game.u;
    const shipClass = this.game.upgrades.shipClass();
    const slot = ShipSlotDef.slotFor(shipClass, this.selectedSlot);
    for (let i = 0; i < this.rows.length; i++) {
      const row = this.rows[i];
      const module = MODULE_DEFS[i];
      const compatible = slot != null && slot.accepts(module);
      const installed = this.game.shipModuleSlot(module) >= 0;
      const chosen = i === this.selectedModule;
      const fill = chosen ? CARD_SEL_C : CARD_C;
      this.ui.panel(row.bounds.x - 3 * u, row.bounds.y - 3 * u,
        row.bounds.width + 6 * u, row.bounds.height + 6 * u,
        6 * u, fill, chosen ? ACCENT
          : installed ? GOOD
            : compatible ? EDGE_C : BTN_OFF);
      this.ui.led(row.bounds.x + 14 * u,
        row.bounds.y + row.bounds.height * 0.5, 3 * u,
        installed ? GOOD : compatible ? ACCENT
          : LED_OFF);
    }
  }

  _drawRowTexts() {
    const u = this.game.u;
    const ui = this.ui;
    const shipClass = this.game.upgrades.shipClass();
    const slot = ShipSlotDef.slotFor(shipClass, this.selectedSlot);
    for (let i = 0; i < this.rows.length; i++) {
      const row = this.rows[i];
      const module = MODULE_DEFS[i];
      const compatible = slot != null && slot.accepts(module);
      const installed = this.game.shipModuleSlot(module) >= 0;
      const mid = row.bounds.y + row.bounds.height * 0.5;
      ui.textLeftFit(module.displayName, row.bounds.x + 28 * u,
        mid + 12 * u, 0.72 * u, row.bounds.width * 0.55,
        compatible || installed ? TEXT : TEXT_OFF);
      ui.textLeftFit(module.description, row.bounds.x + 28 * u,
        mid - 7 * u, 0.52 * u, row.bounds.width * 0.60,
        TEXT_DIM);
      const status = installed ? "INSTALADO"
        : compatible ? module.creditCost + " CR" : "NO COMPATIBLE";
      ui.textRight(status, row.bounds.x + row.bounds.width - 10 * u,
        mid + 4 * u, 0.58 * u,
        installed ? GOOD
          : compatible ? GOLD : TEXT_OFF);
    }
  }

  _drawPreviewPanel(w, h) {
    const u = this.game.u;
    const module = this._selectedModule();
    const y = h - 236 * u;
    this.ui.panel(this.px + 20 * u, y - 96 * u, this.pw - 40 * u, 118 * u, 6 * u,
      CARD_C, module == null ? EDGE_C : ACCENT);
  }

  _drawPreview(w, h) {
    const u = this.game.u;
    const ui = this.ui;
    const module = this._selectedModule();
    const y = h - 236 * u;
    if (module == null) {
      this.preview = null;
      ui.textLeftFit("FICHA DEL COMPONENTE", this.px + 32 * u,
        y + 6 * u, 0.60 * u, this.pw - 64 * u, TEXT_OFF);
      ui.textLeftFit("TOCA UNA RANURA Y UN MODULO",
        this.px + 32 * u, y - 20 * u, 0.54 * u, this.pw - 64 * u,
        TEXT_OFF);
      return;
    }
    const installedSlot = this.game.shipModuleSlot(module);
    const installing = installedSlot < 0;
    this.preview = LoadoutPreview.preview(this.game.upgrades, module,
      installing, installedSlot >= 0 ? installedSlot : this.selectedSlot,
      this.game.upgrades.shipClass());
    ui.textLeftFit(module.displayName, this.px + 32 * u, y + 4 * u,
      0.72 * u, this.pw * 0.55, TEXT);
    ui.textRight(installing ? "COSTE " + module.creditCost + " CR"
        : "INSTALADO R" + (installedSlot + 1),
      this.px + this.pw - 32 * u, y + 4 * u, 0.62 * u,
      installing ? GOLD : GOOD);
    ui.textLeftFit(this.preview.effectLabel(), this.px + 32 * u, y - 22 * u,
      0.54 * u, this.pw - 64 * u, ACCENT);
    const stats = "EMP " + Math.round(this.preview.thrust) + ">"
      + Math.round(this.preview.thrustAfter)
      + "  VEL " + Math.round(this.preview.maxSpeed) + ">"
      + Math.round(this.preview.maxSpeedAfter)
      + "  LASER " + this.preview.laserLevel + ">"
      + this.preview.laserLevelAfter
      + "  TRACT " + Math.round(this.preview.tractorRange) + ">"
      + Math.round(this.preview.tractorRangeAfter)
      + "  SENS " + Math.round(this.preview.sensorRange) + ">"
      + Math.round(this.preview.sensorRangeAfter);
    ui.textLeftFit(stats, this.px + 32 * u, y - 46 * u, 0.48 * u,
      this.pw - 64 * u, TEXT_DIM);
    if (!this.preview.ok()) {
      ui.textLeftFit(this.preview.error, this.px + 32 * u, y - 72 * u,
        0.54 * u, this.pw - 64 * u, WARN);
    }
    this.btnAction.label = installing ? "INSTALAR" : "RETIRAR";
  }
}
