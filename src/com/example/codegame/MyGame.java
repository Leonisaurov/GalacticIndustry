package com.example.codegame;

import com.badlogic.gdx.ApplicationListener;
import com.badlogic.gdx.Gdx;
import com.badlogic.gdx.Input;
import com.badlogic.gdx.graphics.Color;
import com.badlogic.gdx.graphics.GL20;
import com.badlogic.gdx.graphics.OrthographicCamera;
import com.badlogic.gdx.graphics.g2d.BitmapFont;
import com.badlogic.gdx.graphics.g2d.GlyphLayout;
import com.badlogic.gdx.graphics.g2d.SpriteBatch;
import com.badlogic.gdx.graphics.glutils.ShapeRenderer;
import com.badlogic.gdx.math.MathUtils;
import com.badlogic.gdx.math.Rectangle;
import com.badlogic.gdx.math.Vector2;
import com.badlogic.gdx.utils.Array;
import com.badlogic.gdx.utils.viewport.ExtendViewport;
import com.badlogic.gdx.utils.viewport.ScreenViewport;

import java.util.Locale;

/** Punto de entrada del juego: gestiona menú, partida, pausa, tienda y fin de partida. */
public class MyGame implements ApplicationListener {

    static final int MENU = 0;
    static final int PLAYING = 1;
    static final int PAUSED = 2;
    static final int OVER = 4;
    static final int DYING = 5;
    static final int DOCKED = 6;
    static final int MARKET = 7;
    static final int MAP = 8;
    static final int INTERIOR = 9;
    static final int RADAR = 10;
    static final int LOCAL_MAP = 11;
    static final int EQUIPMENT = 12;
    static final int DEALER = 13;
    static final int INTRO = 14;
    static final int PULL_IN = 15;
    static final int PULL_OUT = 16;
    /** Configuraciones (paridad web D-058 / UI-01). */
    static final int CONFIG = 17;

    private static final float MIN_W = 480f;
    private static final float MIN_H = 800f;

    private OrthographicCamera worldCam;
    private ExtendViewport worldView;
    private OrthographicCamera hudCam;
    ScreenViewport hudView;
    private ShapeRenderer shapes;
    private SpriteBatch batch;
    private BitmapFont font;
    private GlyphLayout layout;
    private Visuals art;
    /** Primitivas de dibujo de la interfaz. */
    private UiKit ui;
    /** Fondo espacial (degradado, estrellas, nebulosas y planeta). */
    SpaceBackground space;
    /** Objetivo de navegación fijado desde el mapa local o el radar (UPD-006-T09). */
    NavTarget navTarget;

    void setNavTarget(NavTarget target) {
        navTarget = target;
    }

    NavTarget navTarget() {
        return navTarget;
    }

    void clearNavTarget() {
        navTarget = null;
    }

    /** Estado reutilizable que alimenta el HUD de partida. */
    private final HudView hud = new HudView();
    private PlayHud playHud;
    private StationScreen stationScreen;
    private MarketScreen marketScreen;
    private MapScreen mapScreen;
    private RadarScreen radarScreen;
    private LocalMapScreen localMapScreen;
    private EquipmentScreen equipmentScreen;
    private ShipDealerScreen dealerScreen;
    private final IntroSequence intro = new IntroSequence();
    private StationManagementScreen managementScreen;
    /** Origen del mercado abierto: false = nodriza, true = plataforma. */
    private boolean marketFromPlayer;
    private InteriorRenderer interiorRenderer;
    /** Interior activo y avatar con renderizado y entrada del jugador. */
    private InteriorScene interiorScene;
    private Avatar interiorAvatar;
    private final InteriorInput interiorInput = new InteriorInput();
    /** La pantalla de gestión se abrió desde el interior (no desde el acople). */
    private boolean interiorManagement;
    /** Los servicios de la nodriza se abrieron desde el interior. */
    private boolean interiorService;
    private OverlayRenderer overlay;
    /** Composicion de perfil, sector y guardado. */
    GameSession session;
    /** Alias del progreso de la sesion; no crea un segundo estado. */
    Upgrades upgrades;
    /** Alias del sector activo de la sesion. */
    GameWorld world;
    /** Guardado v2 con backup y migracion del formato anterior. */
    private SaveService saves;
    /** Snapshot del último personaje muerto: mundo y nave legado. */
    private SaveService legacySaves;
    /** Punto seguro del modo de desarrollo de recuperación. */
    private SaveService recoverySaves;
    private float recoveryTimer;
    private int characterSerial;
    private final Vector2 touch = new Vector2();
    /** Scratch de entrada reutilizado por fotograma (S-167: sin alloc por frame). */
    private final Controls inputScratch = new Controls();

    private int state = MENU;
    /** Botón Atrás de Android: se atiende en el hilo de render. */
    private volatile boolean backRequested;
    /** Salida confirmada: el primer Atrás en MENU arma, el segundo sale (S-167). */
    boolean exitArmed;
    private float exitArmTimer;
    /** Autosave periódico en juego (S-167, paridad con web D-059: 45 s). */
    private float autosaveTimer;
    private static final float AUTOSAVE_INTERVAL = 45f;
    float time;
    float u = 1f;
    /** Tiempo de la secuencia de explosión antes del diálogo de fin de partida. */
    float deathTimer;
    /** Monedas ganadas en la última partida (se muestran en el diálogo final). */
    int overCoins;
    /** Modo de pruebas: nave inmortal + telemetría JSON en logcat. */
    private final boolean testMode;
    /** Solo para pruebas automatizadas: arranca y destruye la nave nada más empezar. */
    private final boolean debugDeath;
    /** Ralentiza la explosión final para poder capturar varios fotogramas de diseño. */
    private final boolean slowDeath;
    /** Arranca una partida con un objetivo cercano y el piloto activo (prueba de frenada). */
    private final boolean autopilotTest;
    /** Arranca con alas y sistemas dañados para probar la reparación y el dibujo. */
    private final boolean wingTest;
    /** Arranca con O2 bajo, salud dañada y fuga para probar el HUD de supervivencia. */
    private final boolean survivalTest;
    /** Arranca con el piloto incapacitado para probar la muerte por asfixia. */
    private final boolean pilotDeathTest;
    /** Modo de desarrollo: recupera el último punto seguro tras la muerte. */
    final boolean recoveryTest;
    /** Arranca con la bodega llena para revisar masa/HUD. */
    private final boolean cargoTest;
    /** Arranca con una roca cercana y el piloto en modo MINE. */
    private final boolean miningTest;
    /** Arranca con fragmentos cercanos para probar el rayo tractor. */
    private final boolean tractorTest;
    /** Arranca junto a la nave nodriza para revisar su escala y zona segura. */
    private final boolean stationTest;
    /** Arranca lejos con Autopilot.STATION para probar aproximación y acople. */
    private final boolean dockingTest;
    /** Arranca acoplado con carga y daños para probar los servicios de estación. */
    private final boolean stationServiceTest;
    /** Arranca sin combustible y con carga para probar el rescate. */
    private final boolean rescueTest;
    /** Arranca en el mercado para probar compraventa. */
    private final boolean marketTest;
    /** Arranca junto al borde del sector para revisar límites y borde. */
    private final boolean boundsTest;
    /** Arranca con motor warp para probar viaje y regreso. */
    private final boolean warpTest;
    /** Arranca con creditos/materiales y espacio para construir la base. */
    private final boolean baseTest;
    /** Arranca con base y módulos ya construidos para probar servicios. */
    private final boolean moduleTest;
    /** Arranca dentro del interior con el avatar. */
    private final boolean interiorTest;
    /** Arranca dentro del interior junto a un módulo interactuable. */
    private final boolean interiorMgmtTest;
    /** Cualquier modo de prueba activa la telemetría estructurada. */
    private final boolean debugMode;
    /** Arranque de prueba del flujo a pie en la nodriza. */
    private boolean starterTest;
    /** Arranques de prueba de la etapa fisica (UPD-006-T02..T06). */
    private boolean collisionTest;
    private boolean fieldTest;
    /** Progreso de la animacion de succion/expulsion de la boca de atraque. */
    private float pullProgress;
    private final Vector2 pullStart = new Vector2();
    private final Vector2 pullTo = new Vector2();
    private boolean manualDockTest;
    private boolean navTest;
    /** Arranca lejos de la nodriza para probar el acelerador sin auto-acople. */
    private boolean thrustTest;
    private boolean compassTest;
    private boolean brokeTest;
    private boolean reduceFlashTest;
    private boolean reduceMotionTest;
    /** Zoom de cámara persistido (paridad web v3 / SAVE-02). */
    private float userZoomExterior = 1f;
    private float userZoomInterior = 1f;
    private float telemetryTimer;
    private int lastState = -1;
    private static final String TAG = "AsteroidsTelemetry";


    Button btnPlay, btnResume, btnMenu, btnRetry, btnOverMenu, btnMute, btnMusic,
            btnReduceFlash, btnReduceMotion, btnConfig, btnConfigBack,
            btnExportSave, btnImportSave, btnFullscreen, btnZoomOut, btnZoomIn,
            btnZoomOutInterior, btnZoomInInterior;
    /** Barra de aceleración: su rectángulo es btnThrust.bounds. */
    private Button btnThrust, btnPause;
    /** Recuperar la nave del personaje anterior cuando se está cerca. */
    private Button btnRecover;
    /** Acoplar a la nodriza y despegar de ella. */
    Button btnDock, btnUndock;
    /** Rescate por falta de combustible. */
    Button btnRescue;
    /** Abrir el mapa de sectores. */
    Button btnMap;
    /** Abrir el radar circular (módulo RADAR). */
    Button btnRadar;
    /** Construir la plataforma personal en la posición actual. */
    Button btnBuildBase;
    /** Acción contextual del interior (abrir módulo o salir). */
    Button btnInteriorAction;
    /** Zonas invisibles solo para pruebas de warp. */
    private Button btnWarpDebug, btnWarpBackDebug;
    private final RescueService rescue = new RescueService();
    /** Audio local; se crea al inicializar Gdx. */
    private AudioService audio;
    private boolean laserWasActive;
    private int lastMissiles;
    private float lastHull;
    private int lastCargoUnits;
    private boolean alarmWas;

    // Joystick (izquierda) y barra de aceleración (derecha), en coordenadas de pantalla.
    private float joyCx, joyCy, joyR;
    private final Rectangle joyZone = new Rectangle();
    private final Rectangle sliderZone = new Rectangle();
    private int joyPointer = -1;
    private int sliderPointer = -1;
    private float knobX, knobY;
    private boolean joyAiming;
    private float joyAimDeg;
    private float thrustLevel;
    private float throttle;
    private final boolean[] wasDown = new boolean[5];
    /** Hay una partida empezada (guardada o en curso) que se puede reanudar. */
    boolean runActive;

    public MyGame() {
        this(false, false, false, false, false);
    }

    /** Activa el arranque de prueba del flujo inicial sin nave. */
    public void enableStarterTest() {
        starterTest = true;
    }

    /** Coloca la nave contra el casco fuera del corredor (T03). */
    public void enableCollisionTest() {
        collisionTest = true;
    }

    /** Inyecta un asteroide dentro del campo de contención (T04/T05). */
    public void enableFieldTest() {
        fieldTest = true;
    }

    /** Coloca la nave en la boca para el acople manual (T06). */
    public void enableManualDockTest() {
        manualDockTest = true;
    }

    /** Instala radar y navegación y deja un asteroide cercano (T09/T10/T43). */
    public void enableNavTest() {
        navTest = true;
    }

    /** Arranca la nave lejos de la nodriza para probar el acelerador sin auto-acople. */
    public void enableThrustTest() {
        thrustTest = true;
    }

    /** Coloca la nodriza detrás para probar la brújula básica (T08). */
    public void enableCompassTest() {
        compassTest = true;
    }

    /** Sin nave ni saldo para probar la nave de servicio (T31). */
    public void enableBrokeTest() {
        brokeTest = true;
    }

    public MyGame(boolean testMode, boolean debugDeath, boolean slowDeath) {
        this(testMode, debugDeath, slowDeath, false, false);
    }

    public MyGame(boolean testMode, boolean debugDeath, boolean slowDeath, boolean autopilotTest) {
        this(testMode, debugDeath, slowDeath, autopilotTest, false);
    }

    /**
     * @param testMode      nave inmortal y telemetría JSON para automatización.
     * @param debugDeath    arranca en partida y destruye la nave para probar la explosión.
     * @param slowDeath     ralentiza la explosión para capturar fotogramas de diseño.
     * @param autopilotTest arranca con un meteorito cercano y el piloto automático activo.
     * @param wingTest      arranca con un ala y varios sistemas dañados.
     */
    public MyGame(boolean testMode, boolean debugDeath, boolean slowDeath,
                  boolean autopilotTest, boolean wingTest) {
        this(testMode, debugDeath, slowDeath, autopilotTest, wingTest, false, false);
    }

    public MyGame(boolean testMode, boolean debugDeath, boolean slowDeath,
                  boolean autopilotTest, boolean wingTest, boolean survivalTest) {
        this(testMode, debugDeath, slowDeath, autopilotTest, wingTest, survivalTest, false);
    }

    /**
     * @param survivalTest   arranca con O2 bajo, salud dañada y fuga visible.
     * @param pilotDeathTest arranca con el piloto incapacitado para probar la muerte.
     */
    public MyGame(boolean testMode, boolean debugDeath, boolean slowDeath,
                  boolean autopilotTest, boolean wingTest, boolean survivalTest,
                  boolean pilotDeathTest) {
        this(testMode, debugDeath, slowDeath, autopilotTest, wingTest, survivalTest,
                pilotDeathTest, false);
    }

    /**
     * @param survivalTest   arranca con O2 bajo, salud dañada y fuga visible.
     * @param pilotDeathTest arranca con el piloto incapacitado para probar la muerte.
     * @param recoveryTest   modo de desarrollo: recupera el último punto seguro.
     */
    public MyGame(boolean testMode, boolean debugDeath, boolean slowDeath,
                  boolean autopilotTest, boolean wingTest, boolean survivalTest,
                  boolean pilotDeathTest, boolean recoveryTest) {
        this(testMode, debugDeath, slowDeath, autopilotTest, wingTest, survivalTest,
                pilotDeathTest, recoveryTest, false);
    }

    /**
     * @param cargoTest arranca con la bodega llena para revisar masa y HUD.
     */
    public MyGame(boolean testMode, boolean debugDeath, boolean slowDeath,
                  boolean autopilotTest, boolean wingTest, boolean survivalTest,
                  boolean pilotDeathTest, boolean recoveryTest, boolean cargoTest) {
        this(testMode, debugDeath, slowDeath, autopilotTest, wingTest, survivalTest,
                pilotDeathTest, recoveryTest, cargoTest, false);
    }

    /**
     * @param miningTest arranca con una roca cercana y el piloto en modo MINE.
     */
    public MyGame(boolean testMode, boolean debugDeath, boolean slowDeath,
                  boolean autopilotTest, boolean wingTest, boolean survivalTest,
                  boolean pilotDeathTest, boolean recoveryTest, boolean cargoTest,
                  boolean miningTest) {
        this(testMode, debugDeath, slowDeath, autopilotTest, wingTest, survivalTest,
                pilotDeathTest, recoveryTest, cargoTest, miningTest, false);
    }

    /**
     * @param tractorTest arranca con fragmentos cercanos para probar el tractor.
     */
    public MyGame(boolean testMode, boolean debugDeath, boolean slowDeath,
                  boolean autopilotTest, boolean wingTest, boolean survivalTest,
                  boolean pilotDeathTest, boolean recoveryTest, boolean cargoTest,
                  boolean miningTest, boolean tractorTest) {
        this(testMode, debugDeath, slowDeath, autopilotTest, wingTest, survivalTest,
                pilotDeathTest, recoveryTest, cargoTest, miningTest, tractorTest, false);
    }

    /**
     * @param stationTest arranca junto a la nave nodriza para revisar su escala.
     */
    public MyGame(boolean testMode, boolean debugDeath, boolean slowDeath,
                  boolean autopilotTest, boolean wingTest, boolean survivalTest,
                  boolean pilotDeathTest, boolean recoveryTest, boolean cargoTest,
                  boolean miningTest, boolean tractorTest, boolean stationTest) {
        this(testMode, debugDeath, slowDeath, autopilotTest, wingTest, survivalTest,
                pilotDeathTest, recoveryTest, cargoTest, miningTest, tractorTest,
                stationTest, false);
    }

    /**
     * @param dockingTest arranca lejos con Autopilot.STATION para probar el acople.
     */
    public MyGame(boolean testMode, boolean debugDeath, boolean slowDeath,
                  boolean autopilotTest, boolean wingTest, boolean survivalTest,
                  boolean pilotDeathTest, boolean recoveryTest, boolean cargoTest,
                  boolean miningTest, boolean tractorTest, boolean stationTest,
                  boolean dockingTest) {
        this(testMode, debugDeath, slowDeath, autopilotTest, wingTest, survivalTest,
                pilotDeathTest, recoveryTest, cargoTest, miningTest, tractorTest,
                stationTest, dockingTest, false);
    }

    /**
     * @param stationServiceTest arranca acoplado con carga y daños.
     */
    public MyGame(boolean testMode, boolean debugDeath, boolean slowDeath,
                  boolean autopilotTest, boolean wingTest, boolean survivalTest,
                  boolean pilotDeathTest, boolean recoveryTest, boolean cargoTest,
                  boolean miningTest, boolean tractorTest, boolean stationTest,
                  boolean dockingTest, boolean stationServiceTest) {
        this(testMode, debugDeath, slowDeath, autopilotTest, wingTest, survivalTest,
                pilotDeathTest, recoveryTest, cargoTest, miningTest, tractorTest,
                stationTest, dockingTest, stationServiceTest, false);
    }

    /**
     * @param rescueTest arranca sin combustible y con carga para probar el rescate.
     */
    public MyGame(boolean testMode, boolean debugDeath, boolean slowDeath,
                  boolean autopilotTest, boolean wingTest, boolean survivalTest,
                  boolean pilotDeathTest, boolean recoveryTest, boolean cargoTest,
                  boolean miningTest, boolean tractorTest, boolean stationTest,
                  boolean dockingTest, boolean stationServiceTest, boolean rescueTest) {
        this(testMode, debugDeath, slowDeath, autopilotTest, wingTest, survivalTest,
                pilotDeathTest, recoveryTest, cargoTest, miningTest, tractorTest,
                stationTest, dockingTest, stationServiceTest, rescueTest, false);
    }

    /**
     * @param marketTest arranca en el mercado para probar compraventa.
     */
    public MyGame(boolean testMode, boolean debugDeath, boolean slowDeath,
                  boolean autopilotTest, boolean wingTest, boolean survivalTest,
                  boolean pilotDeathTest, boolean recoveryTest, boolean cargoTest,
                  boolean miningTest, boolean tractorTest, boolean stationTest,
                  boolean dockingTest, boolean stationServiceTest, boolean rescueTest,
                  boolean marketTest) {
        this(testMode, debugDeath, slowDeath, autopilotTest, wingTest, survivalTest,
                pilotDeathTest, recoveryTest, cargoTest, miningTest, tractorTest,
                stationTest, dockingTest, stationServiceTest, rescueTest,
                marketTest, false);
    }

    /**
     * @param boundsTest arranca junto al borde del sector para probar límites.
     */
    public MyGame(boolean testMode, boolean debugDeath, boolean slowDeath,
                  boolean autopilotTest, boolean wingTest, boolean survivalTest,
                  boolean pilotDeathTest, boolean recoveryTest, boolean cargoTest,
                  boolean miningTest, boolean tractorTest, boolean stationTest,
                  boolean dockingTest, boolean stationServiceTest, boolean rescueTest,
                  boolean marketTest, boolean boundsTest) {
        this(testMode, debugDeath, slowDeath, autopilotTest, wingTest, survivalTest,
                pilotDeathTest, recoveryTest, cargoTest, miningTest, tractorTest,
                stationTest, dockingTest, stationServiceTest, rescueTest,
                marketTest, boundsTest, false);
    }

    /**
     * @param warpTest arranca con motor warp para probar viaje y regreso.
     */
    public MyGame(boolean testMode, boolean debugDeath, boolean slowDeath,
                  boolean autopilotTest, boolean wingTest, boolean survivalTest,
                  boolean pilotDeathTest, boolean recoveryTest, boolean cargoTest,
                  boolean miningTest, boolean tractorTest, boolean stationTest,
                  boolean dockingTest, boolean stationServiceTest, boolean rescueTest,
                  boolean marketTest, boolean boundsTest, boolean warpTest) {
        this(testMode, debugDeath, slowDeath, autopilotTest, wingTest, survivalTest,
                pilotDeathTest, recoveryTest, cargoTest, miningTest, tractorTest,
                stationTest, dockingTest, stationServiceTest, rescueTest,
                marketTest, boundsTest, warpTest, false);
    }

    /**
     * @param baseTest arranca con creditos/materiales para construir la base.
     */
    public MyGame(boolean testMode, boolean debugDeath, boolean slowDeath,
                  boolean autopilotTest, boolean wingTest, boolean survivalTest,
                  boolean pilotDeathTest, boolean recoveryTest, boolean cargoTest,
                  boolean miningTest, boolean tractorTest, boolean stationTest,
                  boolean dockingTest, boolean stationServiceTest, boolean rescueTest,
                  boolean marketTest, boolean boundsTest, boolean warpTest,
                  boolean baseTest) {
        this(testMode, debugDeath, slowDeath, autopilotTest, wingTest, survivalTest,
                pilotDeathTest, recoveryTest, cargoTest, miningTest, tractorTest,
                stationTest, dockingTest, stationServiceTest, rescueTest,
                marketTest, boundsTest, warpTest, baseTest, false);
    }

    /**
     * @param moduleTest arranca con base y módulos ya construidos.
     */
    public MyGame(boolean testMode, boolean debugDeath, boolean slowDeath,
                  boolean autopilotTest, boolean wingTest, boolean survivalTest,
                  boolean pilotDeathTest, boolean recoveryTest, boolean cargoTest,
                  boolean miningTest, boolean tractorTest, boolean stationTest,
                  boolean dockingTest, boolean stationServiceTest, boolean rescueTest,
                  boolean marketTest, boolean boundsTest, boolean warpTest,
                  boolean baseTest, boolean moduleTest) {
        this(testMode, debugDeath, slowDeath, autopilotTest, wingTest, survivalTest,
                pilotDeathTest, recoveryTest, cargoTest, miningTest, tractorTest,
                stationTest, dockingTest, stationServiceTest, rescueTest,
                marketTest, boundsTest, warpTest, baseTest, moduleTest, false);
    }

    /**
     * @param interiorTest arranca dentro del interior con el avatar.
     */
    public MyGame(boolean testMode, boolean debugDeath, boolean slowDeath,
                  boolean autopilotTest, boolean wingTest, boolean survivalTest,
                  boolean pilotDeathTest, boolean recoveryTest, boolean cargoTest,
                  boolean miningTest, boolean tractorTest, boolean stationTest,
                  boolean dockingTest, boolean stationServiceTest, boolean rescueTest,
                  boolean marketTest, boolean boundsTest, boolean warpTest,
                  boolean baseTest, boolean moduleTest, boolean interiorTest) {
        this(testMode, debugDeath, slowDeath, autopilotTest, wingTest, survivalTest,
                pilotDeathTest, recoveryTest, cargoTest, miningTest, tractorTest,
                stationTest, dockingTest, stationServiceTest, rescueTest,
                marketTest, boundsTest, warpTest, baseTest, moduleTest,
                interiorTest, false);
    }

    /**
     * @param interiorMgmtTest arranca junto a un modulo interactuable.
     */
    public MyGame(boolean testMode, boolean debugDeath, boolean slowDeath,
                  boolean autopilotTest, boolean wingTest, boolean survivalTest,
                  boolean pilotDeathTest, boolean recoveryTest, boolean cargoTest,
                  boolean miningTest, boolean tractorTest, boolean stationTest,
                  boolean dockingTest, boolean stationServiceTest, boolean rescueTest,
                  boolean marketTest, boolean boundsTest, boolean warpTest,
                  boolean baseTest, boolean moduleTest, boolean interiorTest,
                  boolean interiorMgmtTest) {
        this.testMode = testMode;
        this.debugDeath = debugDeath;
        this.slowDeath = slowDeath;
        this.autopilotTest = autopilotTest;
        this.wingTest = wingTest;
        this.survivalTest = survivalTest;
        this.pilotDeathTest = pilotDeathTest;
        this.recoveryTest = recoveryTest;
        this.cargoTest = cargoTest;
        this.miningTest = miningTest;
        this.tractorTest = tractorTest;
        this.stationTest = stationTest;
        this.dockingTest = dockingTest;
        this.stationServiceTest = stationServiceTest;
        this.rescueTest = rescueTest;
        this.marketTest = marketTest;
        this.boundsTest = boundsTest;
        this.warpTest = warpTest;
        this.baseTest = baseTest;
        this.moduleTest = moduleTest;
        this.interiorTest = interiorTest;
        this.interiorMgmtTest = interiorMgmtTest;
        this.debugMode = testMode || debugDeath || slowDeath || autopilotTest
                || wingTest || survivalTest || pilotDeathTest || recoveryTest
                || cargoTest || miningTest || tractorTest || stationTest
                || dockingTest || stationServiceTest || rescueTest || marketTest
                || boundsTest || warpTest || baseTest || moduleTest
                || interiorTest || interiorMgmtTest;
    }

    @Override
    public void create() {
        worldCam = new OrthographicCamera();
        worldView = new ExtendViewport(MIN_W, MIN_H, worldCam);
        hudCam = new OrthographicCamera();
        hudView = new ScreenViewport(hudCam);
        shapes = new ShapeRenderer();
        batch = new SpriteBatch();
        art = new Visuals();
        art.create();
        // La fuente por defecto de gdx vive en el classpath del jar, y apkc no
        // empaqueta recursos de jars: se copia a assets/fonts y se carga de ahí.
        font = new BitmapFont(Gdx.files.internal("fonts/lsans-15.fnt"));
        // La fuente trae un espacio muy estrecho; se ensancha un poco para que las
        // frases cortas del HUD no se lean pegadas.
        font.getData().spaceXadvance = 7f;
        layout = new GlyphLayout();
        ui = new UiKit(batch, shapes, font, layout);
        ui.pressed = this::held;
        space = new SpaceBackground(batch, shapes, art);
        session = new GameSession();
        upgrades = session.upgrades();
        if (reduceFlashTest) {
            upgrades.setReduceFlash(true);
        }
        if (reduceMotionTest) {
            upgrades.setReduceMotion(true);
        }
        world = session.sector;
        refreshSkyEnvironment();
        audio = new AudioService(upgrades);
        playHud = new PlayHud(ui, world, session, upgrades, batch, shapes, art, hud);
        stationScreen = new StationScreen(this, ui, batch, shapes, space);
        marketScreen = new MarketScreen(this, ui, batch, shapes, space);
        mapScreen = new MapScreen(this, ui, batch, shapes, space);
        radarScreen = new RadarScreen(this, ui, batch, shapes, space);
        localMapScreen = new LocalMapScreen(this, ui, batch, shapes, space);
        equipmentScreen = new EquipmentScreen(this, ui, batch, shapes);
        dealerScreen = new ShipDealerScreen(this, ui, batch, shapes);
        managementScreen = new StationManagementScreen(this, ui, batch, shapes, space);
        interiorRenderer = new InteriorRenderer(shapes, batch, font);
        overlay = new OverlayRenderer(this, ui, batch, shapes, art);
        world.immortal = testMode;
        saves = new SaveService(
                new SaveService.FileStorage(Gdx.files.local("save").file()), upgrades);
        legacySaves = new SaveService(
                new SaveService.FileStorage(Gdx.files.local("save").file()), upgrades,
                SaveService.LEGACY_SLOT);
        recoverySaves = new SaveService(
                new SaveService.FileStorage(Gdx.files.local("save").file()), upgrades,
                SaveService.RECOVERY_SLOT);
        loadRun();
        resize(Gdx.graphics.getWidth(), Gdx.graphics.getHeight());
        if (debugDeath) {
            session.startRun();
            runActive = true;
            state = PLAYING;
            if (recoveryTest) {
                saveRecoveryPoint();
            }
            world.coinsEarned = 7;
            triggerDeath();
        } else if (autopilotTest) {
            session.startRun();
            upgrades.loadout().installModule(0, ShipModuleDef.AUTOPILOT.id);
            upgrades.loadout().installModule(1, ShipModuleDef.RADAR.id);
            runActive = true;
            state = PLAYING;
            world.asteroids.clear();
            world.fuel.clear();
            world.ship.heading = 0f;
            world.ship.vel.set(160f, 0f);
            Asteroid target = new Asteroid(420f, 0f, Asteroid.SMALL);
            target.vel.set(0f, 0f);
            world.asteroids.add(target);
            world.pilot.target(target);
            // Acelerador manual residual: el piloto debe limpiarlo al terminar.
            thrustLevel = 0.5f;
            throttle = 0.5f;
        } else if (wingTest) {
            session.startRun();
            runActive = true;
            state = PLAYING;
            world.asteroids.clear();
            world.fuel.clear();
            world.ship.heading = 0f;
            world.ship.part[Ship.WING_RIGHT] = 0f;
            world.ship.part[Ship.WING_LEFT] = 85f;
            world.ship.part[Ship.ENGINE] = 55f;
            world.ship.part[Ship.TANK] = 45f;
            world.ship.part[Ship.CANNON] = 70f;
            world.ship.lastDamaged = Ship.WING_RIGHT;
            world.ship.damageFlash = 2f;
            world.coinsEarned = 200;
        } else if (survivalTest) {
            session.startRun();
            runActive = true;
            state = PLAYING;
            world.asteroids.clear();
            world.fuel.clear();
            world.ship.part[Ship.HULL] = world.ship.maxHull * 0.5f;
            session.pilot.oxygen = 24f;
            session.pilot.health = 70f;
            session.lifeSupport.breach = true;
            session.lifeSupport.updateLeak(world.ship);
        } else if (pilotDeathTest) {
            session.startRun();
            runActive = true;
            state = PLAYING;
            if (recoveryTest) {
                saveRecoveryPoint();
            }
            world.asteroids.clear();
            world.fuel.clear();
            session.pilot.oxygen = 0f;
            session.pilot.health = 0f;
            session.pilot.oxygenGrace = 0f;
            session.pilot.status = Pilot.Status.INCAPACITATED;
        } else if (cargoTest) {
            session.startRun();
            runActive = true;
            state = PLAYING;
            world.asteroids.clear();
            world.fuel.clear();
            world.ship.cargo().addExact(Commodity.SILICATO, 100);
        } else if (miningTest) {
            session.startRun();
            runActive = true;
            state = PLAYING;
            world.asteroids.clear();
            world.fuel.clear();
            Asteroid target = new Asteroid(200f, 0f, Asteroid.MEDIUM,
                    AsteroidType.C, 15, 15, 555L);
            target.vel.set(0f, 0f);
            world.asteroids.add(target);
            world.pilot.mine(target);
        } else if (tractorTest) {
            session.startRun();
            runActive = true;
            state = PLAYING;
            world.asteroids.clear();
            world.fuel.clear();
            world.fragments.add(new OreFragment(95f, 0f, Commodity.HIELO, 4, 0f, 0f));
            world.fragments.add(new OreFragment(-85f, 40f, Commodity.SILICATO, 4, 0f, 0f));
            world.fragments.add(new OreFragment(40f, -95f, Commodity.HIERRO, 4, 0f, 0f));
        } else if (stationTest) {
            session.startRun();
            runActive = true;
            state = PLAYING;
            world.asteroids.clear();
            world.fuel.clear();
            // Fuera del radio de succión de la boca (130u); sobre el eje de
            // entrada para seguir midiendo corredor y desviación lateral.
            world.ship.pos.set(world.station.pos.x, world.station.pos.y - 480f);
            world.ship.heading = 90f;
            world.ship.dir.set(0f, 1f);
        } else if (dockingTest) {
            session.startRun();
            runActive = true;
            state = PLAYING;
            world.asteroids.clear();
            world.fuel.clear();
            world.ship.pos.set(world.station.pos.x, world.station.pos.y - 900f);
            world.ship.heading = 90f;
            world.ship.dir.set(0f, 1f);
            world.pilot.station(world.station);
        } else if (stationServiceTest) {
            session.startRun();
            runActive = true;
            world.asteroids.clear();
            world.fuel.clear();
            world.ship.pos.set(world.station.pos.x, world.station.pos.y - 220f);
            world.ship.vel.set(0f, 0f);
            world.ship.docked = true;
            world.ship.part[Ship.HULL] = 50f;
            world.ship.part[Ship.WING_RIGHT] = 0f;
            world.ship.fuel = 40f;
            world.ship.cargo().addExact(Commodity.SILICATO, 100);
            session.pilot.oxygen = 40f;
            upgrades.setCoins(200);
            state = DOCKED;
            stationScreen.enter();
        } else if (rescueTest) {
            session.startRun();
            runActive = true;
            state = PLAYING;
            world.asteroids.clear();
            world.fuel.clear();
            world.ship.pos.set(0f, -520f);
            world.ship.vel.set(0f, 0f);
            world.ship.fuel = 0f;
            world.ship.cargo().addExact(Commodity.SILICATO, 100);
            upgrades.setCoins(200);
        } else if (marketTest) {
            session.startRun();
            runActive = true;
            world.asteroids.clear();
            world.fuel.clear();
            world.ship.pos.set(world.station.pos.x, world.station.pos.y - 220f);
            world.ship.vel.set(0f, 0f);
            world.ship.docked = true;
            world.ship.cargo().addExact(Commodity.HIERRO, 50);
            upgrades.setCoins(500);
            state = MARKET;
            marketScreen.enter();
        } else if (boundsTest) {
            session.startRun();
            runActive = true;
            state = PLAYING;
            world.asteroids.clear();
            world.fuel.clear();
            world.ship.pos.set(0f, world.halfHeight() - 140f);
            world.ship.vel.set(0f, 0f);
            world.ship.heading = 90f;
            world.ship.dir.set(0f, 1f);
        } else if (warpTest) {
            session.startRun();
            runActive = true;
            state = PLAYING;
            world.asteroids.clear();
            world.fuel.clear();
            world.ship.pos.set(0f, -220f);
            world.ship.vel.set(0f, 0f);
            upgrades.addCoins(1000);
            upgrades.buy(Upgrades.MOTOR);
            world.ship.fuel = world.ship.maxFuel;
            world.ship.capacitor.reset();
        } else if (baseTest) {
            session.startRun();
            session.playerStation.restore(false, 0f, 0f, null);
            runActive = true;
            state = PLAYING;
            world.asteroids.clear();
            world.fuel.clear();
            world.ship.pos.set(-1500f, 0f);
            world.ship.vel.set(0f, 0f);
            upgrades.setCoins(1000);
            world.ship.cargo().addExact(Commodity.HIERRO, 30);
            world.ship.cargo().addExact(Commodity.COBRE, 15);
            world.ship.cargo().addExact(Commodity.SILICATO, 25);
        } else if (moduleTest) {
            session.startRun();
            session.playerStation.restore(false, 0f, 0f, null);
            runActive = true;
            state = PLAYING;
            world.asteroids.clear();
            world.fuel.clear();
            world.ship.pos.set(-1500f, 0f);
            world.ship.vel.set(0f, 0f);
            world.ship.cargo().setCapacity(300f);
            upgrades.setCoins(1000);
            world.ship.cargo().addExact(Commodity.HIERRO, 30);
            world.ship.cargo().addExact(Commodity.COBRE, 15);
            world.ship.cargo().addExact(Commodity.SILICATO, 25);
            ConstructionService.buildCore(session, -1500f, 0f);
            upgrades.setCoins(2000);
            world.ship.cargo().addExact(Commodity.HIERRO, 40);
            world.ship.cargo().addExact(Commodity.COBRE, 20);
            world.ship.cargo().addExact(Commodity.SILICATO, 30);
            session.playerStation.build(0, ModuleDef.STORAGE, upgrades,
                    world.ship.cargo());
            session.playerStation.build(1, ModuleDef.REPAIR, upgrades,
                    world.ship.cargo());
        } else if (interiorTest || interiorMgmtTest) {
            session.startRun();
            session.playerStation.restore(false, 0f, 0f, null);
            runActive = true;
            world.asteroids.clear();
            world.fuel.clear();
            world.ship.pos.set(-1500f, 0f);
            world.ship.vel.set(0f, 0f);
            world.ship.cargo().setCapacity(300f);
            upgrades.setCoins(1000);
            world.ship.cargo().addExact(Commodity.HIERRO, 30);
            world.ship.cargo().addExact(Commodity.COBRE, 15);
            world.ship.cargo().addExact(Commodity.SILICATO, 25);
            ConstructionService.buildCore(session, -1500f, 0f);
            upgrades.setCoins(2000);
            world.ship.cargo().addExact(Commodity.HIERRO, 40);
            world.ship.cargo().addExact(Commodity.COBRE, 20);
            world.ship.cargo().addExact(Commodity.SILICATO, 30);
            session.playerStation.build(0, ModuleDef.STORAGE, upgrades,
                    world.ship.cargo());
            session.playerStation.build(1, ModuleDef.REPAIR, upgrades,
                    world.ship.cargo());
            bindInterior(session.playerStation.buildInterior());
            if (interiorTest) {
                interiorAvatar.x = 0f;
                interiorAvatar.y = -InteriorScene.HUB_H * 0.5f + 24f;
            }
            if (interiorMgmtTest) {
                Room moduleRoom = interiorScene.room("module-0");
                if (moduleRoom != null) {
                    interiorAvatar.roomId = moduleRoom.id;
                    interiorAvatar.x = moduleRoom.x;
                    interiorAvatar.y = moduleRoom.y;
                }
            }
            state = INTERIOR;
        }
        if (collisionTest) {
            session.startRun();
            runActive = true;
            world.immortal = false;
            state = PLAYING;
            world.asteroids.clear();
            world.fuel.clear();
            world.ship.pos.set(world.station.pos.x + world.station.def.radius + 40f,
                    world.station.pos.y);
            world.ship.heading = 180f;
            world.ship.dir.set(-1f, 0f);
            world.ship.vel.set(-200f, 0f);
        } else if (fieldTest) {
            session.startRun();
            runActive = true;
            state = PLAYING;
            world.asteroids.clear();
            world.fuel.clear();
            // Energía baja para que el consumo del impacto sea observable.
            world.station.energy.setEnergy(150f);
            Asteroid intruder = new Asteroid(world.station.pos.x,
                    world.station.pos.y - world.station.def.safeRadius + 40f,
                    Asteroid.LARGE, AsteroidType.M, 20, 20, 6060L);
            intruder.vel.set(0f, -90f);
            world.asteroids.add(intruder);
        } else if (manualDockTest) {
            session.startRun();
            runActive = true;
            state = PLAYING;
            world.asteroids.clear();
            world.fuel.clear();
            world.ship.pos.set(world.station.dockPoint);
            world.ship.heading = world.station.dockHeading();
            world.ship.dir.set(MathUtils.cosDeg(world.ship.heading),
                    MathUtils.sinDeg(world.ship.heading));
            world.ship.vel.setZero();
        } else if (navTest) {
            session.startRun();
            runActive = true;
            state = PLAYING;
            upgrades.loadout().installModule(0, ShipModuleDef.RADAR.id);
            upgrades.loadout().installModule(1, ShipModuleDef.NAVIGATION.id);
            upgrades.loadout().installModule(2, ShipModuleDef.AUTOPILOT.id);
            syncShipModules();
            world.asteroids.clear();
            world.fuel.clear();
            world.ship.pos.set(0f, -2000f);
            world.ship.heading = 90f;
            world.ship.dir.set(0f, 1f);
            world.ship.vel.setZero();
            Asteroid navRock = new Asteroid(400f, -2000f, Asteroid.MEDIUM);
            navRock.vel.set(0f, 0f);
            world.asteroids.add(navRock);
        } else if (thrustTest) {
            session.startRun();
            runActive = true;
            state = PLAYING;
            // Lejos de la nodriza: el acople automático no entra en juego.
            world.asteroids.clear();
            world.fuel.clear();
            world.ship.pos.set(0f, -2400f);
            world.ship.heading = 90f;
            world.ship.dir.set(0f, 1f);
            world.ship.vel.setZero();
            Asteroid thrustRock = new Asteroid(300f, -2400f, Asteroid.MEDIUM);
            thrustRock.vel.set(0f, 0f);
            world.asteroids.add(thrustRock);
            world.fuel.add(new FuelPickup(-300f, -2400f));
        } else if (brokeTest) {
            session.beginStarterFlow(true);
            upgrades.setCoins(0);
            runActive = true;
            session.shipMarket = new ShipMarket(session.marketSeed());
            dealerScreen.enter();
            state = DEALER;
        } else if (compassTest) {
            session.startRun();
            runActive = true;
            state = PLAYING;
            world.asteroids.clear();
            world.fuel.clear();
            world.ship.pos.set(0f, 0f);
            world.ship.heading = 270f;
            world.ship.dir.set(-1f, 0f);
            world.ship.vel.setZero();
        }
    }

    /** El casco llegó a 0: la nave explota y termina la partida. */
    private void triggerDeath() {
        playSfx(AudioService.Sfx.EXPLOSION);
        finishRun(true, "hull");
    }

    /** El piloto llegó a 0 HP o murió asfixiado: termina la partida sin explosión. */
    private void triggerPilotDeath() {
        finishRun(false, "pilot");
    }

    /**
     * Cierra la partida y guarda el mundo/nave legado. El personaje no se
     * recupera; el siguiente personaje entrará en el mismo mundo.
     */
    private void finishRun(boolean shipExploded, String cause) {
        overCoins = world.coinsEarned;
        bankCoins();
        resetControls();
        if (shipExploded) {
            world.ship.part[Ship.HULL] = 0f;
        }
        session.pilot.health = 0f;
        session.pilot.status = Pilot.Status.DEAD;
        world.markLegacyWreck(world.ship);
        if (legacySaves != null) {
            legacySaves.save(session);
        }
        clearRun();
        if (shipExploded) {
            world.beginDeath();
        } else {
            world.pilot.cancel();
            world.fx.clear();
            world.ship.wrecked = true;
            world.shake = 0f;
        }
        deathTimer = 0f;
        state = DYING;
        logEvent(String.format(Locale.US,
                "{\"event\":\"death\",\"cause\":\"%s\",\"coins\":%d,\"score\":%d,"
                        + "\"wave\":%d,\"legacyX\":%.1f,\"legacyY\":%.1f}",
                cause, overCoins, world.score, world.wave,
                world.legacyWreckPos.x, world.legacyWreckPos.y));
    }

    /** Si hay una partida guardada, la carga en pausa para que el jugador decida cuándo seguir. */
    private void loadRun() {
        SaveService.LoadStatus status = saves.load(session);
        if (status == SaveService.LoadStatus.V2
                || status == SaveService.LoadStatus.BACKUP
                || status == SaveService.LoadStatus.MIGRATED) {
            runActive = true;
            state = PAUSED;
            userZoomExterior = MathUtils.clamp(session.zoomExterior,
                    SaveCodec.ZOOM_EXTERIOR_MIN, SaveCodec.ZOOM_EXTERIOR_MAX);
            userZoomInterior = MathUtils.clamp(session.zoomInterior,
                    SaveCodec.ZOOM_INTERIOR_MIN, SaveCodec.ZOOM_INTERIOR_MAX);
            if (status != SaveService.LoadStatus.V2) {
                logEvent("{\"event\":\"save_recovered\",\"source\":\""
                        + status.name().toLowerCase(Locale.US) + "\"}");
            }
        } else if (status == SaveService.LoadStatus.INVALID) {
            logEvent("{\"event\":\"save_invalid\"}");
        }
    }

    /** Guarda la partida en curso (la pausa, la tienda y el cierre de la app la llaman). */
    void saveRun() {
        if (runActive && !world.isOver()) {
            syncInteriorState();
            session.zoomExterior = MathUtils.clamp(userZoomExterior,
                    SaveCodec.ZOOM_EXTERIOR_MIN, SaveCodec.ZOOM_EXTERIOR_MAX);
            session.zoomInterior = MathUtils.clamp(userZoomInterior,
                    SaveCodec.ZOOM_INTERIOR_MIN, SaveCodec.ZOOM_INTERIOR_MAX);
            saves.save(session);
        }
    }

    private void syncInteriorState() {
        if (interiorAvatar != null && (state == INTERIOR
                || interiorManagement)) {
            session.saveAvatar(interiorAvatar, true);
        }
    }

    /** Punto seguro del modo de desarrollo; nunca guarda una partida ya muerta. */
    private void saveRecoveryPoint() {
        if (recoveryTest && recoverySaves != null && runActive
                && !world.isOver() && session.pilot.alive()) {
            recoverySaves.save(session);
        }
    }

    /** Borra la partida guardada al terminar la partida. */
    private void clearRun() {
        if (saves != null) {
            saves.clear();
        }
        session.clearRun();
        runActive = false;
    }

    @Override
    public void resize(int width, int height) {
        worldView.update(width, height, true);
        hudView.update(width, height, true);
        u = Visuals.fitU(width, height, Gdx.graphics.getDensity());
        if (ui != null) {
            ui.u = u;
        }
        ui.buttonTextScale = 1.08f * u;
        layoutUi();
    }

    /** Calcula posiciones de controles y botones en coordenadas de pantalla. */
    private void layoutUi() {
        float w = hudView.getWorldWidth();
        float h = hudView.getWorldHeight();
        float pad = 16f * u;
        float bw = Math.min(w * 0.72f, 290f * u);
        float bh = 56f * u;
        float gap = 18f * u;
        float cx = (w - bw) * 0.5f;

        float menuCy = h * 0.33f;
        btnPlay = stacked(runActive ? "CONTINUAR" : "JUGAR", cx, menuCy, bw, bh, gap, 0, 1);

        // Pausa: acciones. Ajustes van a CONFIG (D-058/UI-01).
        float pausePh = 320f * u;
        float pausePy = (h - pausePh) * 0.5f;
        btnResume = new Button("CONTINUAR", cx, pausePy + 190f * u, bw, 56f * u);
        btnConfig = new Button("CONFIGURACION", cx, pausePy + 124f * u, bw, 52f * u);
        btnMenu = new Button("MENU", cx, pausePy + 58f * u, bw, 52f * u);

        // Configuración: ajustes y accesibilidad (mismo panel centrado).
        float cfgPh = 680f * u;
        float cfgPy = (h - cfgPh) * 0.5f;
        boolean muted = audio != null && audio.muted();
        btnMute = new Button(muted ? "SONIDO OFF" : "SONIDO ON",
                cx, cfgPy + 510f * u, bw, 44f * u);
        boolean musicOff = audio != null && audio.musicMuted();
        btnMusic = new Button(musicOff ? "MUSICA OFF" : "MUSICA ON",
                cx, cfgPy + 454f * u, bw, 44f * u);
        boolean rf = upgrades.reduceFlash();
        boolean rm = upgrades.reduceMotion();
        float half = bw * 0.36f;
        float pairW = half * 2f + 12f * u;
        float pairX = (w - pairW) * 0.5f;
        btnReduceFlash = new Button(rf ? "MENOS FLASH  ON" : "MENOS FLASH  OFF",
                pairX, cfgPy + 398f * u, half, 36f * u);
        btnReduceMotion = new Button(rm ? "MENOS MOVIM  ON" : "MENOS MOVIM  OFF",
                pairX + half + 12f * u, cfgPy + 398f * u, half, 36f * u);
        btnExportSave = new Button("EXPORTAR SAVE", cx, cfgPy + 342f * u, bw, 44f * u);
        btnImportSave = new Button("IMPORTAR SAVE", cx, cfgPy + 286f * u, bw, 44f * u);
        boolean fs = Gdx.graphics.isFullscreen();
        btnFullscreen = new Button(fs ? "PANTALLA COMPLETA ON" : "PANTALLA COMPLETA OFF",
                cx, cfgPy + 230f * u, bw, 44f * u);
        float zHalf = bw * 0.48f;
        btnZoomOutInterior = new Button("INT -", cx, cfgPy + 174f * u, zHalf - 6f * u, 44f * u);
        btnZoomInInterior = new Button("INT +", cx + zHalf + 6f * u, cfgPy + 174f * u, zHalf - 6f * u, 44f * u);
        btnZoomOut = new Button("EXT -", cx, cfgPy + 118f * u, zHalf - 6f * u, 44f * u);
        btnZoomIn = new Button("EXT +", cx + zHalf + 6f * u, cfgPy + 118f * u, zHalf - 6f * u, 44f * u);
        btnConfigBack = new Button("VOLVER", cx, cfgPy + 58f * u, bw, 44f * u);

        // Fin de partida: mismo criterio de panel centrado.
        float overPh = 400f * u;
        float overPy = (h - overPh) * 0.5f;
        btnRetry = new Button(recoveryTest ? "RECUPERAR (DEBUG)" : "NUEVO PERSONAJE",
                cx, overPy + 144f * u, bw, 56f * u);
        btnOverMenu = new Button("MENU", cx, overPy + 86f * u, bw, 52f * u);

        joyR = Math.min(70f * u, Math.min(w * 0.155f, h * 0.13f));
        joyCx = pad + joyR * 1.06f;
        joyCy = pad + joyR * 1.06f;
        joyZone.set(joyCx - joyR * 1.45f, joyCy - joyR * 1.45f, joyR * 2.9f, joyR * 2.9f);

        float barW = 60f * u;
        float barH = Math.min(300f * u, h * 0.44f);
        btnThrust = new Button("", w - pad - barW, pad + 6f * u, barW, barH);
        sliderZone.set(btnThrust.bounds.x - 18f * u, btnThrust.bounds.y - 12f * u,
                barW + 36f * u, barH + 24f * u);

        float ps = 54f * u;
        btnPause = new Button("", w - pad - ps, h - 94f * u, ps, ps);
        btnRecover = new Button("RECUPERAR NAVE", cx + bw * 0.05f, h * 0.30f,
                bw * 0.9f, 46f * u);
        btnDock = new Button("ACOPLAR", cx + bw * 0.05f, h * 0.38f,
                bw * 0.9f, 46f * u);
        btnUndock = new Button("DESPEGAR", cx + bw * 0.05f, h * 0.30f,
                bw * 0.9f, 46f * u);
        btnRescue = new Button("PEDIR RESCATE", cx + bw * 0.05f, h * 0.46f,
                bw * 0.9f, 46f * u);
        // MAPA/RADAR centrados en la franja libre entre joystick (izq) y acelerador (der).
        float navZoneL = joyCx + joyR * 1.1f;
        float navZoneR = w - pad - 60f * u;
        float navMid = (navZoneL + navZoneR) * 0.5f;
        float navBtnW = Math.min(88f * u, (navZoneR - navZoneL) * 0.36f);
        btnMap = new Button("MAPA", navMid - navBtnW - 3f * u, pad,
                navBtnW, 44f * u);
        btnRadar = new Button("RADAR", navMid + 3f * u, pad,
                navBtnW, 44f * u);
        btnBuildBase = new Button("CONSTRUIR BASE", cx + bw * 0.05f, h * 0.54f,
                bw * 0.9f, 46f * u);
        float ibw = Math.min(w * 0.62f, 300f * u);
        btnInteriorAction = new Button("", (w - ibw) * 0.5f, pad + 18f * u,
                ibw, 52f * u);
        if (warpTest) {
            btnWarpDebug = new Button("", w * 0.30f, h * 0.05f, w * 0.18f, h * 0.08f);
            btnWarpBackDebug = new Button("", w * 0.52f, h * 0.05f, w * 0.18f, h * 0.08f);
        }

        if (stationScreen != null) {
            stationScreen.layout(w, h);
        }
        if (marketScreen != null) {
            marketScreen.layout(w, h);
        }
        if (mapScreen != null) {
            mapScreen.layout(w, h);
        }
        if (radarScreen != null) {
            radarScreen.layout(w, h);
        }
        if (localMapScreen != null) {
            localMapScreen.layout(w, h);
        }
        if (equipmentScreen != null) {
            equipmentScreen.layout(w, h);
        }
        if (dealerScreen != null) {
            dealerScreen.layout(w, h);
        }
        if (state == INTRO) {
            intro.layout(w, h);
        }
        if (managementScreen != null) {
            managementScreen.layout(w, h);
        }
    }

    /** La recarga solo se ofrece con una partida activa, deposito no lleno y saldo suficiente. */

    /** Coste de repostar: 1 crédito por unidad que falte, mínimo 5. */

    /** UM totales de mineral dispersas como fragmentos. */
    private int fragmentUnits() {
        int total = 0;
        for (int i = 0; i < world.fragments.size; i++) {
            total += world.fragments.get(i).amount;
        }
        return total;
    }

    /** Numero de ofertas de una categoria en el mercado de naves. */
    private int marketCategoryCount(ShipSpec.Category category) {
        ShipMarket market = session == null ? null : session.shipMarket;
        if (market == null) {
            return 0;
        }
        int count = 0;
        for (int i = 0; i < market.size(); i++) {
            if (market.offer(i).spec.category == category) {
                count++;
            }
        }
        return count;
    }

    /** Bidones dentro de la zona segura (debe ser 0 tras UPD-006-T05). */
    private int fuelInSafeZone() {
        int count = 0;
        for (int i = 0; i < world.fuel.size; i++) {
            if (world.station.inSafeZone(world.fuel.get(i).pos)) {
                count++;
            }
        }
        return count;
    }

    /** Asteroides dentro de la zona segura de la estación (debe ser 0). */
    private int stationAsteroids() {
        int count = 0;
        for (int i = 0; i < world.asteroids.size; i++) {
            if (world.station.inSafeZone(world.asteroids.get(i).pos)) {
                count++;
            }
        }
        return count;
    }


    /** Coste de rellenar O2 según lo que falte. */



    /** Hay una nave legado y el jugador está dentro de su radio de recuperación. */
    private boolean canRecoverLegacy() {
        if (state != PLAYING || !runActive || !world.legacyWreck) {
            return false;
        }
        float distance = world.legacyDistance(world.ship.pos);
        return distance >= 0f && distance <= GameWorld.LEGACY_RECOVERY_RADIUS;
    }

    /** La nave está dentro de la zona de acople y a baja velocidad. */
    private boolean canDock() {
        return state == PLAYING && runActive && DockingSystem.canDock(world);
    }

    /** Falta combustible y no se está ya en la zona de acople. */
    private boolean canRescue() {
        return state == PLAYING && runActive && !rescue.active()
                && RescueService.canRequest(world, session.pilot);
    }

    private boolean canBuildBase() {
        return state == PLAYING && runActive && !world.ship.docked
                && ConstructionService.canBuild(session,
                world.ship.pos.x, world.ship.pos.y).ok;
    }

    /** Coste de reparar una parte: proporcional a la integridad que le falta. */
    int repairCost(int index) {
        float missing = world.ship.partMax(index) - world.ship.part[index];
        if (missing < 1f) {
            return 0;
        }
        return Math.max(5, Math.round(missing * 0.70f));
    }



    /** Repara por completo una parte y conserva el combustible que gana el deposito al ampliarse. */
    void repairPart(int index) {
        float oldMax = world.ship.maxFuel;
        world.ship.repair(index);
        if (index == Ship.TANK) {
            world.ship.syncFuel(upgrades);
            float gained = world.ship.maxFuel - oldMax;
            if (gained > 0f) {
                world.ship.refuel(gained);
            }
        }
    }

    /** Aplica al casco/deposito de la partida en curso las mejoras compradas en la tienda. */
    void applyUpgradeToRun(int index) {
        if (!runActive) {
            return;
        }
        if (index == Upgrades.BLINDAJE) {
            float oldMax = world.ship.maxHull;
            world.ship.maxHull = upgrades.hull();
            float gained = world.ship.maxHull - oldMax;
            if (gained > 0f) {
                world.ship.part[Ship.HULL] = Math.min(world.ship.maxHull,
                        world.ship.part[Ship.HULL] + gained);
            }
        } else if (index == Upgrades.DEPOSITO) {
            float oldMax = world.ship.maxFuel;
            world.ship.syncFuel(upgrades);
            float gained = world.ship.maxFuel - oldMax;
            if (gained > 0f) {
                world.ship.refuel(gained);
            }
        } else if (index == Upgrades.BODEGA) {
            world.ship.syncCargo(upgrades);
        } else if (index == Upgrades.LASER) {
            world.ship.syncLaser(upgrades);
        } else if (index == Upgrades.TRACTOR) {
            world.ship.syncTractor(upgrades);
        }
        saveRun();
    }

    /** Ranura ocupada por un módulo, o -1 si no está instalado. */
    int shipModuleSlot(ShipModuleDef module) {
        return upgrades.loadout().slotOf(module == null ? null : module.id);
    }

    /** Primera ranura libre del loadout, o -1 si las cuatro están ocupadas. */
    int freeShipModuleSlot() {
        ShipLoadout loadout = upgrades.loadout();
        for (int i = 0; i < loadout.moduleSlots(); i++) {
            if (loadout.module(i) == null) {
                return i;
            }
        }
        return -1;
    }

    /** Primera ranura libre compatible con el módulo, o -1. */
    int freeShipModuleSlot(ShipModuleDef module) {
        return upgrades.loadout().freeCompatibleSlot(module, upgrades.shipClass());
    }

    /** La ranura admite el módulo con la clase de nave actual. */
    boolean slotAccepts(int slot, ShipModuleDef module) {
        return upgrades.loadout().canInstall(slot, module, upgrades.shipClass());
    }

    /** Compra e instala un módulo en una ranura compatible y guarda la partida. */
    boolean installShipModule(int slot, ShipModuleDef module) {
        if (!slotAccepts(slot, module)) {
            return false;
        }
        if (!upgrades.installShipModule(slot, module)) {
            return false;
        }
        syncShipModules();
        saveRun();
        logEvent("{\"event\":\"ship_module\",\"action\":\"install\",\"module\":\""
                + module.id + "\",\"slot\":" + slot + ",\"coins\":" + upgrades.coins() + "}");
        return true;
    }

    /** Retira un módulo instalado; no reembolsa créditos. */
    boolean removeShipModule(int slot) {
        String module = upgrades.loadout().module(slot);
        if (!upgrades.removeShipModule(slot)) {
            return false;
        }
        syncShipModules();
        saveRun();
        logEvent("{\"event\":\"ship_module\",\"action\":\"remove\",\"module\":\""
                + (module == null ? "" : module) + "\",\"slot\":" + slot
                + ",\"coins\":" + upgrades.coins() + "}");
        return true;
    }

    /** Resincroniza los sistemas de la nave que dependen del loadout. */
    private void syncShipModules() {
        if (world == null || world.ship == null) {
            return;
        }
        world.ship.syncLaser(upgrades);
        world.ship.syncTractor(upgrades);
    }


    private Button stacked(String label, float cx, float cy, float bw, float bh, float gap, int index, int count) {
        float total = count * bh + (count - 1) * gap;
        float top = cy + total / 2f;
        float y = top - (index + 1) * bh - index * gap;
        return new Button(label, cx, y, bw, bh);
    }


    /** Pulsación nueva sobre el botón (en cualquier dedo). */
    boolean tapped(Button b) {
        if (!Gdx.input.justTouched()) {
            return false;
        }
        return held(b);
    }

    /** Botón mantenido pulsado (cualquier dedo). */
    private boolean held(Button b) {
        for (int i = 0; i < 5; i++) {
            if (Gdx.input.isTouched(i) && hit(b, i)) {
                return true;
            }
        }
        return false;
    }

    private boolean hit(Button b, int pointer) {
        return pointerIn(b.bounds, pointer);
    }

    private boolean pointerIn(Rectangle r, int pointer) {
        touch.set(Gdx.input.getX(pointer), Gdx.graphics.getHeight() - Gdx.input.getY(pointer));
        return r.contains(touch.x, touch.y);
    }

    private boolean pointerInCircle(float cx, float cy, float radius, int pointer) {
        touch.set(Gdx.input.getX(pointer), Gdx.graphics.getHeight() - Gdx.input.getY(pointer));
        return touch.dst(cx, cy) <= radius;
    }

    @Override
    public void render() {
        float dt = Math.min(Gdx.graphics.getDeltaTime(), 1f / 30f);
        time += dt;
        space.time = time;
        if (ui != null) {
            ui.u = u;
        }
        Gdx.gl.glClearColor(0f, 0f, 0f, 1f);
        Gdx.gl.glClear(GL20.GL_COLOR_BUFFER_BIT);
        Gdx.gl.glEnable(GL20.GL_BLEND);
        Gdx.gl.glBlendFunc(GL20.GL_SRC_ALPHA, GL20.GL_ONE_MINUS_SRC_ALPHA);

        boolean back = backRequested
                || Gdx.input.isKeyJustPressed(Input.Keys.BACK)
                || Gdx.input.isKeyJustPressed(Input.Keys.ESCAPE);
        backRequested = false;
        if (back) {
            handleBack();
        }
        if (exitArmed) {
            // El aviso de salida caduca (S-167): un solo Atrás erróneo no cierra.
            exitArmTimer += dt;
            if (exitArmTimer > 2.5f) {
                exitArmed = false;
            }
        }

        switch (state) {
            case PLAYING: updatePlaying(dt); break;
            case PAUSED: handlePause(); break;
            case CONFIG: handleConfig(); break;
            case PULL_IN: updatePullIn(dt); break;
            case PULL_OUT: updatePullOut(dt); break;
            case DOCKED:
                if (world.dockedAtPlayer) {
                    managementScreen.handle();
                } else {
                    stationScreen.handle();
                }
                break;
            case MARKET: marketScreen.handle(); break;
            case MAP: mapScreen.handle(); break;
            case RADAR: radarScreen.handle(); break;
            case LOCAL_MAP: localMapScreen.handle(); break;
            case EQUIPMENT: equipmentScreen.handle(); break;
            case DEALER: dealerScreen.handle(); break;
            case INTRO: if (intro.handle(hudView.getWorldWidth(), hudView.getWorldHeight())) { intro.markSeen(upgrades); enterMothershipInterior(); } break;
            case INTERIOR:
                if (interiorManagement) {
                    managementScreen.handle();
                } else {
                    updateInterior(dt);
                }
                break;
            case OVER: handleOver(); break;
            case DYING: updateDying(dt); break;
            default: handleMenu(); break;
        }

        if (audio != null && state != PLAYING) {
            audio.setEngine(false);
        }
        if (state == INTERIOR) {
            drawInterior();
        } else if (state == PLAYING || state == PAUSED || state == CONFIG || state == OVER
                || state == DYING || state == PULL_IN || state == PULL_OUT) {
            drawWorld();
        }
        drawHud();
        updateTouchState();
        telemetry(dt);
    }

    /** Estado en texto para la telemetría. */
    private static String stateName(int s) {
        switch (s) {
            case PLAYING: return "PLAYING";
            case PAUSED: return "PAUSED";
            case DOCKED: return "DOCKED";
            case MARKET: return "MARKET";
            case MAP: return "MAP";
            case INTERIOR: return "INTERIOR";
            case RADAR: return "RADAR";
            case LOCAL_MAP: return "LOCAL_MAP";
            case EQUIPMENT: return "EQUIPMENT";
            case DEALER: return "DEALER";
            case INTRO: return "INTRO";
            case PULL_IN: return "PULL_IN";
            case PULL_OUT: return "PULL_OUT";
            case OVER: return "OVER";
            case DYING: return "DYING";
            default: return "MENU";
        }
    }

    /** Nombre del modo del piloto para telemetría. */
    private static String pilotName(int mode) {
        switch (mode) {
            case Autopilot.FUEL: return "FUEL";
            case Autopilot.ASTEROID: return "ASTEROID";
            case Autopilot.MINE: return "MINE";
            case Autopilot.STATION: return "STATION";
            case Autopilot.STOP: return "STOP";
            default: return "NONE";
        }
    }

    /** Telemetría del contrato activo: NONE si no lo hay. */
    private static String missionStatusName(Mission m) {
        return m == null ? "NONE" : m.status.name();
    }

    private static int activeMissionAmount(Mission m) {
        return m == null ? 0 : m.amount;
    }

    private static int activeMissionRemaining(Mission m) {
        return m == null ? 0 : (int) Math.ceil(Math.max(0f, m.remaining));
    }

    private static int activeMissionReward(Mission m) {
        return m == null ? 0 : m.reward;
    }

    /** Emite una línea JSON con el estado del juego; solo en modo de pruebas. */
    private void telemetry(float dt) {
        if (!debugMode) {
            return;
        }
        if (state != lastState) {
            lastState = state;
            Gdx.app.log(TAG, "{\"event\":\"state\",\"state\":\"" + stateName(state) + "\"}");
        }
        telemetryTimer += dt;
        if (telemetryTimer < 0.4f) {
            return;
        }
        telemetryTimer = 0f;
        StringBuilder partJson = new StringBuilder("[");
        for (int i = 0; i < Ship.PART_COUNT; i++) {
            if (i > 0) {
                partJson.append(',');
            }
            partJson.append(String.format(Locale.US, "%.1f", world.ship.part[i]));
        }
        partJson.append(']');
        Gdx.app.log(TAG, String.format(Locale.US,
                "{\"event\":\"status\",\"state\":\"%s\",\"fps\":%d,\"coins\":%d,\"banked\":%d,"
                        + "\"hasShip\":%s,\"debt\":%d,"
                        + "\"score\":%d,\"wave\":%d,\"hull\":%.1f,\"maxHull\":%.1f,"
                        + "\"parts\":%s,"
                        + "\"fuel\":%.1f,\"maxFuel\":%.1f,\"throttle\":%.2f,\"speed\":%.1f,"
                        + "\"asteroids\":%d,\"pickups\":%d,\"missiles\":%d,"
                        + "\"ignoredHits\":%d,\"x\":%.1f,\"y\":%.1f,\"w\":%d,\"h\":%d,"
                        + "\"pilot\":\"%s\",\"immortal\":%s,\"overCoins\":%d,"
                        + "\"pilotHealth\":%.1f,\"pilotMaxHealth\":%.1f,"
                        + "\"pilotOxygen\":%.1f,\"pilotO2Max\":%.1f,\"pilotStatus\":\"%s\","
                        + "\"pilotGrace\":%.1f,\"pilotLeak\":%.1f,\"pilotBreach\":%s,"
                        + "\"o2Alert\":%d,\"pilotO2Seconds\":%.0f,"
                        + "\"legacyWreck\":%s,\"legacyX\":%.1f,\"legacyY\":%.1f,"
                        + "\"legacyNear\":%s,\"legacyDistance\":%.1f,"
                        + "\"cargoMass\":%.1f,\"cargoCapacity\":%.1f,\"cargoUnits\":%d,"
                        + "\"fragments\":%d,\"fragmentUnits\":%d,"
                        + "\"energy\":%.1f,\"energyMax\":%.1f,\"mining\":%s,"
                        + "\"laserLevel\":%d,\"tractorActive\":%s,\"tractorTargets\":%d,"
                        + "\"tractorLevel\":%d,"
                        + "\"stationX\":%.1f,\"stationY\":%.1f,\"stationRadius\":%.1f,"
                        + "\"stationDistance\":%.1f,\"stationAsteroids\":%d,"
                        + "\"dockPointX\":%.1f,\"dockPointY\":%.1f,"
                        + "\"approachX\":%.1f,\"approachY\":%.1f,"
                        + "\"dockDistanceToMouth\":%.1f,\"dockCorridor\":%s,"
                        + "\"dockLateral\":%.1f,\"dockAngleError\":%.1f,"
                        + "\"stationEnergy\":%.1f,\"stationEnergyFrac\":%.3f,"
                        + "\"containmentImpacts\":%d,\"fuelInSafeZone\":%d,"
                        + "\"compassLabel\":\"%s\",\"compassAngle\":%.1f,"
                        + "\"compassBehind\":%s,\"compassHere\":%s,"
                        + "\"compassDistance\":%.1f,\"compassLocal\":%s,"
                        + "\"hasNavigation\":%s,\"navTargetLabel\":\"%s\","
                        + "\"navTargetDistance\":%.1f,"
                        + "\"localMapScale\":%.3f,\"localMapSelected\":\"%s\","
                        + "\"chunks\":%d,"
                        + "\"equipPreview\":\"%s\",\"equipPreviewOk\":%s,"
                        + "\"equipThrust\":%.1f,\"equipThrustAfter\":%.1f,"
                        + "\"dealerOffers\":%d,\"dealerCategory\":\"%s\","
                        + "\"dealerPrice\":%d,\"dealerInspected\":%s,"
                        + "\"dealerExtras\":%d,\"marketScrap\":%d,"
                        + "\"marketUsed\":%d,\"marketNew\":%d,"
                        + "\"npcs\":%d,"
                        + "\"docked\":%s,\"canDock\":%s,"
                        + "\"stationStorageMass\":%.1f,\"stationStorageUnits\":%d,"
                        + "\"motorLevel\":%d,"
                        + "\"rescueActive\":%s,\"rescueSeconds\":%.1f,"
                        + "\"canRescue\":%s,"
                        + "\"marketIronStock\":%d,\"marketIronTarget\":%d,"
                        + "\"marketIronBuy\":%.2f,\"marketIronSell\":%.2f,"
                        + "\"missionStatus\":\"%s\",\"missionAmount\":%d,"
                        + "\"missionRemaining\":%d,\"missionReward\":%d,"
                        + "\"marketOroStock\":%d,\"marketOroTarget\":%d,"
                        + "\"marketQty\":%d,\"marketPending\":%s,"
                        + "\"agents\":%d,\"agentsMax\":%d,\"agentsDocked\":%d,"
                        + "\"agent0State\":\"%s\",\"agent0Credits\":%d,"
                        + "\"traffic\":%d,\"trafficActive\":%s,"
                        + "\"galaxyCount\":%d,\"systemCount\":%d,\"sectorCount\":%d,"
                        + "\"galaxyId\":\"%s\",\"sectorId\":\"%s\","
                        + "\"sectorWidth\":%.0f,\"sectorHeight\":%.0f,"
                        + "\"sectorHalfWidth\":%.0f,\"sectorHalfHeight\":%.0f,"
                        + "\"sectorProfile\":\"%s\","
                        + "\"sectorMapX\":%.1f,\"sectorMapY\":%.1f,"
                        + "\"loadedSectors\":%d,\"unloadedSectors\":%d,"
                        + "\"warpLevel\":%d,\"snapshotSectors\":%d,"
                        + "\"mapDiscovered\":%d,\"mapHidden\":%d,"
                        + "\"mapSelected\":\"%s\",\"mapMessage\":\"%s\","
                        + "\"stationName\":\"%s\",\"marketSpread\":%.2f,"
                        + "\"playerStationBuilt\":%s,\"playerStationSlots\":%d,"
                        + "\"playerStationModules\":%d,\"playerStationServices\":%d,"
                        + "\"moduleDefs\":%d,\"playerStationX\":%.1f,"
                        + "\"playerStationY\":%.1f,\"canBuildBase\":%s,"
                        + "\"baseWhileDocked\":%s,\"baseStorageCapacity\":%.0f,"
                        + "\"baseStorageUnits\":%d,\"dockedAtPlayer\":%s,"
                        + "\"baseSlot\":%d,\"baseModule0Level\":%d,"
                        + "\"baseMessage\":\"%s\",\"interiorKind\":\"%s\","
                        + "\"interiorRooms\":%d,\"interiorDoors\":%d,"
                        + "\"interiorInteractables\":%d,\"avatarRoom\":\"%s\","
                        + "\"avatarX\":%.1f,\"avatarY\":%.1f,"
                        + "\"interiorManagement\":%s,\"interiorNear\":\"%s\",\"shipClass\":\"%s\","
                        + "\"audioMuted\":%s,\"musicMuted\":%s,"
                        + "\"musicMode\":\"%s\",\"shipModules\":%d}",
                stateName(state), Gdx.graphics.getFramesPerSecond(),
                upgrades.coins() + world.coinsEarned, upgrades.coins(),
                session.hasShip, upgrades.debt(),
                world.score, world.wave, world.ship.part[Ship.HULL], world.ship.maxHull,
                partJson,
                world.ship.fuel, world.ship.maxFuel, throttle, world.ship.vel.len(),
                world.asteroids.size, world.fuel.size, world.missiles.size,
                world.ignoredHits, world.ship.pos.x, world.ship.pos.y,
                Gdx.graphics.getWidth(), Gdx.graphics.getHeight(),
                pilotName(world.pilot.mode()), world.immortal, overCoins,
                session.pilot.health, session.pilot.maxHealth,
                session.pilot.oxygen, session.pilot.o2Max, session.pilot.status.name(),
                session.pilot.oxygenGrace, session.lifeSupport.leak,
                session.lifeSupport.breach, session.pilot.o2AlertLevel(),
                Math.min(999999f, session.lifeSupport.estimatedSeconds(
                        session.pilot, world.ship)),
                world.legacyWreck, world.legacyWreckPos.x, world.legacyWreckPos.y,
                world.legacyWreck && world.legacyDistance(world.ship.pos)
                        <= GameWorld.LEGACY_RECOVERY_RADIUS,
                world.legacyDistance(world.ship.pos),
                world.ship.cargo().usedMass(),
                world.ship.cargo().capacity(),
                world.ship.cargo().totalUnits(),
                world.fragments.size,
                fragmentUnits(),
                world.ship.capacitor.energy,
                world.ship.capacitor.maxEnergy,
                world.ship.laser.active,
                upgrades.laserLevel(),
                world.ship.tractor.active(),
                world.ship.tractor.targets.size,
                upgrades.tractorLevel(),
                world.station.pos.x,
                world.station.pos.y,
                world.station.def.radius,
                world.station.distanceTo(world.ship.pos),
                stationAsteroids(),
                world.station.dockPoint.x,
                world.station.dockPoint.y,
                world.station.approachPoint.x,
                world.station.approachPoint.y,
                world.station.distanceToDock(world.ship.pos),
                world.station.inDockCorridor(world.ship.pos),
                world.station.lateralDeviation(world.ship.pos.x, world.ship.pos.y),
                world.station.headingError(world.ship.heading),
                world.station.energy.energy,
                world.station.energy.fraction(),
                world.containment.impacts,
                fuelInSafeZone(),
                playHud == null ? "" : playHud.compassLabel(),
                playHud == null ? 0f : playHud.compassAngle(),
                playHud != null && playHud.compassBehind(),
                playHud != null && playHud.compassHere(),
                playHud == null ? 0f : playHud.compassDistance(),
                playHud != null && playHud.compassLocal(),
                upgrades.loadout().hasNavigation(),
                navTarget == null ? "" : navTarget.label,
                navTarget == null ? -1f : navTarget.pos.dst(world.ship.pos),
                localMapScreen == null ? 0f : localMapScreen.scale(),
                localMapScreen == null ? "" : localMapScreen.selectedLabel(),
                world.generatedChunks().size(),
                equipmentScreen == null ? "" : equipmentScreen.previewModule(),
                equipmentScreen != null && equipmentScreen.previewOk(),
                equipmentScreen == null ? 0f : equipmentScreen.previewThrust(),
                equipmentScreen == null ? 0f : equipmentScreen.previewThrustAfter(),
                dealerScreen == null ? 0 : dealerScreen.offerCount(),
                dealerScreen == null ? "" : dealerScreen.selectedCategory(),
                dealerScreen == null ? 0 : dealerScreen.selectedPrice(),
                dealerScreen != null && dealerScreen.selectedInspected(),
                dealerScreen == null ? 0 : dealerScreen.extraCount(),
                marketCategoryCount(ShipSpec.Category.SCRAP),
                marketCategoryCount(ShipSpec.Category.USED),
                marketCategoryCount(ShipSpec.Category.NEW),
                interiorScene == null ? 0 : interiorScene.npcCount(),
                world.ship.docked,
                canDock(),
                world.station.storage.usedMass(),
                world.station.storage.totalUnits(),
                upgrades.level(Upgrades.MOTOR),
                rescue.active(), rescue.remaining(), canRescue(),
                world.station.market.stock(Commodity.HIERRO),
                world.station.market.target(Commodity.HIERRO),
                world.station.market.buyPrice(Commodity.HIERRO),
                world.station.market.sellPrice(Commodity.HIERRO),
                missionStatusName(world.station.missions.activeMission()),
                activeMissionAmount(world.station.missions.activeMission()),
                activeMissionRemaining(world.station.missions.activeMission()),
                activeMissionReward(world.station.missions.activeMission()),
                world.station.market.stock(Commodity.ORO),
                world.station.market.target(Commodity.ORO),
                marketScreen.quantity(),
                marketScreen.pending(),
                world.agents.size(),
                world.agents.maxSize(),
                world.agents.dockedCount(),
                world.agents.size() > 0
                        ? world.agents.get(0).state.name() : "NONE",
                world.agents.size() > 0 ? world.agents.get(0).credits : 0,
                StationTraffic.SHIPS,
                world.traffic.active(),
                session.universe.galaxyCount(),
                session.universe.systemCount(),
                session.universe.sectorCount(),
                session.universe.defaultGalaxy() == null
                        ? "" : session.universe.defaultGalaxy().id,
                session.currentSector == null ? "" : session.currentSector.id,
                session.currentSector == null ? 0f : session.currentSector.width,
                session.currentSector == null ? 0f : session.currentSector.height,
                world.halfWidth(),
                world.halfHeight(),
                session.currentSector == null || session.currentSector.profile == null
                        ? "" : session.currentSector.profile.name(),
                session.currentSector == null ? 0f : session.currentSector.mapX,
                session.currentSector == null ? 0f : session.currentSector.mapY,
                session.streamer.loadedCount(),
                session.streamer.unloadedCount(),
                upgrades.level(Upgrades.MOTOR),
                session.universe.snapshots().size(),
                mapScreen.discoveredCount(),
                mapScreen.hiddenCount(),
                mapScreen.selectedSectorId(),
                state == MAP ? mapScreen.message() : "",
                world.station.def.name,
                world.station.market.spread(),
                session.playerStation.built(),
                session.playerStation.slotCount(),
                session.playerStation.moduleCount(),
                session.playerStation.serviceMask(),
                ModuleDef.values().length,
                session.playerStation.pos.x,
                session.playerStation.pos.y,
                canBuildBase(),
                session.playerStation.built(),
                session.playerStation.storageCapacity(),
                session.playerStation.stationStorage().totalUnits(),
                world.dockedAtPlayer,
                managementScreen.selectedSlot(),
                session.playerStation.moduleAt(0) == null ? 0
                        : session.playerStation.moduleAt(0).level(),
                state == DOCKED && world.dockedAtPlayer
                        ? managementScreen.message() : "",
                state == INTERIOR && interiorScene != null
                        ? interiorScene.kind.name()
                        : session.playerStation.buildInterior().kind.name(),
                state == INTERIOR && interiorScene != null
                        ? interiorScene.roomCount()
                        : session.playerStation.buildInterior().roomCount(),
                state == INTERIOR && interiorScene != null
                        ? interiorScene.doorCount()
                        : session.playerStation.buildInterior().doorCount(),
                state == INTERIOR && interiorScene != null
                        ? interiorScene.interactableCount()
                        : session.playerStation.buildInterior().interactableCount(),
                interiorAvatar == null ? "" : interiorAvatar.roomId,
                interiorAvatar == null ? 0f : interiorAvatar.x,
                interiorAvatar == null ? 0f : interiorAvatar.y,
                interiorManagement,
                interiorAvatar == null || interiorScene == null ? ""
                        : (interiorAvatar.nearest(interiorScene) == null ? "NONE"
                        : interiorAvatar.nearest(interiorScene).id),
                session.upgrades().shipClass().id,
                audio != null && audio.muted(),
                audio != null && audio.musicMuted(),
                audio == null ? "OFF" : audio.musicMode(),
                upgrades.shipModuleCount()));
    }

    void logEvent(String json) {
        if (debugMode) {
            Gdx.app.log(TAG, json);
        }
    }

    /** Guarda qué dedos estaban pulsados en el fotograma anterior (para detectar toques nuevos). */
    private void updateTouchState() {
        for (int i = 0; i < wasDown.length; i++) {
            wasDown[i] = Gdx.input.isTouched(i);
        }
    }

    private void handleMenu() {
        if (tapped(btnPlay)) {
            startRun();
        }
    }

    /** Reanuda la partida guardada o empieza una nueva si no hay ninguna. */
    private void startRun() {
        boolean resume = runActive;
        resetControls();
        world.pilot.cancel();
        deathTimer = 0f;
        overCoins = 0;
        worldCam.zoom = 1f;
        if (!runActive) {
            if (legacySaves != null && legacySaves.hasSave()) {
                startNewCharacter();
                return;
            }
            // La partida real empieza a pie en la nodriza (UPD-006-T27). Los
            // modos de prueba conservan el arranque clásico en el espacio.
            if (!debugMode || starterTest) {
                startStarterFlow(true);
                return;
            }
            session.startRun();
            runActive = true;
        }
        if (!session.hasShip) {
            enterMothershipInterior();
            return;
        }
        state = PLAYING;
        if (world.ship.docked) {
            state = DOCKED;
            if (world.dockedAtPlayer) {
                managementScreen.enter();
            } else {
                stationScreen.enter();
            }
            layoutUi();
        }
        if (recoveryTest) {
            recoveryTimer = 0f;
            saveRecoveryPoint();
        }
        logEvent("{\"event\":\"run_start\",\"resume\":" + resume + "}");
    }

    /** Arranque aprobado: a pie en la nodriza, sin nave y con presupuesto. */
    private void startStarterFlow(boolean freshWorld) {
        session.beginStarterFlow(freshWorld);
        world = session.sector;
        refreshSkyEnvironment();
        playHud.setWorld(world);
        runActive = true;
        if (intro.seen(upgrades)) {
            enterMothershipInterior();
        } else {
            intro.enter();
            state = INTRO;
            layoutUi();
        }
        saveRun();
        logEvent("{\"event\":\"run_start\",\"starter\":true}");
    }

    /**
     * Crea un personaje nuevo. Si hay un mundo legado, lo carga y deja la nave
     * anterior como resto; si no, empieza un universo nuevo.
     */
    private void startNewCharacter() {
        resetControls();
        world.pilot.cancel();
        deathTimer = 0f;
        overCoins = 0;
        worldCam.zoom = 1f;
        boolean legacyLoaded = loadLegacyWorld();
        session.profile.startNewCharacter(nextCharacterId(), PlayerProfile.DEFAULT_NAME);
        if (!debugMode) {
            // Sin nave: vuelve a la nodriza a pie; el mundo anterior persiste y
            // el fondo de arranque solo se concede la primera vez por cuenta.
            session.beginStarterFlow(!legacyLoaded);
            world = session.sector;
            refreshSkyEnvironment();
            playHud.setWorld(world);
            runActive = true;
            intro.markSeen(upgrades);
            enterMothershipInterior();
            saves.save(session);
            if (legacyLoaded && legacySaves != null) {
                legacySaves.clear();
            }
            logEvent("{\"event\":\"new_character\",\"legacy\":" + legacyLoaded
                    + ",\"hasShip\":false}");
            return;
        }
        session.pilot.reset();
        session.lifeSupport.reset();
        if (!legacyLoaded) {
            world.start();
        }
        world.startNewCharacter(0f, 0f);
        runActive = true;
        state = PLAYING;
        if (saves.save(session) && legacyLoaded && legacySaves != null) {
            legacySaves.clear();
        }
        if (recoveryTest) {
            recoveryTimer = 0f;
            saveRecoveryPoint();
        }
        logEvent("{\"event\":\"new_character\",\"legacy\":" + legacyLoaded + "}");
    }

    /** Recupera el último punto seguro del modo de desarrollo. */
    private void recoverCharacter() {
        if (recoverySaves == null || !recoverySaves.hasSave()) {
            startNewCharacter();
            return;
        }
        SaveService.LoadStatus status = recoverySaves.load(session);
        if (status != SaveService.LoadStatus.V2
                && status != SaveService.LoadStatus.BACKUP) {
            startNewCharacter();
            return;
        }
        resetControls();
        world.pilot.cancel();
        deathTimer = 0f;
        overCoins = 0;
        worldCam.zoom = 1f;
        recoveryTimer = 0f;
        runActive = true;
        state = PLAYING;
        saveRun();
        if (legacySaves != null) {
            legacySaves.clear();
        }
        logEvent("{\"event\":\"recovery\"}");
    }

    /** Carga el último mundo de un personaje muerto en una sesión temporal. */
    private boolean loadLegacyWorld() {
        if (legacySaves == null || !legacySaves.hasSave()) {
            return false;
        }
        GameSession temp = new GameSession(new PlayerProfile(new Upgrades(true)));
        SaveService.LoadStatus status = legacySaves.load(temp);
        if (status == SaveService.LoadStatus.V2
                || status == SaveService.LoadStatus.BACKUP) {
            world.copyWorldFrom(temp.sector);
            return true;
        }
        return false;
    }

    private String nextCharacterId() {
        characterSerial++;
        return "pilot-" + System.currentTimeMillis() + "-" + characterSerial;
    }

    private void resetControls() {
        joyPointer = -1;
        sliderPointer = -1;
        knobX = 0f;
        knobY = 0f;
        joyAiming = false;
        thrustLevel = 0f;
        throttle = 0f;
    }

    private void updatePlaying(float dt) {
        Visuals.reduceFlash = upgrades.reduceFlash();
        Visuals.reduceMotion = upgrades.reduceMotion();
        // La vista del casco sigue al loadout (compra/instalación/retirada) sin allocs.
        world.ship.syncCustomization(upgrades.loadout());
        // Entrada automática por la boca de atraque: la nariz roza la boca y la nave
        // entera es atraida al interior de la nodriza.
        if (!world.ship.docked && world.station != null && !rescue.active()) {
            float dx = world.station.dockPoint.x - world.ship.pos.x;
            float dy = world.station.dockPoint.y - world.ship.pos.y;
            if (dx * dx + dy * dy < 130f * 130f) {
                startPullIn();
                return;
            }
        }
        if (canBuildBase() && tapped(btnBuildBase)) {
            ConstructionService.Result built = ConstructionService.buildCore(
                    session, world.ship.pos.x, world.ship.pos.y);
            if (built.ok) {
                resetControls();
                saveRun();
                logEvent("{\"event\":\"base_build\",\"sector\":\""
                        + session.currentSector.id + "\"}");
            } else {
                logEvent("{\"event\":\"base_fail\",\"error\":\""
                        + built.error + "\"}");
            }
            return;
        }
        if (tapped(btnMap)) {
            resetControls();
            openMap();
            return;
        }
        if (upgrades.loadout().hasRadar() && tapped(btnRadar)) {
            resetControls();
            openRadar();
            return;
        }
        if (warpTest && tapped(btnWarpDebug)) {
            travelTo(TravelService.nextSectorId(session));
            return;
        }
        if (warpTest && tapped(btnWarpBackDebug)) {
            travelTo(TravelService.previousSectorId(session));
            return;
        }
        if (debugMode && Gdx.input.isKeyJustPressed(Input.Keys.T)) {
            travelTo(TravelService.nextSectorId(session));
            return;
        }
        if (debugMode && Gdx.input.isKeyJustPressed(Input.Keys.Y)) {
            travelTo(TravelService.previousSectorId(session));
            return;
        }
        if (tapped(btnPause)) {
            resetControls();
            state = PAUSED;
            saveRun();
            return;
        }
        if (canRescue() && tapped(btnRescue)) {
            bankCoins();
            if (rescue.request(world, session.pilot)) {
                resetControls();
                saveRun();
                logEvent("{\"event\":\"rescue_request\"}");
            }
            return;
        }
        if (rescue.active()) {
            if (rescue.update(dt, world, upgrades, session.pilot)) {
                saveRun();
                logEvent(String.format(Locale.US,
                        "{\"event\":\"rescue\",\"paid\":%d,\"cargoLost\":%d,"
                                + "\"fullPayment\":%s,\"coins\":%d}",
                        rescue.paid(), rescue.lost(), rescue.fullPayment(),
                        upgrades.coins()));
            }
            inputScratch.reset();
            session.update(dt, inputScratch);
            throttle = 0f;
            thrustLevel = 0f;
            if (world.isOver()) {
                triggerDeath();
            } else if (!session.pilot.alive()) {
                triggerPilotDeath();
            }
            return;
        }
        if (canRecoverLegacy() && tapped(btnRecover)) {
            int salvage = world.recoverLegacyWreck(world.ship.pos);
            if (salvage >= 0) {
                world.coinsEarned += salvage;
                saveRun();
                logEvent("{\"event\":\"legacy_recovered\",\"salvage\":"
                        + salvage + "}");
            }
            return;
        }
        if (canDock() && tapped(btnDock)) {
            if (DockingSystem.dock(world)) {
                resetControls();
                bankCoins();
                state = DOCKED;
                if (world.dockedAtPlayer) {
                    managementScreen.enter();
                } else {
                    stationScreen.enter();
                }
                layoutUi();
                playSfx(AudioService.Sfx.DOCK);
                saveRun();
                logEvent("{\"event\":\"dock\",\"station\":\""
                        + (world.dockedAtPlayer
                        ? session.playerStation.name : world.station.def.name)
                        + "\"}");
            }
            return;
        }
        updateJoystick();
        updateSlider();
        boolean pilotWasActive = world.pilot.active();

        // Cualquier mando manual cancela el piloto automático.
        boolean keyTurn = Gdx.input.isKeyPressed(Input.Keys.LEFT) || Gdx.input.isKeyPressed(Input.Keys.RIGHT);
        boolean keyThrust = Gdx.input.isKeyPressed(Input.Keys.UP);
        boolean keyFire = Gdx.input.isKeyPressed(Input.Keys.SPACE);
        boolean sliderHeld = sliderPointer >= 0 && thrustLevel > 0.01f;
        if (joyAiming || keyTurn || keyThrust || keyFire || sliderHeld) {
            world.pilot.cancel();
            world.ship.laser.stop();
        }
        // La cámara debe estar ya en la nave para convertir los toques a coordenadas del mundo.
        worldCam.position.set(world.ship.pos.x, world.ship.pos.y, 0f);
        worldCam.update();
        boolean freeTap = handleTaps();

        inputScratch.reset();
        inputScratch.turn = (Gdx.input.isKeyPressed(Input.Keys.LEFT) ? 1f : 0f)
                - (Gdx.input.isKeyPressed(Input.Keys.RIGHT) ? 1f : 0f);
        inputScratch.aiming = joyAiming;
        inputScratch.aimDeg = joyAimDeg;
        throttle = Math.max(thrustLevel, keyThrust ? 1f : 0f);
        inputScratch.thrust = throttle;
        inputScratch.fire = keyFire || freeTap;
        // Autosave periódico en juego (S-167, paridad D-059 web): cada 45 s de
        // partida viva, fuera del hitStop para no distorsionar la medición.
        if (runActive && !world.isOver() && world.hitStop <= 0f) {
            autosaveTimer += dt;
            if (autosaveTimer >= AUTOSAVE_INTERVAL) {
                autosaveTimer = 0f;
                saveRun();
                logEvent("{\"event\":\"autosave\"}");
            }
        }
        float worldDt = dt;
        if (world.hitStop > 0f && !Visuals.reduceMotion) {
            world.hitStop = Math.max(0f, world.hitStop - dt);
            worldDt = dt * 0.06f;
        } else if (Visuals.reduceMotion) {
            world.hitStop = 0f;
        }
        session.update(worldDt, inputScratch);
        // El piloto de estacionamiento puede completar el acople por sí mismo.
        if (world.ship.docked && state == PLAYING) {
            resetControls();
            bankCoins();
            state = DOCKED;
            if (world.dockedAtPlayer) {
                managementScreen.enter();
            } else {
                stationScreen.enter();
            }
            layoutUi();
            playSfx(AudioService.Sfx.DOCK);
            saveRun();
            logEvent("{\"event\":\"dock\",\"auto\":true}");
            return;
        }
        updateAudio(dt);
        if (world.pilot.active()) {
            // El piloto ha tomado los controles: la barra muestra su empuje.
            throttle = inputScratch.thrust;
        } else if (pilotWasActive && sliderPointer < 0 && !keyThrust) {
            // El piloto ha terminado (objetivo destruido/recogido): el acelerador
            // vuelve a 0 para que no siga gastando combustible en la dirección de frenada.
            thrustLevel = 0f;
            throttle = 0f;
        }
        if (recoveryTest) {
            recoveryTimer += dt;
            if (recoveryTimer >= 10f) {
                recoveryTimer = 0f;
                saveRecoveryPoint();
            }
        }
        if (world.isOver()) {
            triggerDeath();
        } else if (!session.pilot.alive()) {
            triggerPilotDeath();
        }
    }

    /** Secuencia de explosión final antes del diálogo. */
    private void updateDying(float dt) {
        float step = dt * (slowDeath ? 0.35f : 1f);
        deathTimer += step;
        world.updateDeath(step);
        if (deathTimer >= 2.45f) {
            state = OVER;
        }
    }

    /** Asigna el primer dedo nuevo que toque el joystick y calcula el rumbo. */
    private void updateJoystick() {        if (joyPointer >= 0 && !Gdx.input.isTouched(joyPointer)) {
            joyPointer = -1;
        }
        if (joyPointer < 0) {
            for (int i = 0; i < wasDown.length; i++) {
                if (Gdx.input.isTouched(i) && !wasDown[i] && i != sliderPointer
                        && pointerInCircle(joyCx, joyCy, joyR * 1.45f, i)) {
                    joyPointer = i;
                    break;
                }
            }
        }
        joyAiming = false;
        knobX = 0f;
        knobY = 0f;
        if (joyPointer >= 0) {
            touch.set(Gdx.input.getX(joyPointer), Gdx.graphics.getHeight() - Gdx.input.getY(joyPointer));
            float dx = touch.x - joyCx;
            float dy = touch.y - joyCy;
            float len = (float) Math.sqrt(dx * dx + dy * dy);
            if (len > joyR) {
                dx *= joyR / len;
                dy *= joyR / len;
                len = joyR;
            }
            knobX = dx;
            knobY = dy;
            joyAiming = len > joyR * 0.2f;
            joyAimDeg = (float) Math.atan2(dy, dx) * MathUtils.radiansToDegrees;
        }
    }

    /** La barra de aceleración sigue al dedo y conserva su nivel al soltarlo. */
    private void updateSlider() {
        if (sliderPointer >= 0 && !Gdx.input.isTouched(sliderPointer)) {
            sliderPointer = -1;
        }
        if (sliderPointer < 0) {
            for (int i = 0; i < wasDown.length; i++) {
                if (Gdx.input.isTouched(i) && !wasDown[i] && i != joyPointer && pointerIn(sliderZone, i)) {
                    sliderPointer = i;
                    break;
                }
            }
        }
        if (sliderPointer >= 0) {
            touch.set(Gdx.input.getX(sliderPointer), Gdx.graphics.getHeight() - Gdx.input.getY(sliderPointer));
            thrustLevel = MathUtils.clamp((touch.y - btnThrust.bounds.y) / btnThrust.bounds.height, 0f, 1f);
        }
    }

    /**
     * Toques nuevos fuera de los controles. Sobre un bidón o meteorito activan el piloto automático;
     * en el espacio libre cancelan el piloto y disparan. Devuelve true si hubo disparo manual.
     */
    private boolean handleTaps() {
        boolean free = false;
        for (int i = 0; i < wasDown.length; i++) {
            if (!Gdx.input.isTouched(i) || wasDown[i] || i == joyPointer || i == sliderPointer || onControl(i)) {
                continue;
            }
            if (!pickTarget(worldPoint(i))) {
                free = true;
            }
        }
        if (free) {
            world.pilot.cancel();
            world.ship.laser.stop();
        }
        return free;
    }

    private final Vector2 worldTouch = new Vector2();

    /** Convierte la posición de un dedo en coordenadas del mundo. */
    private Vector2 worldPoint(int pointer) {
        worldTouch.set(Gdx.input.getX(pointer), Gdx.input.getY(pointer));
        worldView.unproject(worldTouch);
        return worldTouch;
    }

    /** Elige el bidón o meteorito más cercano al toque (con margen) y lo asigna al piloto. */
    private boolean pickTarget(Vector2 p) {
        boolean hasPilot = upgrades.hasShipModule(ShipModuleDef.AUTOPILOT);
        boolean hasDock = upgrades.hasShipModule(ShipModuleDef.DOCKING_AUTOPILOT);
        if (!hasPilot && !hasDock) {
            return false;
        }
        final float slop = 30f
                + (upgrades.hasShipModule(ShipModuleDef.RADAR) ? 70f : 0f);
        if (hasDock && world.station.distanceTo(p) - world.station.def.radius < slop) {
            world.pilot.station(world.station);
            if (sliderPointer < 0) {
                thrustLevel = 0f;
                throttle = 0f;
            }
            return true;
        }
        if (!hasPilot) {
            return false;
        }
        Asteroid rock = null;
        float rockD = slop;
        for (int i = 0; i < world.asteroids.size; i++) {
            Asteroid a = world.asteroids.get(i);
            float d = a.pos.dst(p) - a.radius;
            if (d < rockD) {
                rockD = d;
                rock = a;
            }
        }
        FuelPickup cell = null;
        float cellD = slop;
        for (int i = 0; i < world.fuel.size; i++) {
            FuelPickup f = world.fuel.get(i);
            float d = f.pos.dst(p) - FuelPickup.RADIUS;
            if (d < cellD) {
                cellD = d;
                cell = f;
            }
        }
        if (rock == null && cell == null) {
            return false;
        }
        if (rock != null && (cell == null || rockD <= cellD)) {
            world.pilot.mine(rock);
        } else {
            world.pilot.target(cell);
        }
        // El piloto toma el mando: el acelerador manual no debe reactivarse al terminar.
        if (sliderPointer < 0) {
            thrustLevel = 0f;
            throttle = 0f;
        }
        return true;
    }

    private boolean onControl(int pointer) {
        return pointerInCircle(joyCx, joyCy, joyR * 1.45f, pointer)
                || pointerIn(sliderZone, pointer)
                || hit(btnPause, pointer)
                || hit(btnMap, pointer)
                || (upgrades.loadout().hasRadar() && hit(btnRadar, pointer))
                || (canBuildBase() && hit(btnBuildBase, pointer))
                || (canRecoverLegacy() && hit(btnRecover, pointer))
                || (canDock() && hit(btnDock, pointer))
                || (canRescue() && hit(btnRescue, pointer));
    }

    /** Viaja al sector indicado con warp; actualiza el runtime y la UI. */
    boolean travelTo(String sectorId) {
        return travelTo(sectorId, TravelPlan.Mode.WARP);
    }

    /** Viaja al sector indicado en el modo elegido (UPD-006-T42). */
    boolean travelTo(String sectorId, TravelPlan.Mode mode) {
        if (sectorId == null) {
            return false;
        }
        TravelService.Result result = TravelService.travel(session, sectorId,
                mode == null ? TravelPlan.Mode.WARP : mode);
        if (!result.ok) {
            logEvent("{\"event\":\"warp_fail\",\"error\":\""
                    + result.error + "\"}");
            return false;
        }
        world = session.sector;
        refreshSkyEnvironment();
        playHud.setWorld(world);
        if (!Visuals.reduceFlash) {
            world.fx.flash(0f, -220f, Color.WHITE, 30f, 0.30f);
            world.fx.flash(0f, -220f, Visuals.INFO, 20f, 0.38f);
        }
        world.fx.shock(0f, -220f, Visuals.INFO, 80f);
        playSfx(AudioService.Sfx.WARP);
        resetControls();
        saveRun();
        logEvent(String.format(Locale.US,
                "{\"event\":\"warp\",\"to\":\"%s\",\"distance\":%.1f,"
                        + "\"fuelCost\":%d,\"energyCost\":%d,\"gate\":%s,"
                        + "\"fuel\":%.1f}",
                result.quote.toSectorId, result.quote.distance,
                result.quote.fuelCost, result.quote.energyCost,
                result.quote.gateUsed, world.ship.fuel));
        return true;
    }

    private void handlePause() {
        if (tapped(btnConfig)) {
            state = CONFIG;
            resetControls();
            layoutUi();
            return;
        }
        if (tapped(btnResume)) {
            resumeGame();
        } else if (tapped(btnMenu)) {
            state = MENU;
            saveRun();
        }
    }

    private void handleConfig() {
        if (tapped(btnReduceFlash)) {
            upgrades.setReduceFlash(!upgrades.reduceFlash());
            resetControls();
            layoutUi();
            saveRun();
            return;
        }
        if (tapped(btnReduceMotion)) {
            upgrades.setReduceMotion(!upgrades.reduceMotion());
            resetControls();
            layoutUi();
            saveRun();
            return;
        }
        if (tapped(btnMute)) {
            if (audio != null) {
                audio.toggleMuted();
            }
            resetControls();
            layoutUi();
            saveRun();
            return;
        }
        if (tapped(btnMusic)) {
            if (audio != null) {
                audio.toggleMusicMuted();
            }
            resetControls();
            layoutUi();
            saveRun();
            return;
        }
        if (tapped(btnExportSave)) {
            syncInteriorState();
            session.zoomExterior = MathUtils.clamp(userZoomExterior,
                    SaveCodec.ZOOM_EXTERIOR_MIN, SaveCodec.ZOOM_EXTERIOR_MAX);
            session.zoomInterior = MathUtils.clamp(userZoomInterior,
                    SaveCodec.ZOOM_INTERIOR_MIN, SaveCodec.ZOOM_INTERIOR_MAX);
            String text = SaveCodec.encode(session);
            if (text != null) {
                Gdx.app.getClipboard().setContents(text);
                logEvent("{\"event\":\"save_export\",\"ok\":true}");
            }
            resetControls();
            return;
        }
        if (tapped(btnImportSave)) {
            String text = Gdx.app.getClipboard().getContents();
            if (text != null && text.length() > 8 * 1024 * 1024) {
                logEvent("{\"event\":\"save_import\",\"ok\":false,\"status\":\"TOO_LARGE\"}");
                resetControls();
                return;
            }
            if (text != null && saves.importText(text) && SaveCodec.decode(text, session)) {
                world = session.sector;
                upgrades = session.profile.upgrades;
                runActive = true;
                autosaveTimer = 0f;
                userZoomExterior = MathUtils.clamp(session.zoomExterior,
                        SaveCodec.ZOOM_EXTERIOR_MIN, SaveCodec.ZOOM_EXTERIOR_MAX);
                userZoomInterior = MathUtils.clamp(session.zoomInterior,
                        SaveCodec.ZOOM_INTERIOR_MIN, SaveCodec.ZOOM_INTERIOR_MAX);
                state = PAUSED;
                resetControls();
                layoutUi();
                logEvent("{\"event\":\"save_import\",\"ok\":true}");
                return;
            }
            logEvent("{\"event\":\"save_import\",\"ok\":false}");
            resetControls();
            return;
        }
        if (tapped(btnFullscreen)) {
            if (Gdx.graphics.isFullscreen()) {
                Gdx.graphics.setWindowedMode(Gdx.graphics.getWidth(), Gdx.graphics.getHeight());
            } else {
                Gdx.graphics.setFullscreenMode(Gdx.graphics.getDisplayMode());
            }
            resetControls();
            layoutUi();
            return;
        }
        if (tapped(btnZoomOutInterior)) {
            userZoomInterior = MathUtils.clamp(userZoomInterior + 0.05f, 0.5f, 1.0f);
            session.zoomInterior = userZoomInterior;
            saveRun();
            resetControls();
            return;
        }
        if (tapped(btnZoomInInterior)) {
            userZoomInterior = MathUtils.clamp(userZoomInterior - 0.05f, 0.5f, 1.0f);
            session.zoomInterior = userZoomInterior;
            saveRun();
            resetControls();
            return;
        }
        if (tapped(btnZoomOut)) {
            userZoomExterior = MathUtils.clamp(userZoomExterior + 0.05f,
                    SaveCodec.ZOOM_EXTERIOR_MIN, SaveCodec.ZOOM_EXTERIOR_MAX);
            session.zoomExterior = userZoomExterior;
            saveRun();
            resetControls();
            return;
        }
        if (tapped(btnZoomIn)) {
            userZoomExterior = MathUtils.clamp(userZoomExterior - 0.05f,
                    SaveCodec.ZOOM_EXTERIOR_MIN, SaveCodec.ZOOM_EXTERIOR_MAX);
            session.zoomExterior = userZoomExterior;
            saveRun();
            resetControls();
            return;
        }
        if (tapped(btnConfigBack)) {
            state = PAUSED;
            resetControls();
            layoutUi();
        }
    }

    /** Vuelve a la partida o a la pantalla de estación si la nave está acoplada. */
    private void resumeGame() {
        if (!session.hasShip) {
            enterMothershipInterior();
            return;
        }
        if (world.ship.docked) {
            state = DOCKED;
            if (world.dockedAtPlayer) {
                managementScreen.enter();
            } else {
                stationScreen.enter();
            }
            layoutUi();
        } else {
            state = PLAYING;
        }
    }

    /** Petición del botón Atrás de Android; la consume el siguiente fotograma. */
    void requestBack() {
        backRequested = true;
    }

    /**
     * Navegación con Atrás/Escape. Nunca cierra la app durante una partida:
     * pausa, vuelve de las pantallas y en el menú exige un segundo Atrás
     * dentro de 2,5 s (con aviso en pantalla; S-167).
     */
    private void handleBack() {
        switch (state) {
            case MENU:
                if (exitArmed) {
                    Gdx.app.exit();
                } else {
                    exitArmed = true;
                    exitArmTimer = 0f;
                }
                break;
            case PLAYING:
                resetControls();
                state = PAUSED;
                saveRun();
                break;
            case PAUSED:
                resumeGame();
                break;
            case CONFIG:
                state = PAUSED;
                resetControls();
                layoutUi();
                break;
            case PULL_IN:
            case PULL_OUT:
                break;
            case DOCKED:
                if (world.dockedAtPlayer) {
                    managementBack();
                } else {
                    undockFromStation();
                }
                break;
            case MARKET:
                closeMarket();
                break;
            case MAP:
                closeMap();
                break;
            case RADAR:
                closeRadar();
                break;
            case LOCAL_MAP:
                closeLocalMap();
                break;
            case EQUIPMENT:
                closeEquipment();
                break;
            case DEALER:
                closeShipDealer();
                break;
            case INTRO:
                intro.markSeen(upgrades);
                enterMothershipInterior();
                break;
            case INTERIOR:
                if (interiorManagement) {
                    managementBack();
                } else if (interiorScene != null
                        && interiorScene.kind == InteriorScene.Kind.MOTHERSHIP) {
                    leaveMothershipToShip();
                } else {
                    exitInterior();
                }
                break;
            case OVER:
                state = MENU;
                break;
            case DYING:
            default:
                // La explosión no se puede interrumpir.
                break;
        }
    }


    private void handleOver() {
        if (tapped(btnRetry)) {
            if (recoveryTest) {
                recoverCharacter();
            } else {
                startNewCharacter();
            }
        } else if (tapped(btnOverMenu)) {
            state = MENU;
        }
    }

    /** Abrir el mercado desde la estación. */
    void openMarket() {
        marketFromPlayer = false;
        marketScreen.enter();
        state = MARKET;
        layoutUi();
        logEvent("{\"event\":\"market_open\"}");
    }

    /** Volver del mercado a la estación. */
    void closeMarket() {
        state = DOCKED;
        if (marketFromPlayer) {
            managementScreen.enter(false);
            marketFromPlayer = false;
        } else {
            stationScreen.enter();
        }
        layoutUi();
    }

    /** Prepara el interior y coloca el avatar. */
    void bindInterior(InteriorScene scene) {
        interiorScene = scene;
        interiorAvatar = new Avatar(scene);
        session.restoreAvatar(interiorAvatar);
        interiorInput.reset();
    }

    /** Entrar al interior de la nave nodriza (UPD-006-T22). */
    void enterMothershipInterior() {
        bindInterior(InteriorScene.mothership());
        // El avatar de la nodriza empieza en el hangar, no en la última sala
        // guardada de la estación personal.
        interiorAvatar.roomId = starterTest && !session.hasShip ? "dealer" : "hangar";
        interiorAvatar.x = starterTest && !session.hasShip ? 480f : 0f;
        interiorAvatar.y = starterTest && !session.hasShip ? 190f : 380f;
        resetControls();
        interiorManagement = false;
        state = INTERIOR;
        layoutUi();
        logEvent("{\"event\":\"interior_enter\",\"kind\":\"MOTHERSHIP\"}");
    }

    /** Entrar al interior de la estación personal desde la gestión. */
    void enterInterior() {
        bindInterior(session.playerStation.buildInterior());
        resetControls();
        interiorManagement = false;
        state = INTERIOR;
        layoutUi();
        session.saveAvatar(interiorAvatar, true);
        logEvent("{\"event\":\"interior_enter\"}");
    }

    /** Salir del interior a la nave y desacoplar de la plataforma. */
    void exitInterior() {
        session.saveAvatar(interiorAvatar, false);
        interiorManagement = false;
        interiorScene = null;
        interiorAvatar = null;
        resetControls();
        if (world.station != null && !world.dockedAtPlayer) {
            // Salida cinematográfica por la boca de atraque.
            startPullOut();
            return;
        }
        DockingSystem.undock(world);
        state = PLAYING;
        layoutUi();
        saveRun();
        logEvent("{\"event\":\"interior_exit\"}");
    }

    Avatar interiorAvatar() {
        return interiorAvatar;
    }

    InteriorScene interiorScene() {
        return interiorScene;
    }

    private String roomName() {
        if (interiorAvatar == null || interiorScene == null) {
            return "";
        }
        Room room = interiorAvatar.room(interiorScene);
        return room == null ? "" : room.name;
    }

    /** Movimiento del avatar reutilizable por la UI de interiores. */
    void moveInterior(float x, float y, float dt) {
        if (interiorAvatar == null) {
            return;
        }
        interiorInput.set(x, y);
        interiorAvatar.update(dt, interiorInput, interiorScene);
    }

    Market activeMarket() {
        if (marketFromPlayer && session.playerStation.tradeMarket() != null) {
            return session.playerStation.tradeMarket();
        }
        return world.station.market;
    }

    String marketName() {
        return marketFromPlayer ? "PLATAFORMA" : world.station.def.name;
    }

    /** Abrir el mercado de la plataforma personal. */
    void openPlayerMarket() {
        if (session.playerStation.tradeMarket() == null) {
            return;
        }
        marketFromPlayer = true;
        marketScreen.enter();
        state = MARKET;
        layoutUi();
        logEvent("{\"event\":\"market_open\",\"station\":\"PLATAFORMA\"}");
    }

    /** Abrir el mapa desde la partida. */
    void openMap() {
        mapScreen.enter();
        state = MAP;
        layoutUi();
        logEvent("{\"event\":\"map_open\"}");
    }

    /** Volver del mapa a la partida. */
    void closeMap() {
        state = PLAYING;
        layoutUi();
    }

    /** Abrir el radar circular si el módulo está instalado. */
    void openRadar() {
        if (!upgrades.loadout().hasRadar()) {
            return;
        }
        radarScreen.enter();
        state = RADAR;
        layoutUi();
        logEvent("{\"event\":\"radar_open\"}");
    }

    /** Volver del radar a la partida. */
    void closeRadar() {
        state = PLAYING;
        layoutUi();
    }

    /** Abrir el mapa local del sector. */
    void openLocalMap() {
        localMapScreen.enter();
        state = LOCAL_MAP;
        layoutUi();
        logEvent("{\"event\":\"local_map_open\"}");
    }

    /** Volver del mapa local a la partida. */
    void closeLocalMap() {
        state = PLAYING;
        layoutUi();
    }

    /** Abrir la pantalla visual de equipamiento (UPD-006-T24). */
    void openEquipment() {
        equipmentScreen.enter();
        state = EQUIPMENT;
        layoutUi();
        logEvent("{\"event\":\"equipment_open\"}");
    }

    /** Volver del equipamiento al contexto de origen. */
    void closeEquipment() {
        if (world.ship.docked) {
            state = DOCKED;
            if (world.dockedAtPlayer) {
                managementScreen.enter();
            } else {
                stationScreen.enter();
            }
        } else if (interiorScene != null) {
            state = INTERIOR;
        } else {
            state = PLAYING;
        }
        layoutUi();
    }

    void playSfx(AudioService.Sfx sfx) {
        if (audio != null) {
            audio.play(sfx);
        }
    }

    boolean audioMuted() {
        return audio != null && audio.muted();
    }

    boolean musicMuted() {
        return audio != null && audio.musicMuted();
    }

    private void updateAudio(float dt) {
        if (audio == null) {
            return;
        }
        if (world != null && world.destroyedAsteroids != lastAsteroidDestroyCount) {
            lastAsteroidDestroyCount = world.destroyedAsteroids;
            audio.play(AudioService.Sfx.EXPLOSION,
                    0.45f + 0.25f * world.lastDestroyedSize);
        }
        audio.setEngine(world.ship.thrusting && !world.ship.docked);
        boolean danger = world.ship.part[Ship.HULL] / Math.max(1f, world.ship.maxHull) < 0.40f
                || session.pilot.o2AlertLevel() > 0
                || canRescue() || rescue.active();
        audio.updateMusic(dt, danger);
        if (world.ship.laser.active && !laserWasActive) {
            audio.play(AudioService.Sfx.LASER);
        }
        laserWasActive = world.ship.laser.active;
        if (world.missiles.size > lastMissiles) {
            audio.play(AudioService.Sfx.MISSILE);
        }
        lastMissiles = world.missiles.size;
        if (lastHull <= 0f) {
            lastHull = world.ship.part[Ship.HULL];
        } else if (world.ship.part[Ship.HULL] < lastHull - 0.5f) {
            audio.play(AudioService.Sfx.IMPACT);
            lastHull = world.ship.part[Ship.HULL];
        } else {
            lastHull = world.ship.part[Ship.HULL];
        }
        int cargoUnits = world.ship.cargo().totalUnits();
        if (cargoUnits > lastCargoUnits) {
            audio.play(AudioService.Sfx.PICKUP);
        }
        lastCargoUnits = cargoUnits;
        boolean alarm = session.pilot.o2AlertLevel() > 0 || canRescue();
        if (alarm && !alarmWas) {
            audio.play(AudioService.Sfx.ALARM);
        }
        alarmWas = alarm;
    }

    /** Aceptar un contrato de la estación acoplada. */
    boolean acceptMission(String missionId) {
        if (state != DOCKED || world.dockedAtPlayer || world.station == null) {
            return false;
        }
        if (!world.station.missions.accept(missionId)) {
            return false;
        }
        playSfx(AudioService.Sfx.MODULE);
        saveRun();
        logEvent("{\"event\":\"mission_accept\",\"id\":\""
                + missionId + "\"}");
        return true;
    }

    /** Entregar un contrato activo; devuelve la recompensa o 0. */
    int completeMission(String missionId) {
        if (state != DOCKED || world.dockedAtPlayer || world.station == null) {
            return 0;
        }
        int paid = world.station.missions.complete(missionId,
                world.ship.cargo(), upgrades);
        if (paid > 0) {
            playSfx(AudioService.Sfx.TRADE);
            saveRun();
            logEvent(String.format(Locale.US,
                    "{\"event\":\"mission_complete\",\"id\":\"%s\","
                            + "\"reward\":%d}", missionId, paid));
        }
        return paid;
    }

    /** Registro de una transacción de mercado. */
    void logTrade(TradeService.Trade trade) {
        if (trade != null) {
            playSfx(AudioService.Sfx.TRADE);
            logEvent(trade.toJson());
        }
    }

    /** Volver desde la gestión: al interior si se abrió desde allí. */
    void managementBack() {
        if (interiorManagement) {
            interiorManagement = false;
            state = INTERIOR;
            layoutUi();
            return;
        }
        undockFromStation();
    }

    /** DESPEGAR desde la pantalla de estación. */
    void undockFromStation() {
        if (interiorService) {
            interiorService = false;
            state = INTERIOR;
            layoutUi();
            return;
        }
        if (world.station != null && !world.dockedAtPlayer) {
            // Salida cinematográfica por la boca de atraque.
            startPullOut();
            return;
        }
        playSfx(AudioService.Sfx.DOCK);
        DockingSystem.undock(world);
        resetControls();
        state = PLAYING;
        saveRun();
        logEvent("{\"event\":\"undock\"}");
    }


    /** Suma al saldo guardado las monedas de la partida y las pone a cero. */
    private void bankCoins() {
        upgrades.addCoins(world.coinsEarned);
        world.coinsEarned = 0;
        // La deuda de la nave de servicio se paga con los beneficios.
        upgrades.payDebt(upgrades.coins());
    }

    @Override
    public void pause() {
        if (state == PLAYING) {
            resetControls();
            state = PAUSED;
        }
        for (int i = 0; i < wasDown.length; i++) {
            wasDown[i] = false;
        }
        saveRun();
    }

    @Override
    public void resume() {
        resetControls();
        for (int i = 0; i < wasDown.length; i++) {
            wasDown[i] = false;
        }
    }


    private static float smoothstep(float t) {
        return t * t * (3f - 2f * t);
    }

    private static float lerpAngle(float from, float to, float alpha) {
        float diff = ((to - from + 540f) % 360f) - 180f;
        return from + diff * Math.min(1f, alpha);
    }

    /** Inicia la succión de la nave hacia la bahía. */
    private void startPullIn() {
        pullProgress = 0f;
        pullStart.set(world.ship.pos);
        state = PULL_IN;
        resetControls();
        layoutUi();
        logEvent("{\"event\":\"pull_in\"}");
    }

    /** Animación de entrada: la nave se desliza por la boca hacia el interior. */
    private void updatePullIn(float dt) {
        pullProgress = Math.min(1f, pullProgress + dt * 0.72f);
        float t = smoothstep(pullProgress);
        world.ship.pos.set(
                pullStart.x + (world.station.dockPoint.x - pullStart.x) * t,
                pullStart.y + (world.station.dockPoint.y - pullStart.y) * t);
        world.ship.heading = lerpAngle(world.ship.heading, world.station.dockHeading(), dt * 4f);
        world.ship.dir.set(MathUtils.cosDeg(world.ship.heading), MathUtils.sinDeg(world.ship.heading));
        world.ship.vel.setZero();
        world.ship.thrusting = false;
        world.shake = 0f;
        if (pullProgress >= 1f) {
            world.ship.docked = true;
            world.ship.pos.set(world.station.dockPoint);
            world.ship.vel.setZero();
            playSfx(AudioService.Sfx.DOCK);
            enterMothershipInterior();
            saveRun();
        }
    }

    /** Inicia la expulsión de la nave fuera de la bahía. */
    private void startPullOut() {
        pullProgress = 0f;
        pullStart.set(world.ship.pos);
        pullTo.set(world.station.dockPoint.x + world.station.dockAxis.x * 175f,
                world.station.dockPoint.y + world.station.dockAxis.y * 175f);
        // Al salir la nariz apunta hacia afuera; el giro queda oculto
        // dentro de la bahía oscura al inicio de la animación.
        world.ship.heading = world.station.exitHeading();
        world.ship.dir.set(MathUtils.cosDeg(world.ship.heading),
                MathUtils.sinDeg(world.ship.heading));
        state = PULL_OUT;
        interiorService = false;
        resetControls();
        layoutUi();
        playSfx(AudioService.Sfx.DOCK);
        saveRun();
        logEvent("{\"event\":\"pull_out\"}");
    }

    /** Animación de salida: la nave sale por la boca con eje alineado. */
    private void updatePullOut(float dt) {
        pullProgress = Math.min(1f, pullProgress + dt * 0.72f);
        float t = smoothstep(pullProgress);
        world.ship.pos.set(
                pullStart.x + (pullTo.x - pullStart.x) * t,
                pullStart.y + (pullTo.y - pullStart.y) * t);
        world.ship.heading = lerpAngle(world.ship.heading, world.station.exitHeading(), dt * 6f);
        world.ship.dir.set(MathUtils.cosDeg(world.ship.heading), MathUtils.sinDeg(world.ship.heading));
        world.ship.vel.setZero();
        world.ship.thrusting = false;
        world.shake = 0f;
        if (pullProgress >= 1f) {
            world.ship.docked = false;
            world.dockedAtPlayer = false;
            resetControls();
            state = PLAYING;
            layoutUi();
            saveRun();
            logEvent("{\"event\":\"pull_out_done\"}");
        }
    }

    private void updateInterior(float dt) {
        if (interiorAvatar == null) {
            closeInterior();
            return;
        }
        updateJoystick();
        float mx = (Gdx.input.isKeyPressed(Input.Keys.LEFT) ? -1f : 0f)
                + (Gdx.input.isKeyPressed(Input.Keys.RIGHT) ? 1f : 0f);
        float my = (Gdx.input.isKeyPressed(Input.Keys.DOWN) ? -1f : 0f)
                + (Gdx.input.isKeyPressed(Input.Keys.UP) ? 1f : 0f);
        if (joyAiming || joyPointer >= 0) {
            mx += knobX / Math.max(1f, joyR);
            my += knobY / Math.max(1f, joyR);
        }
        interiorInput.set(mx, my);
        interiorAvatar.update(dt, interiorInput, interiorScene);
        if (interiorScene != null) {
            interiorScene.updateNpcs(dt);
        }
        interiorInput.reset();
        Interactable near = interiorAvatar.nearest(interiorScene);
        btnInteriorAction.label = near == null ? ""
                : near.action == Interactable.Action.EXIT
                ? "SALIR A LA NAVE" : "ABRIR " + near.label;
        if (near != null && tapped(btnInteriorAction)) {
            interactInterior(near);
        } else if (near != null && freeInteriorTap()) {
            interactInterior(near);
        }
    }

    /** Toque fuera del joystick y del botón contextual: también interactúa. */
    private boolean freeInteriorTap() {
        if (!Gdx.input.justTouched()) {
            return false;
        }
        for (int i = 0; i < wasDown.length; i++) {
            if (!Gdx.input.isTouched(i)) {
                continue;
            }
            if (pointerInCircle(joyCx, joyCy, joyR * 1.45f, i)
                    || pointerIn(sliderZone, i)
                    || pointerIn(btnInteriorAction.bounds, i)) {
                continue;
            }
            return true;
        }
        return false;
    }

    private void interactInterior(Interactable near) {
        logEvent("{\"event\":\"interact\",\"id\":\"" + near.id
                + "\",\"action\":\"" + near.action.name() + "\"}");
        if (near.action == Interactable.Action.EXIT) {
            if (interiorScene != null
                    && interiorScene.kind == InteriorScene.Kind.MOTHERSHIP
                    && !world.ship.docked) {
                leaveMothershipToShip();
            } else {
                exitInterior();
            }
            return;
        }
        if (near.action == Interactable.Action.EQUIP) {
            openEquipment();
            return;
        }
        if (near.action == Interactable.Action.BUY_SHIP) {
            openShipDealer();
            return;
        }
        if (near.action == Interactable.Action.BOARD_SHIP) {
            boardShip();
            return;
        }
        if (near.action == Interactable.Action.FUEL
                || near.action == Interactable.Action.MARKET
                || near.action == Interactable.Action.REPAIR
                || near.action == Interactable.Action.CONTRACTS) {
            openMothershipService(near.action);
            return;
        }
        interiorManagement = true;
        managementScreen.enter(true);
        layoutUi();
        logEvent("{\"event\":\"interior_module\",\"room\":\""
                + near.roomId + "\"}");
    }

    /** Abre el concesionario de naves (UPD-006-T28). */
    void openShipDealer() {
        if (session.shipMarket == null) {
            session.shipMarket = new ShipMarket(session.marketSeed());
        }
        dealerScreen.enter();
        state = DEALER;
        layoutUi();
        logEvent("{\"event\":\"ship_dealer_open\",\"state\":"
                + state + "}");
    }

    /** Volver del concesionario al interior o a la estación. */
    void closeShipDealer() {
        logEvent("{\"event\":\"ship_dealer_close\"}");
        if (interiorScene != null) {
            interiorManagement = false;
            state = INTERIOR;
        } else if (world.ship.docked) {
            state = DOCKED;
            stationScreen.enter();
        } else {
            state = PLAYING;
        }
        layoutUi();
    }

    /** Compra confirmada por el concesionario, con modulos iniciales opcionales. */
    boolean purchaseShip(ShipOffer offer, int fuelUnits) {
        return purchaseShip(offer, fuelUnits, null);
    }

    boolean purchaseShip(ShipOffer offer, int fuelUnits,
                         com.badlogic.gdx.utils.Array<ShipModuleDef> extras) {
        int extraCost = 0;
        if (extras != null) {
            for (int i = 0; i < extras.size; i++) {
                extraCost += extras.get(i).creditCost;
            }
        }
        if (upgrades.coins() < session.purchaseCost(offer, fuelUnits) + extraCost) {
            return false;
        }
        if (!session.purchaseShip(offer, fuelUnits)) {
            return false;
        }
        if (extras != null) {
            for (int i = 0; i < extras.size; i++) {
                ShipModuleDef def = extras.get(i);
                int slot = upgrades.loadout().freeCompatibleSlot(def,
                        upgrades.shipClass());
                if (slot >= 0) {
                    upgrades.installShipModule(slot, def);
                }
            }
        }
        // D-056: toda compra de nave instala ATRAQUE AUTO gratis.
        if (!upgrades.hasShipModule(ShipModuleDef.DOCKING_AUTOPILOT)) {
            int slot = upgrades.loadout().freeCompatibleSlot(
                    ShipModuleDef.DOCKING_AUTOPILOT, upgrades.shipClass());
            if (slot >= 0 && upgrades.loadout().module(slot) == null) {
                upgrades.loadout().installModule(slot, ShipModuleDef.DOCKING_AUTOPILOT.id);
            }
        }
        if (starterTest && interiorAvatar != null) {
            interiorAvatar.roomId = "hangar";
            interiorAvatar.x = 150f;
            interiorAvatar.y = 470f;
        }
        syncShipModules();
        playSfx(AudioService.Sfx.TRADE);
        saveRun();
        logEvent(String.format(Locale.US,
                "{\"event\":\"ship_buy\",\"id\":\"%s\",\"price\":%d,"
                        + "\"fuel\":%d,\"coins\":%d}",
                offer.spec.id, offer.spec.price + fuelUnits, fuelUnits,
                upgrades.coins()));
        return true;
    }

    /** Nave de servicio para evitar partidas bloqueadas (UPD-006-T31). */
    boolean grantServiceShip() {
        if (!session.grantServiceShip()) {
            return false;
        }
        saveRun();
        logEvent("{\"event\":\"service_ship\",\"debt\":"
                + upgrades.debt() + "}");
        return true;
    }

    /** Aborda la nave comprada desde el hangar (UPD-006-T30). */
    void boardShip() {
        if (!session.hasShip) {
            return;
        }
        if (interiorScene != null) {
            interiorScene = null;
            interiorAvatar = null;
        }
        interiorManagement = false;
        if (world.station != null && !world.dockedAtPlayer) {
            // Salida cinematográfica por la boca de atraque.
            startPullOut();
            return;
        }
        world.ship.docked = false;
        world.dockedAtPlayer = false;
        resetControls();
        state = PLAYING;
        layoutUi();
        saveRun();
        logEvent("{\"event\":\"board_ship\"}");
    }

    /** Salir de la nodriza a pie y volver a la nave (flujo clásico). */
    private void leaveMothershipToShip() {
        if (session.hasShip) {
            boardShip();
        } else {
            logEvent("{\"event\":\"need_ship\"}");
        }
    }

    /** Servicios de la nodriza desde el interior; se completan en UPD-006-T28/T30. */
    private void openMothershipService(Interactable.Action action) {
        if (!session.hasShip || !world.ship.docked) {
            logEvent("{\"event\":\"service_hint\",\"action\":\"" + action.name() + "\"}");
            return;
        }
        interiorService = true;
        stationScreen.enter();
        state = DOCKED;
        layoutUi();
    }

    private void closeInterior() {
        interiorScene = null;
        interiorAvatar = null;
        interiorManagement = false;
        state = PLAYING;
        layoutUi();
    }

    private void drawInterior() {
        float sceneMinX = 0f;
        float sceneMaxX = 0f;
        float sceneMinY = 0f;
        float sceneMaxY = 0f;
        if (interiorScene != null && !interiorScene.rooms.isEmpty()) {
            Room first = interiorScene.rooms.get(0);
            sceneMinX = first.x - first.width * 0.5f;
            sceneMaxX = first.x + first.width * 0.5f;
            sceneMinY = first.y - first.height * 0.5f;
            sceneMaxY = first.y + first.height * 0.5f;
            for (int i = 1; i < interiorScene.rooms.size(); i++) {
                Room room = interiorScene.rooms.get(i);
                sceneMinX = Math.min(sceneMinX, room.x - room.width * 0.5f);
                sceneMaxX = Math.max(sceneMaxX, room.x + room.width * 0.5f);
                sceneMinY = Math.min(sceneMinY, room.y - room.height * 0.5f);
                sceneMaxY = Math.max(sceneMaxY, room.y + room.height * 0.5f);
            }
        }
        float margin = 70f;
        float zoomW = (sceneMaxX - sceneMinX + margin * 2f)
                / Math.max(1f, worldView.getWorldWidth());
        float zoomH = (sceneMaxY - sceneMinY + margin * 2f)
                / Math.max(1f, worldView.getWorldHeight());
        float fit = Math.max(zoomW, zoomH);
        // libGDX: zoom > 1 = alejar, zoom < 1 = acercar. fit ES el zoom que encaja la escena exacta.
        boolean wholeScene = fit <= 2.0f;
        float naturalZoom = wholeScene ? Math.max(0.9f, fit) : 1.45f;
        // D-057/S-143: máximo igualado a la vista normal.
        float zoom = MathUtils.clamp(naturalZoom * userZoomInterior,
                naturalZoom * 0.5f, naturalZoom);
        // Paridad con el port web (UPD-018): la cámara va siempre pegada al
        // avatar, incluso cuando la escena cabe entera (wholeScene).
        float cx = interiorAvatar == null ? (sceneMinX + sceneMaxX) * 0.5f
                : interiorAvatar.x;
        float cy = interiorAvatar == null ? (sceneMinY + sceneMaxY) * 0.5f
                : interiorAvatar.y;
        worldCam.zoom = zoom;
        worldCam.position.set(cx, cy, 0f);
        worldCam.update();
        worldView.apply();
        float ww = worldView.getWorldWidth() * worldCam.zoom;
        float wh = worldView.getWorldHeight() * worldCam.zoom;
        shapes.setProjectionMatrix(worldCam.combined);
        batch.setProjectionMatrix(worldCam.combined);
        beginShapes();
        shapes.setColor(0.028f, 0.040f, 0.072f, 1f);
        shapes.rect(cx - ww * 0.5f, cy - wh * 0.5f, ww, wh);
        // Rejilla tenue de plano para que el interior no quede vacío.
        float grid = 100f;
        shapes.setColor(0.08f, 0.13f, 0.22f, 0.55f);
        float gx0 = (float) Math.floor((cx - ww * 0.5f) / grid) * grid;
        for (float gx = gx0; gx <= cx + ww * 0.5f; gx += grid) {
            shapes.rect(gx, cy - wh * 0.5f, 1.5f, wh);
        }
        float gy0 = (float) Math.floor((cy - wh * 0.5f) / grid) * grid;
        for (float gy = gy0; gy <= cy + wh * 0.5f; gy += grid) {
            shapes.rect(cx - ww * 0.5f, gy, ww, 1.5f);
        }
        interiorRenderer.draw(interiorScene, interiorAvatar, time,
                session.hasShip ? world.ship : null);
        shapes.end();
        batch.begin();
        Visuals.additive(batch);
        interiorRenderer.drawGlow(interiorScene, art, batch, time);
        batch.end();
        Visuals.normal(batch);
        batch.begin();
        interiorRenderer.drawLabels(interiorScene, interiorAvatar);
        batch.end();
    }

    // ---------- dibujo: mundo ----------

    /** Deja el estado de mezcla normal y arranca ShapeRenderer. */
    private void beginShapes() {
        Gdx.gl.glEnable(GL20.GL_BLEND);
        Gdx.gl.glBlendFunc(GL20.GL_SRC_ALPHA, GL20.GL_ONE_MINUS_SRC_ALPHA);
        shapes.begin(ShapeRenderer.ShapeType.Filled);
    }

    private int lastAsteroidDestroyCount;

    /** Test: activa reduceFlash en la preferencia (capturas de accesibilidad). */
    void enableReduceFlashTest() {
        reduceFlashTest = true;
    }

    /** Test: activa reduceMotion en la preferencia (capturas de accesibilidad). */
    void enableReduceMotionTest() {
        reduceMotionTest = true;
    }

    /** Fija el entorno del cielo (galaxia + perfil del sector) para SpaceBackground. */
    private void refreshSkyEnvironment() {
        SectorDef sector = session.currentSector;
        if (sector == null) {
            space.setEnvironment(null, null);
            return;
        }
        GalaxyDef galaxy = session.universe.galaxyOfSector(sector.id);
        space.setEnvironment(galaxy, sector.profile);
        lastAsteroidDestroyCount = 0;
    }

    private void drawWorld() {
        float sx = 0f;
        float sy = 0f;
        if (world.shake > 0.01f) {
            sx = MathUtils.sin(time * 73f) * world.shake;
            sy = MathUtils.cos(time * 91f) * world.shake * 0.7f;
        }
        float camX = world.ship.pos.x + sx;
        float camY = world.ship.pos.y + sy;
        worldCam.zoom = (state == DYING || state == OVER) && !Visuals.reduceMotion
                ? 1f + 0.16f * MathUtils.clamp(deathTimer / 1.5f, 0f, 1f)
                : MathUtils.clamp(userZoomExterior, SaveCodec.ZOOM_EXTERIOR_MIN, SaveCodec.ZOOM_EXTERIOR_MAX);
        worldCam.position.set(camX, camY, 0f);
        worldCam.update();
        worldView.apply();

        float ww = worldView.getWorldWidth() * worldCam.zoom;
        float wh = worldView.getWorldHeight() * worldCam.zoom;
        shapes.setProjectionMatrix(worldCam.combined);
        batch.setProjectionMatrix(worldCam.combined);

        beginShapes();
        space.gradient(camX, camY, ww, wh);
        if (session.currentSector != null) {
            space.farPlanet(camX, camY, session.currentSector.seed, 1f);
        }
        shapes.end();

        batch.begin();
        Visuals.additive(batch);
        space.nebula(camX, camY, ww, wh, 1f, 1.15f);
        space.stars(camX, camY, ww, wh, 1f, 1f);
        space.dust(camX, camY, ww, wh, 1f, 1f);
        space.comets(camX, camY, ww, wh);
        batch.end();
        Visuals.normal(batch);

        beginShapes();
        world.draw(shapes);
        shapes.end();

        batch.begin();
        Visuals.additive(batch);
        world.drawGlow(batch, art);
        batch.end();
        Visuals.normal(batch);
    }

    // ---------- dibujo: HUD y menús (coordenadas de pantalla) ----------

    private void drawHud() {
        hudView.apply();
        float w = hudView.getWorldWidth();
        float h = hudView.getWorldHeight();
        shapes.setProjectionMatrix(hudCam.combined);
        batch.setProjectionMatrix(hudCam.combined);

        if (state == MENU) {
            overlay.drawMenu(w, h);
        } else if (state == DYING) {
            overlay.drawDeathFlourish(w, h);
        } else if (state == DOCKED) {
            if (world.dockedAtPlayer) {
                managementScreen.draw(w, h);
            } else {
                stationScreen.draw(w, h);
            }
        } else if (state == MARKET) {
            marketScreen.draw(w, h);
        } else if (state == MAP) {
            mapScreen.draw(w, h);
        } else if (state == RADAR) {
            radarScreen.draw(w, h);
        } else if (state == LOCAL_MAP) {
            localMapScreen.draw(w, h);
        } else if (state == EQUIPMENT) {
            equipmentScreen.draw(w, h);
        } else if (state == DEALER) {
            dealerScreen.draw(w, h);
        } else if (state == INTRO) {
            intro.draw(w, h, ui, batch, shapes, art, time);
        } else if (state == INTERIOR) {
            if (interiorManagement) {
                managementScreen.draw(w, h);
            } else {
                hud.time = time;
                hud.joyCx = joyCx;
                hud.joyCy = joyCy;
                hud.joyR = joyR;
                hud.knobX = knobX;
                hud.knobY = knobY;
                hud.joyAiming = joyAiming;
                Interactable near = interiorAvatar == null ? null
                        : interiorAvatar.nearest(interiorScene);
                beginShapes();
                shapes.setColor(0.030f, 0.042f, 0.058f, 0.94f);
                shapes.rect(0f, h - 84f * u, w, 84f * u);
                shapes.setColor(Visuals.ACCENT.r, Visuals.ACCENT.g, Visuals.ACCENT.b, 0.70f);
                shapes.rect(0f, h - 86f * u, w, 2f * u);
                shapes.setColor(0f, 0f, 0f, 0.35f);
                shapes.rect(0f, h - 84f * u, w, 2f * u);
                ui.led(24f * u, h - 42f * u, 3f * u, Visuals.GOOD);
                shapes.end();
                batch.begin();
                ui.textLeft("INTERIOR / " + roomName().toUpperCase(java.util.Locale.US),
                        42f * u, h - 34f * u, 0.86f * u, Visuals.TEXT);
                ui.textLeft("MOVIMIENTO CON JOYSTICK O FLECHAS",
                        42f * u, h - 60f * u, 0.60f * u, Visuals.TEXT_DIM);
                ui.textRight("SISTEMA DE A BORDO", w - 24f * u, h - 34f * u,
                        0.60f * u, Visuals.TEXT_OFF);
                batch.end();
                playHud.drawJoystickOnly(w, h);
                if (near != null) {
                    beginShapes();
                    ui.drawButton(btnInteriorAction, Visuals.BTN_PRIMARY, true);
                    shapes.end();
                    batch.begin();
                    ui.drawButtonText(btnInteriorAction, true);
                    batch.end();
                }
                batch.begin();
                ui.textCenteredFit(near == null
                                ? "ACERCATE A UN MODULO O A LA SALIDA"
                                : "TOCA EL BOTON PARA INTERACTUAR",
                        w * 0.5f, 16f * u + 104f * u, 0.68f * u, w - 32f * u,
                        near == null ? Visuals.TEXT_OFF : Visuals.ACCENT);
                batch.end();
            }
        } else {
            hud.state = state;
            hud.runActive = runActive;
            hud.canRecover = canRecoverLegacy();
            hud.time = time;
            hud.throttle = throttle;
            hud.joyCx = joyCx;
            hud.joyCy = joyCy;
            hud.joyR = joyR;
            hud.knobX = knobX;
            hud.knobY = knobY;
            hud.joyAiming = joyAiming;
            hud.pause = btnPause;
            hud.thrust = btnThrust;
            hud.recover = btnRecover;
            hud.dock = btnDock;
            hud.canDock = canDock();
            hud.rescue = btnRescue;
            hud.canRescue = canRescue();
            hud.map = btnMap;
            hud.radar = btnRadar;
            hud.canOpenMap = state == PLAYING && runActive && !rescue.active();
            hud.canOpenRadar = state == PLAYING && runActive && !rescue.active()
                    && upgrades.loadout().hasRadar();
            hud.buildBase = btnBuildBase;
            hud.canBuildBase = canBuildBase();
            hud.rescueActive = rescue.active();
            hud.rescueSeconds = rescue.remaining();
            hud.hasNavigation = upgrades.loadout().hasNavigation();
            if (navTarget != null && !navTarget.alive(world)) {
                navTarget = null;
            }
            hud.navTarget = navTarget;
            hud.dockGuide = state == PLAYING && !world.ship.docked
                    && world.station != null
                    && world.station.distanceToDock(world.ship.pos) < 620f;
            if (hud.dockGuide) {
                hud.dockDistance = world.station.distanceToDock(world.ship.pos);
                hud.dockLateral = world.station.lateralDeviation(
                        world.ship.pos.x, world.ship.pos.y);
                hud.dockAngle = world.station.headingError(world.ship.heading);
                hud.dockSpeed = world.ship.vel.len();
                hud.inDockCorridor = world.station.inDockCorridor(world.ship.pos);
            }
            playHud.draw(w, h);
            if (state == PAUSED) {
                overlay.drawPause(w, h);
            } else if (state == CONFIG) {
                overlay.drawConfig(w, h);
            } else if (state == OVER) {
                overlay.drawOver(w, h);
            }
        }

        Visuals.reduceFlash = upgrades.reduceFlash();
        batch.begin();
        Visuals.normal(batch);
        art.vignette(batch, w, h, 0.30f);
        if ((state == PLAYING || state == PAUSED || state == CONFIG) && world.ship.damageFlash > 0f
                && !Visuals.reduceFlash) {
            float pulse = 0.35f + 0.65f * Math.abs(MathUtils.sin(time * 9f));
            art.vignetteTint(batch, w, h, 1f, 0.16f, 0.22f, 0.34f * pulse);
        }
        batch.end();
    }

    // ---------- ciclo de vida ----------

    @Override
    public void dispose() {
        if (audio != null) {
            audio.dispose();
        }
        if (saves != null) {
            saveRun();
        }
        shapes.dispose();
        batch.dispose();
        font.dispose();
        art.dispose();
    }
}
