// Identidad persistente del jugador (PlayerProfile).
import { Upgrades } from "./Upgrades.js";

export const DEFAULT_PLAYER_ID = "local-player";
export const DEFAULT_ID = "pilot-1";
export const DEFAULT_NAME = "PILOTO";

export class PlayerProfile {
  static DEFAULT_PLAYER_ID = DEFAULT_PLAYER_ID;
  static DEFAULT_ID = DEFAULT_ID;
  static DEFAULT_NAME = DEFAULT_NAME;

  constructor(playerId = DEFAULT_PLAYER_ID, id = DEFAULT_ID, name = DEFAULT_NAME, upgrades) {
    if (upgrades == null) throw new Error("upgrades nulo");
    this.upgrades = upgrades;
    this.playerId = playerId == null || playerId === "" ? DEFAULT_PLAYER_ID : playerId;
    this.id = id == null || id === "" ? DEFAULT_ID : id;
    this.name = name == null || name === "" ? DEFAULT_NAME : name;
  }

  static create(upgrades) {
    if (!upgrades) throw new Error("upgrades nulo");
    return new PlayerProfile(DEFAULT_PLAYER_ID, DEFAULT_ID, DEFAULT_NAME, upgrades);
  }

  /** Aplica identidad leída de un guardado; mantiene valores por defecto si faltan. */
  restoreIdentity(savedPlayerId, savedCharacterId, savedName) {
    if (savedPlayerId != null && savedPlayerId !== "") this.playerId = savedPlayerId;
    if (savedCharacterId != null && savedCharacterId !== "") this.id = savedCharacterId;
    this.name = savedName == null || savedName === "" ? DEFAULT_NAME : savedName;
  }

  /** Crea una identidad de personaje nueva conservando la cuenta y el progreso. */
  startNewCharacter(newCharacterId, newName) {
    if (newCharacterId != null && newCharacterId !== "") this.id = newCharacterId;
    this.name = newName == null || newName === "" ? DEFAULT_NAME : newName;
  }
}
