// Tests de AudioService (T31/T32): SFX + música dinámica — node web/test/audio_test.js
import { AudioService, Sfx, AUDIO_FACTORY } from "../js/audio/AudioService.js";
import { Upgrades } from "../js/core/Upgrades.js";

let fail = 0;
const ok = (name, cond) => {
  if (cond) console.log("  ok", name);
  else { console.error("FALLO:", name); fail++; }
};
const approx = (a, b, eps = 1e-6) => Math.abs(a - b) < eps;

/** Fabrica falsa: registra eventos en lugar de reproducir. */
const makeFakeFactory = () => {
  const log = [];
  const makeChannel = (file) => ({
    file,
    play() { log.push(["music.play", file]); },
    stop() { log.push(["music.stop", file]); },
    setVolume(v) { log.push(["music.vol", file, Number(v.toFixed(4))]); },
    volume: 0,
    currentTime: 0,
    paused: true,
    dispose() { log.push(["music.dispose", file]); },
  });
  const makeSound = (file) => ({
    file,
    play(v) { log.push(["sfx.play", file, Number(v.toFixed(4))]); },
    loop(v) { log.push(["sfx.loop", file, Number(v.toFixed(4))]); return { file, kind: "loop" }; },
    stop() { log.push(["sfx.stop", file]); },
    dispose() { log.push(["sfx.dispose", file]); },
  });
  return {
    log,
    createSound(file) { return makeSound(file); },
    createMusic(file) { return makeChannel(file); },
  };
};

console.log("== Construcción y silencio persistido ==");
const up = new Upgrades(true);
const fake = makeFakeFactory();
const audio = new AudioService(up, fake);
ok("SFX emplean 11 archivos wav", fake.log.length >= 0 && Object.keys(Sfx).length === 11);
ok("arranca sin silencio por defecto", !audio.muted() && !audio.musicMuted());
audio.setMuted(true);
audio.toggleMuted();
ok("alternar silencio persiste en el perfil", up.audioMuted() === false && audio.muted() === false);
audio.setMuted(true);
ok("muteador persiste true", up.audioMuted() === true);
audio.setMuted(false);
up.setMusicMuted(true);
const fake2 = makeFakeFactory();
const audio2 = new AudioService(up, fake2);
ok("silencio de música persiste en el perfil", audio2.musicMuted() === true);
up.setMusicMuted(false);

console.log("== Reproducción con volumen ==");
const fake3 = makeFakeFactory();
const audio3 = new AudioService(new Upgrades(true), fake3);
fake3.log.length = 0;
audio3.play(Sfx.LASER);
ok("laser suena a 0.65", fake3.log[0][0] === "sfx.play" && approx(fake3.log[0][2], 0.65));
audio3.playWithVolume(Sfx.EXPLOSION, 0.2);
ok("explosión con volumen proporcional", approx(fake3.log[1][2], 0.2));
audio3.playWithVolume(Sfx.ALARM, 0.01);
ok("volumen mínimo 0.15", approx(fake3.log[2][2], 0.15));
audio3.playWithVolume(Sfx.TRADE, 99);
ok("volumen máximo 1.0", approx(fake3.log[3][2], 1.0));
const before = fake3.log.length;
audio3.play(Sfx.ENGINE);
ok("ENGINE no se dispara con play()", fake3.log.length === before);
audio3.setMuted(true);
audio3.play(Sfx.LASER);
ok("con silencio no suena", fake3.log.length === before);
audio3.setMuted(false);
audio3.dispose();

console.log("== Bucle de motor ==");
const fake4 = makeFakeFactory();
const audio4 = new AudioService(new Upgrades(true), fake4);
fake4.log.length = 0;
audio4.setEngine(true);
ok("motor arranca en bucle", fake4.log.some((e) => e[0] === "sfx.loop" && e[1] === "engine.wav" && approx(e[2], 0.35)));
fake4.log.length = 0;
audio4.setEngine(true); // idempotente
ok("motor no arranca dos veces", fake4.log.length === 0);
audio4.setMuted(true);
ok("mutar corta el motor", fake4.log.some((e) => e[0] === "sfx.stop" && e[1] === "engine.wav"));
audio4.setMuted(false);
audio4.setEngine(true);
fake4.log.length = 0;
audio4.setEngine(false);
ok("soltar el acelerador corta el motor", fake4.log.some((e) => e[0] === "sfx.stop"));

console.log("== Música dinámica: EXPLORE → TENSION ==");
const fake5 = makeFakeFactory();
const audio5 = new AudioService(new Upgrades(true), fake5);
ok("sin gesto del usuario no arranca", audio5._musicStarted === false);
audio5.updateMusic(0.5, false);
ok("updateMusic sin unlock no reproduce", fake5.log.every((e) => e[0] !== "music.play"));
audio5.unlock();
ok("unlock arranca la música", audio5._musicStarted === true
  && fake5.log.filter((e) => e[0] === "music.play").length === 2);
ok("modo inicial EXPLORE", audio5.musicMode() === "EXPLORE");
// 1 s de peligro: peso 0.45
fake5.log.length = 0;
audio5.updateMusic(1, true);
ok("rampa de 0.45/s hacia TENSION", approx(audio5._tensionWeight, 0.45));
ok("volumen explore ~0.165 (0.30*0.55)", approx(audio5._exploreVolume, 0.30 * 0.55, 1e-4));
ok("volumen tension ~0.144 (0.32*0.45)", approx(audio5._tensionVolume, 0.32 * 0.45, 1e-4));
// suficiente tiempo para llegar a 1.0
audio5.updateMusic(2, true);
ok("peligro sostenido alcanza TENSION plena", approx(audio5._tensionWeight, 1, 1e-6)
  && approx(audio5._exploreVolume, 0) && approx(audio5._tensionVolume, 0.32));
ok("musicMode TENSION", audio5.musicMode() === "TENSION");
// vuelve a explorar
audio5.updateMusic(2.5, false);
ok("el peligro retrocede a EXPLORE", approx(audio5._tensionWeight, 0, 1e-6)
  && audio5.musicMode() === "EXPLORE");
// silencio de música corta todo y pone peso 0
audio5.setMusicMuted(true);
ok("silencio de música detiene y resetea", audio5._tensionWeight === 0
  && fake5.log.some((e) => e[0] === "music.stop")
  && audio5.musicMode() === "OFF");
audio5.setMusicMuted(false);
audio5.unlock();
ok("music reproduce de nuevo tras reactivar", audio5._musicStarted === true);

console.log("== Integración con SFX no afecta a la música ==");
const fake6 = makeFakeFactory();
const audio6 = new AudioService(new Upgrades(true), fake6);
audio6.unlock();
fake6.log.length = 0;
audio6.setMuted(true); // silencio de FX, no de música
audio6.updateMusic(0.2, true);
ok("la música sigue con SFX silenciados", audio6._musicStarted === true);
audio6.setEngine(true);
audio6.setMuted(false);

console.log("== Segundo plano/foreground: paridad de plataforma libGDX (S-157) ==");
const fakeBg = makeFakeFactory();
const audioBg = new AudioService(new Upgrades(true), fakeBg);
audioBg.unlock();            // música arranca (play de explore + tension)
audioBg.setEngine(true);     // bucle de motor
ok("preparación: música y motor activos",
  audioBg._musicStarted === true && audioBg._engineHandle != null);
fakeBg.log.length = 0;
audioBg.onBackground();
ok("onBackground detiene el motor",
  audioBg._engineHandle === null && fakeBg.log.some((e) => e[0] === "sfx.stop"));
ok("onBackground detiene ambas pistas de música",
  fakeBg.log.filter((e) => e[0] === "music.stop").length === 2
  && audioBg._musicStarted === false);
ok("onBackground recuerda que la música sonaba", audioBg._musicWasPlaying === true);
fakeBg.log.length = 0;
audioBg.onBackground();      // segunda ocultación sin música: sin doble stop
ok("onBackground idempotente sin música activa",
  !fakeBg.log.some((e) => e[0] === "music.stop") && audioBg._musicWasPlaying === false);
audioBg.onForeground();      // no estaba sonando: no restituye
ok("onForeground sin música previa no restituye", audioBg._musicStarted === false);
fakeBg.log.length = 0;
audioBg.updateMusic(0.2, true); // vuelve a sonar por el flujo normal
ok("updateMusic re-enciende tras foreground limpio", audioBg._musicStarted === true);
fakeBg.log.length = 0;
audioBg.onBackground();      // con música activa esta vez
audioBg.onForeground();
ok("onForeground restituye la música que sonaba",
  audioBg._musicStarted === true
  && fakeBg.log.filter((e) => e[0] === "music.play").length === 2);
const upBg = new Upgrades(true);
upBg.setMusicMuted(true);
const audioBgMuted = new AudioService(upBg, makeFakeFactory());
audioBgMuted.onBackground();
audioBgMuted.onForeground();
ok("música silenciada: foreground no enciende nada",
  audioBgMuted._musicStarted === false);

console.log("== Dispose ==");
const fake7 = makeFakeFactory();
const audio7 = new AudioService(new Upgrades(true), fake7);
audio7.unlock();
audio7.updateMusic(0.1, true);
audio7.setEngine(true);
audio7.dispose();
ok("dispose cierra música y motor", fake7.log.some((e) => e[0] === "sfx.stop")
  && fake7.log.some((e) => e[0] === "music.stop")
  && audio7._musicStarted === false && audio7._engineHandle === null);

console.log("== Entorno sin elemento <audio>: nunca revienta ==");
const noAudioFactory = {
  createSound() { throw new Error("audio no disponible"); },
  createMusic() { throw new Error("audio no disponible"); },
};
const audio8 = new AudioService(new Upgrades(true), noAudioFactory);
audio8.play(Sfx.LASER);
audio8.updateMusic(0.2, true);
audio8.setEngine(true);
ok("sigue en silencio total", audio8._exploreMusic == null && audio8.musicMode() === "OFF");
audio8.dispose();

console.log(fail === 0 ? "TODOS LOS TESTS EN VERDE" : `${fail} prueba(s) fallida(s)`);
process.exit(fail === 0 ? 0 : 1);
