// Pantalla de gestión de la estación personal (StationManagementScreen):
// ranuras y módulos, construcción, ampliación, descarga de la bodega y
// reparación. Todo servicio depende de los módulos construidos; la plataforma
// vacía no ofrece nada.
import { Color } from "../gdx/Color.js";
import { MathUtils } from "../gdx/MathUtils.js";
import { Button } from "../ui/Button.js";
import { MODULE_DEF } from "../core/ModuleDef.js";
import { PlayerStation } from "../core/PlayerStation.js";
import {
  Visuals, ACCENT, BTN_PRIMARY, BTN_SECONDARY, BTN_WARM, GOLD, GOOD, LED_OFF,
  PANEL_EDGE, STEEL_LIGHT, TEXT, TEXT_DIM, TEXT_OFF, INFO, WARN, BTN_OFF,
} from "../render/Visuals.js";

const PANEL_C = new Color(0.030, 0.042, 0.058, 0.95);
const CARD_C = new Color(0.060, 0.080, 0.100, 0.94);
const CARD_SEL_C = new Color(0.110, 0.115, 0.100, 0.96);
const CARD_EDGE_C = new Color(0.24, 0.33, 0.40, 0.50);

const CATALOG = [MODULE_DEF.STORAGE, MODULE_DEF.REPAIR, MODULE_DEF.REFINERY, MODULE_DEF.MARKET];
const catalogValues = CATALOG;

export class StationManagementScreen {
  constructor(game, ui, batch, shapes, space) {
    this.game = game;
    this.ui = ui;
    this.batch = batch;
    this.shapes = shapes;
    this.space = space;
    this.slotButtons = [];
    this.catalogButtons = [];
    this.catalog = CATALOG;
    this.btnBuild = null;
    this.btnUpgrade = null;
    this.btnDeposit = null;
    this.btnRepair = null;
    this.btnUndock = null;
    this.btnRefine = null;
    this.btnMarket = null;
    this.btnEnter = null;
    this.selectedSlot = 0;
    this.selectedCatalog = 0;
    this.fromInterior = false;
    this.message = "";
    this.px = 0; this.py = 0; this.pw = 0; this.ph = 0;
    this.listTop = 0; this.rowH = 0; this.rowGap = 0;
  }

  enter(fromInterior = false) {
    this.fromInterior = fromInterior;
    this.selectedSlot = 0;
    this.selectedCatalog = 0;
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

    this.listTop = h - 116 * u;
    const bottom = this.py + 280 * u;
    this.rowGap = 6 * u;
    this.rowH = Math.max(34 * u, Math.min(200 * u,
      (this.listTop - bottom - 5 * this.rowGap) / 6));
    this.slotButtons = [];
    for (let i = 0; i < PlayerStation.SLOTS; i++) {
      const top = this.listTop - i * (this.rowH + this.rowGap);
      this.slotButtons.push(new Button("", this.px + 20 * u, top - this.rowH,
        this.pw - 40 * u, this.rowH));
    }
    const catW = (this.pw - 40 * u) / 4;
    this.catalogButtons = [];
    for (let i = 0; i < 4; i++) {
      this.catalogButtons.push(new Button("", this.px + 20 * u + i * catW,
        this.py + 226 * u, catW - 4 * u, 40 * u));
    }
    const halfW = (this.pw - 48 * u) * 0.5;
    this.btnBuild = new Button("CONSTRUIR", this.px + 20 * u, this.py + 176 * u,
      halfW, 42 * u);
    this.btnUpgrade = new Button("MEJORAR", this.px + 20 * u + halfW + 8 * u,
      this.py + 176 * u, halfW, 42 * u);
    this.btnRefine = new Button("REFINAR", this.px + 20 * u, this.py + 128 * u,
      halfW, 42 * u);
    this.btnMarket = new Button("MERCADO", this.px + 20 * u + halfW + 8 * u,
      this.py + 128 * u, halfW, 42 * u);
    this.btnDeposit = new Button("DESCARGAR", this.px + 20 * u, this.py + 80 * u,
      halfW, 42 * u);
    this.btnRepair = new Button("REPARAR", this.px + 20 * u + halfW + 8 * u,
      this.py + 80 * u, halfW, 42 * u);
    this.btnUndock = new Button(this.fromInterior ? "VOLVER" : "DESPEGAR",
      this.px + 20 * u, this.py + 28 * u, this.pw - 40 * u, 44 * u);
    this.btnEnter = new Button("ENTRAR", this.px + this.pw - 118 * u, h - 62 * u,
      98 * u, 44 * u);
  }

  selectedSlotValue() { return this.selectedSlot; }
  messageValue() { return this.message; }

  handle() {
    if (this.btnUndock == null) {
      this.layout();
    }
    if (!this.fromInterior && this.game.tapped(this.btnEnter)) {
      this.game.enterInterior();
      return true;
    }
    if (this.game.tapped(this.btnUndock)) {
      this.game.managementBack();
      return true;
    }
    for (let i = 0; i < this.slotButtons.length; i++) {
      if (this.game.tapped(this.slotButtons[i])) {
        this.selectedSlot = i;
        this.message = "";
        return true;
      }
    }
    for (let i = 0; i < this.catalogButtons.length; i++) {
      if (this.game.tapped(this.catalogButtons[i])) {
        this.selectedCatalog = i;
        this.message = "";
        return true;
      }
    }
    if (this.game.tapped(this.btnBuild)) {
      this._build();
      return true;
    }
    if (this.game.tapped(this.btnUpgrade)) {
      this._upgrade();
      return true;
    }
    if (this.game.tapped(this.btnDeposit)) {
      this._deposit();
      return true;
    }
    if (this.game.tapped(this.btnRepair)) {
      this._repair();
      return true;
    }
    if (this.game.tapped(this.btnRefine)) {
      this._refine();
      return true;
    }
    if (this.game.tapped(this.btnMarket)) {
      this._marketMessage();
      return true;
    }
    return false;
  }

  _build() {
    if (this.game.session.playerStation.moduleAt(this.selectedSlot) != null) {
      this.message = "RANURA OCUPADA";
      return;
    }
    const result = this.game.session.playerStation.build(
      this.selectedSlot, this.catalog[this.selectedCatalog], this.game.upgrades,
      this.game.world.ship.cargo);
    this.message = result.ok ? "CONSTRUIDO" : result.error;
    if (result.ok) {
      this.game.playSfx("MODULE");
      this.game.saveRun();
    }
  }

  _upgrade() {
    const result = this.game.session.playerStation.upgrade(
      this.selectedSlot, this.game.upgrades, this.game.world.ship.cargo);
    this.message = result.ok ? "MEJORADO" : result.error;
    if (result.ok) {
      this.game.playSfx("MODULE");
      this.game.saveRun();
    }
  }

  _deposit() {
    const moved = this.game.session.playerStation.depositAll(
      this.game.world.ship.cargo);
    this.message = moved > 0 ? "DESCARGADAS " + moved + " UM" : "ALMACEN NO DISPONIBLE";
    if (moved > 0) {
      this.game.saveRun();
    }
  }

  _refine() {
    const batches = this.game.session.playerStation.refine(
      this.game.world.ship.cargo, this.game.world.ship, this.game.session.pilot);
    if (batches > 0) {
      this.message = "REFINADOS " + batches + " LOTES";
      this.game.saveRun();
    } else {
      this.message = "SIN REFINERIA O SIN HIELO";
    }
  }

  _marketMessage() {
    const market = this.game.session.playerStation.tradeMarket();
    if (market == null) {
      this.message = "SIN MERCADO";
    } else {
      this.game.openPlayerMarket();
    }
  }

  _repair() {
    if (this.game.session.playerStation.repairAll(this.game.world.ship,
        this.game.upgrades)) {
      this.game.session.lifeSupport.repairBreach();
      this.message = "NAVE REPARADA";
      this.game.saveRun();
    } else {
      this.message = "SIN TALLER O SIN DANOS";
    }
  }

  _servicesText() {
    let text = "";
    const ps = this.game.session.playerStation;
    if (ps.storage()) text += "ALM ";
    if (ps.repair()) text += "TAL ";
    if (ps.refinery()) text += "REF ";
    if (ps.market()) text += "MER ";
    return text.length === 0 ? "NINGUNO" : text.trim();
  }

  draw(w, h) {
    if (this.btnUndock == null) {
      this.layout(w, h);
    }
    const u = this.game.u;
    const camX = this.game.time * 9 * u;
    const camY = this.game.time * 4 * u;
    const shapes = this.shapes;
    const batch = this.batch;
    const ui = this.ui;

    shapes.begin(0);
    Visuals.skyGradient(shapes, 0, 0, w, h);
    shapes.end();
    batch.begin();
    Visuals.additive(batch);
    this.space.stars(w * 0.5 + camX, h * 0.5 + camY, w, h, u, 0.8);
    batch.end();
    Visuals.normal(batch);

    shapes.begin(0);
    ui.grid(w, h, 80 * u, 0.018);
    ui.frame(this.px, this.py, this.pw, this.ph, 14 * u, PANEL_C, PANEL_EDGE, ACCENT);
    ui.divider(this.px + 22 * u, h - 112 * u, this.pw - 44 * u,
      PANEL_EDGE, ACCENT);
    for (let i = 0; i < this.slotButtons.length; i++) {
      const b = this.slotButtons[i];
      const module = this.game.session.playerStation.moduleAt(i);
      ui.panel(b.bounds.x - 4 * u, b.bounds.y - 4 * u,
        b.bounds.width + 8 * u, b.bounds.height + 8 * u,
        7 * u, i === this.selectedSlot ? CARD_SEL_C : CARD_C,
        i === this.selectedSlot ? ACCENT : CARD_EDGE_C);
      const mid = b.bounds.y + b.bounds.height * 0.5;
      ui.led(b.bounds.x + 16 * u, mid, 3.2 * u,
        module == null ? LED_OFF : GOOD);
      this._drawModuleIcon(i, b.bounds.x + 42 * u, mid, 11 * u,
        module == null ? TEXT_OFF : ACCENT);
      shapes.setColor(0, 0, 0, 0.30);
      shapes.rect(b.bounds.x + 64 * u, b.bounds.y + 10 * u, 1.2 * u,
        b.bounds.height - 20 * u);
      if (module != null) {
        ui.drawLevelPips(b.bounds.x + 76 * u, b.bounds.y + 14 * u,
          module.level());
      }
      if (i === this.selectedSlot) {
        shapes.setColor(ACCENT);
        shapes.rect(b.bounds.x + 2 * u, b.bounds.y + 10 * u,
          3 * u, b.bounds.height - 20 * u);
      }
    }
    for (let i = 0; i < this.catalogButtons.length; i++) {
      const can = this.game.session.playerStation.moduleAt(this.selectedSlot) == null
        && this.selectedCatalog === i;
      ui.drawButton(this.catalogButtons[i],
        can ? BTN_PRIMARY : BTN_SECONDARY, true);
      const bx = this.catalogButtons[i].bounds.x;
      const by = this.catalogButtons[i].bounds.y;
      this._drawModuleChipIcon(i, bx + 17 * u, by + 20 * u, 8 * u,
        can ? ACCENT : STEEL_LIGHT);
      ui.led(bx + this.catalogButtons[i].bounds.width - 12 * u,
        by + 20 * u, 2.6 * u,
        can ? ACCENT : LED_OFF);
    }
    ui.drawButton(this.btnBuild, BTN_PRIMARY,
      this.game.session.playerStation.moduleAt(this.selectedSlot) == null);
    ui.drawButton(this.btnUpgrade, BTN_SECONDARY,
      this.game.session.playerStation.moduleAt(this.selectedSlot) != null);
    ui.drawButton(this.btnDeposit, BTN_SECONDARY,
      this.game.session.playerStation.storage());
    ui.drawButton(this.btnRefine, BTN_SECONDARY,
      this.game.session.playerStation.refinery());
    ui.drawButton(this.btnMarket, BTN_SECONDARY,
      this.game.session.playerStation.market());
    ui.drawButton(this.btnRepair, BTN_WARM,
      this.game.session.playerStation.repair());
    ui.divider(this.px + 20 * u, this.py + 76 * u, this.pw - 40 * u,
      PANEL_EDGE, ACCENT);
    ui.drawButton(this.btnUndock, BTN_PRIMARY, true);
    if (!this.fromInterior) {
      ui.drawButton(this.btnEnter, BTN_SECONDARY, true);
    }
    shapes.end();

    batch.begin();
    ui.textLeft("ESTACION PERSONAL", this.px + 24 * u, h - 32 * u,
      0.94 * u, TEXT);
    ui.textLeft("CONSOLA DE GESTION", this.px + 24 * u, h - 54 * u,
      0.54 * u, TEXT_OFF);
    ui.textLeftFit("SERVICIOS " + this._servicesText()
        + "   ALMACEN " + Math.round(
          this.game.session.playerStation.stationStorage().totalUnits())
        + "/" + Math.round(this.game.session.playerStation.storageCapacity())
        + " UM",
      this.px + 24 * u, h - 78 * u, 0.66 * u, this.pw - 48 * u,
      TEXT_DIM);
    ui.textLeft("MODULOS " + this.game.session.playerStation.moduleCount()
        + "/" + PlayerStation.SLOTS,
      this.px + 24 * u, h - 100 * u, 0.62 * u, TEXT_OFF);
    if (this.message.length > 0) {
      ui.textRight(this.message, this.px + this.pw - 24 * u, h - 100 * u, 0.62 * u,
        ACCENT);
    }
    this._drawSlots();
    this._drawFooter();
    batch.end();
  }

  _drawModuleIcon(slot, cx, cy, r, c) {
    const module = this.game.session.playerStation.moduleAt(slot);
    if (module == null) {
      this.ui.drawCargoIcon(cx, cy, r, c);
      return;
    }
    switch (module.def) {
      case MODULE_DEF.STORAGE:
        this.ui.drawCargoIcon(cx, cy, r, c);
        break;
      case MODULE_DEF.REPAIR:
        this.ui.drawGearIcon(cx, cy, r, c);
        break;
      case MODULE_DEF.REFINERY:
        this.ui.drawEnergyIcon(cx, cy, r, c);
        break;
      default:
        this.ui.drawOreIcon(cx, cy, r, c);
        break;
    }
  }

  _drawModuleChipIcon(index, cx, cy, r, c) {
    switch (this.catalog[index]) {
      case MODULE_DEF.STORAGE:
        this.ui.drawCargoIcon(cx, cy, r, c);
        break;
      case MODULE_DEF.REPAIR:
        this.ui.drawGearIcon(cx, cy, r, c);
        break;
      case MODULE_DEF.REFINERY:
        this.ui.drawEnergyIcon(cx, cy, r, c);
        break;
      default:
        this.ui.drawOreIcon(cx, cy, r, c);
        break;
    }
  }

  _drawSlots() {
    const u = this.game.u;
    const ui = this.ui;
    for (let i = 0; i < this.slotButtons.length; i++) {
      const b = this.slotButtons[i];
      const module = this.game.session.playerStation.moduleAt(i);
      const x = b.bounds.x + 76 * u;
      const mid = b.bounds.y + b.bounds.height * 0.5;
      const titleY = mid + 18 * u;
      const descY = mid - 10 * u;
      if (module == null) {
        ui.textLeftFit("RANURA " + (i + 1) + "   VACIA", x, titleY,
          0.86 * u, b.bounds.width * 0.7, TEXT_OFF);
        ui.textLeftFit("Elige modulo abajo y pulsa CONSTRUIR", x, descY,
          0.60 * u, b.bounds.width, TEXT_DIM);
      } else {
        ui.textLeftFit(module.def.displayName, x, titleY, 0.90 * u,
          b.bounds.width * 0.52, TEXT);
        ui.textLeftFit(module.def.description, x, descY, 0.62 * u,
          b.bounds.width * 0.58, TEXT_DIM);
        ui.textRight("NV." + module.level(), b.bounds.x + b.bounds.width - 24 * u,
          titleY, 0.76 * u, ACCENT);
        if (module.canUpgrade()) {
          ui.textRight("MEJORA " + module.upgradeCredits() + " CR",
            b.bounds.x + b.bounds.width - 24 * u, descY,
            0.58 * u, GOLD);
        } else {
          ui.textRight("NIVEL MAXIMO", b.bounds.x + b.bounds.width - 24 * u,
            descY, 0.58 * u, TEXT_OFF);
        }
      }
    }
  }

  _drawFooter() {
    const u = this.game.u;
    const ui = this.ui;
    for (let i = 0; i < this.catalogButtons.length; i++) {
      const b = this.catalogButtons[i];
      const mid = b.bounds.y + b.bounds.height * 0.5;
      ui.textLeftMiddle(this.catalog[i].displayName, b.bounds.x + 34 * u,
        mid, 0.62 * u,
        this.selectedCatalog === i ? GOLD : TEXT_DIM);
      ui.textRightMiddle(String(this.catalog[i].creditCost),
        b.bounds.x + b.bounds.width - 24 * u, mid,
        0.54 * u, this.selectedCatalog === i ? GOLD : TEXT_OFF);
    }
    ui.drawButtonText(this.btnBuild, true);
    ui.drawButtonText(this.btnUpgrade, true);
    ui.drawButtonText(this.btnDeposit, true);
    ui.drawButtonText(this.btnRepair, true);
    ui.drawButtonText(this.btnRefine, true);
    ui.drawButtonText(this.btnMarket, true);
    ui.drawButtonText(this.btnUndock, true);
    if (!this.fromInterior) {
      ui.drawButtonText(this.btnEnter, true);
    }
  }
}
