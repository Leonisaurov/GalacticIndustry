// Storage: backends del guardado v2. BrowserStorage sobre localStorage con el
// prefijo galacticindustry.; MemoryStorage en memoria para los tests.
// Misma superficie que la interfaz Storage de SaveService en Java.

const PREFIX = "galacticindustry.";

export class BrowserStorage {
  constructor(storage = globalThis.localStorage) {
    if (!storage) {
      throw new Error("localStorage no disponible (¿navegador privado?)");
    }
    this._ls = storage;
  }

  exists(name) {
    return this._ls.getItem(PREFIX + name) !== null;
  }

  read(name) {
    return this._ls.getItem(PREFIX + name);
  }

  write(name, text) {
    // setItem es atómico en la práctica (operación síncrona y completa)
    this._ls.setItem(PREFIX + name, text);
  }

  delete(name) {
    this._ls.removeItem(PREFIX + name);
  }

  list() {
    const out = [];
    for (let i = 0; i < this._ls.length; i++) {
      const k = this._ls.key(i);
      if (k && k.startsWith(PREFIX)) out.push(k.slice(PREFIX.length));
    }
    return out;
  }
}

export class MemoryStorage {
  constructor() {
    this.files = new Map();
  }
  exists(name) { return this.files.has(name); }
  read(name) { return this.files.get(name) ?? null; }
  write(name, text) { this.files.set(name, text); }
  delete(name) { this.files.delete(name); }
  list() { return [...this.files.keys()]; }
}
