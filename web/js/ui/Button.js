// Botón rectangular con texto centrado (Button). Se dibuja en dos pasadas:
// formas y texto.
import { Rectangle } from "../gdx/Rectangle.js";

export class Button {
  constructor(label, x, y, w, h) {
    this.bounds = new Rectangle(x, y, w, h);
    this.label = label;
  }

  contains(x, y) {
    return this.bounds.contains(x, y);
  }

  /** Texto con sombra, reduciendo la escala si no cabe en el botón. */
  drawText(batch, font, layout, scale, color) {
    let s = scale;
    const maxWidth = this.bounds.width * 0.86;
    font.data.setScale(s);
    layout.setText(font, this.label);
    if (layout.width > maxWidth && layout.width > 0) {
      s *= maxWidth / layout.width;
      font.data.setScale(s);
      layout.setText(font, this.label);
    }
    const x = this.bounds.x + (this.bounds.width - layout.width) * 0.5;
    const y = this.bounds.y + (this.bounds.height + layout.height) * 0.5;
    const sh = Math.max(2, s * 1.1);
    font.setColor(0, 0, 0, 0.45);
    font.draw(batch, this.label, x + sh, y - sh);
    font.setColor(color.r, color.g, color.b, color.a);
    font.draw(batch, this.label, x, y);
    font.data.setScale(1);
  }
}
