// Verificación E2E del zoom del port web (UPD-018, D-057): conduce la build
// en Chromium headless y toca los botones +/- tanto en el exterior (PLAYING)
// como en el interior (INTERIOR), leyendo de vuelta la escala aplicada.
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
  ? spawn("python3", ["-m", "http.server", String(PORT),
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
  console.log("== zoom exterior (PLAYING) ==");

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
  console.log("state tras comprar:", JSON.stringify(await evalJs(`(() => ({ state: window.__APP.state, docked: window.__APP.world.ship.docked, pos: [window.__APP.world.ship.pos.x, window.__APP.world.ship.pos.y], runActive: window.__APP.runActive }))()`)));

  const rectInfo = await evalJs(`(() => {
    const c = document.getElementById("game");
    const r = c.getBoundingClientRect();
    return { x: r.x, y: r.y, w: r.width, h: r.height, cw: c.width, ch: c.height,
             innerW: window.innerWidth, innerH: window.innerHeight,
             dpr: window.devicePixelRatio, bodyH: document.body.getBoundingClientRect().height };
  })()`);
  console.log("rect:", JSON.stringify(rectInfo));
  await evalJs("window.__tap = 0; window.__pos = null; document.getElementById('game').addEventListener('pointerdown', (e) => { window.__tap++; window.__pos = [e.clientX, e.clientY]; }, false)");
  const sx = rectInfo.cw / rectInfo.w;
  const sy = rectInfo.ch / rectInfo.h;
  const yUpToRow = (yUp) => rectInfo.ch - yUp; // fila de buffer desde y-arriba
  const toCss = (bp) => ({ x: rectInfo.x + bp.x / sx, y: rectInfo.y + yUpToRow(bp.y) / sy });

  const p1 = await evalJs("(() => { const b = window.__APP.btnZoomIn.bounds; return { x: b.x + b.width * 0.5, y: b.y + b.height * 0.5 }; })()");
  const p2 = await evalJs("(() => { const b = window.__APP.btnZoomOut.bounds; return { x: b.x + b.width * 0.5, y: b.y + b.height * 0.5 }; })()");
  const c1 = toCss(p1), c2 = toCss(p2);
  console.log("+ en CSS px:", JSON.stringify(c1), "| - en CSS px:", JSON.stringify(c2));

  const z0 = await evalJs("window.__APP.userZoom");
  console.log("z0 =", z0);
  ok("zoom inicial 1 (=APK)", z0 === 1);
  await tap(c1.x, c1.y);
  await sleep(120);
  const z1 = await evalJs("window.__APP.userZoom");
  ok("+ acerca a 1/1.25", Math.abs(z1 - 0.8) < 1e-6);
  await tap(c1.x, c1.y);
  await tap(c1.x, c1.y);
  await sleep(120);
  const z2 = await evalJs("window.__APP.userZoom");
  ok("+ acotado a ZOOM_MIN=0.55", Math.abs(z2 - 0.55) < 1e-6);
  for (let i = 0; i < 10; i++) await tap(c2.x, c2.y);
  await sleep(120);
  const z3 = await evalJs("window.__APP.userZoom");
  ok("- acotado a ZOOM_MAX=2.4", Math.abs(z3 - 2.4) < 1e-6);
  const camZ = await evalJs("window.__APP.worldCam.zoom");
  ok("worldCam.zoom = userZoom (sin muerte)", Math.abs(camZ - 2.4) < 1e-6);

  console.log("== zoom interior (INTERIOR) ==");
  await evalJs(`(() => {
    const app = window.__APP;
    app.enterMothershipInterior();
    return true;
  })()`);
  await sleep(600);
  const ip1 = await evalJs("(() => { const b = window.__APP.interiorScreen.btnZoomIn.bounds; return { x: b.x + b.width * 0.5, y: b.y + b.height * 0.5 }; })()");
  const ip2 = await evalJs("(() => { const b = window.__APP.interiorScreen.btnZoomOut.bounds; return { x: b.x + b.width * 0.5, y: b.y + b.height * 0.5 }; })()");
  const ci1 = toCss(ip1), ci2 = toCss(ip2);
  console.log("+ interior en CSS px:", JSON.stringify(ci1), "| - interior:", JSON.stringify(ci2));
  const iz0 = await evalJs("window.__APP.interiorScreen.userZoom");
  ok("zoom interior inicial 1", iz0 === 1);
  await tap(ci1.x, ci1.y);
  await sleep(120);
  const iz1 = await evalJs("window.__APP.interiorScreen.userZoom");
  ok("+ interior acerca a 1/1.25", Math.abs(iz1 - 0.8) < 1e-6);
  for (let i = 0; i < 12; i++) await tap(ci2.x, ci2.y);
  await sleep(120);
  const iz2 = await evalJs("window.__APP.interiorScreen.userZoom");
  ok("- interior acotado (wholeScene: no aleja más que toda la escena)",
    iz2 >= 1 && iz2 <= 2.0);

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
