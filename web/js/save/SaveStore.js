// SaveStore: rotación slot/.bak idéntica a SaveService (usuario web),
// más exportar/importar el guardado como fichero JSON (D-050).
// El guardado es opaco aquí: validar el contenido es tarea de SaveCodec (T11).
import { BrowserStorage, MemoryStorage } from "./Storage.js";
import { validate as validateSave } from "./SaveCodec.js";

export const DEFAULT_SLOT = "slot1";
export const LEGACY_SLOT = "legacy";
export const RECOVERY_SLOT = "recovery";
// R4E-01: cap único (misma magnitud; unidades distintas por capa).
export const MAX_IMPORT_CHARS = 8 * 1024 * 1024;
export const MAX_IMPORT_BYTES = 8 * 1024 * 1024;

export class SaveStore {
  constructor(storage = new BrowserStorage()) {
    if (!storage) throw new Error("storage nulo");
    this.storage = storage;
  }

  static memory() {
    return new SaveStore(new MemoryStorage());
  }

  slotName(slot = DEFAULT_SLOT) {
    return sanitizeSlot(slot) + ".json";
  }

  backupName(slot = DEFAULT_SLOT) {
    return this.slotName(slot) + ".bak";
  }

  hasSave(slot = DEFAULT_SLOT) {
    return this.storage.exists(this.slotName(slot)) || this.storage.exists(this.backupName(slot));
  }

  /**
   * Guarda el texto opaco conservando el guardado actual como backup si el
   * actual es válido (mismo criterio que SaveService.save en Java: nunca
   * sustituye un backup bueno por un archivo corrupto).
   */
  save(text, slot = DEFAULT_SLOT, isValid = (_) => true) {
    try {
      const saveName = this.slotName(slot);
      const backupName = this.backupName(slot);
      if (this.storage.exists(saveName)) {
        const previous = this.storage.read(saveName);
        if (previous != null && isValid(previous)) {
          this.storage.write(backupName, previous);
        }
      }
      this.storage.write(saveName, text);
      return true;
    } catch (e) {
      console.warn("SaveStore.save falló:", e);
      return false;
    }
  }

  /**
   * Carga la mejor copia disponible según el mismo orden que Java:
   * slot → backup. Devuelve { raw, source: "slot"|"backup"|null, status }.
   * No toca el disco si nada es válido.
   */
  loadRaw(slot = DEFAULT_SLOT, isValid = (_) => true) {
    const saveName = this.slotName(slot);
    const backupName = this.backupName(slot);
    let sawInvalid = false;
    if (this.storage.exists(saveName)) {
      try {
        const text = this.storage.read(saveName);
        if (text != null && isValid(text)) return { raw: text, source: "slot", status: "V2" };
        sawInvalid = true;
      } catch (e) {
        sawInvalid = true;
      }
    }
    if (this.storage.exists(backupName)) {
      try {
        const text = this.storage.read(backupName);
        if (text != null && isValid(text)) return { raw: text, source: "backup", status: "BACKUP" };
        sawInvalid = true;
      } catch (e) {
        sawInvalid = true;
      }
    }
    if (sawInvalid) return { raw: null, source: null, status: "INVALID" };
    return { raw: null, source: null, status: "NOT_FOUND" };
  }

  clear(slot = DEFAULT_SLOT) {
    try {
      this.storage.delete(this.slotName(slot));
      this.storage.delete(this.backupName(slot));
      return true;
    } catch (e) {
      console.warn("SaveStore.clear: fallo al borrar", e?.name ?? e);
      return false;
    }
  }

  /** Dispara la descarga del guardado como fichero .json (D-050). */
  exportSlot(slot = DEFAULT_SLOT, filename) {
    const raw = this.storage.read(this.slotName(slot)) ?? this.storage.read(this.backupName(slot));
    if (!raw) return false;
    const blob = new Blob([raw], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename ?? `galacticindustry-${sanitizeSlot(slot)}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    return true;
  }

  /**
   * Importa un fichero JSON validado por SaveCodec. El guardado actual se
   * conserva como .bak solo si es válido. Devuelve { ok, status }.
   */
  importSlot(text, slot = DEFAULT_SLOT) {
    if (typeof text !== "string" || text.length > MAX_IMPORT_CHARS) {
      return { ok: false, status: "TOO_LARGE" };
    }
    let parsed = null;
    try {
      parsed = JSON.parse(text);
    } catch (e) {
      return { ok: false, status: "PARSE" };
    }
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return { ok: false, status: "SHAPE" };
    }
    if (!validateSave(text)) {
      return { ok: false, status: "INVALID" };
    }
    const ok = this.save(text, slot, validateSave);
    return ok ? { ok: true, status: "IMPORTED" } : { ok: false, status: "WRITE" };
  }
}

function sanitizeSlot(slot) {
  if (typeof slot !== "string"
      || slot.length === 0
      || slot.includes("/") || slot.includes("\\")
      || slot.includes("..")) {
    return DEFAULT_SLOT;
  }
  return slot;
}
