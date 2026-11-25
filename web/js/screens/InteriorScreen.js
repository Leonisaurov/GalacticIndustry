// Interior jugable (estado INTERIOR): escena derivada de los módulos del
// jugador, movimiento del avatar con joystick y flechas, botón contextual
// ABRIR/SALIR A LA NAVE, gestión abierta desde el interior sin salir y
// persistencia del avatar (interiorRoom, interiorX/Y, interiorActive).
// Las transiciones de estado (puerto, salir a nave, servicios, gestión) se
// despachan por el contexto `game`, igual que el resto de pantallas.
import { Gdx, Keys } from "../gdx/Gdx.js";
import { MathUtils } from "../gdx/MathUtils.js";
import { ACTION } from "../core/Interactable.js";
import { INTERIOR_KIND, InteriorScene } from "../core/InteriorScene.js";
import { Avatar } from "../core/Avatar.js";
import { InteriorInput } from "../core/InteriorInput.js";
import { ZOOM_INTERIOR_MIN, ZOOM_INTERIOR_MAX } from "../core/ZoomLimits.js";
import { InteriorRenderer } from "../render/InteriorRenderer.js";
import { Button } from "../ui/Button.js";
import { fitU } from "../gdx/fitU.js";
import {
  Visuals, ACCENT, BTN_PRIMARY, BTN_SECONDARY, GOOD, TEXT,
  TEXT_DIM, TEXT_OFF,
} from "../render/Visuals.js";
import { GAME_STATE } from "../ui/GameState.js";

const MARGIN = 70;

/**
 * Encuadre de cámara del interior (1:1 con drawInterior de MyGame más el
 * zoom del jugador, D-057/UPD-018). Devuelve el zoom final (acotado) y el
 * centro cámara; exporta puro para pruebas deterministas.
 *
 * La cámara va SIEMPRE pegada al avatar (petición del usuario: incluso sin
 * zoom). En el modo close-up, alejar desliza la cámara hacia el centro
 * para ver la escena completa; en wholeScene la escena cabe entera y no
 * hace falta.
 */
export function interiorCamera(sceneMinX, sceneMaxX, sceneMinY, sceneMaxY,
  avatar, userZoom, w, h) {
  const zoomW = (sceneMaxX - sceneMinX + MARGIN * 2) / Math.max(1, w);
  const zoomH = (sceneMaxY - sceneMinY + MARGIN * 2) / Math.max(1, h);
  const fit = Math.max(zoomW, zoomH);
  const wholeScene = fit <= 2.0;
  // Zoom natural (como el APK) y acotación del zoom del jugador (UPD-018):
  const naturalZoom = wholeScene ? Math.max(0.9, fit) : 1.45;
  const minZoom = naturalZoom * 0.5;
  // Nunca alejarse más allá del encuadre natural (fair play multijugador).
  const maxZoom = naturalZoom;
  const zoom = MathUtils.clamp(naturalZoom * userZoom, minZoom, maxZoom);
  const cxScene = (sceneMinX + sceneMaxX) * 0.5;
  const cyScene = (sceneMinY + sceneMaxY) * 0.5;
  const ax = avatar == null ? cxScene : avatar.x;
  const ay = avatar == null ? cyScene : avatar.y;
  let camX, camY;
  if (zoom > naturalZoom) {
    const tOut = maxZoom > naturalZoom
      ? MathUtils.clamp((zoom - naturalZoom) / (maxZoom - naturalZoom), 0, 1)
      : 0;
    camX = ax + (cxScene - ax) * tOut;
    camY = ay + (cyScene - ay) * tOut;
  } else {
    // Cámara SIEMPRE en el avatar (petición del usuario): incluso sin zoom.
    // En wholeScene la escena cabe entera y el avatar siempre queda en
    // plano; en close-up es el comportamiento nativo del APK.
    camX = ax;
    camY = ay;
  }
  return { zoom, camX, camY, fit, wholeScene, naturalZoom };
}

export class InteriorScreen {
  constructor(game, ui, batch, shapes, art) {
    this.game = game;
    this.ui = ui;
    this.batch = batch;
    this.shapes = shapes;
    this.art = art;
    this.renderer = new InteriorRenderer(shapes, batch, game.font ?? null);
    this.input = new InteriorInput();
    this.scene = null;
    this.avatar = null;
    this.near = null;
    this.fromInteriorManagement = false;
    this.btnAction = new Button("", 0, 0, 200, 52);
    /** Zoom del jugador, acotado por el encuadre de la escena (UPD-018). */
    this.userZoom = 1;
    this.btnZoomIn = new Button("", 0, 0, 54, 54);
    this.btnZoomOut = new Button("", 0, 0, 54, 54);
    // Acceso al ajuste de zoom desde la barra superior (R-001, UPD-020).
    this.btnZoomMenu = new Button("ZOOM", 0, 0, 96, 32);
    this.layout();
  }

  layout(w2, h2) {
    const w = w2 ?? this.game.hudView.getWorldWidth();
    const h = h2 ?? this.game.hudView.getWorldHeight();
    const u = this.game.u;
    const ibw = Math.min(w * 0.62, 300 * u);
    // pad + 18u desde el borde inferior, como en MyGame (y-arriba).
    this.btnAction.bounds.set((w - ibw) * 0.5, 34 * u, ibw, 52 * u);
    // Zoom acotado: se ajusta en el modo ZOOM_CONFIG (R-001), no aquí.
    const pad = 18 * u;
    this.btnZoomIn.bounds.set(w - pad - 54 * u, h * 0.5 + 8 * u, 54 * u, 54 * u);
    this.btnZoomOut.bounds.set(w - pad - 54 * u, h * 0.5 - 62 * u, 54 * u, 54 * u);
    // Botón ZOOM en la barra superior (Configuraciones del interior); flota
    // bajo la franja para no quedar bajo el chrome del harness (R-001).
    this.btnZoomMenu.bounds.set(w - 24 * u - 96 * u, h - 128 * u, 96 * u, 34 * u);
  }

  /** Acerca (−) o aleja (+) el encuadre interior, dentro de límites. */
  _zoom(factor) {
    this.userZoom = MathUtils.clamp(this.userZoom * factor, ZOOM_INTERIOR_MIN, ZOOM_INTERIOR_MAX);
    // Persistencia del zoom interior en el guardado v3 (UPD-015).
    this.game.session.zoomInterior = this.userZoom;
  }

  /** Entrar al interior del jugador: escena derivada de sus módulos. */
  enterPlayerStation() {
    this.scene = this.game.session.playerStation.buildInterior();
    this.avatar = new Avatar(this.scene);
    this.game.session.restoreAvatar(this.avatar);
    // Zoom interior restaurado del guardado (UPD-015).
    this.userZoom = this.game.session.zoomInterior;
    this.input.reset();
    this.near = null;
    this.fromInteriorManagement = false;
    this.game.session.saveAvatar(this.avatar, true);
  }

  /** Entrar al interior de la nodriza (siempre en el hangar al arrancar). */
  enterMothership() {
    this.scene = InteriorScene.mothership();
    this.avatar = new Avatar(this.scene);
    // El avatar de la nodriza empieza en el hangar, no en la última sala
    // guardada de la estación personal.
    const fresh = this.game.starterTest === true && !this.game.session.hasShip;
    this.avatar.roomId = fresh ? "dealer" : "hangar";
    this.avatar.x = fresh ? 480 : 0;
    this.avatar.y = fresh ? 190 : 380;
    // Zoom interior restaurado del guardado (UPD-015).
    this.userZoom = this.game.session.zoomInterior;
    this.input.reset();
    this.near = null;
    this.fromInteriorManagement = false;
  }

  /** Actualizar entrada y avatar; despachar interacción contextual. */
  update(dt) {
    if (this.avatar == null || this.scene == null) {
      this.game.closeInterior();
      return;
    }
    if (this.game.tapped(this.btnZoomMenu)) {
      // Configuración: ajustar el zoom del interior (R-001).
      this.game.enterZoomConfig("interior");
      return;
    }
    const keys = Gdx.input;
    let mx = 0, my = 0;
    if (keys != null) {
      mx += (keys.isKeyPressed(Keys.LEFT) ? -1 : 0) + (keys.isKeyPressed(Keys.RIGHT) ? 1 : 0);
      my += (keys.isKeyPressed(Keys.DOWN) ? -1 : 0) + (keys.isKeyPressed(Keys.UP) ? 1 : 0);
    }
    const hud = this.game.hud;
    if (hud != null && (hud.joyAiming || hud.joyPointer >= 0)) {
      mx += hud.knobX / Math.max(1, hud.joyR);
      my += hud.knobY / Math.max(1, hud.joyR);
    }
    this.input.set(mx, my);
    this.avatar.update(dt, this.input, this.scene);
    this.scene.updateNpcs(dt);
    this.input.reset();

    const near = this.avatar.nearest(this.scene);
    this.near = near;
    this.btnAction.label = near == null ? ""
      : near.action === ACTION.EXIT ? "SALIR A LA NAVE" : "ABRIR " + near.label;

    if (near != null && this.game.tapped(this.btnAction)) {
      this._interact(near);
      return;
    }
    if (near != null && this._freeTap()) {
      this._interact(near);
    }
  }

  /** Tap fuera del joystick y del botón contextual: también interactúa. */
  _freeTap() {
    const input = this.game.screenInput;
    if (!input.justTouched()) return false;
    const hud = this.game.hud;
    for (let i = 0; i < 5; i++) {
      if (!input.isTouched(i)) continue;
      if (hud != null && this._pointerInCircle(hud.joyCx, hud.joyCy, hud.joyR * 1.45, i)) {
        continue;
      }
      // Paridad con MyGame.freeInteriorTap(): excluir la zona del acelerador.
      if (this.game.gameInput != null && this.game.gameInput.pointerIn != null
          && this.game.gameInput.pointerIn(this.game.gameInput.sliderZone, i)) {
        continue;
      }
      if (this._pointerIn(this.btnAction.bounds, i)) {
        continue;
      }
      if (this._pointerIn(this.btnZoomMenu.bounds, i)) {
        continue;
      }
      return true;
    }
    return false;
  }

  _pointerIn(rect, i) {
    const input = this.game.screenInput;
    const x = input.getX(i);
    const y = input.getY(i);
    return x >= rect.x && x < rect.x + rect.width && y >= rect.y && y < rect.y + rect.height;
  }

  _pointerInCircle(cx, cy, r, i) {
    const input = this.game.screenInput;
    const x = input.getX(i);
    const y = input.getY(i);
    const dx = x - cx;
    const dy = y - cy;
    return dx * dx + dy * dy <= r * r;
  }

  /** Despacha la acción del interactuable más cercano. */
  _interact(near) {
    this.game.logEvent("{\"event\":\"interact\",\"id\":\"" + near.id
      + "\",\"action\":\"" + near.action + "\"}");
    if (near.action === ACTION.EXIT) {
      if (this.scene.kind === INTERIOR_KIND.MOTHERSHIP
          && !this.game.world.ship.docked) {
        this.game.leaveMothershipToShip();
      } else {
        this.game.exitInterior();
      }
      return;
    }
    if (near.action === ACTION.EQUIP) {
      this.game.openEquipment();
      return;
    }
    if (near.action === ACTION.BUY_SHIP) {
      this.game.openShipDealer();
      return;
    }
    if (near.action === ACTION.BOARD_SHIP) {
      this.game.boardShip();
      return;
    }
    if (near.action === ACTION.FUEL || near.action === ACTION.MARKET
        || near.action === ACTION.REPAIR || near.action === ACTION.CONTRACTS) {
      this.game.openMothershipService(near.action);
      return;
    }
    // Módulo de la estación personal: abre la gestión SIN salir del interior.
    this.fromInteriorManagement = true;
    this.game.openInteriorManagement();
  }

  _roomName() {
    if (this.avatar == null || this.scene == null) return "";
    const room = this.avatar.room(this.scene);
    return room == null ? "" : room.name;
  }

  draw(w, h) {
    if (this.btnAction.bounds.width <= 0) {
      this.layout(w, h);
    }
    // HUD del interior: misma población que PLAYING (como MyGame INTERIOR).
    const hud = this.game.hud;
    hud.time = this.game.time;
    hud.joyCx = this.game.gameInput.joyCx;
    hud.joyCy = this.game.gameInput.joyCy;
    hud.joyR = this.game.gameInput.joyR;
    hud.knobX = this.game.gameInput.knobX;
    hud.knobY = this.game.gameInput.knobY;
    hud.joyAiming = this.game.gameInput.joyAiming;
    const u = this.game.u;
    const shapes = this.shapes;
    const batch = this.batch;
    const ui = this.ui;

    // --- Encuadre de cámara (1:1 con drawInterior de MyGame) ---
    let sceneMinX = 0, sceneMaxX = 0, sceneMinY = 0, sceneMaxY = 0;
    if (this.scene != null && this.scene.rooms.length > 0) {
      const first = this.scene.rooms[0];
      sceneMinX = first.x - first.width * 0.5;
      sceneMaxX = first.x + first.width * 0.5;
      sceneMinY = first.y - first.height * 0.5;
      sceneMaxY = first.y + first.height * 0.5;
      for (let i = 1; i < this.scene.rooms.length; i++) {
        const room = this.scene.rooms[i];
        sceneMinX = Math.min(sceneMinX, room.x - room.width * 0.5);
        sceneMaxX = Math.max(sceneMaxX, room.x + room.width * 0.5);
        sceneMinY = Math.min(sceneMinY, room.y - room.height * 0.5);
        sceneMaxY = Math.max(sceneMaxY, room.y + room.height * 0.5);
      }
    }
    const cam = interiorCamera(sceneMinX, sceneMaxX, sceneMinY, sceneMaxY,
      this.avatar, this.userZoom, w, h);
    const { zoom, camX, camY } = cam;
    const s = 1 / zoom;
    const worldCam = {
      a: s, b: 0, c: 0, d: -s,
      e: w * 0.5 - camX * s,
      f: h * 0.5 + camY * s,
    };
    const hudCam = { a: 1, b: 0, c: 0, d: -1, e: 0, f: h };

    // --- Pasada de mundo ---
    shapes.begin(0);
    shapes.setProjectionMatrix(worldCam);
    const ww = w / s;
    const wh = h / s;
    shapes.setColor(0.028, 0.040, 0.072, 1);
    shapes.rect(camX - ww * 0.5, camY - wh * 0.5, ww, wh);
    shapes.setColor(0.08, 0.13, 0.22, 0.55);
    const grid = 100;
    const gx0 = Math.floor((camX - ww * 0.5) / grid) * grid;
    for (let gx = gx0; gx <= camX + ww * 0.5; gx += grid) {
      shapes.rect(gx, camY - wh * 0.5, 1.5, wh);
    }
    const gy0 = Math.floor((camY - wh * 0.5) / grid) * grid;
    for (let gy = gy0; gy <= camY + wh * 0.5; gy += grid) {
      shapes.rect(camX - ww * 0.5, gy, ww, 1.5);
    }
    this.renderer.drawWithShip(this.scene, this.avatar, this.game.time,
      this.game.session.hasShip ? this.game.world.ship : null);
    shapes.end();

    batch.begin();
    batch.setProjectionMatrix(worldCam);
    Visuals.additive(batch);
    this.renderer.drawGlow(this.scene, this.art, batch, this.game.time);
    batch.end();
    Visuals.normal(batch);
    batch.begin();
    batch.setProjectionMatrix(worldCam);
    this.renderer.drawLabels(this.scene, this.avatar);
    batch.end();

    // Modo ajuste de zoom (R-001): solo la escena y las etiquetas; el
    // OverlayRenderer pinta los botones +/- y el ACEPTAR del contexto.
    const zoomOnly = this.game.state === GAME_STATE.ZOOM_CONFIG
      && this.game.zoomConfigContext === "interior";

    // --- Pasada de HUD (y-arriba; título en el borde superior) ---
    shapes.begin(0);
    shapes.setProjectionMatrix(hudCam);
    if (!zoomOnly) {
      shapes.setColor(0.030, 0.042, 0.058, 0.94);
      shapes.rect(0, h - 84 * u, w, 84 * u);
      shapes.setColor(ACCENT.r, ACCENT.g, ACCENT.b, 0.70);
      shapes.rect(0, h - 86 * u, w, 2 * u);
      shapes.setColor(0, 0, 0, 0.35);
      shapes.rect(0, h - 84 * u, w, 2 * u);
      shapes.setColor(0.030, 0.042, 0.058, 0.94);
      ui.led(24 * u, h - 42 * u, 3 * u, GOOD);
      if (this.near != null) {
        ui.drawButton(this.btnAction, BTN_PRIMARY, true);
      }
      ui.drawButton(this.btnZoomMenu, BTN_SECONDARY, true);
    }
    shapes.end();

    batch.begin();
    batch.setProjectionMatrix(hudCam);
    if (!zoomOnly) {
      ui.textLeft("INTERIOR / " + this._roomName().toUpperCase(),
        42 * u, h - 34 * u, 0.86 * u, TEXT);
      ui.textLeft("MOVIMIENTO CON JOYSTICK O FLECHAS",
        42 * u, h - 60 * u, 0.60 * u, TEXT_DIM);
      ui.textRight("SISTEMA DE A BORDO", w - 24 * u, h - 34 * u,
        0.60 * u, TEXT_OFF);
      this.ui.drawButtonText(this.btnZoomMenu, true);
    }
    batch.end();
    if (!zoomOnly) {
      // El joystick hace sus propias pasadas (shapes/batch y-up).
      this.game.drawJoystickOnly(w, h);
    }
    batch.begin();
    batch.setProjectionMatrix(hudCam);
    if (!zoomOnly && this.near != null) {
      ui.drawButtonText(this.btnAction, true);
    }
    if (!zoomOnly) {
      ui.textCenteredFit(this.near == null
          ? "ACERCATE A UN MODULO O A LA SALIDA"
          : "TOCA EL BOTON PARA INTERACTUAR",
        w * 0.5, 16 * u + 104 * u, 0.68 * u, w - 32 * u,
        this.near == null ? TEXT_OFF : ACCENT);
    }
    batch.end();
  }
}
