// Pantalla de mercado de la estación (MarketScreen): lista de minerales con
// stock, precios de compra/venta y un selector de cantidad. Las operaciones
// se confirman antes de ejecutarse con TradeService.
import { Color } from "../gdx/Color.js";
import { MathUtils } from "../gdx/MathUtils.js";
import { Button } from "../ui/Button.js";
import { COMMODITIES, COMMODITY } from "../core/Commodity.js";
import { TradeService } from "../core/TradeService.js";
import {
  Visuals, ACCENT, BTN_PRIMARY, BTN_SECONDARY, BTN_WARM, GOLD, GOOD, INFO,
  O2, PANEL_EDGE, STEEL_LIGHT, TEXT, TEXT_DIM, TEXT_OFF, WARN, BTN_OFF,
  roundRect,
} from "../render/Visuals.js";

const PANEL_C = new Color(0.030, 0.042, 0.058, 0.94);
const CARD_C = new Color(0.060, 0.080, 0.100, 0.94);
const CARD_SEL_C = new Color(0.110, 0.115, 0.100, 0.96);
const CARD_EDGE_C = new Color(0.24, 0.33, 0.40, 0.50);
const DECK_C = new Color(0.035, 0.048, 0.062, 0.92);

const COMMODITY_COLORS = [O2, STEEL_LIGHT, WARN, BTN_WARM, INFO, GOLD];

export class MarketScreen {
  constructor(game, ui, batch, shapes, space) {
    this.game = game;
    this.ui = ui;
    this.batch = batch;
    this.shapes = shapes;
    this.space = space;
    this.rowButtons = [];
    this.qtyButtons = [];
    this.btnTodo = null;
    this.btnNada = null;
    this.btnBuy = null;
    this.btnSell = null;
    this.btnBack = null;
    this.selected = COMMODITIES.findIndex((c) => c === COMMODITY.HIERRO);
    if (this.selected < 0) this.selected = 0;
    this.quantity = 0;
    this.pending = false;
    this.pendingBuy = false;
    this.message = "";
    this.px = 0; this.py = 0; this.pw = 0; this.ph = 0;
    this.listTop = 0; this.rowH = 0; this.rowGap = 0;
  }

  quantityValue() { return this.quantity; }
  pendingValue() { return this.pending; }

  enter() {
    this.quantity = 0;
    this.pending = false;
    this.pendingBuy = false;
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

    this.listTop = h - 118 * u;
    const bottom = this.py + 275 * u;
    this.rowGap = 6 * u;
    this.rowH = Math.min(200 * u, (this.listTop - bottom - 5 * this.rowGap) / 6);
    this.rowH = Math.max(38 * u, this.rowH);

    this.rowButtons = [];
    for (let i = 0; i < COMMODITIES.length; i++) {
      const top = this.listTop - i * (this.rowH + this.rowGap);
      this.rowButtons.push(new Button("", this.px + 22 * u, top - this.rowH,
        this.pw - 44 * u, this.rowH));
    }

    this.qtyButtons = [];
    const qtyY = this.py + 196 * u;
    const qtyH = 42 * u;
    const qtyW = (this.pw - 44 * u) / 5;
    for (let i = 0; i < 5; i++) {
      this.qtyButtons.push(new Button(i === 2 ? "0" : (i < 2 ? "-" : "+"),
        this.px + 22 * u + i * qtyW, qtyY, qtyW - 4 * u, qtyH));
    }
    const halfW = (this.pw - 44 * u - 8 * u) * 0.5;
    this.btnTodo = new Button("TODO", this.px + 22 * u, this.py + 146 * u, halfW, 40 * u);
    this.btnNada = new Button("NADA", this.px + 22 * u + halfW + 8 * u,
      this.py + 146 * u, halfW, 40 * u);
    this.btnBuy = new Button("COMPRAR", this.px + 22 * u, this.py + 94 * u, halfW, 44 * u);
    this.btnSell = new Button("VENDER", this.px + 22 * u + halfW + 8 * u,
      this.py + 94 * u, halfW, 44 * u);
    this.btnBack = new Button("VOLVER", this.px + this.pw - 110 * u, h - 60 * u,
      92 * u, 44 * u);
  }

  _selectedCommodity() {
    return COMMODITIES[this.selected];
  }

  handle() {
    if (this.btnBack == null) {
      this.layout();
    }
    if (this.game.tapped(this.btnBack)) {
      this.game.closeMarket();
      return true;
    }
    if (this.pending) {
      if (this.pendingBuy && this.game.tapped(this.btnBuy)) {
        this._confirm();
        return true;
      }
      if (!this.pendingBuy && this.game.tapped(this.btnSell)) {
        this._confirm();
        return true;
      }
      if (this.game.tapped(this.pendingBuy ? this.btnSell : this.btnBuy)) {
        this.pending = false;
        this.message = "Cancelado";
        return true;
      }
      return false;
    }
    for (let i = 0; i < this.rowButtons.length; i++) {
      if (this.game.tapped(this.rowButtons[i])) {
        this.selected = i;
        this._setQuantity(0);
        this.message = "";
        return true;
      }
    }
    for (let i = 0; i < this.qtyButtons.length; i++) {
      if (!this.game.tapped(this.qtyButtons[i])) continue;
      const delta = i === 0 ? -10 : i === 1 ? -1 : i === 2 ? 0
        : i === 3 ? 1 : 10;
      if (delta === 0) {
        this._setQuantity(0);
      } else {
        this._setQuantity(this.quantity + delta);
      }
      return true;
    }
    if (this.game.tapped(this.btnTodo)) {
      this._setQuantity(this._maxSell());
      return true;
    }
    if (this.game.tapped(this.btnNada)) {
      this._setQuantity(0);
      return true;
    }
    if (this.game.tapped(this.btnBuy)) {
      this._arm(true);
      return true;
    }
    if (this.game.tapped(this.btnSell)) {
      this._arm(false);
      return true;
    }
    return false;
  }

  _arm(buy) {
    if (this.quantity <= 0) {
      this.message = "Elige cantidad";
      return;
    }
    if (buy && this.quantity > this._maxBuy()) {
      this.message = "No hay saldo, stock o espacio";
      return;
    }
    if (!buy && this.quantity > this._maxSell()) {
      this.message = "No hay carga suficiente";
      return;
    }
    this.pending = true;
    this.pendingBuy = buy;
    this.message = "";
  }

  _confirm() {
    const market = this.game.activeMarket();
    const qty = this.quantity;
    const commodity = this._selectedCommodity();
    const listener = { onTrade: (trade) => this.game.logTrade(trade) };
    const result = this.pendingBuy
      ? TradeService.buy(market, this.game.upgrades, this.game.world.ship.cargo,
        commodity, qty, listener)
      : TradeService.sell(market, this.game.upgrades, this.game.world.ship.cargo,
        commodity, qty, listener);
    if (result.ok) {
      this.message = this.pendingBuy ? "Comprados " + qty : "Vendidos " + qty;
      this._setQuantity(0);
      this.game.saveRun();
    } else {
      this.message = result.error;
    }
    this.pending = false;
  }

  _setQuantity(value) {
    const max = Math.max(this._maxBuy(), this._maxSell());
    this.quantity = Math.max(0, Math.min(value, max));
  }

  _maxSell() {
    return this.game.world.ship.cargo.amount(this._selectedCommodity());
  }

  _maxBuy() {
    const market = this.game.activeMarket();
    const commodity = this._selectedCommodity();
    const price = market.buyPrice(commodity);
    const affordable = price <= 0 ? 0
      : Math.floor(this.game.upgrades.coins() / price);
    const fit = Math.floor((this.game.world.ship.cargo.freeMass() + 0.0001)
      / commodity.massPerUnit);
    return Math.max(0, Math.min(market.stock(commodity),
      Math.min(affordable, fit)));
  }

  _pendingTotal() {
    const market = this.game.activeMarket();
    const price = this.pendingBuy ? market.buyPrice(this._selectedCommodity())
      : market.sellPrice(this._selectedCommodity());
    return Math.max(1, Math.round(price * this.quantity));
  }

  _qtyEnabled(i) {
    if (i === 0) return this.quantity >= 10;
    if (i === 1) return this.quantity >= 1;
    if (i === 2) return this.quantity > 0;
    return this.quantity < Math.max(this._maxBuy(), this._maxSell());
  }

  _qtyText(i) {
    return i === 0 ? "-10" : i === 1 ? "-1" : i === 3 ? "+1" : "+10";
  }

  draw(w, h) {
    if (this.btnBack == null) {
      this.layout(w, h);
    }
    const u = this.game.u;
    const camX = this.game.time * 12 * u;
    const camY = this.game.time * 5 * u;
    const shapes = this.shapes;
    const batch = this.batch;
    const ui = this.ui;

    shapes.begin(0);
    Visuals.skyGradient(shapes, 0, 0, w, h);
    shapes.end();
    batch.begin();
    Visuals.additive(batch);
    this.space.stars(w * 0.5 + camX, h * 0.5 + camY, w, h, u, 0.9);
    batch.end();
    Visuals.normal(batch);

    shapes.begin(0);
    ui.grid(w, h, 80 * u, 0.018);
    ui.frame(this.px, this.py, this.pw, this.ph, 14 * u, PANEL_C, PANEL_EDGE, ACCENT);
    ui.divider(this.px + 24 * u, h - 70 * u, this.pw - 48 * u,
      PANEL_EDGE, ACCENT);
    // Cubierta de mando: agrupa cantidad y acciones en un bloque estable.
    ui.panel(this.px + 14 * u, this.py + 56 * u, this.pw - 28 * u, 210 * u,
      8 * u, DECK_C, PANEL_EDGE);
    this.btnBuy.label = this.pending ? (this.pendingBuy ? "CONFIRMAR" : "CANCELAR") : "COMPRAR";
    this.btnSell.label = this.pending ? (!this.pendingBuy ? "CONFIRMAR" : "CANCELAR") : "VENDER";
    const idle = !this.pending;
    for (let i = 0; i < this.rowButtons.length; i++) {
      const row = this.rowButtons[i];
      ui.panel(row.bounds.x - 5 * u, row.bounds.y - 5 * u,
        row.bounds.width + 10 * u,
        row.bounds.height + 10 * u, 7 * u,
        i === this.selected ? CARD_SEL_C : CARD_C,
        i === this.selected ? ACCENT : CARD_EDGE_C);
      if (i === this.selected) {
        shapes.setColor(ACCENT);
        shapes.rect(row.bounds.x + 2 * u, row.bounds.y + 10 * u,
          3 * u, row.bounds.height - 20 * u);
      }
      const c = COMMODITIES[i];
      ui.drawOreIcon(row.bounds.x + 22 * u,
        row.bounds.y + row.bounds.height * 0.5, 9 * u,
        COMMODITY_COLORS[i]);
      const market = this.game.activeMarket();
      const stock = market.stock(c);
      const target = market.target(c);
      const frac = target > 0 ? Math.min(1, stock / target) : 0;
      const barX = row.bounds.x + 44 * u;
      const barY = row.bounds.y + row.bounds.height * 0.5 - 30 * u;
      shapes.setColor(0.030, 0.042, 0.055, 0.90);
      roundRect(shapes, barX, barY, 132 * u, 6 * u, 3 * u);
      if (frac > 0.01) {
        shapes.setColor(frac > 0.35 ? GOOD : WARN);
        roundRect(shapes, barX, barY,
          Math.max(6 * u, 132 * u * frac), 6 * u, 3 * u);
      }
    }
    for (let i = 0; i < this.qtyButtons.length; i++) {
      ui.drawButton(this.qtyButtons[i], BTN_SECONDARY,
        idle && this._qtyEnabled(i));
    }
    ui.drawButton(this.btnTodo, BTN_SECONDARY, idle && this._maxSell() > 0);
    ui.drawButton(this.btnNada, BTN_SECONDARY, idle && this.quantity > 0);
    ui.drawButton(this.btnBuy,
      this.pending ? (this.pendingBuy ? BTN_PRIMARY : BTN_SECONDARY)
        : BTN_PRIMARY,
      this.pending || (this.quantity > 0 && this.quantity <= this._maxBuy()));
    ui.drawButton(this.btnSell,
      this.pending ? (!this.pendingBuy ? BTN_PRIMARY : BTN_SECONDARY)
        : BTN_WARM,
      this.pending || (this.quantity > 0 && this.quantity <= this._maxSell()));
    ui.drawButton(this.btnBack, BTN_SECONDARY, true);
    shapes.end();

    batch.begin();
    // Cabecera de columnas de la tabla.
    const headY = this.listTop + 20 * u;
    ui.textLeft("MINERAL", this.px + 62 * u, headY, 0.54 * u, TEXT_OFF);
    ui.textRight("COMPRA", this.px + this.pw - 250 * u, headY, 0.54 * u, TEXT_OFF);
    ui.textRight("VENTA", this.px + this.pw - 150 * u, headY, 0.54 * u, TEXT_OFF);
    ui.textRight("CARGA", this.px + this.pw - 62 * u, headY, 0.54 * u, TEXT_OFF);
    ui.textLeft("MERCADO " + this.game.marketName(),
      this.px + 26 * u, h - 32 * u, 0.84 * u, TEXT);
    ui.textRight(this.game.upgrades.coins() + " CR",
      this.btnBack.bounds.x - 12 * u, h - 34 * u, 0.80 * u, GOLD);
    ui.textLeft("CONTRATOS DE COMPRA Y VENTA", this.px + 26 * u, h - 54 * u,
      0.52 * u, TEXT_OFF);
    ui.textRight("BODEGA " + Math.round(this.game.world.ship.cargo.usedMass())
        + "/" + Math.round(this.game.world.ship.cargo.capacity()) + " UM",
      this.btnBack.bounds.x - 12 * u, h - 52 * u, 0.52 * u, TEXT_DIM);
    this._drawRows();
    this._drawControls();
    ui.drawButtonText(this.btnBack, true);
    batch.end();
  }

  _drawRows() {
    const u = this.game.u;
    const ui = this.ui;
    const market = this.game.activeMarket();
    for (let i = 0; i < this.rowButtons.length; i++) {
      const c = COMMODITIES[i];
      const b = this.rowButtons[i];
      const x = b.bounds.x + 44 * u;
      const mid = b.bounds.y + b.bounds.height * 0.5;
      const titleY = mid + 18 * u;
      const descY = mid - 10 * u;
      ui.textLeftFit(c.displayName, x, titleY, 0.88 * u,
        b.bounds.width * 0.34, TEXT);
      const stock = market.stock(c);
      const target = market.target(c);
      ui.textLeftFit("STOCK " + stock + "/" + target,
        x, descY, 0.54 * u, b.bounds.width * 0.22, TEXT_DIM);
      ui.textLeftFit(c.use,
        x, descY - 24 * u, 0.48 * u, b.bounds.width * 0.38, TEXT_OFF);
      ui.textRight(market.buyPrice(c).toFixed(2),
        b.bounds.x + b.bounds.width - 228 * u, mid + 9 * u,
        0.76 * u, TEXT);
      ui.textRight(market.sellPrice(c).toFixed(2),
        b.bounds.x + b.bounds.width - 128 * u, mid + 9 * u,
        0.76 * u, TEXT);
      const have = this.game.world.ship.cargo.amount(c);
      ui.textRight(String(have), b.bounds.x + b.bounds.width - 40 * u,
        mid + 9 * u, 0.82 * u, have > 0 ? GOOD : TEXT_OFF);
      ui.textRight("por unidad", b.bounds.x + b.bounds.width - 228 * u,
        mid - 12 * u, 0.46 * u, TEXT_OFF);
    }
  }

  _drawControls() {
    const u = this.game.u;
    const ui = this.ui;
    const market = this.game.activeMarket();
    const c = this._selectedCommodity();
    ui.textLeftFit("SELECCION " + c.displayName, this.px + 26 * u, this.py + 252 * u,
      0.66 * u, this.pw * 0.45, TEXT);
    ui.textRight("CANTIDAD " + this.quantity + "   MAX " + Math.max(this._maxSell(), this._maxBuy()),
      this.px + this.pw - 26 * u, this.py + 252 * u, 0.66 * u, GOLD);
    // Las etiquetas se centran en el centro real de cada botón, no en una Y
    // fija: así quedan alineadas con su espacio aunque cambie la altura.
    for (let i = 0; i < this.qtyButtons.length; i++) {
      const b = this.qtyButtons[i];
      const label = i === 2 ? String(this.quantity) : this._qtyText(i);
      ui.textCenteredMiddle(label,
        b.bounds.x + b.bounds.width * 0.5,
        b.bounds.y + b.bounds.height * 0.5,
        i === 2 ? 0.95 * u : 0.82 * u,
        i === 2 ? GOLD : TEXT);
    }
    ui.drawButtonText(this.btnTodo, this._maxSell() > 0);
    ui.drawButtonText(this.btnNada, this.quantity > 0);
    if (this.pending) {
      ui.drawButtonText(this.btnBuy, true);
      ui.drawButtonText(this.btnSell, true);
      ui.textCentered((this.pendingBuy ? "CONFIRMAR COMPRA " : "CONFIRMAR VENTA ")
          + this.quantity + " " + c.displayName + " por "
          + this._pendingTotal() + " cr",
        this.px + this.pw * 0.5, this.py + 184 * u, 0.72 * u, WARN);
      ui.textCentered("PULSA CONFIRMAR O CANCELAR",
        this.px + this.pw * 0.5, this.py + 72 * u, 0.58 * u, TEXT_DIM);
    } else {
      ui.drawButtonText(this.btnBuy, this.quantity > 0 && this.quantity <= this._maxBuy());
      ui.drawButtonText(this.btnSell, this.quantity > 0 && this.quantity <= this._maxSell());
      if (this.message.length > 0) {
        ui.textCentered(this.message, this.px + this.pw * 0.5, this.py + 72 * u,
          0.66 * u, ACCENT);
      } else {
        ui.textCentered("COMPRA " + market.buyPrice(c).toFixed(2)
            + " CR/U   VENTA " + market.sellPrice(c).toFixed(2)
            + " CR/U",
          this.px + this.pw * 0.5, this.py + 72 * u, 0.62 * u, TEXT_DIM);
      }
    }
  }
}
