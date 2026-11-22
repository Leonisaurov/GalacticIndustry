// Verificación E2E del ajuste de zoom del port web (UPD-020, refinamiento
// R-001): el HUD ya no muestra +/- ni pantalla completa; el ajuste vive en
// CONFIGURACIONES (al que se llega desde PAUSA, D-058) con el juego visible
// (exterior) o en la barra superior del interior. Conduce en Chromium headless.
// Autocontenido y autolimpieza (UPD-019): arranca su propio servidor en
// :8332 y mata Chromium y el servidor al terminar, pase lo que pase.
// Uso: node web/test/zoom_cdp.mjs  (sin procesos colgados)
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const WEB_DIR = join(dirname(fileURLToPath(import.meta.url)), "..");
const PORT = Number(process.env.ZOOM_PORT ?? 8332);
const CDP_PORT = Number(process.env.ZOOM_CDP_PORT ?? 9334);
const URL_GAME = process.env.ZOOM_URL ?? `http://127.0.0.1:${PORT}/index.html?richman=1`;
const ownServer = process.env.ZOOM_URL == null;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const chromium = spawn("chromium", [
  "--headless=new", "--no-sandbox", "--disable-gpu", "--hide-scrollbars",
  "--window-size=360,800",
  `--remote-debugging-port=${CDP_PORT}`, "about:blank",
], { stdio: ["ignore", "ignore", "pipe"] });
chromium.stderr.on("data", () => {});
const server = ownServer
  ? spawn("python3", ["-m", "http.server", String(PORT), "--bind", "127.0.0.1",
      "--directory", WEB_DIR], { stdio: "ignore" })
  : null;

const killAll = () => {
  for (const p of [chromium, server]) {
    if (p && !p.killed) { try { p.kill("SIGKILL"); } catch {} }
  }
};
process.on("exit", killAll);
process.on("SIGINT", () => { killAll(); process.exit(130); });
process.on("SIGTERM", () => { killAll(); process.exit(143); });
const watchdog = setTimeout(() => {
  console.error("watchdog: zoom CDP superó 90 s; limpiando y saliendo con 3");
  killAll(); process.exit(3);
}, 90_000);
watchdog.unref();

async function waitServer() {
  for (let i = 0; i < 60; i++) {
    try { if ((await fetch(`http://127.0.0.1:${PORT}/index.html`)).ok) return; } catch {}
    await sleep(200);
  }
  throw new Error("el servidor de pruebas no arrancó en :" + PORT);
}

async function cdpList() {
  let lastErr;
  for (let i = 0; i < 40; i++) {
    try {
      const r = await fetch(`http://127.0.0.1:${CDP_PORT}/json/list`);
      return await r.json();
    } catch (e) { lastErr = e; await sleep(250); }
  }
  throw lastErr;
}

const results = [];
const ok = (name, cond) => {
  results.push([name, !!cond]);
  console.log(`  ${cond ? "ok" : "FALLO"} ${name}`);
};

async function main() {
  if (ownServer) await waitServer();
  await sleep(1200);
  const targets = await cdpList();
  const page = targets.find((t) => t.type === "page");
  if (!page) throw new Error("sin target page");
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((res, rej) => { ws.addEventListener("open", res, { once: true }); ws.addEventListener("error", rej, { once: true }); });

  let id = 0;
  const send = (method, params = {}) => new Promise((resolve, reject) => {
    const myId = ++id;
    const onMsg = (ev) => {
      let data; try { data = JSON.parse(ev.data); } catch { return; }
      if (data.id === myId) {
        ws.removeEventListener("message", onMsg);
        if (data.error) reject(new Error(method + ": " + data.error.message));
        else resolve(data.result);
      }
    };
    ws.addEventListener("message", onMsg);
    ws.send(JSON.stringify({ id: myId, method, params }));
  });

  const evalJs = async (expression, awaitPromise = false) => {
    const r = await send("Runtime.evaluate", { expression, awaitPromise, returnByValue: true });
    if (r.exceptionDetails) throw new Error("JS: " + JSON.stringify(r.exceptionDetails));
    return r.result?.value;
  };
  const tap = async (x, y) => {
    await send("Input.dispatchMouseEvent", { type: "mousePressed", x, y, button: "left", clickCount: 1 });
    await sleep(80);
    await send("Input.dispatchMouseEvent", { type: "mouseReleased", x, y, button: "left", clickCount: 1 });
    await sleep(120);
  };

  await send("Page.enable");
  await send("Runtime.enable");
  await send("Page.navigate", { url: URL_GAME });
  await sleep(8000);
  console.log("== zoom exterior (PAUSA → CONFIG → ZOOM, R-001) ==");

  // Coloca el juego en PLAYING con la nave más barata (como `?shot=play`).
  await evalJs(`(() => {
    const app = window.__APP;
    app.startRun();
    const m = app.session.shipMarket;
    let idx = 0;
    for (let i = 1; i < m.size(); i++) {
      if (m.offer(i).spec.price < m.offer(idx).spec.price) idx = i;
    }
    app.purchaseShip(m.offer(idx), 60, []);
    app.state = 1;
    app.layout();
    return true;
  })()`);
  await sleep(500);

  const rectInfo = await evalJs(`(() => {
    const c = document.getElementById("game");
    const r = c.getBoundingClientRect();
    return { x: r.x, y: r.y, w: r.width, h: r.height, cw: c.width, ch: c.height,
             innerW: window.innerWidth, innerH: window.innerHeight,
             dpr: window.devicePixelRatio, bodyH: document.body.getBoundingClientRect().height };
  })()`);
  console.log("rect:", JSON.stringify(rectInfo));
  const sx = rectInfo.cw / rectInfo.w;
  const sy = rectInfo.ch / rectInfo.h;
  const yUpToRow = (yUp) => rectInfo.ch - yUp; // fila de buffer desde y-arriba
  const toCss = (bp) => ({ x: rectInfo.x + bp.x / sx, y: rectInfo.y + yUpToRow(bp.y) / sy });
  const boundsOf = async (expr) => JSON.parse(JSON.stringify(
    await evalJs(`(() => { const b = ${expr}; return b ? { x: b.x, y: b.y, width: b.width, height: b.height } : null; })()`)
  ));
  const tapBounds = async (expr) => {
    const b = await boundsOf(expr);
    if (!b) return false;
    const c = toCss({ x: b.x + b.width * 0.5, y: b.y + b.height * 0.5 });
    await tap(c.x, c.y);
    return true;
  };

  // 1) En PLAYING los botones de zoom ya NO existen en el HUD: tocar en su
  //    antigua posición no cambia userZoom.
  const oldP1 = await boundsOf("window.__APP.btnZoomIn.bounds");
  const old1 = toCss({ x: oldP1.x + oldP1.width * 0.5, y: oldP1.y + oldP1.height * 0.5 });
  await tap(old1.x, old1.y);
  await sleep(120);
  ok("HUD sin zoom: tocar la posición antigua no acerca",
    (await evalJs("window.__APP.userZoom")) === 1);

  // 2) Abrir PAUSA → CONFIGURACIONES → ZOOM → modo ajuste (state 17).
  await tapBounds("window.__APP.btnPause.bounds");
  await sleep(150);
  ok("PAUSA abierta (state=2)", (await evalJs("window.__APP.state")) === 2);
  await tapBounds("window.__APP.btnConfig.bounds");
  await sleep(150);
  ok("PAUSA → CONFIG (state=18)", (await evalJs("window.__APP.state")) === 18);
  await tapBounds("window.__APP.btnZoom.bounds");
  await sleep(150);
  ok("CONFIG → ZOOM entra en ZOOM_CONFIG (state=17)",
    (await evalJs("window.__APP.state")) === 17
    && (await evalJs("window.__APP.zoomConfigReturn")) === 18);

  // 3) En el modo ajuste, +/- responden y nada más: tocar donde antes estaba
  //    el botón de pausa no hace nada.
  await tapBounds("window.__APP.btnZoomIn.bounds");
  await sleep(120);
  ok("+ acerca a 1/1.25", Math.abs((await evalJs("window.__APP.userZoom")) - 0.8) < 1e-6);
  await tapBounds("window.__APP.btnZoomIn.bounds");
  await tapBounds("window.__APP.btnZoomIn.bounds");
  await sleep(120);
  ok("+ acotado a ZOOM_MIN=0.55", Math.abs((await evalJs("window.__APP.userZoom")) - 0.55) < 1e-6);
  for (let i = 0; i < 10; i++) await tapBounds("window.__APP.btnZoomOut.bounds");
  await sleep(120);
  ok("- acotado a ZOOM_MAX=1.0", Math.abs((await evalJs("window.__APP.userZoom")) - 1.0) < 1e-6);
  await tapBounds("window.__APP.btnPause.bounds");
  await sleep(120);
  ok("el toque fuera de +/- ACEPTAR no sale del ajuste (state=17)",
    (await evalJs("window.__APP.state")) === 17);

  // 4) ACEPTAR devuelve a CONFIGURACIONES; VOLVER a PAUSA; CONTINUAR al juego.
  await tapBounds("window.__APP.btnZoomAccept.bounds");
  await sleep(150);
  ok("ACEPTAR vuelve a CONFIG (state=18)", (await evalJs("window.__APP.state")) === 18);
  await tapBounds("window.__APP.btnConfigBack.bounds");
  await sleep(150);
  ok("VOLVER vuelve a PAUSA (state=2)", (await evalJs("window.__APP.state")) === 2);
  await tapBounds("window.__APP.btnResume.bounds");
  await sleep(150);
  ok("CONTINUAR vuelve a PLAYING (state=1)", (await evalJs("window.__APP.state")) === 1);

  console.log("== zoom interior (INTERIOR → barra superior ZOOM) ==");
  await evalJs(`(() => {
    const app = window.__APP;
    app.enterMothershipInterior();
    return true;
  })()`);
  await sleep(600);
  ok("interior abierto (state=9)", (await evalJs("window.__APP.state")) === 9);
  // En INTERIOR el HUD no muestra zoom; tocar la antigua posición no cambia nada.
  const oldI1 = await boundsOf("window.__APP.interiorScreen.btnZoomIn.bounds");
  const oldI1c = toCss({ x: oldI1.x + oldI1.width * 0.5, y: oldI1.y + oldI1.height * 0.5 });
  await tap(oldI1c.x, oldI1c.y);
  await sleep(120);
  ok("HUD interior sin zoom: tocar la posición antigua no acerca",
    (await evalJs("window.__APP.interiorScreen.userZoom")) === 1);

  await tapBounds("window.__APP.interiorScreen.btnZoomMenu.bounds");
  await sleep(150);
  ok("barra superior ZOOM entra en ZOOM_CONFIG interior (state=17)",
    (await evalJs("window.__APP.state")) === 17
    && (await evalJs("window.__APP.zoomConfigContext")) === "interior");

  await tapBounds("window.__APP.interiorScreen.btnZoomIn.bounds");
  await sleep(120);
  ok("+ interior acerca a 1/1.25",
    Math.abs((await evalJs("window.__APP.interiorScreen.userZoom")) - 0.8) < 1e-6);
  for (let i = 0; i < 12; i++) await tapBounds("window.__APP.interiorScreen.btnZoomOut.bounds");
  await sleep(120);
  ok("- interior acotado a 2.0",
    Math.abs((await evalJs("window.__APP.interiorScreen.userZoom")) - 2.0) < 1e-6);

  await tapBounds("window.__APP.btnZoomAccept.bounds");
  await sleep(150);
  ok("ACEPTAR vuelve al interior (state=9)", (await evalJs("window.__APP.state")) === 9);

  console.log("== persistencia de zooms (guardado v3, UPD-015) ==");
  // El harness corre con ?richman=1 → MemoryStorage, así que una recarga de
  // página perdería la partida. Se simula el reinicio: fijar zooms, guardar,
  // borrar el estado en memoria y volver a pasar por loadRun().
  const setZooms = await evalJs(`(() => {
    const app = window.__APP;
    app.userZoom = 1;
    app._zoom(0.62);
    app.interiorScreen.userZoom = 1;
    app.interiorScreen._zoom(1.8);
    return { ext: app.session.zoomExterior, int: app.session.zoomInterior };
  })()`);
  ok("zoom exterior persiste en sesión al ajustar",
    Math.abs(setZooms.ext - 0.62) < 1e-6);
  ok("zoom interior persiste en sesión al ajustar",
    Math.abs(setZooms.int - 1.8) < 1e-6);

  const savedZoom = await evalJs(`(() => {
    const app = window.__APP;
    app.saveRun();
    const s = app.saves;
    const t = s.storage.read(s.saveName());
    return t ? JSON.parse(t).zoom : null;
  })()`);
  ok("guardado v3 serializa zoom exterior 0.62",
    savedZoom != null && Math.abs(savedZoom.exterior - 0.62) < 1e-6);
  ok("guardado v3 serializa zoom interior 1.8",
    savedZoom != null && Math.abs(savedZoom.interior - 1.8) < 1e-6);

  const afterLoad = await evalJs(`(() => {
    const app = window.__APP;
    app.userZoom = 1;
    app.session.zoomExterior = 1;
    app.session.zoomInterior = 1;
    app.interiorScreen.userZoom = 1;
    app.loadRun();
    return { userZoom: app.userZoom, sessionExt: app.session.zoomExterior };
  })()`);
  ok("loadRun restaura userZoom exterior 0.62",
    Math.abs(afterLoad.userZoom - 0.62) < 1e-6);
  ok("loadRun restaura session.zoomExterior 0.62",
    Math.abs(afterLoad.sessionExt - 0.62) < 1e-6);

  await evalJs("window.__APP.enterMothershipInterior()");
  await sleep(300);
  ok("InteriorScreen.userZoom restaura 1.8 al entrar",
    Math.abs((await evalJs("window.__APP.interiorScreen.userZoom")) - 1.8) < 1e-6);

  const failed = results.filter(([, v]) => !v).length;
  console.log(`\nresultado zoom CDP: ${results.length - failed} ok, ${failed} fallo(s)`);
  ws.close();
  killAll();
  process.exit(failed === 0 ? 0 : 1);
}

main()
  .then(() => { killAll(); })
  .catch((e) => {
    console.error("zoom CDP falló:", e && e.message ? e.message : e);
    killAll();
    process.exit(2);
  });
