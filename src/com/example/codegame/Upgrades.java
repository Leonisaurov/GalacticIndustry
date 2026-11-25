package com.example.codegame;

import com.badlogic.gdx.Gdx;
import com.badlogic.gdx.Preferences;

import java.util.HashMap;
import java.util.Map;

/** Mejoras de la tienda y monedas guardadas entre partidas. */
class Upgrades {

    static final int MOTOR = ShipLoadout.MOTOR;
    static final int DEPOSITO = ShipLoadout.DEPOSITO;
    static final int CANON = ShipLoadout.CANON;
    static final int BLINDAJE = ShipLoadout.BLINDAJE;
    static final int GASOLINA = ShipLoadout.GASOLINA;
    static final int BODEGA = ShipLoadout.BODEGA;
    static final int LASER = ShipLoadout.LASER;
    static final int TRACTOR = ShipLoadout.TRACTOR;
    static final int COUNT = ShipLoadout.COUNT;
    static final int MAX_LEVEL = ShipLoadout.MAX_LEVEL;
    /** Bonus de alcance del módulo HERRAMIENTAS, coherente con TractorBeam. */
    static final float TOOLS_TRACTOR_BONUS = 30f;
    /** Precio del combustible en la tienda temporal: 1 crédito por unidad. */
    static final float FUEL_PRICE_PER_UNIT = 1f;
    /** Coste mínimo de una recarga de combustible. */
    static final int FUEL_REFILL_MIN = 5;
    /** Precio base de la recarga de emergencia (compatibilidad histórica). */
    static final int REFILL_BASE = 10;
    /** Precio del O2 en la tienda temporal: 0,5 créditos por unidad. */
    static final float O2_PRICE_PER_UNIT = 0.5f;
    /** Coste mínimo de una recarga de O2. */
    static final int O2_REFILL_MIN = 5;

    static final String[] NAMES = {
            "Motor", "Deposito", "Canon", "Blindaje", "Gasolina", "Bodega", "Laser",
            "Tractor"
    };
    static final String[] DESCS = {
            "Mas aceleracion y velocidad",
            "Mas combustible maximo",
            "Mas dano y cadencia de disparo",
            "Refuerza la integridad del casco",
            "Menos consumo de combustible",
            "Mas capacidad de carga",
            "Mas potencia, penetracion y energia",
            "Atrae fragmentos de mas lejos"
    };

    /** Preferencias de Android; null cuando se usa el almacén en memoria (tests). */
    private final Preferences prefs;
    private final Map<String, Integer> memory = new HashMap<>();
    private final Map<String, String> memoryText = new HashMap<>();
    private final ShipLoadout.Store store;
    /** Fuente unica de niveles y ranuras; Upgrades no duplica esos datos. */
    final ShipLoadout loadout;

    Upgrades() {
        this.prefs = Gdx.app.getPreferences("codegame");
        this.store = new ShipLoadout.Store() {
            @Override
            public int getInteger(String key) {
                return getInt(key);
            }

            @Override
            public void putInteger(String key, int value) {
                putInt(key, value);
            }

            @Override
            public String getString(String key) {
                return getText(key);
            }

            @Override
            public void putString(String key, String value) {
                putText(key, value);
            }
        };
        this.loadout = new ShipLoadout(store);
    }

    /** Constructor sin Gdx, para pruebas de lógica en la JVM. */
    Upgrades(boolean inMemory) {
        this.prefs = null;
        this.store = new ShipLoadout.Store() {
            @Override
            public int getInteger(String key) {
                return getInt(key);
            }

            @Override
            public void putInteger(String key, int value) {
                putInt(key, value);
            }

            @Override
            public String getString(String key) {
                return getText(key);
            }

            @Override
            public void putString(String key, String value) {
                putText(key, value);
            }
        };
        this.loadout = new ShipLoadout(store);
    }

    private int getInt(String key) {
        if (prefs != null) {
            return prefs.getInteger(key, 0);
        }
        Integer v = memory.get(key);
        return v == null ? 0 : v;
    }

    private void putInt(String key, int value) {
        if (prefs != null) {
            prefs.putInteger(key, value);
            prefs.flush();
        } else {
            memory.put(key, value);
        }
    }

    int coins() {
        return getInt("coins");
    }

    void addCoins(int amount) {
        putInt("coins", coins() + amount);
    }

    /** Fija el saldo al cargar una partida; nunca deja valores negativos. */
    void setCoins(int value) {
        putInt("coins", Math.max(0, value));
    }

    /** Fija el contador de recargas al cargar una partida. */
    void setRefillCount(int value) {
        putInt("refills", Math.max(0, value));
    }

    /** Deuda de la nave de servicio (UPD-006-T31). */
    int debt() {
        return Math.max(0, getInt("debt"));
    }

    void addDebt(int amount) {
        putInt("debt", Math.max(0, debt() + amount));
    }

    void setDebt(int value) {
        putInt("debt", Math.max(0, value));
    }

    /** Paga deuda con el saldo disponible; devuelve lo pagado. */
    int payDebt(int amount) {
        int pay = Math.min(debt(), Math.min(coins(), Math.max(0, amount)));
        if (pay <= 0) {
            return 0;
        }
        putInt("coins", coins() - pay);
        putInt("debt", debt() - pay);
        return pay;
    }

    int level(int index) {
        return loadout.level(index);
    }

    int cost(int index) {
        int next = level(index) + 1;
        return 50 * next * next;
    }

    boolean canBuy(int index) {
        return level(index) < MAX_LEVEL && coins() >= cost(index);
    }

    /** Veces que se ha comprado la recarga. */
    int refillCount() {
        return getInt("refills");
    }

    /** Precio actual de la recarga: 1 crédito/unidad, mínimo 5. */
    int refillCost(float missingFuel) {
        if (missingFuel < 0.5f) {
            return 0;
        }
        return Math.max(FUEL_REFILL_MIN,
                (int) Math.ceil(missingFuel * FUEL_PRICE_PER_UNIT));
    }

    /** Compatibilidad: coste de rellenar el depósito desde vacío. */
    int refillCost() {
        return refillCost(maxFuel());
    }

    void recordRefill() {
        putInt("refills", refillCount() + 1);
    }

    /**
     * Coste de rellenar O2: 0 si está lleno; si falta algo, 0,5 créditos por
     * unidad con un mínimo de 5. No usa el contador de recargas de combustible.
     */
    int o2RefillCost(float missingOxygen) {
        if (missingOxygen < 0.5f) {
            return 0;
        }
        return Math.max(O2_REFILL_MIN, (int) Math.ceil(missingOxygen * O2_PRICE_PER_UNIT));
    }

    /** Texto guardado (p. ej. la partida en curso). Con null borra la entrada. */
    String getText(String key) {
        if (prefs != null) {
            return prefs.getString(key, null);
        }
        return memoryText.get(key);
    }

    void putText(String key, String value) {
        if (prefs != null) {
            if (value == null) {
                prefs.remove(key);
            } else {
                prefs.putString(key, value);
            }
            prefs.flush();
        } else if (value == null) {
            memoryText.remove(key);
        } else {
            memoryText.put(key, value);
        }
    }

    /** Descuenta monedas si hay saldo suficiente. */
    boolean spendCoins(int amount) {
        if (coins() < amount) {
            return false;
        }
        putInt("coins", coins() - amount);
        return true;
    }

    boolean buy(int index) {
        if (!canBuy(index)) {
            return false;
        }
        putInt("coins", coins() - cost(index));
        loadout.upgrade(index);
        return true;
    }

    float thrust() {
        float thrust = (260f + 60f * level(MOTOR)) * shipClass().thrustMultiplier;
        return hasShipModule(ShipModuleDef.PROPULSION) ? thrust * 1.10f : thrust;
    }

    float maxSpeed() {
        float speed = (220f + 40f * level(MOTOR)) * shipClass().speedMultiplier;
        return hasShipModule(ShipModuleDef.PROPULSION) ? speed * 1.08f : speed;
    }

    float maxFuel() {
        return (160f + 30f * level(DEPOSITO)) * shipClass().fuelMultiplier;
    }

    int damage() {
        return 1 + level(CANON);
    }

    float fireCooldown() {
        return 0.35f - 0.04f * level(CANON);
    }

    /** Integridad maxima del casco: 100 sin mejora y 225 al nivel 5 de Blindaje. */
    float hull() {
        return (100f + 25f * level(BLINDAJE)) * shipClass().hullMultiplier;
    }

    /** Multiplicador del consumo de combustible: 1 sin mejora, 0.6 con nivel máximo. */
    float fuelUse() {
        return 1f - 0.08f * level(GASOLINA);
    }

    /** Capacidad de bodega: 100 UM base y +25 UM por nivel de Bodega. */
    float cargoCapacity() {
        return (GameData.BASE_CARGO_CAPACITY + 25f * level(BODEGA))
                * shipClass().cargoMultiplier;
    }

    /** Nivel del láser minero; afecta a potencia, penetración y capacitor. */
    int laserLevel() {
        return level(LASER) + (hasShipModule(ShipModuleDef.MINING) ? 1 : 0);
    }

    /** Capacidad del capacitor: 100 base y +25 por nivel de Láser. */
    float capacitorMax() {
        return EnergyCapacitor.BASE_MAX + 25f * level(LASER);
    }

    int tractorLevel() {
        return level(TRACTOR);
    }

    float tractorRange() {
        return TractorBeam.BASE_RANGE + TractorBeam.RANGE_PER_LEVEL * level(TRACTOR)
                + (hasShipModule(ShipModuleDef.TOOLS) ? TOOLS_TRACTOR_BONUS : 0f);
    }

    float tractorSpeed() {
        return TractorBeam.BASE_SPEED + TractorBeam.SPEED_PER_LEVEL * level(TRACTOR);
    }

    int tractorTargets() {
        return TractorBeam.BASE_TARGETS + level(TRACTOR);
    }


    boolean audioMuted() {
        return getInt("audioMuted") != 0;
    }

    void setAudioMuted(boolean muted) {
        putInt("audioMuted", muted ? 1 : 0);
    }

    boolean musicMuted() {
        return getInt("musicMuted") != 0;
    }

    /** Reduce el movimiento cinetico (shake, hit-stop, zoom de muerte). */
    boolean reduceMotion() {
        return getInt("reduceMotion") != 0;
    }

    void setReduceMotion(boolean enabled) {
        putInt("reduceMotion", enabled ? 1 : 0);
    }

    /** Reduce flashes y capas aditivas (sin fogonazos ni pulsos rapidos). */
    boolean reduceFlash() {
        return getInt("reduceFlash") != 0;
    }

    void setReduceFlash(boolean enabled) {
        putInt("reduceFlash", enabled ? 1 : 0);
    }

    void setMusicMuted(boolean muted) {
        putInt("musicMuted", muted ? 1 : 0);
    }

    boolean hasShipModule(ShipModuleDef module) {
        return module != null && loadout.hasModule(module.id);
    }

    /** Instala un módulo cobrando su coste; devuelve false si no cabe o no hay saldo. */
    boolean installShipModule(int slot, ShipModuleDef module) {
        if (module == null || hasShipModule(module)
                || loadout.module(slot) != null
                || !spendCoins(module.creditCost)) {
            return false;
        }
        if (!loadout.installModuleChecked(slot, module, shipClass())) {
            putInt("coins", coins() + module.creditCost);
            return false;
        }
        return true;
    }

    boolean removeShipModule(int slot) {
        return loadout.removeModule(slot);
    }

    int shipModuleCount() {
        int count = 0;
        for (int i = 0; i < loadout.moduleSlots(); i++) {
            if (loadout.module(i) != null) {
                count++;
            }
        }
        return count;
    }

    /** Clase de nave seleccionada; persistida en preferencias. */
    ShipClassDef shipClass() {
        return ShipClassDef.byId(getText("shipClass"));
    }

    void setShipClass(ShipClassDef def) {
        putText("shipClass", def == null ? ShipClassDef.MINER.id : def.id);
    }

    /** Loadout activo de la nave; lo usara tambien ShipState en tareas posteriores. */
    ShipLoadout loadout() {
        return loadout;
    }
}
