// Primitivas de interfaz (UiKit): paneles, botones, iconos y texto. No guarda
// estado de juego; el juego le pasa la densidad `u` antes de usarlo.
import { Color } from "../gdx/Color.js";
import { MathUtils } from "../gdx/MathUtils.js";
import { Upgrades } from "../core/Upgrades.js";
import {
  ACCENT, BTN_OFF, CARD_EDGE, GLASS, PANEL, PANEL_EDGE, STEEL_LIGHT,
  BTN_PRIMARY, CARD, BTN_SECONDARY, BTN_WARM, GRID,
  GOLD, GOOD, WARN, DANGER, TEXT, TEXT_DIM, TEXT_OFF, roundRect,
} from "../render/Visuals.js";

const HULL_TRACK_C = new Color(0.03, 0.045, 0.06, 0.96);
const COIN_CHIP_C = new Color(0.07, 0.09, 0.11, 0.94);

const tint = new Color();
const tint2 = new Color();
const tint3 = new Color();

export class UiKit {
  /** Comprueba si un botón está pulsado; lo aporta la capa de entrada. */
  // pressed = { is(button): boolean }

  constructor(batch, shapes, font, layout) {
    this.batch = batch;
    this.shapes = shapes;
    this.font = font;
    this.layout = layout;
    /** Densidad de pantalla en unidades de dibujo. */
    this.u = 1;
    this.buttonTextScale = 3;
    this.pressed = null;
  }

  /** Margen exterior común a todas las pantallas. */
  static margin(u) { return 20 * u; }

  /** Altura de la cabecera de una pantalla de consola. */
  static headerH(u) { return 96 * u; }

  /** Altura del pie de acciones de una pantalla de consola. */
  static footerH(u) { return 110 * u; }

  static rowGap(u) { return 8 * u; }

  panel(x, y, w, h, r, fill, border) {
    const u = this.u;
    this.shapes.setColor(0, 0, 0, 0.40);
    roundRect(this.shapes, x + 2 * u, y - 4 * u, w, h, r);
    this.shapes.setColor(border);
    roundRect(this.shapes, x - 1.5 * u, y - 1.5 * u, w + 3 * u, h + 3 * u, r + 1.5 * u);
    this.shapes.setColor(fill);
    roundRect(this.shapes, x, y, w, h, r);
    // Bisel superior y sombra de apoyo: da volumen sin brillos neón.
    this.shapes.setColor(1, 1, 1, 0.055);
    roundRect(this.shapes, x + 2 * u, y + h - 2.5 * u, w - 4 * u, 1.5 * u, 0.75 * u);
    this.shapes.setColor(0, 0, 0, 0.22);
    roundRect(this.shapes, x + 2 * u, y + 1 * u, w - 4 * u, 2 * u, 1 * u);
  }

  /**
   * Marco de consola para pantallas completas: panel, franja de cabecera con
   * barra de acento, esquinas técnicas y remaches. El texto se dibuja aparte.
   */
  frame(x, y, w, h, r, fill, edge, accent) {
    const u = this.u;
    this.panel(x, y, w, h, r, fill, edge);
    const head = 38 * u;
    if (h > head * 2) {
      this.shapes.setColor(1, 1, 1, 0.035);
      this.shapes.rect(x + 2 * u, y + h - head, w - 4 * u, head - 2 * u);
      this.shapes.setColor(accent.r, accent.g, accent.b, 0.80);
      this.shapes.rect(x + 2 * u, y + h - head, 7 * u, head - 2 * u);
      this.shapes.setColor(0, 0, 0, 0.30);
      this.shapes.rect(x + 2 * u, y + h - head - 2 * u, w - 4 * u, 2 * u);
    }
    this._corner(x + 7 * u, y + 7 * u, 1, 1, accent);
    this._corner(x + w - 7 * u, y + 7 * u, -1, 1, accent);
    this._corner(x + 7 * u, y + h - 7 * u, 1, -1, accent);
    this._corner(x + w - 7 * u, y + h - 7 * u, -1, -1, accent);
    const rv = 2.2 * u;
    this.shapes.setColor(STEEL_LIGHT.r, STEEL_LIGHT.g, STEEL_LIGHT.b, 0.35);
    this.shapes.circle(x + 15 * u, y + 15 * u, rv);
    this.shapes.circle(x + w - 15 * u, y + 15 * u, rv);
    this.shapes.circle(x + 15 * u, y + h - 15 * u, rv);
    this.shapes.circle(x + w - 15 * u, y + h - 15 * u, rv);
  }

  _corner(x, y, sx, sy, c) {
    const u = this.u;
    const len = 16 * u;
    const thick = 1.6 * u;
    this.shapes.setColor(c.r, c.g, c.b, 0.55);
    this.shapes.rect(sx > 0 ? x : x - len, y, len, thick);
    this.shapes.rect(x, sy > 0 ? y : y - len, thick, len);
  }

  divider(x, y, w, edge, accent) {
    const u = this.u;
    this.shapes.setColor(edge.r, edge.g, edge.b, edge.a * 0.8);
    this.shapes.rect(x, y, w, 1.2 * u);
    this.shapes.setColor(accent.r, accent.g, accent.b, 0.75);
    this.shapes.rect(x, y, Math.min(w * 0.16, 52 * u), 1.6 * u);
  }

  /** Rejilla técnica muy tenue para fondos de consola. */
  grid(w, h, step, alpha) {
    const u = this.u;
    this.shapes.setColor(GRID.r, GRID.g, GRID.b, alpha);
    for (let x = 0; x <= w; x += step) {
      this.shapes.rect(x, 0, 1 * u, h);
    }
    for (let y = 0; y <= h; y += step) {
      this.shapes.rect(0, y, w, 1 * u);
    }
  }

  led(cx, cy, r, c) {
    this.shapes.setColor(0, 0, 0, 0.55);
    this.shapes.circle(cx, cy, r * 1.55);
    this.shapes.setColor(c.r, c.g, c.b, 0.30);
    this.shapes.circle(cx, cy, r * 1.25);
    this.shapes.setColor(c);
    this.shapes.circle(cx, cy, r);
  }

  drawButton(b, fill, enabled) {
    const u = this.u;
    const x = b.bounds.x;
    const y = b.bounds.y;
    const w = b.bounds.width;
    const h = b.bounds.height;
    const r = Math.min(5 * u, h * 0.18);
    const isPressed = enabled && this.pressed != null && this.pressed.is(b);

    this.shapes.setColor(0, 0, 0, 0.42);
    roundRect(this.shapes, x + 2 * u, y - 5 * u, w, h, r);

    let body = fill;
    if (!enabled) {
      body = BTN_OFF;
    } else if (isPressed) {
      body = tint2.set(fill).lerp(Color.WHITE, 0.12);
    }
    const br = Math.min(1, body.r * 1.35 + 0.16);
    const bg = Math.min(1, body.g * 1.35 + 0.16);
    const bb = Math.min(1, body.b * 1.35 + 0.16);
    this.shapes.setColor(br, bg, bb, enabled ? 0.70 : 0.40);
    roundRect(this.shapes, x - 1.5 * u, y - 1.5 * u, w + 3 * u, h + 3 * u, r + 1.5 * u);

    this.shapes.setColor(body);
    roundRect(this.shapes, x, y, w, h, r);
    // Bisel superior, sombra inferior y pestaña de acento a la izquierda.
    this.shapes.setColor(1, 1, 1, enabled ? 0.10 : 0.05);
    roundRect(this.shapes, x + 2 * u, y + h * 0.62, w - 4 * u, h * 0.30, r * 0.7);
    this.shapes.setColor(0, 0, 0, 0.20);
    roundRect(this.shapes, x + 2 * u, y + 2 * u, w - 4 * u, h * 0.16, r * 0.5);
    this.shapes.setColor(tint3.set(body).lerp(Color.WHITE, 0.42));
    this.shapes.rect(x + 3 * u, y + 5 * u, 2.5 * u, h - 10 * u);
  }

  drawButtonText(b, enabled) {
    b.drawText(this.batch, this.font, this.layout, this.buttonTextScale,
      enabled ? TEXT : TEXT_OFF);
  }

  coinChipShape(cx, cy) {
    const u = this.u;
    const cw = 150 * u;
    const ch = 42 * u;
    this.panel(cx - cw * 0.5, cy - ch * 0.5, cw, ch, 6 * u,
      COIN_CHIP_C, PANEL_EDGE);
    this.drawCoinIcon(cx - cw * 0.5 + 25 * u, cy, 12 * u);
  }

  coinChipText(cx, cy, value) {
    this.textCenteredMiddle(String(value), cx + 12 * this.u, cy, 1.05 * this.u, GOLD);
  }

  drawCoinIcon(cx, cy, r) {
    this.shapes.setColor(0.55, 0.40, 0.08, 0.95);
    this.shapes.circle(cx, cy, r);
    this.shapes.setColor(GOLD);
    this.shapes.circle(cx, cy, r * 0.86);
    this.shapes.setColor(1, 0.92, 0.60, 0.95);
    this.shapes.circle(cx - r * 0.20, cy + r * 0.22, r * 0.42);
    this.shapes.setColor(0.80, 0.55, 0.10, 0.95);
    this.shapes.triangle(cx, cy + r * 0.48, cx + r * 0.34, cy, cx, cy - r * 0.48);
    this.shapes.triangle(cx, cy + r * 0.48, cx - r * 0.34, cy, cx, cy - r * 0.48);
  }

  drawFuelIcon(cx, cy, r) {
    this.shapes.setColor(0.10, 0.55, 0.30, 0.95);
    roundRect(this.shapes, cx - r * 0.55, cy - r * 0.75, r * 1.1, r * 1.5, r * 0.32);
    this.shapes.setColor(0.45, 1, 0.65, 0.95);
    roundRect(this.shapes, cx - r * 0.55, cy - r * 0.75, r * 0.30, r * 1.5, r * 0.15);
    this.shapes.setColor(0.60, 1, 0.75, 0.95);
    this.shapes.rect(cx - r * 0.20, cy + r * 0.72, r * 0.40, r * 0.22);
    this.shapes.setColor(1, 1, 1, 1);
    this.shapes.rect(cx - r * 0.12, cy - r * 0.28, r * 0.24, r * 0.56);
    this.shapes.rect(cx - r * 0.28, cy - r * 0.12, r * 0.56, r * 0.24);
  }

  drawLevelPips(x, y, level) {
    const u = this.u;
    const pipW = 12 * u;
    const pipH = 5 * u;
    const gap = 4 * u;
    for (let k = 0; k < Upgrades.MAX_LEVEL; k++) {
      if (k < level) {
        this.shapes.setColor(ACCENT);
      } else {
        this.shapes.setColor(0.20, 0.24, 0.34, 0.9);
      }
      roundRect(this.shapes, x + k * (pipW + gap), y, pipW, pipH, pipH * 0.5);
    }
  }

  /** Barra de integridad de una parte (verde, ámbar o rojo). */
  drawIntegrityBar(x, y, w, h, frac) {
    const u = this.u;
    this.shapes.setColor(HULL_TRACK_C);
    roundRect(this.shapes, x, y, w, h, h * 0.5);
    if (frac > 0.001) {
      this.shapes.setColor(UiKit.partColor(frac));
      roundRect(this.shapes, x, y, Math.max(h, w * MathUtils.clamp(frac, 0, 1)), h, h * 0.5);
    }
  }

  static partColor(frac) {
    if (frac > 0.55) return GOOD;
    return frac > 0.28 ? WARN : DANGER;
  }

  drawTitle(text, cx, topY, scale) {
    this.font.data.setScale(scale);
    this.layout.setText(this.font, text);
    const x = cx - this.layout.width * 0.5;
    const o = Math.max(2, scale * 0.75);
    this.font.setColor(0.36, 0.86, 1, 0.16);
    this.font.draw(this.batch, text, x + o, topY);
    this.font.draw(this.batch, text, x - o, topY);
    this.font.draw(this.batch, text, x, topY + o);
    this.font.draw(this.batch, text, x, topY - o);
    this.font.setColor(0, 0, 0, 0.55);
    this.font.draw(this.batch, text, x + o * 1.5, topY - o * 1.5);
    this.font.setColor(1, 1, 1, 1);
    this.font.draw(this.batch, text, x, topY);
    this.font.data.setScale(1);
  }

  textCentered(text, cx, topY, scale, c) {
    this.font.data.setScale(scale);
    this.layout.setText(this.font, text);
    const x = cx - this.layout.width * 0.5;
    const sh = Math.max(1.5, scale * 0.6);
    this.font.setColor(0, 0, 0, 0.45);
    this.font.draw(this.batch, text, x + sh, topY - sh);
    this.font.setColor(c.r, c.g, c.b, c.a);
    this.font.draw(this.batch, text, x, topY);
    this.font.data.setScale(1);
  }

  /** Texto centrado que reduce la escala si supera maxWidth. */
  textCenteredFit(text, cx, topY, scale, maxWidth, c) {
    let s = scale;
    this.font.data.setScale(s);
    this.layout.setText(this.font, text);
    if (this.layout.width > maxWidth && this.layout.width > 0) {
      s *= maxWidth / this.layout.width;
      this.font.data.setScale(s);
    }
    const x = cx - this.layout.width * 0.5;
    const sh = Math.max(1.5, s * 0.6);
    this.font.setColor(0, 0, 0, 0.45);
    this.font.draw(this.batch, text, x + sh, topY - sh);
    this.font.setColor(c.r, c.g, c.b, c.a);
    this.font.draw(this.batch, text, x, topY);
    this.font.data.setScale(1);
  }

  textCenteredMiddle(text, cx, cy, scale, c) {
    this.font.data.setScale(scale);
    this.layout.setText(this.font, text);
    const x = cx - this.layout.width * 0.5;
    const y = cy + this.layout.height * 0.5;
    const sh = Math.max(1.5, scale * 0.6);
    this.font.setColor(0, 0, 0, 0.45);
    this.font.draw(this.batch, text, x + sh, y - sh);
    this.font.setColor(c.r, c.g, c.b, c.a);
    this.font.draw(this.batch, text, x, y);
    this.font.data.setScale(1);
  }

  textLeft(text, x, topY, scale, c) {
    this.font.data.setScale(scale);
    const sh = Math.max(1.5, scale * 0.6);
    this.font.setColor(0, 0, 0, 0.45);
    this.font.draw(this.batch, text, x + sh, topY - sh);
    this.font.setColor(c.r, c.g, c.b, c.a);
    this.font.draw(this.batch, text, x, topY);
    this.font.data.setScale(1);
  }

  /** Como textLeft pero reduce la escala si el texto no cabe en maxWidth. */
  textLeftFit(text, x, topY, scale, maxWidth, c) {
    let s = scale;
    this.font.data.setScale(s);
    this.layout.setText(this.font, text);
    if (this.layout.width > maxWidth && this.layout.width > 0) {
      s *= maxWidth / this.layout.width;
      this.font.data.setScale(s);
    }
    const sh = Math.max(1.5, s * 0.6);
    this.font.setColor(0, 0, 0, 0.45);
    this.font.draw(this.batch, text, x + sh, topY - sh);
    this.font.setColor(c.r, c.g, c.b, c.a);
    this.font.draw(this.batch, text, x, topY);
    this.font.data.setScale(1);
  }

  textLeftMiddle(text, x, cy, scale, c) {
    this.font.data.setScale(scale);
    this.layout.setText(this.font, text);
    const y = cy + this.layout.height * 0.5;
    const sh = Math.max(1.5, scale * 0.6);
    this.font.setColor(0, 0, 0, 0.45);
    this.font.draw(this.batch, text, x + sh, y - sh);
    this.font.setColor(c.r, c.g, c.b, c.a);
    this.font.draw(this.batch, text, x, y);
    this.font.data.setScale(1);
  }

  textRight(text, rightX, topY, scale, c) {
    this.font.data.setScale(scale);
    this.layout.setText(this.font, text);
    const x = rightX - this.layout.width;
    const sh = Math.max(1.5, scale * 0.6);
    this.font.setColor(0, 0, 0, 0.45);
    this.font.draw(this.batch, text, x + sh, topY - sh);
    this.font.setColor(c.r, c.g, c.b, c.a);
    this.font.draw(this.batch, text, x, topY);
    this.font.data.setScale(1);
  }

  textRightMiddle(text, rightX, cy, scale, c) {
    this.font.data.setScale(scale);
    this.layout.setText(this.font, text);
    const x = rightX - this.layout.width;
    const y = cy + this.layout.height * 0.5;
    const sh = Math.max(1.5, scale * 0.6);
    this.font.setColor(0, 0, 0, 0.45);
    this.font.draw(this.batch, text, x + sh, y - sh);
    this.font.setColor(c.r, c.g, c.b, c.a);
    this.font.draw(this.batch, text, x, y);
    this.font.data.setScale(1);
  }

  /** Icono de mineral: roca facetada. */
  drawOreIcon(cx, cy, r, c) {
    this.shapes.setColor(c.r * 0.55, c.g * 0.55, c.b * 0.55, 1);
    this.shapes.triangle(cx - r, cy - r * 0.55, cx, cy - r * 1.10, cx + r, cy - r * 0.55);
    this.shapes.setColor(c);
    this.shapes.triangle(cx - r, cy - r * 0.55, cx + r, cy - r * 0.55, cx + r * 0.55, cy + r * 0.85);
    this.shapes.setColor(c.r * 0.75, c.g * 0.75, c.b * 0.75, 1);
    this.shapes.triangle(cx - r, cy - r * 0.55, cx - r * 0.55, cy + r * 0.85, cx + r * 0.55, cy + r * 0.85);
    this.shapes.setColor(1, 1, 1, 0.28);
    this.shapes.triangle(cx - r * 0.2, cy + r * 0.2, cx + r * 0.1, cy + r * 0.55, cx + r * 0.35, cy + r * 0.15);
  }

  /** Icono de bodega: contenedor con travesaños. */
  drawCargoIcon(cx, cy, r, c) {
    this.shapes.setColor(c.r * 0.55, c.g * 0.55, c.b * 0.55, 1);
    roundRect(this.shapes, cx - r, cy - r * 0.85, r * 2, r * 1.7, r * 0.18);
    this.shapes.setColor(c);
    roundRect(this.shapes, cx - r * 0.82, cy - r * 0.66, r * 1.64, r * 1.32, r * 0.14);
    this.shapes.setColor(0.05, 0.07, 0.09, 0.85);
    this.shapes.rect(cx - r * 0.55, cy - r * 0.10, r * 1.10, r * 0.14);
    this.shapes.rect(cx - r * 0.55, cy + r * 0.30, r * 1.10, r * 0.14);
    this.shapes.rect(cx - r * 0.55, cy - r * 0.50, r * 1.10, r * 0.14);
  }

  /** Icono de estación: anillo de atraque. */
  drawStationIcon(cx, cy, r, c) {
    this.shapes.setColor(c.r * 0.55, c.g * 0.55, c.b * 0.55, 1);
    this.shapes.circle(cx, cy, r);
    this.shapes.setColor(0.05, 0.07, 0.09, 1);
    this.shapes.circle(cx, cy, r * 0.62);
    this.shapes.setColor(c);
    this.shapes.rect(cx - r * 0.12, cy - r * 1.25, r * 0.24, r * 2.5);
    this.shapes.rect(cx - r * 1.25, cy - r * 0.12, r * 2.5, r * 0.24);
    this.shapes.circle(cx, cy, r * 0.22);
  }

  /** Icono de warp: galones de navegación. */
  drawWarpIcon(cx, cy, r, c) {
    this.shapes.setColor(c);
    for (let i = 0; i < 3; i++) {
      const off = (i - 1) * r * 0.62;
      this.shapes.triangle(cx - r * 0.35 + off, cy + r * 0.75,
        cx + r * 0.55 + off, cy, cx - r * 0.35 + off, cy - r * 0.75);
    }
  }

  /** Icono de alerta: triángulo con exclamación. */
  drawAlertIcon(cx, cy, r, c) {
    this.shapes.setColor(c.r * 0.55, c.g * 0.55, c.b * 0.55, 1);
    this.shapes.triangle(cx, cy + r, cx - r, cy - r * 0.85, cx + r, cy - r * 0.85);
    this.shapes.setColor(c);
    this.shapes.triangle(cx, cy + r * 0.72, cx - r * 0.78, cy - r * 0.68,
      cx + r * 0.78, cy - r * 0.68);
    this.shapes.setColor(0.05, 0.06, 0.07, 0.95);
    this.shapes.rect(cx - r * 0.07, cy - r * 0.25, r * 0.14, r * 0.55);
    this.shapes.circle(cx, cy - r * 0.45, r * 0.09);
  }

  /** Icono de sistema: engranaje simplificado. */
  drawGearIcon(cx, cy, r, c) {
    this.shapes.setColor(c.r * 0.55, c.g * 0.55, c.b * 0.55, 1);
    this.shapes.circle(cx, cy, r);
    this.shapes.setColor(c);
    for (let i = 0; i < 6; i++) {
      const a = i * 30 * (Math.PI / 180);
      const dx = Math.cos(a) * r * 1.10;
      const dy = Math.sin(a) * r * 1.10;
      // Engranaje: 6 dientes radiales (equivalente al rect rotado de libGDX r*0.44 pivot)
      this.shapes.rect(cx + dx - r * 0.11, cy + dy - r * 0.65, r * 0.22, r * 1.30);
    }
    this.shapes.circle(cx, cy, r * 0.72);
    this.shapes.setColor(0.05, 0.07, 0.09, 1);
    this.shapes.circle(cx, cy, r * 0.34);
  }

  /** Icono de energía: rayo. */
  drawEnergyIcon(cx, cy, r, c) {
    this.shapes.setColor(c);
    this.shapes.triangle(cx + r * 0.15, cy + r, cx - r * 0.75, cy - r * 0.10,
      cx - r * 0.05, cy - r * 0.10);
    this.shapes.triangle(cx - r * 0.15, cy - r, cx + r * 0.75, cy + r * 0.10,
      cx + r * 0.05, cy + r * 0.10);
  }
}
