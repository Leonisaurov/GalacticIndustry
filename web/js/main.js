// ASTEROIDES · Web — arranque del juego (T30 + F6): shell de plataforma,
// carga de fuente y bucle con GameApp. El smoke de navegador (?smoke=1)
// ejecuta la secuencia del humo y publica __SMOKE_RESULT.
import { Gdx, Keys } from "./gdx/Gdx.js";
import { BitmapFont, BitmapFontData } from "./gdx/BitmapFont.js";
import { layoutCanvas, toggleFullscreen, suppressContextMenu, effectiveDpr } from "./shell/viewport.js";
import { GameApp } from "./app/GameApp.js";
import { MemoryStorage } from "./save/Storage.js";
import { installSaveBridges } from "./save/DomSaveBridge.js";

const canvas = document.getElementById("game");
const fullscreenBtn = document.getElementById("fullscreen-btn");

suppressContextMenu(document);

async function loadFont() {
  const [fntText, atlas] = await Promise.all([
    fetch("assets/fonts/lsans-15.fnt").then((r) => {
      if (!r.ok) throw new Error("no se pudo cargar lsans-15.fnt (" + r.status + ")");
      return r.text();
    }),
    new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error("no se pudo cargar lsans-15.png"));
      img.src = "assets/fonts/lsans-15.png";
    }),
  ]);
  const data = BitmapFontData.load(fntText, false);
  return new BitmapFont(data, atlas);
}

function fail(message) {
  document.body.innerHTML = `<div style="position:fixed;inset:0;display:flex;align-items:center;justify-content:center;background:#05070c;color:#ff6a55;font-family:monospace;padding:2rem;text-align:center;letter-spacing:.05em">ASTEROIDES · ERROR AL CARGAR<br><span style="color:#7d8896;font-size:12px;margin-top:12px">${message}</span></div>`;
  console.error(message);
}

(async () => {
  const shot = new URL(window.location.href).searchParams.get("shot");
  if (shot && typeof localStorage !== "undefined") {
    // Los escenarios son deterministas: siempre desde partida nueva.
    localStorage.clear();
  }
  let font;
  try {
    font = await loadFont();
  } catch (e) {
    fail(e.message);
    return;
  }

  Gdx.init(canvas, { dpr: effectiveDpr(window.devicePixelRatio) });
  const debug = new URL(window.location.href).searchParams.get("debug") === "1";
  const smoke = new URL(window.location.href).searchParams.get("smoke") === "1";
  const richman = new URL(window.location.href).searchParams.get("richman") === "1";
  const jump = new URL(window.location.href).searchParams.get("jump");
  // El modo richman juega sobre MemoryStorage: no toca el guardado real.
  const app = new GameApp({ font, debug: debug || smoke || Boolean(shot) || richman,
    storage: richman ? new MemoryStorage() : null });
  if (smoke || shot || richman) {
    window.__APP = app;
  }
  function resize() {
    layoutCanvas(canvas, window.innerWidth, window.innerHeight, window.devicePixelRatio);
    app.resize(canvas.width, canvas.height);
  }

  // Desbloqueo de audio por gesto (política de autoplay): una sola vez.
  const unlockAudio = () => {
    if (app?.audio?.unlock) app.audio.unlock();
    window.removeEventListener("pointerdown", unlockAudio);
    window.removeEventListener("keydown", unlockAudio);
  };
  window.addEventListener("pointerdown", unlockAudio, { once: true });
  window.addEventListener("keydown", unlockAudio, { once: true });
  // Puente para el botón Atrás del WebView Android (harness).
  window.__harnessBack = () => Gdx.input.requestBack();

  window.addEventListener("resize", resize);
  window.addEventListener("orientationchange", resize);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") {
      // libGDX pause (paridad MyGame.pause): guarda SIEMPRE; PAUSED solo
      // desde PLAYING. Ver GameApp.onBackground().
      app.onBackground();
    } else {
      // La música se restituye si sonaba (GameApp.onForeground).
      app.onForeground();
    }
  });
  // S-167: navegadores que no emiten visibilitychange al cerrar/recargar la
  // pestaña (Safari iOS). Se llama en ambos: onBackground es idempotente y
  // barato si ya guardó.
  window.addEventListener("pagehide", () => app.onBackground());
  window.addEventListener("beforeunload", () => app.onBackground());

  fullscreenBtn?.addEventListener("click", async () => {
    await toggleFullscreen(document);
  });
  // La app (GameApp) alterna el fullscreen desde PAUSA / CONFIGURACIONES; el
  // DOM/CSS queda oculto (R-001, UPD-020). window.__toggleFullscreen es el
  // único puente que el juego conoce.
  window.__toggleFullscreen = () => toggleFullscreen(document);

  // D-050 (S-160): GameApp sigue siendo puro (testeable en node); el puente
  // DOM que descarga el slot y abre el selector JSON se instala aquí.
  installSaveBridges(window, document);
  document.addEventListener("fullscreenchange", () => {
    if (fullscreenBtn) {
      fullscreenBtn.textContent = document.fullscreenElement ? "✕" : "⛶";
    }
    if (window.__APP) {
      window.__APP.fullscreenPreferred = Boolean(document.fullscreenElement);
    }
    resize();
  });

  resize();

  // Modo rico pero mortal (?richman=1): la partida arranca en PLAYING en
  // memoria con recursos infinitos (ver web/js/debug/richman.js).
  if (richman) {
    const { applyRichman } = await import("./debug/richman.js");
    applyRichman(app);
  }

  // Depuración: salto a una pantalla concreta (?jump=<nombre>).
  if (jump) {
    try {
      const ok = app.debugJump(jump);
      console.log("jump=" + jump, ok ? "ok" : "falló", "state=" + app.state);
    } catch (e) {
      console.error("jump falló:", e.message, e.stack);
    }
  }

  // Modo captura para el informe de paridad visual (T35)
  if (shot) {
    if (shot === "fill") {
      // window == canvas, sin letterbox; captura todos los estados a 1080x2400/2.4dpr
      layoutCanvas(canvas, window.innerWidth, window.innerHeight, window.devicePixelRatio);
      app.resize(canvas.width, canvas.height);
    }
    try {
      const { SHOTS } = await import("./debug/shots.js");
      const make = SHOTS[shot];
      if (make == null) {
        console.error("shot desconocida:", shot);
      } else {
        make(app);
        const sc = app.interiorScreen.scene;
        console.log("shot debug scene", sc && sc.kind, "rooms", sc && sc.rooms.length,
          sc && sc.rooms.map((r) => r.id + "@" + Math.round(r.x) + "," + Math.round(r.y) + " " + Math.round(r.width) + "x" + Math.round(r.height)).join(" | "),
          "interactables", sc && sc.interactables.length);
        for (let i = 0; i < 40; i++) app.renderFrame(1 / 60);
        console.info("shot lista:", shot, "estado", app.state);
        const out = document.createElement("pre");
        out.id = "shot-out";
        out.hidden = true;
        out.textContent = Gdx.ctx.canvas.toDataURL("image/png");
        document.body.appendChild(out);
      }
    } catch (e) {
      console.error("shot falló:", (e && e.stack) ? e.stack : e);
    }
    // No arrancar el bucle: la captura se queda en el último frame
    return;
  }

  let dead = false;
  function frame(t) {
    if (dead) return; // error fatal ya reportado: no volver a renderizar
    requestAnimationFrame(frame);
    Gdx.tick(t);
    // Clamp 1/30 = paridad con MyGame.java:1400 (antes 0.1: al volver de
    // ocultar la pestaña simulaba 100 ms, 3× el tope del APK, S-167).
    const dt = Math.min(1 / 30, Gdx.graphics.getDeltaTime());
    try {
      app.renderFrame(dt);
    } catch (e) {
      // rAF ya quedó agendado arriba: sin el flag, el siguiente frame
      // volvería a fallar y reescribiría fail() cada frame para siempre.
      dead = true;
      fail("error en el juego: " + (e?.message ?? e));
      throw e;
    }
  }
  if (!smoke) {
    requestAnimationFrame(frame);
  }

  if (smoke) {
    const { runSmoke } = await import("./smoke.js");
    setTimeout(() => {
      runSmoke(app).catch((e) => {
        console.error("smoke falló:", e);
        window.__SMOKE_RESULT = { pass: false, fail: 1, log: ["smoke exception: " + e.message] };
      });
    }, 800);
  }
})();
