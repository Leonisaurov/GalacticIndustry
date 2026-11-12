// Harness de humo en navegador (T34): lanza Chromium headless, carga el juego,
// ejecuta la secuencia de ?smoke=1 y evalúa __SMOKE_RESULT.
// Espera un servidor estático en http://127.0.0.1:8317 (web/):
//   python3 -m http.server 8317 --directory web
// Uso: node web/test/smoke.js
import { spawnSync } from "node:child_process";

const URL_SMOKE = process.env.SMOKE_URL ?? "http://127.0.0.1:8317/index.html?smoke=1";
const CHROMIUM = process.env.CHROMIUM ?? "chromium";

console.log("Lanzando Chromium headless…", URL_SMOKE);
const t = spawnSync(CHROMIUM, [
  "--headless=new", "--no-sandbox", "--disable-gpu", "--hide-scrollbars",
  "--window-size=420,900", "--virtual-time-budget=25000", "--dump-dom", URL_SMOKE,
], { encoding: "utf8", maxBuffer: 32 * 1024 * 1024, timeout: 60000 });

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
