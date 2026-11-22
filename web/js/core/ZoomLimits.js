// Límites del zoom del jugador por contexto (UPD-018/D-057, UPD-015-T42).
// Fuente única compartida por GameApp (exterior), InteriorScreen (interior) y
// SaveCodec (clamps al cargar el guardado v3), para que no diverjan.
// >1 aleja (OrthographicCamera.zoom), <1 acerca.
export const ZOOM_EXTERIOR_MIN = 0.55; // acercar como máximo (~1.8x)
export const ZOOM_EXTERIOR_MAX = 1.0;  // nada de ver más que la vista normal (multijugador)
export const ZOOM_INTERIOR_MIN = 0.40;
export const ZOOM_INTERIOR_MAX = 2.0;
