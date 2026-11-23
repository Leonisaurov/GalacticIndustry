// Sesión de juego (GameSession): perfil del jugador, sector activo y servicios de guardado.
import { PlayerProfile } from "./PlayerProfile.js";
import { Upgrades } from "./Upgrades.js";
import { Pilot } from "./Pilot.js";
import { LifeSupport } from "./LifeSupport.js";
import { UniverseState } from "./UniverseState.js";
import { GameData, newUniverse, START_SECTOR_ID } from "./GameData.js";
import { SectorStreamer } from "./SectorStreamer.js";
import { SectorRuntime } from "./SectorRuntime.js";
import { GameWorld } from "./GameWorld.js";
import { SectorDef } from "./SectorDef.js";
import { PlayerStation } from "./PlayerStation.js";
import { ShipSpec, SHIP_CATEGORY } from "./ShipSpec.js";
import { ShipOffer } from "./ShipOffer.js";
import { SHIP_CLASS } from "./ShipClassDef.js";
import { ShipMarket } from "./ShipMarket.js";
import { MathUtils } from "../gdx/MathUtils.js";

/** Clave heredada de la partida en curso (run2). */
export const RUN_KEY = "run2";

export class GameSession {
  static RUN_KEY = RUN_KEY;

  constructor(upgrades = null) {
    this.profile = upgrades ? new PlayerProfile(null, null, null, upgrades) : PlayerProfile.create(new Upgrades(true));
    this.pilot = new Pilot();
    this.lifeSupport = new LifeSupport();
    this.universe = newUniverse();
    this.currentSector = this.universe.defaultSector();
    this.playerStation = new PlayerStation();
    this.streamer = new SectorStreamer(this.universe, this.playerStation);
    this.streamer.switchTo(this.currentSector?.id, null);
    this.universe.discoverInitial(this.currentSector?.id);
    this.sector = new GameWorld(this.profile.upgrades, this.currentSector,
      this.universe.galaxyOfSector(this.currentSector?.id), this.playerStation);
    this.sector.attachLifeSupport(this.lifeSupport);

    /** Última posición conocida del avatar dentro del interior. */
    this.interiorRoom = null;
    this.interiorX = 0;
    this.interiorY = 0;
    this.interiorActive = false;

    /**
     * Zoom del jugador por contexto (persistido en el guardado v3, bloque
     * `zoom`). Exterior: [0.55, 1.0]; interior: [0.40, 2.0].
     */
    this.zoomExterior = 1;
    this.zoomInterior = 1;

    /** Propiedad de nave (UPD-006-T27). Los guardados antiguos migran a true. */
    this.hasShip = true;
    /** Fondo de arranque concedido una sola vez por cuenta. */
    this.starterBudgetGranted = false;
    this.starterBudget = 0;
    /** Nave comprada en el mercado; null si es la nave clásica de pruebas. */
    this.ownedShip = null;
    /** Mercado determinista de naves de la nodriza. */
    this.shipMarket = null;

    this._runActive = false;
  }

  upgrades() { return this.profile.upgrades; }
  ship() { return this.sector.ship; }
  /** Bodega de la nave activa. */
  cargo() { return this.sector.ship.cargo; }

  /** Estado del interior: abre/cierra la secuencia y guarda la posición. */
  saveAvatar(avatar, active) {
    if (avatar == null) {
      this.interiorActive = active;
      return;
    }
    this.interiorRoom = avatar.roomId;
    this.interiorX = avatar.x;
    this.interiorY = avatar.y;
    this.interiorActive = active;
  }

  restoreAvatar(avatar) {
    if (avatar == null || this.interiorRoom == null) return;
    avatar.roomId = this.interiorRoom;
    avatar.x = this.interiorX;
    avatar.y = this.interiorY;
  }

  /** Captura el estado resumido del sector actual en el universo. */
  captureCurrentSector() {
    const snapshot = SectorRuntime.capture(this.sector,
      this.currentSector?.id ?? "sol-prime");
    this.universe.putSnapshot(snapshot);
    return snapshot;
  }

  /**
   * Cambia el sector activo conservando la nave (combustible, carga, daños y
   * energía). El sector anterior queda como snapshot y el destino se carga
   * desde el streaming. Devuelve el nuevo runtime o null si el ID no existe.
   */
  switchSector(sectorId) {
    const target = this.universe.sector(sectorId);
    if (target == null || this.sector == null) return null;
    const old = this.sector;
    const previousActive = this.streamer.activeId;
    this.streamer.switchTo(sectorId, old);
    const next = this.streamer.load(sectorId, this.profile.upgrades);
    if (next == null) {
      this.streamer.activeId = previousActive;
      this.streamer._recomputeLoaded();
      return null;
    }
    next.ship.copyTravelStateFrom(old.ship);
    next.attachLifeSupport(this.lifeSupport);
    this.universe.discover(sectorId);
    this.universe.discoverSystem(target.systemId);
    this.currentSector = target;
    this.sector = next;
    return next;
  }

  runActive() { return this._runActive; }

  /** Marca la sesión como cargada/activa tras un guardado v2 válido. */
  markActive() { this._runActive = true; }

  /** Empieza una partida nueva en el sector actual. */
  startRun() {
    this.pilot.reset();
    this.lifeSupport.reset();
    this.sector.start();
    this._runActive = true;
  }

  /** Arranca el flujo de comienzo aprobado (UPD-006-T27). */
  beginStarterFlow(resetWorld = true) {
    if (!this.starterBudgetGranted) {
      this.profile.upgrades.setCoins(1200);
      this.starterBudget = 1200;
      this.starterBudgetGranted = true;
    }
    this.hasShip = false;
    this.ownedShip = null;
    if (this.shipMarket == null) {
      this.shipMarket = new ShipMarket(GameSession._marketSeed(this.profile.id));
    }
    this.pilot.reset();
    this.lifeSupport.reset();
    if (resetWorld) {
      this.sector.start();
    } else {
      this.sector.ship.reset(this.profile.upgrades, 0, 0);
    }
    this.sector.ship.wrecked = true;
    this.sector.ship.docked = false;
    this._runActive = true;
  }

  static _marketSeed(id) {
    let hash = 0x5A17C0DEn;
    if (id != null) {
      for (let i = 0; i < id.length; i++) {
        hash = hash * 31n + BigInt(id.charCodeAt(i));
      }
    }
    // Aritmética long de Java (con signo, 64 bits).
    hash = hash & 0xffffffffffffffffn;
    if (hash >= (1n << 63n)) hash -= (1n << 64n);
    return hash;
  }

  marketSeed() { return GameSession._marketSeed(this.profile?.id); }

  /** Coste total de una oferta con el combustible inicial solicitado. */
  purchaseCost(offer, fuelUnits) {
    if (!offer || !offer.spec) return 0;
    const units = Math.max(0, Math.min(fuelUnits, Math.floor(offer.spec.fuelCapacity)));
    return offer.spec.price + units;
  }

  /**
   * Compra la nave y la deja en la boca de atraque. Exige que el combustible
   * inicial llegue al mínimo operativo (60 UM) y que quede saldo.
   */
  purchaseShip(offer, fuelUnits) {
    if (!offer || !offer.spec || this.hasShip) return false;
    if (fuelUnits < 60 || fuelUnits > Math.floor(offer.spec.fuelCapacity)) return false;
    const cost = this.purchaseCost(offer, fuelUnits);
    if (this.profile.upgrades.coins() < cost) return false;
    if (!this.profile.upgrades.spendCoins(cost)) return false;
    this.hasShip = true;
    this.ownedShip = offer.spec;
    const ship = this.sector.ship;
    offer.spec.applyTo(ship, this.profile.upgrades);
    ship.fuel = Math.min(fuelUnits, ship.maxFuel);
    if (this.sector.station != null) {
      this.sector.station.snapToDock(ship.pos);
      ship.heading = this.sector.station.dockHeading();
      ship.dir.set(MathUtils.cosDeg(ship.heading), MathUtils.sinDeg(ship.heading));
    }
    ship.docked = false;
    ship.wrecked = false;
    return true;
  }

  /** Nave de servicio de emergencia (UPD-006-T31), sin coste inmediato. */
  grantServiceShip() {
    if (this.hasShip) return false;
    const spec = new ShipSpec("service-1", "NAVE DE SERVICIO",
      SHIP_CATEGORY.SCRAP, SHIP_CLASS.MINER, 70, 0.45,
      110, 1.15, 1.10, 85, [], 0,
      "Cesion de la nodriza; se descuenta de los proximos beneficios.");
    this.hasShip = true;
    this.ownedShip = spec;
    spec.applyTo(this.sector.ship, this.profile.upgrades);
    this.sector.ship.fuel = Math.min(60, this.sector.ship.maxFuel);
    if (this.sector.station != null) {
      this.sector.station.snapToDock(this.sector.ship.pos);
      this.sector.ship.heading = this.sector.station.dockHeading();
    }
    this.sector.ship.docked = false;
    this.sector.ship.wrecked = false;
    this.profile.upgrades.addDebt(300);
    return true;
  }

  /** Carga la partida guardada (legado run2). Devuelve true si había una válida. */
  loadRun() {
    return this.restoreLegacy(this.profile.upgrades.getText(RUN_KEY));
  }

  /** Restaura el formato heredado (texto del mundo + líneas de piloto/soporte). */
  restoreLegacy(saved) {
    if (saved == null) return false;
    let parsedPilot = null;
    let parsedLife = null;
    for (const line of saved.split("\n")) {
      if (line.startsWith("pilot ")) {
        const candidate = new Pilot();
        if (candidate.restore(line)) parsedPilot = candidate;
      } else if (line.startsWith("life ")) {
        const candidate = new LifeSupport();
        if (candidate.restore(line)) parsedLife = candidate;
      }
    }
    if (this.sector.restore(saved)) {
      if (parsedPilot != null) {
        this.pilot.copyFrom(parsedPilot);
      } else {
        this.pilot.reset();
      }
      if (parsedLife != null) {
        this.lifeSupport.copyFrom(parsedLife);
      } else {
        this.lifeSupport.reset();
      }
      this._runActive = true;
      return true;
    }
    return false;
  }

  /** Guarda la partida si hay una activa y no ha terminado. */
  saveRun() {
    if (this._runActive && !this.sector.isOver()) {
      this.profile.upgrades.putText(RUN_KEY,
        `${this.pilot.serialize()}\n${this.lifeSupport.serialize()}\n${this.sector.serialize()}`);
      return true;
    }
    return false;
  }

  /** Borra la partida guardada y deja la sesión sin partida activa. */
  clearRun() {
    this._runActive = false;
    this.profile.upgrades.putText(RUN_KEY, null);
  }

  /** Avanza el sector activo y el consumo de O2 del piloto. */
  update(dt, c) {
    this.sector.update(dt, c);
    this.lifeSupport.update(this.pilot, this.sector.ship, dt);
  }
}
