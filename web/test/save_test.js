// Tests de SaveStore/Storage — node web/test/save_test.js
import { BrowserStorage, MemoryStorage } from "../js/save/Storage.js";
import { SaveStore, DEFAULT_SLOT, LEGACY_SLOT } from "../js/save/SaveStore.js";
import { encode } from "../js/save/SaveCodec.js";
import { GameSession } from "../js/core/GameSession.js";

let fail = 0;
const ok = (name, cond) => {
  if (cond) console.log("  ok", name);
  else { console.error("FALLO:", name); fail++; }
};

console.log("== SaveStore en memoria ==");
{
  const store = SaveStore.memory();
  const v1 = JSON.stringify({ version: 2, score: 1 });
  const v2 = JSON.stringify({ version: 2, score: 2 });
  ok("guarda v1", store.save(v1, "slot1"));
  ok("hasSave", store.hasSave("slot1"));
  ok("carga v1", store.loadRaw("slot1").raw === v1);
  // guardar v2 rota el backup con v1
  store.save(v2, "slot1");
  ok("carga v2", store.loadRaw("slot2").status === "NOT_FOUND");
  ok("carga v2 slot1", store.loadRaw("slot1").raw === v2);
  // corromos el slot: debe caer al backup (v1)
  store.storage.write("slot1.json", "{corrupto");
  const r = store.loadRaw("slot1", (t) => { try { JSON.parse(t); return true; } catch { return false; } });
  ok("backup tras corrupción", r.status === "BACKUP" && r.raw === v1);
  // y si ambos están corruptos: INVALID
  store.storage.write("slot1.json.bak", "{corrupto tambien");
  const r2 = store.loadRaw("slot1", (t) => { try { JSON.parse(t); return true; } catch { return false; } });
  ok("INVALID con ambos corruptos", r2.status === "INVALID");
  store.clear("slot1");
  ok("clear", !store.hasSave("slot1"));
}

console.log("== BrowserStorage con localStorage simulado ==");
{
  const ls = new Map();
  const mock = {
    getItem: (k) => (ls.has(k) ? ls.get(k) : null),
    setItem: (k, v) => ls.set(k, String(v)),
    removeItem: (k) => ls.delete(k),
    key: (i) => [...ls.keys()][i] ?? null,
    get length() { return ls.size; },
  };
  const storage = new BrowserStorage(mock);
  const store = new SaveStore(storage);
  ok("escribe con prefijo", store.save("{}", "slot1") === true);
  ok("clave galacticindustry.slot1.json", ls.has("galacticindustry.slot1.json"));
  ok("lista slots", storage.list().includes("slot1.json"));
  ok("lee del prefijo", store.loadRaw("slot1").raw === "{}");
  store.clear("slot1");
  ok("borra prefijo", !ls.has("galacticindustry.slot1.json"));
}

console.log("== Limitación de slot mal formado ==");
{
  const store = SaveStore.memory();
  ok("../ no sale del prefijo", store.slotName("../etc") === "slot1.json");
  ok("barra inclinada", store.slotName("a/b") === "slot1.json");
}

console.log("== exportar/importar (D-050) ==");
{
  const store = SaveStore.memory();
  const session = new GameSession();
  session.profile.upgrades.addCoins(123);
  const v1 = encode(session);
  session.profile.upgrades.addCoins(333); // 123+333=456
  const v2 = encode(session);
  store.save(v1, "slot1");
  // importar JSON válido: sobrescribe y conserva .bak del anterior
  const r = store.importSlot(v2, "slot1");
  ok("importar ok", r.ok && r.status === "IMPORTED");
  ok("contenido importado", store.loadRaw("slot1").raw.includes("\"coins\":456"));
  ok("importar json vacío falla", !store.importSlot("no-json", "slot1").ok);
  ok("importar array falla", !store.importSlot("[1,2]", "slot1").ok);
}

console.log(fail === 0 ? "TODOS LOS TESTS EN VERDE" : `${fail} prueba(s) fallida(s)`);
process.exit(fail === 0 ? 0 : 1);
