// Runner de pruebas lógicas sin navegador ni red — npm test (UPD-015-T36).
// Ejecuta todas las suites de humo/integración basadas en node dentro de
// web/test/ y web/selftest/, y reporta fallos. No requiere instalar nada.
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..");

const SUITES = [
  "math_test.js",
  "data_test.js",
  "mining_test.js",
  "session_test.js",
  "econ_test.js",
  "ship_test.js",
  "save_test.js",
  "save_roundtrip_test.js",
  "save_limits_test.js",
  "font_test.js",
  "projection_test.js",
  "render_test.js",
  "visuals_test.js",
  "draw_smoke_test.js",
  "interior_test.js",
  "ui_smoke_test.js",
  "screens_smoke_test.js",
  "station_smoke_test.js",
  "nav_smoke_test.js",
  "dealer_smoke_test.js",
  "station_build_smoke_test.js",
  "interior_flow_test.js",
  "input_test.js",
  "audio_test.js",
  "viewport_test.js",
  "app_smoke_test.js",
  "accessibility_sync_test.js",
  "save_export_import_test.js",
  "dom_save_bridge_test.js",
  "random_test.js",
  "autopilot_test.js",
  "pick_mine_test.js",
  "contracts_ui_test.js",
  "contracts_app_test.js",
  "death_overlay_test.js",
];

let pass = 0, fail = 0;
for (const suite of SUITES) {
  const file = join(here, suite);
  const r = spawnSync(process.execPath, [file], {
    cwd: root,
    encoding: "utf8",
    timeout: 60000,
  });
  const ok = r.status === 0;
  const out = (r.stdout || "") + (r.stderr || "");
  const asserts = (out.match(/ok /g) || []).length;
  if (ok) {
    pass++;
    console.log(`  ok  ${suite}  (${asserts} aserciones)`);
  } else {
    fail++;
    console.error(`FALLO ${suite} (exit ${r.status})`);
    const tail = out.trim().split("\n").slice(-8).join("\n");
    console.error(tail);
  }
}

// SelfTest completo (aserciones del APK portado)
{
  const file = join(root, "selftest", "selftest.js");
  const r = spawnSync(process.execPath, [file], { cwd: join(root, ".."), encoding: "utf8", timeout: 120000 });
  const out = (r.stdout || "") + (r.stderr || "");
  const ok = r.status === 0 && out.includes("TODO OK");
  const asserts = (out.match(/^PASS /gm) || []).length;
  if (ok) {
    pass++;
    console.log(`  ok  selftest.js  (${asserts} aserciones, TODO OK)`);
  } else {
    fail++;
    console.error("FALLO selftest.js");
    console.error(out.trim().split("\n").slice(-10).join("\n"));
  }
}

console.log(`\nresultado: ${pass} suite(s) ok, ${fail} fallida(s) — ${fail === 0 ? "TODAS LAS SUITES EN VERDE" : "HAY FALLOS"}`);
process.exit(fail === 0 ? 0 : 1);
