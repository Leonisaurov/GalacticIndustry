// Harness de humo en navegador (T34): lanza Chromium headless, carga el juego,
// ejecuta la secuencia de ?smoke=1 y evalúa __SMOKE_RESULT.
// Autocontenido y autolimpieza (UPD-019): si SMOKE_URL no está en el entorno,
// arranca su propio python http.server en :8331 y lo mata al terminar.
// Uso: node web/test/smoke.js            (autoservidor, no deja procesos)
//      SMOKE_URL=http://127.0.0.1:8000/… node web/test/smoke.js   (externo)
import { spawn, spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const WEB_DIR = join(dirname(fileURLToPath(import.meta.url)), "..");
const PORT = Number(process.env.SMOKE_PORT ?? 8331);
const CHROMIUM = process.env.CHROMIUM ?? "chromium";
const URL_SMOKE = process.env.SMOKE_URL ?? `http://127.0.0.1:${PORT}/index.html?smoke=1`;
const ownServer = process.env.SMOKE_URL == null;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let server = null;
const killServer = () => { if (server && !server.killed) { try { server.kill("SIGTERM"); } catch {} } };
const cleanup = () => { killServer(); };
process.on("exit", cleanup);
process.on("SIGINT", () => { cleanup(); process.exit(130); });
process.on("SIGTERM", () => { cleanup(); process.exit(143); });
const watchdog = setTimeout(() => {
  console.error("watchdog: humo superó 90 s; limpiando y saliendo con 3");
  cleanup(); process.exit(3);
}, 90_000);
watchdog.unref();

if (ownServer) {
  server = spawn("python3", ["-m", "http.server", String(PORT),
    "--directory", WEB_DIR], { stdio: "ignore" });
  let up = false;
  for (let i = 0; i < 60 && !up; i++) {
    try { up = (await fetch(`http://127.0.0.1:${PORT}/index.html`)).ok; } catch {}
    if (!up) await sleep(200);
  }
  if (!up) { console.error("el servidor de pruebas no arrancó en :" + PORT); process.exit(2); }
}

console.log("Lanzando Chromium headless…", URL_SMOKE);
const t = spawnSync(CHROMIUM, [
  "--headless=new", "--no-sandbox", "--disable-gpu", "--hide-scrollbars",
  "--window-size=420,900", "--virtual-time-budget=25000", "--dump-dom", URL_SMOKE,
], { encoding: "utf8", maxBuffer: 32 * 1024 * 1024, timeout: 60000 });
killServer();
if (t.error) {
  console.error("no se pudo lanzar Chromium:", t.error.message);
  process.exit(2);
}
const dom = t.stdout ?? "";
const m = dom.match(/<pre id="__smoke-report">([\s\S]*?)<\/pre>/);
if (!m) {
  console.error("no se encontró el reporte del humo; ¿el servidor está activo en 8317?");
  process.exit(2);
}
const report = m[1];
console.log(report);
const failed = (report.match(/FALLO/g) ?? []).length;
const okCount = (report.match(/^\s*ok /gm) ?? []).length;
console.log(`\nhumo: ${okCount} ok, ${failed} fallo(s)`);
process.exit(failed === 0 ? 0 : 1);
