// Orquestador del juego (equivalente web de MyGame.java): máquina de 16
// estados, bucle de frame con y-arriba, dispatch de entrada y telemetría.
// Las banderas de instrumentación del APK (wingTest, marketTest, …) no se
// portan: el cableado de pruebas vive en node y en --debug=1 (ver T34).
import { Gdx, Keys } from "../gdx/Gdx.js";
import { OrthographicCamera } from "../gdx/OrthographicCamera.js";
import { ExtendViewport, ScreenViewport } from "../gdx/Viewport.js";
import { ShapeRenderer, ShapeType } from "../gdx/ShapeRenderer.js";
import { SpriteBatch } from "../gdx/SpriteBatch.js";
import { fitU } from "../gdx/fitU.js";
import { Vector2 } from "../gdx/Vector2.js";
import { MathUtils } from "../gdx/MathUtils.js";
import { VisualsArt } from "../render/Visuals.js";
import { SpaceBackground } from "../render/SpaceBackground.js";
import { Visuals, ACCENT, BTN_PRIMARY, BTN_SECONDARY, BTN_WARM, BTN_OFF,
         GOOD, GOLD, TEXT, TEXT_DIM, TEXT_OFF, O2, WARN, DANGER,
         BTN_SECONDARY as BTN_SEC,
         } from "../render/Visuals.js";
import { GameSession } from "../core/GameSession.js";
import { Controls } from "../core/Controls.js";
import { Ship } from "../core/Ship.js";
import { FuelPickup } from "../core/FuelPickup.js";
import { PART, PART_COUNT, PART_NAMES } from "../core/ShipConstants.js";
import { DockingSystem } from "../core/DockingSystem.js";
import { RescueService } from "../core/RescueService.js";
import { Upgrades } from "../core/Upgrades.js";
import { ShipModuleDef } from "../core/ShipModuleDef.js";
import { ZOOM_EXTERIOR_MIN, ZOOM_EXTERIOR_MAX, ZOOM_INTERIOR_MIN, ZOOM_INTERIOR_MAX } from "../core/ZoomLimits.js";
import { ConstructionService } from "../core/ConstructionService.js";
import { UiKit } from "../ui/UiKit.js";
import { PlayHud } from "../ui/PlayHud.js";
import { HudView } from "../ui/HudView.js";
import { GAME_STATE } from "../ui/GameState.js";
import { Button } from "../ui/Button.js";
import { OverlayRenderer } from "../render/OverlayRenderer.js";
import { deathCameraZoom } from "../render/DeathOverlay.js";
import { IntroSequence } from "../render/IntroSequence.js";

import { InteriorRenderer } from "../render/InteriorRenderer.js";
import { InteriorScreen } from "../screens/InteriorScreen.js";
import { StationScreen } from "../screens/StationScreen.js";
import { MarketScreen } from "../screens/MarketScreen.js";
import { MapScreen } from "../screens/MapScreen.js";
import { RadarScreen } from "../screens/RadarScreen.js";
import { LocalMapScreen } from "../screens/LocalMapScreen.js";
import { EquipmentScreen } from "../screens/EquipmentScreen.js";
import { ShipDealerScreen } from "../screens/ShipDealerScreen.js";
import { StationManagementScreen } from "../screens/StationManagementScreen.js";
import { GameInput } from "../input/GameInput.js";
import { AudioService, Sfx } from "../audio/AudioService.js";
import { SaveService, LoadStatus } from "../save/SaveService.js";
import { SaveStore, MAX_IMPORT_CHARS } from "../save/SaveStore.js";
import { validate } from "../save/SaveCodec.js";
import { BrowserStorage, MemoryStorage } from "../save/Storage.js";
import { GlyphLayout } from "../gdx/GlyphLayout.js";
import { PlayerProfile } from "../core/PlayerProfile.js";
import { PilotStatus } from "../core/Pilot.js";
import { TravelService } from "../core/TravelService.js";
import { GameWorld } from "../core/GameWorld.js";
import { TRAVEL_MODE } from "../core/TravelPlan.js";
import { Color } from "../gdx/Color.js";
const WHITE_COLOR = new Color(1, 1, 1, 1);

export const MENU = 0;
export const PLAYING = 1;
export const PAUSED = 2;
export const OVER = 4;
export const DYING = 5;
export const DOCKED = 6;
export const MARKET = 7;
export const MAP = 8;
export const INTERIOR = 9;
export const RADAR = 10;
export const LOCAL_MAP = 11;
export const EQUIPMENT = 12;
export const DEALER = 13;
export const INTRO = 14;
export const PULL_IN = 15;
export const PULL_OUT = 16;
/** Modo ajuste de zoom del contexto actual (R-001 del UPD-020, S-149):
 *  se ve el juego con solo los botones +/- y un ACEPTAR. */
export const ZOOM_CONFIG = 17;
/** Pantalla propia de Configuraciones (D-058, S-160): la pausa lleva aquí y
 *  aquí viven los ajustes (audio, accesibilidad, pantalla, zoom, guardado). */
export const CONFIG = 18;

export const GameState = Object.freeze({
  MENU, PLAYING, PAUSED, OVER, DYING, DOCKED, MARKET, MAP,
  INTERIOR, RADAR, LOCAL_MAP, EQUIPMENT, DEALER, INTRO, PULL_IN, PULL_OUT,
  ZOOM_CONFIG, CONFIG,
});

const MIN_W = 480;
const MIN_H = 800;

/** Autosave periódico del port (D-059, S-155): segundos entre guardados
 *  automáticos en PLAYING. Desviación del 1:1 aprobada por el usuario: el
 *  APK solo guarda en transiciones, pero el navegador/WebView puede morir
 *  sin evento. saveRun() medido en ~1.2 ms: imperceptible. */
const AUTOSAVE_INTERVAL = 45;
// S-167/R4E-01: cap de la importación D-050. Unidad: chars en texto;
// DomSaveBridge/SaveStore aplican el mismo límite en sus capas.

const smoothstep = (t) => t * t * (3 - 2 * t);
const lerpAngle = (from, to, alpha) => {
  const diff = ((to - from + 540) % 360) - 180;
  return from + diff * Math.min(1, alpha);
};

// Zoom del port web (UPD-018, D-057): botones +/- acotados (el APK no los
// tiene). Los límites viven en core/ZoomLimits.js (compartidos con
// InteriorScreen y SaveCodec). >1 aleja (OrthographicCamera.zoom), <1 acerca.
const ZOOM_STEP = 1.25;  // factor por pulsación

export class GameApp {
  /**
   * @param opts.storage almacenamiento de guardado (BrowserStorage por defecto; MemoryStorage en tests)
   * @param opts.font fuente BitmapFont cargada (lsans-15)
   * @param opts.debug true en el harness de humo: activa telemetría y T/Y
   */
  constructor({ storage = null, font = null, debug = false, ephemeral = false } = {}) {
    if (!font) {
      throw new Error("GameApp requiere la fuente (lsans-15) cargada");
    }
    // Modo efímero (debug/jump/richman/shot/smoke): no persiste partidas reales.
    this.ephemeral = Boolean(ephemeral);
    // --- viewports y cámaras ---
    this.worldCam = new OrthographicCamera();
    this.worldView = new ExtendViewport(MIN_W, MIN_H, this.worldCam);
    /** Zoom del jugador (botones +/-). 1 = como el APK. */
    this.userZoom = 1;
    this.hudCam = new OrthographicCamera();
    this.hudView = new ScreenViewport(this.hudCam);

    // --- render ---
    this.shapes = new ShapeRenderer();
    this.batch = new SpriteBatch();
    this.art = new VisualsArt();
    this.art.create();
    this.font = font;
    // La fuente trae un espacio muy estrecho; se ensancha en el HUD.
    this.font.data.spaceXadvance = 7;
    this.layoutGlyph = new GlyphLayout();
    this.ui = new UiKit(this.batch, this.shapes, this.font, this.layoutGlyph);
    this.ui.pressed = { is: (b) => this.held(b) };
    this.space = new SpaceBackground(this.batch, this.shapes, this.art);

    // --- sesión, mundo y servicios ---
    this.session = new GameSession();
    this.upgrades = this.session.upgrades();
    this.world = this.session.sector;
    this.refreshSkyEnvironment();
    this.audio = new AudioService(this.upgrades);

    this.hud = new HudView();
    this.playHud = new PlayHud(this.ui, this.world, this.session, this.upgrades,
      this.batch, this.shapes, this.art, this.hud);
    this.stationScreen = new StationScreen(this, this.ui, this.batch, this.shapes, this.space);
    this.marketScreen = new MarketScreen(this, this.ui, this.batch, this.shapes, this.space);
    this.mapScreen = new MapScreen(this, this.ui, this.batch, this.shapes, this.space);
    this.radarScreen = new RadarScreen(this, this.ui, this.batch, this.shapes, this.space);
    this.localMapScreen = new LocalMapScreen(this, this.ui, this.batch, this.shapes, this.space);
    this.equipmentScreen = new EquipmentScreen(this, this.ui, this.batch, this.shapes);
    this.dealerScreen = new ShipDealerScreen(this, this.ui, this.batch, this.shapes);
    this.managementScreen = new StationManagementScreen(this, this.ui, this.batch, this.shapes, this.space);
    this.interiorScreen = new InteriorScreen(this, this.ui, this.batch, this.shapes, this.art);
    this.interiorRenderer = new InteriorRenderer(this.shapes, this.batch, this.font);
    this.overlay = new OverlayRenderer(this, this.ui, this.batch, this.shapes, this.art);
    this.intro = new IntroSequence();
    this.gameInput = new GameInput(debug);
    this.controlsScratch = new Controls();
    this.rescue = new RescueService();

    this.world.immortal = false;

    // --- guardado (1:1 Slot + .bak; slots: partida, mundo legado) ---
    // SaveStore comparte el MISMO storage que SaveService: exportar/importar
    // (D-050) operate sobre el slot real, no sobre una copia desconectada.
    const saveStorage = storage ?? new BrowserStorage();
    this.saves = new SaveService(saveStorage, this.upgrades);
    this.legacySaves = new SaveService(saveStorage, this.upgrades,
      SaveService.LEGACY_SLOT);
    this.saveStore = new SaveStore(saveStorage);

    // --- estado ---
    this.state = MENU;
    this.time = 0;
    this.u = 1;
    this.deathTimer = 0;
    this.overCoins = 0;
    this.runActive = false;
    this.pullProgress = 0;
    this.pullStart = new Vector2(0, 0);
    this.pullTo = new Vector2(0, 0);
    this._worldTouchScratch = new Vector2(0, 0);
    this.telemetryTimer = 0;
    this.autosaveTimer = 0;
    this.lastState = -1;
    this.interiorManagement = false;
    this.interiorService = false;
    this.marketFromPlayer = false;
    this.starterTest = true; // nueva partida → flujo de arranque a pie (como MyGame en modo real)
    this.laserWasActive = false;
    this.lastMissiles = 0;
    this.lastAsteroidDestroyCount = 0;
    this.lastHull = 0;
    this.lastCargoUnits = 0;
    this.alarmWas = false;
    this.debug = debug;
    // Salida segura en menú: exige segundo Atrás/Escape en 2,5 s (paridad Java S-167).
    this.exitArmed = false;
    this.exitArmTimer = 0;
    // Ajuste de zoom (R-001, UPD-020) y pantalla completa, alojados en CONFIG
    // desde S-160 (D-058); el botón HTML ⛶ queda oculto.
    this.zoomConfigContext = "exterior";
    this.zoomConfigReturn = PAUSED;
    this.fullscreenPreferred = typeof document !== "undefined"
      ? Boolean(document.fullscreenElement) : false;

    // botones del HUD y overlays
    this.layout(1, 1); // tamaño real llega en resize()

    // --- cargar partida guardada (si existe) o menu ---
    this.loadRun();

    this.refreshSkyEnvironment();
  }

  /** Depuración: salto directo a una pantalla concreta (ej. ?jump=dealer). */
  debugJump(name) {
    const n = String(name ?? "").trim().toLowerCase();
    // Salto de depuración: nunca persiste en el slot real del jugador.
    this.ephemeral = true;
    if (!(this.saves?.store?.storage instanceof MemoryStorage)) {
      this.saves = new SaveService(new SaveStore(new MemoryStorage()));
    }
    this.starterTest = true;
    this.startStarterFlow(true);

    const buy = () => {
      if (this.session.hasShip) return true;
      const offer = this.session.shipMarket ? this.session.shipMarket.cheapest() : null;
      if (offer == null) return false;
      const fuel = Math.max(1, Math.min(100, Math.floor(offer.spec.fuelCapacity * 0.7)));
      return this.purchaseShip(offer, fuel, []);
    };
    const dock = () => {
      const st = this.world.station;
      this.world.ship.pos.set(st.dockPoint.x, st.dockPoint.y);
      this.world.ship.heading = st.dockHeading();
      this.world.ship.dir.set(MathUtils.cosDeg(st.dockHeading()),
        MathUtils.sinDeg(st.dockHeading()));
      this.world.ship.vel.set(0, 0);
      this.world.pilot.stationTarget(st);
      for (let i = 0; i < 60 * 240 && !this.world.ship.docked; i++) {
        this.world.update(1 / 60, new Controls());
      }
      return this.world.ship.docked;
    };

    switch (n) {
      case "menu": this.state = MENU; this.layout(); return true;
      case "intro": this.time = 0; this.intro.enter(); this.state = INTRO; this.layout(); return true;
      case "interior": this.enterMothershipInterior(); return true;
      case "dealer": this.enterMothershipInterior(); this.openShipDealer(); return true;
      case "playing": if (buy()) { this.resetControls(); this.state = PLAYING; this.layout(); return true; } return false;
      case "docked": if (buy() && dock()) { this.resetControls(); this.state = DOCKED; this.stationScreen.enter(); this.layout(); return true; } return false;
      case "market": if (buy() && dock()) { this.resetControls(); this.openMarket(); return true; } return false;
      case "map": this.openMap(); return true;
      case "localmap": this.openLocalMap(); return true;
      case "radar": this.openRadar(); return true;
      case "equipment": this.openEquipment(); return true;
      case "death":
        if (buy()) { this.world.ship.part[PART.HULL] = 0; this.deathTimer = 0; this.state = DYING; this.layout(); return true; }
        return false;
      default: return false;
    }
  }

  // ================= layout (posiciones de botones) =================

  layout(w2, h2) {
    const w = w2 ?? this.hudView.getWorldWidth();
    const h = h2 ?? this.hudView.getWorldHeight();
    const u = this.u;
    const pad = 16 * u;
    const bw = Math.min(w * 0.72, 290 * u);
    const bh = 56 * u;
    const gap = 18 * u;
    const cx = (w - bw) * 0.5;

    // Menú: un único botón centrado sobre la línea h*0.33.
    const menuCy = h * 0.33;
    this.btnPlay = new Button(this.runActive ? "CONTINUAR" : "JUGAR", cx, menuCy, bw, bh);

    // Pausa: SOLO navegación (D-058, S-160). Los ajustes viven en CONFIG.
    const pausePh = 320 * u;
    const pausePy = (h - pausePh) * 0.5;
    this.btnResume = new Button("CONTINUAR", cx, pausePy + 210 * u, bw, 56 * u);
    this.btnMenu = new Button("MENU", cx, pausePy + 130 * u, bw, 52 * u);
    this.btnConfig = new Button("CONFIGURACION", cx, pausePy + 58 * u, bw, 52 * u);

    // Configuraciones: pantalla propia (D-058). Audio/accesibilidad/pantalla/
    // zoom + exportar/importar (D-050). S-149 agrupó esto antes en la pausa.
    const configPh = 680 * u;
    const configPy = (h - configPh) * 0.5;
    const pauseMuted = this.audio != null && this.audio.muted();
    const musicMuted = this.audio != null && this.audio.musicMuted();
    const reduceFlash = this.upgrades.reduceFlash();
    const reduceMotion = this.upgrades.reduceMotion();
    const fullscreenOn = this.fullscreenPreferred === true;
    this.btnMute = new Button(pauseMuted ? "SONIDO OFF" : "SONIDO ON",
      cx, configPy + 560 * u, bw, 48 * u);
    this.btnMusic = new Button(musicMuted ? "MUSICA OFF" : "MUSICA ON",
      cx, configPy + 500 * u, bw, 48 * u);
    const half = bw * 0.36;
    const pairW = half * 2 + 12 * u;
    const pairX = (w - pairW) * 0.5;
    this.btnReduceFlash = new Button(reduceFlash ? "MENOS FLASH  ON" : "MENOS FLASH  OFF",
      pairX, configPy + 440 * u, half, 42 * u);
    this.btnReduceMotion = new Button(reduceMotion ? "MENOS MOVIM  ON" : "MENOS MOVIM  OFF",
      pairX + half + 12 * u, configPy + 440 * u, half, 42 * u);
    this.btnFullscreen = new Button(fullscreenOn ? "PANTALLA COMPLETA  ON" : "PANTALLA COMPLETA  OFF",
      cx, configPy + 382 * u, bw, 48 * u);
    this.btnZoom = new Button("ZOOM", cx, configPy + 324 * u, bw, 48 * u);
    this.btnExport = new Button("EXPORTAR SAVE", cx, configPy + 252 * u, bw, 48 * u);
    this.btnImport = new Button("IMPORTAR SAVE", cx, configPy + 196 * u, bw, 48 * u);
    this.btnConfigBack = new Button("VOLVER", cx, configPy + 120 * u, bw, 52 * u);
    // ACEPTAR del modo ajuste de zoom (R-001): fondo con el juego visible.
    this.btnZoomAccept = new Button("ACEPTAR", cx, 40 * u, bw, 56 * u);

    // Fin de partida: panel centrado de 400u.
    const overPh = 400 * u;
    const overPy = (h - overPh) * 0.5;
    this.btnRetry = new Button("NUEVO PERSONAJE", cx, overPy + 144 * u, bw, 56 * u);
    this.btnOverMenu = new Button("MENU", cx, overPy + 86 * u, bw, 52 * u);

    // HUD de partida
    this.btnThrust = new Button("", w - pad - 60 * u, pad + 6 * u, 60 * u,
      Math.min(300 * u, h * 0.44));
    this.btnPause = new Button("", w - pad - 54 * u, h - 94 * u, 54 * u, 54 * u);
    this.btnRecover = new Button("RECUPERAR NAVE", cx + bw * 0.05, h * 0.30,
      bw * 0.9, 46 * u);
    this.btnDock = new Button("ACOPLAR", cx + bw * 0.05, h * 0.38,
      bw * 0.9, 46 * u);
    this.btnRescue = new Button("PEDIR RESCATE", cx + bw * 0.05, h * 0.46,
      bw * 0.9, 46 * u);
    const navZoneL = this.gameInput.joyCx + this.gameInput.joyR * 1.1;
    const navZoneR = w - pad - 60 * u;
    const navMid = (navZoneL + navZoneR) * 0.5;
    const navBtnW = Math.min(88 * u, (navZoneR - navZoneL) * 0.36);
    this.btnMap = new Button("MAPA", navMid - navBtnW - 3 * u, pad, navBtnW, 44 * u);
    this.btnRadar = new Button("RADAR", navMid + 3 * u, pad, navBtnW, 44 * u);
    this.btnBuildBase = new Button("CONSTRUIR BASE", cx + bw * 0.05, h * 0.54,
      bw * 0.9, 46 * u);
    // Zoom acotado (UPD-018): acercar/alejar el mundo con +/- (no existe en el APK).
    this.btnZoomIn = new Button("", w - pad - 54 * u, h * 0.5 + 8 * u, 54 * u, 54 * u);
    this.btnZoomOut = new Button("", w - pad - 54 * u, h * 0.5 - 62 * u, 54 * u, 54 * u);

    this.gameInput.layout(w, h, u, this.btnThrust.bounds);
    this.intro.layout(w, h, Gdx.graphics.getWidth(), Gdx.graphics.getHeight(),
      Gdx.graphics.getDensity());

    // Re-layout de todas las pantallas
    this.stationScreen.layout(w, h);
    this.marketScreen.layout(w, h);
    this.mapScreen.layout(w, h);
    this.radarScreen.layout(w, h);
    this.localMapScreen.layout(w, h);
    this.equipmentScreen.layout(w, h);
    this.dealerScreen.layout(w, h);
    this.managementScreen.layout(w, h);
    this.interiorScreen.layout(w, h);
  }

  // ================= redimensión / densidad =================

  /** Resize con devicePixelRatio (tope 2) y densidad fitU. */
  resize(width, height) {
    if (width <= 0 || height <= 0) return;
    this.worldView.update(width, height, true);
    this.hudView.update(width, height, true);
    this.u = fitU(width, height, Gdx.graphics.getDensity());
    if (this.ui) this.ui.u = this.u;
    if (Gdx.ctx) {
      // dfy: la cámara de pantalla conservará el tamaño; actualizar u basta
    }
    this.layout(width, height);
  }

  // ================= helpers de contexto =================

  get worldWidth() { return this.hudView.getWorldWidth(); }
  get worldHeight() { return this.hudView.getWorldHeight(); }

  /** Entorno del cielo según galaxia y perfil del sector. */
  refreshSkyEnvironment() {
    const sector = this.session.currentSector;
    if (!sector) {
      this.space.setEnvironment(null, null);
      return;
    }
    const galaxy = this.session.universe.galaxyOfSector(sector.id);
    this.space.setEnvironment(galaxy, sector.profile);
  }

  logEvent(json) {
    if (this.debug && typeof console !== "undefined") {
      console.log("[telemetry] " + json);
    }
    if (typeof window !== "undefined") {
      const t = (window.__TELEMETRY ??= { events: [] });
      t.events.push(json);
      if (t.events.length > 200) t.events.shift();
    }
  }

  tapped(btn) { return this.gameInput.tapped(btn); }
  held(btn) { return this.gameInput.held(btn); }

  /** Entrada y-arriba para las pantallas (y: h - y canvas). */
  get screenInput() {
    if (!this._screenInput) {
      this._screenInput = {
        justTouched: () => Gdx.input.justTouched(),
        isTouched: (i) => Gdx.input.isTouched(i),
        getX: (i = 0) => Gdx.input.getX(i),
        getY: (i = 0) => this.worldHeight - Gdx.input.getY(i),
      };
    }
    return this._screenInput;
  }

  audioMuted() { return this.audio.muted(); }
  musicMuted() { return this.audio.musicMuted(); }

  // ================= guardado / partida =================

  /** Si hay una partida guardada, la carga en pausa. */
  loadRun() {
    const status = this.saves.load(this.session);
    if (status === LoadStatus.V2 || status === LoadStatus.BACKUP
        || status === LoadStatus.MIGRATED) {
      this.runActive = true;
      this.state = PAUSED;
      if (status !== LoadStatus.V2) {
        this.logEvent("{\"event\":\"save_recovered\",\"source\":\""
          + String(status).toLowerCase() + "\"}");
      }
      // Zoom exterior/interior persistidos (UPD-015-T42): el guardado manda al cargar.
      // Solo en el camino de éxito; con INVALID/NOT_FOUND manda el valor vivo
      // de la sesión (partida nueva) y no se pisa con el zoom de un load fallido.
      this.userZoom = this.session.zoomExterior;
      if (this.interiorScreen != null) {
        this.interiorScreen.userZoom = this.session.zoomInterior;
      }
      this.autosaveTimer = 0;
      return true;
    }
    if (status === LoadStatus.INVALID) {
      this.logEvent("{\"event\":\"save_invalid\"}");
    }
    this.autosaveTimer = 0;
    return false;
  }

  /** Guarda la partida en curso (la pausa, la tienda y el cierre la llaman). */
  saveRun() {
    if (this.ephemeral) return;
    if (this.runActive && !this.world.isOver()) {
      this._syncInteriorState();
      // Paridad Java MyGame.saveRun: sincronizar zoom antes de persistir.
      this.session.zoomExterior = MathUtils.clamp(this.userZoom, ZOOM_EXTERIOR_MIN, ZOOM_EXTERIOR_MAX);
      if (this.interiorScreen != null && typeof this.interiorScreen.userZoom === "number") {
        this.session.zoomInterior = MathUtils.clamp(this.interiorScreen.userZoom, ZOOM_INTERIOR_MIN, ZOOM_INTERIOR_MAX);
      }
      this.saves.save(this.session);
    }
  }

  _syncInteriorState() {
    const avatar = this.interiorScreen.avatar;
    if (avatar != null && (this.state === INTERIOR || this.interiorManagement)) {
      this.session.saveAvatar(avatar, true);
    }
  }

  /** Autosave periódico en PLAYING (D-059): saveRun() ya filtra
   *  runActive/partida terminada, así que llamarlo es seguro aquí.
   *  Paridad Java MyGame: no autosalvar durante hitStop. */
  _autosave(dt) {
    this.autosaveTimer += dt;
    if (this.autosaveTimer < AUTOSAVE_INTERVAL) return;
    this.autosaveTimer = 0;
    if (this.world.hitStop > 0) return;
    this.saveRun();
    this.logEvent("{\"event\":\"autosave\"}");
  }

  /** La plataforma oculta la pestaña/app (equivalente de libGDX pause()).
   *  Paridad con MyGame.pause(): guarda SIEMPRE y solo pasa a PAUSED desde
   *  PLAYING; en INTERIOR/MAP/etc. el estado se conserva y el guardado se
   *  hace igualmente. */
  onBackground() {
    // Paridad de plataforma: libGDX Android pausa todo el audio en pause().
    if (this.audio != null) {
      this.audio.onBackground();
    }
    // Saneamiento de entrada: limpiar toques/teclas para evitar slots fantasma.
    this.gameInput.resetControls();
    if (typeof Gdx !== "undefined" && Gdx.input) {
      for (let i = 0; i < 5; i++) {
        Gdx.input._down[i] = false;
        Gdx.input._justDown[i] = false;
      }
      Gdx.input._slots?.clear();
      Gdx.input._bySlot?.clear();
      Gdx.input._keyDown?.clear();
      Gdx.input._justKey?.clear();
    }
    for (let i = 0; i < 5; i++) this.gameInput.wasDown[i] = false;
    if (this.state === PLAYING) {
      this.resetControls();
      this.state = PAUSED;
    }
    this.saveRun();
  }

  /** Restitución del audio al volver la pestaña a primer plano. */
  onForeground() {
    if (this.audio != null) {
      this.audio.onForeground();
    }
    this.gameInput.resetControls();
    for (let i = 0; i < 5; i++) this.gameInput.wasDown[i] = false;
  }

  clearRun() {
    this.saves.clear();
    this.session.clearRun();
    this.runActive = false;
    this.autosaveTimer = 0;
  }

  /** Reanuda la partida guardada o empieza una nueva si no hay ninguna. */
  startRun() {
    const resume = this.runActive;
    this.resetControls();
    this.world.pilot.cancel();
    this.deathTimer = 0;
    this.overCoins = 0;
    this.autosaveTimer = 0;
    this.worldCam.zoom = this.userZoom;
    if (!this.runActive) {
      if (this.legacySaves != null && this.legacySaves.hasSave()) {
        this.startNewCharacter();
        return;
      }
      // La partida real empieza a pie en la nodriza (UPD-006-T27).
      this.startStarterFlow(true);
      return;
    }
    if (!this.session.hasShip) {
      this.enterMothershipInterior();
      return;
    }
    this.state = PLAYING;
    if (this.world.ship.docked) {
      this.state = DOCKED;
      if (this.world.dockedAtPlayer) {
        this.managementScreen.enter();
      } else {
        this.stationScreen.enter();
      }
      this.layout();
    }
    this.logEvent("{\"event\":\"run_start\",\"resume\":" + resume + "}");
  }

  /** Arranque aprobado: a pie en la nodriza, sin nave y con presupuesto. */
  startStarterFlow(freshWorld) {
    this.session.beginStarterFlow(freshWorld);
    this.world = this.session.sector;
    this.refreshSkyEnvironment();
    this.playHud.setWorld(this.world);
    this.runActive = true;
    if (this.intro.seen(this.upgrades)) {
      this.enterMothershipInterior();
    } else {
      this.intro.enter();
      this.state = INTRO;
      this.layout();
    }
    this.saveRun();
    this.logEvent("{\"event\":\"run_start\",\"starter\":true}");
  }

  /** Crea un personaje nuevo (carga el mundo legado si existe). */
  startNewCharacter() {
    this.resetControls();
    this.world.pilot.cancel();
    this.deathTimer = 0;
    this.overCoins = 0;
    this.worldCam.zoom = this.userZoom;
    const legacyLoaded = this.loadLegacyWorld();
    this.session.profile.startNewCharacter(this._nextCharacterId(), PlayerProfile.DEFAULT_NAME);
    this.session.beginStarterFlow(!legacyLoaded);
    this.world = this.session.sector;
    this.refreshSkyEnvironment();
    this.playHud.setWorld(this.world);
    this.runActive = true;
    this.intro.markSeen(this.upgrades);
    this.enterMothershipInterior();
    this.saves.save(this.session);
    if (legacyLoaded && this.legacySaves != null) {
      this.legacySaves.clear();
    }
    this.logEvent("{\"event\":\"new_character\",\"legacy\":" + legacyLoaded
      + ",\"hasShip\":false}");
  }

  _nextCharacterId() {
    return String((this._characterSerial = (this._characterSerial ?? 0) + 1));
  }

  loadLegacyWorld() {
    if (this.legacySaves == null || !this.legacySaves.hasSave()) {
      return false;
    }
    const status = this.legacySaves.load(this.session);
    if (status === LoadStatus.V2 || status === LoadStatus.BACKUP
        || status === LoadStatus.MIGRATED) {
      this.world = this.session.sector;
      this.refreshSkyEnvironment();
      this.playHud.setWorld(this.world);
      this.runActive = true;
      return true;
    }
    return false;
  }

  resetControls() {
    this.gameInput.resetControls();
    this.throttle = 0;
  }

  get throttle() { return this.gameInput.thrustLevel; }
  set throttle(v) { /* el slider del acelerador vive en GameInput */ }

  /** Viaja al sector indicado (WARP/CONVENCIONAL); actualiza mundo y UI. */
  travelTo(id, mode) {
    Visuals.reduceFlash = this.upgrades.reduceFlash();
    const result = TravelService.travelMode(this.session, id, mode ?? TRAVEL_MODE.WARP);
    if (!result.ok) {
      this.logEvent("{\"event\":\"warp_fail\",\"error\":\"" + result.error + "\"}");
      return false;
    }
    this.world = this.session.sector;
    this.refreshSkyEnvironment();
    this.playHud.setWorld(this.world);
    if (!Visuals.reduceFlash) {
      this.world.fx.flash(0, -220, WHITE_COLOR, 30, 0.30);
      this.world.fx.flash(0, -220, Visuals.INFO, 20, 0.38);
    }
    this.world.fx.shock(0, -220, Visuals.INFO, 80);
    this.playSfx("WARP");
    this.resetControls();
    this.saveRun();
    const q = result.quote ?? {};
    this.logEvent("{\"event\":\"warp\",\"to\":\"" + String(q.toSectorId ?? id)
      + "\",\"distance\":" + Number(q.distance ?? 0).toFixed(1)
      + ",\"fuelCost\":" + Math.trunc(Number(q.fuelCost ?? 0))
      + ",\"energyCost\":" + Math.trunc(Number(q.energyCost ?? 0))
      + ",\"gate\":" + (q.gateUsed === true ? "true" : "false")
      + ",\"fuel\":" + Number(this.world.ship.fuel ?? 0).toFixed(1) + "}");
    return true;
  }

  // ================= bucle de frame =================

  /** Un frame completo; dt ya viene clampeado por el bucle. */
  renderFrame(dt) {
    this.time += dt;
    this.space.time = this.time;
    if (this.ui != null) this.ui.u = this.u;
    Visuals.reduceFlash = this.upgrades.reduceFlash();
    Visuals.reduceMotion = this.upgrades.reduceMotion();

    const back = this.gameInput.backRequested();
    if (back) this.handleBack();
    if (this.exitArmed) {
      this.exitArmTimer += dt;
      if (this.exitArmTimer > 2.5) {
        this.exitArmed = false;
      }
    }

    const w = this.worldWidth;
    const h = this.worldHeight;
    switch (this.state) {
      case PLAYING: this._updatePlaying(dt); break;
      case PAUSED: this._handlePause(); break;
      case CONFIG: this._handleConfig(); break;
      case PULL_IN: this._updatePullIn(dt); break;
      case PULL_OUT: this._updatePullOut(dt); break;
      case DOCKED:
        if (this.world.dockedAtPlayer) this.managementScreen.handle();
        else this.stationScreen.handle();
        break;
      case MARKET: this.marketScreen.handle(); break;
      case MAP: this.mapScreen.handle(); break;
      case RADAR: this.radarScreen.handle(); break;
      case LOCAL_MAP: this.localMapScreen.handle(); break;
      case EQUIPMENT: this.equipmentScreen.handle(); break;
      case DEALER: this.dealerScreen.handle(); break;
      case INTRO:
        if (this.intro.handle(this._introTaps(), w, h)) {
          this.intro.markSeen(this.upgrades);
          this.enterMothershipInterior();
        }
        break;
      case INTERIOR:
        if (this.interiorManagement) this.managementScreen.handle();
        else this._updateInterior(dt);
        break;
      case ZOOM_CONFIG:
        this._handleZoomConfig();
        break;
      case OVER: this._handleOver(); break;
      case DYING: this._updateDying(dt); break;
      default: this._handleMenu(); break;
    }

    if (this.audio != null && this.state !== PLAYING) {
      this.audio.setEngine(false);
    }
    if (this.state === INTERIOR
        || (this.state === ZOOM_CONFIG && this.zoomConfigContext === "interior")) {
      this.interiorScreen.draw(w, h);
    } else if ([PLAYING, PAUSED, CONFIG, OVER, DYING, PULL_IN, PULL_OUT].includes(this.state)
        || (this.state === ZOOM_CONFIG && this.zoomConfigContext === "exterior")) {
      this._drawWorld();
    }
    this._drawHud(w, h);
    // Viñetas globales al final del HUD (paridad MyGame.java:3461-3466):
    // base 0.30 en todas las pantallas, más pulso rojo en vuelo/pausa con
    // daño reciente (el helper art.vignette*/vignetteTint ya existía en
    // Visuals.js). Pulso a ~1.43 Hz, dentro del límite D-043 de 3 Hz.
    this.batch.setProjectionMatrix(this._hudCameraCombined(h));
    this.batch.begin();
    Visuals.normal(this.batch);
    Visuals.reduceFlash = this.upgrades.reduceFlash();
    this.art.vignette(this.batch, w, h, 0.30);
    if ((this.state === PLAYING || this.state === PAUSED || this.state === CONFIG)
      && this.world.ship.damageFlash > 0 && !Visuals.reduceFlash) {
      const pulse = 0.35 + 0.65 * Math.abs(MathUtils.sin(this.time * 9));
      this.art.vignetteTint(this.batch, w, h, 1, 0.16, 0.22, 0.34 * pulse);
    }
    this.batch.end();
    this.gameInput.updateTouchState();
    this._telemetry(dt);
    Gdx.finishFrame();
  }

  _introTaps() {
    const pts = [];
    if (!Gdx.input.justTouched()) return pts;
    for (let i = 0; i < 5; i++) {
      if (!Gdx.input.isTouched(i)) continue;
      pts.push({ x: Gdx.input.getX(i), y: this.worldHeight - Gdx.input.getY(i) });
    }
    return pts;
  }

  // ---------- handlers de estado ----------

  _handleMenu() {
    if (this.tapped(this.btnPlay)) {
      this.startRun();
    }
  }

  _handlePause() {
    if (this.tapped(this.btnConfig)) {
      // D-058/S-160: la pausa lleva a la pantalla propia de Configuraciones.
      this.state = CONFIG;
      this.resetControls();
      this.layout();
      return;
    }
    if (this.tapped(this.btnResume)) {
      this.resumeGame();
    } else if (this.tapped(this.btnMenu)) {
      this.state = MENU;
      this.saveRun();
    }
  }

  /** Configuraciones (D-058): ajustes + exportar/importar del guardado (D-050). */
  _handleConfig() {
    if (this.tapped(this.btnReduceFlash)) {
      this.upgrades.setReduceFlash(!this.upgrades.reduceFlash());
      this.resetControls();
      this.layout();
      this.saveRun();
      return;
    }
    if (this.tapped(this.btnReduceMotion)) {
      this.upgrades.setReduceMotion(!this.upgrades.reduceMotion());
      this.resetControls();
      this.layout();
      this.saveRun();
      return;
    }
    if (this.tapped(this.btnMute)) {
      this.audio.toggleMuted();
      this.resetControls();
      this.layout();
      this.saveRun();
      return;
    }
    if (this.tapped(this.btnMusic)) {
      this.audio.toggleMusicMuted();
      this.resetControls();
      this.layout();
      this.saveRun();
      return;
    }
    if (this.tapped(this.btnFullscreen)) {
      this._toggleFullscreenPreferred();
      this.resetControls();
      this.layout();
      return;
    }
    if (this.tapped(this.btnZoom)) {
      this.resetControls();
      this.enterZoomConfig("exterior");
      return;
    }
    if (this.tapped(this.btnExport)) {
      this.exportSave();
      this.resetControls();
      return;
    }
    if (this.tapped(this.btnImport)) {
      this.requestImportSave();
      this.resetControls();
      return;
    }
    if (this.tapped(this.btnConfigBack)) {
      this.state = PAUSED;
      this.resetControls();
      this.layout();
    }
  }

  /**
   * D-050: descarga el slot activo como JSON. El puente DOM (Blob + <a>) se
   * inyecta desde main.js como window.__exportSaveText para que GameApp siga
   * siendo puro y testeable en node; sin puente solo registra telemetría.
   * Paridad Java MyGame: exporta el estado vivo (sincronizado) cuando hay
   * partida activa, no una copia potencialmente obsoleta del disco.
   */
  exportSave() {
    if (this.runActive && !this.world.isOver()) {
      this.saveRun();
    }
    const raw = this.saveStore.loadRaw(SaveService.DEFAULT_SLOT, validate);
    if (raw.raw == null) {
      this.logEvent("{\"event\":\"save_export\",\"status\":\"NONE\"}");
      return false;
    }
    const bridge = typeof window !== "undefined" ? window.__exportSaveText : null;
    let ok = false;
    if (typeof bridge === "function") {
      try {
        ok = bridge(raw.raw, "galacticindustry-slot1.json") !== false;
      } catch (e) {
        ok = false;
      }
    }
    this.logEvent("{\"event\":\"save_export\",\"status\":\""
      + (ok ? "OK" : "NO_BRIDGE") + "\",\"source\":\"" + raw.source + "\"}");
    return ok;
  }

  /**
   * D-050: valida e importa un texto de guardado, preservando el slot actual
   * como .bak (SaveStore.importSlot) y recargando la partida al terminar.
   * Devuelve true solo si el JSON era un guardado válido y se aplicó.
   */
  importSaveText(text) {
    // S-167/R3E-02: cap antes de parsear; null indica rechazo temprano por tamaño.
    if (text == null) {
      this.logEvent("{\"event\":\"save_import\",\"status\":\"TOO_LARGE\"}");
      return false;
    }
    if (typeof text !== "string" || text.length > MAX_IMPORT_CHARS) {
      this.logEvent("{\"event\":\"save_import\",\"status\":\"TOO_LARGE\"}");
      return false;
    }
    if (!validate(text)) {
      this.logEvent("{\"event\":\"save_import\",\"status\":\"INVALID\"}");
      return false;
    }
    const result = this.saveStore.importSlot(text, SaveService.DEFAULT_SLOT);
    if (!result.ok) {
      this.logEvent("{\"event\":\"save_import\",\"status\":\"" + result.status + "\"}");
      return false;
    }
    const loaded = this.loadRun();
    this.resetControls();
    if (loaded) {
      this.state = PAUSED;
      this.layout();
      this.logEvent("{\"event\":\"save_import\",\"status\":\"IMPORTED\"}");
      return true;
    }
    this.logEvent("{\"event\":\"save_import\",\"status\":\"LOAD_FAILED\"}");
    return false;
  }

  /** D-050: abre el selector de fichero inyectado por main.js. */
  requestImportSave() {
    const bridge = typeof window !== "undefined" ? window.__importSavePick : null;
    if (typeof bridge === "function") {
      try {
        bridge((text) => this.importSaveText(text));
      } catch (e) {
        this.logEvent("{\"event\":\"save_import\",\"status\":\"NO_BRIDGE\"}");
      }
    } else {
      this.logEvent("{\"event\":\"save_import\",\"status\":\"NO_BRIDGE\"}");
    }
  }

  resumeGame() {
    if (!this.session.hasShip) {
      this.enterMothershipInterior();
      return;
    }
    if (this.world.ship.docked) {
      this.state = DOCKED;
      if (this.world.dockedAtPlayer) {
        this.managementScreen.enter();
      } else {
        this.stationScreen.enter();
      }
      this.layout();
      return;
    }
    this.state = PLAYING;
    this.layout();
  }

  /** Abre el modo ajuste de zoom del contexto dado ('exterior' | 'interior'). */
  enterZoomConfig(context) {
    this.zoomConfigContext = context === "interior" ? "interior" : "exterior";
    // Desde CONFIG se vuelve a CONFIG; desde el HUD de vuelo/interior, a su
    // pantalla de origen (S-160: la pausa ya no aloja los ajustes).
    this.zoomConfigReturn = this.state === CONFIG ? CONFIG
      : this.zoomConfigContext === "interior" ? INTERIOR : PAUSED;
    this.state = ZOOM_CONFIG;
    this.resetControls();
    this.layout();
  }

  /** Modo ajuste de zoom: solo +/- y ACEPTAR responden; el juego se ve. */
  _handleZoomConfig() {
    if (this.tapped(this.btnZoomAccept)) {
      this.state = this.zoomConfigReturn;
      this.resetControls();
      this.layout();
      if (this.state === PAUSED) this.saveRun();
      return;
    }
    if (this.zoomConfigContext === "interior") {
      const s = this.interiorScreen;
      if (this.tapped(s.btnZoomIn)) { s._zoom(1 / 1.25); return; }
      if (this.tapped(s.btnZoomOut)) { s._zoom(1.25); return; }
      return; // nada más responde al toque durante el ajuste
    }
    if (this.tapped(this.btnZoomIn)) { this._zoom(1 / ZOOM_STEP); return; }
    if (this.tapped(this.btnZoomOut)) { this._zoom(ZOOM_STEP); return; }
    // nada más responde al toque durante el ajuste
  }

  /** Toggle de pantalla completa pedido desde PAUSA (Configuraciones). */
  _toggleFullscreenPreferred() {
    try {
      if (typeof window !== "undefined" && typeof window.__toggleFullscreen === "function") {
        // toggleFullscreen es async: el estado real se lee al asentarse la
        // promesa (en el harness la WebView no entra en fullscreen y el
        // botón queda honestamente en OFF).
        Promise.resolve(window.__toggleFullscreen()).then(
          () => { this._syncFullscreenPreferred(); this.layout(); },
          () => { this._syncFullscreenPreferred(); this.layout(); });
        return;
      }
    } catch (e) { /* best-effort */ }
    this.fullscreenPreferred = !this.fullscreenPreferred; // tests/node
    this.layout();
  }

  _syncFullscreenPreferred() {
    try {
      this.fullscreenPreferred = typeof document !== "undefined"
        && Boolean(document.fullscreenElement);
    } catch (e) { /* sin documento */ }
  }

  _handleOver() {
    if (this.tapped(this.btnRetry)) {
      this.startNewCharacter();
    } else if (this.tapped(this.btnOverMenu)) {
      this.state = MENU;
    }
  }

  _updateDying(dt) {
    this.deathTimer += dt;
    this.world.updateDeath(dt);
    if (this.deathTimer >= 2.45) {
      this.state = OVER;
    }
  }

  triggerDeath() {
    this.playSfx("EXPLOSION");
    this.finishRun(true, "hull");
  }

  triggerPilotDeath() {
    this.finishRun(false, "pilot");
  }

  finishRun(shipExploded, cause) {
    this.overCoins = this.world.coinsEarned;
    this.bankCoins();
    this.resetControls();
    if (shipExploded) {
      this.world.ship.part[PART.HULL] = 0;
    }
    this.session.pilot.health = 0;
    this.session.pilot.status = PilotStatus.DEAD
    this.world.markLegacyWreck(this.world.ship);
    if (this.legacySaves != null) {
      this.legacySaves.save(this.session);
    }
    this.clearRun();
    if (shipExploded) {
      this.world.beginDeath();
    } else {
      this.world.pilot.cancel();
      this.world.fx.clear();
      this.world.ship.wrecked = true;
      this.world.shake = 0;
    }
    this.deathTimer = 0;
    this.state = DYING;
    this.logEvent("{\"event\":\"death\",\"cause\":\"" + cause
      + "\",\"coins\":" + this.overCoins
      + ",\"score\":" + Math.round(this.world.score)
      + ",\"wave\":" + this.world.wave
      + ",\"legacyX\":" + this.world.legacyWreckPos.x.toFixed(1)
      + ",\"legacyY\":" + this.world.legacyWreckPos.y.toFixed(1)
      + "}");
  }

  bankCoins() {
    this.upgrades.addCoins(this.world.coinsEarned);
    this.world.coinsEarned = 0;
    this.upgrades.payDebt(this.upgrades.coins());
  }

  // ---------- PULL_IN / PULL_OUT ----------

  startPullIn() {
    this.pullProgress = 0;
    this.pullStart.set(this.world.ship.pos.x, this.world.ship.pos.y);
    this.state = PULL_IN;
    this.resetControls();
    this.layout();
    this.logEvent("{\"event\":\"pull_in\"}");
  }

  _updatePullIn(dt) {
    this.pullProgress = Math.min(1, this.pullProgress + dt * 0.72);
    const t = smoothstep(this.pullProgress);
    this.world.ship.pos.set(
      this.pullStart.x + (this.world.station.dockPoint.x - this.pullStart.x) * t,
      this.pullStart.y + (this.world.station.dockPoint.y - this.pullStart.y) * t);
    const dockHeading = this.world.station.dockHeading();
    this.world.ship.heading = lerpAngle(this.world.ship.heading, dockHeading, dt * 4);
    this.world.ship.dir.set(MathUtils.cosDeg(this.world.ship.heading),
      MathUtils.sinDeg(this.world.ship.heading));
    this.world.ship.vel.setZero();
    this.world.ship.thrusting = false;
    this.world.shake = 0;
    if (this.pullProgress >= 1) {
      // Finaliza con la semántica de DockingSystem para no omitir
      // cancelación de piloto/herramientas ni docking a estación del jugador.
      if (!DockingSystem.dock(this.world)) {
        this.world.ship.docked = true;
        this.world.ship.pos.set(this.world.station.dockPoint.x,
          this.world.station.dockPoint.y);
        this.world.ship.vel.setZero();
        this.world.ship.thrusting = false;
        this.world.ship.laser.stop();
        this.world.ship.tractor.stop();
        this.world.pilot.cancel();
      }
      this.playSfx("DOCK");
      this.state = DOCKED;
      this.resetControls();
      if (this.world.dockedAtPlayer) {
        this.openManagement();
      } else {
        this.enterMothershipInterior();
      }
      this.saveRun();
    }
  }

  startPullOut() {
    this.pullProgress = 0;
    this.pullStart.set(this.world.ship.pos.x, this.world.ship.pos.y);
    const station = this.world.station;
    this.pullTo.set(station.dockPoint.x + station.dockAxis.x * 175,
      station.dockPoint.y + station.dockAxis.y * 175);
    this.world.ship.heading = station.exitHeading();
    this.world.ship.dir.set(MathUtils.cosDeg(this.world.ship.heading),
      MathUtils.sinDeg(this.world.ship.heading));
    this.state = PULL_OUT;
    this.interiorService = false;
    this.resetControls();
    this.layout();
    this.playSfx("DOCK");
    this.saveRun();
    this.logEvent("{\"event\":\"pull_out\"}");
  }

  _updatePullOut(dt) {
    this.pullProgress = Math.min(1, this.pullProgress + dt * 0.72);
    const t = smoothstep(this.pullProgress);
    this.world.ship.pos.set(
      this.pullStart.x + (this.pullTo.x - this.pullStart.x) * t,
      this.pullStart.y + (this.pullTo.y - this.pullStart.y) * t);
    const exitHeading = this.world.station.exitHeading();
    this.world.ship.heading = lerpAngle(this.world.ship.heading, exitHeading, dt * 6);
    this.world.ship.dir.set(MathUtils.cosDeg(this.world.ship.heading),
      MathUtils.sinDeg(this.world.ship.heading));
    this.world.ship.vel.setZero();
    this.world.ship.thrusting = false;
    this.world.shake = 0;
    if (this.pullProgress >= 1) {
      this.world.ship.docked = false;
      this.world.dockedAtPlayer = false;
      this.resetControls();
      this.state = PLAYING;
      this.layout();
      this.saveRun();
      this.logEvent("{\"event\":\"pull_out_done\"}");
    }
  }

  // ---------- PLAYING ----------

  _updatePlaying(dt) {
    // Paridad con MyGame.updatePlaying (MyGame.java:1940-1941): los flags de
    // accesibilidad se leen desde Visuals en el mundo (flash de muerte,
    // temblor, techo alfa); sincronizarlos aquí hace que los toggles de PAUSA
    // surtan efecto en los efectos, no solo en la etiqueta y el guardado.
    Visuals.reduceFlash = this.upgrades.reduceFlash();
    Visuals.reduceMotion = this.upgrades.reduceMotion();
    // Autosave periódico (D-059): acumula también en frames que terminan en
    // return temprano (dock auto, botones), antes de cualquier rama.
    this._autosave(dt);
    // Entrada automática por la boca de atraque
    if (this._isDockAuto()) {
      this.resetControls();
      this.bankCoins();
      if (this.world.dockedAtPlayer) {
        this.enterInterior();
      } else {
        this.enterMothershipInterior();
      }
      this.playSfx("DOCK");
      this.saveRun();
      this.logEvent("{\"event\":\"dock\",\"auto\":true}");
      return;
    }
    // Paridad Java (MyGame.updatePlaying): acercarse a la boca inicia pull-in.
    if (!this.world.ship.docked && this.world.station != null && !this.rescue.active()) {
      const dx = this.world.station.dockPoint.x - this.world.ship.pos.x;
      const dy = this.world.station.dockPoint.y - this.world.ship.pos.y;
      if (dx * dx + dy * dy < 130 * 130) {
        this.startPullIn();
        return;
      }
    }
    // Botones contextuales (ACOPLAR / RESCATE / RECUPERAR / BASE) y pausa.
    // Van ANTES del avance del mundo, como updatePlaying() en el APK:
    // un toque en un botón se lo traga el botón y no dispara misil.
    if (this._canBuildBase() && this.tapped(this.btnBuildBase)) {
      const result = ConstructionService.buildCore(this.session,
        this.world.ship.pos.x, this.world.ship.pos.y);
      if (result.ok) {
        this.world.dockedAtPlayer = true;
        this.world.ship.docked = true;
        this.resetControls();
        this.state = DOCKED;
        this.managementScreen.enter();
        this.layout();
        this.saveRun();
        this.logEvent("{\"event\":\"base_build\",\"sector\":\""
          + this.session.currentSector.id + "\"}");
      } else {
        this.logEvent("{\"event\":\"base_fail\",\"error\":\""
          + result.error + "\"}");
      }
      return;
    }

    if (this.tapped(this.btnMap)) {
      this.resetControls();
      this.mapScreen.enter();
      this.state = MAP;
      this.layout();
      this.logEvent("{\"event\":\"map_open\"}");
      return;
    }

    if (this.upgrades.loadout.hasRadar() && this.tapped(this.btnRadar)) {
      this.resetControls();
      this.radarScreen.enter();
      this.state = RADAR;
      this.layout();
      this.logEvent("{\"event\":\"radar_open\"}");
      return;
    }

    // Atajos de depuración T/Y (MyGame.java:2024-2029): con el flag debug,
    // viajan al sector siguiente/anterior. debugWarp() ya exige ese flag.
    const warp = this.gameInput.debugWarp();
    if (warp != null) {
      this.resetControls();
      this.travelTo(warp === "next"
        ? TravelService.nextSectorId(this.session)
        : TravelService.previousSectorId(this.session));
      return;
    }

    if (this.tapped(this.btnPause)) {
      this.resetControls();
      this.state = PAUSED;
      this.saveRun();
      return;
    }

    // Zoom: ya no se ajusta en la partida (R-001, UPD-020); vive en PAUSA → ZOOM.

    if (this._canRescue() && this.tapped(this.btnRescue)) {
      this.bankCoins();
      if (this.rescue.request(this.world, this.session.pilot)) {
        this.resetControls();
        this.saveRun();
        this.logEvent("{\"event\":\"rescue_request\"}");
      }
      return;
    }

    if (this.rescue.active()) {
      if (this.rescue.update(dt, this.world, this.upgrades, this.session.pilot)) {
        this.saveRun();
        this.logEvent("{\"event\":\"rescue\",\"paid\":" + this.rescue.paid()
          + ",\"cargoLost\":" + this.rescue.lost()
          + ",\"fullPayment\":" + this.rescue.fullPayment()
          + ",\"coins\":" + this.upgrades.coins() + "}");
      }
      this.controlsScratch.reset();
      this.session.update(dt, this.controlsScratch);
      this.hud.throttle = 0;
      this.gameInput.thrustLevel = 0;
      if (this.world.isOver()) {
        this.triggerDeath();
      } else if (!this.session.pilot.alive()) {
        this.triggerPilotDeath();
      }
      return;
    }

    if (this._canRecoverLegacy() && this.tapped(this.btnRecover)) {
      const salvage = this.world.recoverLegacyWreck(this.world.ship.pos);
      if (salvage >= 0) {
        this.world.coinsEarned += salvage;
        this.saveRun();
        this.logEvent("{\"event\":\"legacy_recovered\",\"salvage\":" + salvage + "}");
      }
      return;
    }

    if (this._canDock() && this.tapped(this.btnDock)) {
      if (DockingSystem.canDockPlayer(this.world)) {
        if (DockingSystem.dock(this.world)) {
          this.resetControls();
          this.bankCoins();
          this.state = DOCKED;
          this.openManagement();
          this.layout();
          this.playSfx("DOCK");
          this.saveRun();
          this.logEvent("{\"event\":\"dock\",\"manual\":true,\"player\":true}");
        }
      } else {
        this.startPullIn();
      }
      return;
    }

    this.gameInput.updateJoystick();
    this.gameInput.updateSlider();
    const pilotWasActive = this.world.pilot.active();

    // Cualquier mando manual cancela el piloto automático.
    const keys = this.gameInput.keys();
    const keyTurn = keys.turnLeft || keys.turnRight;
    const keyThrust = keys.thrust;
    const keyFire = keys.fire;
    const sliderHeld = this.gameInput.sliderPointer >= 0 && this.gameInput.thrustLevel > 0.01;
    if (this.gameInput.joyAiming || keyTurn || keyThrust || keyFire || sliderHeld) {
      this.world.pilot.cancel();
      this.world.ship.laser.stop();
    }
    this.worldCam.position.set(this.world.ship.pos.x, this.world.ship.pos.y);
    this.worldCam.update();
    const freeTap = this.gameInput.handleTaps(
      (i) => this._onControl(i),
      (i) => this._worldPoint(i),
      (p) => this._pickTarget(p));
    // Paridad con MyGame.handleTaps(): un toque en espacio libre cancela el
    // piloto automático y para el láser (además de disparar).
    if (freeTap) {
      this.world.pilot.cancel();
      this.world.ship.laser.stop();
    }
    const controls = this.controlsScratch;
    controls.reset();
    controls.turn = (keys.turnLeft ? 1 : 0) - (keys.turnRight ? 1 : 0);
    controls.aiming = this.gameInput.joyAiming;
    controls.aimDeg = this.gameInput.joyAimDeg;
    controls.thrust = this.gameInput.throttle();
    controls.fire = keyFire || freeTap;
    let worldDt = dt;
    if (this.world.hitStop > 0 && !this.upgrades.reduceMotion()) {
      this.world.hitStop = Math.max(0, this.world.hitStop - dt);
      worldDt = dt * 0.06;
    } else if (this.upgrades.reduceMotion()) {
      this.world.hitStop = 0;
    }
    this.session.update(worldDt, controls);

    // El piloto de estacionamiento puede completar el acople por sí mismo.
    if (this.world.ship.docked && this.state === PLAYING) {
      this.resetControls();
      this.bankCoins();
      if (this.world.dockedAtPlayer) {
        this.enterInterior();
      } else {
        this.enterMothershipInterior();
      }
      this.playSfx("DOCK");
      this.saveRun();
      this.logEvent("{\"event\":\"dock\",\"auto\":true}");
      return;
    }
    this._updateAudio(dt);
    if (this.world.pilot.active()) {
      this.hud.throttle = controls.thrust;
    } else if (pilotWasActive && this.gameInput.sliderPointer < 0 && !keyThrust) {
      this.gameInput.thrustLevel = 0;
      this.hud.throttle = 0;
    }


    if (this.world.isOver()) {
      this.triggerDeath();
    } else if (!this.session.pilot.alive()) {
      this.triggerPilotDeath();
    }
  }

  _isDockAuto() {
    // El acople automático ocurre cuando el piloto station coloca la nave en
    // la boca (world.ship.docked pasa a true).
    return this.world.ship.docked && this.state === PLAYING;
  }

  _canRecoverLegacy() {
    if (this.state !== PLAYING || !this.runActive || !this.world.legacyWreck) {
      return false;
    }
    const distance = this.world.legacyDistance(this.world.ship.pos);
    return distance >= 0 && distance <= GameWorld.LEGACY_RECOVERY_RADIUS;
  }

  _canDock() {
    return this.state === PLAYING && this.runActive && DockingSystem.canDock(this.world);
  }

  _canRescue() {
    return this.state === PLAYING && this.runActive && !this.rescue.active()
      && RescueService.canRequest(this.world, this.session.pilot);
  }

  _canBuildBase() {
    return this.state === PLAYING && this.runActive && !this.world.ship.docked
      && ConstructionService.canBuild(this.session,
        this.world.ship.pos.x, this.world.ship.pos.y).ok;
  }

  repairCost(index) {
    const missing = this.world.ship.partMax(index) - this.world.ship.part[index];
    if (missing < 1) return 0;
    return Math.max(5, Math.round(missing * 0.70));
  }

  repairPart(index) {
    const oldMax = this.world.ship.maxFuel;
    this.world.ship.repair(index);
    if (index === PART.TANK) {
      this.world.ship.syncFuel(this.upgrades);
      const gained = this.world.ship.maxFuel - oldMax;
      if (gained > 0) {
        this.world.ship.refuel(gained);
      }
    }
  }

  /**
   * Aplica una mejora recién comprada a la nave viva (paridad MyGame
   * 1256-1278): casco cura lo ganado, depósito regala el nuevo volumen,
   * bodega/láser/tráctor se resincronizan. Sin esto, comprar con la partida
   * activa no tendría efecto hasta la siguiente partida.
   */
  applyUpgradeToRun(index) {
    if (!this.runActive) return;
    const ship = this.world.ship;
    if (index === Upgrades.BLINDAJE) {
      const oldMax = ship.maxHull;
      ship.maxHull = this.upgrades.hull();
      const gained = ship.maxHull - oldMax;
      if (gained > 0) {
        ship.part[PART.HULL] = Math.min(ship.maxHull, ship.part[PART.HULL] + gained);
      }
    } else if (index === Upgrades.DEPOSITO) {
      const oldMax = ship.maxFuel;
      ship.syncFuel(this.upgrades);
      const gained = ship.maxFuel - oldMax;
      if (gained > 0) {
        ship.refuel(gained);
      }
    } else if (index === Upgrades.BODEGA) {
      ship.syncCargo(this.upgrades);
    } else if (index === Upgrades.LASER) {
      ship.syncLaser(this.upgrades);
    } else if (index === Upgrades.TRACTOR) {
      ship.syncTractor(this.upgrades);
    }
    this.saveRun();
  }

  /** SFX por nombre (Sfx del AudioService). */
  playSfx(name) {
    const sfx = Sfx[String(name).toUpperCase()];
    if (sfx != null) this.audio.play(sfx);
  }

  _updateAudio(dt) {
    const audio = this.audio;
    if (audio == null) return;
    const ship = this.world.ship;
    if (this.world.destroyedAsteroids !== this.lastAsteroidDestroyCount) {
      this.lastAsteroidDestroyCount = this.world.destroyedAsteroids;
      audio.playWithVolume(Sfx.EXPLOSION, 0.45 + 0.25 * (this.world.lastDestroyedSize ?? 0));
    }
    const hullFrac = ship.part[PART.HULL] / Math.max(1, ship.maxHull);
    const o2 = this.session.pilot.o2AlertLevel();
    const danger = hullFrac < 0.40 || o2 > 0 || this._canRescue() || this.rescue.active();
    audio.updateMusic(dt, danger);
    if (ship.laser.active && !this.laserWasActive) {
      audio.play(Sfx.LASER);
    }
    this.laserWasActive = ship.laser.active;
    if (this.world.missiles.size > this.lastMissiles) {
      audio.play(Sfx.MISSILE);
    }
    this.lastMissiles = this.world.missiles.size;
    // IMPACT/PICKUP/ALARM por detección de borde, como MyGame 2702-2719.
    // Los nombres van con las CONSTANTES del catálogo (Sfx): _sounds se
    // indexa por su valor ("laser", "impact", …); un string crudo no suena.
    if (this.lastHull <= 0) {
      this.lastHull = ship.part[PART.HULL];
    } else if (ship.part[PART.HULL] < this.lastHull - 0.5) {
      audio.play(Sfx.IMPACT);
      this.lastHull = ship.part[PART.HULL];
    } else {
      this.lastHull = ship.part[PART.HULL];
    }
    const cargoUnits = ship.cargo.totalUnits();
    if (cargoUnits > this.lastCargoUnits) {
      audio.play(Sfx.PICKUP);
    }
    this.lastCargoUnits = cargoUnits;
    const alarm = this.session.pilot.o2AlertLevel() > 0 || this._canRescue();
    if (alarm && !this.alarmWas) {
      audio.play(Sfx.ALARM);
    }
    this.alarmWas = alarm;
    audio.setEngine(ship.thrusting && !ship.docked);
  }

  // --- helpers de puntero del mundo (handleTaps) ---

  _onControl(i) {
    const hud = this.gameInput;
    return hud.pointerInCircle(this.gameInput.joyCx, this.gameInput.joyCy,
        this.gameInput.joyR * 1.45, i)
      || hud.pointerIn(this.gameInput.sliderZone, i)
      || this._tapHit(this.btnPause, i)
      || this._tapHit(this.btnMap, i)
      || (this.upgrades.loadout.hasRadar() && this._tapHit(this.btnRadar, i))
      || (this._canBuildBase() && this._tapHit(this.btnBuildBase, i))
      || (this._canRecoverLegacy() && this._tapHit(this.btnRecover, i))
      || (this._canDock() && this._tapHit(this.btnDock, i))
      || (this._canRescue() && this._tapHit(this.btnRescue, i));
  }

  _tapHit(btn, i) {
    return this.gameInput.pointerIn(btn.bounds, i);
  }

  /** Aplica el factor de zoom del jugador (acercamiento/alejamiento acotado). */
  _zoom(factor) {
    this.userZoom = MathUtils.clamp(this.userZoom * factor, ZOOM_EXTERIOR_MIN, ZOOM_EXTERIOR_MAX);
    this.session.zoomExterior = this.userZoom;
  }

  _worldPoint(i) {
    const rawX = Gdx.input.getX(i);
    const rawY = Gdx.input.getY(i);
    this._worldTouchScratch.set(rawX, rawY);
    this.worldView.unproject(this._worldTouchScratch);
    return this._worldTouchScratch;
  }

  _pickTarget(p) {
    const auto = this.upgrades.hasShipModule(ShipModuleDef.AUTOPILOT);
    const dockModule = this.upgrades.hasShipModule(ShipModuleDef.DOCKING_AUTOPILOT);
    if (!auto && !dockModule) return false;
    const slop = 30 + (this.upgrades.hasShipModule(ShipModuleDef.RADAR) ? 70 : 0);
    const world = this.world;
    if (dockModule
        && world.station.distanceTo(p) - world.station.def.radius < slop) {
      world.pilot.stationTarget(world.station);
      if (this.gameInput.sliderPointer < 0) {
        this.gameInput.thrustLevel = 0;
        this.hud.throttle = 0;
      }
      return true;
    }
    if (auto) {
      // Paridad con Java (MyGame.pickTarget): asteroides y bidones comparten
      // la medición (bidón con -FuelPickup.RADIUS), empate -> asteroide, y un
      // asteroide tocado activa el modo MINE (aparcarse a 180 u y minar solo).
      let rock = null;
      let rockD = slop;
      for (let i = 0; i < world.asteroids.size; i++) {
        const a = world.asteroids.get(i);
        const d = Math.hypot(a.pos.x - p.x, a.pos.y - p.y) - a.radius;
        if (d < rockD) {
          rockD = d;
          rock = a;
        }
      }
      let cell = null;
      let cellD = slop;
      for (let i = 0; i < world.fuel.size; i++) {
        const f = world.fuel.get(i);
        const d = Math.hypot(f.pos.x - p.x, f.pos.y - p.y) - FuelPickup.RADIUS;
        if (d < cellD) {
          cellD = d;
          cell = f;
        }
      }
      if (rock == null && cell == null) return false;
      if (rock != null && (cell == null || rockD <= cellD)) {
        world.pilot.mine(rock);
      } else {
        world.pilot.targetCell(cell);
      }
      // El piloto toma el mando: el acelerador manual no debe reactivarse al terminar.
      if (this.gameInput.sliderPointer < 0) {
        this.gameInput.thrustLevel = 0;
        this.hud.throttle = 0;
      }
      return true;
    }
    return false;
  }

  // ---------- INTERIOR ----------

  enterMothershipInterior() {
    this.interiorScreen.enterMothership();
    this.resetControls();
    this.interiorManagement = false;
    this.state = INTERIOR;
    this.layout();
    this.logEvent("{\"event\":\"interior_enter\",\"kind\":\"MOTHERSHIP\"}");
  }

  enterInterior() {
    this.interiorScreen.enterPlayerStation();
    this.resetControls();
    this.interiorManagement = false;
    this.state = INTERIOR;
    this.layout();
    this.saveRun();
    this.logEvent("{\"event\":\"interior_enter\"}");
  }

  exitInterior() {
    this.session.saveAvatar(this.interiorScreen.avatar, false);
    this.interiorManagement = false;
    this.resetControls();
    if (this.world.station != null && !this.world.dockedAtPlayer) {
      // Salida cinematográfica por la boca de atraque.
      this.startPullOut();
      return;
    }
    DockingSystem.undock(this.world);
    this.state = PLAYING;
    this.layout();
    this.saveRun();
    this.logEvent("{\"event\":\"interior_exit\"}");
  }

  boardShip() {
    if (!this.session.hasShip) return;
    this.interiorScreen.scene = null;
    this.interiorScreen.avatar = null;
    this.interiorManagement = false;
    if (this.world.station != null && !this.world.dockedAtPlayer) {
      this.startPullOut();
      return;
    }
    this.world.ship.docked = false;
    this.world.dockedAtPlayer = false;
    this.resetControls();
    this.state = PLAYING;
    this.layout();
    this.saveRun();
    this.logEvent("{\"event\":\"board_ship\"}");
  }

  leaveMothershipToShip() {
    if (this.session.hasShip) {
      this.boardShip();
    } else {
      this.logEvent("{\"event\":\"need_ship\"}");
    }
  }

  closeInterior() {
    this.interiorScreen.scene = null;
    this.interiorScreen.avatar = null;
    this.interiorManagement = false;
    this.state = PLAYING;
    this.layout();
  }

  openInteriorManagement() {
    this.interiorManagement = true;
    this.managementScreen.enter(true);
    this.layout();
    this.logEvent("{\"event\":\"interior_management_open\"}");
  }

  /** Abre la gestión de estación personal (dockedAtPlayer). */
  openManagement() {
    this.state = DOCKED;
    this.managementScreen.enter();
    this.layout();
  }

  /** Abre la pantalla de estación nodriza. */
  openStation() {
    this.state = DOCKED;
    this.stationScreen.enter();
    this.layout();
  }

  openMothershipService(action) {
    if (!this.session.hasShip || !this.world.ship.docked) {
      this.logEvent("{\"event\":\"service_hint\",\"action\":\"" + action + "\"}");
      return;
    }
    this.interiorService = true;
    this.stationScreen.enter();
    this.state = DOCKED;
    this.layout();
  }

  managementBack() {
    if (this.interiorManagement) {
      this.interiorManagement = false;
      this.state = INTERIOR;
      this.layout();
      return;
    }
    this.undockFromStation();
  }

  undockFromStation() {
    if (this.interiorService) {
      this.interiorService = false;
      this.state = INTERIOR;
      this.layout();
      return;
    }
    if (this.world.station != null && !this.world.dockedAtPlayer) {
      this.startPullOut();
      return;
    }
    this.playSfx("DOCK");
    DockingSystem.undock(this.world);
    this.resetControls();
    this.state = PLAYING;
    this.saveRun();
    this.logEvent("{\"event\":\"undock\"}");
  }

  _updateInterior(dt) {
    if (this.interiorScreen.avatar == null) {
      this.closeInterior();
      return;
    }
    // Como updateInterior() del APK: el joystick se procesa ANTES que el
    // movimiento del avatar (sin esto, knobX/knobY se quedan en 0).
    this.gameInput.updateJoystick();
    const hud = this.hud;
    hud.joyCx = this.gameInput.joyCx;
    hud.joyCy = this.gameInput.joyCy;
    hud.joyR = this.gameInput.joyR;
    hud.knobX = this.gameInput.knobX;
    hud.knobY = this.gameInput.knobY;
    hud.joyAiming = this.gameInput.joyAiming;
    hud.joyPointer = this.gameInput.joyPointer;
    this.interiorScreen.update(dt);
  }

  // ---------- BACK ----------

  handleBack() {
    switch (this.state) {
      case MENU:
        if (this.exitArmed) {
          Gdx.app?.exit?.();
        } else {
          this.exitArmed = true;
          this.exitArmTimer = 0;
        }
        break;
      case PLAYING:
        this.resetControls();
        this.state = PAUSED;
        this.saveRun();
        break;
      case PAUSED:
        this.resumeGame();
        break;
      case CONFIG:
        this.state = PAUSED;
        this.resetControls();
        this.layout();
        break;
      case ZOOM_CONFIG:
        this.state = this.zoomConfigReturn;
        this.resetControls();
        this.layout();
        break;
      case PULL_IN:
      case PULL_OUT:
        break;
      case DOCKED:
        if (this.world.dockedAtPlayer) {
          this.managementBack();
        } else {
          this.undockFromStation();
        }
        break;
      case MARKET: this.closeMarket(); break;
      case MAP: this.closeMap(); break;
      case RADAR: this.closeRadar(); break;
      case LOCAL_MAP: this.closeLocalMap(); break;
      case EQUIPMENT: this.closeEquipment(); break;
      case DEALER: this.closeShipDealer(); break;
      case INTRO:
        this.intro.markSeen(this.upgrades);
        this.enterMothershipInterior();
        break;
      case INTERIOR:
        if (this.interiorManagement) {
          this.managementBack();
        } else if (this.interiorScreen.scene != null
            && this.interiorScreen.scene.kind === "MOTHERSHIP") {
          this.leaveMothershipToShip();
        } else {
          this.exitInterior();
        }
        break;
      case OVER:
        this.state = MENU;
        break;
      default:
        break;
    }
  }

  // ---------- pantallas y su transición ----------

  openMarket() {
    this.marketFromPlayer = false;
    this.marketScreen.enter();
    this.state = MARKET;
    this.layout();
    this.logEvent("{\"event\":\"market_open\"}");
  }

  closeMarket() {
    this.state = DOCKED;
    if (this.marketFromPlayer) {
      this.managementScreen.enter(false);
      this.marketFromPlayer = false;
    } else {
      this.stationScreen.enter();
    }
    this.layout();
  }

  openPlayerMarket() {
    if (this.session.playerStation.tradeMarket() == null) {
      this.logEvent("{\"event\":\"market_unavailable\",\"station\":\"PLATAFORMA\"}");
      return;
    }
    this.marketFromPlayer = true;
    this.marketScreen.enter();
    this.state = MARKET;
    this.layout();
    this.logEvent("{\"event\":\"market_open\",\"station\":\"PLATAFORMA\"}");
  }

  activeMarket() {
    if (this.marketFromPlayer && this.session.playerStation.tradeMarket() != null) {
      return this.session.playerStation.tradeMarket();
    }
    return this.world.station.market;
  }

  marketName() {
    return this.marketFromPlayer ? "PLATAFORMA" : this.world.station.def.name;
  }

  logTrade(trade) {
    if (!trade) return;
    this.playSfx("TRADE");
    const side = trade.bought ? "buy" : "sell";
    const commodity = trade.commodity?.name ?? "?";
    const amount = trade.amount ?? trade.quantity ?? 0;
    this.logEvent("{\"event\":\"trade\",\"side\":\"" + side
      + "\",\"commodity\":\"" + commodity
      + "\",\"amount\":" + amount
      + ",\"unitPrice\":" + Number(trade.unitPrice ?? 0).toFixed(2)
      + ",\"total\":" + Number(trade.total ?? 0).toFixed(2)
      + ",\"credits\":" + this.upgrades.coins() + "}");
  }

  /** Aceptar un contrato de la estación acoplada (paridad Java MyGame.acceptMission). */
  acceptMission(missionId) {
    if (this.state !== DOCKED || this.world.dockedAtPlayer || this.world.station == null) {
      return false;
    }
    if (!this.world.station.missions.accept(missionId)) {
      return false;
    }
    this.playSfx("MODULE");
    this.saveRun();
    this.logEvent("{\"event\":\"mission_accept\",\"id\":\"" + missionId + "\"}");
    return true;
  }

  /** Entregar un contrato activo; devuelve la recompensa o 0 (paridad Java). */
  completeMission(missionId) {
    if (this.state !== DOCKED || this.world.dockedAtPlayer || this.world.station == null) {
      return 0;
    }
    const paid = this.world.station.missions.complete(missionId,
      this.world.ship.cargo, this.upgrades);
    if (paid > 0) {
      this.playSfx("TRADE");
      this.saveRun();
      this.logEvent("{\"event\":\"mission_complete\",\"id\":\"" + missionId
        + "\",\"reward\":" + paid + "}");
    }
    return paid;
  }

  openMap() { this.mapScreen.enter(); this.state = MAP; this.layout(); }
  closeMap() { this.state = DOCKED; this.stationScreen.enter(); this.layout(); }
  openLocalMap() { this.localMapScreen.enter(); this.state = LOCAL_MAP; this.layout(); }
  closeLocalMap() { this.state = MAP; this.layout(); }
  closeRadar() { this.state = DOCKED; this.stationScreen.enter(); this.layout(); }
  openRadar() { this.radarScreen.enter(); this.state = RADAR; this.layout(); }
  openEquipment() { this.equipmentScreen.enter(); this.state = EQUIPMENT; this.layout(); }
  closeEquipment() {
    if (this.world.ship.docked) {
      this.state = DOCKED;
      if (this.world.dockedAtPlayer) {
        this.managementScreen.enter();
      } else {
        this.stationScreen.enter();
      }
    } else if (this.interiorScreen.scene != null) {
      this.state = INTERIOR;
    } else {
      this.state = PLAYING;
    }
    this.layout();
  }
  openShipDealer() { this.dealerScreen.enter(); this.state = DEALER; this.layout(); }
  closeShipDealer() {
    this.logEvent("{\"event\":\"ship_dealer_close\"}");
    if (this.interiorScreen.scene != null) {
      this.interiorManagement = false;
      this.state = INTERIOR;
    } else if (this.world.ship.docked) {
      this.state = DOCKED;
      this.stationScreen.enter();
    } else {
      this.state = PLAYING;
    }
    this.layout();
  }

  // --- gestión de módulos de nave (misma forma que MyGame) ---

  _syncShipModules() {
    if (this.world == null || this.world.ship == null) return;
    this.world.ship.syncLaser(this.upgrades);
    this.world.ship.syncTractor(this.upgrades);
  }

  /** La ranura admite el módulo con la clase de nave actual. */
  slotAccepts(slot, def) {
    return this.upgrades.loadout.canInstall(slot, def, this.upgrades.shipClass());
  }

  /** Compra e instala un módulo en una ranura compatible y guarda la partida. */
  installShipModule(slot, def) {
    if (!this.slotAccepts(slot, def)) {
      return false;
    }
    if (!this.upgrades.installShipModule(slot, def)) {
      return false;
    }
    this._syncShipModules();
    this.saveRun();
    this.logEvent('{"event":"ship_module","action":"install","module":"'
      + def.id + '","slot":' + slot + ',"coins":' + this.upgrades.coins() + '}');
    return true;
  }

  /** Retira un módulo instalado; no reembolsa créditos. */
  removeShipModule(slot) {
    const module = this.upgrades.loadout.module(slot);
    if (!this.upgrades.removeShipModule(slot)) {
      return false;
    }
    this._syncShipModules();
    this.saveRun();
    this.logEvent('{"event":"ship_module","action":"remove","module":"'
      + (module == null ? "" : module) + '","slot":' + slot
      + ',"coins":' + this.upgrades.coins() + '}');
    return true;
  }

  shipModuleSlot(def) { return this.upgrades.loadout.slotOf(def.id); }
  freeShipModuleSlot(def) {
    return this.upgrades.loadout.freeCompatibleSlot(def, this.upgrades.shipClass());
  }

  // ---------- pases de dibujo ----------

  _drawWorld() {
    const world = this.world;
    const time = this.time;
    const shake = world.shake;
    const sx = shake > 0.01 ? MathUtils.sin(time * 73) * shake : 0;
    const sy = shake > 0.01 ? MathUtils.cos(time * 91) * shake * 0.7 : 0;
    const camX = world.ship.pos.x + sx;
    const camY = world.ship.pos.y + sy;
    const dying = this.state === DYING || this.state === OVER;
    this.worldCam.zoom = dying
      ? deathCameraZoom(this.deathTimer, this.upgrades.reduceMotion())
      : MathUtils.clamp(this.userZoom, ZOOM_EXTERIOR_MIN, ZOOM_EXTERIOR_MAX);
    this.worldCam.position.set(camX, camY);
    this.worldCam.update();
    const combined = this.worldCam.combined;

    // Fondo del mundo vivo (paridad MyGame.java:3302-3323, X-1): degradado
    // del cielo y planeta lejano del sector en la pasada base, y nebulosa,
    // estrellas, polvo y cometas en la aditiva. Sin rejilla (el Java no la
    // tiene; se retiro del port al unificar el fondo).
    const ww = this.worldView.getWorldWidth() * this.worldCam.zoom;
    const wh = this.worldView.getWorldHeight() * this.worldCam.zoom;

    // Pasada 1 (formas): degradado del cielo + planeta lejano del sector.
    this.shapes.begin(ShapeType.Filled);
    this.shapes.setProjectionMatrix(combined);
    this.space.gradient(camX, camY, ww, wh);
    if (this.session.currentSector != null) {
      this.space.farPlanet(camX, camY, this.session.currentSector.seed, 1);
    }
    this.shapes.end();

    // Pasada 2 (aditiva): nebulosa, estrellas, polvo y cometas.
    this.batch.begin();
    this.batch.setProjectionMatrix(combined);
    Visuals.additive(this.batch);
    this.space.nebula(camX, camY, ww, wh, 1, 1.15);
    this.space.stars(camX, camY, ww, wh, 1, 1);
    this.space.dust(camX, camY, ww, wh, 1, 1);
    this.space.comets(camX, camY, ww, wh);
    this.batch.end();
    Visuals.normal(this.batch);

    // Pasada 3 (formas): entidades del mundo (encima del cielo aditivo).
    this.shapes.begin(ShapeType.Filled);
    this.shapes.setProjectionMatrix(combined);
    world.draw(this.shapes);
    this.shapes.end();

    // Pasada 4 (aditiva): glow de entidades.
    this.batch.begin();
    this.batch.setProjectionMatrix(combined);
    Visuals.additive(this.batch);
    world.drawGlow(this.batch, this.art);
    this.batch.end();
    Visuals.normal(this.batch);

  }

  _hudCameraCombined(h) {
    return { a: 1, b: 0, c: 0, d: -1, e: 0, f: h };
  }

  _drawHud(w, h) {
    const shapes = this.shapes;
    const batch = this.batch;
    const ui = this.ui;
    const state = this.state;
    const hudCam = this._hudCameraCombined(h);
    shapes.setProjectionMatrix(hudCam);
    batch.setProjectionMatrix(hudCam);

    if (state === MENU) {
      this.overlay.drawMenu(w, h);
      return;
    }
    if (state === DYING) {
      this.overlay.drawDeathFlourish(w, h);
      return;
    }
    if (state === DOCKED) {
      if (this.world.dockedAtPlayer) this.managementScreen.draw(w, h);
      else this.stationScreen.draw(w, h);
      return;
    }
    if (state === MARKET) { this.marketScreen.draw(w, h); return; }
    if (state === MAP) { this.mapScreen.draw(w, h); return; }
    if (state === RADAR) { this.radarScreen.draw(w, h); return; }
    if (state === LOCAL_MAP) { this.localMapScreen.draw(w, h); return; }
    if (state === EQUIPMENT) { this.equipmentScreen.draw(w, h); return; }
    if (state === DEALER) { this.dealerScreen.draw(w, h); return; }
    if (state === INTRO) {
      this.intro.draw(w, h, ui, batch, shapes, this.art, this.time,
        Gdx.graphics.getWidth(), Gdx.graphics.getHeight(),
        Gdx.graphics.getDensity());
      return;
    }
    if (state === ZOOM_CONFIG) {
      // Solo los controles del ajuste (R-001); el juego se dibuja detrás.
      this.overlay.drawZoomConfig(w, h, this.zoomConfigContext);
      return;
    }
    if (state === INTERIOR) {
      // El interior dibuja sus dos pasadas y su HUD; aquí no se pisa.
      return;
    }

    // HUD de partida (PLAYING / PAUSED / CONFIG / OVER / PULL_IN / PULL_OUT)
    this.hud.state = state;
    this.hud.runActive = this.runActive;
    this.hud.time = this.time;
    this.hud.throttle = this.gameInput.throttle();
    this.hud.pause = this.btnPause;
    this.hud.thrust = this.btnThrust;
    this.hud.canDock = this._canDock();
    this.hud.dock = this.btnDock;
    this.hud.canRescue = this._canRescue();
    this.hud.rescue = this.btnRescue;
    this.hud.canRecover = this._canRecoverLegacy();
    this.hud.recover = this.btnRecover;
    this.hud.canOpenMap = state === PLAYING && this.runActive && !this.rescue.active();
    this.hud.map = this.btnMap;
    this.hud.zoomIn = this.btnZoomIn;
    this.hud.zoomOut = this.btnZoomOut;
    this.hud.canOpenRadar = state === PLAYING && this.runActive && !this.rescue.active()
      && this.upgrades.loadout.hasRadar();
    this.hud.radar = this.btnRadar;
    this.hud.canBuildBase = this._canBuildBase();
    this.hud.buildBase = this.btnBuildBase;
    this.hud.rescueActive = this.rescue.active();
    this.hud.rescueSeconds = this.rescue.remaining();
    // Brújula avanzada (paridad MyGame 3382-3386): publicar el objetivo vivo
    // en el HUD; un objetivo cuya entidad ya no existe se limpia solo.
    this.hud.hasNavigation = this.upgrades.loadout.hasNavigation();
    if (this._navTarget != null && !this._navTarget.alive(this.world)) {
      this.clearNavTarget();
    }
    this.hud.navTarget = this.navTarget();
    // Guiado de atraque manual (como el APK): panel ATRAQUE con distancia,
    // velocidad, ángulo, desviación lateral y corredor (UPD-006-T06).
    this.hud.dockGuide = state === PLAYING && !this.world.ship.docked
      && this.world.station != null
      && this.world.station.distanceToDock(this.world.ship.pos) < 620;
    if (this.hud.dockGuide) {
      this.hud.dockDistance = this.world.station.distanceToDock(this.world.ship.pos);
      this.hud.dockLateral = this.world.station.lateralDeviation(
        this.world.ship.pos.x, this.world.ship.pos.y);
      this.hud.dockAngle = this.world.station.headingError(this.world.ship.heading);
      this.hud.dockSpeed = this.world.ship.vel.len();
      this.hud.inDockCorridor = this.world.station.inDockCorridor(this.world.ship.pos);
    }
    this.hud.joyCx = this.gameInput.joyCx;
    this.hud.joyCy = this.gameInput.joyCy;
    this.hud.joyR = this.gameInput.joyR;
    this.hud.knobX = this.gameInput.knobX;
    this.hud.knobY = this.gameInput.knobY;
    this.hud.joyAiming = this.gameInput.joyAiming;
    this.hud.joyPointer = this.gameInput.joyPointer;
    this.playHud.setWorld(this.world);
    this.playHud.draw(w, h);

    if (state === PAUSED) {
      this.overlay.drawPause(w, h);
    } else if (state === CONFIG) {
      this.overlay.drawConfig(w, h);
    } else if (state === OVER) {
      this.overlay.drawOver(w, h);
    }
  }

  draw(w, h) {
    this.renderFrame(Gdx.graphics.getDeltaTime());
  }

  /** Delegación para las pantallas de interior (como playHud.drawJoystickOnly en el APK). */
  drawJoystickOnly(w, h) {
    this.playHud.drawJoystickOnly(w, h);
  }

  // ---------- telemetría ----------

  _telemetry(dt) {
    if (!this.debug) return;
    if (this.state !== this.lastState) {
      this.lastState = this.state;
      this._telemetryLog("state", "\"state\":\"" + this._stateName() + "\"");
    }
    this.telemetryTimer += dt;
    if (this.telemetryTimer < 0.4) return;
    this.telemetryTimer = 0;
    const s = this.session;
    const ship = this.world.ship;
    this._telemetryLog("telemetry",
      "\"state\":\"" + this._stateName() + "\""
      + ",\"score\":" + Math.round(this.world.score)
      + ",\"wave\":" + this.world.wave
      + ",\"docked\":" + (ship.docked ? "true" : "false")
      + ",\"canDock\":" + (this._canDock() ? "true" : "false")
      + ",\"hull\":" + (ship.part[PART.HULL]).toFixed(1)
      + ",\"fuel\":" + ship.fuel.toFixed(1)
      + ",\"o2\":" + s.pilot.oxygen.toFixed(1)
      + ",\"o2Alert\":" + s.pilot.o2AlertLevel()
      + ",\"coins\":" + this.upgrades.coins()
      + ",\"cargoMass\":" + ship.cargo.usedMass().toFixed(1)
      + ",\"fragments\":" + this.world.fragments.size
      + ",\"chunks\":" + this.world.generatedChunks().size
      + ",\"x\":" + ship.pos.x.toFixed(1)
      + ",\"y\":" + ship.pos.y.toFixed(1)
      + ",\"w\":" + Math.round(this.worldWidth)
      + ",\"h\":" + Math.round(this.worldHeight)
      + ",\"pilot\":\"" + s.pilot.status + "\""
      + ",\"hasShip\":" + (s.hasShip ? "true" : "false")
      + ",\"npcs\":" + (this.interiorScreen.scene != null
        ? this.interiorScreen.scene.npcs.length : 0)
      + ",\"interior\":" + (this.state === INTERIOR ? "true" : "false")
      + ",\"compassLabel\":\"" + (this.playHud.compassLabel ? this.playHud.compassLabel() : "")
      + "\"}");
  }

  /** Instala DOCKING_AUTOPILOT gratis en la primera ranura NAV libre (una vez). */
  _grantDockingAutopilot() {
    const def = ShipModuleDef.byId("DOCKING_AUTOPILOT");
    if (def == null) return;
    const loadout = this.upgrades.loadout;
    if (loadout == null) return;
    const cls = this.upgrades.shipClass();
    for (let i = 0; i < loadout.moduleSlots(); i++) {
      const m = loadout.module(i);
      if (m != null && String(m).toLowerCase() === def.id.toLowerCase()) return;
    }
    const slot = loadout.freeCompatibleSlot(def, cls);
    if (slot >= 0 && loadout.module(slot) == null) {
      // D-056: gratis, sin cobrar creditCost.
      loadout.installModule(slot, def.id);
    }
  }

  _telemetryLog(event, payload) {
    this.logEvent("{\"event\":\"" + event + "\"," + payload);
  }

  _stateName() {
    return ["MENU", "PLAYING", "PAUSED", "3", "OVER", "DYING", "DOCKED", "MARKET",
      "MAP", "INTERIOR", "RADAR", "LOCAL_MAP", "EQUIPMENT", "DEALER", "INTRO",
      "PULL_IN", "PULL_OUT", "ZOOM_CONFIG"][this.state] ?? "?";
  }


  /** Compra de nave en el concesionario (flujo completo MyGame). */
  purchaseShip(offer, fuelUnits, extras) {
    const extraCost = (extras ?? []).reduce((s, d) => s + d.creditCost, 0);
    if (this.upgrades.coins() < this.session.purchaseCost(offer, fuelUnits) + extraCost) {
      return false;
    }
    if (!this.session.purchaseShip(offer, fuelUnits)) {
      return false;
    }
    for (const def of extras ?? []) {
      const slot = this.upgrades.loadout.freeCompatibleSlot(def, this.upgrades.shipClass());
      if (slot >= 0) {
        this.upgrades.installShipModule(slot, def);
      }
    }
    // ATRAQUE AUTO por defecto (pedido del usuario): toda compra de nave
    // instala el módulo de atraque automático en la primera ranura NAV libre.
    this._grantDockingAutopilot();
    if (this.starterTest && this.interiorScreen.avatar != null) {
      this.interiorScreen.avatar.roomId = "hangar";
      this.interiorScreen.avatar.x = 150;
      this.interiorScreen.avatar.y = 470;
    }
    this._syncShipModules();
    this.playSfx("TRADE");
    this.saveRun();
    this.logEvent("{\"event\":\"ship_buy\",\"id\":\"" + offer.spec.id
      + "\",\"price\":" + (offer.spec.price + fuelUnits)
      + ",\"fuel\":" + fuelUnits + ",\"coins\":" + this.upgrades.coins() + "}");
    return true;
  }

  /** Nave de servicio de emergencia (deuda 300 CR). */
  grantServiceShip() {
    if (!this.session.grantServiceShip()) {
      return false;
    }
    if (this.starterTest && this.interiorScreen.avatar != null) {
      this.interiorScreen.avatar.roomId = "hangar";
      this.interiorScreen.avatar.x = 150;
      this.interiorScreen.avatar.y = 470;
    }
    this._syncShipModules();
    this.playSfx("TRADE");
    this.saveRun();
    this.logEvent("{\"event\":\"service_ship\"}");
    return true;
  }

  // ================= objetivo de navegación (UPD-006-T16) =================

  navTarget() { return this._navTarget ?? null; }
  setNavTarget(t) { this._navTarget = t ?? null; }
  clearNavTarget() { this._navTarget = null; }
}