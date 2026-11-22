// D-050 (S-160): prueba del puente DOM de guardado con stubs, sin navegador.
// Cubre exactamente el punto que el test de GameApp no ve: que main.js
// suministra __exportSaveText / __importSavePick con el contrato correcto.
// node web/test/dom_save_bridge_test.js
import { installSaveBridges } from "../js/save/DomSaveBridge.js";

let fail = 0;
const ok = (name, cond) => {
  if (cond) console.log("  ok", name);
  else { console.error("FALLO:", name); fail++; }
};

const links = [];
const inputs = [];
const blobs = [];
const revoked = [];
const timers = [];
const makeEl = (tag) => {
  const el = {
    tag,
    listeners: {},
    href: null, download: null, type: null, accept: null, hidden: false,
    value: "", files: null, clicked: 0, removed: false,
    addEventListener(name, fn) { (this.listeners[name] ??= []).push(fn); },
    click() { this.clicked++; },
    remove() { this.removed = true; },
  };
  (tag === "a" ? links : inputs).push(el);
  return el;
};
const doc = {
  body: { children: [], appendChild(el) { this.children.push(el); } },
  createElement: makeEl,
};
const win = {
  Blob: class {
    constructor(parts, opts) { this.parts = parts; this.opts = opts; blobs.push(this); }
  },
  URL: {
    createObjectURL(blob) { return "blob:test-" + blobs.indexOf(blob); },
    revokeObjectURL(url) { revoked.push(url); },
  },
  setTimeout(fn) { timers.push(fn); },
};

console.log("== Instalación ==");
const installed = installSaveBridges(win, doc);
ok("instala __exportSaveText", typeof win.__exportSaveText === "function");
ok("instala __importSavePick", typeof win.__importSavePick === "function");
ok("devuelve el input para inspección", installed.input === inputs[0]);

console.log("== Exportar ==");
const text = '{"version":3,"profile":{"name":"X"}}';
ok("export devuelve true", win.__exportSaveText(text, "demo.json") === true);
const a = links[0];
ok("crea un Blob JSON con el texto", blobs[0].parts[0] === text && blobs[0].opts.type === "application/json");
ok("el <a> apunta al blob", a.href === "blob:test-0");
ok("el <a> lleva el nombre de fichero", a.download === "demo.json");
ok("añade, pulsa y retira el <a>", doc.body.children.includes(a) && a.clicked === 1 && a.removed);
ok("nombre por defecto", (() => {
  win.__exportSaveText(text);
  return links[1].download === "galacticindustry-slot1.json";
})());
ok("revoca las URLs de forma diferida", timers.length === 2 && (timers[0](), timers[1](),
  revoked.includes("blob:test-0") && revoked.includes("blob:test-1")));
const err = console.error;
console.error = () => {};
win.URL.createObjectURL = () => { throw new Error("sin object URL"); };
ok("fallo de descarga devuelve false", win.__exportSaveText(text) === false);
console.error = err;

console.log("== Importar ==");
const input = inputs[0];
ok("input file oculto que acepta JSON",
  input.type === "file" && input.hidden === true && input.accept.includes("json"));
let got = null;
win.__importSavePick((t) => { got = t; });
ok("guarda el callback en window", typeof win.__importSaveCallback === "function");
ok("abre el selector de fichero", input.clicked === 1);
input.files = [{ text: async () => text }];
for (const fn of input.listeners.change ?? []) await fn();
ok("entrega el texto leído al callback", got === text);
ok("limpia el callback tras usarlo", win.__importSaveCallback === null);
ok("reinicia el input para poder repetir", input.value === "");

console.log(fail === 0 ? "TODOS LOS TESTS EN VERDE" : `${fail} prueba(s) fallida(s)`);
process.exit(fail === 0 ? 0 : 1);
