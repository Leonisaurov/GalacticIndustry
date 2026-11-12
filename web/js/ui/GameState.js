// Estados del juego tal y como los referencia el HUD (MyGame en Android).
// Los estados con HUD son PLAYING (0), PAUSED (1) y DYING (2); OVER no lleva HUD.
export const GAME_STATE = Object.freeze({
  PLAYING: 0,
  PAUSED: 1,
  DYING: 2,
  OVER: 3,
});
