/**
 * Player-facing game settings, persisted to localStorage (works in browser and
 * inside the Capacitor WebView). Kept independent of Phaser so any module can
 * read a flag cheaply (haptics, voice, motion).
 *
 * Master sound/mute lives in ui/sound.ts; everything else lives here.
 */
export interface GameSettings {
  comboVoice: boolean;
  journeyNarrator: boolean; // Morgana guides throughout the run
  haptics: boolean;
  reducedMotion: boolean;
  screenShake: boolean;
}

const KEY = "hexbrew.settings.v1";

function defaults(): GameSettings {
  return {
    comboVoice: true,
    journeyNarrator: true,
    haptics: true,
    reducedMotion: false,
    screenShake: true,
  };
}

let current: GameSettings = load();

function load(): GameSettings {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return defaults();
    return { ...defaults(), ...(JSON.parse(raw) as Partial<GameSettings>) };
  } catch {
    return defaults();
  }
}

function persist(): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(current));
  } catch {
    /* storage unavailable - ignore */
  }
}

export const Settings = {
  all(): GameSettings {
    return current;
  },
  get<K extends keyof GameSettings>(k: K): GameSettings[K] {
    return current[k];
  },
  set<K extends keyof GameSettings>(k: K, v: GameSettings[K]): void {
    current[k] = v;
    persist();
  },
  toggle(k: keyof GameSettings): boolean {
    current[k] = !current[k];
    persist();
    return current[k];
  },
};
