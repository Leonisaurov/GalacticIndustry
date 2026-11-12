// Verificación offline con CDP sobre WebSocket nativo de node (sin dependencias).
// Carga el juego una vez online (instala el SW), corta la red y recarga: el
// juego debe arrancar desde la caché offline. Uso:
//   python3 -m http.server 8326 --directory web &
//   node web/test/pwa_offline_cdp.mjs
import { spawn, execSync } from "node:child_process";

const PORT = Number(process.env.PWA_PORT ?? 8326);
const CDP_PORT = Number(process.env.PWA_CDP_PORT ?? 9333);
const URL_GAME = `http://127.0.0.1:${PORT}/index.html`;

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
      let data;
      try { data = JSON.parse(ev.data); } catch { return; }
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

  // 1) Carga online: instala el SW y espera a que termine el precache
  await send("Page.navigate", { url: URL_GAME });
  await sleep(8000);
  const regs = await send("Runtime.evaluate", {
    expression: "navigator.serviceWorker.getRegistrations().then((r) => r.length)",
    awaitPromise: true,
    returnByValue: true,
  });
  console.log("SW registrations after online load:", regs.result?.value);

  // 2) Cortar la red y recargar: el juego debe arrancar desde caché
  await send("Network.enable");
  await send("Network.emulateNetworkConditions", {
    offline: true,
    latency: 0,
    downloadThroughput: 0,
    uploadThroughput: 0,
    connectionType: "none",
  });
  await send("Page.navigate", { url: URL_GAME });
  await sleep(6000);
  const out = await send("Runtime.evaluate", {
    expression: "({ title: document.title, canvas: !!document.getElementById('game'), cwidth: document.getElementById('game')?.width ?? 0 })",
    returnByValue: true,
  });
  const v = out.result?.value;
  console.log("offline result:", JSON.stringify(v));
  const ok = !!v && /ASTEROIDES/.test(v.title ?? "") && v.canvas && v.cwidth > 0;
  console.log(ok ? "OFFLINE OK: el juego carga sin red tras la primera visita" : "OFFLINE FAIL");
  ws.close();
  chromium.kill("SIGTERM");
  process.exit(ok ? 0 : 1);
}

main().catch((e) => { console.error("error:", e.message); chromium.kill("SIGTERM"); process.exit(2); });
