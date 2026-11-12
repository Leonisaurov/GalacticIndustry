// Piloto del jugador (Pilot): salud y O2 independientes del casco y los sistemas.
const STATUS = Object.freeze({ OK: "OK", HYPOXIC: "HYPOXIC", INCAPACITATED: "INCAPACITATED", DEAD: "DEAD" });
export const PilotStatus = STATUS;

export const START_MAX = 100;
export const O2_GRACE_SECONDS = 5;
export const ASPHYXIA_DAMAGE_PER_SEC = 1;
export const O2_WARN_FRACTION = 0.25;
export const O2_CRITICAL_FRACTION = 0.10;

const clamp = (v, min, max) => (v < min ? min : v > max ? max : v);

export class Pilot {
  constructor() { this.reset(); }

  reset() {
    this.maxHealth = START_MAX;
    this.health = this.maxHealth;
    this.o2Max = START_MAX;
    this.oxygen = this.o2Max;
    this.status = STATUS.OK;
    this.oxygenGrace = O2_GRACE_SECONDS;
    this.aboard = true;
  }

  alive() { return this.status !== STATUS.DEAD && this.health > 0; }
  healthFraction() { return this.maxHealth <= 0 ? 0 : this.health / this.maxHealth; }
  oxygenFraction() { return this.o2Max <= 0 ? 0 : this.oxygen / this.o2Max; }

  /** 0 = normal, 1 = aviso (≤25 %), 2 = crítico (≤10 %). */
  o2AlertLevel() {
    const f = this.oxygenFraction();
    if (f <= O2_CRITICAL_FRACTION) return 2;
    return f <= O2_WARN_FRACTION ? 1 : 0;
  }

  updateAsphyxia(dt) {
    if (dt <= 0 || this.status === STATUS.DEAD || this.status === STATUS.INCAPACITATED) return;
    if (this.oxygen > 0) {
      this.oxygenGrace = O2_GRACE_SECONDS;
      if (this.status === STATUS.HYPOXIC) this.status = STATUS.OK;
      return;
    }
    let remaining = dt;
    if (this.oxygenGrace > 0) {
      const used = Math.min(this.oxygenGrace, remaining);
      this.oxygenGrace -= used;
      remaining -= used;
    }
    this.status = STATUS.HYPOXIC;
    if (remaining > 0) {
      this.health = Math.max(0, this.health - ASPHYXIA_DAMAGE_PER_SEC * remaining);
      if (this.health <= 0) { this.health = 0; this.status = STATUS.INCAPACITATED; }
    }
  }

  incapacitated() { return this.status === STATUS.INCAPACITATED; }

  o2AlertLevel() {
    const fraction = this.oxygenFraction();
    if (fraction <= O2_CRITICAL_FRACTION) return 2;
    return fraction <= O2_WARN_FRACTION ? 1 : 0;
  }

  refillOxygen() {
    this.oxygen = this.o2Max;
    this.oxygenGrace = O2_GRACE_SECONDS;
    if (this.status === STATUS.HYPOXIC) this.status = STATUS.OK;
  }

  copyFrom(other) {
    if (!other) return;
    this.health = other.health;
    this.maxHealth = other.maxHealth;
    this.oxygen = other.oxygen;
    this.o2Max = other.o2Max;
    this.status = other.status;
    this.oxygenGrace = other.oxygenGrace;
    this.aboard = other.aboard;
  }

  /** Línea de guardado: {@code pilot <health> <maxHealth> <oxygen> <o2Max> <status> <grace>} */
  serialize() {
    return `pilot ${this.health} ${this.maxHealth} ${this.oxygen} ${this.o2Max} ${this.status} ${this.oxygenGrace}`;
  }

  /** Restaura una línea de guardado. Devuelve false si el texto no es válido. */
  restore(line) {
    if (typeof line !== "string" || !line.startsWith("pilot ")) return false;
    const p = line.trim().split(/\s+/);
    if (p.length < 5) return false;
    try {
      const savedHealth = parseFloat(p[1]);
      const savedMaxHealth = parseFloat(p[2]);
      const savedOxygen = parseFloat(p[3]);
      const savedO2Max = parseFloat(p[4]);
      const savedStatus = p.length >= 6 ? p[5] : STATUS.OK;
      if (!(savedMaxHealth > 0) || !(savedO2Max > 0)) return false;
      this.maxHealth = savedMaxHealth;
      this.health = clamp(savedHealth, 0, this.maxHealth);
      this.o2Max = savedO2Max;
      this.oxygen = clamp(savedOxygen, 0, this.o2Max);
      this.status = Object.values(STATUS).includes(savedStatus) ? savedStatus : STATUS.OK;
      this.oxygenGrace = p.length >= 7 ? clamp(parseFloat(p[6]), 0, O2_GRACE_SECONDS) : O2_GRACE_SECONDS;
      this.aboard = true;
      return true;
    } catch (e) {
      return false;
    }
  }
}
