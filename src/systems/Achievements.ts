import { RunStats } from "./RunStats";
import { Store } from "../game/store";
import { SaveSystem } from "./SaveSystem";

export interface AchievementDef {
  id: string;
  name: string;
  desc: string;
  essence: number;
}

export const ACHIEVEMENTS: AchievementDef[] = [
  { id: "first_order", name: "First Brew", desc: "Shatter your first castle seal.", essence: 2 },
  { id: "first_boss", name: "Hex Breaker", desc: "Defeat a Boss.", essence: 5 },
  { id: "floor_4", name: "Deep Cauldron", desc: "Reach Floor 4 in Adventure.", essence: 8 },
  { id: "win_run", name: "Guild Master", desc: "Win a full Adventure run.", essence: 15 },
  { id: "combo_6", name: "Cascade Witch", desc: "Hit a x6 combo in one stir.", essence: 4 },
  { id: "coin_50", name: "Gilded Purse", desc: "Hold 50+ coin in a single run.", essence: 3 },
  { id: "endless_5", name: "Endless Ember", desc: "Reach Floor 5 in Endless.", essence: 6 },
  { id: "rush_25k", name: "Rush Alchemist", desc: "Score 25,000 in Potion Rush.", essence: 5 },
];

export const Achievements = {
  isUnlocked(id: string): boolean {
    return !!Store.meta.achievements?.[id];
  },

  unlockedCount(): number {
    return Object.keys(Store.meta.achievements ?? {}).length;
  },

  /** Evaluate run stats and unlock any newly earned achievements. Returns new unlocks. */
  checkRunEnd(stats: RunStats, chapter: number, won: boolean, mode: string): AchievementDef[] {
    const checks: [string, boolean][] = [
      ["first_order", stats.ordersCleared >= 1],
      ["first_boss", stats.bossesDefeated >= 1],
      ["floor_4", chapter >= 4 && mode === "adventure"],
      ["win_run", won && mode === "adventure"],
      ["combo_6", stats.bestCombo >= 6],
      ["coin_50", stats.coinEarned >= 50 || (Store.run?.run.coin ?? 0) >= 50],
      ["endless_5", chapter >= 5 && mode === "endless"],
    ];

    const fresh: AchievementDef[] = [];
    if (!Store.meta.achievements) Store.meta.achievements = {};

    for (const [id, ok] of checks) {
      if (!ok || Store.meta.achievements[id]) continue;
      const def = ACHIEVEMENTS.find((a) => a.id === id);
      if (!def) continue;
      Store.meta.achievements[id] = true;
      Store.meta.skillPoints += def.essence;
      fresh.push(def);
    }

    if (fresh.length) SaveSystem.save(Store.meta);
    return fresh;
  },

  /** Potion Rush end-of-round achievement check. */
  checkRushScore(score: number): AchievementDef[] {
    if (score < 25000) return [];
    if (!Store.meta.achievements) Store.meta.achievements = {};
    if (Store.meta.achievements.rush_25k) return [];
    const def = ACHIEVEMENTS.find((a) => a.id === "rush_25k");
    if (!def) return [];
    Store.meta.achievements.rush_25k = true;
    Store.meta.skillPoints += def.essence;
    SaveSystem.save(Store.meta);
    return [def];
  },
};
