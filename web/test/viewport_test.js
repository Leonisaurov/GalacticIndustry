// Tests de plataforma (T30): caja portrait, DPR, overlay apaisado y fullscreen — node web/test/viewport_test.js
import {
  DESIGN_ASPECT, DPR_MAX, portraitBox, effectiveDpr, bufferSize,
  needsRotateOverlay, toggleFullscreen, suppressContextMenu,
} from "../js/shell/viewport.js";

let fail = 0;
const ok = (name, cond) => {
  if (cond) console.log("  ok", name);
  else { console.error("FALLO:", name); fail++; }
};

console.log("== Caja portrait ==");
ok("aspecto 9/20 del APK", Math.abs(DESIGN_ASPECT - 0.45) < 1e-12);
{
  const wide = portraitBox(1920, 1080);
  ok("apaisado ancho: limitada por alto (1080x486)", wide.width === Math.floor(1080 * DESIGN_ASPECT) && wide.height === 1080);
  const phone = portraitBox(1080, 2400);
  ok("teléfono APK 1080x2400 encaja exacto", phone.width === 1080 && phone.height === 2400);
  const tall = portraitBox(1080, 2340);
  ok("teléfono 20:9 más alto: centrado con franjas mínimas", tall.width === Math.floor(2340 * DESIGN_ASPECT) && tall.height === 2340);
  const tiny = portraitBox(100, 1000);
  ok("ventana estrecha: limitada por ancho", tiny.width === 100 && tiny.height === Math.floor(100 / DESIGN_ASPECT));
}

console.log("== devicePixelRatio ==");
ok("tope 3", effectiveDpr(4) === DPR_MAX && effectiveDpr(3) === DPR_MAX);
ok("mínimo 1", effectiveDpr(0.5) === 1);
ok("DPR 2 conserva", effectiveDpr(2) === 2);
{
  const buf = bufferSize(1080, 2400, 4);
  ok("buffer con tope DPR 3", buf.width === 3240 && buf.height === 7200 && buf.dpr === 3);
  const css = bufferSize(1080, 2400, 1);
  ok("buffer CSS 1:1 con DPR 1", css.width === 1080 && css.height === 2400);
}

console.log("== Overlay apaisado ==");
ok("apaisado estrecho (móvil) pide giro", needsRotateOverlay(800, 360));
ok("apaisado ancho (escritorio) no", !needsRotateOverlay(1920, 1080));
ok("portrait nunca", !needsRotateOverlay(1080, 2400));

console.log("== Fullscreen API ==");
{
  let fs = null;
  const calls = [];
  const doc = {
    get fullscreenElement() { return fs; },
    documentElement: { requestFullscreen: async () => { calls.push("request"); fs = {}; } },
    async exitFullscreen() { calls.push("exit"); fs = null; },
  };
  ok("request concedido → true", await toggleFullscreen(doc) === true && calls.join() === "request");
  ok("salir de pantalla completa → false", await toggleFullscreen(doc) === false && calls.join() === "request,exit");
}
{
  const doc = {
    get fullscreenElement() { return null; },
    documentElement: { requestFullscreen: async () => { throw new Error("denied"); } },
    exitFullscreen: async () => {},
  };
  ok("request denegado no revienta", await toggleFullscreen(doc) === false);
}
{
  const listeners = {};
  const target = { addEventListener: (n, fn) => { (listeners[n] ??= []).push(fn); } };
  suppressContextMenu(target);
  let prevented = false;
  listeners.contextmenu[0]({ preventDefault: () => { prevented = true; } });
  ok("contextmenu suprimido", prevented);
}

console.log("== Integración CSS: el overlay y el botón existen ==");
{
  const html = await (await import("node:fs/promises")).readFile(new URL("../../web/index.html", import.meta.url), "utf8");
  const css = await (await import("node:fs/promises")).readFile(new URL("../../web/css/game.css", import.meta.url), "utf8");
  ok("portrait-only declarado en CSS (rotate overlay)",
    css.includes("orientation: landscape") && css.includes("#rotate-overlay"));
  ok("botón de pantalla completa presente", html.includes("fullscreen-btn"));
  ok("viewport portrait con viewport-fit", html.includes("viewport-fit=cover"));
  ok("manifest enlazado", html.includes('manifest.webmanifest'));
  const manifest = await (await import("node:fs/promises")).readFile(new URL("../../web/manifest.webmanifest", import.meta.url), "utf8");
  const m = JSON.parse(manifest);
  ok("manifest: orientation portrait", m.orientation === "portrait");
  ok("manifest: maskable icon", m.icons.some((i) => i.purpose === "maskable"));
  const sw = await (await import("node:fs/promises")).readFile(new URL("../../web/sw.js", import.meta.url), "utf8");
  const entries = [...sw.matchAll(/"(\/[^"]+)"/g)].map((m) => m[1]);
  ok("sw precachea estáticos y versiona cache", sw.includes("asteroides-web-v") && entries.includes("/index.html") && entries.includes("/js/main.js"));
  ok("sw sin duplicados en precache", new Set(entries).size === entries.length);
  ok("touch-action none en body", css.includes("touch-action: none"));
  ok("meta theme-color presente", html.includes("theme-color"));
  ok("consentido contexto de juego", html.includes('id="game"'));
}

console.log(fail === 0 ? "TODOS LOS TESTS EN VERDE" : `${fail} prueba(s) fallida(s)`);
process.exit(fail === 0 ? 0 : 1);
