import { RNG } from "../core/rng";
import { NodeType } from "../core/map";
import { MetaSave, SaveSystem } from "./SaveSystem";
import { CHEST_TIERS, ChestTier, ChestSave, VAULT_SLOT_COUNT } from "../data/chests";
import { BOOSTS } from "../data/spells";
import { FAMILIARS } from "../data/familiars";
import { PlayerProfile } from "./PlayerProfile";

export type { ChestSave } from "../data/chests";

export interface ChestLoot {
  tier: ChestTier;
  gold: number;
  essence: number;
  crystals: number;
  boosts: Record<string, number>;
  familiarName?: string;
  familiarNew?: boolean;
}

function emptySlots(): (ChestSave | null)[] {
  return Array.from({ length: VAULT_SLOT_COUNT }, () => null);
}

/** Normalize vault fields without persisting (safe to call every frame). */
function migrateVault(meta: MetaSave): { meta: MetaSave; changed: boolean } {
  let m = meta;
  let changed = false;
  if (m.metaGold == null || Number.isNaN(m.metaGold)) {
    m = { ...m, metaGold: 120 };
    changed = true;
  }
  if (!Array.isArray(m.chestSlots)) {
    m = { ...m, chestSlots: emptySlots() };
    changed = true;
  } else if (m.chestSlots.length !== VAULT_SLOT_COUNT) {
    const slots = [...m.chestSlots];
    while (slots.length < VAULT_SLOT_COUNT) slots.push(null);
    if (slots.length > VAULT_SLOT_COUNT) slots.length = VAULT_SLOT_COUNT;
    m = { ...m, chestSlots: slots };
    changed = true;
  }
  return { meta: m, changed };
}

function migrated(meta: MetaSave): MetaSave {
  return migrateVault(meta).meta;
}

export type ChestSlotState = "empty" | "waiting" | "unlocking" | "ready";

export const TreasureVault = {
  /** Migrate vault fields; persist only when something changed. */
  ensure(meta: MetaSave): MetaSave {
    const { meta: m, changed } = migrateVault(meta);
    if (changed) SaveSystem.save(m);
    return m;
  },

  /** Read-only vault migration (no save). */
  sync(meta: MetaSave): MetaSave {
    return migrated(meta);
  },

  slotState(chest: ChestSave | null): ChestSlotState {
    if (!chest) return "empty";
    if (!chest.unlockStartedAt) return "waiting";
    if (Date.now() >= chest.readyAt) return "ready";
    return "unlocking";
  },

  hasUnlocking(slots: (ChestSave | null)[]): boolean {
    return slots.some((c) => c && c.unlockStartedAt && Date.now() < c.readyAt);
  },

  /** Gold earned immediately after each puzzle win (meta layer). */
  puzzleGoldAmount(meta: MetaSave, stars: number, nodeType: NodeType): number {
    const tierBonus =
      nodeType === "boss" ? 35 : nodeType === "elite" ? 22 : nodeType === "bonus" ? 18 : 12;
    return 18 + stars * 12 + tierBonus + Math.min(20, meta.winStreak * 2);
  },

  awardPuzzleGold(meta: MetaSave, stars: number, nodeType: NodeType): MetaSave {
    const base = migrated(meta);
    const gold = this.puzzleGoldAmount(base, stars, nodeType);
    const next = { ...base, metaGold: base.metaGold + gold };
    SaveSystem.save(next);
    return next;
  },

  /** Roll a chest drop after a puzzle win. */
  tryEnqueueChest(
    meta: MetaSave,
    nodeType: NodeType,
  ): { meta: MetaSave; tier: ChestTier | null; overflowGold: number } {
    const m = migrated(meta);
    const tier = rollChestDrop(nodeType, m.puzzlesCleared);
    if (!tier) return { meta: m, tier: null, overflowGold: 0 };

    const idx = m.chestSlots.findIndex((s) => s === null);
    if (idx < 0) {
      const overflow = CHEST_TIERS[tier].overflowGold;
      const next = { ...m, metaGold: m.metaGold + overflow };
      SaveSystem.save(next);
      return { meta: next, tier, overflowGold: overflow };
    }

    const slots = [...m.chestSlots];
    slots[idx] = { tier, unlockStartedAt: null, readyAt: 0 };
    const next = { ...m, chestSlots: slots };
    SaveSystem.save(next);
    return { meta: next, tier, overflowGold: 0 };
  },

  startUnlock(meta: MetaSave, slotIndex: number): MetaSave | null {
    const m = migrated(meta);
    const chest = m.chestSlots[slotIndex];
    if (!chest || chest.unlockStartedAt) return null;
    if (this.hasUnlocking(m.chestSlots)) return null;

    const def = CHEST_TIERS[chest.tier];
    const now = Date.now();
    const slots = [...m.chestSlots];
    slots[slotIndex] = {
      ...chest,
      unlockStartedAt: now,
      readyAt: now + def.unlockMs,
    };
    const next = { ...m, chestSlots: slots };
    SaveSystem.save(next);
    return next;
  },

  instantOpen(meta: MetaSave, slotIndex: number): { meta: MetaSave; loot: ChestLoot } | null {
    const m = migrated(meta);
    const chest = m.chestSlots[slotIndex];
    if (!chest) return null;
    const def = CHEST_TIERS[chest.tier];
    if (m.creatureCrystals < def.crystalCost) return null;

    let next = { ...m, creatureCrystals: m.creatureCrystals - def.crystalCost };
    const loot = rollLoot(next, chest.tier);
    next = applyLoot(next, loot);
    const slots = [...next.chestSlots];
    slots[slotIndex] = null;
    next = { ...next, chestSlots: slots };
    SaveSystem.save(next);
    return { meta: next, loot };
  },

  openReady(meta: MetaSave, slotIndex: number): { meta: MetaSave; loot: ChestLoot } | null {
    const m = migrated(meta);
    const chest = m.chestSlots[slotIndex];
    if (!chest || this.slotState(chest) !== "ready") return null;

    const loot = rollLoot(m, chest.tier);
    let next = applyLoot(m, loot);
    const slots = [...next.chestSlots];
    slots[slotIndex] = null;
    next = { ...next, chestSlots: slots };
    SaveSystem.save(next);
    return { meta: next, loot };
  },

  /** Convert leftover run coin + chapter progress into meta gold at run end. */
  awardRunEndGold(meta: MetaSave, chapter: number, won: boolean, runCoin: number): MetaSave {
    const base = migrated(meta);
    const fromCoin = Math.floor(runCoin * 0.7);
    const fromChapter = chapter * 30;
    const fromWin = won ? 120 : 25;
    const bonus = Math.floor(fromCoin + fromChapter + fromWin);
    const next = { ...base, metaGold: base.metaGold + bonus };
    SaveSystem.save(next);
    return next;
  },

  formatTimer(ms: number): string {
    if (ms <= 0) return "Ready!";
    const h = Math.floor(ms / 3600000);
    const m = Math.floor((ms % 3600000) / 60000);
    const s = Math.floor((ms % 60000) / 1000);
    if (h > 0) return `${h}h ${m}m`;
    if (m > 0) return `${m}m ${s}s`;
    return `${s}s`;
  },
};

function rollChestDrop(nodeType: NodeType, puzzlesCleared: number): ChestTier | null {
  const rng = new RNG(Date.now() ^ puzzlesCleared);
  switch (nodeType) {
    case "boss":
      return rng.chance(0.12) ? "magical" : "golden";
    case "elite":
      if (rng.chance(0.55)) return "silver";
      if (rng.chance(0.35)) return "wooden";
      return null;
    case "bonus":
      if (rng.chance(0.5)) return "wooden";
      return null;
    case "battle":
    default:
      if (rng.chance(0.38)) return "wooden";
      if (rng.chance(0.08)) return "silver";
      return null;
  }
}

function rollLoot(meta: MetaSave, tier: ChestTier): ChestLoot {
  const def = CHEST_TIERS[tier];
  const base = migrated(meta);
  const rng = new RNG(Date.now() ^ base.metaGold ^ base.puzzlesCleared);
  const gold = rng.int(def.goldMin, def.goldMax);
  const essence = rng.int(def.essenceMin, def.essenceMax);
  const crystals = def.crystalBonus + (rng.chance(0.25) ? 1 : 0);
  const boostCount = rng.int(def.boostMin, def.boostMax);
  const boosts: Record<string, number> = {};
  const pool = BOOSTS.filter((b) => b.unlockLevel <= base.playerLevel);
  for (let i = 0; i < boostCount && pool.length; i++) {
    const pick = rng.pick(pool);
    boosts[pick.id] = (boosts[pick.id] ?? 0) + 1;
  }

  let familiarName: string | undefined;
  let familiarNew: boolean | undefined;
  if (rng.chance(def.familiarChance)) {
    const famPool = FAMILIARS.filter((f) => f.unlockLevel <= base.playerLevel);
    const fam = rng.pick(famPool.length ? famPool : FAMILIARS);
    familiarName = fam.name;
    familiarNew = !(base.familiars[fam.id]?.tier);
  }

  return { tier, gold, essence, crystals, boosts, familiarName, familiarNew };
}

function applyLoot(meta: MetaSave, loot: ChestLoot): MetaSave {
  const base = migrated(meta);
  let m: MetaSave = {
    ...base,
    metaGold: base.metaGold + loot.gold,
    skillPoints: base.skillPoints + loot.essence,
    creatureCrystals: base.creatureCrystals + loot.crystals,
    boostInventory: { ...base.boostInventory },
  };
  for (const [id, n] of Object.entries(loot.boosts)) {
    m.boostInventory[id] = (m.boostInventory[id] ?? 0) + n;
  }
  if (loot.familiarName) {
    const fam = FAMILIARS.find((f) => f.name === loot.familiarName);
    if (fam) m = PlayerProfile.grantFamiliarCard(m, fam.id);
  }
  return m;
}
