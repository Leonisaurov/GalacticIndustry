// Índices de partes de la nave (Ship.PART_*) y constantes compartidas.
// Fuente: src/com/example/codegame/Ship.java
export const PART = Object.freeze({
  HULL: 0, ENGINE: 1, TANK: 2, CANNON: 3, STEERING: 4,
  WING_LEFT: 5, WING_RIGHT: 6, LIFE_SUPPORT: 7, MINING_LASER: 8,
});
export const PART_COUNT = 9;
export const PART_MAX = 100;
export const PART_NAMES = Object.freeze([
  "CASCO", "MOTOR", "DEPOSITO", "CANON", "TIMON", "ALA IZQ", "ALA DER", "SOPORTE", "LASER",
]);
