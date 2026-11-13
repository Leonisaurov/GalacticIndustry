// Verificación del kill-switch de la PWA (D-055): el juego NO sirve con
// caché durante la estabilización. Un visitante nuevo arranca sin SW ni
// cachés; un visitante con un SW antiguo lo purga al cargar la página
// (el sw.js servido desregistra y vacía todas las cachés). Uso:
//   python3 -m http.server 8326 --directory web &
//   node web/test/pwa_offline_cdp.mjs
import { spawn } from "node:child_process";

const PORT = Number(process.env.PWA_PORT ?? 8326);
const CDP_PORT = Number(process.env.PWA_CDP_PORT ?? 9333);
const URL_GAME = `http://127.0.0.1:${PORT}/index.html?richman=1`;

const chromium = spawn("chromium", [
  "--headless=new", "--no-sandbox", "--disable-gpu", "--hide-scrollbars",
  `--remote-debugging-port=${CDP_PORT}`, "about:blank",
], { stdio: ["ignore", "ignore", "pipe"] });
chromium.stderr.on("data", () => {});

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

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
  chromium.kill("SIGTERM");
  process.exit(ok ? 0 : 1);
}

main().catch((e) => { console.error("error:", e.message); chromium.kill("SIGTERM"); process.exit(2); });
