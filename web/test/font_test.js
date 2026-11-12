// Tests del BitmapFont/GlyphLayout — node web/test/font_test.js
import { readFileSync } from "node:fs";
// Mock mínimo de document para el flip del atlas (métricas, sin dibujo)
const noopCtx = { translate() {}, scale() {}, drawImage() {} };
globalThis.document = {
  createElement: () => ({ width: 0, height: 0, getContext: () => noopCtx }),
};

import { BitmapFontData } from "../js/gdx/BitmapFont.js";
import { GlyphLayout } from "../js/gdx/GlyphLayout.js";
import { BitmapFont } from "../js/gdx/BitmapFont.js";

let fail = 0;
const ok = (name, cond) => {
  if (cond) console.log("  ok", name);
  else { console.error("FALLO:", name); fail++; }
};

const fnt = readFileSync(new URL("../../assets/fonts/lsans-15.fnt", import.meta.url), "utf8");
const data = BitmapFontData.load(fnt, false);

console.log("== parse del .fnt ==");
ok("lineHeight 18", data.lineHeight === 18);
ok("base/ascent", Math.abs(data.ascent - 3) < 1e-9);
ok("capHeight 11", data.capHeight === 11);
ok("padTop 1", data.padTop === 1);
ok("space xadvance 7", data.spaceXadvance === 7);
ok("espacio width 8", data.getGlyph(32).width === 7 + 2); // padLeft + xadvance + padRight
ok("A yoffset -15", data.getGlyph(65).yoffset === -15);
ok("A xadvance 9", data.getGlyph(65).xadvance === 9);
ok("M height 13", data.getGlyph(77).height === 13);
ok("kern A→T -1", data.getGlyph(65).getKerning(84) === -1);
ok("kern T→A -1", data.getGlyph(84).getKerning(65) === -1);

console.log("== GlyphLayout ==");
{
  const font = new BitmapFont(data, { width: 256, height: 128 });
  const layout = new GlyphLayout();
  layout.setText(font, "METAL");
  // width exacto según el algoritmo de libGDX (ver GlyphLayout.java)
  ok("METAL width = 45", layout.width === 45);
  ok("METAL height = capHeight", layout.height === 11);
  const l2 = new GlyphLayout();
  l2.setText(font, "");
  ok("vacío height = capHeight", l2.height === 11 && l2.width === 0);
  const l3 = new GlyphLayout();
  l3.setText(font, "HI");
  // first = -H.xoffset - padLeft = -1; H→I = 10 (sin kern); last = I.width + I.xoffset - padRight = 3
  ok("HI width = 12", l3.width === 12);
}

console.log(fail === 0 ? "TODOS LOS TESTS EN VERDE" : `${fail} prueba(s) fallida(s)`);
process.exit(fail === 0 ? 0 : 1);
