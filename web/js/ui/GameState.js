// Estados del ciclo con HUD de partida. MISMOS valores que en el APK
// (MyGame.PLAYING/PAUSED/DYING/OVER) y que en GameApp.js (PLAYING=1, …).
// EL HUD compara contra estos valores; no son un enum nuevo.
export const GAME_STATE = Object.freeze({
  PLAYING: 1,
  PAUSED: 2,
  DYING: 5,
  OVER: 4,
});
