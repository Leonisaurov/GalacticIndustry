// Puente DOM del guardado (D-050/S-160): materializa en el navegador la
// descarga del slot y el selector de fichero JSON. GameApp solo conoce los
// nombres window.__exportSaveText y window.__importSavePick; todo se inyecta
// aquí para que el orquestador siga siendo puro y testeable en node.
export function installSaveBridges(win, doc) {
  win.__exportSaveText = (text, filename) => {
    try {
      const blob = new win.Blob([text], { type: "application/json" });
      const url = win.URL.createObjectURL(blob);
      const a = doc.createElement("a");
      a.href = url;
      a.download = filename ?? "galacticindustry-slot1.json";
      doc.body.appendChild(a);
      a.click();
      a.remove();
      win.setTimeout(() => win.URL.revokeObjectURL(url), 0);
      return true;
    } catch (e) {
      console.error("exportar guardado falló:", e);
      return false;
    }
  };

  const input = doc.createElement("input");
  input.type = "file";
  input.accept = ".json,application/json";
  input.hidden = true;
  input.addEventListener("change", async () => {
    const file = input.files?.[0];
    input.value = "";
    if (!file) return;
    const cb = win.__importSaveCallback;
    win.__importSaveCallback = null;
    if (typeof cb !== "function") return;
    // Defensa R3E-02: evitar leer archivos enormes en memoria antes del cap.
    // Si file.size no es numérico (mocks), se delega al cap de GameApp/SaveStore.
    const MAX_IMPORT_BYTES = 8 * 1024 * 1024;
    if (typeof file.size === "number" && file.size > MAX_IMPORT_BYTES) {
      console.warn("importar guardado: archivo demasiado grande", file.size);
      cb(null);
      return;
    }
    try {
      const text = await file.text();
      cb(text);
    } catch (e) {
      console.error("importar guardado falló:", e);
      cb(null);
    }
  });
  doc.body.appendChild(input);
  win.__importSavePick = (onText) => {
    // El callback se guarda en window: el input conserva los suyos, y el
    // destino real lo da GameApp.requestImportSave (no window.__APP, que solo
    // existe en los modos debug/smoke/richman).
    win.__importSaveCallback = onText;
    input.click();
  };

  return { input };
}
