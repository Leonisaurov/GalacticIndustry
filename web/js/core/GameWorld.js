// Mundo infinito (GameWorld). Chunks con semilla derivada de coordenadas; al
// morir persisten los restos del personaje anterior.
import { PART, PART_COUNT } from "./ShipConstants.js";
import { Vector2 } from "../gdx/Vector2.js";
import { MathUtils } from "../gdx/MathUtils.js";
import { GdxArray } from "../gdx/GdxArray.js";
import { Random } from "../gdx/Random.js";
import { Color } from "../gdx/Color.js";
import { Ship, RADIUS as SHIP_RADIUS } from "./Ship.js";
import { Asteroid, SMALL, MEDIUM, LARGE } from "./Asteroid.js";
import { ASTEROID_TYPE, AsteroidType } from "./AsteroidType.js";
import { Missile } from "./Missile.js";
import { FuelPickup } from "./FuelPickup.js";
import { OreFragment } from "./OreFragment.js";
import { Effects, EFFECT_CATEGORY } from "./Effects.js";
import { TractorBeam } from "./TractorBeam.js";
import { Autopilot } from "./Autopilot.js";
import { Station } from "./Station.js";
import { StationTraffic } from "./StationTraffic.js";
import { ContainmentField } from "./ContainmentField.js";
import { EconomySim } from "./EconomySim.js";
import { AgentRoster } from "./AgentRoster.js";
import { PlayerStation } from "./PlayerStation.js";
import { GameData } from "./GameData.js";
import { COMMODITY, COMMODITIES } from "./Commodity.js";
import { Visuals } from "../render/Visuals.js";
import { SHIP_CATEGORY } from "./ShipSpec.js";
import { SHIP_CLASS } from "./ShipClassDef.js";

export const CHUNK = 800;
export const RING = 2;
export const SAFE_RADIUS = 320;
export const DESPAWN_DIST = 3600;
export const MAX_ASTEROIDS = 300;
export const FUEL_CHANCE = 0.75;
export const LEGACY_RECOVERY_RADIUS = 100;
export const FRAGMENT_SHARE = 0.60;
export const FRAGMENT_LOSS = 0.25;

const SPARK_WARM = new Color(1, 0.72, 0.30, 1);
const SPARK_WHITE = new Color(1, 1, 0.90, 1);
const SPARK_GREEN = new Color(0.40, 1, 0.60, 1);
const SHOCK_GOLD = new Color(1, 0.85, 0.45, 1);
const SHOCK_GREEN = new Color(0.40, 1, 0.60, 1);
const EXPLOSION_ORANGE = new Color(1, 0.50, 0.20, 1);
const TRAIL_ORANGE = new Color(1, 0.55, 0.18, 1);
const GOLD_TRAIL = new Color(1, 0.78, 0.36, 1);
const WING_SMOKE = new Color(0.38, 0.38, 0.44, 1);
const WING_DEBRIS = new Color(0.70, 0.70, 0.75, 1);
const LEAK_GAS = new Color(0.72, 0.88, 1, 1);
const SYSTEM_DOWN_BURST = new Color(1, 0.38, 0.25, 1);
const SYSTEM_DOWN_FLASH = new Color(1, 0.45, 0.20, 1);
const MUZZLE_FLASH = new Color(1, 0.85, 0.40, 1);

const wrap64 = (x) => {
  let h = x & 0xffffffffffffffffn;
  if (h >= 1n << 63n) h -= 1n << 64n;
  return h;
};
const key = (cx, cy) => (BigInt(cx) << 32n) | (BigInt(cy) & 0xffffffffn);
const chunkOf = (v) => Math.floor(v / CHUNK);

export class GameWorld {
  static CHUNK = CHUNK;
  static RING = RING;
  static SAFE_RADIUS = SAFE_RADIUS;
  static DESPAWN_DIST = DESPAWN_DIST;
  static MAX_ASTEROIDS = MAX_ASTEROIDS;
  static FUEL_CHANCE = FUEL_CHANCE;
  static LEGACY_RECOVERY_RADIUS = LEGACY_RECOVERY_RADIUS;
  static FRAGMENT_SHARE = FRAGMENT_SHARE;
  static FRAGMENT_LOSS = FRAGMENT_LOSS;

  constructor(up, sector = null, galaxy = null, playerStation = null) {
    this.up = up;
    this.ship = new Ship();
    /** Definición del sector activo: límites, semilla y perfil. */
    this.playerStation = playerStation ?? new PlayerStation();
    /** true si el acople actual es con la estación personal. */
    this.dockedAtPlayer = false;
    this.sector = sector ?? GameData.newUniverse().defaultSector();
    const owner = galaxy ?? GameData.newUniverse().galaxyOfSector(this.sector?.id);
    let stationDef = this.sector?.station(0);
    if (!stationDef) stationDef = GameData.MOTHERSHIP;
    this.station = new Station(stationDef, GameData.MOTHERSHIP_X, GameData.MOTHERSHIP_Y, GameData.newMarket(owner));
    /** Simulación de mercados; tickea cada 10 s, no por frame. */
    this.economy = new EconomySim();
    /** Pilotos autónomos del sector. */
    this.agents = new AgentRoster(GameData.INITIAL_AGENTS);
    /** Tráfico cosmético de la estación. */
    this.traffic = new StationTraffic();
    /** Referencia al soporte vital de la sesión; opcional en pruebas. */
    this.lifeSupport = null;
    /** Restos de la nave del personaje anterior. */
    this.legacyWreck = false;
    this.legacyWreckPos = new Vector2();
    this.legacyWreckHeading = 0;
    this.legacyWreckHull = 0;
    this.legacyWreckParts = new Array(9).fill(0);
    /** Clase real de la nave que dejó el resto (el desguace no es siempre MINER). */
    this.legacyWreckClass = SHIP_CLASS.MINER;
    this.asteroids = new GdxArray();
    this.missiles = new GdxArray();
    this.fuel = new GdxArray();
    /** Mineral disperso por los misiles. */
    this.fragments = new GdxArray();
    this.fx = new Effects();
    /** Campo de contención de la estación. */
    this.containment = new ContainmentField();
    /** Piloto automático activado por un toque sobre un bidón o meteorito. */
    this.pilot = new Autopilot();

    this.coinsEarned = 0;
    this.score = 0;
    this.wave = 1;
    this.elapsed = 0;
    /** Magnitud del temblor de cámara, en unidades del mundo. */
    this.shake = 0;
    /** Modo de pruebas: la nave no recibe daño al chocar. */
    this.immortal = false;
    /** Impactos absorbidos por el modo inmortal (telemetría de pruebas). */
    this.ignoredHits = 0;
    /** Mineral extraído en este frame. */
    this.minedThisFrame = 0;
    this.deathTimer = 0;
    this.deathStage = 0;

    /** Hit-stop: congela el mundo unos frames tras un impacto fuerte. */
    this.hitStop = 0;
    /** Asteroides destruidos (telemetría para audio proporcional). */
    this.destroyedAsteroids = 0;
    /** Tamaño del último asteroide destruido (0=P, 1=M, 2=G). */
    this.lastDestroyedSize = 0;
    this.fragmentShare = FRAGMENT_SHARE;
    this.fragmentLoss = FRAGMENT_LOSS;
    this.generated = new Set();
    this._tmp = new Vector2();
  }

  /** Zonas ya generadas; lo usa SaveCodec para restaurar el sector sin regenerar. */
  generatedChunks() { return this.generated; }

  /** Mitad del ancho del sector; el mundo está centrado en (0,0). */
  halfWidth() { return this.sector.width * 0.5; }

  /** Mitad del alto del sector. */
  halfHeight() { return this.sector.height * 0.5; }

  /** La sesión conecta su soporte vital para fugas y avisos visuales. */
  attachLifeSupport(lifeSupport) { this.lifeSupport = lifeSupport; }

  start() {
    this.pilot.cancel();
    this.ship.reset(this.up, 0, 0);
    this.asteroids.clear();
    this.missiles.clear();
    this.fuel.clear();
    this.fragments.clear();
    this.fx.clear();
    this.containment.clear();
    this.generated.clear();
    this.coinsEarned = 0;
    this.score = 0;
    this.wave = 1;
    this.elapsed = 0;
    this.shake = 0;
    this.economy.reset();
    this.agents.createInitial(GameData.INITIAL_AGENTS);
    this.traffic.reset();
    this.deathTimer = 0;
    this.deathStage = 0;
    this.ignoredHits = 0;
    this.minedThisFrame = 0;
    this.legacyWreck = false;
    this.legacyWreckPos.setZero();
    this.legacyWreckHeading = 0;
    this.legacyWreckHull = 0;
    this.legacyWreckParts.fill(0);
    this.legacyWreckClass = SHIP_CLASS.MINER;
    this._updateChunks();
  }

  /** Registra la nave del personaje muerto como resto persistente. */
  markLegacyWreck(wreck) {
    if (!wreck) return;
    this.legacyWreck = true;
    this.legacyWreckPos.set(wreck.pos);
    this.legacyWreckHeading = wreck.heading;
    this.legacyWreckHull = wreck.part[PART.HULL];
    this.legacyWreckClass = wreck.shipClass ?? SHIP_CLASS.MINER;
    for (let i = 0; i < 9; i++) this.legacyWreckParts[i] = wreck.part[i];
  }

  /** Distancia actual a la nave legado, o -1 si no existe. */
  legacyDistance(point) {
    return this.legacyWreck && point ? point.dst(this.legacyWreckPos) : -1;
  }

  /** Recupera la nave legado si el jugador está cerca. */
  recoverLegacyWreck(playerPos) {
    if (!this.legacyWreck || !playerPos
        || playerPos.dst(this.legacyWreckPos) > LEGACY_RECOVERY_RADIUS) {
      return -1;
    }
    let salvage = 0;
    for (let i = PART.ENGINE; i < 9; i++) {
      salvage += Math.round(this.legacyWreckParts[i] * 0.10);
    }
    salvage = Math.max(10, Math.min(90, salvage));
    this.legacyWreck = false;
    return salvage;
  }

  /** Copia el estado persistente del mundo y deja la nave del guardado como resto. */
  copyWorldFrom(other) {
    if (!other) return;
    this.generated.clear();
    for (const k of other.generated) this.generated.add(k);
    this.asteroids.clear();
    this.asteroids.addAll(other.asteroids);
    this.fuel.clear();
    this.fuel.addAll(other.fuel);
    this.fragments.clear();
    this.fragments.addAll(other.fragments);
    this.agents.clear();
    this.agents.agents.addAll(other.agents.agents);
    this.legacyWreck = true;
    this.legacyWreckPos.set(other.ship.pos);
    this.legacyWreckHeading = other.ship.heading;
    this.legacyWreckHull = other.ship.part[PART.HULL];
    this.legacyWreckClass = other.ship.shipClass ?? SHIP_CLASS.MINER;
    for (let i = 0; i < 9; i++) this.legacyWreckParts[i] = other.ship.part[i];
  }

  /** Prepara la nave de un personaje nuevo sin reiniciar el mundo. */
  startNewCharacter(x, y) {
    this.pilot.cancel();
    this.ship.reset(this.up, x, y);
    this.missiles.clear();
    this.fx.clear();
    this.coinsEarned = 0;
    this.score = 0;
    this.elapsed = 0;
    this.wave = 1;
    this.shake = 0;
    this.ignoredHits = 0;
    this.minedThisFrame = 0;
    this.deathTimer = 0;
    this.deathStage = 0;
    this._updateChunks();
  }

  isOver() { return !this.immortal && this.ship.hullGone(); }

  /** Inicia la secuencia de destrucción de la nave: explosión, ondas y temblor. */
  beginDeath() {
    this.deathTimer = 0;
    this.deathStage = 0;
    this.pilot.cancel();
    this.fx.clear();
    this.ship.wrecked = true;
    this._addShake(28);
    if (!Visuals.reduceFlash) {
      this.fx.flash(this.ship.pos.x, this.ship.pos.y, Color.WHITE, 34, 0.16);
      this.fx.flash(this.ship.pos.x, this.ship.pos.y, new Color(1, 0.72, 0.25, 1), 22, 0.22);
    }
    for (let i = 0; i < 6; i++) {
      this.fx.trail(this.ship.pos.x + MathUtils.random(-9, 9),
        this.ship.pos.y + MathUtils.random(-9, 9),
        MathUtils.random(-26, 26), MathUtils.random(-26, 26),
        WING_SMOKE, 4.6, 0.75, EFFECT_CATEGORY.LEAK);
    }
    this.fx.shock(this.ship.pos.x, this.ship.pos.y, SHOCK_GOLD, 250);
    this.fx.shock(this.ship.pos.x, this.ship.pos.y, SPARK_WHITE, 150);
    this.fx.burst(this.ship.pos.x, this.ship.pos.y, SPARK_WHITE, 34, 430, EFFECT_CATEGORY.DEATH);
    this.fx.burst(this.ship.pos.x, this.ship.pos.y, EXPLOSION_ORANGE, 46, 330, EFFECT_CATEGORY.DEATH);
    this.fx.burst(this.ship.pos.x, this.ship.pos.y, new Color(0.95, 0.20, 0.12, 1), 28, 260, EFFECT_CATEGORY.DEATH);
  }

  /** Avanza solo los efectos de la explosión final; el resto queda congelado. */
  updateDeath(dt) {
    this.deathTimer += dt;
    this.fx.update(dt);
    this.shake = Math.max(0, this.shake - dt * 26);
    if (this.deathStage === 0 && this.deathTimer > 0.20) {
      this.deathStage = 1;
      const ox = this.ship.pos.x + MathUtils.random(-16, 16);
      const oy = this.ship.pos.y + MathUtils.random(-16, 16);
      this.fx.shock(ox, oy, EXPLOSION_ORANGE, 170);
      this.fx.burst(ox, oy, EXPLOSION_ORANGE, 26, 260, EFFECT_CATEGORY.DEATH);
      this.fx.burst(ox, oy, SPARK_WARM, 16, 220, EFFECT_CATEGORY.DEATH);
      this._addShake(16);
    }
    if (this.deathStage === 1 && this.deathTimer > 0.55) {
      this.deathStage = 2;
      const ox = this.ship.pos.x + MathUtils.random(-24, 24);
      const oy = this.ship.pos.y + MathUtils.random(-24, 24);
      this.fx.shock(ox, oy, SHOCK_GOLD, 120);
      this.fx.burst(ox, oy, EXPLOSION_ORANGE, 18, 190, EFFECT_CATEGORY.DEATH);
      this.fx.burst(ox, oy, SPARK_WHITE, 10, 160, EFFECT_CATEGORY.DEATH);
      this._addShake(9);
    }
    if (this.deathStage === 2 && this.deathTimer > 0.95) {
      this.deathStage = 3;
      const ox = this.ship.pos.x + MathUtils.random(-30, 30);
      const oy = this.ship.pos.y + MathUtils.random(-30, 30);
      this.fx.shock(ox, oy, EXPLOSION_ORANGE, 95);
      this.fx.burst(ox, oy, EXPLOSION_ORANGE, 14, 160, EFFECT_CATEGORY.DEATH);
      this.fx.burst(ox, oy, SPARK_WARM, 10, 130, EFFECT_CATEGORY.DEATH);
      this._addShake(6);
    }
    if (this.deathStage === 3 && this.deathTimer > 1.35) {
      this.deathStage = 4;
      this.fx.burst(this.ship.pos.x, this.ship.pos.y, new Color(0.75, 0.35, 0.18, 1), 10, 100, EFFECT_CATEGORY.DEATH);
    }
  }

  /** Estado de la partida en texto (nave, partes, contadores, zonas, meteoritos y bidones). */
  serialize() {
    let out = "";
    out += `ship ${this.ship.pos.x} ${this.ship.pos.y} ${this.ship.vel.x} ${this.ship.vel.y} `
      + `${this.ship.heading} ${this.ship.fuel} ${this.ship.part[PART.HULL]} ${this.ship.invulnerable}\n`;
    out += "parts";
    for (let i = 0; i < 9; i++) out += " " + this.ship.part[i];
    out += "\n";
    out += `world ${this.coinsEarned} ${this.score} ${this.elapsed}\n`;
    out += "chunks";
    for (const k of this.generated) out += " " + k;
    out += "\n";
    for (let i = 0; i < this.asteroids.size; i++) {
      const a = this.asteroids.get(i);
      out += `a ${a.pos.x} ${a.pos.y} ${a.vel.x} ${a.vel.y} ${a.size} ${a.hp} ${a.type.name} ${a.reserve} ${a.maxReserve}\n`;
    }
    for (let i = 0; i < this.fuel.size; i++) {
      const f = this.fuel.get(i);
      out += `f ${f.pos.x} ${f.pos.y} ${f.life}\n`;
    }
    for (let i = 0; i < this.fragments.size; i++) {
      const o = this.fragments.get(i);
      out += `o ${o.pos.x} ${o.pos.y} ${o.vel.x} ${o.vel.y} ${o.commodity.name} ${o.amount} ${o.life}\n`;
    }
    return out;
  }

  /** Restaura una partida guardada. Devuelve false si el texto no es válido. */
  restore(text) {
    try {
      let x = 0, y = 0, vx = 0, vy = 0, heading = 90, fuelLeft = 0;
      let hull = -1, invuln = 0;
      let coins = 0, pts = 0, time = 0;
      const parts = new Array(9).fill(0);
      for (let i = 0; i < parts.length; i++) parts[i] = i === PART.HULL ? -1 : Ship.PART_MAX;
      const chunks = new Set();
      const rocks = new GdxArray();
      const cells = new GdxArray();
      const ores = new GdxArray();

      for (const line of text.split("\n")) {
        if (line === "") continue;
        const p = line.split(" ");
        if (p[0] === "ship") {
          x = parseFloat(p[1]); y = parseFloat(p[2]);
          vx = parseFloat(p[3]); vy = parseFloat(p[4]);
          heading = parseFloat(p[5]); fuelLeft = parseFloat(p[6]);
          hull = parseFloat(p[7]); invuln = parseFloat(p[8]);
        } else if (p[0] === "parts") {
          for (let i = 0; i < 9 && i + 1 < p.length; i++) parts[i] = parseFloat(p[i + 1]);
        } else if (p[0] === "world") {
          coins = parseInt(p[1], 10); pts = parseInt(p[2], 10); time = parseFloat(p[3]);
        } else if (p[0] === "chunks") {
          for (let i = 1; i < p.length; i++) chunks.add(BigInt(p[i]));
        } else if (p[0] === "a") {
          const size = parseInt(p[5], 10);
          const type = p.length >= 8 ? AsteroidType.byName(p[7]) : ASTEROID_BY_NAME.C;
          const reserve = p.length >= 9 ? parseInt(p[8], 10) : -1;
          const maxReserve = p.length >= 10 ? parseInt(p[9], 10) : reserve;
          const ax = parseFloat(p[1]), ay = parseFloat(p[2]);
          const a = new Asteroid(ax, ay, size, type, reserve, maxReserve,
            Asteroid.seedFrom(ax, ay, size, type));
          a.vel.set(parseFloat(p[3]), parseFloat(p[4]));
          a.hp = parseInt(p[6], 10);
          rocks.add(a);
        } else if (p[0] === "f") {
          cells.add(new FuelPickup(parseFloat(p[1]), parseFloat(p[2]), parseFloat(p[3])));
        } else if (p[0] === "o") {
          const commodity = COMMODITY.byDisplayName(p[5]);
          if (commodity != null) {
            ores.add(new OreFragment(parseFloat(p[1]), parseFloat(p[2]), commodity,
              parseInt(p[6], 10), parseFloat(p[3]), parseFloat(p[4]), parseFloat(p[7])));
          }
        }
      }
      if (hull < 0) return false;

      this.ship.reset(this.up, x, y);
      this.ship.vel.set(vx, vy);
      this.ship.heading = heading;
      this.ship.dir.set(MathUtils.cosDeg(heading), MathUtils.sinDeg(heading));
      this.ship.part[PART.HULL] = Math.min(hull, this.ship.maxHull);
      for (let i = 1; i < 9; i++) {
        this.ship.part[i] = MathUtils.clamp(parts[i], 0, Ship.PART_MAX);
      }
      this.ship.syncFuel(this.up);
      this.ship.fuel = Math.min(fuelLeft, this.ship.maxFuel);
      this.ship.invulnerable = invuln;
      this.coinsEarned = coins;
      this.score = pts;
      this.elapsed = time;
      this.wave = 1 + Math.floor(this.elapsed / 45);
      this.generated.clear();
      for (const k of chunks) this.generated.add(k);
      this.asteroids.clear();
      this.asteroids.addAll(rocks);
      this.fuel.clear();
      this.fuel.addAll(cells);
      this.fragments.clear();
      this.fragments.addAll(ores);
      this.missiles.clear();
      this.fx.clear();
      this.pilot.cancel();
      this.shake = 0;
      return true;
    } catch (e) {
      return false;
    }
  }

  /** Avanza la simulación con los controles de un fotograma. */
  update(dt, c) {
    this.elapsed += dt;
    this.wave = 1 + Math.floor(this.elapsed / 45);
    this.station.update(dt);
    this.traffic.update(dt, this.ship.pos, this.station, this.fx);
    this.economy.update(dt, this);

    if (this.pilot.active()) {
      this.pilot.steer(c, this, dt);
      if (this.pilot.mode() !== Autopilot.MINE) this.ship.laser.stop();
    }
    this.ship.update(dt, this.up, c);
    this._clampToSector();
    const laserMining = this.ship.laser.active && this.ship.laser.canMine(this.ship, this.ship.capacitor);
    if (laserMining) {
      this.minedThisFrame = this.ship.laser.tick(dt, this.ship, this.ship.capacitor, this.ship.cargo);
      this._emitMiningSparks();
    } else {
      this.minedThisFrame = 0;
    }
    if (this.ship.systemDownEvent >= 0) {
      this.ship.systemDownEvent = -1;
      this.fx.burst(this.ship.pos.x, this.ship.pos.y, SYSTEM_DOWN_BURST, 16, 210,
        EFFECT_CATEGORY.IMPACT);
      this.fx.flash(this.ship.pos.x, this.ship.pos.y, SYSTEM_DOWN_FLASH, 12, 0.14);
    }
    const tractorPulling = this.ship.tractor.update(dt, this.ship, this.fragments);
    if (!laserMining) {
      if (tractorPulling) this.ship.capacitor.drain(TractorBeam.DRAIN_PER_SEC * dt);
      else this.ship.capacitor.update(dt, false);
    }
    if (this.lifeSupport != null) this.lifeSupport.updateLeak(this.ship);
    this._emitLeak(dt);
    this._emitWingDamage(dt);
    if (c.fire && this.ship.canFire()) {
      this.missiles.add(this.ship.fire(this.up));
      const mx = this.ship.pos.x + this.ship.dir.x * SHIP_RADIUS;
      const my = this.ship.pos.y + this.ship.dir.y * SHIP_RADIUS;
      this.fx.flash(mx, my, MUZZLE_FLASH, 9, 0.10);
      this.fx.burst(mx, my, SPARK_WARM, 4, 130, EFFECT_CATEGORY.IMPACT);
    }
    if (this.ship.thrusting) {
      const ex = this.ship.pos.x - this.ship.dir.x * SHIP_RADIUS * 1.32;
      const ey = this.ship.pos.y - this.ship.dir.y * SHIP_RADIUS * 1.32;
      // GASOLINA >= 3: estela con matiz dorado.
      const trail = this.ship.visualLevel(4 /* GASOLINA */) >= 3 ? GOLD_TRAIL : TRAIL_ORANGE;
      this.fx.trail(ex, ey, -this.ship.dir.x * 40 + this.ship.vel.x * 0.15,
        -this.ship.dir.y * 40 + this.ship.vel.y * 0.15, trail, 3.4, 0.36, EFFECT_CATEGORY.ENGINE);
    }
    this.shake = Math.max(0, this.shake - dt * 42);

    this._updateMissiles(dt);
    this._updateAsteroids(dt);
    this._updateFuel(dt);
    this._updateFragments(dt);
    const fieldWasActive = this.station.energy.active();
    this.containment.update(dt, this);
    this.station.energy.update(dt, fieldWasActive);
    this._collideShipStation();
    this._collideShipAsteroids();
    this._collideShipFuel();
    this._collideShipFragments();
    this._collideMissilesAsteroids();
    this.fx.update(dt);
    this._updateChunks();
  }

  _clampToSector() {
    const hw = this.halfWidth() - SHIP_RADIUS;
    const hh = this.halfHeight() - SHIP_RADIUS;
    if (this.ship.pos.x < -hw) {
      this.ship.pos.x = -hw;
      if (this.ship.vel.x < 0) this.ship.vel.x = 0;
    } else if (this.ship.pos.x > hw) {
      this.ship.pos.x = hw;
      if (this.ship.vel.x > 0) this.ship.vel.x = 0;
    }
    if (this.ship.pos.y < -hh) {
      this.ship.pos.y = -hh;
      if (this.ship.vel.y < 0) this.ship.vel.y = 0;
    } else if (this.ship.pos.y > hh) {
      this.ship.pos.y = hh;
      if (this.ship.vel.y > 0) this.ship.vel.y = 0;
    }
  }

  _collideShipStation() {
    if (!this.station || !this.ship || this.ship.docked) return;
    if (this.station.inDockCorridorPoint(this.ship.pos)) return;
    const minDist = this.station.def.radius + SHIP_RADIUS;
    const dx = this.ship.pos.x - this.station.pos.x;
    const dy = this.ship.pos.y - this.station.pos.y;
    const dist = Math.sqrt(dx * dx + dy * dy);
    if (dist >= minDist) return;
    let nx, ny;
    if (dist < 0.001) { nx = 0; ny = 1; }
    else { nx = dx / dist; ny = dy / dist; }
    const speed = this.ship.vel.len();
    this.ship.pos.set(this.station.pos.x + nx * (minDist + 0.5),
      this.station.pos.y + ny * (minDist + 0.5));
    const vn = this.ship.vel.x * nx + this.ship.vel.y * ny;
    if (vn < 0) {
      this.ship.vel.x -= 1.65 * vn * nx;
      this.ship.vel.y -= 1.65 * vn * ny;
    }
    if (this.immortal) {
      this.ignoredHits++;
      this.fx.burst(this.ship.pos.x, this.ship.pos.y, SPARK_WARM, 8, 150, EFFECT_CATEGORY.DEATH);
      this.ship.invulnerable = Math.max(this.ship.invulnerable, 0.4);
      return;
    }
    if (this.ship.invulnerable > 0) return;
    const damage = MathUtils.clamp((speed - 45) * 0.42, 0, 38);
    if (damage > 0.5) {
      this.ship.damage(PART.HULL, damage);
      if (this.lifeSupport != null) this.lifeSupport.onHullDamage(this.ship, damage);
    }
    this.ship.invulnerable = 1.2;
    this._addShake(damage > 0.5 ? 16 : 7);
    if (damage > 0.5) this.hitStop = 0.09;
    this.fx.burst(this.ship.pos.x, this.ship.pos.y, SPARK_WARM, 14, 210, EFFECT_CATEGORY.IMPACT);
    this.fx.burst(this.ship.pos.x, this.ship.pos.y, SPARK_WHITE, 6, 160, EFFECT_CATEGORY.IMPACT);
    this.fx.shock(this.ship.pos.x, this.ship.pos.y, SHOCK_GOLD, 90);
  }

  _updateMissiles(dt) {
    for (let i = this.missiles.size - 1; i >= 0; i--) {
      const m = this.missiles.get(i);
      if (!m.update(dt)) {
        this.missiles.removeIndex(i);
      } else {
        this.fx.trail(m.pos.x, m.pos.y, -m.vel.x * 0.07, -m.vel.y * 0.07,
          TRAIL_ORANGE, 2.4, 0.28, EFFECT_CATEGORY.MISSILE);
      }
    }
  }

  _updateAsteroids(dt) {
    const despawn2 = DESPAWN_DIST * DESPAWN_DIST;
    for (let i = this.asteroids.size - 1; i >= 0; i--) {
      const a = this.asteroids.get(i);
      a.update(dt);
      if (a.depleted()) { this.asteroids.removeIndex(i); continue; }
      if (a.pos.dst2(this.ship.pos) > despawn2) this.asteroids.removeIndex(i);
    }
  }

  _updateFuel(dt) {
    for (let i = this.fuel.size - 1; i >= 0; i--) {
      if (!this.fuel.get(i).update(dt)) this.fuel.removeIndex(i);
    }
  }

  _updateFragments(dt) {
    const despawn2 = DESPAWN_DIST * DESPAWN_DIST;
    for (let i = this.fragments.size - 1; i >= 0; i--) {
      const f = this.fragments.get(i);
      if (!f.update(dt) || f.pos.dst2(this.ship.pos) > despawn2) {
        this.fragments.removeIndex(i);
      }
    }
  }

  /** Recoge los fragmentos que la nave toca. */
  _collideShipFragments() {
    const captureR = OreFragment.RADIUS + SHIP_RADIUS + OreFragment.CAPTURE_PAD;
    const captureR2 = captureR * captureR;
    for (let i = this.fragments.size - 1; i >= 0; i--) {
      const f = this.fragments.get(i);
      if (f.pos.dst2(this.ship.pos) > captureR2) continue;
      if (f.collect(this.ship.cargo)) {
        this.fx.burst(f.pos.x, f.pos.y, OreFragment.colorFor(f.commodity), 8, 120, EFFECT_CATEGORY.IMPACT);
        this.fx.burst(f.pos.x, f.pos.y, SPARK_WHITE, 3, 80, EFFECT_CATEGORY.IMPACT);
        this.fragments.removeIndex(i);
      }
    }
  }

  _laserImpactX(a) {
    const dx = a.pos.x - this.ship.pos.x;
    const dy = a.pos.y - this.ship.pos.y;
    const len = Math.sqrt(dx * dx + dy * dy);
    if (len < 0.001) return a.pos.x;
    return a.pos.x - (dx / len) * a.radius * 0.85;
  }

  _laserImpactY(a) {
    const dx = a.pos.x - this.ship.pos.x;
    const dy = a.pos.y - this.ship.pos.y;
    const len = Math.sqrt(dx * dx + dy * dy);
    if (len < 0.001) return a.pos.y;
    return a.pos.y - (dy / len) * a.radius * 0.85;
  }

  /** Chispas y partículas de mineral en el punto de impacto del láser. */
  _emitMiningSparks() {
    const target = this.ship.laser.target;
    if (!target || target.depleted()) return;
    const ix = this._laserImpactX(target);
    const iy = this._laserImpactY(target);
    const beam = Visuals.laserColor(target.type);
    this.fx.trail(ix, iy, -this.ship.dir.x * 18, -this.ship.dir.y * 18, beam, 2.2, 0.22, EFFECT_CATEGORY.IMPACT);
    if (MathUtils.random() < 0.28) {
      const mineral = OreFragment.colorFor(target.type.minerals[0]);
      this.fx.trail(ix, iy, MathUtils.random(-40, 40), MathUtils.random(-40, 40),
        mineral, 2.6, 0.30, EFFECT_CATEGORY.IMPACT);
    }
  }

  _collideShipAsteroids() {
    if (this.immortal) {
      for (let i = this.asteroids.size - 1; i >= 0; i--) {
        const a = this.asteroids.get(i);
        if (a.hit(this.ship.pos, SHIP_RADIUS)) {
          this.ignoredHits++;
          this.fx.burst(a.pos.x, a.pos.y, SPARK_WARM, 8, 150, EFFECT_CATEGORY.IMPACT);
          this.asteroids.removeIndex(i);
          return;
        }
      }
      return;
    }
    if (this.ship.invulnerable > 0) return;
    for (let i = this.asteroids.size - 1; i >= 0; i--) {
      const a = this.asteroids.get(i);
      if (a.hit(this.ship.pos, SHIP_RADIUS)) {
        this._damageShip(a);
        this.ship.invulnerable = 1.5;
        this._addShake(20);
        this.fx.burst(this.ship.pos.x, this.ship.pos.y, EXPLOSION_ORANGE, 22, 340, EFFECT_CATEGORY.IMPACT);
        this.fx.burst(this.ship.pos.x, this.ship.pos.y, SPARK_WHITE, 8, 220, EFFECT_CATEGORY.IMPACT);
        this.fx.shock(this.ship.pos.x, this.ship.pos.y, SHOCK_GOLD, 130);
        this.fx.burst(a.pos.x, a.pos.y, new Color(0.8, 0.8, 0.8, 1), 14, 220, EFFECT_CATEGORY.IMPACT);
        this.hitStop = 0.09;
        this.asteroids.removeIndex(i);
        return;
      }
    }
  }

  /** Un impacto muerde el casco y además daña un sistema al azar. */
  _damageShip(a) {
    const base = a.size === SMALL ? 14 : a.size === MEDIUM ? 24 : 36;
    this.ship.damage(PART.HULL, base * MathUtils.random(0.85, 1.20));
    if (this.lifeSupport != null) this.lifeSupport.onHullDamage(this.ship, base);
    const system = PART.ENGINE + MathUtils.random(0, PART_COUNT - 2);
    const wasOk = this.ship.part[system] > 0;
    this.ship.damage(system, base * MathUtils.random(0.70, 1.30));
    if (wasOk && this.ship.part[system] <= 0) {
      if (system === PART.WING_LEFT || system === PART.WING_RIGHT) {
        this.fx.burst(this.ship.pos.x, this.ship.pos.y, WING_DEBRIS, 18, 260, EFFECT_CATEGORY.IMPACT);
        this.fx.burst(this.ship.pos.x, this.ship.pos.y, EXPLOSION_ORANGE, 10, 180, EFFECT_CATEGORY.IMPACT);
      }
      this.fx.burst(this.ship.pos.x, this.ship.pos.y, new Color(1, 0.32, 0.42, 1), 16, 240, EFFECT_CATEGORY.IMPACT);
      this.fx.shock(this.ship.pos.x, this.ship.pos.y, SHOCK_GOLD, 90);
    }
  }

  /** Gas escapando del casco dañado; más denso cuando hay brecha crítica. */
  _emitLeak(dt) {
    if (this.lifeSupport == null || this.lifeSupport.leak <= 0.01) return;
    const rate = (this.lifeSupport.breach ? 9 : 4) + this.lifeSupport.leak * 0.8;
    if (MathUtils.random() > Math.min(1, dt * rate)) return;
    const angle = MathUtils.random(360);
    const ox = MathUtils.cosDeg(angle) * SHIP_RADIUS * 0.9;
    const oy = MathUtils.sinDeg(angle) * SHIP_RADIUS * 0.9;
    this.fx.trail(this.ship.pos.x + ox, this.ship.pos.y + oy,
      -this.ship.dir.x * 24 + ox * 1.8, -this.ship.dir.y * 24 + oy * 1.8,
      LEAK_GAS, this.lifeSupport.breach ? 3.2 : 2.4,
      this.lifeSupport.breach ? 0.55 : 0.38, EFFECT_CATEGORY.LEAK);
  }

  /** Humo y chispas desde el muñón de cada ala perdida. */
  _emitWingDamage(dt) {
    if (this.ship.part[PART.WING_LEFT] > 0 && this.ship.part[PART.WING_RIGHT] > 0) return;
    const size = SHIP_RADIUS * 1.28;
    const c = MathUtils.cosDeg(this.ship.heading);
    const sn = MathUtils.sinDeg(this.ship.heading);
    if (this.ship.part[PART.WING_LEFT] <= 0) this._emitWingSmoke(0.42, c, sn, size, dt);
    if (this.ship.part[PART.WING_RIGHT] <= 0) this._emitWingSmoke(-0.42, c, sn, size, dt);
  }

  _emitWingSmoke(lateral, c, sn, size, dt) {
    if (MathUtils.random() > dt * 13) return;
    const wx = this.ship.pos.x - lateral * sn * size;
    const wy = this.ship.pos.y + lateral * c * size;
    const vx = -this.ship.dir.x * 35 + this.ship.vel.x * 0.20;
    const vy = -this.ship.dir.y * 35 + this.ship.vel.y * 0.20;
    this.fx.trail(wx, wy, vx, vy, WING_SMOKE, 3.2, 0.55, EFFECT_CATEGORY.IMPACT);
    if (MathUtils.random() < 0.35) {
      this.fx.trail(wx, wy, vx * 1.2, vy * 1.2, SPARK_WARM, 2.2, 0.30, EFFECT_CATEGORY.IMPACT);
    }
  }

  _collideShipFuel() {
    const captureR = FuelPickup.RADIUS + SHIP_RADIUS + FuelPickup.CAPTURE_PAD;
    const captureR2 = captureR * captureR;
    for (let i = this.fuel.size - 1; i >= 0; i--) {
      const f = this.fuel.get(i);
      if (f.pos.dst2(this.ship.pos) <= captureR2) {
        this.ship.refuel(FuelPickup.AMOUNT);
        this.fx.burst(f.pos.x, f.pos.y, SPARK_GREEN, 14, 170, EFFECT_CATEGORY.IMPACT);
        this.fx.burst(f.pos.x, f.pos.y, SPARK_WHITE, 6, 110, EFFECT_CATEGORY.IMPACT);
        this.fx.shock(f.pos.x, f.pos.y, SHOCK_GREEN, 70);
        this.fuel.removeIndex(i);
      }
    }
  }

  _collideMissilesAsteroids() {
    for (let m = this.missiles.size - 1; m >= 0; m--) {
      const miss = this.missiles.get(m);
      for (let i = this.asteroids.size - 1; i >= 0; i--) {
        const a = this.asteroids.get(i);
        if (!a.hit(miss.pos, Missile.RADIUS)) continue;
        this.missiles.removeIndex(m);
        a.hp -= miss.damage;
        a.flash = 0.08;
        this.fx.burst(miss.pos.x, miss.pos.y, SPARK_WARM, 5, 140, EFFECT_CATEGORY.IMPACT);
        if (a.hp <= 0) this._destroyAsteroid(i);
        break;
      }
    }
  }

  _destroyAsteroid(index) {
    const a = this.asteroids.get(index);
    const remaining = Math.max(0, a.reserve);
    this.score += Math.max(10, a.maxReserve * 2);
    this._addShake(a.size === LARGE ? 12 : a.size === MEDIUM ? 7 : 4);
    this.destroyedAsteroids++;
    this.lastDestroyedSize = a.size;
    this.fx.burst(a.pos.x, a.pos.y, SPARK_WARM, 20, 280, EFFECT_CATEGORY.DEATH);
    this.fx.burst(a.pos.x, a.pos.y, EXPLOSION_ORANGE, 10, 190, EFFECT_CATEGORY.DEATH);
    this.fx.burst(a.pos.x, a.pos.y, SPARK_WHITE, 6, 150, EFFECT_CATEGORY.DEATH);
    this.fx.shock(a.pos.x, a.pos.y, SHOCK_GOLD, a.radius * 5.5);
    this.asteroids.removeIndex(index);
    if (remaining <= 0) return;
    const fragmentUnits = Math.round(remaining * this.fragmentShare);
    const debrisUnits = remaining - fragmentUnits - Math.round(remaining * this.fragmentLoss);
    if (fragmentUnits > 0) this._spawnFragments(a, fragmentUnits);
    if (a.size !== SMALL && debrisUnits >= 2) {
      this._splitAsteroid(a, a.size === LARGE ? MEDIUM : SMALL, debrisUnits);
    }
  }

  /** Reparte {@code units} UM de la reserva restante en fragmentos físicos. */
  _spawnFragments(parent, units) {
    const batch = parent.compositionBatch(units);
    for (const cargo of batch) {
      if (cargo.amount <= 0) continue;
      let left = cargo.amount;
      const pieces = left >= 2 ? 2 : 1;
      for (let i = 0; i < pieces; i++) {
        const share = i === pieces - 1 ? left : Math.max(1, Math.floor(left / (pieces - i)));
        left -= share;
        const angle = MathUtils.random(360);
        const speed = MathUtils.random(30, 95);
        const dist = MathUtils.random(6, parent.radius * 0.7);
        const x = parent.pos.x + MathUtils.cosDeg(angle) * dist;
        const y = parent.pos.y + MathUtils.sinDeg(angle) * dist;
        this.fragments.add(new OreFragment(x, y, cargo.commodity, share,
          parent.vel.x * 0.35 + MathUtils.cosDeg(angle) * speed,
          parent.vel.y * 0.35 + MathUtils.sinDeg(angle) * speed));
      }
    }
  }

  _splitAsteroid(parent, size, units) {
    const each = Math.floor(units / 2);
    for (let i = 0; i < 2; i++) {
      const share = i === 0 ? each : units - each;
      if (share <= 0) continue;
      const offset = (i === 0 ? -1 : 1) * parent.radius * 0.35;
      const x = parent.pos.x + offset;
      const y = parent.pos.y + offset * 0.6;
      const child = new Asteroid(x, y, size, parent.type, share, share,
        Asteroid.seedFrom(x, y, size, parent.type));
      child.vel.add(parent.vel).scl(1.2);
      this.asteroids.add(child);
    }
  }

  // ---------- generación procedural ----------

  /** Genera una vez las zonas alrededor de la nave. */
  _updateChunks() {
    const cx = chunkOf(this.ship.pos.x);
    const cy = chunkOf(this.ship.pos.y);
    for (let dx = -RING; dx <= RING; dx++) {
      for (let dy = -RING; dy <= RING; dy++) {
        const k = key(cx + dx, cy + dy);
        if (!this.generated.has(k)) {
          this.generated.add(k);
          this._generateChunk(cx + dx, cy + dy);
        }
      }
    }
  }

  _generateChunk(cx, cy) {
    const rnd = new Random(wrap64(BigInt(cx) * 73856093n ^ BigInt(cy) * 19349663n));
    const count = 2 + rnd.nextInt(3) + Math.min(this.wave / 2, 2);
    const safe = Math.max(SAFE_RADIUS, this.sector.safeRadius);
    for (let i = 0; i < count && this.asteroids.size < MAX_ASTEROIDS; i++) {
      const x = (cx + rnd.nextFloat()) * CHUNK;
      const y = (cy + rnd.nextFloat()) * CHUNK;
      if (this.outsideSector(x, y)) continue;
      if (x * x + y * y < safe * safe) continue;
      if (this.station.inSafeZone(x, y) || this.playerStation.inSafeZone(x, y)) continue;
      const roll = rnd.nextInt(100);
      const size = roll < 50 ? SMALL : roll < 85 ? MEDIUM : LARGE;
      const type = GameData.rollAsteroidTypeProfile(rnd, this.sector.profile);
      const seed = rnd.nextLong();
      this.asteroids.add(new Asteroid(x, y, size, type, -1, -1, seed));
    }
    if (rnd.nextFloat() < GameData.fuelChance(this.sector.profile)) {
      const x = (cx + rnd.nextFloat()) * CHUNK;
      const y = (cy + rnd.nextFloat()) * CHUNK;
      if (!this.outsideSector(x, y) && !this.station.inSafeZone(x, y)
          && !this.playerStation.inSafeZone(x, y)) {
        this.fuel.add(new FuelPickup(x, y));
      }
    }
  }

  /** Un punto está fuera si supera la mitad del ancho/alto del sector. */
  outsideSector(x, y) {
    return x < -this.halfWidth() || x > this.halfWidth()
      || y < -this.halfHeight() || y > this.halfHeight();
  }

  _addShake(amount) {
    this.shake = Math.max(this.shake, Visuals.reduceMotion ? amount * 0.25 : amount);
  }

  /** Borde visible del sector. */
  drawSectorBounds(shapes) {
    const hw = this.halfWidth();
    const hh = this.halfHeight();
    const thick = 10;
    shapes.setColor(0.28, 0.55, 0.92, 0.55);
    shapes.rect(-hw, -hh, hw * 2, thick);
    shapes.rect(-hw, hh - thick, hw * 2, thick);
    shapes.rect(-hw, -hh, thick, hh * 2);
    shapes.rect(hw - thick, -hh, thick, hh * 2);
    shapes.setColor(0.55, 0.82, 1, 0.30);
    shapes.rect(-hw + thick, -hh + thick, hw * 2 - thick * 2, 2);
    shapes.rect(-hw + thick, hh - thick - 2, hw * 2 - thick * 2, 2);
    shapes.rect(-hw + thick, -hh + thick, 2, hh * 2 - thick * 2);
    shapes.rect(hw - thick - 2, -hh + thick, 2, hh * 2 - thick * 2);
  }

  /** Haz continuo desde el morro hasta el punto de impacto, con color por tipo. */
  drawMiningBeam(shapes) {
    const target = this.ship.laser.target;
    if (!this.ship.laser.active || target == null || target.depleted()) return;
    const sx = this.ship.pos.x + this.ship.dir.x * SHIP_RADIUS * 0.9;
    const sy = this.ship.pos.y + this.ship.dir.y * SHIP_RADIUS * 0.9;
    const ex = this._laserImpactX(target);
    const ey = this._laserImpactY(target);
    const beam = Visuals.laserColor(target.type);
    // Tinte por nivel LASER (UPD-007.md:241): desde el nivel 2 el haz se
    // calienta hacia un blanco incandescente; niveles 0/1 quedan intactos.
    // Determinista y sin allocations (solo mezcla escalar de los canales).
    const heat = Math.min(1, Math.max(0, this.ship.laser.level() - 1) * 0.25);
    const br = beam.r + (1 - beam.r) * 0.25 * heat;
    const bg = beam.g + (1 - beam.g) * 0.18 * heat;
    const bb = beam.b + (1 - beam.b) * 0.05 * heat;
    const pulse = 0.85 + 0.15 * MathUtils.sin(this.elapsed * 12);
    const energy = this.ship.capacitor.fraction();

    shapes.setColor(br, bg, bb, 0.30 * energy);
    shapes.rectLine(sx, sy, ex, ey, 5.2 + 1.6 * pulse);
    shapes.setColor(br, bg, bb, 0.16 * energy);
    shapes.rectLine(sx, sy, ex, ey, (7 + 2 * pulse) * 1.6);
    shapes.setColor(br, bg, bb, 0.55 * energy);
    shapes.rectLine(sx, sy, ex, ey, 3.2 + 1.2 * pulse);
    shapes.setColor(1, 1, 1, 0.75 * energy);
    shapes.rectLine(sx, sy, ex, ey, 1.2);
    const travel = (this.elapsed * 1.9) % 1;
    for (let k = 0; k < 2; k++) {
      const t = (travel + k * 0.5) % 1;
      const mx = sx + (ex - sx) * t;
      const my = sy + (ey - sy) * t;
      shapes.setColor(br, bg, bb, 0.85 * (1 - t * 0.45) * energy);
      shapes.circle(mx, my, 2.1 + pulse * 0.6, 8);
      shapes.setColor(1, 1, 1, 0.9 * (1 - t * 0.45) * energy);
      shapes.circle(mx, my, 1.05, 6);
    }

    shapes.setColor(br, bg, bb, 0.28 * energy);
    shapes.circle(ex, ey, (target.radius * 0.42 + 4) * pulse, 14);
    shapes.setColor(1, 0.95, 0.75, 0.85 * energy);
    shapes.circle(ex, ey, 2.6 + 1.2 * pulse, 10);
    const sparkLen = 3 + 3.4 * pulse;
    for (let i = 0; i < 4; i++) {
      const sa = this.elapsed * 2.1 + i * 90;
      const dx = MathUtils.cosDeg(sa) * (target.radius * 0.42 + 4 + sparkLen);
      const dy = MathUtils.sinDeg(sa) * (target.radius * 0.42 + 4 + sparkLen);
      shapes.setColor(br, bg, bb, 0.55 * energy);
      shapes.rectLine(ex, ey, ex + dx, ey + dy, 1.4);
    }
  }

  /** Haces del rayo tractor hacia los fragmentos atraídos. */
  drawTractorBeams(shapes) {
    if (!this.ship.tractor.active()) return;
    const c = Visuals.TRACTOR;
    const pulse = 0.7 + 0.3 * MathUtils.sin(this.elapsed * 14);
    const noseX = this.ship.pos.x + this.ship.dir.x * SHIP_RADIUS * 0.85;
    const noseY = this.ship.pos.y + this.ship.dir.y * SHIP_RADIUS * 0.85;
    shapes.setColor(c.r, c.g, c.b, 0.9);
    shapes.circle(noseX, noseY, 2.6 + pulse * 0.8, 10);
    shapes.setColor(1, 1, 1, 0.75);
    shapes.circle(noseX, noseY, 1.2, 6);
    for (let i = 0; i < this.ship.tractor.targets.size; i++) {
      const f = this.ship.tractor.targets.get(i);
      const dx = f.pos.x - this.ship.pos.x;
      const dy = f.pos.y - this.ship.pos.y;
      const len = Math.sqrt(dx * dx + dy * dy);
      if (len < 0.001) continue;
      const nx = -dy / len;
      const ny = dx / len;
      shapes.setColor(c.r, c.g, c.b, 0.12);
      shapes.rectLine(this.ship.pos.x, this.ship.pos.y, f.pos.x, f.pos.y, 4.2);
      shapes.setColor(c.r, c.g, c.b, 0.38);
      shapes.rectLine(this.ship.pos.x, this.ship.pos.y, f.pos.x, f.pos.y, 1.4);
      const travel = (this.elapsed * 1.35 + i * 0.31) % 1;
      for (let k = 0; k < 4; k++) {
        const p = (travel + k * 0.25) % 1;
        const cx = this.ship.pos.x + dx * p;
        const cy = this.ship.pos.y + dy * p;
        const half = 3.6 + p * 8.4;
        const alpha = (0.32 + 0.42 * (1 - p)) * (0.72 + 0.28 * pulse);
        shapes.setColor(c.r, c.g, c.b, alpha);
        shapes.rectLine(cx - nx * half, cy - ny * half, cx + nx * half, cy + ny * half, 1.6);
      }
      shapes.setColor(1, 1, 1, 0.55);
      shapes.circle(f.pos.x, f.pos.y, 2.2 + pulse, 8);
    }
  }

  drawLegacyWreck(shapes) {
    if (!this.legacyWreck) return;
    shapes.setColor(0.55, 0.18, 0.22, 0.28);
    shapes.circle(this.legacyWreckPos.x, this.legacyWreckPos.y, SHIP_RADIUS * 2.2, 20);
    // Chatarra real (X-4): clase genuina del naufragio y categoría SCRAP,
    // así el casco se pinta desgastado y sin la espina luminosa de nave nueva.
    Ship._drawBody(shapes, this.legacyWreckPos.x, this.legacyWreckPos.y, this.legacyWreckHeading,
      SHIP_RADIUS * 1.15, false, 0.55, 0,
      this.legacyWreckParts[PART.WING_LEFT], this.legacyWreckParts[PART.WING_RIGHT],
      this.legacyWreckClass, SHIP_CATEGORY.SCRAP, null, null);
  }

  /** Dibuja el mundo visible con la cámara ya posicionada. */
  draw(shapes) {
    this.drawSectorBounds(shapes);
    this.station.draw(shapes, this.elapsed);
    if (this.playerStation.inSector(this.sector.id)) {
      this.playerStation.draw(shapes, this.elapsed);
    }
    this.traffic.draw(shapes, this.station, this.elapsed);
    for (let i = 0; i < this.fuel.size; i++) this.fuel.get(i).draw(shapes);
    for (let i = 0; i < this.fragments.size; i++) this.fragments.get(i).draw(shapes);
    for (let i = 0; i < this.asteroids.size; i++) this.asteroids.get(i).draw(shapes);
    this.drawMiningBeam(shapes);
    this.drawTractorBeams(shapes);
    for (let i = 0; i < this.missiles.size; i++) this.missiles.get(i).draw(shapes);
    this.fx.draw(shapes);
    this.drawLegacyWreck(shapes);
    this.pilot.draw(shapes, this.ship, this.elapsed);
    this.ship.draw(shapes, this.elapsed);
    if (this.station != null) this.station.drawBayLip(shapes, this.elapsed);
  }

  /** Brillos aditivos del mundo. */
  drawGlow(batch, art) {
    this.station.drawGlow(batch, art, this.elapsed);
    this.traffic.drawGlow(batch, art, this.station, this.elapsed);
    for (let i = 0; i < this.fuel.size; i++) this.fuel.get(i).drawGlow(batch, art);
    for (let i = 0; i < this.fragments.size; i++) this.fragments.get(i).drawGlow(batch, art);
    for (let i = 0; i < this.asteroids.size; i++) this.asteroids.get(i).drawGlow(batch, art);
    const beamTarget = this.ship.laser.target;
    if (this.ship.laser.active && beamTarget != null && !beamTarget.depleted()) {
      const beam = Visuals.laserColor(beamTarget.type);
      const ix = this._laserImpactX(beamTarget);
      const iy = this._laserImpactY(beamTarget);
      const pulse = 0.75 + 0.25 * MathUtils.sin(this.elapsed * 12);
      art.glow(batch, ix, iy, beamTarget.radius * 1.9, beam, 0.30 * pulse);
      art.glow(batch, this.ship.pos.x + this.ship.dir.x * SHIP_RADIUS,
        this.ship.pos.y + this.ship.dir.y * SHIP_RADIUS,
        26, beam, 0.18 * pulse);
    }
    if (this.ship.tractor.active()) {
      for (let i = 0; i < this.ship.tractor.targets.size; i++) {
        const f = this.ship.tractor.targets.get(i);
        art.glow(batch, f.pos.x, f.pos.y, OreFragment.RADIUS * 4.5,
          Visuals.TRACTOR, 0.20);
      }
    }
    for (let i = 0; i < this.missiles.size; i++) this.missiles.get(i).drawGlow(batch, art);
    this.pilot.drawGlow(batch, art, this.ship, this.elapsed);
    this.ship.drawGlow(batch, art, this.elapsed);
    this.fx.drawGlow(batch, art);
  }
}

const ASTEROID_BY_NAME = { C: ASTEROID_TYPE.C, S: ASTEROID_TYPE.S, M: ASTEROID_TYPE.M };
