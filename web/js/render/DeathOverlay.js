// Fundido de muerte (parte de OverlayRenderer): destello blanco, viñeta roja
// y fundido mientras la nave explota, más el zoom-out de cámara por deathTimer.
import { MathUtils } from "../gdx/MathUtils.js";
import { Visuals } from "./Visuals.js";

export const DYING_DURATION = 2.45;

/** Zoom de la cámara durante el fundido: 1 → 1,16 en 1,5 s (reduceMotion lo desactiva). */
export function deathCameraZoom(deathTimer, reduceMotion = false) {
  if (reduceMotion) return 1;
  return 1 + 0.16 * MathUtils.clamp(deathTimer / 1.5, 0, 1);
}

/** Fundido rojo y atenuación según deathTimer. */
export class DeathOverlay {
  /** Destello blanco, viñeta roja y fundido mientras la nave explota. */
  static drawFlourish(shapes, batch, art, deathTimer, w, h, reduceFlash = false) {
    const rawFlash = reduceFlash ? 0 : MathUtils.clamp(1 - deathTimer / 0.30, 0, 1);
    const flash = rawFlash * rawFlash;
    const dim = MathUtils.clamp((deathTimer - 1.20) / 1.20, 0, 1) * 0.60;
    if (flash > 0 || dim > 0) {
      shapes.begin(0);
      if (flash > 0) {
        shapes.setColor(1, 0.96, 0.86, flash * 0.62);
        shapes.rect(0, 0, w, h);
      }
      if (dim > 0) {
        shapes.setColor(0, 0, 0, dim);
        shapes.rect(0, 0, w, h);
      }
      shapes.end();
    }

    batch.begin();
    Visuals.normal(batch);
    if (!reduceFlash && deathTimer < 0.75 && art != null) {
      const p = 1 - deathTimer / 0.75;
      art.vignetteTint(batch, w, h, 1, 0.20, 0.16, 0.30 * p * p);
    }
    batch.end();
  }
}
