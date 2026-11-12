// Introducción narrativa mínima (IntroSequence): 3–5 líneas ASCII, se muestra
// una vez y se puede omitir. No hay campaña, cinemáticas ni recursos nuevos.
import { Color } from "../gdx/Color.js";
import { MathUtils } from "../gdx/MathUtils.js";
import { Button } from "../ui/Button.js";
import { Visuals, ACCENT, BTN_PRIMARY, PANEL_EDGE, GOOD, TEXT, TEXT_DIM } from "../render/Visuals.js";
import { fitU } from "../gdx/fitU.js";

const PANEL_C = new Color(0.020, 0.030, 0.042, 0.96);
const LINES = [
  "PROSPECTO ASIGNADO A LA NODRIZA.",
  "LA ESTACION TE CONCEDE 1200 CR",
  "PARA ADQUIRIR TU PRIMERA NAVE.",
  "HABLA CON EL CONCESIONARIO, EQUIPA",
  "Y SALE A EXPLORAR EL SECTOR.",
];

export class IntroSequence {
  constructor() {
    this.btnContinue = new Button("CONTINUAR", 0, 0, 120, 50);
    this.shown = false;
  }

  seen(upgrades) {
    return upgrades != null && upgrades.getText("introSeen") === "1";
  }

  markSeen(upgrades) {
    if (upgrades != null) {
      upgrades.putText("introSeen", "1");
    }
  }

  enter() {
    this.shown = true;
  }

  layout(w, h, pixelW, pixelH, density) {
    const u = fitU(pixelW ?? w, pixelH ?? h, density ?? 1);
    this.btnContinue.bounds.set((w - Math.min(w * 0.6, 260 * u)) * 0.5,
      h * 0.26, Math.min(w * 0.6, 260 * u), 52 * u);
  }

  /** Tap sobre CONTINUAR: true si hay que avanzar. */
  handle(points, w, h) {
    if (this.btnContinue.bounds.width <= 0) this.layout(w, h);
    for (const p of points) {
      if (p != null && this.btnContinue.bounds.contains(p.x, p.y)) return true;
    }
    return false;
  }

  draw(w, h, ui, batch, shapes, art, time, pixelW, pixelH, density) {
    if (this.btnContinue.bounds.width <= 0) this.layout(w, h, pixelW, pixelH, density);
    const u = fitU(pixelW ?? w, pixelH ?? h, density ?? 1);
    const pw = Math.min(w * 0.88, 430 * u);
    const ph = Math.min(h * 0.46, 420 * u);
    const px = (w - pw) * 0.5;
    const py = (h - ph) * 0.5;

    shapes.begin(0);
    Visuals.skyGradient(shapes, 0, 0, w, h);
    ui.frame(px, py, pw, ph, 10 * u, PANEL_C, PANEL_EDGE, ACCENT);
    ui.led(px + 22 * u, py + ph - 24 * u, 3 * u, GOOD);
    const blink = 0.6 + 0.4 * MathUtils.sin(time * 3);
    shapes.setColor(ACCENT.r, ACCENT.g, ACCENT.b, 0.60 * blink);
    shapes.rect(px + 20 * u, py + 20 * u, 2 * u, ph - 40 * u);
    ui.drawButton(this.btnContinue, BTN_PRIMARY, true);
    shapes.end();

    batch.begin();
    ui.textLeft("TERMINAL DE ASIGNACION", px + 34 * u,
      py + ph - 20 * u, 0.72 * u, ACCENT);
    for (let i = 0; i < LINES.length; i++) {
      ui.textLeft(LINES[i], px + 34 * u,
        py + ph - 70 * u - i * 34 * u,
        i === 0 ? 0.72 * u : 0.62 * u,
        i === 0 ? TEXT : TEXT_DIM);
    }
    ui.drawButtonText(this.btnContinue, true);
    batch.end();
  }
}
