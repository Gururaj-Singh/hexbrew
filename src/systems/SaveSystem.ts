/**
 * Meta-progression persistence. Uses localStorage, which works both in the
 * browser and inside the Capacitor WebView. Swap for @capacitor/preferences if
 * cloud sync is ever needed.
 */
import { ChestSave } from "../data/chests";

export interface MetaSave {
  bestChapter: number;
  runsPlayed: number;
  wins: number;
  highestStakeBeaten: number;
  unlockedStake: number;
  totalCoinEarned: number;
  seenIntro: boolean;
  seenLaunchCinematic: boolean;
  seenMasterTutorial: boolean;
  seenTutorial: boolean;
  /** One-time Morgana journey beats the player has heard. */
  journeyBeats: Record<string, boolean>;
  /** Achievement ids unlocked. */
  achievements: Record<string, boolean>;
  /** ISO date key (YYYY-M-D) of last daily Essence claim. */
  lastDailyBrew: string;
  // ---- HP P&S-style player profile ----
  playerLevel: number;
  playerXp: number;
  totalStars: number;
  starChestPoints: number;
  puzzlesCleared: number;
  winStreak: number;
  creatureCrystals: number;
  creaturePoints: number;
  equippedFamiliarId: string;
  equippedSpells: string[];
  familiars: Record<string, { tier: number; dups: number }>;
  boostInventory: Record<string, number>;
  albumMoments: string[];
  /** Cookie Run lives (regenerate over time). */
  lives: number;
  livesUpdatedAt: number;
  equippedCookieId: string;
  selectedBoosts: string[];
  championsTrophies: number;
  specialEpisodeBest: number;
  /** Persistent gold for meta shop / upgrades (Clash Royale-style). */
  metaGold: number;
  /** Up to 4 queued treasure chests. */
  chestSlots: (ChestSave | null)[];
  // skill tree (permanent meta upgrades)
  skillPoints: number;
  skills: Record<string, number>; // skillId -> level
  lastEarnedPoints: number; // points awarded by the most recent run end
}

const KEY = "hexbrew.meta.v1";

function defaults(): MetaSave {
  return {
    bestChapter: 0,
    runsPlayed: 0,
    wins: 0,
    highestStakeBeaten: 0,
    unlockedStake: 1,
    totalCoinEarned: 0,
    seenIntro: false,
    seenLaunchCinematic: false,
    seenMasterTutorial: false,
    seenTutorial: false,
    journeyBeats: {},
    achievements: {},
    lastDailyBrew: "",
    playerLevel: 1,
    playerXp: 0,
    totalStars: 0,
    starChestPoints: 0,
    puzzlesCleared: 0,
    winStreak: 0,
    creatureCrystals: 0,
    creaturePoints: 0,
    equippedFamiliarId: "",
    equippedSpells: [],
    familiars: {},
    boostInventory: {},
    albumMoments: [],
    lives: 5,
    livesUpdatedAt: Date.now(),
    equippedCookieId: "brave",
    selectedBoosts: [],
    championsTrophies: 0,
    specialEpisodeBest: 0,
    metaGold: 120,
    chestSlots: [null, null, null, null],
    skillPoints: 0,
    skills: {},
    lastEarnedPoints: 0,
  };
}

export const SaveSystem = {
  load(): MetaSave {
    try {
      const raw = localStorage.getItem(KEY);
      if (!raw) return defaults();
      return { ...defaults(), ...(JSON.parse(raw) as Partial<MetaSave>) };
    } catch {
      return defaults();
    }
  },

  save(meta: MetaSave): void {
    try {
      localStorage.setItem(KEY, JSON.stringify(meta));
    } catch {
      /* storage unavailable - ignore */
    }
  },

  recordRunStart(meta?: MetaSave): MetaSave {
    const m = { ...(meta ?? this.load()) };
    m.runsPlayed += 1;
    this.save(m);
    return m;
  },

  recordRunEnd(meta: MetaSave, chapter: number, won: boolean, stake: number, coinEarned: number): MetaSave {
    const m = { ...meta };
    m.bestChapter = Math.max(m.bestChapter, chapter);
    m.totalCoinEarned += coinEarned;
    // Earn Essence (skill points): reward progress so every run upgrades you.
    const coinEssence = Math.floor(coinEarned / 10);
    const earned = chapter + (won ? 5 : 0) + Math.max(0, stake - 1) + coinEssence;
    m.skillPoints += earned;
    m.lastEarnedPoints = earned;
    if (won) {
      m.wins += 1;
      m.highestStakeBeaten = Math.max(m.highestStakeBeaten, stake);
      m.unlockedStake = Math.max(m.unlockedStake, Math.min(8, stake + 1));
    }
    this.save(m);
    return m;
  },
};
