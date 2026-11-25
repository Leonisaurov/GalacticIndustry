// Fundido de muerte (parte de OverlayRenderer): destello blanco, viñeta roja
// y fundido mientras la nave explota, más el zoom-out de cámara por deathTimer.
import { MathUtils } from "../gdx/MathUtils.js";

export const DYING_DURATION = 2.45;

/** Zoom de la cámara durante el fundido: 1 → 1,16 en 1,5 s (reduceMotion lo desactiva). */
export function deathCameraZoom(deathTimer, reduceMotion = false) {
  if (reduceMotion) return 1;
  return 1 + 0.16 * MathUtils.clamp(deathTimer / 1.5, 0, 1);
}
