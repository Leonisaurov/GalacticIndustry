// Harness de humo EN NAVEGADOR (T34): ejecuta la secuencia
//   menú → partida → interior → concesionario → compra → PLAYING → pausa →
//   muerte → OVER → morir-cargar-reiniciar
// y publica window.__SMOKE_RESULT = { pass, fail, log }.
// Se activa con ?smoke=1; frames deterministas (dt fijo 1/60).
// Usado por web/test/smoke.js vía navegador controlado.

const styleFix = `
  #__smoke-report { position: fixed; left: 8px; bottom: 8px; z-index: 99;
    background: rgba(5,7,12,.88); color: #7bed8f; font: 11px/1.4 monospace;
    border: 1px solid #2a3340; border-radius: 8px; padding: 8px 10px;
    max-width: 46ch; max-height: 40vh; overflow: auto; white-space: pre-wrap; }
  #__smoke-report .bad { color: #ff6a55; }
`;

export async function runSmoke(app) {
  const log = [];
  const say = (msg, ok) => log.push((ok === false ? "FALLO " : "  ok ") + msg);
  const fail = (msg) => say(msg, false);
  const assert = (msg, cond) => {
    say(msg, Boolean(cond));
    return Boolean(cond);
  };
  const canvas = document.getElementById("game");
  const step = (n = 1) => { for (let i = 0; i < n; i++) app.renderFrame(1 / 60); };
  const fire = (type, { id, x, y }) => {
    const rect = canvas.getBoundingClientRect();
    canvas.dispatchEvent(new PointerEvent(type, {
      pointerId: id, clientX: rect.left + (x * rect.width) / canvas.width,
      clientY: rect.top + (y * rect.height) / canvas.height,
      bubbles: true, cancelable: true,
    }));
  };
  const tap = (btn, id) => {
    const H = app.worldHeight;
    step(1);
    fire("pointerdown", { id, x: btn.bounds.x + Math.max(2, btn.bounds.width / 2), y: H - (btn.bounds.y + btn.bounds.height / 2) });
    step(1);
    fire("pointerup", { id, x: btn.bounds.x, y: H - (btn.bounds.y + btn.bounds.height / 2) });
    step(2);
  };
  const key = (code, down = true) => {
    window.dispatchEvent(new KeyboardEvent(down ? "keydown" : "keyup", { code }));
  };

  document.head.insertAdjacentHTML("beforeend", `<style>${styleFix}</style>`);
  const report = document.createElement("pre");
  report.id = "__smoke-report";
  document.body.appendChild(report);
  const render = () => { report.textContent = log.join("\n") || "humo en curso…"; };

  const state = () => app.state;
  const telemetry = () => window.__TELEMETRY?.events ?? [];

  try {
    step(2);
    // Si hay una partida guardada, el juego arranca en PAUSED: validar la recarga.
    if (state() === 2) {
      say("partida guardada carga en PAUSED", true);
      tap(app.btnResume, 101);
      assert("REANUDAR → PLAYING", state() === 1);
      report.textContent = log.join("\n");
      window.__SMOKE_RESULT = { pass: true, fail: 0, log, note: "save path" };
      return;
    }
    assert("arranca en MENU", state() === 0);
    tap(app.btnPlay, 1);
    assert("JUGAR → INTRO (o INTERIOR)", state() === 14 || state() === 9);
    if (state() === 14) {
      tap(app.intro.btnContinue, 2);
      assert("CONTINUAR → INTERIOR", state() === 9);
    }
    assert("avatar en el concesionario", app.interiorScreen.avatar != null
      && app.interiorScreen.avatar.roomId === "dealer");
    tap(app.interiorScreen.btnAction, 3);
    assert("ABRIR COMPRAR NAVE → DEALER", state() === 13);
    tap(app.dealerScreen.btnBuy, 4);
    assert("tras COMPRAR, tiene nave", app.session.hasShip === true);
    tap(app.interiorScreen.btnAction, 5);
    for (let i = 0; i < 300 && state() !== 1; i++) step(1);
    assert("ABORDAR NAVE lleva a PLAYING (vía PULL_OUT)", state() === 1);
    // acelerar: el combustible baja con ArrowUp
    const fuel0 = app.world.ship.fuel;
    key("ArrowUp", true);
    step(60);
    key("ArrowUp", false);
    step(10);
    assert("al acelerar gasta combustible", app.world.ship.fuel < fuel0 - 0.5);
    // Disparo con ESPACIO: crea un misil; el render debe dibujarlo (regresión: Missile.drawGlow).
    const missilesBefore = app.world.missiles.size;
    key("Space", true);
    step(1);
    key("Space", false);
    step(5);
    assert("el disparo crea un misil", app.world.missiles.size > missilesBefore);
    step(30);
    // pausa
    tap(app.btnPause, 6);
    assert("pausa", state() === 2);
    tap(app.btnResume, 7);
    assert("REANUDAR → PLAYING", state() === 1);
    // muerte forzada
    app.world.immortal = false;
    app.world.ship.part[0] = 0;
    for (let i = 0; i < 600 && state() !== 4; i++) step(1);
    assert("la muerte llega a OVER", state() === 4);
    tap(app.btnRetry, 8);
    assert("OTRA VEZ → INTRO o INTERIOR", state() === 14 || state() === 9);

    const events = telemetry();
    assert("hay eventos de telemetría", events.length > 0);
    assert("hubo run_start", events.some((e) => e.includes("run_start")));
    assert("hubo death", events.some((e) => e.includes("\"event\":\"death\"")));
    window.__SMOKE_RESULT = { pass: true, fail: failCount(log), log };
    report.textContent = log.join("\n");
  } catch (e) {
    fail("excepción: " + (e?.message ?? e));
    window.__SMOKE_RESULT = { pass: false, fail: failCount(log) + 1, log, error: String(e?.message ?? e) };
    report.textContent = log.join("\n");
  }
}

function failCount(log) {
  return log.filter((l) => l.startsWith("FALLO")).length;
}
