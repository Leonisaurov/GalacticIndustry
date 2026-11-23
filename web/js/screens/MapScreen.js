// Mapa de navegación (MapScreen): representación espacial de galaxias,
// sistemas y sectores con sus posiciones reales, descubrimiento, ruta y
// presupuesto de viaje en modo warp o convencional. No revela lo no descubierto
// ni inventa puntos de interés.
// El puntero llega por `game.screenInput` (justTouched/getX/getY/isTouched).
import { Color } from "../gdx/Color.js";
import { MathUtils } from "../gdx/MathUtils.js";
import { Button } from "../ui/Button.js";
import { TravelPlan, TRAVEL_MODE } from "../core/TravelPlan.js";
import {
  Visuals, ACCENT, BTN_PRIMARY, BTN_SECONDARY, BTN_WARM, GOOD, INFO,
  PANEL_EDGE, TEXT, TEXT_DIM, TEXT_OFF, WARN, roundRect,
} from "../render/Visuals.js";

const PANEL_C = new Color(0.030, 0.042, 0.058, 0.95);
const DECK_C = new Color(0.022, 0.034, 0.048, 0.94);
const EDGE_C = new Color(0.20, 0.34, 0.44, 0.42);
const ROUTE_C = new Color(0.35, 0.90, 1, 0.75);
/** Rascar para teñir el nodo de sistema sin allocations por frame (X-2). */
const STAR_NODE = new Color(0, 0, 0, 1);

/**
 * Color de nodo de sistema: base INFO mezclada 0.35 con el starColor de
 * la galaxia, determinista y sin allocations (X-2).
 */
function systemNodeColor(galaxy) {
  const hex = galaxy.starColor;
  const sr = ((hex >> 16) & 0xff) / 255;
  const sg = ((hex >> 8) & 0xff) / 255;
  const sb = (hex & 0xff) / 255;
  STAR_NODE.set(INFO.r + (sr - INFO.r) * 0.35,
    INFO.g + (sg - INFO.g) * 0.35,
    INFO.b + (sb - INFO.b) * 0.35, 1);
}

export class MapScreen {
  constructor(game, ui, batch, shapes, space) {
    this.game = game;
    this.ui = ui;
    this.batch = batch;
    this.shapes = shapes;
    this.space = space;
    this.galaxyTints = new Map();
    this.btnTravel = null;
    this.btnBack = null;
    this.btnMode = null;
    this.btnLocal = null;
    this.btnZoomIn = null;
    this.btnZoomOut = null;
    this.selected = -1;
    this.message = "";
    this.mode = TRAVEL_MODE.WARP;
    this.px = 0; this.py = 0; this.pw = 0; this.ph = 0;
    this.mapX = 0; this.mapY = 0; this.mapW = 0; this.mapH = 0;
    this.zoom = 1;
    this.panX = 0;
    this.panY = 0;
    this.scale = 1;
    this.centerMapX = 0;
    this.centerMapY = 0;
    this.dragPointer = -1;
    this.lastDragX = 0;
    this.lastDragY = 0;
  }

  enter() {
    this.message = "";
    this.selected = -1;
    this.zoom = 1;
    this.panX = 0;
    this.panY = 0;
    for (let i = 0; i < this.game.session.universe.sectorCount(); i++) {
      const sector = this._sectorAt(i);
      if (sector != null && sector.id !== this.game.session.currentSector.id
          && this.game.session.universe.isDiscovered(sector.id)) {
        this.selected = i;
        break;
      }
    }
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
    this.mapX = this.px + 16 * u;
    this.mapY = this.py + 236 * u;
    this.mapW = this.pw - 32 * u;
    this.mapH = h - 104 * u - this.mapY;
    const halfW = (this.pw - 40 * u - 8 * u) * 0.5;
    this.btnTravel = new Button("VIAJAR", this.px + 20 * u, this.py + 86 * u, halfW, 48 * u);
    this.btnBack = new Button("VOLVER", this.px + 20 * u + halfW + 8 * u,
      this.py + 86 * u, halfW, 48 * u);
    const localW = Math.min(120 * u, this.pw * 0.28);
    this.btnLocal = new Button("LOCAL", this.px + this.pw - localW - 22 * u,
      h - 74 * u, localW, 40 * u);
    this.btnMode = new Button("WARP", this.px + 24 * u, this.py + 190 * u,
      Math.min(160 * u, this.pw * 0.40), 38 * u);
    this.btnZoomIn = new Button("+", this.px + this.pw - 76 * u, this.py + 190 * u,
      42 * u, 38 * u);
    this.btnZoomOut = new Button("-", this.px + this.pw - 76 * u + 46 * u,
      this.py + 190 * u, 42 * u, 38 * u);
  }

  selectedIndex() { return this.selected; }

  selectedSectorId() {
    const sector = this._sectorAt(this.selected);
    return sector == null ? "" : sector.id;
  }

  discoveredCount() {
    return this.game.session.universe.discoveredCount();
  }

  hiddenCount() {
    return this.game.session.universe.sectorCount() - this.discoveredCount();
  }

  sectorsCount() {
    return this.game.session.universe.sectorCount();
  }

  messageValue() { return this.message; }
  modeValue() { return this.mode; }

  _galaxyTint(galaxy) {
    let t = this.galaxyTints.get(galaxy);
    if (t == null) {
      const hex = galaxy.nebulaColor;
      const r = ((hex >> 16) & 0xff) / 255;
      const g = ((hex >> 8) & 0xff) / 255;
      const b = (hex & 0xff) / 255;
      const glow = new Color(Math.min(1, r * 1.20 + 0.14),
        Math.min(1, g * 1.20 + 0.14),
        Math.min(1, b * 1.20 + 0.14), 1);
      const core = new Color(Math.min(1, r * 1.35 + 0.22),
        Math.min(1, g * 1.35 + 0.22),
        Math.min(1, b * 1.35 + 0.22), 1);
      t = [glow, core];
      this.galaxyTints.set(galaxy, t);
    }
    return t;
  }

  _sectorAt(index) {
    let i = 0;
    for (const galaxy of this.game.session.universe.galaxies()) {
      for (const system of galaxy.systems) {
        for (const sector of system.sectors) {
          if (i === index) return sector;
          i++;
        }
      }
    }
    return null;
  }

  _galaxyOf(sector) {
    return sector == null ? null
      : this.game.session.universe.galaxy(this._galaxyIdOf(sector));
  }

  _galaxyIdOf(sector) {
    const system = sector == null ? null
      : this.game.session.universe.system(sector.systemId);
    return system == null ? "" : system.galaxyId;
  }

  _systemOf(sector) {
    return sector == null ? null : this.game.session.universe.system(sector.systemId);
  }

  handle() {
    if (this.btnBack == null) {
      this.layout();
    }
    if (this.game.tapped(this.btnBack)) {
      this.game.closeMap();
      return true;
    }
    if (this.game.tapped(this.btnLocal)) {
      this.game.openLocalMap();
      return true;
    }
    if (this.game.tapped(this.btnMode)) {
      this.mode = this.mode === TRAVEL_MODE.WARP
        ? TRAVEL_MODE.CONVENTIONAL : TRAVEL_MODE.WARP;
      this.btnMode.label = this.mode === TRAVEL_MODE.WARP ? "WARP" : "CONVENCIONAL";
      this.message = "";
      return true;
    }
    if (this.game.tapped(this.btnZoomIn)) {
      this.zoom = Math.min(4, this.zoom * 1.3);
      return true;
    }
    if (this.game.tapped(this.btnZoomOut)) {
      this.zoom = Math.max(0.6, this.zoom / 1.3);
      return true;
    }
    this._handleDrag();
    if (this.game.screenInput.justTouched()) {
      const sx = this.game.screenInput.getX();
      const sy = this.game.screenInput.getY();
      if (sx >= this.mapX && sx <= this.mapX + this.mapW
          && sy >= this.mapY && sy <= this.mapY + this.mapH) {
        this._selectNode(sx, sy);
        return true;
      }
    }
    if (this.game.tapped(this.btnTravel)) {
      this._travel();
      return true;
    }
    return false;
  }

  _handleDrag() {
    const input = this.game.screenInput;
    if (this.dragPointer >= 0 && !input.isTouched(this.dragPointer)) {
      this.dragPointer = -1;
    }
    if (this.dragPointer < 0) {
      for (let i = 0; i < 5; i++) {
        if (input.isTouched(i)) {
          const x = input.getX(i);
          const y = input.getY(i);
          if (x >= this.mapX && x <= this.mapX + this.mapW
              && y >= this.mapY && y <= this.mapY + this.mapH) {
            this.dragPointer = i;
            this.lastDragX = x;
            this.lastDragY = y;
            break;
          }
        }
      }
      return;
    }
    const x = input.getX(this.dragPointer);
    const y = input.getY(this.dragPointer);
    this.panX += x - this.lastDragX;
    this.panY += y - this.lastDragY;
    this.lastDragX = x;
    this.lastDragY = y;
  }

  _computeProjection() {
    let minX = Number.MAX_VALUE;
    let maxX = -Number.MAX_VALUE;
    let minY = Number.MAX_VALUE;
    let maxY = -Number.MAX_VALUE;
    for (let i = 0; i < this.game.session.universe.sectorCount(); i++) {
      const sector = this._sectorAt(i);
      if (sector == null || !this.game.session.universe.isDiscovered(sector.id)) {
        continue;
      }
      minX = Math.min(minX, sector.mapX);
      maxX = Math.max(maxX, sector.mapX);
      minY = Math.min(minY, sector.mapY);
      maxY = Math.max(maxY, sector.mapY);
    }
    if (minX > maxX) {
      minX = 0;
      maxX = 1;
      minY = 0;
      maxY = 1;
    }
    const spanX = Math.max(1, maxX - minX);
    const spanY = Math.max(1, maxY - minY);
    this.scale = Math.min(this.mapW / spanX, this.mapH / spanY) * 0.62 * this.zoom;
    this.centerMapX = (minX + maxX) * 0.5;
    this.centerMapY = (minY + maxY) * 0.5;
  }

  _nodeX(wx) {
    return this.mapX + this.mapW * 0.5 + this.panX + (wx - this.centerMapX) * this.scale;
  }

  _nodeY(wy) {
    return this.mapY + this.mapH * 0.5 + this.panY + (wy - this.centerMapY) * this.scale;
  }

  _selectNode(sx, sy) {
    let best = -1;
    let bestDist = 22 * this.game.u;
    for (let i = 0; i < this.game.session.universe.sectorCount(); i++) {
      const sector = this._sectorAt(i);
      if (sector == null || !this.game.session.universe.isDiscovered(sector.id)) {
        continue;
      }
      const dx = sx - this._nodeX(sector.mapX);
      const dy = sy - this._nodeY(sector.mapY);
      const d = Math.sqrt(dx * dx + dy * dy);
      if (d < bestDist) {
        bestDist = d;
        best = i;
      }
    }
    if (best >= 0) {
      this.selected = best;
      this.message = "";
    }
  }

  _travel() {
    const sector = this._sectorAt(this.selected);
    if (sector == null) {
      this.message = "ELIGE UN DESTINO";
      return;
    }
    if (sector.id === this.game.session.currentSector.id) {
      this.message = "YA ESTAS EN ESTE SECTOR";
      return;
    }
    if (!this.game.session.universe.isDiscovered(sector.id)) {
      this.message = "SECTOR NO DESCUBIERTO";
      return;
    }
    const plan = TravelPlan.quote(this.game.session, sector.id, this.mode);
    if (!plan.ok()) {
      this.message = plan.error;
      return;
    }
    if (this.game.travelTo(sector.id, this.mode)) {
      this.game.closeMap();
    } else {
      this.message = "NO SE PUDO VIAJAR";
    }
  }

  draw(w, h) {
    if (this.btnBack == null) {
      this.layout(w, h);
    }
    const u = this.game.u;
    const camX = this.game.time * 9 * u;
    const camY = this.game.time * 4 * u;
    this._computeProjection();

    const shapes = this.shapes;
    shapes.begin(0);
    Visuals.skyGradient(shapes, 0, 0, w, h);
    shapes.end();
    this.batch.begin();
    Visuals.additive(this.batch);
    this.space.nebula(w * 0.5 + camX, h * 0.5 + camY, w, h, u, 0.8);
    this.space.stars(w * 0.5 + camX, h * 0.5 + camY, w, h, u, 0.8);
    this.batch.end();
    Visuals.normal(this.batch);

    shapes.begin(0);
    this.ui.grid(w, h, 80 * u, 0.018);
    this.ui.frame(this.px, this.py, this.pw, this.ph, 14 * u, PANEL_C, PANEL_EDGE, ACCENT);
    this.ui.panel(this.mapX, this.mapY, this.mapW, this.mapH, 8 * u, DECK_C, PANEL_EDGE);
    this._drawGraph();
    const canTravel = this._sectorAt(this.selected) != null
      && this._sectorAt(this.selected).id !== this.game.session.currentSector.id
      && this.game.session.universe.isDiscovered(this._sectorAt(this.selected).id);
    this.ui.drawButton(this.btnTravel, BTN_PRIMARY, canTravel);
    this.ui.drawButton(this.btnBack, BTN_SECONDARY, true);
    this.ui.drawButton(this.btnLocal, BTN_SECONDARY, true);
    this.ui.drawButton(this.btnMode, BTN_WARM, true);
    this.ui.drawButton(this.btnZoomIn, BTN_SECONDARY, true);
    this.ui.drawButton(this.btnZoomOut, BTN_SECONDARY, true);
    this.ui.drawWarpIcon(this.btnTravel.bounds.x + 22 * u,
      this.btnTravel.bounds.y + this.btnTravel.bounds.height * 0.5,
      8 * u, canTravel ? ACCENT : TEXT_OFF);
    shapes.end();

    this.batch.begin();
    this.ui.textLeft("MAPA DE NAVEGACION", this.px + 24 * u, h - 32 * u,
      0.94 * u, TEXT);
    const currentGalaxy = this._galaxyOf(this.game.session.currentSector);
    const currentSystem = this._systemOf(this.game.session.currentSector);
    this.ui.textLeftFit("ACTUAL  "
        + (currentGalaxy == null ? "?" : currentGalaxy.name)
        + " / " + (currentSystem == null ? "?" : currentSystem.name)
        + " / " + (this.game.session.currentSector == null ? "?"
          : this.game.session.currentSector.name),
      this.px + 24 * u, h - 58 * u, 0.66 * u, this.pw - 48 * u,
      TEXT_DIM);
    this.ui.textLeft("DESCUBIERTOS " + this.discoveredCount() + "/" + this.sectorsCount(),
      this.px + 24 * u, h - 80 * u, 0.60 * u, TEXT_OFF);
    this._drawGraphLabels();
    this._drawFooter();
    this.batch.end();
  }

  _drawGraph() {
    const u = this.game.u;
    const shapes = this.shapes;
    // Aristas sector-sector dentro del mismo sistema.
    for (const galaxy of this.game.session.universe.galaxies()) {
      for (const system of galaxy.systems) {
        for (let i = 0; i < system.sectors.length; i++) {
          for (let j = i + 1; j < system.sectors.length; j++) {
            const a = system.sectors[i];
            const b = system.sectors[j];
            if (!this.game.session.universe.isDiscovered(a.id)
                || !this.game.session.universe.isDiscovered(b.id)) {
              continue;
            }
            shapes.setColor(EDGE_C);
            shapes.rectLine(this._nodeX(a.mapX), this._nodeY(a.mapY),
              this._nodeX(b.mapX), this._nodeY(b.mapY), 1.2 * u);
          }
        }
      }
    }
    // Nodos de galaxia y sistema.
    for (const galaxy of this.game.session.universe.galaxies()) {
      if (!this._galaxyKnown(galaxy)) continue;
      const gx = this._nodeX(galaxy.mapX);
      const gy = this._nodeY(galaxy.mapY);
      const tint = this._galaxyTint(galaxy);
      shapes.setColor(tint[0].r, tint[0].g, tint[0].b, 0.10);
      shapes.circle(gx, gy, 34 * u);
      shapes.setColor(tint[1]);
      shapes.circle(gx, gy, 5 * u);
      for (const system of galaxy.systems) {
        if (!this._systemKnown(system)) continue;
        const sx = this._nodeX(system.mapX);
        const sy = this._nodeY(system.mapY);
        // X-2: el starColor de la galaxia tiñe sutilmente el nodo.
        systemNodeColor(galaxy);
        shapes.setColor(STAR_NODE.r, STAR_NODE.g, STAR_NODE.b, 0.75);
        shapes.circle(sx, sy, 8 * u);
        shapes.setColor(EDGE_C);
        shapes.rectLine(gx, gy, sx, sy, 1 * u);
      }
    }
    // Ruta desde el sector actual al elegido.
    const routeTo = this._sectorAt(this.selected);
    if (routeTo != null && this.game.session.currentSector != null
        && routeTo.id !== this.game.session.currentSector.id
        && this.game.session.universe.isDiscovered(routeTo.id)) {
      const from = this.game.session.currentSector;
      shapes.setColor(ROUTE_C);
      shapes.rectLine(this._nodeX(from.mapX), this._nodeY(from.mapY),
        this._nodeX(routeTo.mapX), this._nodeY(routeTo.mapY), 1.8 * u);
    }
    // Sectores descubiertos.
    for (let i = 0; i < this.game.session.universe.sectorCount(); i++) {
      const sector = this._sectorAt(i);
      if (sector == null || !this.game.session.universe.isDiscovered(sector.id)) {
        continue;
      }
      const x = this._nodeX(sector.mapX);
      const y = this._nodeY(sector.mapY);
      const current = sector.id === this.game.session.currentSector.id;
      const chosen = i === this.selected;
      if (chosen) {
        shapes.setColor(ACCENT.r, ACCENT.g, ACCENT.b, 0.28);
        shapes.circle(x, y, 16 * u);
      }
      shapes.setColor(current ? GOOD : chosen ? ACCENT : INFO);
      shapes.circle(x, y, current ? 6 * u : 4.5 * u);
      if (current) {
        shapes.setColor(GOOD.r, GOOD.g, GOOD.b, 0.35);
        shapes.circle(x, y, 12 * u);
      }
    }
  }

  _drawGraphLabels() {
    const u = this.game.u;
    const ui = this.ui;
    for (const galaxy of this.game.session.universe.galaxies()) {
      if (!this._galaxyKnown(galaxy)) continue;
      ui.textLeftFit(galaxy.name, this._nodeX(galaxy.mapX) - 26 * u,
        this._nodeY(galaxy.mapY) - 10 * u, 0.54 * u, 120 * u,
        TEXT_DIM);
    }
    for (let i = 0; i < this.game.session.universe.sectorCount(); i++) {
      const sector = this._sectorAt(i);
      if (sector == null || !this.game.session.universe.isDiscovered(sector.id)) {
        continue;
      }
      const x = this._nodeX(sector.mapX);
      const y = this._nodeY(sector.mapY);
      ui.textCenteredFit((i === this.selected ? "> " : "") + sector.name,
        x, y - 20 * u, 0.50 * u, 90 * u,
        i === this.selected ? ACCENT : TEXT_DIM);
    }
  }

  _galaxyKnown(galaxy) {
    for (const system of galaxy.systems) {
      if (this._systemKnown(system)) return true;
    }
    return false;
  }

  _systemKnown(system) {
    for (const sector of system.sectors) {
      if (this.game.session.universe.isDiscovered(sector.id)) return true;
    }
    return false;
  }

  _drawFooter() {
    const u = this.game.u;
    const sector = this._sectorAt(this.selected);
    const plan = sector == null ? null
      : TravelPlan.quote(this.game.session, sector.id, this.mode);
    let info;
    if (sector == null) {
      info = "ELIGE UN DESTINO";
    } else if (!this.game.session.universe.isDiscovered(sector.id)) {
      info = "SECTOR NO DESCUBIERTO";
    } else if (sector.id === this.game.session.currentSector.id) {
      info = "ESTAS EN " + sector.name;
    } else if (plan != null && plan.ok()) {
      info = sector.name + "   " + plan.distance.toFixed(1) + " u   C" + plan.fuelCost
        + " E" + plan.energyCost + "   " + plan.timeLabel();
    } else {
      info = plan == null || plan.error.length === 0 ? "SIN COSTE" : plan.error;
    }
    this.ui.textCenteredFit(info, this.px + this.pw * 0.5, this.py + 178 * u,
      0.66 * u, this.pw - 40 * u, TEXT);
    this.ui.textLeft("MODO", this.btnMode.bounds.x + this.btnMode.bounds.width + 12 * u,
      this.py + 214 * u, 0.56 * u, TEXT_OFF);
    if (this.message.length > 0) {
      this.ui.textCenteredFit(this.message, this.px + this.pw * 0.5, this.py + 152 * u,
        0.60 * u, this.pw - 40 * u, WARN);
    } else {
      const warp = sector == null ? null
        : TravelPlan.quote(this.game.session, sector.id, TRAVEL_MODE.WARP);
      const conv = sector == null ? null
        : TravelPlan.quote(this.game.session, sector.id,
          TRAVEL_MODE.CONVENTIONAL);
      const both = "WARP "
        + (warp == null ? "-" : warp.ok() ? "OK" : warp.error)
        + "   CONV "
        + (conv == null ? "-" : conv.ok() ? "OK" : conv.error);
      this.ui.textCenteredFit(both, this.px + this.pw * 0.5, this.py + 152 * u,
        0.56 * u, this.pw - 40 * u, TEXT_OFF);
    }
    this.ui.textCenteredFit("ARRASTRA PARA MOVER   +/- ZOOM", this.px + this.pw * 0.5,
      this.py + 132 * u, 0.48 * u, this.pw - 40 * u, TEXT_OFF);
    this.ui.drawButtonText(this.btnTravel, true);
    this.ui.drawButtonText(this.btnBack, true);
    this.ui.drawButtonText(this.btnLocal, true);
    this.ui.drawButtonText(this.btnMode, true);
    this.ui.drawButtonText(this.btnZoomIn, true);
    this.ui.drawButtonText(this.btnZoomOut, true);
  }
}
