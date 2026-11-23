// Dibuja un interior cenital con formas y texto (InteriorRenderer). No crea
// objetos por frame; las etiquetas usan los nombres ya existentes en las salas.
import { Color } from "../gdx/Color.js";
import { MathUtils } from "../gdx/MathUtils.js";
import { ACTION } from "../core/Interactable.js";
import { INTERIOR_KIND } from "../core/InteriorScene.js";
import { Avatar, AVATAR_RADIUS } from "../core/Avatar.js";
import { absHash, floorMod, hashOf } from "../gdx/JavaString.js";
import { Visuals, GOLD, GOOD, WARN, ACCENT } from "./Visuals.js";
import { PART } from "../core/ShipConstants.js";
import { Ship, RADIUS as SHIP_RADIUS } from "../core/Ship.js";

const FLOOR = new Color(0.085, 0.125, 0.205, 1);
const FLOOR_HUB = new Color(0.100, 0.155, 0.250, 1);
const WALL = new Color(0.28, 0.52, 0.82, 0.85);
const WALL_INNER = new Color(0.10, 0.20, 0.34, 1);
/** Verde de seguridad industrial (OSHA) para SALIDA/egress. */
const DOOR_C = new Color(0.30, 0.85, 0.48, 0.9);
const TEXT_C = new Color(0.82, 0.92, 1, 1);
const TEXT_DIM = new Color(0.55, 0.70, 0.85, 1);
const SUIT_MID = new Color(0.28, 0.62, 0.72, 1);
const SUIT_LIGHT = new Color(0.55, 0.90, 1, 1);
const HIGHLIGHT = new Color(1, 0.82, 0.35, 1);

const ROOM_WARM = new Color(1, 0.80, 0.52, 1);
const REFINERY_HOT = new Color(1, 0.58, 0.15, 1);
// Casco y paneles (silueta orgánica de nave)
const HULL_OUT = new Color(0.065, 0.115, 0.185, 1);
const HULL_PLATE = new Color(0.155, 0.28, 0.44, 1);
const FLOOR_SEAM = new Color(0.070, 0.108, 0.165, 1);
const PANEL = new Color(0.225, 0.35, 0.525, 1);
const PANEL_DARK = new Color(0.125, 0.205, 0.325, 1);
const RIVET = new Color(0.52, 0.68, 0.86, 0.9);
const VENT = new Color(0.055, 0.085, 0.135, 1);
const HAZARD_Y = new Color(0.94, 0.78, 0.20, 1);
const HAZARD_D = new Color(0.09, 0.09, 0.09, 1);
const STRIP_CORE = new Color(1, 0.86, 0.58, 0.95);
const CHEVRON = new Color(0.145, 0.24, 0.36, 1);
const FLOOR_CORRIDOR = new Color(0.088, 0.128, 0.195, 1);
const GUIDE_DASH = new Color(0.94, 0.78, 0.20, 0.65);
const SUIT_LIMB = new Color(0.16, 0.22, 0.30, 1);
const SUIT_SEAM = new Color(0.05, 0.09, 0.13, 1);
const SUIT_BOOT = new Color(0.10, 0.13, 0.18, 1);
const BACKPACK = new Color(0.13, 0.17, 0.25, 1);
const TANK = new Color(0.30, 0.40, 0.52, 1);
const VISOR_PLAYER = new Color(0.10, 0.62, 0.82, 1);
const VISOR_CIVIL = new Color(0.30, 0.85, 0.98, 1);
const VISOR_TECH = new Color(1, 0.56, 0.16, 1);
const VISOR_DEALER = new Color(0.98, 0.78, 0.36, 1);
const VISOR_WORKSHOP = new Color(0.70, 0.92, 0.34, 1);

/** Color de traje por rol de NPC (limb/torso/light/helmet). */
const NPC_SUITS = [
  [new Color(0.34, 0.24, 0.17, 1), new Color(0.82, 0.55, 0.32, 1),
   new Color(0.96, 0.76, 0.50, 1), new Color(0.92, 0.88, 0.80, 1)],
  [new Color(0.17, 0.32, 0.24, 1), new Color(0.45, 0.70, 0.55, 1),
   new Color(0.66, 0.90, 0.74, 1), new Color(0.92, 0.88, 0.80, 1)],
  [new Color(0.24, 0.20, 0.36, 1), new Color(0.60, 0.50, 0.78, 1),
   new Color(0.78, 0.68, 0.96, 1), new Color(0.92, 0.88, 0.80, 1)],
  [new Color(0.30, 0.28, 0.15, 1), new Color(0.72, 0.68, 0.42, 1),
   new Color(0.90, 0.88, 0.60, 1), new Color(0.92, 0.88, 0.80, 1)],
];

export class InteriorRenderer {
  constructor(shapes, batch, font) {
    this.shapes = shapes;
    this.batch = batch;
    this.font = font;
  }

  draw(scene, avatar, time) {
    this.drawWithShip(scene, avatar, time, null);
  }

  drawWithShip(scene, avatar, time, playerShip) {
    if (scene == null) return;
    for (const room of scene.rooms) this._drawRoom(scene, room, time);
    // La nave del jugador anclada en el hangar.
    if (playerShip != null && scene.kind === INTERIOR_KIND.MOTHERSHIP) {
      const hangar = scene.rooms.find((r) => r.id === "hangar") ?? null;
      if (hangar != null) {
        Ship._drawBody(this.shapes, hangar.x - 10, hangar.y + 10, 90, 52,
          false, 0.97, time,
          playerShip.part[PART.WING_LEFT], playerShip.part[PART.WING_RIGHT],
          playerShip.shipClass, playerShip.shipCategory, null);
      }
    }
    this._drawProps(scene, time);
    this._drawRoomCorridors(scene);
    this._drawDoors(scene, avatar, time);
    const near = avatar == null ? null : scene.nearest(avatar.x, avatar.y);
    for (let i = 0; i < scene.interactables.length; i++) {
      const item = scene.interactables[i];
      const color = item.action === ACTION.EXIT ? DOOR_C : Visuals.GOLD;
      const pulse = Visuals.reduceFlash ? 0.75 : 0.75 + 0.25 * Math.sin(time * 3 + i);
      this.shapes.setColor(color.r, color.g, color.b, 0.16 * pulse);
      this.shapes.circle(item.x, item.y, item.radius);
      this.shapes.setColor(color);
      this.shapes.circle(item.x, item.y, 9);
      this.shapes.setColor(0.03, 0.05, 0.08, 0.85);
      this.shapes.circle(item.x, item.y, 4);
      if (item === near) {
        this.shapes.setColor(HIGHLIGHT.r, HIGHLIGHT.g, HIGHLIGHT.b, 0.90);
        this.shapes.circle(item.x, item.y, item.radius + 5);
        this.shapes.setColor(FLOOR);
        this.shapes.circle(item.x, item.y, item.radius + 1.5);
      }
    }
    this._drawNpcs(scene, time);
    if (avatar != null) this._drawAvatar(avatar, time);
  }

  /** Mobiliario y props estáticos guiados por la acción de cada interactuable. */
  _drawProps(scene, time) {
    for (const item of scene.interactables) {
      const shapes = this.shapes;
      const x = item.x;
      const y = item.y;
      switch (item.action) {
        case ACTION.STORAGE:
          shapes.setColor(0.19, 0.24, 0.15, 1);
          shapes.rect(x - 14, y - 13, 11, 8);
          shapes.rect(x + 3, y - 13, 11, 8);
          shapes.setColor(0.27, 0.33, 0.20, 1);
          shapes.rect(x - 6, y - 4, 11, 8);
          shapes.setColor(0.55, 0.72, 0.32, 0.9);
          shapes.rect(x - 13, y + 6, 26, 1.6);
          break;
        case ACTION.REPAIR:
          shapes.setColor(0.23, 0.28, 0.37, 1);
          shapes.rect(x - 17, y - 6, 34, 8);
          shapes.setColor(0.34, 0.42, 0.55, 1);
          shapes.rectLine(x - 11, y + 2, x - 6, y + 13, 2.2);
          shapes.rectLine(x - 6, y + 13, x + 3, y + 10, 2);
          shapes.setColor(ACCENT);
          shapes.circle(x + 3, y + 10, 1.7);
          break;
        case ACTION.REFINERY:
          shapes.setColor(0.30, 0.34, 0.43, 1);
          shapes.rect(x - 24, y - 2, 13, 3.6);
          shapes.rect(x + 11, y - 2, 13, 3.6);
          shapes.setColor(0.15, 0.16, 0.20, 1);
          shapes.circle(x, y, 10);
          shapes.setColor(1, 0.60, 0.16, 0.95);
          shapes.circle(x, y, 5.8);
          break;
        case ACTION.MARKET:
          shapes.setColor(0.30, 0.23, 0.10, 1);
          shapes.rect(x - 19, y - 7, 38, 9);
          shapes.setColor(0.98, 0.78, 0.36, 0.92);
          shapes.rect(x - 16, y + 3.4, 6.4, 4.4);
          shapes.rect(x + 10, y + 3.4, 6.4, 4.4);
          break;
        case ACTION.EXIT:
          shapes.setColor(0.10, 0.30, 0.22, 1);
          shapes.rect(x - 14, y - 13, 4.4, 26);
          shapes.rect(x + 9.6, y - 13, 4.4, 26);
          shapes.setColor(0.35, 1, 0.55, 0.95);
          shapes.rect(x - 14, y + 8.6, 4.4, 3.2);
          shapes.rect(x + 9.6, y + 8.6, 4.4, 3.2);
          break;
        case ACTION.BUY_SHIP: {
          // Escritorio y holograma de nave (gira lento): silueta compuesta
          // con casco rombo, 2 alas triangulares y motor con glow
          // (UPD-007-T11 / N-2). Misma paleta holografica cian, sin
          // allocations por frame.
          shapes.setColor(0.19, 0.24, 0.35, 1);
          shapes.rect(x - 14, y - 9, 28, 6.4);
          const ha = time * 1.4;
          const hfx = MathUtils.cosDeg(ha);
          const hfy = MathUtils.sinDeg(ha);
          const hpx = -hfy;
          const hpy = hfx;
          const hcx = x;
          const hcy = y + 9;
          // Alas en flecha (2 triangulos), detras del casco.
          shapes.setColor(0.35, 0.95, 1, 0.34);
          shapes.triangle(hcx + hfx * 2.5 - hpx * 3.2, hcy + hfy * 2.5 - hpy * 3.2,
            hcx - hfx * 5 - hpx * 8, hcy - hfy * 5 - hpy * 8,
            hcx - hfx * 5 - hpx * 2.8, hcy - hfy * 5 - hpy * 2.8);
          shapes.triangle(hcx + hfx * 2.5 + hpx * 3.2, hcy + hfy * 2.5 + hpy * 3.2,
            hcx - hfx * 5 + hpx * 8, hcy - hfy * 5 + hpy * 8,
            hcx - hfx * 5 + hpx * 2.8, hcy - hfy * 5 + hpy * 2.8);
          // Glow tenue del motor, tras el casco.
          shapes.setColor(0.55, 0.95, 1, 0.22);
          shapes.circle(hcx - hfx * 8.6, hcy - hfy * 8.6, 4.2);
          shapes.setColor(0.35, 0.95, 1, 0.50);
          shapes.circle(hcx - hfx * 8.8, hcy - hfy * 8.8, 2.2);
          // Casco rombo (2 triangulos compartiendo eje).
          shapes.setColor(0.35, 0.95, 1, 0.75);
          shapes.triangle(hcx + hfx * 10, hcy + hfy * 10,
            hcx + hfx * 0.5 - hpx * 3.8, hcy + hfy * 0.5 - hpy * 3.8,
            hcx - hfx * 8, hcy - hfy * 8);
          shapes.triangle(hcx + hfx * 10, hcy + hfy * 10,
            hcx - hfx * 8, hcy - hfy * 8,
            hcx + hfx * 0.5 + hpx * 3.8, hcy + hfy * 0.5 + hpy * 3.8);
          // Tobera del motor sobre el glow.
          shapes.setColor(0.55, 0.95, 1, 0.88);
          shapes.circle(hcx - hfx * 8.8, hcy - hfy * 8.8, 1.3);
          break;
        }
        case ACTION.EQUIP:
          shapes.setColor(0.17, 0.21, 0.30, 1);
          shapes.rect(x - 14, y - 11, 28, 22);
          for (let k = 0; k < 4; k++) {
            shapes.setColor(k === 1 ? 0.35 : 0.10, k === 1 ? 0.9 : 0.16, k === 1 ? 0.45 : 0.22, 0.9);
            shapes.circle(x - 9 + k * 6, y, 1.7);
          }
          break;
        case ACTION.FUEL: {
          // Surtidor con visor y manguera hacia el tanque (N-6).
          shapes.setColor(0.24, 0.26, 0.31, 1);
          shapes.rect(x - 9, y - 11, 15, 22);
          shapes.setColor(0.98, 0.72, 0.25, 0.92);
          shapes.rect(x - 6.6, y + 1, 10.4, 4);
          shapes.setColor(0.32, 0.33, 0.37, 1);
          shapes.rectLine(x + 6, y + 1, x + 15, y - 8, 2);
          // Tanque vertical: cuerpo, tapa y nivel de combustible.
          shapes.setColor(0.20, 0.22, 0.27, 1);
          shapes.rect(x + 15.5, y - 11, 8, 22);
          shapes.setColor(0.34, 0.36, 0.41, 1);
          shapes.rect(x + 15, y + 11, 9, 2.4);
          // Ventana del nivel con la linea de combustible (2/3 lleno).
          shapes.setColor(0.05, 0.07, 0.10, 1);
          shapes.rect(x + 17, y - 8, 3.6, 16);
          shapes.setColor(ACCENT.r, ACCENT.g, ACCENT.b, 0.9);
          shapes.rect(x + 17.4, y - 8, 2.8, 10.6);
          shapes.setColor(1, 0.86, 0.45, 1);
          shapes.rect(x + 17.4, y + 2.4, 2.8, 1.2);
          // Brida donde la manguera entra al tanque.
          shapes.setColor(0.42, 0.44, 0.50, 1);
          shapes.circle(x + 15.5, y - 8, 1.3);
          break;
        }
        case ACTION.CONTRACTS:
          shapes.setColor(0.32, 0.25, 0.12, 1);
          shapes.rect(x - 13, y - 10, 26, 20);
          shapes.setColor(0.92, 0.88, 0.76, 0.95);
          shapes.rect(x - 9, y + 1.4, 5.6, 4.2);
          shapes.rect(x + 3.4, y + 1.4, 5.6, 4.2);
          shapes.rect(x - 9, y - 5.4, 5.6, 4.2);
          break;
        case ACTION.BOARD_SHIP: {
          shapes.setColor(0.35, 0.85, 1, 0.55);
          shapes.circle(x, y, 8.4);
          shapes.setColor(0.22, 0.58, 0.75, 0.55);
          for (let k = 0; k < 4; k++) {
            const a = k * 90;
            shapes.rectLine(x + MathUtils.cosDeg(a) * 4, y + MathUtils.sinDeg(a) * 4,
              x + MathUtils.cosDeg(a) * 8.4, y + MathUtils.sinDeg(a) * 8.4, 1.8);
          }
          break;
        }
        case ACTION.REST:
          shapes.setColor(0.15, 0.21, 0.34, 1);
          shapes.rect(x - 16, y - 13, 12.5, 27);
          shapes.rect(x + 3.5, y - 13, 12.5, 27);
          shapes.setColor(0.09, 0.14, 0.26, 1);
          shapes.rect(x - 13.8, y - 10.8, 8, 9.4);
          shapes.rect(x - 13.8, y + 2.6, 8, 9.4);
          shapes.rect(x + 5.7, y - 10.8, 8, 9.4);
          shapes.rect(x + 5.7, y + 2.6, 8, 9.4);
          shapes.setColor(ACCENT.r, ACCENT.g, ACCENT.b, 0.9);
          shapes.circle(x, y + 17, 1.7);
          break;
        default:
          break;
      }
    }
  }

  /** Pasada aditiva: luz cálida de salas, lámparas y núcleo de refinería. */
  drawGlow(scene, art, batch, time) {
    if (scene == null) return;
    // Luz ambiental tenue + charcos cálidos de las tiras por sala.
    for (const room of scene.rooms) {
      art.glow(batch, room.x, room.y, room.width * 0.75,
        ROOM_WARM, 0.10);
      const stripY = room.y + room.height * 0.31;
      art.glow(batch, room.x, stripY, room.width * 0.30, ROOM_WARM, 0.17);
      art.glow(batch, room.x - room.width * 0.26, stripY,
        room.width * 0.18, ROOM_WARM, 0.15);
      art.glow(batch, room.x + room.width * 0.26, stripY,
        room.width * 0.18, ROOM_WARM, 0.15);
    }
    for (const room of scene.rooms) {
      if (room.id === "dealer") {
        art.glow(batch, room.x, room.y + room.height * 0.5 - 40,
          44, Visuals.INFO, 0.13);
      } else if (room.id === "cockpit") {
        art.glow(batch, room.x, room.y + room.height * 0.5 - 34,
          60, Visuals.INFO, 0.16);
      } else if (room.id === "technical") {
        art.glow(batch, room.x - room.width * 0.5 + 38, room.y - 40,
          24, Visuals.INFO, 0.12);
      } else if (room.id === "living") {
        art.glow(batch, room.x + 60, room.y + 30, 22, ROOM_WARM, 0.15);
      }
    }
    for (const item of scene.interactables) {
      switch (item.action) {
        case ACTION.REFINERY:
          art.glow(batch, item.x, item.y, 26, REFINERY_HOT,
            0.30 + 0.15 * (Visuals.reduceFlash ? 0.5 : (0.5 + 0.5 * MathUtils.sin(time * 2.4))));
          break;
        case ACTION.FUEL:
          art.glow(batch, item.x, item.y, 20, Visuals.ACCENT, 0.16);
          break;
        case ACTION.REPAIR:
          art.glow(batch, item.x, item.y, 22, Visuals.ACCENT,
            0.17 + 0.09 * (Visuals.reduceFlash ? 0.5 : (0.5 + 0.5 * MathUtils.sin(time * 3.1))));
          break;
        case ACTION.MARKET:
          art.glow(batch, item.x, item.y, 26, Visuals.GOLD, 0.13);
          break;
        case ACTION.REST:
          art.glow(batch, item.x, item.y + 12, 18, Visuals.ACCENT, 0.17);
          break;
        case ACTION.EXIT:
          art.glow(batch, item.x, item.y, 22, Visuals.GOOD, 0.18);
          break;
        case ACTION.BOARD_SHIP:
          art.glow(batch, item.x, item.y, 26, Visuals.INFO, 0.16);
          break;
        default:
          break;
      }
    }
  }

  /** Sala con silueta de casco: placa octagonal, paneles, cables, tiras y extras. */
  _drawRoom(scene, room, time) {
    const shapes = this.shapes;
    const hub = room.id === "hub";
    const cx = room.x;
    const cy = room.y;
    const w = room.width;
    const h = room.height;
    const left = cx - w * 0.5;
    const bottom = cy - h * 0.5;

    // Placa de casco exterior y placa de acero (borde octagonal).
    this._octagon(cx, cy, w + 18, h + 18, 16, HULL_OUT);
    this._octagon(cx, cy, w + 4, h + 4, 12, HULL_PLATE);

    // Suelo con juntas de placa (2x2).
    shapes.setColor(hub ? FLOOR_HUB : FLOOR);
    shapes.rect(left + 20, bottom + 20, w - 40, h - 40);
    shapes.setColor(FLOOR_SEAM);
    shapes.rect(cx - 0.7, bottom + 22, 1.4, h - 44);
    shapes.rect(left + 22, cy - 0.7, w - 44, 1.4);
    shapes.setColor(RIVET.r, RIVET.g, RIVET.b, 0.75);
    for (let sx = -1; sx <= 1; sx += 2) {
      for (let sy = -1; sy <= 1; sy += 2) {
        shapes.circle(cx + sx * (w * 0.5 - 26), cy + sy * (h * 0.5 - 26), 1.4);
      }
    }

    // Paneles de pared con remaches; un lado lleva rejilla de ventilación.
    this._drawWallPanels(left, bottom, w, h, room);

    // Cables a lo largo de un lado (determinístico por id).
    this._drawCables(room);

    // Desgaste: manchas tenues deterministas.
    this._drawWear(room);

    // Chevrones de paso en puertas (apuntan hacia dentro de la sala).
    this._drawDoorChevrons(scene, room);

    // Tiras de luz cálidas + soportes.
    this._drawLightStrips(room, time);

    // Extras por identidad de sala o módulo.
    this._drawRoomExtras(room, time);

    // Sombra interior perimetral (oclusión) y marcas de suelo.
    const sl = left + 20;
    const sb = bottom + 20;
    const sw = w - 40;
    const sh = h - 40;
    shapes.setColor(0, 0, 0, 0.30);
    shapes.rect(sl, sb, sw, 4);
    shapes.rect(sl, sb + sh - 4, sw, 4);
    shapes.rect(sl, sb, 4, sh);
    shapes.rect(sl + sw - 4, sb, 4, sh);
    shapes.setColor(0.11, 0.17, 0.26, 0.4);
    for (let gx = sl + 30; gx < sl + sw - 20; gx += 46) {
      shapes.rect(gx, sb + 8, 1.1, sh - 16);
    }
  }

  _octagon(cx, cy, w, h, chamfer, color) {
    const l = cx - w * 0.5;
    const r = cx + w * 0.5;
    const b = cy - h * 0.5;
    const t = cy + h * 0.5;
    const k = chamfer;
    const vx = [l + k, r - k, r, r, r - k, l + k, l, l];
    const vy = [t, t, t - k, b + k, b, b, b + k, t - k];
    this.shapes.setColor(color);
    for (let i = 0; i < 8; i++) {
      const j = (i + 1) % 8;
      this.shapes.triangle(cx, cy, vx[i], vy[i], vx[j], vy[j]);
    }
  }

  /** Paneles de acero a lo largo de las cuatro paredes, con remaches y una rejilla. */
  _drawWallPanels(left, bottom, w, h, room) {
    const shapes = this.shapes;
    const bh = 13;
    const gap = 3;
    const seed = absHash(room.id);
    for (let side = 0; side < 4; side++) {
      const horizontal = side < 2;
      const span = horizontal ? w : h;
      const bandPos = side === 0 ? bottom + h - bh - 2
        : side === 1 ? bottom + 2
        : side === 2 ? left + w - bh - 2
        : left + 2;
      const segments = Math.max(3, Math.trunc(span / 58));
      const segW = (span - 24 - (segments - 1) * gap) / segments;
      for (let i = 0; i < segments; i++) {
        const segPos = (horizontal ? left : bottom) + 12
          + i * (segW + gap);
        const vent = (seed + side * 7 + i * 13) % 11 === 0;
        shapes.setColor((i + side) % 2 === 0 ? PANEL : PANEL_DARK);
        if (horizontal) {
          shapes.rect(segPos, bandPos, segW, bh);
        } else {
          shapes.rect(bandPos, segPos, bh, segW);
        }
        if (vent) {
          shapes.setColor(VENT);
          if (horizontal) {
            shapes.rect(segPos + 3, bandPos + 3, segW - 6, bh - 6);
            shapes.setColor(0.16, 0.22, 0.32, 1);
            for (let lx = segPos + 6; lx < segPos + segW - 4; lx += 5) {
              shapes.rect(lx, bandPos + 3, 1.4, bh - 6);
            }
          } else {
            shapes.rect(bandPos + 3, segPos + 3, bh - 6, segW - 6);
            shapes.setColor(0.16, 0.22, 0.32, 1);
            for (let ly = segPos + 6; ly < segPos + segW - 4; ly += 5) {
              shapes.rect(bandPos + 3, ly, bh - 6, 1.4);
            }
          }
        } else {
          // Remaches en las esquinas del panel.
          shapes.setColor(RIVET);
          const inset = 2.6;
          if (horizontal) {
            shapes.circle(segPos + inset, bandPos + inset, 0.9);
            shapes.circle(segPos + segW - inset, bandPos + inset, 0.9);
            shapes.circle(segPos + inset, bandPos + bh - inset, 0.9);
            shapes.circle(segPos + segW - inset, bandPos + bh - inset, 0.9);
          } else {
            shapes.circle(bandPos + inset, segPos + inset, 0.9);
            shapes.circle(bandPos + bh - inset, segPos + inset, 0.9);
            shapes.circle(bandPos + inset, segPos + segW - inset, 0.9);
            shapes.circle(bandPos + bh - inset, segPos + segW - inset, 0.9);
          }
        }
      }
    }
  }

  /** Carrera de cable con dos empalmes a lo largo de un lado (determinista). */
  _drawCables(room) {
    const shapes = this.shapes;
    const side = absHash(room.id) % 4;
    const left = room.x - room.width * 0.5;
    const bottom = room.y - room.height * 0.5;
    const w = room.width;
    const h = room.height;
    shapes.setColor(0.10, 0.16, 0.24, 1);
    if (side === 0) {
      shapes.rect(left + 22, bottom + h - 26, w - 44, 2.6);
      shapes.setColor(0.36, 0.48, 0.64, 1);
      shapes.rect(left + w * 0.33, bottom + h - 28.4, 4, 7);
      shapes.rect(left + w * 0.66, bottom + h - 28.4, 4, 7);
    } else if (side === 1) {
      shapes.rect(left + 22, bottom + 23, w - 44, 2.6);
      shapes.setColor(0.36, 0.48, 0.64, 1);
      shapes.rect(left + w * 0.33, bottom + 21, 4, 7);
      shapes.rect(left + w * 0.66, bottom + 21, 4, 7);
    } else if (side === 2) {
      shapes.rect(left + w - 25, bottom + 22, 2.6, h - 44);
      shapes.setColor(0.36, 0.48, 0.64, 1);
      shapes.rect(left + w - 28, bottom + h * 0.33, 7, 4);
      shapes.rect(left + w - 28, bottom + h * 0.66, 7, 4);
    } else {
      shapes.rect(left + 22, bottom + 22, 2.6, h - 44);
      shapes.setColor(0.36, 0.48, 0.64, 1);
      shapes.rect(left + 19, bottom + h * 0.33, 7, 4);
      shapes.rect(left + 19, bottom + h * 0.66, 7, 4);
    }
  }

  /** Manchas de desgaste tenues (deterministas por sala). */
  _drawWear(room) {
    const shapes = this.shapes;
    for (let i = 0; i < 3; i++) {
      const hx = hashOf(room.id, 11 + i * 7);
      const hy = hashOf(room.id, 23 + i * 5);
      const wx = room.x + (hx - 0.5) * (room.width - 80);
      const wy = room.y + (hy - 0.5) * (room.height - 80);
      const rx = 14 + hashOf(room.id, 31 + i * 3) * 26;
      const ry = 9 + hashOf(room.id, 47 + i * 3) * 16;
      shapes.setColor(0, 0, 0, 0.16);
      shapes.ellipse(wx - rx, wy - ry, rx * 2, ry * 2);
    }
  }

  /** Chevrones amarillos/negros en el umbral de cada puerta (apuntando a la sala). */
  _drawDoorChevrons(scene, room) {
    const shapes = this.shapes;
    for (const door of scene.doors) {
      const left = room.x - room.width * 0.5;
      const bottom = room.y - room.height * 0.5;
      if (door.x < left - 1 || door.x > left + room.width + 1
          || door.y < bottom - 1 || door.y > bottom + room.height + 1) continue;
      // Dirección hacia el interior de la sala.
      const dx = room.x - door.x;
      const dy = room.y - door.y;
      const len = Math.max(0.001, Math.sqrt(dx * dx + dy * dy));
      const nx = dx / len;
      const ny = dy / len;
      const px = -ny;
      const py = nx;
      for (let c = 0; c < 3; c++) {
        const base = 10 + c * 9;
        const tipx = door.x + nx * (base + 9);
        const tipy = door.y + ny * (base + 9);
        const w1 = 13;
        shapes.setColor(c % 2 === 0 ? HAZARD_Y : HAZARD_D);
        shapes.triangle(tipx, tipy,
          door.x + nx * base + px * w1, door.y + ny * base + py * w1,
          door.x + nx * base - px * w1, door.y + ny * base - py * w1);
      }
    }
  }

  /** Tiras de luz cálida en el techo de la sala. */
  _drawLightStrips(room, time) {
    const shapes = this.shapes;
    const len = room.width * 0.52;
    const x = room.x - len * 0.5;
    const y = room.y + room.height * 0.31;
    shapes.setColor(0.16, 0.15, 0.12, 1);
    shapes.rect(x - 4, y - 3, len + 8, 7);
    shapes.setColor(STRIP_CORE);
    shapes.rect(x, y - 1.6, len, 3.2);
    shapes.setColor(0.45, 0.36, 0.20, 1);
    shapes.rect(x - 8, y - 3, 4, 7);
    shapes.rect(x + len + 4, y - 3, 4, 7);
  }

  /** Extras por identidad de sala o tipo de módulo. */
  _drawRoomExtras(room, time) {
    const shapes = this.shapes;
    // Escotillas y juntas curvas del casco (N-1), deterministas por id.
    this._drawHullOpenings(room);
    const id = room.id;
    const left = room.x - room.width * 0.5;
    const bottom = room.y - room.height * 0.5;
    const w = room.width;
    const h = room.height;
    if (id === "hangar") {
      // Chevrones grandes del suelo de la bahía.
      shapes.setColor(CHEVRON);
      for (let i = 0; i < 2; i++) {
        const cy = room.y - 40 + i * 55;
        shapes.triangle(room.x - 70, cy, room.x, cy + 34, room.x + 70, cy);
        shapes.triangle(room.x - 44, cy + 10, room.x, cy + 36, room.x + 44, cy + 10);
      }
      // Pinzas de amarre en los muros laterales.
      for (let side = -1; side <= 1; side += 2) {
        const wallX = side < 0 ? left + 26 : left + w - 26;
        for (let k = -1; k <= 1; k++) {
          const cy = room.y + k * 52;
          shapes.setColor(0.20, 0.33, 0.48, 1);
          shapes.rect(wallX - 5, cy - 12, 10, 24);
          shapes.setColor(0.45, 0.66, 0.88, 1);
          shapes.rect(wallX - 3, cy - 8, 6, 16);
        }
      }
      // Columnas de cable en las esquinas superiores.
      for (let side = -1; side <= 1; side += 2) {
        const cx = room.x + side * (w * 0.5 - 46);
        shapes.setColor(0.12, 0.18, 0.27, 1);
        shapes.rect(cx - 2.4, bottom + h - 60, 4.8, 38);
        shapes.setColor(0.38, 0.5, 0.68, 1);
        shapes.rect(cx - 3.6, bottom + h - 66, 7.2, 6);
        shapes.rect(cx - 3.6, bottom + h - 30, 7.2, 6);
      }
      return;
    }
    if (id === "workshop") {
      // Carril de grúa con dos carros y un gancho.
      shapes.setColor(0.14, 0.2, 0.3, 1);
      shapes.rect(left + 20, bottom + h - 34, w - 40, 5);
      shapes.setColor(0.36, 0.5, 0.68, 1);
      shapes.rect(left + w * 0.30, bottom + h - 36, 8, 9);
      shapes.rect(left + w * 0.68, bottom + h - 36, 8, 9);
      shapes.setColor(0.2, 0.28, 0.4, 1);
      shapes.rectLine(left + w * 0.30 + 4, bottom + h - 27, left + w * 0.30 + 4, bottom + h - 60, 1.6);
      shapes.setColor(ACCENT);
      shapes.circle(left + w * 0.30 + 4, bottom + h - 62, 2.2);
      // Tablas de herramientas.
      for (let k = 0; k < 2; k++) {
        const ty = bottom + 46 + k * 40;
        shapes.setColor(0.17, 0.23, 0.34, 1);
        shapes.rect(left + 24, ty, 26, 22);
        shapes.setColor(0.42, 0.54, 0.7, 1);
        for (let d = 0; d < 6; d++) {
          shapes.circle(left + 29.5 + (d % 3) * 8, ty + 5.5 + Math.floor(d / 3) * 10, 1.1);
        }
      }
      return;
    }
    if (id === "commerce") {
      // Estanterías con cajas en el muro superior.
      shapes.setColor(0.14, 0.19, 0.28, 1);
      shapes.rect(left + 26, bottom + h - 34, w - 52, 4.4);
      for (let i = 0; i < 5; i++) {
        const bx = left + 34 + i * ((w - 68) / 5);
        shapes.setColor(0.24, 0.3, 0.42, 1);
        shapes.rect(bx, bottom + h - 46, (w - 68) / 5 - 7, 11);
      }
      shapes.setColor(0.2, 0.26, 0.38, 1);
      shapes.rect(left + w - 74, bottom + 24, 34, 14);
      shapes.setColor(0.3, 0.38, 0.52, 1);
      shapes.rect(left + w - 66, bottom + 14, 18, 10);
      return;
    }
    if (id === "technical") {
      // Tuberías verticales con bridas.
      for (let i = 0; i < 3; i++) {
        const px = left + w - 34 - i * 9;
        shapes.setColor(0.18, 0.28, 0.38, 1);
        shapes.rect(px, bottom + 26, 4.6, h - 52);
        shapes.setColor(0.4, 0.55, 0.72, 1);
        shapes.rect(px - 1.4, bottom + h * 0.38, 7.4, 3);
        shapes.rect(px - 1.4, bottom + h * 0.68, 7.4, 3);
      }
      // Consolas con LED.
      for (let k = 0; k < 2; k++) {
        const cy = bottom + 40 + k * 52;
        shapes.setColor(0.16, 0.22, 0.33, 1);
        shapes.rect(left + 24, cy, 30, 20);
        shapes.setColor(0.2, 0.8, 0.95, 0.9);
        shapes.circle(left + 30, cy + 14, 1.3);
        shapes.circle(left + 37, cy + 14, 1.3);
        shapes.setColor(0.45, 0.9, 0.5, 0.9);
        shapes.circle(left + 44, cy + 14, 1.3);
      }
      return;
    }
    if (id === "living") {
      // Armarios en el muro derecho y mesa redonda.
      for (let k = 0; k < 2; k++) {
        const ty = bottom + 34 + k * 84;
        shapes.setColor(0.15, 0.22, 0.33, 1);
        shapes.rect(left + w - 46, ty, 18, 64);
        shapes.setColor(0.38, 0.5, 0.68, 1);
        shapes.rect(left + w - 40, ty + 28, 6, 2.4);
      }
      shapes.setColor(0.18, 0.24, 0.35, 1);
      shapes.circle(room.x + 60, room.y + 30, 15);
      shapes.setColor(0.3, 0.38, 0.52, 1);
      shapes.circle(room.x + 60, room.y + 30, 10);
      return;
    }
    if (id === "dealer") {
      // Carta estelar en el muro superior.
      const chartW = 74;
      const chartH = 34;
      const chartX = room.x - chartW * 0.5;
      const chartY = bottom + h - 52;
      shapes.setColor(0.07, 0.12, 0.2, 1);
      shapes.rect(chartX, chartY, chartW, chartH);
      shapes.setColor(0.35, 0.85, 1, 0.9);
      const stars = [[-26, 8], [-12, -6], [2, 10], [16, -4], [28, 7]];
      for (const [sx, sy] of stars) {
        shapes.circle(chartX + chartW * 0.5 + sx,
          chartY + chartH * 0.5 + sy, 1.5);
      }
      shapes.setColor(0.35, 0.85, 1, 0.45);
      shapes.rectLine(chartX + chartW * 0.5 - 26, chartY + chartH * 0.5 + 8,
        chartX + chartW * 0.5 - 12, chartY + chartH * 0.5 - 6, 1);
      shapes.rectLine(chartX + chartW * 0.5 - 12, chartY + chartH * 0.5 - 6,
        chartX + chartW * 0.5 + 2, chartY + chartH * 0.5 + 10, 1);
      shapes.rectLine(chartX + chartW * 0.5 + 2, chartY + chartH * 0.5 + 10,
        chartX + chartW * 0.5 + 16, chartY + chartH * 0.5 - 4, 1);
      return;
    }
    if (id === "hub") {
      // Anillo de stencil central del pasillo.
      shapes.setColor(0.13, 0.2, 0.3, 0.9);
      shapes.ellipse(room.x - 34, room.y - 34, 68, 68);
      shapes.setColor(0.045, 0.075, 0.13, 0.9);
      shapes.ellipse(room.x - 24, room.y - 24, 48, 48);
      shapes.setColor(0.28, 0.42, 0.58, 0.8);
      shapes.ellipse(room.x - 15, room.y - 15, 30, 30);
      return;
    }
    if (id === "cockpit") {
      // Consola bajo la pared superior.
      shapes.setColor(0.13, 0.19, 0.29, 1);
      shapes.rect(left + 30, bottom + h - 44, w - 60, 22);
      shapes.setColor(0.12, 0.55, 0.75, 1);
      shapes.rect(left + 44, bottom + h - 38, (w - 88) / 2.4, 9);
      shapes.setColor(0.25, 0.75, 0.9, 1);
      shapes.rect(left + w - 44 - (w - 88) / 3.2, bottom + h - 38, (w - 88) / 3.2, 9);
      shapes.setColor(0.2, 0.26, 0.38, 1);
      shapes.rect(room.x - 16, bottom + 24, 32, 22);
      return;
    }
    if (room.module != null) {
      // Salas de módulo de la estación personal: decorar por servicio.
      switch (room.module.service) {
        case "STORAGE":
          shapes.setColor(0.19, 0.24, 0.15, 1);
          shapes.rect(left + 26, bottom + 26, 15, 11);
          shapes.rect(left + 45, bottom + 26, 15, 11);
          shapes.rect(left + 35, bottom + 38, 15, 11);
          break;
        case "REPAIR":
          shapes.setColor(0.23, 0.28, 0.37, 1);
          shapes.rect(left + 24, bottom + 26, 40, 10);
          shapes.setColor(0.36, 0.44, 0.57, 1);
          shapes.rectLine(left + 32, bottom + 36, left + 40, bottom + 52, 2);
          break;
        case "REFINERY":
          shapes.setColor(0.15, 0.17, 0.22, 1);
          shapes.circle(left + w - 44, bottom + 40, 11);
          shapes.setColor(1, 0.6, 0.17, 0.9);
          shapes.circle(left + w - 44, bottom + 40, 6.4);
          shapes.setColor(0.3, 0.35, 0.44, 1);
          shapes.rect(left + 24, bottom + 38, 22, 3.6);
          break;
        case "MARKET":
        default:
          shapes.setColor(0.28, 0.22, 0.1, 1);
          shapes.rect(left + 26, bottom + 26, 34, 9);
          shapes.setColor(0.98, 0.78, 0.36, 0.9);
          shapes.rect(left + 31, bottom + 14, 6, 4);
          shapes.rect(left + 47, bottom + 14, 6, 4);
          break;
      }
      return;
    }
    // Rejilla de ventilación por defecto.
    shapes.setColor(VENT);
    shapes.rect(left + 26, bottom + 30, 26, 13);
    shapes.setColor(0.16, 0.22, 0.32, 1);
    for (let lx = left + 30; lx < left + 48; lx += 5) {
      shapes.rect(lx, bottom + 31, 1.4, 11);
    }
  }

  /**
   * Escotillas y uniones curvas del casco (UPD-007-T16 / N-1): 1-2 portholes
   * (aro metálico + vidrio atenuado + glow tenue) sobre las paredes largas y
   * 1-2 solapas curvas de media luna tapando la junta entre paneles. Todo
   * determinista por hash de roomId, sin allocations.
   */
  _drawHullOpenings(room) {
    const w = room.width;
    const h = room.height;
    const horizontal = w >= h;
    const span = horizontal ? w : h;
    if (span < 150) return;
    const left = room.x - w * 0.5;
    const bottom = room.y - h * 0.5;
    // Portholes: hash decide 1 o 2 y la fracción de muro de cada uno.
    const p0 = 0.26 + 0.48 * hashOf(room.id, 71);
    const p1 = 0.26 + 0.48 * hashOf(room.id, 89);
    if (hashOf(room.id, 61) >= 0.5) {
      if (horizontal) {
        this._drawPorthole(left + p0 * w, bottom + h - 8.5);
        this._drawPorthole(left + p1 * w, bottom + 8.5);
      } else {
        this._drawPorthole(left + 8.5, bottom + p0 * h);
        this._drawPorthole(left + w - 8.5, bottom + p1 * h);
      }
    } else if (horizontal) {
      this._drawPorthole(left + p0 * w, bottom + h - 8.5);
    } else {
      this._drawPorthole(left + 8.5, bottom + p0 * h);
    }
    // Solapas curvas (1-2) entre paneles de la misma pared larga.
    const joints = hashOf(room.id, 97) >= 0.5 ? 2 : 1;
    const j0 = 0.24 + 0.42 * hashOf(room.id, 103);
    if (joints === 2) {
      // La segunda solapa se despega de la primera sin salir del muro.
      let j1 = 0.24 + 0.42 * hashOf(room.id, 113) + 0.18;
      if (j1 > 0.8) j1 -= 0.42;
      if (horizontal) {
        this._drawJoint(left + j0 * w, bottom + h - 8.5, 180);
        this._drawJoint(left + j1 * w, bottom + h - 8.5, 180);
      } else {
        this._drawJoint(left + 8.5, bottom + j0 * h, 90);
        this._drawJoint(left + 8.5, bottom + j1 * h, 90);
      }
    } else if (horizontal) {
      this._drawJoint(left + j0 * w, bottom + h - 8.5, 180);
    } else {
      this._drawJoint(left + 8.5, bottom + j0 * h, 90);
    }
  }

  /** Escotilla de casco: glow tenue, aro metálico y vidrio atenuado. */
  _drawPorthole(px, py) {
    const shapes = this.shapes;
    shapes.setColor(0.55, 0.75, 0.95, 0.10);
    shapes.circle(px, py, 7.5);
    shapes.setColor(0.44, 0.54, 0.68, 1);
    shapes.circle(px, py, 4.6);
    shapes.setColor(0.07, 0.11, 0.18, 1);
    shapes.circle(px, py, 3.4);
    shapes.setColor(0.42, 0.62, 0.88, 0.30);
    shapes.circle(px, py, 2.6);
    shapes.setColor(1, 1, 1, 0.55);
    shapes.circle(px + 0.8, py + 0.8, 0.6);
  }

  /** Solapa curva entre paneles: media luna de placa con remache en cada punta. */
  _drawJoint(jx, jy, startDeg) {
    const shapes = this.shapes;
    shapes.setColor(PANEL);
    shapes.arc(jx, jy, 4.6, startDeg, 180, 12);
    shapes.setColor(RIVET);
    shapes.circle(jx + MathUtils.cosDeg(startDeg) * 4.6,
      jy + MathUtils.sinDeg(startDeg) * 4.6, 0.9);
    shapes.circle(jx + MathUtils.cosDeg(startDeg + 180) * 4.6,
      jy + MathUtils.sinDeg(startDeg + 180) * 4.6, 0.9);
  }

  /**
   * Pasillos que conectan las salas: puente de suelo entre los vanos de cada
   * puerta con vigas laterales remachadas. Se adapta a cualquier configuración.
   */
  _drawRoomCorridors(scene) {
    if (scene == null) return;
    for (const door of scene.doors) {
      const a = scene.room(door.fromRoomId);
      const b = scene.room(door.toRoomId);
      if (a == null || b == null) continue;
      const axisX = Math.abs(a.x - b.x) >= Math.abs(a.y - b.y);
      if (axisX) {
        const x1 = a.x < b.x ? a.x + a.width * 0.5 - 12 : b.x + b.width * 0.5 - 12;
        const x2 = a.x < b.x ? b.x - b.width * 0.5 + 12 : a.x - a.width * 0.5 + 12;
        this._drawCorridor(true, x1, x2, door.y);
      } else {
        const y1 = a.y < b.y ? a.y + a.height * 0.5 - 12 : b.y + b.height * 0.5 - 12;
        const y2 = a.y < b.y ? b.y - b.height * 0.5 + 12 : a.y - a.height * 0.5 + 12;
        this._drawCorridor(false, y1, y2, door.x);
      }
    }
  }

  /** Puente de suelo entre dos salas en el vano de una puerta. */
  _drawCorridor(axisX, from, to, center) {
    const shapes = this.shapes;
    const len = Math.abs(to - from);
    if (len <= 1) return;
    const lo = Math.min(from, to);
    const half = 13.5;
    const vigaT = 6.5;
    // Suelo continuo.
    shapes.setColor(FLOOR_CORRIDOR);
    if (axisX) {
      shapes.rect(lo, center - half, len, half * 2);
    } else {
      shapes.rect(center - half, lo, half * 2, len);
    }
    // Vigas laterales con remaches.
    shapes.setColor(HULL_PLATE);
    if (axisX) {
      shapes.rect(lo - 2, center + half, len + 4, vigaT);
      shapes.rect(lo - 2, center - half - vigaT, len + 4, vigaT);
    } else {
      shapes.rect(center + half, lo - 2, vigaT, len + 4);
      shapes.rect(center - half - vigaT, lo - 2, vigaT, len + 4);
    }
    shapes.setColor(PANEL_DARK);
    if (axisX) {
      shapes.rect(lo, center + half + 2, len, vigaT - 4);
      shapes.rect(lo, center - half - vigaT + 2, len, vigaT - 4);
    } else {
      shapes.rect(center + half + 2, lo, vigaT - 4, len);
      shapes.rect(center - half - vigaT + 2, lo, vigaT - 4, len);
    }
    shapes.setColor(RIVET);
    const step = 13;
    for (let t = lo + 7; t < lo + len - 2; t += step) {
      if (axisX) {
        shapes.circle(t, center + half + vigaT * 0.5, 1);
        shapes.circle(t, center - half - vigaT * 0.5, 1);
      } else {
        shapes.circle(center + half + vigaT * 0.5, t, 1);
        shapes.circle(center - half - vigaT * 0.5, t, 1);
      }
    }
    // Junta de suelo discontinua (guía industrial) en el eje del pasillo.
    shapes.setColor(GUIDE_DASH);
    for (let t = lo + 5; t < lo + len - 3; t += 11) {
      if (axisX) {
        shapes.rect(t, center - 1.1, 5.5, 2.2);
      } else {
        shapes.rect(center - 1.1, t, 2.2, 5.5);
      }
    }
  }

  /**
   * Vanos de paso tipo pasillo: suelo continuo, marco de placas con remaches
   * y dintel con luz cálida. Sin círculos de glow ni portal de teletransporte.
   */
  _drawDoors(scene, avatar, time) {
    const shapes = this.shapes;
    for (const door of scene.doors) {
      const a = scene.room(door.fromRoomId);
      const b = scene.room(door.toRoomId);
      const axisX = a == null || b == null
        || Math.abs(a.x - b.x) >= Math.abs(a.y - b.y);
      let open = 0;
      if (avatar != null) {
        const dx = avatar.x - door.x;
        const dy = avatar.y - door.y;
        const d = Math.sqrt(dx * dx + dy * dy);
        open = MathUtils.clamp(1 - d / 150, 0, 1);
      }
      const half = 12.5 + open * 2.5;
      const wallT = 21;
      const jambT = 6.5;

      if (axisX) {
        // Pasillo en horizontal: hueco en el muro vertical.
        shapes.setColor(FLOOR_CORRIDOR);
        shapes.rect(door.x - wallT, door.y - half, wallT * 2, half * 2);
        // Marco: vigas superior e inferior con remaches.
        this._drawDoorJamb(door.x - wallT - 2, door.y + half, wallT * 2 + 4, jambT, false);
        this._drawDoorJamb(door.x - wallT - 2, door.y - half - jambT, wallT * 2 + 4, jambT, false);
        // Junta de suelo discontinua (señal industrial) a lo largo del paso.
        shapes.setColor(GUIDE_DASH);
        for (let k = -1; k <= 1; k++) {
          shapes.rect(door.x + k * 10 - 3, door.y - 1.1, 6, 2.2);
        }
      } else {
        // Pasillo en vertical: hueco en el muro horizontal.
        shapes.setColor(FLOOR_CORRIDOR);
        shapes.rect(door.x - half, door.y - wallT, half * 2, wallT * 2);
        // Marco: vigas a ambos lados con remaches.
        this._drawDoorJamb(door.x + half, door.y - wallT - 2, jambT, wallT * 2 + 4, true);
        this._drawDoorJamb(door.x - half - jambT, door.y - wallT - 2, jambT, wallT * 2 + 4, true);
        shapes.setColor(GUIDE_DASH);
        for (let k = -1; k <= 1; k++) {
          shapes.rect(door.x - 1.1, door.y + k * 10 - 3, 2.2, 6);
        }
      }

      // Dintel con luz cálida (ámbar), más viva con el avatar cerca.
      const lamp = 0.45 + 0.55 * open;
      shapes.setColor(0.30, 0.24, 0.12, 1);
      if (axisX) {
        shapes.rect(door.x - 7, door.y + half + jambT, 14, 2.6);
        shapes.setColor(ACCENT.r, ACCENT.g, ACCENT.b, lamp);
        shapes.circle(door.x, door.y + half + jambT + 1.3, 1.35);
      } else {
        shapes.rect(door.x + half + jambT, door.y - 7, 2.6, 14);
        shapes.setColor(ACCENT.r, ACCENT.g, ACCENT.b, lamp);
        shapes.circle(door.x + half + jambT + 1.3, door.y, 1.35);
      }
    }
  }

  _drawDoorJamb(x, y, w, h, vertical) {
    const shapes = this.shapes;
    shapes.setColor(HULL_PLATE);
    shapes.rect(x, y, w, h);
    shapes.setColor(0.10, 0.17, 0.27, 1);
    if (vertical) {
      shapes.rect(x + 1.6, y + 3, w - 3.2, h - 6);
    } else {
      shapes.rect(x + 3, y + 1.6, w - 6, h - 3.2);
    }
    shapes.setColor(RIVET);
    const inset = 2.4;
    shapes.circle(x + inset, y + inset, 1);
    shapes.circle(x + w - inset, y + inset, 1);
    shapes.circle(x + inset, y + h - inset, 1);
    shapes.circle(x + w - inset, y + h - inset, 1);
  }

  /** Personaje articulado: extremidades de 2 huesos, casco con visera y mochila con tanque. */
  _drawCharacter(x, y, facingAngle, walkPhase, moving, idleTime,
                 limb, torso, torsoLight, helmet, role, time) {
    const shapes = this.shapes;
    const c = MathUtils.cosDeg(facingAngle);
    const s = MathUtils.sinDeg(facingAngle);
    const px = -s;
    const py = c;
    // Reposo: balanceo sutil de extremidades además de la respiración (N-3).
    const swing = moving ? MathUtils.sin(walkPhase)
      : MathUtils.sin(idleTime * 1.4) * 0.10;
    const breathe = moving ? 0 : MathUtils.sin(idleTime * 2.2) * 0.7;
    // Ciclo de caminata de 4 fases (N-4): contacto, paso, contacto opuesto,
    // paso. El BOB vertical levanta torso+cabeza entre los dos contactos
    // del ciclo (|cos| pica en fase 0 y PI, vale en los pasos de PI/2 y
    // 3PI/2); los pies no reciben bob.
    const bob = moving ? Math.abs(MathUtils.cos(walkPhase)) * 0.5 : 0;
    const bx = x;
    const by = y + bob;

    // Sombra elíptica.
    shapes.setColor(0, 0, 0, 0.35);
    shapes.ellipse(x - 12, y - 10, 24, 14);

    // Piernas: cadera -> rodilla -> bota (2 huesos).
    this._drawLeg(x, y, c, s, px, py, 1, swing, limb);
    this._drawLeg(x, y, c, s, px, py, -1, swing, limb);

    // Brazos: hombro -> codo -> mano (2 huesos, balanceo opuesto).
    this._drawArm(x, y, c, s, px, py, 1, -swing, limb);
    this._drawArm(x, y, c, s, px, py, -1, swing, limb);

    // Torso con peto segmentado: base, costura central y placas (con bob).
    const breatheR = 7.2 + breathe * 0.4;
    shapes.setColor(limb);
    shapes.circle(bx, by, breatheR + 0.9);
    shapes.setColor(torso);
    shapes.circle(bx, by, breatheR);
    // Placas del peto: líneas transversales al frente.
    shapes.setColor(torsoLight);
    shapes.rectLine(bx + c * 2.6 - px * 4.2, by + s * 2.6 - py * 4.2,
      bx + c * 2.6 + px * 4.2, by + s * 2.6 + py * 4.2, 1.6);
    shapes.setColor(SUIT_SEAM);
    shapes.rectLine(bx + c * 0.4 - px * 5.2, by + s * 0.4 - py * 5.2,
      bx + c * 0.4 + px * 5.2, by + s * 0.4 + py * 5.2, 1.1);
    shapes.rectLine(bx + c * 5.0 - px * 3.4, by + s * 5.0 - py * 3.4,
      bx + c * 5.0 + px * 3.4, by + s * 5.0 + py * 3.4, 1.1);
    // Costura central a lo largo del frente.
    shapes.rectLine(bx + c * 1.2, by + s * 1.2, bx + c * 6.4, by + s * 6.4, 1.1);

    // Mochila con tanque: trasera desplazada, 2 cilindros y LED ámbar.
    shapes.setColor(BACKPACK);
    shapes.circle(bx - c * 6.4, by - s * 6.4, 5.6);
    shapes.setColor(TANK);
    shapes.rectLine(bx - c * 6.4 - px * 2.3, by - s * 6.4 - py * 2.3,
      bx - c * 9.2 - px * 2.3, by - s * 9.2 - py * 2.3, 1.9);
    shapes.rectLine(bx - c * 6.4 + px * 2.3, by - s * 6.4 + py * 2.3,
      bx - c * 9.2 + px * 2.3, by - s * 9.2 + py * 2.3, 1.9);
    shapes.setColor(ACCENT);
    shapes.circle(bx - c * 8.2, by - s * 8.2, 1.5);

    // Hombreras: más grandes para TECH, planas para DEALER.
    const padR = role === "TECH" ? 3.3 : role === "DEALER" ? 2.3 : 2.8;
    shapes.setColor(limb);
    shapes.circle(bx + px * 7.4, by + py * 7.4, padR);
    shapes.circle(bx - px * 7.4, by - py * 7.4, padR);
    shapes.setColor(torsoLight);
    shapes.circle(bx + px * 7.4, by + py * 7.4, padR * 0.55);
    shapes.circle(bx - px * 7.4, by - py * 7.4, padR * 0.55);

    // Cinturón de herramientas del WORKSHOP: 2 riñoneras a los costados
    // de la cadera (N-5: casco/visera y cinturón; nada más).
    if (role === "WORKSHOP") {
      shapes.setColor(0.16, 0.13, 0.09, 1);
      shapes.rect(bx + px * 6.6 - 1.7, by + py * 6.6 - 1.7, 3.4, 3.4);
      shapes.rect(bx - px * 6.6 - 1.7, by - py * 6.6 - 1.7, 3.4, 3.4);
    }

    // Casco: aro oscuro + domo claro.
    shapes.setColor(SUIT_SEAM);
    shapes.circle(bx + c * 4.6, by + s * 4.6, 5.6);
    shapes.setColor(helmet);
    shapes.circle(bx + c * 4.6, by + s * 4.6, 4.7);
    // Visera orientada al frente + reflejo diagonal.
    let visor = role === "TECH" ? VISOR_TECH
      : role === "DEALER" ? VISOR_DEALER
      : role === "WORKSHOP" ? VISOR_WORKSHOP : VISOR_CIVIL;
    if (role == null) {
      visor = VISOR_PLAYER;
    }
    shapes.setColor(SUIT_SEAM);
    shapes.circle(bx + c * 6.7, by + s * 6.7, 3.15);
    shapes.setColor(visor.r * 0.32, visor.g * 0.32, visor.b * 0.32, 1);
    shapes.circle(bx + c * 6.7, by + s * 6.7, 2.55);
    shapes.setColor(visor);
    shapes.circle(bx + c * 6.9, by + s * 6.9, 1.5);
    shapes.setColor(1, 1, 1, 0.9);
    shapes.circle(bx + c * 7.3 + 0.55, by + s * 7.3 + 0.45, 0.7);
    // Casco del WORKSHOP con tinte ocre de taller (silueta distinta).
    if (role === "WORKSHOP") {
      shapes.setColor(0.52, 0.58, 0.34, 0.30);
      shapes.circle(bx + c * 4.6, by + s * 4.6, 4.7);
    }

    // Antena de TECH con punta parpadeante.
    if (role === "TECH") {
      shapes.setColor(TANK);
      shapes.rectLine(bx - c * 8.6, by - s * 8.6, bx - c * 12.4, by - s * 12.4, 1.1);
      const tip = Visuals.reduceFlash ? 0.4 : 0.4 + 0.6 * (MathUtils.sin(time * 5.4) > 0 ? 1 : 0.12);
      shapes.setColor(VISOR_TECH.r, VISOR_TECH.g, VISOR_TECH.b, tip);
      shapes.circle(bx - c * 12.6, by - s * 12.6, 1.05);
    }
  }

  _drawLeg(x, y, c, s, px, py, side, swing, limb) {
    const shapes = this.shapes;
    const step = swing * side;
    const hipX = x + px * side * 3.9;
    const hipY = y + py * side * 3.9;
    const kneeX = hipX - c * (4.6 + step * 2.1);
    const kneeY = hipY - s * (4.6 + step * 2.1);
    const bootX = hipX - c * (9.4 + step * 3.1) - px * side * 0.6;
    const bootY = hipY - s * (9.4 + step * 3.1) - py * side * 0.6;
    shapes.setColor(limb);
    shapes.rectLine(hipX, hipY, kneeX, kneeY, 3.4);
    shapes.rectLine(kneeX, kneeY, bootX, bootY, 2.9);
    shapes.setColor(SUIT_BOOT);
    shapes.circle(kneeX, kneeY, 1.7);
    shapes.circle(bootX, bootY, 2.3);
  }

  _drawArm(x, y, c, s, px, py, side, swing, limb) {
    const shapes = this.shapes;
    const step = swing * side;
    const shX = x + px * side * 6.6;
    const shY = y + py * side * 6.6;
    const elbowX = shX - c * (3.4 - step * 1.8) + px * side * 0.8;
    const elbowY = shY - s * (3.4 - step * 1.8) + py * side * 0.8;
    const handX = shX - c * (7.6 - step * 2.6) + px * side * 1.5;
    const handY = shY - s * (7.6 - step * 2.6) + py * side * 1.5;
    shapes.setColor(limb);
    shapes.rectLine(shX, shY, elbowX, elbowY, 3);
    shapes.rectLine(elbowX, elbowY, handX, handY, 2.5);
    shapes.setColor(SUIT_BOOT);
    shapes.circle(elbowX, elbowY, 1.4);
    shapes.circle(handX, handY, 1.9);
  }

  _drawAvatar(avatar, time) {
    this._drawCharacter(avatar.x, avatar.y, avatar.facingAngle, avatar.walkPhase,
      avatar.moving, avatar.idleTime,
      SUIT_LIMB, SUIT_MID, SUIT_LIGHT, SUIT_LIGHT, null, time);
  }

  /** NPCs con el mismo lenguaje articulado que el avatar; silueta por rol. */
  _drawNpcs(scene, time) {
    for (let i = 0; i < scene.npcs.length; i++) {
      const npc = scene.npcs[i];
      const suit = NPC_SUITS[floorMod(i, NPC_SUITS.length)];
      this._drawCharacter(npc.x, npc.y, npc.facingAngle, npc.walkPhase,
        npc.moving, npc.walkPhase * 0.5 + 1.7,
        SUIT_LIMB, suit[1], suit[2], suit[3], npc.role, time);
    }
  }

  /** Etiquetas de salas, interactuables y personajes; requiere batch normal. */
  drawLabels(scene, avatar) {
    this.font.data.setScale(0.55);
    const near = avatar == null ? null : scene.nearest(avatar.x, avatar.y);
    for (const room of scene.rooms) {
      this.font.setColor(TEXT_DIM.r, TEXT_DIM.g, TEXT_DIM.b, TEXT_DIM.a);
      this.font.draw(this.batch, room.name, room.x - room.width * 0.5 + 14,
        room.y + room.height * 0.5 - 16);
    }
    for (const item of scene.interactables) {
      const color = item === near ? HIGHLIGHT
        : item.action === ACTION.EXIT ? DOOR_C : TEXT_C;
      this.font.setColor(color.r, color.g, color.b, color.a);
      this.font.draw(this.batch, item.label, item.x - item.label.length * 2.6,
        item.y - item.radius - 8);
    }
    if (avatar != null) {
      this.font.setColor(TEXT_C.r, TEXT_C.g, TEXT_C.b, TEXT_C.a);
      this.font.draw(this.batch, "TU", avatar.x - 7, avatar.y + AVATAR_RADIUS + 18);
    }
    this.font.data.setScale(1);
  }
}
