// AudioService con Web Audio (createElement('audio')): SFX en one-shot/bucle,
// mezcla explore/tension con rampa y persistencia de silencio. Arranque tras
// gesto del usuario (política de autoplay): llama a unlock() en el primer
// puntero/tecla. Sin red; los WAV/MP3 locales se sirven desde AUDIO_BASE.
const AUDIO_BASE = "assets/audio/";

export const Sfx = Object.freeze({
  ENGINE: "engine",
  LASER: "laser",
  MISSILE: "missile",
  EXPLOSION: "explosion",
  IMPACT: "impact",
  PICKUP: "pickup",
  ALARM: "alarm",
  DOCK: "dock",
  TRADE: "trade",
  MODULE: "module",
  WARP: "warp",
});

/** Fabrica por defecto: elementos <audio> nativos. Inyectable para tests. */
export const AUDIO_FACTORY = Object.freeze({
  createSound(file) {
    if (typeof Audio === "undefined") {
      throw new Error("audio no disponible en este entorno");
    }
    const make = () => {
      const a = new Audio(AUDIO_BASE + file);
      a.preload = "auto";
      return a;
    };
    const pooled = make();
    const clones = new Set();
    const trackClone = (a) => {
      const cleanup = () => { clones.delete(a); };
      a.addEventListener("ended", cleanup, { once: true });
      a.addEventListener("error", cleanup, { once: true });
      clones.add(a);
    };
    return {
      play(volume) {
        if (pooled.ended || pooled.currentTime > 0) {
          const a = make();
          a.volume = volume;
          trackClone(a);
          a.play().catch(() => { clones.delete(a); });
          return;
        }
        pooled.volume = volume;
        pooled.currentTime = 0;
        pooled.play().catch(() => {});
      },
      loop(volume) {
        pooled.loop = true;
        pooled.volume = volume;
        pooled.play().catch(() => {});
        return pooled;
      },
      stop() {
        pooled.pause();
        pooled.currentTime = 0;
        for (const a of clones) {
          a.pause();
          a.src = "";
        }
        clones.clear();
      },
      dispose() {
        pooled.pause();
        pooled.src = "";
        for (const a of clones) {
          a.pause();
          a.src = "";
        }
        clones.clear();
      },
    };
  },
  createMusic(file) {
    if (typeof Audio === "undefined") {
      throw new Error("audio no disponible en este entorno");
    }
    const a = new Audio(AUDIO_BASE + file);
    a.loop = true;
    a.preload = "auto";
    return {
      setVolume(v) { a.volume = v; },
      play() { a.play().catch(() => {}); },
      stop() { a.pause(); a.currentTime = 0; },
      dispose() { a.pause(); a.src = ""; },
    };
  },
});

export class AudioService {
  /**
   * @param upgrades perfil con audioMuted/musicMuted (Upgrades).
   * @param factory fábrica de nodos (AUDIO_FACTORY por defecto; inyectable).
   */
  constructor(upgrades, factory = AUDIO_FACTORY) {
    this.upgrades = upgrades;
    this._muted = upgrades != null && upgrades.audioMuted();
    this._musicMuted = upgrades != null && upgrades.musicMuted();
    this._factory = factory;
    /** true tras el primer gesto del usuario (autoplay). */
    this.unlocked = false;
    this._engineHandle = null;
    this._tensionWeight = 0;
    this._tension = false;
    this._musicStarted = false;
    /** La música sonaba antes de onBackground (para restituirla). */
    this._musicWasPlaying = false;

    this._exploreMusic = null;
    this._tensionMusic = null;
    this._exploreVolume = 0;
    this._tensionVolume = 0;
    try {
      this._exploreMusic = factory.createMusic("music/explore.mp3");
      this._tensionMusic = factory.createMusic("music/tension.mp3");
    } catch (e) {
      this._exploreMusic = null;
      this._tensionMusic = null;
    }
    this._sounds = new Map();
    for (const name of Object.values(Sfx)) {
      try {
        this._sounds.set(name, factory.createSound(name + ".wav"));
      } catch (e) {
        this._sounds.set(name, null);
      }
    }
  }

  muted() { return this._muted; }

  setMuted(value) {
    this._muted = value;
    if (this._muted) {
      this._stopEngine();
    }
    if (this.upgrades != null) {
      this.upgrades.setAudioMuted(value);
    }
  }

  toggleMuted() { this.setMuted(!this._muted); }

  musicMuted() { return this._musicMuted; }

  setMusicMuted(value) {
    this._musicMuted = value;
    if (this.upgrades != null) {
      this.upgrades.setMusicMuted(value);
    }
    if (this._musicMuted) {
      this._stopMusic();
    }
  }

  toggleMusicMuted() { this.setMusicMuted(!this._musicMuted); }

  musicMode() {
    if (this._musicMuted || this._exploreMusic == null) {
      return "OFF";
    }
    return this._tension ? "TENSION" : "EXPLORE";
  }

  /** Señala el primer gesto del usuario; enciende la música pendiente. */
  unlock() {
    this.unlocked = true;
    if (!this._musicMuted) {
      this._startMusic();
    }
  }

  /**
   * Paridad de plataforma con libGDX Android (AndroidAudio.pause()): al
   * ocultar la app el navegador no pausa el audio por sí solo (y el bucle
   * rAF queda detenido, así que setEngine(false) por frame no llega). Aquí
   * se detiene el motor y la música; los SFX cortos se auto-detienen.
   */
  onBackground() {
    this._stopEngine();
    this._musicWasPlaying = this._musicStarted;
    if (this._musicStarted) {
      this._stopMusic();
    }
  }

  /** Restituye la música si sonaba antes de ocultar la pestaña. */
  onForeground() {
    if (this._musicWasPlaying && !this._musicMuted && this.unlocked
        && this._exploreMusic != null && this._tensionMusic != null) {
      this._startMusic();
    }
    this._musicWasPlaying = false;
  }

  /** Mezcla suave entre exploración y tensión (como updateMusic). */
  updateMusic(dt, dangerous) {
    this._tension = dangerous;
    if (this._musicMuted || this._exploreMusic == null || this._tensionMusic == null) {
      this._stopMusic();
      return;
    }
    if (!this.unlocked) {
      return; // sin gesto del usuario aún no se puede reproducir
    }
    const step = Math.max(0, dt) * 0.45;
    const target = dangerous ? 1 : 0;
    if (this._tensionWeight < target) {
      this._tensionWeight = Math.min(target, this._tensionWeight + step);
    } else if (this._tensionWeight > target) {
      this._tensionWeight = Math.max(target, this._tensionWeight - step);
    }
    this._exploreVolume = 0.30 * (1 - this._tensionWeight);
    this._tensionVolume = 0.32 * this._tensionWeight;
    if (!this._musicStarted) {
      this._startMusic();
    }
    this._exploreMusic.setVolume(this._exploreVolume);
    this._tensionMusic.setVolume(this._tensionVolume);
  }

  _startMusic() {
    if (this._exploreMusic == null || this._tensionMusic == null) {
      return;
    }
    this._exploreVolume = 0.30 * (1 - this._tensionWeight);
    this._tensionVolume = 0.32 * this._tensionWeight;
    this._exploreMusic.setVolume(this._exploreVolume);
    this._tensionMusic.setVolume(this._tensionVolume);
    this._exploreMusic.play();
    this._tensionMusic.play();
    this._musicStarted = true;
  }

  _stopMusic() {
    if (this._exploreMusic != null) {
      this._exploreMusic.stop();
    }
    if (this._tensionMusic != null) {
      this._tensionMusic.stop();
    }
    this._musicStarted = false;
    this._tensionWeight = 0;
  }

  play(sfx) {
    this.playWithVolume(sfx, 0.65);
  }

  playWithVolume(sfx, volume) {
    if (this._muted || sfx == null || sfx === Sfx.ENGINE) {
      return;
    }
    const v = Math.max(0.15, Math.min(1, volume));
    const sound = this._sounds.get(sfx);
    if (sound != null) {
      sound.play(v);
    }
  }

  /** Bucle de motor mientras la nave acelera. */
  setEngine(on) {
    const sound = this._sounds.get(Sfx.ENGINE);
    if (sound == null) {
      return;
    }
    if (on && !this._muted && this._engineHandle == null) {
      this._engineHandle = sound.loop(0.35);
    } else if ((!on || this._muted) && this._engineHandle != null) {
      this._stopEngine();
    }
  }

  _stopEngine() {
    const sound = this._sounds.get(Sfx.ENGINE);
    if (sound != null && this._engineHandle != null) {
      sound.stop(this._engineHandle);
    }
    this._engineHandle = null;
  }

  dispose() {
    this._stopEngine();
    this._stopMusic();
    if (this._exploreMusic != null) {
      this._exploreMusic.dispose();
      this._exploreMusic = null;
    }
    if (this._tensionMusic != null) {
      this._tensionMusic.dispose();
      this._tensionMusic = null;
    }
    for (const sound of this._sounds.values()) {
      if (sound != null) {
        sound.dispose();
      }
    }
    this._sounds.clear();
  }
}
