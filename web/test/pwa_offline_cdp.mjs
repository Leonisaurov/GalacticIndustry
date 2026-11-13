// Verificación del kill-switch de la PWA (D-055): el juego NO sirve con
// caché durante la estabilización. Un visitante nuevo arranca sin SW ni
// cachés; un visitante con un SW antiguo lo purga al cargar la página
// (el sw.js servido desregistra y vacía todas las cachés).
// Autocontenido y autolimpieza (UPD-019): arranca su propio servidor en
// :8333 y mata Chromium y el servidor al terminar, pase lo que pase. Uso:
//   node web/test/pwa_offline_cdp.mjs
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const WEB_DIR = join(dirname(fileURLToPath(import.meta.url)), "..");
const PORT = Number(process.env.PWA_PORT ?? 8333);
const CDP_PORT = Number(process.env.PWA_CDP_PORT ?? 9333);
const URL_GAME = process.env.PWA_URL ?? `http://127.0.0.1:${PORT}/index.html?richman=1`;
const ownServer = process.env.PWA_URL == null;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const chromium = spawn("chromium", [
  "--headless=new", "--no-sandbox", "--disable-gpu", "--hide-scrollbars",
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
  console.error("watchdog: PWA CDP superó 90 s; limpiando y saliendo con 3");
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

  await send("Page.enable");
  await send("Runtime.enable");
  await send("Page.navigate", { url: URL_GAME });
  await sleep(8000);

  const regs = await send("Runtime.evaluate", {
    expression: "navigator.serviceWorker.getRegistrations().then((r) => r.length)",
    awaitPromise: true, returnByValue: true,
  });
  const cachesCount = await send("Runtime.evaluate", {
    expression: "caches.keys().then((k) => k.length)",
    awaitPromise: true, returnByValue: true,
  });
  const game = await send("Runtime.evaluate", {
    expression: "({ title: document.title, canvas: !!document.getElementById('game') })",
    returnByValue: true,
  });
  console.log("SW registrations:", regs.result?.value, "| caches:", cachesCount.result?.value);
  console.log("game:", JSON.stringify(game.result?.value));
  const ok = regs.result?.value === 0 && cachesCount.result?.value === 0
    && /ASTEROIDES/.test(game.result?.value?.title ?? "");
  console.log(ok ? "KILLSWITCH OK: sin SW registrado y sin cachés — el juego va en caliente (dev)" : "KILLSWITCH FAIL");
  ws.close();
  killAll();
  process.exit(ok ? 0 : 1);
}

main().catch((e) => { console.error("error:", e.message); killAll(); process.exit(2); });
