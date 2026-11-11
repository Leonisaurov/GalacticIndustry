package com.example.codegame;

import com.badlogic.gdx.graphics.Color;
import com.badlogic.gdx.graphics.g2d.SpriteBatch;
import com.badlogic.gdx.graphics.glutils.ShapeRenderer;
import com.badlogic.gdx.math.MathUtils;
import com.badlogic.gdx.math.Vector2;

/** Nave del jugador: gira hacia el joystick o con teclado, acelera con inercia y gasta combustible. */
class Ship {

    static final float RADIUS = 16f;
    static final float TURN_SPEED = 220f;
    static final float FUEL_PER_SEC_THRUST = 10f;
    static final float FUEL_PER_SHOT = 2f;

    /** Partes de la nave que se pueden danar y reparar en la tienda. */
    static final int HULL = 0;    static final int ENGINE = 1;
    static final int TANK = 2;
    static final int CANNON = 3;
    static final int STEERING = 4;
    static final int WING_LEFT = 5;
    static final int WING_RIGHT = 6;
    /** Soporte vital: afecta al filtro de O2; se añade al final para no romper índices. */
    static final int LIFE_SUPPORT = 7;
    /** Evento: indice del sistema que acaba de llegar a 0 (-1 = ninguno); lo consume GameWorld. */
    int systemDownEvent = -1;
    /** Láser minero: afecta a la tasa de extracción. */
    static final int MINING_LASER = 8;
    static final int PART_COUNT = 9;
    /** Integridad maxima de los sistemas; el casco crece con la mejora Blindaje. */
    static final float PART_MAX = 100f;
    /** Fuga maxima del deposito danado, en combustible por segundo. */
    static final float TANK_LEAK = 2.2f;

    static final String[] PART_NAMES = {
            "CASCO", "MOTOR", "DEPOSITO", "CANON", "TIMON", "ALA IZQ", "ALA DER",
            "SOPORTE", "LASER"
    };

    /** Bodega de la nave; la capacidad se ajustará con la mejora de bodega. */
    final CargoHold cargo = GameData.newCargoHold();
    final EnergyCapacitor capacitor = new EnergyCapacitor();
    final MiningLaser laser = new MiningLaser();
    final TractorBeam tractor = new TractorBeam();
    final Vector2 pos = new Vector2();
    final Vector2 vel = new Vector2();
    final Vector2 dir = new Vector2(0f, 1f);
    float heading = 90f;
    float fuel;
    float maxFuel;
    float maxHull;
    /** Integridad de cada parte: 0 = destruida, {@link #partMax(int)} = intacta.
     *  El casco es integridad de la nave; la salud del piloto vive en {@link Pilot}. */
    final float[] part = new float[PART_COUNT];
    /** Ultima parte golpeada y aviso temporal para el HUD. */
    int lastDamaged = -1;
    float damageFlash;
    float cooldown;
    float invulnerable;
    boolean thrusting;
    /** La nave ha explotado; se deja de dibujar hasta la siguiente partida. */
    boolean wrecked;
    /** La nave está acoplada a una estación. */
    boolean docked;
    /** Clase de nave; afecta a estadisticas y silueta. */
    ShipClassDef shipClass = ShipClassDef.MINER;
    /** Capacidad de depósito propia de la nave comprada (UPD-006-T39). */
    float specFuelCapacity;
    /** Multiplicador de consumo propio de la nave (1 = normal). */
    float specFuelFactor = 1f;
    /** Multiplicador de masa base (1 = normal). */
    float specMassFactor = 1f;
    /** Categoria comercial de la nave (SCRAP/USED/NEW); la fija ShipSpec.applyTo. */
    ShipSpec.Category shipCategory = ShipSpec.Category.NEW;
    /** Instantanea de los modulos instalados para el casco (sincronizada por frame). */
    private final ShipModuleDef[] visualModules = new ShipModuleDef[ShipLoadout.MODULE_SLOTS];
    /** Instantanea de los niveles de mejora (MOTOR..TRACTOR) para el casco. */
    private final int[] visualLevels = new int[ShipLoadout.COUNT];

    void reset(Upgrades up, float x, float y) {
        pos.set(x, y);
        vel.set(0f, 0f);
        heading = 90f;
        dir.set(0f, 1f);
        shipClass = up.shipClass();
        maxHull = up.hull();
        for (int i = 0; i < PART_COUNT; i++) {
            part[i] = i == HULL ? maxHull : PART_MAX;
        }
        specFuelCapacity = up.maxFuel();
        specFuelFactor = 1f;
        specMassFactor = 1f;
        maxFuel = up.maxFuel();
        fuel = maxFuel;
        cargo.setCapacity(up.cargoCapacity());
        cargo.clear();
        laser.setLevel(up.laserLevel());
        capacitor.setMaxEnergy(up.capacitorMax());
        capacitor.reset();
        laser.stop();
        tractor.setLevel(up.tractorLevel());
        tractor.setRangeBonus(up.hasShipModule(ShipModuleDef.TOOLS)
                ? Upgrades.TOOLS_TRACTOR_BONUS : 0f);
        tractor.stop();
        cooldown = 0f;
        invulnerable = 0f;
        lastDamaged = -1;
        damageFlash = 0f;
        wrecked = false;
        docked = false;
        shipCategory = ShipSpec.Category.NEW;
        java.util.Arrays.fill(visualModules, null);
        java.util.Arrays.fill(visualLevels, 0);
    }

    /** Sincroniza la vista de modulos y niveles (arrays en memoria; sin allocs). */
    void syncCustomization(ShipLoadout loadout) {
        for (int i = 0; i < visualModules.length; i++) {
            visualModules[i] = loadout == null ? null : ShipModuleDef.byId(loadout.module(i));
        }
        for (int i = 0; i < visualLevels.length; i++) {
            visualLevels[i] = loadout == null ? 0 : loadout.level(i);
        }
    }

    /** Nivel de mejora visible (0..5); 0 si no hay datos. */
    int visualLevel(int index) {
        return index >= 0 && index < visualLevels.length ? visualLevels[index] : 0;
    }

    CargoHold cargo() {
        return cargo;
    }

    /**
     * Copia el estado de la nave del jugador al llegar a otro sector: carga,
     * combustible restante, daños y energía. La posición se coloca cerca de la
     * estación de destino y se cancela el acople.
     */
    void copyTravelStateFrom(Ship other) {
        if (other == null) {
            return;
        }
        fuel = Math.max(0f, Math.min(other.fuel, maxFuel));
        System.arraycopy(other.part, 0, part, 0, PART_COUNT);
        maxHull = other.maxHull;
        cargo.clear();
        for (int i = 0; i < other.cargo.entries().size(); i++) {
            Cargo entry = other.cargo.entries().get(i);
            cargo.restore(entry.commodity, entry.amount);
        }
        capacitor.energy = Math.max(0f,
                Math.min(other.capacitor.energy, capacitor.maxEnergy));
        laser.setLevel(other.laser.level());
        tractor.setLevel(other.tractor.level());
        cooldown = 0f;
        invulnerable = 0f;
        lastDamaged = -1;
        damageFlash = 0f;
        thrusting = false;
        wrecked = false;
        docked = false;
        pos.set(0f, -220f);
        vel.set(0f, 0f);
        heading = 90f;
        dir.set(0f, 1f);
    }

    /** Gira, acelera según el nivel del acelerador y mueve la nave. */
    void update(float dt, Upgrades up, Controls c) {
        float wing = wingFactor();
        float steer = steerFactor() * (0.55f + 0.45f * wing);
        float massTurn = MassModel.turnFactor(cargo);
        float massAccel = MassModel.accelerationFactor(cargo)
                / Math.max(0.5f, specMassFactor);
        float massSpeed = MassModel.speedFactor(cargo);
        float massFuel = MassModel.fuelFactor(cargo);
        if (c.aiming) {
            float step = TURN_SPEED * steer * massTurn * dt;
            heading += MathUtils.clamp(wrapDeg(c.aimDeg - heading), -step, step);
        } else {
            heading += c.turn * TURN_SPEED * steer * massTurn * dt;
        }
        // Con un ala perdida la nave vira sola hacia el lado danado.
        heading = wrapDeg(heading + wingBalance() * 9f * dt);
        dir.set(MathUtils.cosDeg(heading), MathUtils.sinDeg(heading));

        float level = MathUtils.clamp(c.thrust, 0f, 1f);
        float engine = engineFactor();
        thrusting = level > 0.01f && fuel > 0f;
        if (thrusting) {
            vel.mulAdd(dir, up.thrust() * engine * level * massAccel * dt);
            fuel = Math.max(0f, fuel - FUEL_PER_SEC_THRUST * up.fuelUse()
                    * massFuel * Math.max(0.6f, specFuelFactor) * level * dt);
        }
        float max = up.maxSpeed() * (0.35f + 0.65f * engine)
                * (0.78f + 0.22f * wing) * massSpeed
                / (float) Math.sqrt(Math.max(0.6f, specMassFactor));
        if (vel.len2() > max * max) {
            vel.setLength(max);
        }
        pos.mulAdd(vel, dt);

        // Deposito danado: menos capacidad y fuga lenta de combustible.
        maxFuel = Math.max(specFuelCapacity, up.maxFuel()) * tankFactor();
        if (fuel > maxFuel) {
            fuel = maxFuel;
        }
        float tank = part[TANK] / PART_MAX;
        if (tank < 0.999f) {
            fuel = Math.max(0f, fuel - TANK_LEAK * (1f - tank) * dt);
        }

        cooldown = Math.max(0f, cooldown - dt);
        invulnerable = Math.max(0f, invulnerable - dt);
        damageFlash = Math.max(0f, damageFlash - dt);
    }

    /** Empuje y velocidad segun la integridad del motor (10 % con el motor destruido). */
    float engineFactor() {
        return 0.10f + 0.90f * part[ENGINE] / PART_MAX;
    }

    /** Velocidad de giro segun el timon (20 % con el timon destruido). */
    float steerFactor() {
        return 0.20f + 0.80f * part[STEERING] / PART_MAX;
    }

    /** Dan o y cadencia del canon; con el canon destruido no se puede disparar. */
    float cannonFactor() {
        return part[CANNON] / PART_MAX;
    }

    /** Capacidad del deposito (40 % con el deposito destruido). */
    float tankFactor() {
        return 0.40f + 0.60f * part[TANK] / PART_MAX;
    }

    /** Integridad del láser minero (0 = sin extracción). */
    float laserFactor() {
        return part[MINING_LASER] / PART_MAX;
    }

    /** Media de integridad de las dos alas; afecta a giro y velocidad. */
    float wingFactor() {
        return (part[WING_LEFT] + part[WING_RIGHT]) / (2f * PART_MAX);
    }

    /** Desequilibrio entre alas: negativo si falta la derecha, positivo si falta la izquierda. */
    float wingBalance() {
        return (part[WING_RIGHT] - part[WING_LEFT]) / PART_MAX;
    }

    float partMax(int index) {
        return index == HULL ? maxHull : PART_MAX;
    }

    boolean hullGone() {
        return part[HULL] <= 0f;
    }

    void damage(int index, float amount) {
        if (index < 0 || index >= PART_COUNT || amount <= 0f) {
            return;
        }
        float prev = part[index];
        part[index] = Math.max(0f, part[index] - amount);
        if (prev > 0f && part[index] <= 0f) {
            systemDownEvent = index;
        }
        lastDamaged = index;
        damageFlash = 1.4f;
    }

    void repair(int index) {
        part[index] = partMax(index);
        damageFlash = 0f;
        lastDamaged = -1;
    }

    /** Recalcula la capacidad del deposito tras una reparacion o un cambio de mejora. */
    void syncFuel(Upgrades up) {
        maxFuel = Math.max(specFuelCapacity, up.maxFuel()) * tankFactor();
        if (fuel > maxFuel) {
            fuel = maxFuel;
        }
    }

    /** Recalcula la capacidad de bodega tras comprar la mejora. */
    void syncCargo(Upgrades up) {
        cargo.setCapacity(up.cargoCapacity());
    }

    /** Aplica la mejora de láser conservando la carga relativa del capacitor. */
    void syncLaser(Upgrades up) {
        laser.setLevel(up.laserLevel());
        float oldMax = capacitor.maxEnergy;
        float fraction = oldMax > 0f ? capacitor.energy / oldMax : 1f;
        capacitor.setMaxEnergy(up.capacitorMax());
        capacitor.energy = capacitor.maxEnergy * MathUtils.clamp(fraction, 0f, 1f);
    }

    /** Aplica la mejora del rayo tractor. */
    void syncTractor(Upgrades up) {
        tractor.setLevel(up.tractorLevel());
        tractor.setRangeBonus(up.hasShipModule(ShipModuleDef.TOOLS)
                ? Upgrades.TOOLS_TRACTOR_BONUS : 0f);
    }

    /** Ángulo normalizado al intervalo [-180, 180). */
    static float wrapDeg(float a) {
        return ((a % 360f) + 540f) % 360f - 180f;
    }

    boolean canFire() {
        return cooldown <= 0f && fuel >= FUEL_PER_SHOT && part[CANNON] > 0f;
    }

    Missile fire(Upgrades up) {
        float cannon = cannonFactor();
        cooldown = up.fireCooldown() * (1f + 1.6f * (1f - cannon));
        fuel = Math.max(0f, fuel - FUEL_PER_SHOT * up.fuelUse());
        int damage = Math.max(1, Math.round(up.damage() * (0.35f + 0.65f * cannon)));
        return new Missile(pos.x + dir.x * RADIUS, pos.y + dir.y * RADIUS, dir, vel, damage);
    }

    void refuel(float amount) {
        fuel = Math.min(maxFuel, fuel + amount);
    }

    void draw(ShapeRenderer shapes, float time) {
        if (wrecked) {
            return;
        }
        float flicker = invulnerable > 0f && ((int) (invulnerable * 12f) % 2 == 0) ? 0.4f : 1f;
        // Un poco más grande que el radio de colisión: la nave se lee mejor en pantalla
        // y el margen extra perdona al jugador.
        drawBody(shapes, pos.x, pos.y, heading, RADIUS * 1.28f, thrusting, flicker, time,
                part[WING_LEFT], part[WING_RIGHT], shipClass, shipCategory, visualModules, visualLevels);
    }

    /** Brillo del motor y escudo, en la pasada aditiva. */
    private static final Color FLAME = new Color(1f, 0.42f, 0.12f, 1f);

    void drawGlow(SpriteBatch batch, Visuals art, float time) {
        if (wrecked) {
            return;
        }
        float c = MathUtils.cosDeg(heading);
        float s = MathUtils.sinDeg(heading);
        float ex = pos.x - c * RADIUS * 1.32f;
        float ey = pos.y - s * RADIUS * 1.32f;
        if (thrusting) {
            float f = 0.72f + 0.28f * MathUtils.sin(time * 9f);
            float motorBoost = 1f + 0.12f * visualLevel(ShipLoadout.MOTOR);
            art.glow(batch, ex, ey, RADIUS * 3.8f * motorBoost, FLAME, 0.55f * f);
            art.glow(batch, ex, ey, RADIUS * 1.8f * motorBoost, Color.WHITE, 0.70f * f);
        } else {
            art.glow(batch, ex, ey, RADIUS * 1.7f, Visuals.ACCENT, 0.18f);
        }
        if (invulnerable > 0f) {
            float pulse = 0.55f + 0.45f * MathUtils.sin(time * 8f);
            art.glow(batch, pos.x, pos.y, RADIUS * 7.0f, Visuals.ACCENT, 0.16f * pulse);
        }
    }

    /**
     * Dibuja una nave con la paleta nueva. Se usa en la partida y en la vista previa del menú.
     *
     * @param size longitud del morro (en unidades del mundo, o píxeles para el menú).
     */
    static void drawBody(ShapeRenderer s, float x, float y, float headingDeg, float size,
                         boolean thrusting, float alpha, float time) {
        drawBody(s, x, y, headingDeg, size, thrusting, alpha, time, PART_MAX, PART_MAX,
                ShipClassDef.MINER, ShipSpec.Category.NEW, null, null);
    }

    /**
     * Variante con la integridad de las alas. Si un ala llega a 0 no se dibuja y
     * queda un muñón; con daño parcial se encoge y se oscurece.
     */
    static void drawBody(ShapeRenderer s, float x, float y, float headingDeg, float size,
                         boolean thrusting, float alpha, float time,
                         float wingLeft, float wingRight) {
        drawBody(s, x, y, headingDeg, size, thrusting, alpha, time,
                wingLeft, wingRight, ShipClassDef.MINER, ShipSpec.Category.NEW, null, null);
    }

    static void drawBody(ShapeRenderer s, float x, float y, float headingDeg, float size,
                         boolean thrusting, float alpha, float time,
                         float wingLeft, float wingRight, ShipClassDef shipClass) {
        drawBody(s, x, y, headingDeg, size, thrusting, alpha, time,
                wingLeft, wingRight, shipClass, ShipSpec.Category.NEW, null, null);
    }

    static void drawBody(ShapeRenderer s, float x, float y, float headingDeg, float size,
                         boolean thrusting, float alpha, float time,
                         float wingLeft, float wingRight, ShipClassDef shipClass,
                         ShipSpec.Category category, ShipModuleDef[] modules) {
        drawBody(s, x, y, headingDeg, size, thrusting, alpha, time,
                wingLeft, wingRight, shipClass, category, modules, null);
    }

    static void drawBody(ShapeRenderer s, float x, float y, float headingDeg, float size,
                         boolean thrusting, float alpha, float time,
                         float wingLeft, float wingRight, ShipClassDef shipClass,
                         ShipSpec.Category category, ShipModuleDef[] modules, int[] levels) {
        ShipClassDef cls = shipClass == null ? ShipClassDef.MINER : shipClass;
        ShipSpec.Category cat = category == null ? ShipSpec.Category.NEW : category;
        float hullB = cat == ShipSpec.Category.SCRAP ? 0.62f
                : cat == ShipSpec.Category.USED ? 0.85f : 1.06f;
        float c = MathUtils.cosDeg(headingDeg);
        float sn = MathUtils.sinDeg(headingDeg);
        float sw = cls.shapeWidth;
        float sl = cls.shapeLength;
        float[] outline = outlineFor(cls);
        float leftScale = wingLeft <= 0f ? 0f : 0.55f + 0.45f * wingLeft / PART_MAX;
        float rightScale = wingRight <= 0f ? 0f : 0.55f + 0.45f * wingRight / PART_MAX;

        float flameSize = size * (levels != null ? 1f + 0.10f * levels[ShipLoadout.MOTOR] : 1f);
        if (thrusting) {
            float f = 0.72f + 0.28f * MathUtils.sin(time * 9f);
            // Llama exterior naranja y núcleo azul-blanc o (escala con MOTOR).
            tri(s, x, y, c, sn, flameSize, -0.72f, 0.22f, -1.48f, 0f, -0.72f, -0.22f,
                    1f, 0.40f, 0.10f, 0.80f * f * alpha);
            tri(s, x, y, c, sn, flameSize, -0.70f, 0.12f, -1.12f, 0f, -0.70f, -0.12f,
                    0.55f, 0.85f, 1f, 0.90f * f * alpha);
            tri(s, x, y, c, sn, flameSize, -0.68f, 0.05f, -0.96f, 0f, -0.68f, -0.05f,
                    1f, 1f, 1f, 0.95f * f * alpha);
        }

        // Silueta exterior oscura. Los vértices de las alas se encogen con ellas.
        int n = outline.length / 2;
        for (int i = 0; i < n; i++) {
            int j = (i + 1) % n;
            float ax = outline[i * 2] * sw;
            float ay = outline[i * 2 + 1] * sl;
            float bx = outline[j * 2] * sw;
            float by = outline[j * 2 + 1] * sl;
            if ((i == 2 || i == 3) && leftScale < 1f) {
                ax = 0.35f + (ax - 0.35f) * leftScale;
                ay = 0.13f + (ay - 0.13f) * leftScale;
            }
            if ((j == 2 || j == 3) && leftScale < 1f) {
                bx = 0.35f + (bx - 0.35f) * leftScale;
                by = 0.13f + (by - 0.13f) * leftScale;
            }
            if ((i == 8 || i == 9) && rightScale < 1f) {
                ax = 0.35f + (ax - 0.35f) * rightScale;
                ay = -0.13f + (ay + 0.13f) * rightScale;
            }
            if ((j == 8 || j == 9) && rightScale < 1f) {
                bx = 0.35f + (bx - 0.35f) * rightScale;
                by = -0.13f + (by + 0.13f) * rightScale;
            }
            tri(s, x, y, c, sn, size * 1.085f, ax, ay, bx, by,
                    0f, 0f, 0.015f, 0.05f, 0.11f, 0.95f * alpha);
        }

        // Casco central (tintado por categoria).
        tri(s, x, y, c, sn, size, 0.98f, 0f, 0.30f, 0.17f, -0.62f, 0.13f,
                0.82f * hullB, 0.94f * hullB, Math.min(1f, 1f * hullB), 0.98f * alpha);
        tri(s, x, y, c, sn, size, 0.98f, 0f, -0.62f, 0.13f, -0.62f, -0.13f,
                0.68f * hullB, 0.84f * hullB, 0.98f * hullB, 0.98f * alpha);
        tri(s, x, y, c, sn, size, 0.98f, 0f, -0.62f, -0.13f, 0.30f, -0.17f,
                0.52f * hullB, 0.72f * hullB, 0.92f * hullB, 0.98f * alpha);
        // Espina luminosa (mas viva si la nave es nueva).
        tri(s, x, y, c, sn, size, 0.94f, 0f, 0.22f, 0.055f, 0.22f, -0.055f,
                1f, 1f, 1f, (cat == ShipSpec.Category.NEW ? 0.9f : 0.62f) * alpha);

        // Alas superiores e inferiores (datos estaticos: cero allocs por frame).
        for (int wi = 0; wi < WING_SHAPES.length; wi++) {
            float[] w = WING_SHAPES[wi];
            float sc = wi == 0 ? leftScale : rightScale;
            float rx = w[0];
            float ry = w[1];
            if (sc <= 0f) {
                // Muñón del ala arrancada: sombra y borde caliente.
                float sg = w[1] > 0f ? 1f : -1f;
                tri(s, x, y, c, sn, size, 0.34f, sg * 0.12f, 0.16f, sg * 0.34f,
                        0.10f, sg * 0.05f, 0.18f, 0.15f, 0.18f, 0.95f * alpha);
                tri(s, x, y, c, sn, size, 0.30f, sg * 0.13f, 0.18f, sg * 0.30f,
                        0.14f, sg * 0.12f, 1f, 0.42f, 0.12f, 0.75f * alpha);
                continue;
            }
            float ax = rx;
            float ay = ry;
            float bx = rx + (w[2] - rx) * sc;
            float by = ry + (w[3] - ry) * sc;
            float cx = rx + (w[4] - rx) * sc;
            float cy = ry + (w[5] - ry) * sc;
            float dx = rx + (w[6] - rx) * sc;
            float dy = ry + (w[7] - ry) * sc;
            float ex = rx + (w[0] * 0.62f - rx) * sc;
            float ey = ry + (w[1] * 1.45f - ry) * sc;
            float tx = rx + (w[4] * 1.22f - rx) * sc;
            float ty = ry + (w[5] * 1.15f - ry) * sc;
            float wear = (0.45f + 0.55f * sc) * (cat == ShipSpec.Category.SCRAP ? 0.72f
                    : cat == ShipSpec.Category.USED ? 0.88f : 1f);
            tri(s, x, y, c, sn, size, ax, ay, bx, by, cx, cy,
                    0.19f * wear, 0.46f * wear, 0.82f * wear, 0.97f * alpha);
            tri(s, x, y, c, sn, size, ax, ay, cx, cy, dx, dy,
                    0.10f * wear, 0.30f * wear, 0.62f * wear, 0.97f * alpha);
            // Borde de ataque iluminado.
            tri(s, x, y, c, sn, size, ax, ay, bx, by, ex, ey,
                    0.48f * wear, 0.82f * wear, 1f * wear, 0.65f * alpha);
            // Punta cálida.
            tri(s, x, y, c, sn, size, bx, by, cx, cy, tx, ty,
                    1f, 0.58f, 0.20f, 0.90f * alpha);
        }

        // Parches de chatarra (2 fijos) y de usada (1 fijo): sellados de desgaste.
        if (cat == ShipSpec.Category.SCRAP) {
            tri(s, x, y, c, sn, size, 0.30f, 0.10f, 0.06f, 0.16f, 0.16f, 0.02f,
                    0.14f, 0.11f, 0.09f, 0.9f * alpha);
            tri(s, x, y, c, sn, size, -0.10f, -0.12f, -0.34f, -0.10f, -0.12f, -0.02f,
                    0.16f, 0.09f, 0.07f, 0.85f * alpha);
        } else if (cat == ShipSpec.Category.USED) {
            tri(s, x, y, c, sn, size, 0.22f, -0.06f, 0.05f, -0.13f, 0.12f, 0.05f,
                    0.16f, 0.14f, 0.12f, 0.75f * alpha);
        }

        // Estabilizador trasero.
        tri(s, x, y, c, sn, size, -0.30f, 0.15f, -0.74f, 0.10f, -0.74f, -0.10f,
                0.14f, 0.24f, 0.48f, 0.98f * alpha);
        tri(s, x, y, c, sn, size, -0.30f, -0.15f, -0.74f, -0.10f, -0.74f, 0.10f,
                0.10f, 0.18f, 0.40f, 0.98f * alpha);

        // Tobera del motor.
        tri(s, x, y, c, sn, size, -0.62f, 0.11f, -0.78f, 0.07f, -0.78f, -0.07f,
                0.05f, 0.09f, 0.16f, alpha);
        tri(s, x, y, c, sn, size, -0.62f, -0.11f, -0.78f, -0.07f, -0.78f, 0.07f,
                0.05f, 0.09f, 0.16f, alpha);

        // Huella de las mejoras (MOTOR..TRACTOR); acumulativa por nivel.
        if (levels != null) {
            drawUpgradeDecals(s, x, y, c, sn, size, time, alpha, levels);
        }

        // Modulos montados en el casco, en las posiciones reales de los slots.
        if (modules != null) {
            ShipSlotDef[] slots = ShipSlotDef.forClass(cls);
            for (int i = 0; i < modules.length && i < slots.length; i++) {
                ShipModuleDef def = modules[i];
                if (def == null) {
                    continue;
                }
                ShipSlotDef slot = slots[i];
                float px = x + (slot.localX * c - slot.localY * sn) * size;
                float py = y + (slot.localX * sn + slot.localY * c) * size;
                s.setColor(0.08f, 0.11f, 0.15f, 0.95f * alpha);
                s.circle(px, py, 0.085f * size, 8);
                Color mc = moduleColor(def);
                s.setColor(mc.r, mc.g, mc.b, 0.95f * alpha);
                s.circle(px, py, 0.045f * size, 8);
            }
        }

        // Cabina.
        float ccx = x + (0.30f * c - 0f * sn) * size;
        float ccy = y + (0.30f * sn + 0f * c) * size;
        s.setColor(0.10f, 0.75f, 0.95f, 0.98f * alpha);
        s.circle(ccx, ccy, 0.145f * size, 14);
        s.setColor(0.70f, 1f, 1f, 0.95f * alpha);
        s.circle(ccx + 0.035f * size * c, ccy + 0.035f * size * sn, 0.075f * size, 10);
    }

    /** Geometria estatica de las dos alas (polilinea de 4 puntos). */
    private static final float[][] WING_SHAPES = {
            {0.35f, 0.13f, 0.16f, 0.62f, -0.29f, 0.55f, -0.31f, 0.16f},
            {0.35f, -0.13f, 0.16f, -0.62f, -0.29f, -0.55f, -0.31f, -0.16f}
    };

    private static final float[] OUTLINE = {
            1.00f, 0.00f,
            0.42f, 0.18f,
            0.16f, 0.64f,
            -0.30f, 0.58f,
            -0.34f, 0.16f,
            -0.78f, 0.10f,
            -0.78f, -0.10f,
            -0.34f, -0.16f,
            -0.30f, -0.58f,
            0.16f, -0.64f,
            0.42f, -0.18f
    };

    /** Huella progresiva de los 8 niveles de mejora: llama, deposito, canon, placas, estela, pods, plato, aletas. */
    private static void drawUpgradeDecals(ShapeRenderer s, float x, float y,
                                          float c, float sn, float size, float time,
                                          float alpha, int[] levels) {
        if (levels == null) {
            return;
        }
        int motor = levels[ShipLoadout.MOTOR];
        int deposito = levels[ShipLoadout.DEPOSITO];
        int canon = levels[ShipLoadout.CANON];
        int blindaje = levels[ShipLoadout.BLINDAJE];
        int gasolina = levels[ShipLoadout.GASOLINA];
        int bodega = levels[ShipLoadout.BODEGA];
        int laser = levels[ShipLoadout.LASER];
        int tractor = levels[ShipLoadout.TRACTOR];

        // BLINDAJE: placas laterales sobre el casco (1 a 2 por lado segun nivel).
        if (blindaje >= 2) {
            float plate = blindaje >= 4 ? 0.30f : 0.22f;
            tri(s, x, y, c, sn, size, 0.30f, 0.17f, 0.10f, 0.22f, -0.18f, 0.17f,
                    0.34f, 0.42f, 0.50f, 0.98f * alpha);
            tri(s, x, y, c, sn, size, 0.30f, -0.17f, 0.10f, -0.22f, -0.18f, -0.17f,
                    0.34f, 0.42f, 0.50f, 0.98f * alpha);
            if (blindaje >= 4) {
                tri(s, x, y, c, sn, size, -0.10f, 0.18f, -0.32f, 0.23f, -0.44f, 0.15f,
                        0.30f, 0.37f, 0.45f, 0.98f * alpha);
                tri(s, x, y, c, sn, size, -0.10f, -0.18f, -0.32f, -0.23f, -0.44f, -0.15f,
                        0.30f, 0.37f, 0.45f, 0.98f * alpha);
            }
        }

        // BODEGA: pods laterales de carga.
        if (bodega >= 1) {
            s.setColor(0.28f, 0.33f, 0.40f, 0.98f * alpha);
            s.circle(x + (0.02f * c - 0.30f * sn) * size,
                    y + (0.02f * sn + 0.30f * c) * size,
                    0.10f * size, 10);
            s.circle(x + (0.02f * c + 0.30f * sn) * size,
                    y + (0.02f * sn - 0.30f * c) * size,
                    0.10f * size, 10);
            s.setColor(0.55f, 0.66f, 0.75f, 0.95f * alpha);
            s.circle(x + (0.02f * c - 0.30f * sn) * size,
                    y + (0.02f * sn + 0.30f * c) * size,
                    0.055f * size, 8);
            s.circle(x + (0.02f * c + 0.30f * sn) * size,
                    y + (0.02f * sn - 0.30f * c) * size,
                    0.055f * size, 8);
        }

        // CANON: cañon visible en el morro (mas largo por nivel).
        if (canon >= 1) {
            float len = 0.26f + 0.055f * canon;
            tri(s, x, y, c, sn, size, 0.98f, 0.035f, 0.98f + len, 0.02f, 0.98f + len, -0.02f,
                    0.16f, 0.20f, 0.26f, alpha);
            tri(s, x, y, c, sn, size, 0.98f, -0.035f, 0.98f + len, -0.02f, 0.98f + len, 0.02f,
                    0.10f, 0.13f, 0.18f, alpha);
            s.setColor(0.36f, 0.44f, 0.55f, alpha);
            s.circle(x + (0.98f + len) * c * size, y + (0.98f + len) * sn * size,
                    0.035f * size, 8);
        }

        // DEPOSITO: deposito externo (cilindro lateral izquierdo).
        if (deposito >= 1) {
            s.setColor(0.20f, 0.25f, 0.33f, 0.98f * alpha);
            s.circle(x + (0.05f * c - 0.27f * sn) * size,
                    y + (0.05f * sn + 0.27f * c) * size,
                    0.085f * size, 10);
            s.setColor(0.50f, 0.58f, 0.66f, 0.95f * alpha);
            s.circle(x + (0.05f * c - 0.27f * sn) * size,
                    y + (0.05f * sn + 0.27f * c) * size,
                    0.048f * size, 8);
        }

        // LASER: plato emisor sobre la espina (tinte frio por nivel).
        if (laser >= 1) {
            float plate = 0.55f + 0.09f * laser;
            s.setColor(0.16f, 0.34f, 0.44f, 0.98f * alpha);
            s.circle(x + (0.42f * c) * size, y + (0.42f * sn) * size,
                    0.075f * size, 10);
            float tint = Math.min(1f, plate);
            s.setColor(0.35f * tint, 0.75f * tint, 0.95f * tint, 0.95f * alpha);
            s.circle(x + (0.42f * c) * size, y + (0.42f * sn) * size,
                    0.042f * size, 8);
        }

        // TRACTOR: dos aletas emisoras traseras (angulo por nivel).
        if (tractor >= 1) {
            float spread = 0.42f + 0.05f * tractor;
            tri(s, x, y, c, sn, size, -0.46f, 0.10f,
                    -0.46f - 0.16f, spread, -0.30f, 0.26f,
                    0.16f, 0.24f, 0.32f, 0.98f * alpha);
            tri(s, x, y, c, sn, size, -0.46f, -0.10f,
                    -0.46f - 0.16f, -spread, -0.30f, -0.26f,
                    0.16f, 0.24f, 0.32f, 0.98f * alpha);
            s.setColor(0.35f, 1f, 0.78f, 0.5f * alpha);
            s.circle(x + ((-0.46f - 0.16f) * c - spread * sn) * size,
                    y + ((-0.46f - 0.16f) * sn + spread * c) * size,
                    0.028f * size, 8);
            s.circle(x + ((-0.46f - 0.16f) * c + spread * sn) * size,
                    y + ((-0.46f - 0.16f) * sn - spread * c) * size,
                    0.028f * size, 8);
        }
    }

    /** Silueta del EXPLORADOR: dardo fino de largo alcance (11 puntos). */
    private static final float[] EXPLORER_OUTLINE = {
            1.12f, 0.00f,
            0.34f, 0.11f,
            0.10f, 0.36f,
            -0.30f, 0.31f,
            -0.46f, 0.13f,
            -0.74f, 0.08f,
            -0.74f, -0.08f,
            -0.46f, -0.13f,
            -0.30f, -0.31f,
            0.10f, -0.36f,
            0.34f, -0.11f
    };

    /** Silueta del HAULER: tugo de transporte, ancho y romo (13 puntos). */
    private static final float[] HAULER_OUTLINE = {
            0.74f, 0.00f,
            0.56f, 0.19f,
            0.47f, 0.29f,
            -0.12f, 0.44f,
            -0.30f, 0.44f,
            -0.30f, 0.19f,
            -0.76f, 0.13f,
            -0.76f, -0.13f,
            -0.30f, -0.19f,
            -0.30f, -0.44f,
            -0.12f, -0.44f,
            0.47f, -0.29f,
            0.56f, -0.19f
    };

    private static float[] outlineFor(ShipClassDef cls) {
        if (cls == ShipClassDef.EXPLORER) {
            return EXPLORER_OUTLINE;
        }
        if (cls == ShipClassDef.HAULER) {
            return HAULER_OUTLINE;
        }
        return OUTLINE;
    }

    /** Color de acento por modulo instalado. */
    private static Color moduleColor(ShipModuleDef def) {
        switch (def) {
            case MINING:
                return Visuals.TRACTOR;
            case RADAR:
                return Visuals.INFO;
            case PROPULSION:
                return Visuals.WARN;
            case TOOLS:
                return Visuals.GOOD;
            case NAVIGATION:
                return Visuals.O2;
            case DOCKING_AUTOPILOT:
                return Visuals.GOLD;
            case AUTOPILOT:
            default:
                return Visuals.ACCENT;
        }
    }

    private static void tri(ShapeRenderer s, float x, float y, float c, float sn, float size,
                            float ax, float ay, float bx, float by, float cx, float cy,
                            float r, float g, float b, float a) {
        float x0 = x + (ax * c - ay * sn) * size;
        float y0 = y + (ax * sn + ay * c) * size;
        float x1 = x + (bx * c - by * sn) * size;
        float y1 = y + (bx * sn + by * c) * size;
        float x2 = x + (cx * c - cy * sn) * size;
        float y2 = y + (cx * sn + cy * c) * size;
        s.setColor(r, g, b, a);
        s.triangle(x0, y0, x1, y1, x2, y2);
    }
}
