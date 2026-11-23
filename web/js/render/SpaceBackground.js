// Fondo espacial compartido por menú, partida y tienda (SpaceBackground):
// degradado, estrellas con parallax, nebulosas y el planeta decorativo.
// No conoce el estado del juego; se le pasa el tiempo y la cámara.
import { Color } from "../gdx/Color.js";
import { MathUtils } from "../gdx/MathUtils.js";
import {
  Visuals, VisualsArt, skyGradient, SKY_WARM, SKY_BOTTOM, SKY_TOP,
  NEBULA_PURPLE, NEBULA_BLUE, NEBULA_TEAL, WARN, ACCENT,
} from "./Visuals.js";
import { SECTOR_PROFILE } from "../core/SectorDef.js";

export const STAR_CELL = 280;
export const STARS_PER_CELL = 3;

const PLANET_LEFT = new Color(0, 0, 0, 1);
const PLANET_RIGHT = new Color(0, 0, 0, 1);
const DUST_TINT = new Color(0.85, 0.78, 0.62, 1);
const COMET_TINT = new Color(0.82, 0.88, 1, 1);
const WHITE = new Color(1, 1, 1, 1);
/** Rascar para teñir cada estrella sin allocations por frame. */
const STAR_MIX = new Color(0, 0, 0, 1);
/** Cache del par lo/hi derivado de la semilla (F-01 S-170): BigInt solo
 *  cuando cambia la semilla, no en cada frame. */
let PLANET_SEED = undefined;
let PLANET_LO = 0;
let PLANET_HI = 0;
function planetSeedParts(seed) {
  if (seed !== PLANET_SEED) {
    const seedBig = BigInt(seed);
    PLANET_LO = Number(seedBig & 0xffffffffn);
    PLANET_HI = Number((seedBig >> 32n) & 0xffffffffn);
    PLANET_SEED = seed;
  }
}

const clamp = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);

export class SpaceBackground {
  static STAR_CELL = STAR_CELL;
  static STARS_PER_CELL = STARS_PER_CELL;

  constructor(batch, shapes, art) {
    this.batch = batch;
    this.shapes = shapes;
    this.art = art ?? new VisualsArt();
    /** Tiempo acumulado para el parpadeo y el desplazamiento. */
    this.time = 0;
    /** Tonos de nebulosa: 3 variantes derivadas de la galaxia actual. */
    this.nebulaA = new Color(NEBULA_PURPLE);
    this.nebulaB = new Color(NEBULA_BLUE);
    this.nebulaC = new Color(NEBULA_TEAL);
    /** Color de estrella de la galaxia (GalaxyDef.starColor) y mezcla 0-1. */
    this.starTarget = new Color(1, 1, 1, 1);
    this.starMix = 0;
  }

  /**
   * Entorno del cielo: galaxia (colores reales de su nebulosa) y perfil del
   * sector (tinte frío/cálido). Se llama al cambiar de sector o galaxia.
   */
  setEnvironment(galaxy, profile) {
    let r = 1, g = 1, b = 1;
    if (profile === SECTOR_PROFILE.CINTURON) {
      r = 1.08; g = 0.98; b = 0.82;
    } else if (profile === SECTOR_PROFILE.METALICO) {
      r = 1.15; g = 0.92; b = 0.66;
    } else if (profile === SECTOR_PROFILE.HELADO) {
      r = 0.78; g = 0.92; b = 1.18;
    }
    if (galaxy == null) {
      this.starMix = 0;
      this.nebulaA.set(Visuals.NEBULA_PURPLE.r * r, Visuals.NEBULA_PURPLE.g * g, Visuals.NEBULA_PURPLE.b * b, 1);
      this.nebulaB.set(Visuals.NEBULA_BLUE.r * r, Visuals.NEBULA_BLUE.g * g, Visuals.NEBULA_BLUE.b * b, 1);
      this.nebulaC.set(Visuals.NEBULA_TEAL.r * r, Visuals.NEBULA_TEAL.g * g, Visuals.NEBULA_TEAL.b * b, 1);
      return;
    }
    const hex = galaxy.nebulaColor;
    const gr = ((hex >> 16) & 0xff) / 255;
    const gg = ((hex >> 8) & 0xff) / 255;
    const gb = (hex & 0xff) / 255;
    // X-2: el color de estrella de la galaxia tiñe las estrellas (mezcla
    // sutil 0.35 fija, determinista).
    const sext = galaxy.starColor;
    this.starTarget.set(((sext >> 16) & 0xff) / 255, ((sext >> 8) & 0xff) / 255,
      (sext & 0xff) / 255, 1);
    this.starMix = 0.35;
    // Tono principal de la galaxia, variante más clara y variante profunda.
    this.nebulaA.set(clamp(gr * 1.15 * r), clamp(gg * 1.15 * g), clamp(gb * 1.15 * b), 1);
    this.nebulaB.set(clamp(gr * 1.55 * r + 0.03), clamp(gg * 1.55 * g + 0.03), clamp(gb * 1.55 * b + 0.04), 1);
    this.nebulaC.set(clamp(gr * 0.62 * r), clamp(gg * 0.62 * g), clamp(gb * 0.66 * b), 1);
  }

  gradient(camX, camY, ww, wh) {
    const hw = ww * 0.5 + STAR_CELL;
    const hh = wh * 0.5 + STAR_CELL;
    skyGradient(this.shapes, camX - hw, camY - hh, hw * 2, hh * 2);
  }

  /** Estrellas en tres capas de parallax. unit = unidades del mundo por unidad de dibujo. */
  stars(camX, camY, ww, wh, unit, intensity) {
    const hw = ww * 0.5;
    const hh = wh * 0.5;
    for (let layer = 0; layer < 3; layer++) {
      const par = 0.22 + 0.28 * layer;
      const ox = camX * par;
      const oy = camY * par;
      const cell = STAR_CELL * unit;
      const x0 = Math.floor((ox - hw) / cell) - 1;
      const x1 = Math.floor((ox + hw) / cell) + 1;
      const y0 = Math.floor((oy - hh) / cell) - 1;
      const y1 = Math.floor((oy + hh) / cell) + 1;
      for (let gx = x0; gx <= x1; gx++) {
        for (let gy = y0; gy <= y1; gy++) {
          for (let k = 0; k < STARS_PER_CELL; k++) {
            const h1 = SpaceBackground.hash(gx, gy, k * 7 + layer * 131);
            const h2 = SpaceBackground.hash(gx, gy, k * 11 + layer * 197 + 5);
            const h3 = SpaceBackground.hash(gx, gy, k * 17 + layer * 251 + 9);
            const px = (gx + SpaceBackground.hash(gx, gy, k * 3 + layer * 41)) * cell - ox;
            const py = (gy + SpaceBackground.hash(gx, gy, k * 5 + layer * 67 + 2)) * cell - oy;
            const tw = 0.55 + 0.45 * MathUtils.sin(this.time * 1.7 + h1 * 31);
            const size = (1.8 + h2 * 3.2 + layer * 0.9) * unit;
            const alpha = (0.34 + layer * 0.19 + 0.27 * tw) * intensity;
            let c;
            if (h3 < 0.08) {
              c = WARN;
            } else if (h3 < 0.30) {
              c = ACCENT;
            } else {
              c = WHITE;
            }
            if (this.starMix > 0) {
              // X-2: tinte de galaxia sobre el color base, determinista y sin
              // allocations (rascar fijo).
              STAR_MIX.set(c.r + (this.starTarget.r - c.r) * this.starMix,
                c.g + (this.starTarget.g - c.g) * this.starMix,
                c.b + (this.starTarget.b - c.b) * this.starMix, 1);
              c = STAR_MIX;
            }
            this.art.star(this.batch, camX + px, camY + py, size, c, alpha);
            if (layer === 2 && h3 > 0.965) {
              const big = size * 3.4;
              this.art.star(this.batch, camX + px, camY + py, big, c, alpha * 0.45);
              this.art.glow(this.batch, camX + px, camY + py, big * 1.7, c, alpha * 0.18);
            }
          }
        }
      }
    }
  }

  /** Nubes de nebulosa muy tenues para dar color y profundidad al fondo. */
  nebula(camX, camY, ww, wh, unit, intensity) {
    const hw = ww * 0.5;
    const hh = wh * 0.5;
    const cell = 1450 * unit;
    for (let layer = 0; layer < 3; layer++) {
      const par = 0.10 + 0.09 * layer;
      const ox = camX * par;
      const oy = camY * par;
      const x0 = Math.floor((ox - hw) / cell) - 1;
      const x1 = Math.floor((ox + hw) / cell) + 1;
      const y0 = Math.floor((oy - hh) / cell) - 1;
      const y1 = Math.floor((oy + hh) / cell) + 1;
      for (let gx = x0; gx <= x1; gx++) {
        for (let gy = y0; gy <= y1; gy++) {
          const h = SpaceBackground.hash(gx, gy, 701 + layer * 17);
          if (h < 0.06) continue;
          const px = (gx + SpaceBackground.hash(gx, gy, 733 + layer * 17)) * cell - ox;
          const py = (gy + SpaceBackground.hash(gx, gy, 767 + layer * 17)) * cell - oy;
          const size = (760 + SpaceBackground.hash(gx, gy, 799 + layer * 17) * 980) * unit;
          const c = h < 0.60 ? this.nebulaA
            : h < 0.82 ? this.nebulaB : this.nebulaC;
          const alpha = (0.120 + 0.140 * SpaceBackground.hash(gx, gy, 823 + layer * 17)) * intensity;
          this.art.cloud(this.batch, camX + px, camY + py, size, size * 0.82, c, alpha);
        }
      }
    }
  }

  /** Motas de polvo con parallax; derivan despacio y titilan. */
  dust(camX, camY, ww, wh, unit, intensity) {
    const hw = ww * 0.5;
    const hh = wh * 0.5;
    for (let layer = 0; layer < 2; layer++) {
      const par = 0.30 + 0.24 * layer;
      const ox = camX * par;
      const oy = camY * par;
      const cell = 420 * unit;
      const x0 = Math.floor((ox - hw) / cell) - 1;
      const x1 = Math.floor((ox + hw) / cell) + 1;
      const y0 = Math.floor((oy - hh) / cell) - 1;
      const y1 = Math.floor((oy + hh) / cell) + 1;
      for (let gx = x0; gx <= x1; gx++) {
        for (let gy = y0; gy <= y1; gy++) {
          const h = SpaceBackground.hash(gx, gy, 911 + layer * 23);
          if (h < 0.55) continue;
          const px = (gx + SpaceBackground.hash(gx, gy, 929 + layer * 23)) * cell - ox
            + MathUtils.sin(this.time * 0.6 + h * 21) * 6 * unit;
          const py = (gy + SpaceBackground.hash(gx, gy, 947 + layer * 23)) * cell - oy
            + MathUtils.cos(this.time * 0.5 + h * 17) * 6 * unit;
          const tw = 0.5 + 0.5 * MathUtils.sin(this.time * 1.25 + h * 33);
          const alpha = (0.07 + 0.08 * tw) * intensity;
          this.art.star(this.batch, camX + px, camY + py, (1.0 + h * 1.1) * unit, DUST_TINT, alpha);
        }
      }
    }
  }

  /** Cometa ocasional: racha determinista, una ventana cada ~17 s. */
  comets(camX, camY, ww, wh) {
    const period = 17;
    const p = this.time % period;
    if (p > 1.8) return;
    const t = p / 1.8;
    const dir = SpaceBackground.hash(Math.floor(this.time / period), 13, 7) > 0.5 ? 1 : -1;
    const drift = SpaceBackground.hash(Math.floor(this.time / period), 17, 5);
    const cx = camX + dir * (t * 1.5 - 0.75) * ww;
    const cy = camY + wh * (0.28 + 0.30 * drift) - t * wh * 0.16;
    const fade = MathUtils.sin(t * Math.PI);
    this.art.star(this.batch, cx, cy, 4.2, WHITE, 0.85 * fade);
    for (let k = 1; k <= 5; k++) {
      this.art.glow(this.batch, cx - dir * k * 26, cy + t * k * 7, 30 - k * 4,
        COMET_TINT, Math.max(0, 0.32 - k * 0.055) * fade);
    }
  }

  /**
   * Planeta lejano fijado por la semilla del sector: un cuerpo bandado
   * permanentemente en esa sección del cielo, apenas se mueve con la cámara.
   */
  farPlanet(camX, camY, seed, unit) {
    planetSeedParts(seed); // cache F-01: BigInt solo al cambiar de seed
    const lo = PLANET_LO;
    const hi = PLANET_HI;
    const h = SpaceBackground.hash(lo, hi, 4711);
    const ang = h * 360;
    const dist = (620 + 340 * SpaceBackground.hash(lo, hi, 4723)) * unit;
    const px = camX * 0.06 + MathUtils.cosDeg(ang) * dist;
    const py = camY * 0.06 + MathUtils.sinDeg(ang) * dist;
    this.planet(px, py, (90 + 70 * h) * unit);
  }

  /** Planeta con bandas y sombreado lateral, dibujado con franjas horizontales. */
  planet(cx, cy, r) {
    const bands = 44;
    for (let i = 0; i < bands; i++) {
      const t0 = i / bands;
      const t1 = (i + 1) / bands;
      const y0 = -r + 2 * r * t0;
      const y1 = -r + 2 * r * t1;
      const ym = (y0 + y1) * 0.5;
      const half = Math.sqrt(Math.max(0, r * r - ym * ym));
      if (half <= 0) continue;
      const band = 0.5 + 0.30 * MathUtils.sin(ym * 0.115 + 2.1)
        + 0.20 * MathUtils.sin(ym * 0.035 + 0.6);
      const br = 0.20 + 0.13 * band;
      const bg = 0.28 + 0.16 * band;
      const bb = 0.52 + 0.22 * band;
      // Luz desde arriba-izquierda: borde izquierdo claro, derecho en sombra.
      PLANET_LEFT.set(Math.min(1, br * 1.55), Math.min(1, bg * 1.55),
        Math.min(1, bb * 1.45), 1);
      PLANET_RIGHT.set(br * 0.28, bg * 0.28, bb * 0.28, 1);
      this.shapes.rectGradient(cx - half, cy + y0, half * 2, (y1 - y0) + 1,
        PLANET_LEFT, PLANET_RIGHT, PLANET_RIGHT, PLANET_LEFT);
    }
  }

  /** Número pseudoaleatorio en [0, 1) determinista para una celda y un índice. */
  static hash(x, y, k) {
    let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(k, 1442695041)) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    h ^= h >>> 16;
    return (h & 0xffffff) / 0x1000000;
  }
}
