// Escala de interfaz adaptativa, idéntica a Visuals.fitU del proyecto:
// dp de diseño 430x760, escala = density * clamp(min(w/430d, h/760d), 0.72, 1.15).
import { MathUtils } from "./MathUtils.js";

/** w, h en píxeles (device px del canvas), density = devicePixelRatio. */
export function fitU(w, h, density) {
  density = Math.max(1, density);
  const fit = Math.min(w / (430 * density), h / (760 * density));
  const clamped = MathUtils.clamp(fit, 0.72, 1.15);
  return density * clamped;
}
