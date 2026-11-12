// GlyphLayout: medición de texto como libGDX (una o varias líneas, sin markup).
// Solo se porta lo que el juego usa: setText(font, str), width/height,
// y los runs para el pintado del BitmapFont.

export class GlyphRun {
  constructor() {
    this.glyphs = [];
    this.xAdvances = [];
    this.x = 0;
    this.y = 0;
    this.width = 0;
  }
}

export class GlyphLayout {
  constructor() {
    this.runs = [];
    this.width = 0;
    this.height = 0;
  }

  setText(font, str, start = 0, end = str.length) {
    const data = font.data;
    this.runs = [];
    this.width = 0;

    if (start >= end) {
      this.height = data.capHeight;
      return;
    }

    // Una línea por '\n'; sin color markup ni wrap (el juego no lo usa)
    let lineStart = start;
    let y = 0;
    const down = data.down;
    let lastGlyph = null;

    const flushLine = (runEnd, isLast) => {
      const run = new GlyphRun();
      run.y = y;
      data.getGlyphs(run, str, lineStart, runEnd, lastGlyph);
      if (run.glyphs.length === 0) {
        // línea en blanco: baja un renglón
        y += down * (data.blankLineScale ?? 1);
        lineStart = runEnd + 1;
        lastGlyph = null;
        return;
      }
      // Ancho de la run: X relativo a la posición de dibujo
      let runWidth = run.x + run.xAdvances[0];
      let max = 0;
      for (let i = 0; i < run.glyphs.length; i++) {
        const g = run.glyphs[i];
        const gw = (g.fixedWidth ? g.xadvance : g.width + g.xoffset) * data.scaleX - data.padRight;
        max = Math.max(max, runWidth + gw);
        runWidth += run.xAdvances[i + 1];
      }
      run.width = Math.max(runWidth, max) - run.x;
      this.runs.push(run);
      if (isLast) {
        lastGlyph = null;
      } else {
        lastGlyph = run.glyphs[run.glyphs.length - 1];
      }
      lineStart = runEnd + 1;
    };

    for (let i = start; i < end; i++) {
      if (str.charCodeAt(i) === 10 /* \n */) {
        flushLine(i, false);
        y += down;
      }
    }
    flushLine(end, true);

    this.width = this.runs.reduce((acc, r) => Math.max(acc, r.x + r.width), 0);
    this.height = data.capHeight + Math.abs(y);
  }
}
