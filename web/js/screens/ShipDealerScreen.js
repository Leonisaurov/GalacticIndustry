// Concesionario de naves (ShipDealerScreen): presupuesto visible,
// chatarra/usadas/nuevas, inspección, paquetes, compra personalizada con
// combustible inicial y validación de configuraciones viables.
import { Color } from "../gdx/Color.js";
import { MathUtils } from "../gdx/MathUtils.js";
import { Button } from "../ui/Button.js";
import { SHIP_CATEGORY } from "../core/ShipSpec.js";
import { ShipModuleDef, SHIP_MODULES } from "../core/ShipModuleDef.js";
import { ShipLoadout, MODULE_SLOTS } from "../core/ShipLoadout.js";
import { ShipSlotDef } from "../core/ShipSlotDef.js";
import { Ship } from "../core/Ship.js";
import { PART, PART_MAX } from "../core/ShipConstants.js";
import {
  Visuals, ACCENT, BTN_PRIMARY, BTN_SECONDARY, BTN_WARM, BTN_OFF,
  GOLD, GOOD, INFO, PANEL_EDGE, TEXT, TEXT_DIM, TEXT_OFF, WARN,
} from "../render/Visuals.js";

const PANEL_C = new Color(0.030, 0.042, 0.058, 0.95);
const CARD_C = new Color(0.060, 0.080, 0.100, 0.94);
const CARD_SEL_C = new Color(0.12, 0.115, 0.085, 0.96);
const EDGE_C = new Color(0.24, 0.33, 0.40, 0.50);

const categoryDot = (category) =>
  category === SHIP_CATEGORY.SCRAP ? WARN : category === SHIP_CATEGORY.NEW ? GOOD : INFO;

export class ShipDealerScreen {
  constructor(game, ui, batch, shapes) {
    this.game = game;
    this.ui = ui;
    this.batch = batch;
    this.shapes = shapes;
    this.rows = [];
    this.btnBuy = null;
    this.btnInspect = null;
    this.btnBack = null;
    this.btnFuelMinus = null;
    this.btnFuelPlus = null;
    this.btnRescue = null;
    this.btnModAdd = null;
    this.btnModRemove = null;
    this.extras = [];
    this.specModuleScratch = new Array(MODULE_SLOTS).fill(null);
    this.selected = 0;
    this.fuelUnits = 120;
    this.message = "";
    this.px = 0; this.py = 0; this.pw = 0; this.ph = 0;
  }

  enter() {
    this.selected = 0;
    this.fuelUnits = 120;
    this.extras = [];
    this.message = "";
    this.layout();
    this._clampFuel();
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
    this.rows = [];
    const count = this._market() == null ? 0 : this._market().size();
    const gap = 5 * u;
    const dividerY = h - 92 * u;
    const detailTop = dividerY - 14 * u;
    const detailH = 196 * u;
    const detailBottom = detailTop - detailH;
    const rowsTop = detailBottom - 12 * u;
    const rowsBottom = this.py + 156 * u;
    const avail = Math.max(40 * u, rowsTop - rowsBottom);
    const rowH = count === 0 ? 56 * u
      : Math.min(56 * u, (avail - (count - 1) * gap) / count);
    for (let i = 0; i < count; i++) {
      this.rows.push(new Button("", this.px + 20 * u, rowsTop - (i + 1) * rowH - i * gap,
        this.pw - 40 * u, rowH));
    }
    const bw = Math.min(w * 0.30, 132 * u);
    this.btnInspect = new Button("INSPECCIONAR", this.px + 20 * u, this.py + 106 * u,
      bw, 44 * u);
    this.btnBuy = new Button("COMPRAR", this.px + 20 * u + bw + 6 * u,
      this.py + 106 * u, bw, 44 * u);
    this.btnBack = new Button("VOLVER", this.px + 20 * u + (bw + 6 * u) * 2,
      this.py + 106 * u, Math.min(bw, this.pw - 40 * u - (bw + 6 * u) * 2),
      44 * u);
    this.btnFuelMinus = new Button("-", this.px + 20 * u, this.py + 52 * u, 44 * u, 40 * u);
    this.btnFuelPlus = new Button("+", this.px + 20 * u + 50 * u, this.py + 52 * u,
      44 * u, 40 * u);
    this.btnModAdd = new Button("MOD +", this.px + 20 * u + 104 * u, this.py + 52 * u,
      70 * u, 40 * u);
    this.btnModRemove = new Button("MOD -", this.px + 20 * u + 180 * u,
      this.py + 52 * u, 70 * u, 40 * u);
    this.btnRescue = new Button("NAVE DE SERVICIO", this.px + 20 * u, this.py + 6 * u,
      Math.min(190 * u, this.pw * 0.44), 40 * u);
  }

  _market() {
    return this.game.session == null ? null : this.game.session.shipMarket;
  }

  _offer() {
    const market = this._market();
    return market == null ? null : market.offer(this.selected);
  }

  _clampFuel() {
    const offer = this._offer();
    if (offer == null) {
      this.fuelUnits = 0;
      return;
    }
    const cap = Math.floor(offer.spec.fuelCapacity);
    this.fuelUnits = MathUtils.clamp(this.fuelUnits, 60, cap);
  }

  handle() {
    if (this.btnBuy == null) {
      this.layout();
    }
    if (this.game.tapped(this.btnBack)) {
      this.game.closeShipDealer();
      return true;
    }
    for (let i = 0; i < this.rows.length; i++) {
      if (this.game.tapped(this.rows[i])) {
        this.selected = i;
        this._clampFuel();
        this.message = "";
        return true;
      }
    }
    if (this.game.tapped(this.btnInspect)) {
      this._inspect();
      return true;
    }
    if (this.game.tapped(this.btnFuelMinus)) {
      this.fuelUnits = Math.max(60, this.fuelUnits - 10);
      return true;
    }
    if (this.game.tapped(this.btnFuelPlus)) {
      this.fuelUnits = Math.min(Math.floor(this._offer() == null ? 60
        : this._offer().spec.fuelCapacity), this.fuelUnits + 10);
      return true;
    }
    if (this.game.tapped(this.btnModAdd)) {
      this._addExtraModule();
      return true;
    }
    if (this.game.tapped(this.btnModRemove)) {
      if (this.extras.length > 0) {
        this.extras.pop();
        this.message = "";
      }
      return true;
    }
    if (this.game.tapped(this.btnBuy)) {
      this._buy();
      return true;
    }
    if (this._needsRescue() && this.game.tapped(this.btnRescue)) {
      if (this.game.grantServiceShip()) {
        this.message = "NAVE DE SERVICIO ENTREGADA";
      }
      return true;
    }
    return false;
  }

  _inspect() {
    const offer = this._offer();
    if (offer == null) return;
    if (offer.inspected) {
      this.message = "YA INSPECCIONADA";
      return;
    }
    if (offer.inspect(this.game.upgrades)) {
      this.message = "INSPECCION COMPLETADA";
    } else {
      this.message = "SIN CREDITOS PARA INSPECCION";
    }
  }

  _buy() {
    const offer = this._offer();
    if (offer == null) return;
    if (this.game.session.hasShip) {
      this.message = "YA TIENES NAVE";
      return;
    }
    const cost = this.game.session.purchaseCost(offer, this.fuelUnits) + this._extraCost();
    if (this.game.upgrades.coins() < cost) {
      this.message = "SIN CREDITOS";
      return;
    }
    if (this.fuelUnits < 60) {
      this.message = "COMBUSTIBLE MINIMO 60 UM";
      return;
    }
    if (this.game.purchaseShip(offer, this.fuelUnits, this.extras)) {
      this.message = "NAVE COMPRADA";
      this.game.closeShipDealer();
    } else {
      this.message = "NO SE PUDO COMPRAR";
    }
  }

  /** Añade el siguiente módulo compatible que no venga ya en la nave. */
  _addExtraModule() {
    const offer = this._offer();
    if (offer == null || this.extras.length >= MODULE_SLOTS) return;
    for (const def of SHIP_MODULES) {
      if (offer.spec.hasModule(def) || this.extras.some((e) => e === def)) {
        continue;
      }
      if (!ShipSlotDef.slotFor(offer.spec.shipClass,
          this.extras.length).accepts(def)) {
        continue;
      }
      this.extras.push(def);
      this.message = "";
      return;
    }
    this.message = "SIN MODULO COMPATIBLE";
  }

  _extraCost() {
    let cost = 0;
    for (const e of this.extras) cost += e.creditCost;
    return cost;
  }

  offerCount() {
    return this._market() == null ? 0 : this._market().size();
  }

  selectedCategory() {
    return this._offer() == null ? "" : this._offer().spec.category;
  }

  selectedPrice() {
    return this._offer() == null ? 0 : this._offer().spec.price;
  }

  selectedInspected() {
    return this._offer() != null && this._offer().inspected;
  }

  extraCount() {
    return this.extras.length;
  }

  _needsRescue() {
    if (this.game.session == null || this.game.session.hasShip || this._market() == null
        || this._market().cheapest() == null) {
      return false;
    }
    const cheapest = this._market().cheapest().spec.price + 60;
    return this.game.upgrades.coins() < cheapest;
  }

  draw(w, h) {
    if (this.btnBuy == null) {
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
    this.ui.divider(this.px + 22 * u, h - 92 * u, this.pw - 44 * u,
      PANEL_EDGE, ACCENT);
    this._drawRows();
    this._drawDetailPanel(h);
    this.ui.drawButton(this.btnInspect, BTN_SECONDARY, true);
    this.ui.drawButton(this.btnBuy, BTN_PRIMARY, !this.game.session.hasShip);
    this.ui.drawButton(this.btnBack, BTN_SECONDARY, true);
    this.ui.drawButton(this.btnFuelMinus, BTN_SECONDARY, true);
    this.ui.drawButton(this.btnFuelPlus, BTN_SECONDARY, true);
    this.ui.drawButton(this.btnModAdd, BTN_SECONDARY, true);
    this.ui.drawButton(this.btnModRemove, BTN_SECONDARY, true);
    if (this._needsRescue()) {
      this.ui.drawButton(this.btnRescue, BTN_WARM, true);
    }
    shapes.end();

    this.batch.begin();
    this.ui.textLeft("CONCESIONARIO", this.px + 24 * u, h - 30 * u, 0.94 * u,
      TEXT);
    this.ui.textRight(this.game.upgrades.coins() + " CR", this.px + this.pw - 24 * u,
      h - 30 * u, 0.84 * u, GOLD);
    this.ui.textLeftFit("PRESUPUESTO DE ARRANQUE 1200 CR   GARANTIA DE MOVILIDAD",
      this.px + 24 * u, h - 58 * u, 0.56 * u, this.pw - 48 * u,
      TEXT_OFF);
    this._drawRowTexts();
    this._drawDetail(w, h);
    this.ui.drawButtonText(this.btnInspect, true);
    this.ui.drawButtonText(this.btnBuy, true);
    this.ui.drawButtonText(this.btnBack, true);
    this.ui.drawButtonText(this.btnFuelMinus, true);
    this.ui.drawButtonText(this.btnFuelPlus, true);
    this.ui.drawButtonText(this.btnModAdd, true);
    this.ui.drawButtonText(this.btnModRemove, true);
    if (this._needsRescue()) {
      this.ui.drawButtonText(this.btnRescue, true);
    }
    if (this.message.length > 0) {
      this.ui.textCenteredFit(this.message, w * 0.5, this.py + 172 * u, 0.62 * u,
        this.pw - 40 * u, WARN);
    }
    this.batch.end();
  }

  _drawRows() {
    const u = this.game.u;
    for (let i = 0; i < this.rows.length; i++) {
      const row = this.rows[i];
      const offer = this._market().offer(i);
      const chosen = i === this.selected;
      this.ui.panel(row.bounds.x - 3 * u, row.bounds.y - 3 * u,
        row.bounds.width + 6 * u, row.bounds.height + 6 * u,
        6 * u, chosen ? CARD_SEL_C : CARD_C,
        chosen ? ACCENT : EDGE_C);
      const dot = categoryDot(offer.spec.category);
      this.ui.led(row.bounds.x + 14 * u,
        row.bounds.y + row.bounds.height * 0.5, 3.4 * u, dot);
    }
  }

  _drawRowTexts() {
    const u = this.game.u;
    const ui = this.ui;
    for (let i = 0; i < this.rows.length; i++) {
      const row = this.rows[i];
      const offer = this._market().offer(i);
      const mid = row.bounds.y + row.bounds.height * 0.5;
      ui.textLeftFit(offer.spec.label, row.bounds.x + 28 * u,
        mid + 14 * u, 0.70 * u, row.bounds.width * 0.55,
        TEXT);
      let detail;
      if (offer.inspected) {
        detail = offer.spec.categoryLabel() + "  CASCO "
          + offer.spec.conditionLabel() + "  "
          + Math.round(offer.spec.fuelCapacity) + " UM  MODS "
          + offer.spec.moduleCount();
      } else {
        detail = "???   CASCO ???   ??? UM  MODS ???";
      }
      ui.textLeftFit(detail, row.bounds.x + 28 * u, mid - 8 * u,
        0.52 * u, row.bounds.width * 0.66, TEXT_DIM);
      ui.textRight(offer.spec.price + " CR",
        row.bounds.x + row.bounds.width - 12 * u, mid + 6 * u,
        0.72 * u, GOLD);
    }
  }

  /** Fondo del panel de detalle; se dibuja en la pasada de formas. */
  _drawDetailPanel(h) {
    const u = this.game.u;
    const dividerY = h - 92 * u;
    const top = dividerY - 14 * u;
    const bottom = top - 196 * u;
    this.ui.panel(this.px + 20 * u, bottom, this.pw - 40 * u,
      Math.max(0, top - bottom), 6 * u, CARD_C, EDGE_C);
    // Vista previa de la nave a la derecha del panel.
    const offer = this._offer();
    if (offer != null) {
      const spec = offer.spec;
      const known = offer.inspected;
      const previewCx = this.px + this.pw - 148 * u;
      const previewCy = top - 86 * u;
      const previewSize = 84 * u;
      const owned = this.specModuleScratch;
      for (let i = 0; i < owned.length; i++) {
        owned[i] = i < spec.modules.length ? ShipModuleDef.byId(spec.modules[i]) : null;
      }
      // Contrato de revelado (UPD-007.md:208-210): sin inspección no se
      // revela desgaste ni módulos, así que la silueta oscura pasa alas
      // prístinas en lugar de las alas dañadas reales de la oferta.
      Ship._drawBody(this.shapes, previewCx, previewCy, 90, previewSize, false,
        known ? 1 : 0.16, this.game.time,
        known ? spec.parts[PART.WING_LEFT] : PART_MAX,
        known ? spec.parts[PART.WING_RIGHT] : PART_MAX,
        spec.shipClass, known ? spec.category : SHIP_CATEGORY.NEW,
        known ? owned : null);
    }
  }

  _drawDetail(w, h) {
    const u = this.game.u;
    const ui = this.ui;
    const offer = this._offer();
    const dividerY = h - 92 * u;
    const top = dividerY - 22 * u;
    if (offer == null) {
      ui.textLeft("SIN OFERTAS", this.px + 32 * u, top - 24 * u,
        0.66 * u, TEXT_OFF);
      return;
    }
    const spec = offer.spec;
    const known = offer.inspected;
    const textW = this.pw - 300 * u;
    let y = top - 6 * u;
    ui.textLeftFit(spec.label, this.px + 32 * u, y, 0.72 * u,
      textW, TEXT);
    ui.textRight(known ? "INSPECCIONADA" : "SIN INSPECCION",
      this.px + this.pw - 32 * u, y, 0.56 * u,
      known ? GOOD : WARN);
    y -= 24 * u;
    if (!known) {
      ui.textCenteredFit("?", this.px + this.pw - 148 * u, top - 96 * u,
        1.5 * u, 40 * u, TEXT_DIM);
    }
    ui.textLeftFit(known ? spec.description : "DATOS OCULTOS: requiere inspeccion (15 CR)",
      this.px + 32 * u, y, 0.48 * u, textW, TEXT_DIM);
    y -= 24 * u;
    if (!known) {
      ui.textLeftFit("CLASE " + spec.shipClass.displayName
          + "   CATEGORIA ???   CASCO ???",
        this.px + 32 * u, y, 0.52 * u, textW, TEXT);
      y -= 20 * u;
      ui.textLeftFit("EFICIENCIA ???   MASA ???   BODEGA ??? UM",
        this.px + 32 * u, y, 0.52 * u, textW, TEXT);
      y -= 20 * u;
      ui.textLeftFit("MODULOS: ???",
        this.px + 32 * u, y, 0.48 * u, textW, TEXT_DIM);
      y -= 20 * u;
    } else {
      ui.textLeftFit("CLASE " + spec.shipClass.displayName
          + "   CASCO " + Math.round(spec.hull)
          + "   DEPOSITO " + Math.round(spec.fuelCapacity) + " UM",
        this.px + 32 * u, y, 0.52 * u, textW, TEXT);
      y -= 20 * u;
      ui.textLeftFit("EFICIENCIA x" + spec.efficiency.toFixed(2)
          + "   MASA x" + spec.massFactor.toFixed(2)
          + "   BODEGA " + Math.round(spec.cargoCapacity) + " UM",
        this.px + 32 * u, y, 0.52 * u, textW, TEXT);
      y -= 20 * u;
      let mods = "MODULOS: ";
      if (spec.moduleCount() === 0) {
        mods += "NINGUNO";
      } else {
        for (let i = 0; i < spec.modules.length; i++) {
          if (i > 0) mods += ", ";
          mods += String(spec.modules[i]).toUpperCase();
        }
      }
      ui.textLeftFit(mods, this.px + 32 * u, y, 0.48 * u,
        textW, TEXT_DIM);
      y -= 20 * u;
    }
    let extra = "";
    for (let i = 0; i < this.extras.length; i++) {
      if (i > 0) extra += ", ";
      extra += this.extras[i].displayName;
    }
    ui.textLeftFit("EXTRA: " + (this.extras.length === 0 ? "NINGUNO" : extra),
      this.px + 32 * u, y, 0.48 * u, textW, ACCENT);
    y -= 20 * u;
    ui.textLeftFit("COMBUSTIBLE INICIAL " + this.fuelUnits + " UM   COSTE "
        + (this.game.session.purchaseCost(offer, this.fuelUnits) + this._extraCost())
        + " CR", this.px + 32 * u, y, 0.54 * u, textW,
      GOLD);
    if (this._needsRescue()) {
      ui.textLeftFit("SALDO INSUFICIENTE: LA NODRIZA OFRECE NAVE DE SERVICIO",
        this.px + 32 * u, y - 20 * u, 0.48 * u, this.pw - 64 * u,
        WARN);
    }
  }
}
