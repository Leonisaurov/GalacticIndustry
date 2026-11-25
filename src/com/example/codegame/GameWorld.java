package com.example.codegame;

import com.badlogic.gdx.graphics.Color;
import com.badlogic.gdx.graphics.g2d.SpriteBatch;
import com.badlogic.gdx.graphics.glutils.ShapeRenderer;
import com.badlogic.gdx.math.MathUtils;
import com.badlogic.gdx.math.Vector2;
import com.badlogic.gdx.utils.Array;

import java.util.HashSet;
import java.util.Random;

/**
 * Mundo infinito. El espacio se divide en zonas (chunks) de {@link #CHUNK} unidades; cada zona
 * genera sus meteoritos y bidones con una semilla derivada de sus coordenadas, así que siempre sale igual.
 */
class GameWorld {

    static final float CHUNK = 800f;
    static final int RING = 2;
    static final float SAFE_RADIUS = 320f;
    /** Debe superar la distancia máxima de una zona del anillo (~3400 en la esquina), o las zonas nuevas se vaciarían. */
    static final float DESPAWN_DIST = 3600f;
    static final int MAX_ASTEROIDS = 300;
    /** Probabilidad de que una zona tenga un bidón. */
    static final float FUEL_CHANCE = 0.75f;
    /** Distancia para poder recuperar la nave legado. */
    static final float LEGACY_RECOVERY_RADIUS = 100f;
    /**
     * Fracción de la reserva que los misiles dispersan como fragmentos. El
     * resto se reparte entre pérdida y escombros; es un valor de balance.
     */
    static final float FRAGMENT_SHARE = 0.60f;
    /** Fracción de material que se pierde al romper la roca (ajustable). */
    static final float FRAGMENT_LOSS = 0.25f;
    /** Valores efectivos de balance; se pueden ajustar por pruebas. */
    float fragmentShare = FRAGMENT_SHARE;
    float fragmentLoss = FRAGMENT_LOSS;

    final Upgrades up;
    final Ship ship = new Ship();
    /** Definición del sector activo: límites, semilla y perfil. */
    final SectorDef sector;
    /** Estación personal; puede estar en otro sector y no dibujarse aquí. */
    final PlayerStation playerStation;
    /** true si el acople actual es con la estación personal. */
    boolean dockedAtPlayer;
    /** Estación principal del sector; su posición es fija por ahora. */
    final Station station;
    /** Simulación de mercados; tickea cada 10 s, no por frame. */
    final EconomySim economy = new EconomySim();
    /** Pilotos autónomos del sector; todavía no se renderizan. */
    final AgentRoster agents = new AgentRoster(GameData.INITIAL_AGENTS);
    /** Tráfico cosmético de la estación; no colisiona ni afecta a la economía. */
    final StationTraffic traffic = new StationTraffic();
    /** Referencia al soporte vital de la sesión; opcional en pruebas aisladas. */
    LifeSupport lifeSupport;
    /** Restos de la nave del personaje anterior, en el punto de muerte. */
    boolean legacyWreck;
    final Vector2 legacyWreckPos = new Vector2();
    float legacyWreckHeading;
    float legacyWreckHull;
    final float[] legacyWreckParts = new float[Ship.PART_COUNT];
    /** Clase real de la nave que dejó el resto (el desguace no es siempre MINER). */
    ShipClassDef legacyWreckClass = ShipClassDef.MINER;
    final Array<Asteroid> asteroids = new Array<>();
    final Array<Missile> missiles = new Array<>();
    final Array<FuelPickup> fuel = new Array<>();
    /** Mineral disperso por los misiles, recuperable al acercarse. */
    final Array<OreFragment> fragments = new Array<>();
    final Effects fx = new Effects();
    /** Campo de contención de la estación (UPD-006-T04). */
    final ContainmentField containment = new ContainmentField();
    /** Piloto automático activado por un toque sobre un bidón o un meteorito. */
    final Autopilot pilot = new Autopilot();

    int coinsEarned;
    int score;
    int wave = 1;
    float elapsed;
    /** Magnitud del temblor de cámara, en unidades del mundo. */
    float shake;
    /** Modo de pruebas: la nave no recibe dano al chocar. */
    boolean immortal;
    /** Impactos absorbidos por el modo inmortal (telemetría de pruebas). */
    int ignoredHits;
    /** Mineral extraído en este frame; va a la bodega de la nave. */
    int minedThisFrame;
    private float deathTimer;
    private int deathStage;

    private static final Color SPARK_WARM = new Color(1f, 0.72f, 0.30f, 1f);
    private static final Color SPARK_WHITE = new Color(1f, 1f, 0.90f, 1f);
    private static final Color SPARK_GREEN = new Color(0.40f, 1f, 0.60f, 1f);
    private static final Color SHOCK_GOLD = new Color(1f, 0.85f, 0.45f, 1f);
    private static final Color SHOCK_GREEN = new Color(0.40f, 1f, 0.60f, 1f);
    private static final Color EXPLOSION_ORANGE = new Color(1f, 0.50f, 0.20f, 1f);
    private static final Color TRAIL_ORANGE = new Color(1f, 0.55f, 0.18f, 1f);
    private static final Color GOLD_TRAIL = new Color(1f, 0.78f, 0.36f, 1f);
    private static final Color WING_SMOKE = new Color(0.38f, 0.38f, 0.44f, 1f);
    private static final Color WING_DEBRIS = new Color(0.70f, 0.70f, 0.75f, 1f);
    private static final Color LEAK_GAS = new Color(0.72f, 0.88f, 1f, 1f);
    private static final Color FLASH_AMBER = new Color(1f, 0.72f, 0.25f, 1f);
    private static final Color BURST_DEEP_RED = new Color(0.95f, 0.20f, 0.12f, 1f);
    private static final Color BURST_EMBER = new Color(0.75f, 0.35f, 0.18f, 1f);
    private static final Color BURST_SYSTEM_DOWN = new Color(1f, 0.38f, 0.25f, 1f);
    private static final Color FLASH_SYSTEM_DOWN = new Color(1f, 0.45f, 0.2f, 1f);
    private static final Color FLASH_FIRE = new Color(1f, 0.85f, 0.4f, 1f);
    private static final Color BURST_GREY = new Color(0.8f, 0.8f, 0.8f, 1f);
    private static final Color BURST_WING_DAMAGE = new Color(1f, 0.32f, 0.42f, 1f);

    /** Hit-stop: congela el mundo unos frames tras un impacto fuerte (MyGame escala dt). */
    float hitStop = 0f;
    /** Asteroides destruidos (telemetria para audio proporcional). */
    int destroyedAsteroids = 0;
    /** Tamano del ultimo asteroide destruido (0=P, 1=M, 2=G). */
    int lastDestroyedSize = 0;
    private final HashSet<Long> generated = new HashSet<>();
    private final Vector2 tmp = new Vector2();

    /** Zonas ya generadas; lo usa SaveCodec para restaurar el sector sin regenerar. */
    HashSet<Long> generatedChunks() {
        return generated;
    }

    GameWorld(Upgrades up) {
        this(up, GameData.newUniverse().defaultSector(), null, new PlayerStation());
    }

    GameWorld(Upgrades up, SectorDef sector) {
        this(up, sector, null, new PlayerStation());
    }

    GameWorld(Upgrades up, SectorDef sector, GalaxyDef galaxy) {
        this(up, sector, galaxy, new PlayerStation());
    }

    GameWorld(Upgrades up, SectorDef sector, GalaxyDef galaxy,
              PlayerStation playerStation) {
        this.up = up;
        this.playerStation = playerStation != null ? playerStation
                : new PlayerStation();
        this.sector = sector != null ? sector
                : GameData.newUniverse().defaultSector();
        GalaxyDef owner = galaxy != null ? galaxy
                : GameData.newUniverse().galaxyOfSector(this.sector.id);
        StationDef stationDef = this.sector.station(0);
        if (stationDef == null) {
            stationDef = GameData.MOTHERSHIP;
        }
        this.station = new Station(stationDef, GameData.MOTHERSHIP_X,
                GameData.MOTHERSHIP_Y, GameData.newMarket(owner));
    }

    /** Mitad del ancho del sector; el mundo está centrado en (0,0). */
    float halfWidth() {
        return sector.width * 0.5f;
    }

    /** Mitad del alto del sector. */
    float halfHeight() {
        return sector.height * 0.5f;
    }

    /** La sesión conecta su soporte vital para fugas y avisos visuales. */
    void attachLifeSupport(LifeSupport lifeSupport) {
        this.lifeSupport = lifeSupport;
    }

    void start() {
        pilot.cancel();
        ship.reset(up, 0f, 0f);
        asteroids.clear();
        missiles.clear();
        fuel.clear();
        fragments.clear();
        fx.clear();
        containment.clear();
        generated.clear();
        coinsEarned = 0;
        score = 0;
        wave = 1;
        elapsed = 0f;
        shake = 0f;
        economy.reset();
        agents.createInitial(GameData.INITIAL_AGENTS);
        traffic.reset();
        deathTimer = 0f;
        deathStage = 0;
        ignoredHits = 0;
        minedThisFrame = 0;
        legacyWreck = false;
        legacyWreckPos.setZero();
        legacyWreckHeading = 0f;
        legacyWreckHull = 0f;
        legacyWreckClass = ShipClassDef.MINER;
        updateChunks();
    }

    /** Registra la nave del personaje muerto como resto persistente. */
    void markLegacyWreck(Ship wreck) {
        if (wreck == null) {
            return;
        }
        legacyWreck = true;
        legacyWreckPos.set(wreck.pos);
        legacyWreckHeading = wreck.heading;
        legacyWreckHull = wreck.part[Ship.HULL];
        legacyWreckClass = wreck.shipClass != null ? wreck.shipClass : ShipClassDef.MINER;
        System.arraycopy(wreck.part, 0, legacyWreckParts, 0, Ship.PART_COUNT);
    }

    /** Distancia actual a la nave legado, o -1 si no existe. */
    float legacyDistance(Vector2 point) {
        return legacyWreck && point != null ? point.dst(legacyWreckPos) : -1f;
    }

    /**
     * Recupera la nave legado si el jugador está cerca. Devuelve los créditos
     * de desguace, o -1 si no se puede recuperar.
     */
    int recoverLegacyWreck(Vector2 playerPos) {
        if (!legacyWreck || playerPos == null
                || playerPos.dst(legacyWreckPos) > LEGACY_RECOVERY_RADIUS) {
            return -1;
        }
        int salvage = 0;
        for (int i = Ship.ENGINE; i < Ship.PART_COUNT; i++) {
            salvage += Math.round(legacyWreckParts[i] * 0.10f);
        }
        salvage = Math.max(10, Math.min(90, salvage));
        legacyWreck = false;
        return salvage;
    }

    /** Copia el estado persistente del mundo y deja la nave del guardado como resto. */
    void copyWorldFrom(GameWorld other) {
        if (other == null) {
            return;
        }
        generated.clear();
        generated.addAll(other.generated);
        asteroids.clear();
        asteroids.addAll(other.asteroids);
        fuel.clear();
        fuel.addAll(other.fuel);
        fragments.clear();
        fragments.addAll(other.fragments);
        agents.clear();
        agents.agents.addAll(other.agents.agents);
        legacyWreck = true;
        legacyWreckPos.set(other.ship.pos);
        legacyWreckHeading = other.ship.heading;
        legacyWreckHull = other.ship.part[Ship.HULL];
        legacyWreckClass = other.ship.shipClass != null ? other.ship.shipClass : ShipClassDef.MINER;
        System.arraycopy(other.ship.part, 0, legacyWreckParts, 0, Ship.PART_COUNT);
    }

    /**
     * Prepara la nave de un personaje nuevo sin reiniciar el mundo: conserva
     * asteroides, bidones, chunks y restos; solo resetea la nave y los contadores.
     */
    void startNewCharacter(float x, float y) {
        pilot.cancel();
        ship.reset(up, x, y);
        missiles.clear();
        fx.clear();
        coinsEarned = 0;
        score = 0;
        elapsed = 0f;
        wave = 1;
        shake = 0f;
        ignoredHits = 0;
        minedThisFrame = 0;
        deathTimer = 0f;
        deathStage = 0;
        updateChunks();
    }

    boolean isOver() {
        return !immortal && ship.hullGone();
    }

    /** Inicia la secuencia de destrucción de la nave: explosión, ondas y temblor. */
    void beginDeath() {
        deathTimer = 0f;
        deathStage = 0;
        pilot.cancel();
        fx.clear();
        ship.wrecked = true;
        addShake(28f);
        if (!Visuals.reduceFlash) {
            fx.flash(ship.pos.x, ship.pos.y, Color.WHITE, 34f, 0.16f);
            fx.flash(ship.pos.x, ship.pos.y, FLASH_AMBER, 22f, 0.22f);
        }
        for (int i = 0; i < 6; i++) {
            fx.trail(ship.pos.x + MathUtils.random(-9f, 9f),
                    ship.pos.y + MathUtils.random(-9f, 9f),
                    MathUtils.random(-26f, 26f), MathUtils.random(-26f, 26f),
                    WING_SMOKE, 4.6f, 0.75f, Effects.Category.LEAK);
        }
        fx.shock(ship.pos.x, ship.pos.y, SHOCK_GOLD, 250f);
        fx.shock(ship.pos.x, ship.pos.y, SPARK_WHITE, 150f);
        fx.burst(ship.pos.x, ship.pos.y, SPARK_WHITE, 34, 430f, Effects.Category.DEATH);
        fx.burst(ship.pos.x, ship.pos.y, EXPLOSION_ORANGE, 46, 330f, Effects.Category.DEATH);
        fx.burst(ship.pos.x, ship.pos.y, BURST_DEEP_RED, 28, 260f, Effects.Category.DEATH);
    }

    /** Avanza solo los efectos de la explosión final; el resto del mundo queda congelado. */
    void updateDeath(float dt) {
        deathTimer += dt;
        fx.update(dt);
        shake = Math.max(0f, shake - dt * 26f);
        if (deathStage == 0 && deathTimer > 0.20f) {
            deathStage = 1;
            float ox = ship.pos.x + MathUtils.random(-16f, 16f);
            float oy = ship.pos.y + MathUtils.random(-16f, 16f);
            fx.shock(ox, oy, EXPLOSION_ORANGE, 170f);
            fx.burst(ox, oy, EXPLOSION_ORANGE, 26, 260f, Effects.Category.DEATH);
            fx.burst(ox, oy, SPARK_WARM, 16, 220f, Effects.Category.DEATH);
            addShake(16f);
        }
        if (deathStage == 1 && deathTimer > 0.55f) {
            deathStage = 2;
            float ox = ship.pos.x + MathUtils.random(-24f, 24f);
            float oy = ship.pos.y + MathUtils.random(-24f, 24f);
            fx.shock(ox, oy, SHOCK_GOLD, 120f);
            fx.burst(ox, oy, EXPLOSION_ORANGE, 18, 190f, Effects.Category.DEATH);
            fx.burst(ox, oy, SPARK_WHITE, 10, 160f, Effects.Category.DEATH);
            addShake(9f);
        }
        if (deathStage == 2 && deathTimer > 0.95f) {
            deathStage = 3;
            float ox = ship.pos.x + MathUtils.random(-30f, 30f);
            float oy = ship.pos.y + MathUtils.random(-30f, 30f);
            fx.shock(ox, oy, EXPLOSION_ORANGE, 95f);
            fx.burst(ox, oy, EXPLOSION_ORANGE, 14, 160f, Effects.Category.DEATH);
            fx.burst(ox, oy, SPARK_WARM, 10, 130f, Effects.Category.DEATH);
            addShake(6f);
        }
        if (deathStage == 3 && deathTimer > 1.35f) {
            deathStage = 4;
            fx.burst(ship.pos.x, ship.pos.y, BURST_EMBER, 10, 100f, Effects.Category.DEATH);
        }
    }

    /** Estado de la partida en texto (nave, partes, contadores, zonas, meteoritos y bidones). */
    String serialize() {
        StringBuilder sb = new StringBuilder();
        sb.append("ship ").append(ship.pos.x).append(' ').append(ship.pos.y).append(' ')
                .append(ship.vel.x).append(' ').append(ship.vel.y).append(' ')
                .append(ship.heading).append(' ').append(ship.fuel).append(' ')
                .append(ship.part[Ship.HULL]).append(' ')
                .append(ship.invulnerable).append('\n');
        sb.append("parts");
        for (int i = 0; i < Ship.PART_COUNT; i++) {
            sb.append(' ').append(ship.part[i]);
        }
        sb.append('\n');
        sb.append("world ").append(coinsEarned).append(' ').append(score).append(' ')
                .append(elapsed).append('\n');
        sb.append("chunks");
        for (Long k : generated) {
            sb.append(' ').append(k);
        }
        sb.append('\n');
        for (int i = 0; i < asteroids.size; i++) {
            Asteroid a = asteroids.get(i);
            sb.append("a ").append(a.pos.x).append(' ').append(a.pos.y).append(' ')
                    .append(a.vel.x).append(' ').append(a.vel.y).append(' ')
                    .append(a.size).append(' ').append(a.hp).append(' ')
                    .append(a.type.name()).append(' ').append(a.reserve).append(' ')
                    .append(a.maxReserve).append('\n');
        }
        for (int i = 0; i < fuel.size; i++) {
            FuelPickup f = fuel.get(i);
            sb.append("f ").append(f.pos.x).append(' ').append(f.pos.y).append(' ')
                    .append(f.life()).append('\n');
        }
        for (int i = 0; i < fragments.size; i++) {
            OreFragment o = fragments.get(i);
            sb.append("o ").append(o.pos.x).append(' ').append(o.pos.y).append(' ')
                    .append(o.vel.x).append(' ').append(o.vel.y).append(' ')
                    .append(o.commodity.name()).append(' ').append(o.amount).append(' ')
                    .append(o.life()).append('\n');
        }
        return sb.toString();
    }

    /** Restaura una partida guardada con {@link #serialize()}. Devuelve false si el texto no es válido. */
    boolean restore(String text) {
        try {
            float x = 0f, y = 0f, vx = 0f, vy = 0f, heading = 90f, fuelLeft = 0f;
            float hull = -1f, invuln = 0f;
            int coins = 0, pts = 0;
            float time = 0f;
            float[] parts = new float[Ship.PART_COUNT];
            for (int i = 0; i < parts.length; i++) {
                parts[i] = i == Ship.HULL ? -1f : Ship.PART_MAX;
            }
            HashSet<Long> chunks = new HashSet<>();
            Array<Asteroid> rocks = new Array<>();
            Array<FuelPickup> cells = new Array<>();
            Array<OreFragment> ores = new Array<>();

            for (String line : text.split("\n")) {
                if (line.isEmpty()) {
                    continue;
                }
                String[] p = line.split(" ");
                if (p[0].equals("ship")) {
                    x = Float.parseFloat(p[1]);
                    y = Float.parseFloat(p[2]);
                    vx = Float.parseFloat(p[3]);
                    vy = Float.parseFloat(p[4]);
                    heading = Float.parseFloat(p[5]);
                    fuelLeft = Float.parseFloat(p[6]);
                    hull = Float.parseFloat(p[7]);
                    invuln = Float.parseFloat(p[8]);
                } else if (p[0].equals("parts")) {
                    for (int i = 0; i < Ship.PART_COUNT && i + 1 < p.length; i++) {
                        parts[i] = Float.parseFloat(p[i + 1]);
                    }
                } else if (p[0].equals("world")) {
                    coins = Integer.parseInt(p[1]);
                    pts = Integer.parseInt(p[2]);
                    time = Float.parseFloat(p[3]);
                } else if (p[0].equals("chunks")) {
                    for (int i = 1; i < p.length; i++) {
                        chunks.add(Long.parseLong(p[i]));
                    }
                } else if (p[0].equals("a")) {
                    int size = Integer.parseInt(p[5]);
                    AsteroidType type = p.length >= 8
                            ? AsteroidType.byName(p[7]) : AsteroidType.C;
                    int reserve = p.length >= 9 ? Integer.parseInt(p[8]) : -1;
                    int maxReserve = p.length >= 10 ? Integer.parseInt(p[9]) : reserve;
                    float ax = Float.parseFloat(p[1]);
                    float ay = Float.parseFloat(p[2]);
                    Asteroid a = new Asteroid(ax, ay, size, type, reserve, maxReserve,
                            Asteroid.seedFrom(ax, ay, size, type));
                    a.vel.set(Float.parseFloat(p[3]), Float.parseFloat(p[4]));
                    a.hp = Integer.parseInt(p[6]);
                    rocks.add(a);
                } else if (p[0].equals("f")) {
                    cells.add(new FuelPickup(Float.parseFloat(p[1]), Float.parseFloat(p[2]),
                            Float.parseFloat(p[3])));
                } else if (p[0].equals("o")) {
                    Commodity commodity = Commodity.byDisplayName(p[5]);
                    if (commodity != null) {
                        ores.add(new OreFragment(Float.parseFloat(p[1]),
                                Float.parseFloat(p[2]), commodity,
                                Integer.parseInt(p[6]),
                                Float.parseFloat(p[3]), Float.parseFloat(p[4]),
                                Float.parseFloat(p[7])));
                    }
                }
            }
            if (hull < 0f) {
                return false;
            }

            // Solo se modifica el mundo cuando todo el texto se ha leído bien.
            ship.reset(up, x, y);
            ship.vel.set(vx, vy);
            ship.heading = heading;
            ship.dir.set(MathUtils.cosDeg(heading), MathUtils.sinDeg(heading));
            ship.part[Ship.HULL] = Math.min(hull, ship.maxHull);
            for (int i = 1; i < Ship.PART_COUNT; i++) {
                ship.part[i] = MathUtils.clamp(parts[i], 0f, Ship.PART_MAX);
            }
            ship.syncFuel(up);
            ship.fuel = Math.min(fuelLeft, ship.maxFuel);
            ship.invulnerable = invuln;
            coinsEarned = coins;
            score = pts;
            elapsed = time;
            wave = 1 + (int) (elapsed / 45f);
            generated.clear();
            generated.addAll(chunks);
            asteroids.clear();
            asteroids.addAll(rocks);
            fuel.clear();
            fuel.addAll(cells);
            fragments.clear();
            fragments.addAll(ores);
            missiles.clear();
            fx.clear();
            pilot.cancel();
            shake = 0f;
            return true;
        } catch (RuntimeException e) {
            System.err.println("GameWorld.restoreSnapshot: " + e);
            return false;
        }
    }

    /** Avanza la simulación con los controles de un fotograma. */
    void update(float dt, Controls c) {
        elapsed += dt;
        wave = 1 + (int) (elapsed / 45f);
        station.update(dt);
        traffic.update(dt, ship.pos, station, fx);
        economy.update(dt, this);

        if (pilot.active()) {
            pilot.steer(c, this, dt);
            if (pilot.mode() != Autopilot.MINE) {
                ship.laser.stop();
            }
        }
        ship.update(dt, up, c);
        clampToSector();
        boolean laserMining = ship.laser.active && ship.laser.canMine(ship, ship.capacitor);
        if (laserMining) {
            minedThisFrame = ship.laser.tick(dt, ship, ship.capacitor, ship.cargo);
            emitMiningSparks();
        } else {
            minedThisFrame = 0;
        }
        if (ship.systemDownEvent >= 0) {
            ship.systemDownEvent = -1;
            fx.burst(ship.pos.x, ship.pos.y, BURST_SYSTEM_DOWN, 16, 210f,
                    Effects.Category.IMPACT);
            fx.flash(ship.pos.x, ship.pos.y, FLASH_SYSTEM_DOWN, 12f, 0.14f);
        }
        boolean tractorPulling = ship.tractor.update(dt, ship, fragments);
        if (!laserMining) {
            if (tractorPulling) {
                ship.capacitor.drain(TractorBeam.DRAIN_PER_SEC * dt);
            } else {
                ship.capacitor.update(dt, false);
            }
        }
        if (lifeSupport != null) {
            lifeSupport.updateLeak(ship);
        }
        emitLeak(dt);
        emitWingDamage(dt);
        if (c.fire && ship.canFire()) {
            missiles.add(ship.fire(up));
            float mx = ship.pos.x + ship.dir.x * Ship.RADIUS;
            float my = ship.pos.y + ship.dir.y * Ship.RADIUS;
            fx.flash(mx, my, FLASH_FIRE, 9f, 0.10f);
            fx.burst(mx, my, SPARK_WARM, 4, 130f, Effects.Category.IMPACT);
        }
        if (ship.thrusting) {
            float ex = ship.pos.x - ship.dir.x * Ship.RADIUS * 1.32f;
            float ey = ship.pos.y - ship.dir.y * Ship.RADIUS * 1.32f;
            // GASOLINA >= 3: estela con matiz dorado.
            Color trail = ship.visualLevel(ShipLoadout.GASOLINA) >= 3 ? GOLD_TRAIL : TRAIL_ORANGE;
            fx.trail(ex, ey, -ship.dir.x * 40f + ship.vel.x * 0.15f,
                    -ship.dir.y * 40f + ship.vel.y * 0.15f, trail, 3.4f, 0.36f, Effects.Category.ENGINE);
        }
        shake = Math.max(0f, shake - dt * 42f);

        updateMissiles(dt);
        updateAsteroids(dt);
        updateFuel(dt);
        updateFragments(dt);
        boolean fieldWasActive = station.energy.active();
        containment.update(dt, this);
        station.energy.update(dt, fieldWasActive);
        collideShipStation();
        collideShipAsteroids();
        collideShipFuel();
        collideShipFragments();
        collideMissilesAsteroids();
        fx.update(dt);
        updateChunks();
    }

    /**
     * Colisión de la nave con el casco de la estación (UPD-006-T03). El
     * corredor de atraque es la única excepción: dentro de él no hay casco.
     * Fuera, el impacto empuja la nave, anula la velocidad entrante y aplica
     * daño proporcional a la velocidad relativa.
     */
    private void collideShipStation() {
        if (station == null || ship == null || ship.docked) {
            return;
        }
        if (station.inDockCorridor(ship.pos)) {
            return;
        }
        float minDist = station.def.radius + Ship.RADIUS;
        float dx = ship.pos.x - station.pos.x;
        float dy = ship.pos.y - station.pos.y;
        float dist = (float) Math.sqrt(dx * dx + dy * dy);
        if (dist >= minDist) {
            return;
        }
        float nx;
        float ny;
        if (dist < 0.001f) {
            nx = 0f;
            ny = 1f;
        } else {
            nx = dx / dist;
            ny = dy / dist;
        }
        float speed = ship.vel.len();
        ship.pos.set(station.pos.x + nx * (minDist + 0.5f),
                station.pos.y + ny * (minDist + 0.5f));
        float vn = ship.vel.x * nx + ship.vel.y * ny;
        if (vn < 0f) {
            ship.vel.x -= 1.65f * vn * nx;
            ship.vel.y -= 1.65f * vn * ny;
        }
        if (immortal) {
            ignoredHits++;
            fx.burst(ship.pos.x, ship.pos.y, SPARK_WARM, 8, 150f, Effects.Category.DEATH);
            ship.invulnerable = Math.max(ship.invulnerable, 0.4f);
            return;
        }
        if (ship.invulnerable > 0f) {
            return;
        }
        // Umbral: por debajo de 45 u/s solo se empuja y se avisa con chispas.
        float damage = MathUtils.clamp((speed - 45f) * 0.42f, 0f, 38f);
        if (damage > 0.5f) {
            ship.damage(Ship.HULL, damage);
            if (lifeSupport != null) {
                lifeSupport.onHullDamage(ship, damage);
            }
        }
        ship.invulnerable = 1.2f;
        addShake(damage > 0.5f ? 16f : 7f);
        if (damage > 0.5f) {
            hitStop = 0.09f;
        }
        fx.burst(ship.pos.x, ship.pos.y, SPARK_WARM, 14, 210f, Effects.Category.IMPACT);
        fx.burst(ship.pos.x, ship.pos.y, SPARK_WHITE, 6, 160f, Effects.Category.IMPACT);
        fx.shock(ship.pos.x, ship.pos.y, SHOCK_GOLD, 90f);
    }

    /**
     * Mantiene la nave dentro de los límites del sector. Al tocar el borde se
     * anula la componente de velocidad hacia fuera; no hay wraparound.
     */
    private void clampToSector() {
        float hw = halfWidth() - Ship.RADIUS;
        float hh = halfHeight() - Ship.RADIUS;
        if (ship.pos.x < -hw) {
            ship.pos.x = -hw;
            if (ship.vel.x < 0f) {
                ship.vel.x = 0f;
            }
        } else if (ship.pos.x > hw) {
            ship.pos.x = hw;
            if (ship.vel.x > 0f) {
                ship.vel.x = 0f;
            }
        }
        if (ship.pos.y < -hh) {
            ship.pos.y = -hh;
            if (ship.vel.y < 0f) {
                ship.vel.y = 0f;
            }
        } else if (ship.pos.y > hh) {
            ship.pos.y = hh;
            if (ship.vel.y > 0f) {
                ship.vel.y = 0f;
            }
        }
    }

    /** Versión con teclas y botones: izquierda/derecha giran, acelerar a plena potencia. */
    void update(float dt, boolean left, boolean right, boolean thrust, boolean fire) {
        Controls c = new Controls();
        c.turn = left ? 1f : right ? -1f : 0f;
        c.thrust = thrust ? 1f : 0f;
        c.fire = fire;
        update(dt, c);
    }

    private void updateMissiles(float dt) {
        for (int i = missiles.size - 1; i >= 0; i--) {
            Missile m = missiles.get(i);
            if (!m.update(dt)) {
                missiles.removeIndex(i);
            } else {
                fx.trail(m.pos.x, m.pos.y, -m.vel.x * 0.07f, -m.vel.y * 0.07f,
                        TRAIL_ORANGE, 2.4f, 0.28f, Effects.Category.MISSILE);
            }
        }
    }

    private void updateAsteroids(float dt) {
        for (int i = asteroids.size - 1; i >= 0; i--) {
            Asteroid a = asteroids.get(i);
            a.update(dt);
            if (a.depleted()) {
                asteroids.removeIndex(i);
                continue;
            }
            if (a.pos.dst2(ship.pos) > DESPAWN_DIST * DESPAWN_DIST) {
                asteroids.removeIndex(i);
            }
        }
    }

    private void updateFuel(float dt) {
        for (int i = fuel.size - 1; i >= 0; i--) {
            if (!fuel.get(i).update(dt)) {
                fuel.removeIndex(i);
            }
        }
    }

    private void updateFragments(float dt) {
        for (int i = fragments.size - 1; i >= 0; i--) {
            OreFragment f = fragments.get(i);
            if (!f.update(dt) || f.pos.dst2(ship.pos) > DESPAWN_DIST * DESPAWN_DIST) {
                fragments.removeIndex(i);
            }
        }
    }

    /** Recoge los fragmentos que la nave toca; si la bodega está llena, siguen en el espacio. */
    private void collideShipFragments() {
        float fragMinDist = OreFragment.RADIUS + Ship.RADIUS + OreFragment.CAPTURE_PAD;
        float fragMinDist2 = fragMinDist * fragMinDist;
        for (int i = fragments.size - 1; i >= 0; i--) {
            OreFragment f = fragments.get(i);
            if (f.pos.dst2(ship.pos) > fragMinDist2) {
                continue;
            }
            if (f.collect(ship.cargo)) {
                fx.burst(f.pos.x, f.pos.y, OreFragment.colorFor(f.commodity), 8, 120f, Effects.Category.IMPACT);
                fx.burst(f.pos.x, f.pos.y, SPARK_WHITE, 3, 80f, Effects.Category.IMPACT);
                fragments.removeIndex(i);
            }
        }
    }

    /** Punto de impacto del haz sobre la roca, dentro de su borde visible. */
    private float laserImpactX(Asteroid a) {
        float dx = a.pos.x - ship.pos.x;
        float dy = a.pos.y - ship.pos.y;
        float len = (float) Math.sqrt(dx * dx + dy * dy);
        if (len < 0.001f) {
            return a.pos.x;
        }
        return a.pos.x - dx / len * a.radius * 0.85f;
    }

    private float laserImpactY(Asteroid a) {
        float dx = a.pos.x - ship.pos.x;
        float dy = a.pos.y - ship.pos.y;
        float len = (float) Math.sqrt(dx * dx + dy * dy);
        if (len < 0.001f) {
            return a.pos.y;
        }
        return a.pos.y - dy / len * a.radius * 0.85f;
    }

    /** Chispas y partículas de mineral en el punto de impacto del láser. */
    private void emitMiningSparks() {
        Asteroid target = ship.laser.target;
        if (target == null || target.depleted()) {
            return;
        }
        float ix = laserImpactX(target);
        float iy = laserImpactY(target);
        Color beam = Visuals.laserColor(target.type);
        fx.trail(ix, iy, -ship.dir.x * 18f, -ship.dir.y * 18f, beam, 2.2f, 0.22f, Effects.Category.IMPACT);
        if (MathUtils.random() < 0.28f) {
            Color mineral = OreFragment.colorFor(target.type.minerals[0]);
            fx.trail(ix, iy, MathUtils.random(-40f, 40f), MathUtils.random(-40f, 40f),
                    mineral, 2.6f, 0.30f, Effects.Category.IMPACT);
        }
    }

    private void collideShipAsteroids() {
        if (immortal) {
            // Modo de pruebas: los impactos no hacen daño; se consume la roca para
            // que la nave no se quede atascada dentro de ella.
            for (int i = asteroids.size - 1; i >= 0; i--) {
                Asteroid a = asteroids.get(i);
                if (a.hit(ship.pos, Ship.RADIUS)) {
                    ignoredHits++;
                    fx.burst(a.pos.x, a.pos.y, SPARK_WARM, 8, 150f, Effects.Category.IMPACT);
                    asteroids.removeIndex(i);
                    return;
                }
            }
            return;
        }
        if (ship.invulnerable > 0f) {
            return;
        }
        for (int i = asteroids.size - 1; i >= 0; i--) {
            Asteroid a = asteroids.get(i);
            if (a.hit(ship.pos, Ship.RADIUS)) {
                damageShip(a);
                ship.invulnerable = 1.5f;
                addShake(20f);
                fx.burst(ship.pos.x, ship.pos.y, EXPLOSION_ORANGE, 22, 340f, Effects.Category.IMPACT);
                fx.burst(ship.pos.x, ship.pos.y, SPARK_WHITE, 8, 220f, Effects.Category.IMPACT);
                fx.shock(ship.pos.x, ship.pos.y, SHOCK_GOLD, 130f);
                fx.burst(a.pos.x, a.pos.y, BURST_GREY, 14, 220f, Effects.Category.IMPACT);
                hitStop = 0.09f;
                asteroids.removeIndex(i);
                return;
            }
        }
    }

    /**
     * Un impacto siempre muerde el casco y ademas dana un sistema al azar.
     * El casco a cero destruye la nave; los sistemas a cero aplican su penalizacion.
     */
    private void damageShip(Asteroid a) {
        float base = a.size == Asteroid.SMALL ? 14f : a.size == Asteroid.MEDIUM ? 24f : 36f;
        ship.damage(Ship.HULL, base * MathUtils.random(0.85f, 1.20f));
        if (lifeSupport != null) {
            lifeSupport.onHullDamage(ship, base);
        }
        int system = Ship.ENGINE + MathUtils.random(0, Ship.PART_COUNT - 2);
        boolean wasOk = ship.part[system] > 0f;
        ship.damage(system, base * MathUtils.random(0.70f, 1.30f));
        if (wasOk && ship.part[system] <= 0f) {
            // Aviso extra cuando un sistema queda fuera de servicio.
            if (system == Ship.WING_LEFT || system == Ship.WING_RIGHT) {
                fx.burst(ship.pos.x, ship.pos.y, WING_DEBRIS, 18, 260f, Effects.Category.IMPACT);
                fx.burst(ship.pos.x, ship.pos.y, EXPLOSION_ORANGE, 10, 180f, Effects.Category.IMPACT);
            }
            fx.burst(ship.pos.x, ship.pos.y, BURST_WING_DAMAGE, 16, 240f, Effects.Category.IMPACT);
            fx.shock(ship.pos.x, ship.pos.y, SHOCK_GOLD, 90f);
        }
    }

    /** Gas escapando del casco dañado; más denso cuando hay brecha crítica. */
    private void emitLeak(float dt) {
        if (lifeSupport == null || lifeSupport.leak <= 0.01f) {
            return;
        }
        float rate = (lifeSupport.breach ? 9f : 4f) + lifeSupport.leak * 0.8f;
        if (MathUtils.random() > Math.min(1f, dt * rate)) {
            return;
        }
        float angle = MathUtils.random(360f);
        float ox = MathUtils.cosDeg(angle) * Ship.RADIUS * 0.9f;
        float oy = MathUtils.sinDeg(angle) * Ship.RADIUS * 0.9f;
        fx.trail(ship.pos.x + ox, ship.pos.y + oy,
                -ship.dir.x * 24f + ox * 1.8f, -ship.dir.y * 24f + oy * 1.8f,
                LEAK_GAS, lifeSupport.breach ? 3.2f : 2.4f,
                lifeSupport.breach ? 0.55f : 0.38f, Effects.Category.LEAK);
    }

    /** Humo y chispas desde el muñón de cada ala perdida. */
    private void emitWingDamage(float dt) {        if (ship.part[Ship.WING_LEFT] > 0f && ship.part[Ship.WING_RIGHT] > 0f) {
            return;
        }
        float size = Ship.RADIUS * 1.28f;
        float c = MathUtils.cosDeg(ship.heading);
        float sn = MathUtils.sinDeg(ship.heading);
        if (ship.part[Ship.WING_LEFT] <= 0f) {
            emitWingSmoke(0.42f, c, sn, size, dt);
        }
        if (ship.part[Ship.WING_RIGHT] <= 0f) {
            emitWingSmoke(-0.42f, c, sn, size, dt);
        }
    }

    private void emitWingSmoke(float lateral, float c, float sn, float size, float dt) {
        if (MathUtils.random() > dt * 13f) {
            return;
        }
        float wx = ship.pos.x - lateral * sn * size;
        float wy = ship.pos.y + lateral * c * size;
        float vx = -ship.dir.x * 35f + ship.vel.x * 0.20f;
        float vy = -ship.dir.y * 35f + ship.vel.y * 0.20f;
        fx.trail(wx, wy, vx, vy, WING_SMOKE, 3.2f, 0.55f, Effects.Category.IMPACT);
        if (MathUtils.random() < 0.35f) {
            fx.trail(wx, wy, vx * 1.2f, vy * 1.2f, SPARK_WARM, 2.2f, 0.30f, Effects.Category.IMPACT);
        }
    }

    private void collideShipFuel() {
        float fuelMinDist = FuelPickup.RADIUS + Ship.RADIUS + FuelPickup.CAPTURE_PAD;
        float fuelMinDist2 = fuelMinDist * fuelMinDist;
        for (int i = fuel.size - 1; i >= 0; i--) {
            FuelPickup f = fuel.get(i);
            if (f.pos.dst2(ship.pos) <= fuelMinDist2) {
                ship.refuel(FuelPickup.AMOUNT);
                fx.burst(f.pos.x, f.pos.y, SPARK_GREEN, 14, 170f, Effects.Category.IMPACT);
                fx.burst(f.pos.x, f.pos.y, SPARK_WHITE, 6, 110f, Effects.Category.IMPACT);
                fx.shock(f.pos.x, f.pos.y, SHOCK_GREEN, 70f);
                fuel.removeIndex(i);
            }
        }
    }

    private void collideMissilesAsteroids() {
        for (int m = missiles.size - 1; m >= 0; m--) {
            Missile miss = missiles.get(m);
            for (int i = asteroids.size - 1; i >= 0; i--) {
                Asteroid a = asteroids.get(i);
                if (!a.hit(miss.pos, Missile.RADIUS)) {
                    continue;
                }
                missiles.removeIndex(m);
                a.hp -= miss.damage;
                a.flash = 0.08f;
                fx.burst(miss.pos.x, miss.pos.y, SPARK_WARM, 5, 140f, Effects.Category.IMPACT);
                if (a.hp <= 0) {
                    destroyAsteroid(i);
                }
                break;
            }
        }
    }

    private void destroyAsteroid(int index) {
        Asteroid a = asteroids.get(index);
        int remaining = Math.max(0, a.reserve);
        // Destruir no da monedas; parte del mineral queda disperso como fragmentos.
        score += Math.max(10, a.maxReserve * 2);
        addShake(a.size == Asteroid.LARGE ? 12f : a.size == Asteroid.MEDIUM ? 7f : 4f);
        destroyedAsteroids++;
        lastDestroyedSize = a.size;
        fx.burst(a.pos.x, a.pos.y, SPARK_WARM, 20, 280f, Effects.Category.DEATH);
        fx.burst(a.pos.x, a.pos.y, EXPLOSION_ORANGE, 10, 190f, Effects.Category.DEATH);
        fx.burst(a.pos.x, a.pos.y, SPARK_WHITE, 6, 150f, Effects.Category.DEATH);
        fx.shock(a.pos.x, a.pos.y, SHOCK_GOLD, a.radius * 5.5f);
        asteroids.removeIndex(index);
        if (remaining <= 0) {
            return;
        }
        int fragmentUnits = Math.round(remaining * fragmentShare);
        int debrisUnits = remaining - fragmentUnits - Math.round(remaining * fragmentLoss);
        if (fragmentUnits > 0) {
            spawnFragments(a, fragmentUnits);
        }
        if (a.size != Asteroid.SMALL && debrisUnits >= 2) {
            splitAsteroid(a, a.size == Asteroid.LARGE ? Asteroid.MEDIUM : Asteroid.SMALL,
                    debrisUnits);
        }
    }

    /**
     * Reparte {@code units} UM de la reserva restante en fragmentos físicos.
     * Cada mineral se parte en uno o dos trozos para que la dispersión se vea.
     */
    private void spawnFragments(Asteroid parent, int units) {
        Cargo[] batch = parent.compositionBatch(units);
        for (Cargo cargo : batch) {
            if (cargo.amount <= 0) {
                continue;
            }
            int left = cargo.amount;
            int pieces = left >= 2 ? 2 : 1;
            for (int i = 0; i < pieces; i++) {
                int share = i == pieces - 1 ? left : Math.max(1, left / (pieces - i));
                left -= share;
                float angle = MathUtils.random(360f);
                float speed = MathUtils.random(30f, 95f);
                float dist = MathUtils.random(6f, parent.radius * 0.7f);
                float x = parent.pos.x + MathUtils.cosDeg(angle) * dist;
                float y = parent.pos.y + MathUtils.sinDeg(angle) * dist;
                fragments.add(new OreFragment(x, y, cargo.commodity, share,
                        parent.vel.x * 0.35f + MathUtils.cosDeg(angle) * speed,
                        parent.vel.y * 0.35f + MathUtils.sinDeg(angle) * speed));
            }
        }
    }

    private void splitAsteroid(Asteroid parent, int size, int units) {
        int each = units / 2;
        for (int i = 0; i < 2; i++) {
            int share = i == 0 ? each : units - each;
            if (share <= 0) {
                continue;
            }
            float offset = (i == 0 ? -1f : 1f) * parent.radius * 0.35f;
            float x = parent.pos.x + offset;
            float y = parent.pos.y + offset * 0.6f;
            Asteroid child = new Asteroid(x, y, size, parent.type, share, share,
                    Asteroid.seedFrom(x, y, size, parent.type));
            child.vel.add(parent.vel).scl(1.2f);
            asteroids.add(child);
        }
    }

    // ---------- generación procedural ----------

    /** Genera una vez las zonas alrededor de la nave. Una zona visitada no se vuelve a generar. */
    private void updateChunks() {
        int cx = chunkOf(ship.pos.x);
        int cy = chunkOf(ship.pos.y);
        for (int dx = -RING; dx <= RING; dx++) {
            for (int dy = -RING; dy <= RING; dy++) {
                if (generated.add(key(cx + dx, cy + dy))) {
                    generateChunk(cx + dx, cy + dy);
                }
            }
        }
    }

    private void generateChunk(int cx, int cy) {
        Random rnd = new Random(cx * 73856093L ^ cy * 19349663L);
        int count = 2 + rnd.nextInt(3) + Math.min(wave / 2, 2);
        float safe = Math.max(SAFE_RADIUS, sector.safeRadius);
        for (int i = 0; i < count && asteroids.size < MAX_ASTEROIDS; i++) {
            float x = (cx + rnd.nextFloat()) * CHUNK;
            float y = (cy + rnd.nextFloat()) * CHUNK;
            if (outsideSector(x, y)) {
                continue;
            }
            if (x * x + y * y < safe * safe) {
                continue;
            }
            if (station.inSafeZone(x, y)
                    || playerStation.inSafeZone(x, y)) {
                continue;
            }
            int roll = rnd.nextInt(100);
            int size = roll < 50 ? Asteroid.SMALL : roll < 85 ? Asteroid.MEDIUM : Asteroid.LARGE;
            AsteroidType type = GameData.rollAsteroidType(rnd, sector.profile);
            long seed = rnd.nextLong();
            asteroids.add(new Asteroid(x, y, size, type, seed));
        }
        if (rnd.nextFloat() < GameData.fuelChance(sector.profile)) {
            float x = (cx + rnd.nextFloat()) * CHUNK;
            float y = (cy + rnd.nextFloat()) * CHUNK;
            if (!outsideSector(x, y) && !station.inSafeZone(x, y)
                    && !playerStation.inSafeZone(x, y)) {
                fuel.add(new FuelPickup(x, y));
            }
        }
    }

    /** Un punto está fuera si supera la mitad del ancho/alto del sector. */
    boolean outsideSector(float x, float y) {
        return x < -halfWidth() || x > halfWidth()
                || y < -halfHeight() || y > halfHeight();
    }

    private static int chunkOf(float v) {
        return (int) Math.floor(v / CHUNK);
    }

    private static long key(int cx, int cy) {
        return ((long) cx << 32) | (cy & 0xffffffffL);
    }

    /** Dibuja el mundo visible con la cámara ya posicionada. */
    void draw(ShapeRenderer shapes) {
        drawSectorBounds(shapes);
        station.draw(shapes, elapsed);
        if (playerStation.inSector(sector.id)) {
            playerStation.draw(shapes, elapsed);
        }
        traffic.draw(shapes, station, elapsed);
        for (int i = 0; i < fuel.size; i++) {
            fuel.get(i).draw(shapes);
        }
        for (int i = 0; i < fragments.size; i++) {
            fragments.get(i).draw(shapes);
        }
        for (int i = 0; i < asteroids.size; i++) {
            asteroids.get(i).draw(shapes);
        }
        drawMiningBeam(shapes);
        drawTractorBeams(shapes);
        for (int i = 0; i < missiles.size; i++) {
            missiles.get(i).draw(shapes);
        }
        fx.draw(shapes);
        drawLegacyWreck(shapes);
        pilot.draw(shapes, ship, elapsed);
        ship.draw(shapes, elapsed);
        if (station != null) {
            // Labio de la bahía ocultando el morro cuando la nave entra.
            station.drawBayLip(shapes, elapsed);
        }
    }

    /** Sacudida respetando reduceMotion (0.25x o nula). */
    private void addShake(float amount) {
        shake = Math.max(shake, Visuals.reduceMotion ? amount * 0.25f : amount);
    }

    /** Borde visible del sector: cuatro franjas finas en los límites. */
    private void drawSectorBounds(ShapeRenderer shapes) {
        float hw = halfWidth();
        float hh = halfHeight();
        float thick = 10f;
        shapes.setColor(0.28f, 0.55f, 0.92f, 0.55f);
        shapes.rect(-hw, -hh, hw * 2f, thick);
        shapes.rect(-hw, hh - thick, hw * 2f, thick);
        shapes.rect(-hw, -hh, thick, hh * 2f);
        shapes.rect(hw - thick, -hh, thick, hh * 2f);
        shapes.setColor(0.55f, 0.82f, 1f, 0.30f);
        shapes.rect(-hw + thick, -hh + thick, hw * 2f - thick * 2f, 2f);
        shapes.rect(-hw + thick, hh - thick - 2f, hw * 2f - thick * 2f, 2f);
        shapes.rect(-hw + thick, -hh + thick, 2f, hh * 2f - thick * 2f);
        shapes.rect(hw - thick - 2f, -hh + thick, 2f, hh * 2f - thick * 2f);
    }

    /** Haz continuo desde el morro hasta el punto de impacto, con color por tipo. */
    private void drawMiningBeam(ShapeRenderer shapes) {
        Asteroid target = ship.laser.target;
        if (!ship.laser.active || target == null || target.depleted()) {
            return;
        }
        float sx = ship.pos.x + ship.dir.x * Ship.RADIUS * 0.9f;
        float sy = ship.pos.y + ship.dir.y * Ship.RADIUS * 0.9f;
        float ex = laserImpactX(target);
        float ey = laserImpactY(target);
        Color beam = Visuals.laserColor(target.type);
        // Tinte por nivel LASER (UPD-007.md:241): desde el nivel 2 el haz se
        // calienta hacia un blanco incandescente; niveles 0/1 quedan intactos.
        // Determinista y sin allocations (solo mezcla escalar de los canales).
        float heat = Math.min(1f, Math.max(0, ship.laser.level() - 1) * 0.25f);
        float br = beam.r + (1f - beam.r) * 0.25f * heat;
        float bg = beam.g + (1f - beam.g) * 0.18f * heat;
        float bb = beam.b + (1f - beam.b) * 0.05f * heat;
        float pulse = 0.85f + 0.15f * MathUtils.sin(elapsed * 12f);
        float energy = ship.capacitor.fraction();

        // Corona del haz (envolvente) y pulsos de energia viajando al impacto.
        shapes.setColor(br, bg, bb, 0.30f * energy);
        shapes.rectLine(sx, sy, ex, ey, 5.2f + 1.6f * pulse);
        shapes.setColor(br, bg, bb, 0.16f * energy);
        shapes.rectLine(sx, sy, ex, ey, (7f + 2f * pulse) * 1.6f);
        shapes.setColor(br, bg, bb, 0.55f * energy);
        shapes.rectLine(sx, sy, ex, ey, 3.2f + 1.2f * pulse);
        shapes.setColor(1f, 1f, 1f, 0.75f * energy);
        shapes.rectLine(sx, sy, ex, ey, 1.2f);
        float travel = (elapsed * 1.9f) % 1f;
        for (int k = 0; k < 2; k++) {
            float t = (travel + k * 0.5f) % 1f;
            float mx = sx + (ex - sx) * t;
            float my = sy + (ey - sy) * t;
            shapes.setColor(br, bg, bb, 0.85f * (1f - t * 0.45f) * energy);
            shapes.circle(mx, my, 2.1f + pulse * 0.6f, 8);
            shapes.setColor(1f, 1f, 1f, 0.9f * (1f - t * 0.45f) * energy);
            shapes.circle(mx, my, 1.05f, 6);
        }

        // Impacto: anillo, núcleo y chispas direccionales que laten con el haz.
        shapes.setColor(br, bg, bb, 0.28f * energy);
        shapes.circle(ex, ey, (target.radius * 0.42f + 4f) * pulse, 14);
        shapes.setColor(1f, 0.95f, 0.75f, 0.85f * energy);
        shapes.circle(ex, ey, 2.6f + 1.2f * pulse, 10);
        float sparkLen = 3f + 3.4f * pulse;
        for (int i = 0; i < 4; i++) {
            float sa = elapsed * 2.1f + i * 90f;
            float dx = MathUtils.cosDeg(sa) * (target.radius * 0.42f + 4f + sparkLen);
            float dy = MathUtils.sinDeg(sa) * (target.radius * 0.42f + 4f + sparkLen);
            shapes.setColor(br, bg, bb, 0.55f * energy);
            shapes.rectLine(ex, ey, ex + dx, ey + dy, 1.4f);
        }
    }

    /** Haces del rayo tractor hacia los fragmentos atraídos. */
    private void drawTractorBeams(ShapeRenderer shapes) {
        if (!ship.tractor.active()) {
            return;
        }
        Color c = Visuals.TRACTOR;
        float pulse = 0.7f + 0.3f * MathUtils.sin(elapsed * 14f);
        float noseX = ship.pos.x + ship.dir.x * Ship.RADIUS * 0.85f;
        float noseY = ship.pos.y + ship.dir.y * Ship.RADIUS * 0.85f;
        // Emisor en el morro: pequeno nucleo verde-cian.
        shapes.setColor(c.r, c.g, c.b, 0.9f);
        shapes.circle(noseX, noseY, 2.6f + pulse * 0.8f, 10);
        shapes.setColor(1f, 1f, 1f, 0.75f);
        shapes.circle(noseX, noseY, 1.2f, 6);
        for (int i = 0; i < ship.tractor.targets.size; i++) {
            OreFragment f = ship.tractor.targets.get(i);
            float dx = f.pos.x - ship.pos.x;
            float dy = f.pos.y - ship.pos.y;
            float len = (float) Math.sqrt(dx * dx + dy * dy);
            if (len < 0.001f) {
                continue;
            }
            float nx = -dy / len;
            float ny = dx / len;
            shapes.setColor(c.r, c.g, c.b, 0.12f);
            shapes.rectLine(ship.pos.x, ship.pos.y, f.pos.x, f.pos.y, 4.2f);
            shapes.setColor(c.r, c.g, c.b, 0.38f);
            shapes.rectLine(ship.pos.x, ship.pos.y, f.pos.x, f.pos.y, 1.4f);
            // Ondas direccionales: chevrones viajando hacia el fragmento.
            float travel = (elapsed * 1.35f + i * 0.31f) % 1f;
            for (int k = 0; k < 4; k++) {
                float p = (travel + k * 0.25f) % 1f;
                float cx = ship.pos.x + dx * p;
                float cy = ship.pos.y + dy * p;
                float half = 3.6f + p * 8.4f;
                float alpha = (0.32f + 0.42f * (1f - p)) * (0.72f + 0.28f * pulse);
                shapes.setColor(c.r, c.g, c.b, alpha);
                shapes.rectLine(cx - nx * half, cy - ny * half,
                        cx + nx * half, cy + ny * half, 1.6f);
            }
            shapes.setColor(1f, 1f, 1f, 0.55f);
            shapes.circle(f.pos.x, f.pos.y, 2.2f + pulse, 8);
        }
    }

    private void drawLegacyWreck(ShapeRenderer shapes) {
        if (!legacyWreck) {
            return;
        }
        shapes.setColor(0.55f, 0.18f, 0.22f, 0.28f);
        shapes.circle(legacyWreckPos.x, legacyWreckPos.y, Ship.RADIUS * 2.2f, 20);
        // Chatarra real (X-4): clase genuina del naufragio y categoría SCRAP,
        // así el casco se pinta desgastado y sin la espina luminosa de nave nueva.
        Ship.drawBody(shapes, legacyWreckPos.x, legacyWreckPos.y, legacyWreckHeading,
                Ship.RADIUS * 1.15f, false, 0.55f, 0f,
                legacyWreckParts[Ship.WING_LEFT], legacyWreckParts[Ship.WING_RIGHT],
                legacyWreckClass, ShipSpec.Category.SCRAP, null, null);
    }

    /** Brillos aditivos del mundo: motores, impactos, objetivos y partículas. */
    void drawGlow(SpriteBatch batch, Visuals art) {
        station.drawGlow(batch, art, elapsed);
        traffic.drawGlow(batch, art, station, elapsed);
        for (int i = 0; i < fuel.size; i++) {
            fuel.get(i).drawGlow(batch, art);
        }
        for (int i = 0; i < fragments.size; i++) {
            fragments.get(i).drawGlow(batch, art);
        }
        for (int i = 0; i < asteroids.size; i++) {
            asteroids.get(i).drawGlow(batch, art);
        }
        Asteroid beamTarget = ship.laser.target;
        if (ship.laser.active && beamTarget != null && !beamTarget.depleted()) {
            Color beam = Visuals.laserColor(beamTarget.type);
            float ix = laserImpactX(beamTarget);
            float iy = laserImpactY(beamTarget);
            float pulse = 0.75f + 0.25f * MathUtils.sin(elapsed * 12f);
            art.glow(batch, ix, iy, beamTarget.radius * 1.9f, beam, 0.30f * pulse);
            art.glow(batch, ship.pos.x + ship.dir.x * Ship.RADIUS,
                    ship.pos.y + ship.dir.y * Ship.RADIUS,
                    26f, beam, 0.18f * pulse);
        }
        if (ship.tractor.active()) {
            for (int i = 0; i < ship.tractor.targets.size; i++) {
                OreFragment f = ship.tractor.targets.get(i);
                art.glow(batch, f.pos.x, f.pos.y, OreFragment.RADIUS * 4.5f,
                        Visuals.TRACTOR, 0.20f);
            }
        }
        for (int i = 0; i < missiles.size; i++) {
            missiles.get(i).drawGlow(batch, art);
        }
        pilot.drawGlow(batch, art, ship, elapsed);
        ship.drawGlow(batch, art, elapsed);
        fx.drawGlow(batch, art);
    }
}
