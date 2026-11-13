// Carcasa de plataforma (T30): tamaño con devicePixelRatio (tope 3, como la densidad 3 del teléfono), letterbox
// vertical (canvas en la proporción de diseño del APK), overlay apaisado
// mediante CSS + Fullscreen API + supresión de contextmenu.
// La proporción 9:20 coincide con la captura de referencia del APK (1080x2400).
export const DESIGN_ASPECT = 9 / 20;
export const DPR_MAX = 3;

/** Caja del canvas CSS que encaja en (winW x winH) manteniendo el aspecto. */
export function portraitBox(winW, winH) {
  const aspect = DESIGN_ASPECT;
  let width = winW;
  let height = width / aspect;
  if (height > winH) {
    height = winH;
    width = height * aspect;
  }
  return { width: Math.floor(width), height: Math.floor(height) };
}

/** Densidad efectiva con tope DPR_MAX. */
export function effectiveDpr(devicePixelRatio) {
  return Math.min(Math.max(1, devicePixelRatio || 1), DPR_MAX);
}

/** Cuadro de dibujo real del buffer: caja CSS x densidad. */
export function bufferSize(winW, winH, devicePixelRatio) {
  const box = portraitBox(winW, winH);
  const dpr = effectiveDpr(devicePixelRatio);
  return {
    width: Math.max(1, Math.floor(box.width * dpr)),
    height: Math.max(1, Math.floor(box.height * dpr)),
    cssWidth: box.width,
    cssHeight: box.height,
    dpr,
  };
}

/** Aplica tamaño CSS + buffer al canvas y centra el contenido. */
export function layoutCanvas(canvas, winW, winH, devicePixelRatio) {
  const size = bufferSize(winW, winH, devicePixelRatio);
  canvas.style.width = Math.floor(size.cssWidth) + "px";
  canvas.style.height = Math.floor(size.cssHeight) + "px";
  canvas.width = size.width;
  canvas.height = size.height;
  return size;
}

/** true si la ventana está en apaisado estrecho (como el overlay móvil). */
export function needsRotateOverlay(winW, winH) {
  return winW > winH && winH < 520;
}

/** Pide pantalla completa; true si la petición fue aceptada (o ya estaba). */
export async function requestFullscreen(doc) {
  try {
    if (doc.fullscreenElement) {
      return true;
    }
    await doc.documentElement.requestFullscreen({ navigationUI: "hide" });
    return true;
  } catch (e) {
    return false;
  }
}

export async function toggleFullscreen(doc) {
  try {
    if (doc.fullscreenElement) {
      await doc.exitFullscreen();
      return false;
    }
    await doc.documentElement.requestFullscreen({ navigationUI: "hide" });
    return true;
  } catch (e) {
    return Boolean(doc.fullscreenElement);
  }
}

/** Suprime menús contextuales en el canvas/juego (ratón derecho). */
export function suppressContextMenu(target) {
  target.addEventListener("contextmenu", (e) => e.preventDefault());
}
