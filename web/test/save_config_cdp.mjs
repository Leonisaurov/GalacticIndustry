// Verificación E2E en Chromium del menú CONFIG (D-058) y del cableado real
// de exportar/importar (D-050). Los tests node usan stubs del puente DOM;
// aquí se comprueba que main.js lo instala de verdad y que los botones caen
// dentro del canvas. Autocontenido y autolimpieza (UPD-019).
// Uso: node web/test/save_config_cdp.mjs
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const WEB_DIR = join(dirname(fileURLToPath(import.meta.url)), "..");
const PORT = Number(process.env.CONFIG_PORT ?? 8335);
const CDP_PORT = Number(process.env.CONFIG_CDP_PORT ?? 9337);
// __APP solo se publica en smoke/shot/richman (main.js), no con ?debug=1.
// smoke detiene el bucle al terminar (los taps ya no se procesan), así que se
// usa richman: bucle vivo + MemoryStorage. El puente DOM probado es el real.
const URL_GAME = process.env.CONFIG_URL ?? `http://127.0.0.1:${PORT}/index.html?richman=1`;
const ownServer = process.env.CONFIG_URL == null;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const chromium = spawn("chromium", [
  "--headless=new", "--no-sandbox", "--disable-gpu", "--hide-scrollbars",
  "--window-size=360,800", `--remote-debugging-port=${CDP_PORT}`, "about:blank",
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
  console.error("watchdog: config CDP superó 90 s; limpiando y saliendo con 3");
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
    try { return await (await fetch(`http://127.0.0.1:${CDP_PORT}/json/list`)).json(); }
    catch (e) { lastErr = e; await sleep(250); }
  }
  throw lastErr;
}

let fail = 0;
const ok = (name, cond) => {
  console.log(`  ${cond ? "ok" : "FALLO"} ${name}`);
  if (!cond) fail++;
};

async function main() {
  if (ownServer) await waitServer();
  await sleep(1200);
  const targets = await cdpList();
  const page = targets.find((t) => t.type === "page");
  if (!page) throw new Error("sin target page");
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((res, rej) => {
    ws.addEventListener("open", res, { once: true });
    ws.addEventListener("error", rej, { once: true });
  });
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
  const evalJs = async (expression) => {
    const r = await send("Runtime.evaluate", { expression, returnByValue: true });
    if (r.exceptionDetails) throw new Error("JS: " + JSON.stringify(r.exceptionDetails));
    return r.result?.value;
  };
  const tap = async (x, y) => {
    await send("Input.dispatchMouseEvent", { type: "mousePressed", x, y, button: "left", clickCount: 1 });
    await sleep(90);
    await send("Input.dispatchMouseEvent", { type: "mouseReleased", x, y, button: "left", clickCount: 1 });
    await sleep(140);
  };

  await send("Page.enable");
  await send("Runtime.enable");
  await send("Page.navigate", { url: URL_GAME });
  for (let i = 0; i < 60; i++) {
    if (await evalJs("!!window.__APP && window.__APP.state === 0")) break;
    await sleep(250);
  }
  ok("__APP disponible en modo richman", await evalJs("!!window.__APP"));
  console.log("== Puentes DOM instalados por main.js ==");
  ok("__exportSaveText existe", await evalJs("typeof window.__exportSaveText === 'function'"));
  ok("__importSavePick existe", await evalJs("typeof window.__importSavePick === 'function'"));
  ok("__toggleFullscreen existe", await evalJs("typeof window.__toggleFullscreen === 'function'"));

  console.log("== PAUSA → CONFIG por tap real ==");
  await evalJs(`(() => {
    const app = window.__APP;
    app.startStarterFlow(true); // fresco, aunque el humo haya terminado en OVER
    app.state = 2; // PAUSA
    app.layout();
    return true;
  })()`);
  await sleep(400);
  const rect = await evalJs(`(() => {
    const c = document.getElementById("game");
    const r = c.getBoundingClientRect();
    return { x: r.x, y: r.y, w: r.width, h: r.height, cw: c.width, ch: c.height };
  })()`);
  const sx = rect.cw / rect.w;
  const sy = rect.ch / rect.h;
  const b = await evalJs(`(() => {
    const b = window.__APP.btnConfig.bounds;
    return { x: b.x, y: b.y, width: b.width, height: b.height };
  })()`);
  const t0 = await evalJs("window.__APP.time");
  await sleep(500);
  ok("el bucle sigue vivo", (await evalJs("window.__APP.time")) > t0);
  await tap(rect.x + (b.x + b.width / 2) / sx,
            rect.y + (rect.ch - (b.y + b.height / 2)) / sy);
  ok("el botón CONFIGURACION lleva a CONFIG (18)",
    (await evalJs("window.__APP.state")) === 18);

  console.log("== Botones de CONFIG dentro del canvas ==");
  const geo = await evalJs(`(() => {
    const app = window.__APP;
    const names = ["btnMute","btnMusic","btnReduceFlash","btnReduceMotion",
      "btnFullscreen","btnZoom","btnExport","btnImport","btnConfigBack"];
    const out = {};
    for (const n of names) {
      const b = app[n].bounds;
      out[n] = { x: b.x, y: b.y, w: b.width, h: b.height,
        inside: b.x >= 0 && b.y >= 0 && b.x + b.width <= app.worldWidth
                && b.y + b.height <= app.worldHeight };
    }
    return out;
  })()`);
  for (const [name, v] of Object.entries(geo)) {
    ok(`${name} dentro del canvas`, v.inside);
  }

  console.log("== Export/import con el puente real ==");
  const seed = await evalJs(`(() => {
    const app = window.__APP;
    app.saveRun();
    return app.saveStore.storage.read("slot1.json");
  })()`);
  ok("hay guardado semilla en el storage", typeof seed === "string" && seed.length > 0);
  ok("exportSave devuelve true con el puente real", await evalJs("window.__APP.exportSave()"));
  const imported = await evalJs(`(() => {
    const app = window.__APP;
    const st = app.saveStore.storage;
    const obj = JSON.parse(st.read("slot1.json"));
    obj.profile.name = "IMPORTADO_CDP";
    const text = JSON.stringify(obj);
    const ok = app.importSaveText(text);
    return { ok, name: app.session.profile.name, state: app.state,
      stored: st.read("slot1.json") === text,
      backup: !!st.read("slot1.json.bak") };
  })()`);
  ok("importSaveText aplica el guardado", imported.ok === true);
  ok("el slot real cambió", imported.stored === true);
  ok("se conservó el .bak", imported.backup === true);
  ok("la sesión cargó el nombre importado", imported.name === "IMPORTADO_CDP");
  ok("el import devuelve a PAUSA", imported.state === 2);

  console.log(`config CDP: ${fail === 0 ? "TODO OK" : fail + " FALLOS"}`);
  ws.close();
  process.exit(fail === 0 ? 0 : 1);
}
main().catch((e) => {
  console.error("ERROR:", e.stack || e.message);
  killAll();
  process.exit(2);
});
