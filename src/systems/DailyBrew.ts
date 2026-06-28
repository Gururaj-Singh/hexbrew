import { Store } from "../game/store";
import { SaveSystem } from "./SaveSystem";

const BONUS_ESSENCE = 8;
const BONUS_GOLD = 60;

function todayKey(): string {
  const d = new Date();
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
}

export const DailyBrew = {
  /** True if the player can claim today's daily Essence bonus. */
  canClaim(): boolean {
    return Store.meta.lastDailyBrew !== todayKey();
  },

  /** Grant daily rewards and persist the claim date. Returns essence granted. */
  claim(): number {
    if (!this.canClaim()) return 0;
    Store.meta.lastDailyBrew = todayKey();
    Store.meta.skillPoints += BONUS_ESSENCE;
    Store.meta.metaGold = (Store.meta.metaGold ?? 0) + BONUS_GOLD;
    SaveSystem.save(Store.meta);
    return BONUS_ESSENCE;
  },

  bonusEssence(): number {
    return BONUS_ESSENCE;
  },

  bonusGold(): number {
    return BONUS_GOLD;
  },
};
