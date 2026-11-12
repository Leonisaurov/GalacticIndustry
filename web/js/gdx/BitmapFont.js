// BitmapFont: port del parser BMFont text (AngelCode) y del renderer de
// libGDX que usa el juego (draw(batch, text, x, y) + setScale/setColor).
// El .fnt se carga por fetch en el arranque (boot preloader).
import { Color } from "./Color.js";
import { GlyphLayout, GlyphRun } from "./GlyphLayout.js";
import { Texture } from "./Texture.js";

const LOG2_PAGE_SIZE = 9;
const PAGE_SIZE = 1 << LOG2_PAGE_SIZE;
const PAGES = 0x10000 / PAGE_SIZE;

class Glyph {
  constructor() {
    this.id = 0;
    this.srcX = 0; this.srcY = 0;
    this.width = 0; this.height = 0;
    this.xoffset = 0; this.yoffset = 0;
    this.xadvance = 0;
    this.kerning = new Map();
    this.page = 0;
    this.fixedWidth = false;
  }
  getKerning(ch) { return this.kerning.get(ch) ?? 0; }
}

/** BitmapFontData con la semántica de libGDX (no flipped). */
export class BitmapFontData {
  constructor() {
    this.name = "lsans-15";
    this.flipped = false;
    this.padTop = 1; this.padRight = 1; this.padBottom = 1; this.padLeft = 1;
    this.lineHeight = 18;
    this.capHeight = 1;
    this.ascent = 0;
    this.descent = 0;
    this.down = -18;
    this.blankLineScale = 1;
    this.scaleX = 1; this.scaleY = 1;
    this.spaceXadvance = 7;
    this.xHeight = 1;
    this.glyphs = [];      // índice por codepoint (hasta 65536)
    this.firstGlyph = null;
  }

  static load(fntText, flip = false) {
    const data = new BitmapFontData();
    data.flipped = flip;
    const lines = fntText.split(/\r?\n/);
    let i = 0;
    const next = () => lines[i++] ?? null;

    // info line: padding
    let line = next();
    const padMatch = line?.match(/padding=(\d+),(\d+),(\d+),(\d+)/);
    if (padMatch) {
      data.padTop = +padMatch[1];
      data.padRight = +padMatch[2];
      data.padBottom = +padMatch[3];
      data.padLeft = +padMatch[4];
    }

    // common line: lineHeight, base, pages
    line = next();
    const lh = line?.match(/lineHeight=(\d+)/);
    const base = line?.match(/base=(\d+)/);
    if (lh) data.lineHeight = +lh[1];
    const baseLine = base ? +base[1] : 14;

    // page lines: recolectar (el juego usa solo lsans-15.png)
    const pageFiles = [];
    while (true) {
      line = next();
      if (line == null) break;
      if (/^chars/.test(line)) break;
      if (/^page /.test(line)) {
        const m = line.match(/file="?([^"]+)"?/);
        if (m) pageFiles.push(m[1]);
      } else if (line.trim() === "" || /^page/.test(line)) {
        continue;
      } else {
        break;
      }
    }
    data.imagePaths = pageFiles.length ? pageFiles : ["lsans-15.png"];

    // chars
    const setGlyph = (ch, glyph) => {
      data.glyphs[ch] = glyph;
      if (!data.firstGlyph && glyph.height > 0 && glyph.width > 0) data.firstGlyph = glyph;
    };
    if (line && /^chars/.test(line)) {
      // el bucle se quedó en la línea "chars count=N" → seguir leyendo chars
    } else if (line != null) {
      // línea no esperada; reposicionar al índice actual (ya consumida)
    }
    let descent = 0;
    while (true) {
      line = next();
      if (line == null) break;
      if (line.startsWith("kernings")) break;
      if (!line.startsWith("char ")) continue;
      const m = line.match(/char id=(-?\d+) x=(\d+) y=(\d+) width=(\d+) height=(\d+) xoffset=(-?\d+) yoffset=(-?\d+) xadvance=(-?\d+)(?: page=(\d+))?/);
      if (!m) continue;
      const ch = +m[1];
      const glyph = new Glyph();
      glyph.id = ch;
      glyph.srcX = +m[2]; glyph.srcY = +m[3];
      glyph.width = +m[4]; glyph.height = +m[5];
      glyph.xoffset = +m[6];
      const parsedYoffset = +m[7];
      glyph.yoffset = flip ? parsedYoffset : -(glyph.height + parsedYoffset);
      glyph.xadvance = +m[8];
      glyph.page = m[9] ? +m[9] : 0;
      if (ch >= 0) setGlyph(ch, glyph);
      if (glyph.width > 0 && glyph.height > 0) descent = Math.min(baseLine + glyph.yoffset, descent);
    }
    data.descent = descent + data.padBottom;

    // kernings
    while (true) {
      line = next();
      if (line == null) break;
      if (!line.startsWith("kerning ")) break;
      const m = line.match(/kerning first=(-?\d+) second=(-?\d+) amount=(-?\d+)/);
      if (!m) continue;
      const first = +m[1], second = +m[2], amount = +m[3];
      const glyph = data.glyphs[first];
      if (glyph) glyph.kerning.set(second, amount);
    }

    // espacio y métricas (como load() de libGDX)
    const space = data.glyphs[32] ?? (() => {
      const g = new Glyph();
      g.id = 32;
      g.xadvance = data.firstGlyph?.xadvance ?? 7;
      setGlyph(32, g);
      return g;
    })();
    if (space.width === 0) {
      space.width = data.padLeft + space.xadvance + data.padRight;
      space.xoffset = -data.padLeft;
    }
    data.spaceXadvance = space.xadvance;

    const xGlyph = data.glyphs["x".charCodeAt(0)] ?? data.firstGlyph;
    const padY = data.padTop + data.padBottom;
    data.xHeight = (xGlyph?.height ?? 10) - padY;

    const capChars = "MNBDCEFKAGHIJLOPQRSTUVWXYZ";
    let capGlyph = null;
    for (const ch of capChars) { capGlyph = data.glyphs[ch.charCodeAt(0)]; if (capGlyph) break; }
    data.capHeight = (capGlyph?.height ?? 13) - padY;
    data.ascent = baseLine - data.capHeight;
    data.down = -data.lineHeight;
    return data;
  }

  getGlyph(ch) {
    return this.glyphs[ch] ?? null;
  }

  /** getGlyphs estilo libGDX con kernings: rellena run.glyphs/xAdvances. */
  getGlyphs(run, str, start, end, lastGlyph) {
    const max = end - start;
    if (max === 0) return;
    const scaleX = this.scaleX;
    for (let i = start; i < end; i++) {
      const ch = str.charCodeAt(i);
      if (ch === 13) continue; // \r
      const glyph = this.getGlyph(ch);
      if (!glyph) continue;
      run.glyphs.push(glyph);
      if (lastGlyph == null) {
        run.xAdvances.push(glyph.fixedWidth ? 0 : -glyph.xoffset * scaleX - this.padLeft);
      } else {
        run.xAdvances.push((lastGlyph.xadvance + lastGlyph.getKerning(ch)) * scaleX);
      }
      lastGlyph = glyph;
    }
    if (lastGlyph) {
      const w = lastGlyph.fixedWidth ? lastGlyph.xadvance * scaleX
        : (lastGlyph.width + lastGlyph.xoffset) * scaleX - this.padRight;
      run.xAdvances.push(w);
    }
  }

  setScale(scaleXY) { this.setScaleXY(scaleXY, scaleXY); }

  setScaleXY(scaleX, scaleY) {
    const x = scaleX / this.scaleX;
    const y = scaleY / this.scaleY;
    this.lineHeight *= y;
    this.spaceXadvance *= x;
    this.xHeight *= y;
    this.capHeight *= y;
    this.ascent *= y;
    this.descent *= y;
    this.down *= y;
    this.padLeft *= x;
    this.padRight *= x;
    this.padTop *= y;
    this.padBottom *= y;
    this.scaleX = scaleX;
    this.scaleY = scaleY;
  }
}

/** BitmapFont runtime: textura atlas + dibujo directo en batch (sin cache). */
export class BitmapFont {
  constructor(data, atlasImage, integerPositions = true) {
    this.data = data;
    // libGDX muestrea el atlas con v-invertida para y-arriba; en canvas hay que
    // voltear el atlas una vez también (o los glifos salen boca abajo).
    const { canvas: flipped, height: H } = BitmapFont._flipAtlas(atlasImage);
    this.atlas = new Texture(flipped);
    this.integer = integerPositions;
    this.color = new Color(1, 1, 1, 1);
    this._layout = new GlyphLayout();
    this._atlasHeight = H;
  }

  static _flipAtlas(source) {
    const H = source.height ?? source.naturalHeight ?? 1;
    const W = source.width ?? source.naturalWidth ?? 1;
    const canvas = document.createElement("canvas");
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext("2d");
    ctx.translate(0, H);
    ctx.scale(1, -1);
    ctx.drawImage(source, 0, 0);
    return { canvas, height: H };
  }

  getData() { return this.data; }
  getColor() { return this.color; }
  setColor(r, g, b, a) {
    if (r !== null && typeof r === "object") this.color.set(r.r, r.g, r.b, r.a);
    else this.color.set(r, g, b, a ?? 1);
  }
  getLineHeight() { return this.data.lineHeight; }
  getCapHeight() { return this.data.capHeight; }
  dispose() {}

  draw(batch, text, x, y) {
    const layout = this._layout;
    layout.setText(this, text);
    this._render(batch, layout, x, y);
    return layout;
  }

  drawLayout(batch, layout, x, y) {
    this._render(batch, layout, x, y);
  }

  _render(batch, layout, x, y) {
    const d = this.data;
    const scaleX = d.scaleX, scaleY = d.scaleY;
    const ascent = d.ascent;
    batch.setColor(this.color);
    for (const run of layout.runs) {
      let gx = x + run.x;
      const gy = y + run.y + ascent;
      for (let i = 0; i < run.glyphs.length; i++) {
        const g = run.glyphs[i];
        gx += run.xAdvances[i];
        let dx = gx + g.xoffset * scaleX;
        let dy = gy + g.yoffset * scaleY;
        let dw = g.width * scaleX, dh = g.height * scaleY;
        if (this.integer) {
          dx = Math.round(dx); dy = Math.round(dy);
          dw = Math.round(dw); dh = Math.round(dh);
        }
        if (g.width <= 0 || g.height <= 0) continue;
        const srcY = this._atlasHeight - g.srcY - g.height;
        batch.drawRegion(this.atlas, g.srcX, srcY, g.width, g.height, dx, dy, dw, dh);
      }
    }
  }
}
