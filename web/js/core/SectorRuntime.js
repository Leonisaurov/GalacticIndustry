// Captura y restaura el estado resumido de un sector (SectorRuntime).
import { ASTEROID_TYPE } from "./AsteroidType.js";
import { Asteroid } from "./Asteroid.js";
import { FuelPickup } from "./FuelPickup.js";

export class Snapshot {
  constructor(sectorId) {
    this.sectorId = sectorId;
    /** IDs de chunks ya generados (claves BigInt). */
    this.chunks = [];
    /** Rocas activas. */
    this.asteroids = [];
    /** Bidones con su vida restante. */
    this.fuel = [];
    /** Misiones aceptadas del sector. */
    this.missions = [];
    /** Agentes autónomos del sector. */
    this.agents = [];
  }
}

export class Rock {
  constructor() {
    this.x = 0; this.y = 0;
    this.vx = 0; this.vy = 0;
    this.size = 0;
    this.hp = 0;
    this.type = ASTEROID_TYPE.C;
    this.reserve = 0;
    this.maxReserve = 0;
    this.seed = 0n;
  }
}

export class Fuel {
  constructor() {
    this.x = 0;
    this.y = 0;
    this.life = 0;
  }
}

export const SectorRuntime = {
  Snapshot,
  Rock,
  Fuel,

  /** Captura el estado resumido de un sector. */
  capture(world, sectorId) {
    const snapshot = new Snapshot(sectorId);
    if (!world) return snapshot;
    for (const k of world.generatedChunks()) snapshot.chunks.push(k);
    for (let i = 0; i < world.asteroids.size; i++) {
      const a = world.asteroids.get(i);
      const rock = new Rock();
      rock.x = a.pos.x;
      rock.y = a.pos.y;
      rock.vx = a.vel.x;
      rock.vy = a.vel.y;
      rock.size = a.size;
      rock.hp = a.hp;
      rock.type = a.type;
      rock.reserve = a.reserve;
      rock.maxReserve = a.maxReserve;
      rock.seed = a.seed;
      snapshot.asteroids.push(rock);
    }
    for (let i = 0; i < world.fuel.size; i++) {
      const f = world.fuel.get(i);
      const fuel = new Fuel();
      fuel.x = f.pos.x;
      fuel.y = f.pos.y;
      fuel.life = f.lifeRemaining ? f.lifeRemaining() : f.life;
      snapshot.fuel.push(fuel);
    }
    if (world.station && world.station.missions) {
      snapshot.missions = world.station.missions.missions();
    }
    if (world.agents && Array.isArray(world.agents.agents)) {
      snapshot.agents = [...world.agents.agents];
    }
    return snapshot;
  },

  /** Restaura un snapshot en un mundo del mismo sector. */
  restore(world, snapshot) {
    if (!world || !snapshot) return;
    world.asteroids.clear();
    world.fuel.clear();
    world.fragments.clear();
    for (const rock of snapshot.asteroids) {
      const asteroid = new Asteroid(rock.x, rock.y, rock.size, rock.type,
        rock.reserve, rock.maxReserve, rock.seed);
      asteroid.pos.set(rock.x, rock.y);
      asteroid.vel.set(rock.vx, rock.vy);
      asteroid.hp = rock.hp;
      world.asteroids.add(asteroid);
    }
    for (const fuel of snapshot.fuel) {
      world.fuel.add(new FuelPickup(fuel.x, fuel.y, Math.max(0.01, fuel.life)));
    }
    world.generatedChunks().clear();
    for (const k of snapshot.chunks) world.generatedChunks().add(k);
    if (snapshot.missions && snapshot.missions.length && world.station && world.station.missions) {
      world.station.missions.replace(snapshot.missions);
    }
    if (snapshot.agents && world.agents && Array.isArray(world.agents.agents)) {
      world.agents.agents.length = 0;
      if (Array.isArray(snapshot.agents)) {
        for (const a of snapshot.agents) world.agents.agents.push(a);
      }
    }
  },

  /** Suma de reserva guardada; se usa para comprobar que no se duplica. */
  reserveUnits(snapshot) {
    let total = 0;
    if (snapshot) for (const rock of snapshot.asteroids) total += rock.reserve;
    return total;
  },
};
