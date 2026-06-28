/** Treasure vault chest tiers — Clash Royale-style timed unlock boxes. */
export type ChestTier = "wooden" | "silver" | "golden" | "magical";

export interface ChestTierDef {
  id: ChestTier;
  name: string;
  /** Unlock timer in milliseconds. */
  unlockMs: number;
  /** Premium crystals to open instantly while unlocking. */
  crystalCost: number;
  /** Overflow gold when vault is full and this chest would drop. */
  overflowGold: number;
  goldMin: number;
  goldMax: number;
  essenceMin: number;
  essenceMax: number;
  boostMin: number;
  boostMax: number;
  crystalBonus: number;
  /** Chance (0–1) to roll a familiar card on open. */
  familiarChance: number;
  frame: number;
  lid: number;
  band: number;
}

export const CHEST_TIERS: Record<ChestTier, ChestTierDef> = {
  wooden: {
    id: "wooden",
    name: "Birch Coffer",
    unlockMs: 3 * 60 * 60 * 1000,
    crystalCost: 8,
    overflowGold: 40,
    goldMin: 70,
    goldMax: 110,
    essenceMin: 6,
    essenceMax: 14,
    boostMin: 1,
    boostMax: 2,
    crystalBonus: 0,
    familiarChance: 0.15,
    frame: 0x6a4a2a,
    lid: 0x8a6238,
    band: 0xb8870f,
  },
  silver: {
    id: "silver",
    name: "Silver Casket",
    unlockMs: 8 * 60 * 60 * 1000,
    crystalCost: 20,
    overflowGold: 90,
    goldMin: 140,
    goldMax: 220,
    essenceMin: 14,
    essenceMax: 24,
    boostMin: 2,
    boostMax: 3,
    crystalBonus: 1,
    familiarChance: 0.45,
    frame: 0x5a6278,
    lid: 0x8a96b0,
    band: 0xc8d4e8,
  },
  golden: {
    id: "golden",
    name: "Royal Vault",
    unlockMs: 12 * 60 * 60 * 1000,
    crystalCost: 35,
    overflowGold: 180,
    goldMin: 280,
    goldMax: 420,
    essenceMin: 28,
    essenceMax: 42,
    boostMin: 3,
    boostMax: 4,
    crystalBonus: 2,
    familiarChance: 0.7,
    frame: 0x8a6a10,
    lid: 0xffd35e,
    band: 0xfff0b8,
  },
  magical: {
    id: "magical",
    name: "Arcane Reliquary",
    unlockMs: 24 * 60 * 60 * 1000,
    crystalCost: 60,
    overflowGold: 350,
    goldMin: 520,
    goldMax: 820,
    essenceMin: 45,
    essenceMax: 65,
    boostMin: 4,
    boostMax: 5,
    crystalBonus: 4,
    familiarChance: 1,
    frame: 0x4a2080,
    lid: 0x9a5cff,
    band: 0xe8c8ff,
  },
};

export const VAULT_SLOT_COUNT = 4;

export interface ChestSave {
  tier: ChestTier;
  /** When unlock timer started; null = waiting in queue. */
  unlockStartedAt: number | null;
  readyAt: number;
}
