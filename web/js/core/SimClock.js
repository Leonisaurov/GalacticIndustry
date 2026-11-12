// Reloj de simulación con tres niveles de detalle (SimClock).
export const NEAR_SECONDS = 2;
export const FAR_SECONDS = 5;
export const OFFLINE_SECONDS = 60;

export class SimClock {
  static NEAR_SECONDS = NEAR_SECONDS;
  static FAR_SECONDS = FAR_SECONDS;
  static OFFLINE_SECONDS = OFFLINE_SECONDS;

  constructor() { this.reset(); }
  reset() { this.nearAccumulator = 0; this.farAccumulator = 0; this.offlineAccumulator = 0; }

  advanceNear(dt) {
    this.nearAccumulator += Math.max(0, dt);
    const ticks = Math.floor(this.nearAccumulator / NEAR_SECONDS);
    this.nearAccumulator -= ticks * NEAR_SECONDS;
    return ticks;
  }

  advanceFar(dt) {
    this.farAccumulator += Math.max(0, dt);
    const ticks = Math.floor(this.farAccumulator / FAR_SECONDS);
    this.farAccumulator -= ticks * FAR_SECONDS;
    return ticks;
  }

  advanceOffline(dt) {
    this.offlineAccumulator += Math.max(0, dt);
    const ticks = Math.floor(this.offlineAccumulator / OFFLINE_SECONDS);
    this.offlineAccumulator -= ticks * OFFLINE_SECONDS;
    return ticks;
  }
}
