// Efecto de la carga sobre la nave (MassModel).
import { MathUtils } from "../gdx/MathUtils.js";

const FULL_ACCEL_LOSS = 0.25;
const FULL_SPEED_LOSS = 0.12;
const FULL_TURN_LOSS = 0.10;
const FULL_FUEL_BONUS = 0.35;

export const MassModel = {
  /** Carga normalizada [0, 1]. */
  load(cargo) {
    if (!cargo || cargo.capacity() <= 0) return 0;
    return MathUtils.clamp(cargo.usedMass() / cargo.capacity(), 0, 1);
  },
  accelerationFactor(cargo) { return 1 - FULL_ACCEL_LOSS * MassModel.load(cargo); },
  speedFactor(cargo) { return 1 - FULL_SPEED_LOSS * MassModel.load(cargo); },
  turnFactor(cargo) { return 1 - FULL_TURN_LOSS * MassModel.load(cargo); },
  fuelFactor(cargo) { return 1 + FULL_FUEL_BONUS * MassModel.load(cargo); },
};
