// Tests de T21: fundido de muerte y cámara — node web/test/death_overlay_test.js
import { deathCameraZoom, DYING_DURATION } from "../js/render/DeathOverlay.js";

let fail = 0;
const ok = (name, cond) => {
  if (cond) console.log("  ok", name);
  else { console.error("FALLO:", name); fail++; }
};

console.log("== Cámara de muerte ==");
ok("zoom inicial 1", deathCameraZoom(0) === 1);
ok("zoom al 75% del camino ≈ 1,08", Math.abs(deathCameraZoom(1.125) - 1.12) < 0.02);
ok("zoom final 1,16", Math.abs(deathCameraZoom(1.5) - 1.16) < 0.001 && Math.abs(deathCameraZoom(2.45) - 1.16) < 0.001);
ok("reduceMotion desactiva el zoom", deathCameraZoom(2.45, true) === 1);
ok("duración 2,45 s", DYING_DURATION === 2.45);

console.log("== beginDeath/updateDeath ==");
{
  const { GameWorld } = await import("../js/core/GameWorld.js");
  const { Upgrades } = await import("../js/core/Upgrades.js");
  const world = new GameWorld(new Upgrades(true));
  world.start();
  world.beginDeath();
  ok("muerte marca el barco como wrecked", world.ship.wrecked === true);
  ok("muerte reinicia muerteTimer", world.deathTimer === 0);
  for (let i = 0; i < 150; i++) world.updateDeath(1 / 60);
  ok("2,5 s de updateDeath lanzan tres explosiones", world.deathStage >= 3 && world.deathTimer > 2);
  world.updateDeath(1 / 60);
  ok("updateDeath sigue funcionando hasta el final", world.deathStage === 4);
}

console.log(fail === 0 ? "TODOS LOS TESTS EN VERDE" : `${fail} prueba(s) fallida(s)`);
process.exit(fail === 0 ? 0 : 1);
