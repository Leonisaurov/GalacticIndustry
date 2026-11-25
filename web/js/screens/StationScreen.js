// Pantalla de la estación acoplada (StationScreen): descarga y venta de
// mineral, combustible, O2, reparaciones y mejoras/módulos.
// El contexto `game` lo aporta la pantalla (F6/F7) con la forma documentada
// en web/screens: u, time, world, session, upgrades, hudView, tapped(), …
import { Color } from "../gdx/Color.js";
import { MathUtils } from "../gdx/MathUtils.js";
import { Button } from "../ui/Button.js";
import { SHIP_CATEGORY } from "../core/ShipSpec.js";
import { ShipClassDef } from "../core/ShipClassDef.js";
import { ShipModuleDef } from "../core/ShipModuleDef.js";
import { Upgrades } from "../core/Upgrades.js";
import { Ship } from "../core/Ship.js";
import { Mission, MISSION_STATUS } from "../core/Mission.js";
import { OFFERS as CONTRACT_OFFERS } from "../core/MissionService.js";
import { PART, PART_COUNT, PART_MAX, PART_NAMES } from "../core/ShipConstants.js";
import {
  Visuals, ACCENT, BTN_PRIMARY, BTN_SECONDARY, GOLD, GOOD, LED_OFF, PANEL_EDGE,
  STEEL_LIGHT, TEXT, TEXT_DIM, TEXT_OFF, PANEL, BTN_OFF, CARD_EDGE, roundRect,
  INFO, WARN, O2,
} from "../render/Visuals.js";

const PANEL_C = new Color(0.030, 0.042, 0.058, 0.95);
const CARD_C = new Color(0.060, 0.080, 0.100, 0.94);
const CARD_EDGE_C = new Color(0.24, 0.33, 0.40, 0.50);

const MODULE_VALUES = ShipModuleDef.values();

export class StationScreen {
  constructor(game, ui, batch, shapes, space) {
    this.game = game;
    this.ui = ui;
    this.batch = batch;
    this.shapes = shapes;
    this.space = space;
    this.tab = 0;
    this.message = "";
    this.px = 0; this.py = 0; this.pw = 0; this.ph = 0;
    this.listTop = 0; this.rowH = 0; this.rowGap = 0; this.rows = 0;
    this.rowButtons = [];
    this.tabButtons = [];
    this.btnUndock = null;
    this.btnEnter = null;
    this.btnEquip = null;
  }

  enter() {
    this.tab = 0;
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

    this.tabButtons = [];
    const tabH = 40 * u;
    const tabY = h - 96 * u;
    const tabW = (this.pw - 80 * u) / 5;
    this.tabButtons.push(new Button("SERVICIOS", this.px + 20 * u, tabY, tabW, tabH));
    this.tabButtons.push(new Button("MEJORAS", this.px + 30 * u + tabW, tabY, tabW, tabH));
    this.tabButtons.push(new Button("MODULOS", this.px + 40 * u + 2 * tabW, tabY, tabW, tabH));
    this.tabButtons.push(new Button("CONTRATOS", this.px + 50 * u + 3 * tabW, tabY, tabW, tabH));
    this.tabButtons.push(new Button("MERCADO", this.px + 60 * u + 4 * tabW, tabY, tabW, tabH));

    this.rows = this.tab === 0 ? 5
      : this.tab === 1 ? Upgrades.COUNT
      : this.tab === 2 ? MODULE_VALUES.length
      : CONTRACT_OFFERS;
    this.listTop = h - 160 * u;
    const bottom = this.py + 100 * u;
    this.rowGap = 8 * u;
    this.rowH = Math.min(200 * u,
      (this.listTop - bottom - (this.rows - 1) * this.rowGap) / this.rows);
    this.rowH = Math.max(40 * u, this.rowH);

    this.rowButtons = [];
    for (let i = 0; i < this.rows; i++) {
      const top = this._rowTop(i);
      this.rowButtons.push(new Button("", this.px + 24 * u, top - this.rowH,
        this.pw - 48 * u, this.rowH));
    }
    // Fila inferior sin solapes: repartir el ancho entre los tres botones.
    const rowGap2 = 12 * u;
    const equipW = Math.min(132 * u, (this.pw - 2 * rowGap2) * 0.30);
    const enterW = Math.min(120 * u, (this.pw - 2 * rowGap2) * 0.27);
    const undockW = Math.max(120 * u, this.pw - equipW - enterW - 2 * rowGap2);
    this.btnEquip = new Button("VISTA NAVE", this.px + pad, this.py + 34 * u, equipW, 52 * u);
    this.btnUndock = new Button("DESPEGAR", this.px + pad + equipW + rowGap2,
      this.py + 34 * u, undockW, 52 * u);
    this.btnEnter = new Button("ENTRAR", this.px + pad + equipW + rowGap2 + undockW + rowGap2,
      this.py + 34 * u, enterW, 52 * u);
  }

  _rowTop(index) {
    return this.listTop - index * (this.rowH + this.rowGap);
  }

  handle() {
    if (this.btnUndock == null) this.layout();
    for (let i = 0; i < 4; i++) {
      if (this.game.tapped(this.tabButtons[i])) {
        if (this.tab !== i) {
          this.tab = i;
          this.message = "";
          this.layout();
        }
        return true;
      }
    }
    if (this.game.tapped(this.tabButtons[4])) {
      this.message = "";
      this.game.openMarket();
      return true;
    }
    if (this.game.tapped(this.btnEquip)) {
      this.game.openEquipment();
      return true;
    }
    if (this.game.tapped(this.btnEnter)) {
      this.game.enterMothershipInterior();
      return true;
    }
    if (this.game.tapped(this.btnUndock)) {
      this.game.undockFromStation();
      return true;
    }
    for (let i = 0; i < this.rowButtons.length; i++) {
      if (!this.game.tapped(this.rowButtons[i])) continue;
      if (!this._rowEnabled(i)) {
        this.message = this._rowLockReason(i);
        return true;
      }
      if (this.tab === 0) this._service(i);
      else if (this.tab === 1) this._upgrade(i);
      else if (this.tab === 2) this._toggleModule(i);
      else this._contract(i);
      return true;
    }
    return false;
  }

  _service(index) {
    const station = this.game.world.station;
    const ship = this.game.world.ship;
    const up = this.game.upgrades;
    if (index === 0) {
      const moved = station.storage.depositAll(ship.cargo);
      if (moved > 0) {
        this.message = "DESCARGADAS " + moved + " UM";
        this.game.saveRun();
        this.game.logEvent("{\"event\":\"store\",\"units\":" + moved + "}");
      }
    } else if (index === 1) {
      const credits = station.storage.sellAll();
      if (credits > 0) {
        up.addCoins(credits);
        this.message = "VENDIDO POR " + credits + " CR";
        this.game.saveRun();
        this.game.logEvent("{\"event\":\"sell\",\"credits\":" + credits
          + ",\"coins\":" + up.coins() + "}");
      }
    } else if (index === 2) {
      const cost = this._fuelCost();
      if (cost > 0 && up.spendCoins(cost)) {
        ship.refuel(ship.maxFuel);
        up.recordRefill();
        this.message = "COMBUSTIBLE COMPLETO";
        this.game.saveRun();
        this.game.logEvent("{\"event\":\"station_fuel\",\"cost\":" + cost + "}");
      }
    } else if (index === 3) {
      const cost = this._o2Cost();
      if (cost > 0 && up.spendCoins(cost)) {
        this.game.session.pilot.refillOxygen();
        this.message = "OXIGENO COMPLETO";
        this.game.saveRun();
        this.game.logEvent("{\"event\":\"station_o2\",\"cost\":" + cost + "}");
      }
    } else if (index === 4) {
      const cost = this._repairAllCost();
      if (cost > 0 && up.spendCoins(cost)) {
        for (let i = 0; i < PART_COUNT; i++) {
          this.game.repairPart(i);
        }
        this.game.session.lifeSupport.repairBreach();
        this.message = "NAVE REPARADA";
        this.game.saveRun();
        this.game.logEvent("{\"event\":\"station_repair\",\"cost\":" + cost + "}");
      }
    }
  }

  _upgrade(index) {
    if (this.game.upgrades.buy(index)) {
      this.message = "MEJORA COMPRADA";
      this.game.applyUpgradeToRun(index);
    }
  }

  /** Instala el módulo en la primera ranura libre o retira el que ya está. */
  _toggleModule(index) {
    const def = MODULE_VALUES[index];
    const installed = this.game.shipModuleSlot(def);
    if (installed >= 0) {
      if (this.game.removeShipModule(installed)) {
        this.message = "RETIRADO (SIN REEMBOLSO)";
      } else {
        this.message = "NO SE PUDO RETIRAR";
      }
      return;
    }
    const free = this.game.freeShipModuleSlot(def);
    if (free < 0) {
      this.message = "SIN RANURA COMPATIBLE";
      return;
    }
    if (this.game.upgrades.coins() < def.creditCost) {
      this.message = "SIN CREDITOS";
      return;
    }
    if (this.game.installShipModule(free, def)) {
      this.message = "INSTALADO EN RANURA " + (free + 1);
    } else {
      this.message = "NO SE PUDO INSTALAR";
    }
  }

  /** Contrato de la fila `index`, o null si no hay oferta en esa posición. */
  _missionAt(index) {
    const missions = this.game.world.station.missions.missions();
    return index >= 0 && index < missions.length ? missions[index] : null;
  }

  /**
   * Acepta la oferta de la fila o entrega el contrato activo (pestaña
   * CONTRATOS). Es la única vía de alcanzar MissionService.accept/complete
   * desde la interfaz; antes solo las llamaba SelfTest (S-163).
   */
  _contract(index) {
    const m = this._missionAt(index);
    if (m == null) return;
    if (m.status === MISSION_STATUS.OFFERED) {
      if (this.game.acceptMission(m.id)) {
        this.message = "CONTRATO ACEPTADO: " + m.amount + " "
          + m.commodity.displayName;
      } else {
        this.message = "NO SE PUDO ACEPTAR";
      }
      return;
    }
    if (m.status === MISSION_STATUS.ACTIVE) {
      const paid = this.game.completeMission(m.id);
      if (paid > 0) {
        this.message = "CONTRATO ENTREGADO: +" + paid + " CR";
      } else {
        this.message = m.remaining <= 0 ? "PLAZO VENCIDO" : "CARGA INSUFICIENTE";
      }
    }
  }

  /** mm:ss del plazo restante de un contrato activo. */
  _missionClock(seconds) {
    const total = Math.max(0, Math.ceil(seconds));
    const mm = Math.floor(total / 60);
    const ss = String(total % 60).padStart(2, "0");
    return mm + ":" + ss;
  }

  _rowLockReason(index) {
    if (this.tab === 3) {
      const m = this._missionAt(index);
      if (m == null) return "SIN OFERTA";
      if (m.status === MISSION_STATUS.ACTIVE) return "CARGA INSUFICIENTE";
      if (m.status === MISSION_STATUS.COMPLETED) return "ENTREGADO";
      if (m.status === MISSION_STATUS.FAILED) return "PLAZO VENCIDO";
      return "NO DISPONIBLE";
    }
    if (this.tab === 1) {
      if (this.game.upgrades.level(index) >= Upgrades.MAX_LEVEL) {
        return "NIVEL MAXIMO";
      }
      return "SIN CREDITOS";
    }
    if (this.tab === 2) {
      const def = MODULE_VALUES[index];
      if (this.game.shipModuleSlot(def) >= 0) {
        return "INSTALADO";
      }
      if (this.game.freeShipModuleSlot(def) < 0) {
        return "SIN RANURA COMPATIBLE";
      }
      return "SIN CREDITOS";
    }
    if (index === 0) return "BODEGA VACIA";
    if (index === 1) return "ALMACEN VACIO";
    if (index === 2) {
      return this._fuelCost() <= 0 ? "DEPOSITO LLENO" : "SIN CREDITOS";
    }
    if (index === 3) {
      return this._o2Cost() <= 0 ? "OXIGENO LLENO" : "SIN CREDITOS";
    }
    return this._repairAllCost() <= 0 ? "SIN DANOS" : "SIN CREDITOS";
  }

  _fuelCost() {
    const missing = this.game.world.ship.maxFuel - this.game.world.ship.fuel;
    return this.game.upgrades.refillCost(missing);
  }

  _o2Cost() {
    const missing = this.game.session.pilot.o2Max - this.game.session.pilot.oxygen;
    return this.game.upgrades.o2RefillCost(missing);
  }

  _repairAllCost() {
    let total = 0;
    for (let i = 0; i < PART_COUNT; i++) {
      total += this.game.repairCost(i);
    }
    return total;
  }

  _rowEnabled(index) {
    if (this.tab === 3) {
      const m = this._missionAt(index);
      if (m == null) return false;
      if (m.status === MISSION_STATUS.OFFERED) return true;
      if (m.status === MISSION_STATUS.ACTIVE) {
        return this.game.world.ship.cargo.amount(m.commodity) >= m.amount;
      }
      return false;
    }
    if (this.tab === 1) {
      return this.game.upgrades.canBuy(index);
    }
    if (this.tab === 2) {
      const def = MODULE_VALUES[index];
      if (this.game.shipModuleSlot(def) >= 0) {
        return true;
      }
      return this.game.freeShipModuleSlot(def) >= 0
        && this.game.upgrades.coins() >= def.creditCost;
    }
    if (index === 0) {
      return this._cargoUnits() > 0;
    }
    if (index === 1) {
      return !this.game.world.station.storage.isEmpty();
    }
    if (index === 2) {
      const cost = this._fuelCost();
      return cost > 0 && this.game.upgrades.coins() >= cost;
    }
    if (index === 3) {
      const cost = this._o2Cost();
      return cost > 0 && this.game.upgrades.coins() >= cost;
    }
    const cost = this._repairAllCost();
    return cost > 0 && this.game.upgrades.coins() >= cost;
  }

  _cargoUnits() {
    return this.game.world.ship.cargo.totalUnits();
  }

  draw(w, h) {
    if (this.btnUndock == null) {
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
    ui.divider(this.px + 24 * u, h - 64 * u, this.pw - 48 * u,
      PANEL_EDGE, ACCENT);
    for (let i = 0; i < this.tabButtons.length; i++) {
      ui.drawButton(this.tabButtons[i],
        this.tab === i ? BTN_PRIMARY : BTN_SECONDARY, true);
    }
    for (let i = 0; i < this.rowButtons.length; i++) {
      const enabled = this._rowEnabled(i);
      const b = this.rowButtons[i];
      ui.panel(b.bounds.x - 6 * u, b.bounds.y - 6 * u,
        b.bounds.width + 12 * u, b.bounds.height + 12 * u, 7 * u,
        CARD_C, enabled ? CARD_EDGE_C : PANEL_EDGE);
      const mid = b.bounds.y + b.bounds.height * 0.5;
      ui.led(b.bounds.x + 14 * u, mid, 3.2 * u,
        enabled ? ACCENT : LED_OFF);
      this._drawRowIcon(i, b.bounds.x + 40 * u, mid, 11 * u,
        enabled ? ACCENT : TEXT_OFF);
      if (this.tab === 1) {
        ui.drawLevelPips(b.bounds.x + 76 * u, b.bounds.y + 16 * u,
          this.game.upgrades.level(i));
      }
      shapes.setColor(0, 0, 0, 0.30);
      shapes.rect(b.bounds.x + 62 * u, b.bounds.y + 12 * u, 1.2 * u,
        b.bounds.height - 24 * u);
      // Chip de coste alineado a la derecha.
      shapes.setColor(0.030, 0.042, 0.055, 0.85);
      roundRect(shapes, b.bounds.x + b.bounds.width - 156 * u,
        mid - 16 * u, 140 * u, 32 * u, 4 * u);
    }
    ui.divider(this.px + 24 * u, this.py + 96 * u, this.pw - 48 * u,
      PANEL_EDGE, ACCENT);
    ui.drawButton(this.btnUndock, BTN_PRIMARY, true);
    shapes.end();

    batch.begin();
    const titleY = h - 34 * u;
    ui.textLeft("ESTACION " + this.game.world.station.def.name,
      this.px + 28 * u, titleY, 0.88 * u, TEXT);
    this._drawCoins(w, h);
    this._drawTabs();
    if (this.message.length > 0) {
      ui.textCenteredFit(this.message, w * 0.5, h - 112 * u,
        0.70 * u, this.pw - 40 * u, ACCENT);
    } else if (this.tab === 2) {
      ui.textCenteredFit("MODULOS " + this.game.upgrades.shipModuleCount() + "/"
          + this.game.upgrades.loadout.moduleSlots()
          + "   -   RETIRAR NO REEMBOLSA",
        w * 0.5, h - 112 * u, 0.66 * u, this.pw - 40 * u,
        TEXT_DIM);
    } else if (this.tab === 3) {
      ui.textCenteredFit("ACEPTA UN CONTRATO Y ENTREGA LA CARGA ESTANDO ACOPLADO",
        w * 0.5, h - 112 * u, 0.66 * u, this.pw - 40 * u,
        TEXT_DIM);
    }
    this._drawRows();
    ui.drawButtonText(this.btnUndock, true);
    ui.drawButtonText(this.btnEnter, true);
    ui.drawButtonText(this.btnEquip, true);
    batch.end();
  }

  _drawRowIcon(index, cx, cy, r, c) {
    const shapes = this.shapes;
    const ui = this.ui;
    if (this.tab === 1) {
      ui.drawGearIcon(cx, cy, r, c);
      return;
    }
    if (this.tab === 2) {
      this._drawModuleRowIcon(MODULE_VALUES[index], cx, cy, r, c);
      return;
    }
    if (this.tab === 3) {
      ui.drawStationIcon(cx, cy, r, c);
      return;
    }
    switch (index) {
      case 0:
        ui.drawCargoIcon(cx, cy, r, c);
        break;
      case 1:
        ui.drawOreIcon(cx, cy, r, c);
        break;
      case 2:
        ui.drawFuelIcon(cx, cy, r);
        break;
      case 3:
        shapes.setColor(c);
        shapes.circle(cx, cy, r * 0.72);
        shapes.setColor(0.03, 0.04, 0.05, 1);
        shapes.circle(cx, cy, r * 0.34);
        break;
      default: {
        // Reparar: tu nave dañada, con alas y categoría reales.
        const repShip = this.game.world != null ? this.game.world.ship : null;
        const repClass = repShip != null ? repShip.shipClass : ShipClassDef.MINER;
        const repCat = this.game.session.ownedShip != null
          ? this.game.session.ownedShip.category : SHIP_CATEGORY.USED;
        const wingL = repShip != null ? repShip.part[PART.WING_LEFT] : 0;
        const wingR = repShip != null ? repShip.part[PART.WING_RIGHT] : 0;
        Ship._drawBody(shapes, cx, cy, 90, 13 * this.game.u, false, 1, this.game.time,
          wingL, wingR, repClass, repCat, null, null);
        break;
      }
    }
  }

  _drawCoins(w, h) {
    const coins = this.game.upgrades.coins();
    this.ui.textRight("CREDITOS " + coins, this.px + this.pw - 28 * this.game.u,
      h - 34 * this.game.u, 0.78 * this.game.u, GOLD);
  }

  _drawTabs() {
    for (let i = 0; i < this.tabButtons.length; i++) {
      this.ui.drawButtonText(this.tabButtons[i], true);
    }
  }

  _drawRows() {
    const u = this.game.u;
    const ui = this.ui;
    const TEXT_LOCAL = TEXT;
    const TEXT_OFF_LOCAL = TEXT_OFF;
    if (this.tab === 0) {
      this._drawServiceRow(0, "DESCARGAR BODEGA", "Mineral en la nave", this._cargoUnits() + " UM");
      this._drawServiceRow(1, "VENDER ALMACEN", "Valor del almacen",
        Math.round(this.game.world.station.storage.totalValue()) + " CR");
      this._drawServiceRow(2, "REPOSTAR COMBUSTIBLE", "Deposito al maximo", this._fuelCost() + " CR");
      this._drawServiceRow(3, "RELLENAR OXIGENO", "Soporte vital", this._o2Cost() + " CR");
      this._drawServiceRow(4, "REPARAR TODO", "Casco y sistemas", this._repairAllCost() + " CR");
    } else if (this.tab === 1) {
      for (let i = 0; i < Upgrades.COUNT; i++) {
        const b = this.rowButtons[i];
        const x = b.bounds.x + 76 * u;
        const mid = b.bounds.y + b.bounds.height * 0.5;
        ui.textLeftFit(Upgrades.NAMES[i], x, mid + 18 * u,
          0.95 * u, b.bounds.width - 250 * u,
          this._rowEnabled(i) ? TEXT : TEXT_OFF);
        ui.textLeftFit(Upgrades.DESCS[i], x, mid - 8 * u,
          0.68 * u, b.bounds.width - 250 * u, TEXT_DIM);
        const label = this.game.upgrades.level(i) >= Upgrades.MAX_LEVEL
          ? "MAX" : "COMPRAR " + this.game.upgrades.cost(i);
        ui.textRight(label, b.bounds.x + b.bounds.width - 26 * u,
          mid + 8 * u, 0.82 * u,
          this._rowEnabled(i) ? GOLD : TEXT_OFF);
      }
    } else if (this.tab === 3) {
      this._drawContractRows();
    } else {
      this._drawModuleRows();
    }
  }

  /** Filas de la pestaña CONTRATOS: mineral, plazo y acción disponible. */
  _drawContractRows() {
    const u = this.game.u;
    const ui = this.ui;
    for (let i = 0; i < this.rowButtons.length; i++) {
      const m = this._missionAt(i);
      const b = this.rowButtons[i];
      const x = b.bounds.x + 76 * u;
      const mid = b.bounds.y + b.bounds.height * 0.5;
      if (m == null) {
        ui.textLeftFit("SIN OFERTAS", x, mid, 0.85 * u,
          b.bounds.width - 250 * u, TEXT_DIM);
        continue;
      }
      const can = this._rowEnabled(i);
      ui.textLeftFit(m.amount + " " + m.commodity.displayName, x, mid + 18 * u,
        0.95 * u, b.bounds.width - 250 * u, can ? TEXT : TEXT_OFF);
      ui.textLeftFit(m.commodity.use, x, mid - 8 * u, 0.68 * u,
        b.bounds.width - 250 * u, TEXT_DIM);
      let status;
      let color;
      if (m.status === MISSION_STATUS.OFFERED) {
        status = "ACEPTAR  +" + m.reward + " CR";
        color = GOLD;
      } else if (m.status === MISSION_STATUS.ACTIVE) {
        status = "ENTREGAR  " + this._missionClock(m.remaining);
        color = can ? GOLD : TEXT_OFF;
      } else if (m.status === MISSION_STATUS.COMPLETED) {
        status = "ENTREGADO";
        color = GOOD;
      } else {
        status = "PLAZO VENCIDO";
        color = WARN;
      }
      ui.textRight(status, b.bounds.x + b.bounds.width - 26 * u, mid + 8 * u,
        0.82 * u, color);
    }
  }

  _drawModuleRows() {
    const u = this.game.u;
    const ui = this.ui;
    for (let i = 0; i < MODULE_VALUES.length; i++) {
      const def = MODULE_VALUES[i];
      const b = this.rowButtons[i];
      const slot = this.game.shipModuleSlot(def);
      const can = this._rowEnabled(i);
      const x = b.bounds.x + 76 * u;
      const mid = b.bounds.y + b.bounds.height * 0.5;
      ui.textLeftFit(def.displayName, x, mid + 18 * u, 0.95 * u,
        b.bounds.width - 300 * u, can ? TEXT : TEXT_OFF);
      ui.textLeftFit(def.description, x, mid - 8 * u, 0.68 * u,
        b.bounds.width - 300 * u, TEXT_DIM);
      if (slot >= 0) {
        ui.textRight("INSTALADO R" + (slot + 1), b.bounds.x + b.bounds.width - 26 * u,
          mid + 10 * u, 0.74 * u, GOOD);
        ui.textRight("RETIRAR", b.bounds.x + b.bounds.width - 26 * u,
          mid - 14 * u, 0.66 * u, TEXT_DIM);
        continue;
      }
      let status, color;
      if (this.game.freeShipModuleSlot(def) < 0) {
        status = "SIN RANURA COMPATIBLE";
        color = TEXT_OFF;
      } else {
        status = "INSTALAR " + def.creditCost + " CR";
        color = can ? GOLD : TEXT_OFF;
      }
      ui.textRight(status, b.bounds.x + b.bounds.width - 26 * u,
        mid + 8 * u, 0.80 * u, color);
    }
  }

  _drawModuleRowIcon(def, cx, cy, r, c) {
    // Placa oscura + núcleo de color: el mismo lenguaje que el casco.
    this.shapes.setColor(0.08, 0.11, 0.15, 0.95);
    this.shapes.circle(cx, cy, r * 0.92);
    this.shapes.setColor(Ship._moduleColor(def));
    this.shapes.circle(cx, cy, r * 0.55);
  }

  _drawServiceRow(index, title, desc, status) {
    const b = this.rowButtons[index];
    const u = this.game.u;
    const ui = this.ui;
    const x = b.bounds.x + 76 * u;
    const mid = b.bounds.y + b.bounds.height * 0.5;
    ui.textLeftFit(title, x, mid + 18 * u, 0.95 * u,
      b.bounds.width * 0.56, this._rowEnabled(index) ? TEXT : TEXT_OFF);
    ui.textLeftFit(desc, x, mid - 8 * u, 0.70 * u,
      b.bounds.width * 0.56, TEXT_DIM);
    ui.textRight(status, b.bounds.x + b.bounds.width - 26 * u,
      mid + 8 * u, 0.86 * u,
      this._rowEnabled(index) ? GOLD : TEXT_OFF);
  }
}
