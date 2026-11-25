// Guardado v2 con rotación slot/.bak y migración desde el formato heredado
// run2 (SaveService). El almacenamiento se abstrae con una interfaz mínima
// (exists/read/write/delete) igual que en Android.
import { encode, validate, decode } from "./SaveCodec.js";
import { RUN_KEY } from "../core/GameSession.js";

export const DEFAULT_SLOT = "slot1";
/** Slot separado con el último mundo/nave de un personaje muerto. */
export const LEGACY_SLOT = "legacy";
/** Slot de recuperación usado solo por el modo de desarrollo. */
export const RECOVERY_SLOT = "recovery";
export const SAVE_NAME = DEFAULT_SLOT + ".json";
export const BACKUP_NAME = SAVE_NAME + ".bak";

export const LoadStatus = Object.freeze({
  V2: "V2",
  BACKUP: "BACKUP",
  MIGRATED: "MIGRATED",
  NOT_FOUND: "NOT_FOUND",
  INVALID: "INVALID",
});

function sanitizeSlot(slot) {
  if (slot == null || slot === ""
      || slot.includes("/") || slot.includes("\\") || slot.includes("..")) {
    return DEFAULT_SLOT;
  }
  return slot;
}

export class SaveService {
  static DEFAULT_SLOT = DEFAULT_SLOT;
  static LEGACY_SLOT = LEGACY_SLOT;
  static RECOVERY_SLOT = RECOVERY_SLOT;
  static SAVE_NAME = SAVE_NAME;
  static BACKUP_NAME = BACKUP_NAME;
  static LoadStatus = LoadStatus;

  /**
   * @param storage interfaz { exists, read, write, delete }
   * @param legacy fuente del guardado run2; puede ser null
   * @param slot nombre del slot lógico
   */
  constructor(storage, legacy = null, slot = DEFAULT_SLOT) {
    if (storage == null) throw new Error("storage nulo");
    this.storage = storage;
    this.legacy = legacy ?? null;
    this.slot_ = sanitizeSlot(slot);
  }

  saveName() { return this.slot_ + ".json"; }
  backupName() { return this.saveName() + ".bak"; }
  hasSave() { return this.storage.exists(this.saveName()) || this.storage.exists(this.backupName()); }

  /** Guarda la sesión; conserva el guardado anterior como backup. */
  save(session) {
    try {
      const text = encode(session);
      if (this.storage.exists(this.saveName())) {
        const previous = this.storage.read(this.saveName());
        // Nunca sustituye un backup bueno por un archivo corrupto.
        if (previous != null && validate(previous)) {
          this.storage.write(this.backupName(), previous);
        }
      }
      this.storage.write(this.saveName(), text);
      return true;
    } catch (e) {
      console.warn("SaveService.save: fallo al guardar", e?.name ?? e);
      return false;
    }
  }

  clear() {
    try {
      this.storage.delete(this.saveName());
      this.storage.delete(this.backupName());
    } catch (e) {
      console.warn("SaveService.clear: fallo al borrar", e?.name ?? e);
      // Si no se puede borrar, el siguiente guardado lo reemplazará.
    }
    if (this.legacy != null) {
      this.legacy.putText(RUN_KEY, null);
    }
  }

  load(session) {
    const primary = this._tryLoad(session, this.saveName(), LoadStatus.V2);
    if (primary === LoadStatus.V2) return LoadStatus.V2;
    const backup = this._tryLoad(session, this.backupName(), LoadStatus.BACKUP);
    if (backup === LoadStatus.BACKUP) return LoadStatus.BACKUP;
    if (this.legacy != null) {
      const old = this.legacy.getText(RUN_KEY);
      if (old != null && session.restoreLegacy(old)) {
        if (this.save(session)) {
          this.legacy.putText(RUN_KEY, null);
          return LoadStatus.MIGRATED;
        }
      }
    }
    if (primary === LoadStatus.INVALID || backup === LoadStatus.INVALID) {
      return LoadStatus.INVALID;
    }
    return LoadStatus.NOT_FOUND;
  }

  _tryLoad(session, name, success) {
    if (!this.storage.exists(name)) return LoadStatus.NOT_FOUND;
    try {
      const text = this.storage.read(name);
      if (text != null && decode(text, session)) return success;
    } catch (e) {
      // Corrupto: se tratará como tal y se probará el backup.
    }
    return LoadStatus.INVALID;
  }
}

