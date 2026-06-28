import { Rarity } from "../core/types";

/** Magical familiars — collect, upgrade, and unleash board abilities. */
export interface FamiliarDef {
  id: string;
  name: string;
  rarity: Rarity;
  desc: string;
  unlockLevel: number;
  /** Blast radius at tier 1 (grows with tier). */
  blastRadius: number;
  /** Win-streak starting bonus description. */
  streakBonus: string;
}

export const FAMILIARS: FamiliarDef[] = [
  {
    id: "moon_owl",
    name: "Moon Owl",
    rarity: "common",
    desc: "Wise blast — clears a small cluster.",
    unlockLevel: 1,
    blastRadius: 1,
    streakBonus: "+1 bomb on streak 3+",
  },
  {
    id: "shadow_cat",
    name: "Shadow Cat",
    rarity: "common",
    desc: "Pounces — transmutes tiles to Star runes.",
    unlockLevel: 2,
    blastRadius: 1,
    streakBonus: "+2 runes on streak 2+",
  },
  {
    id: "hop_toad",
    name: "Hop Toad",
    rarity: "uncommon",
    desc: "Tongue lash — clears hop-toads and neighbors.",
    unlockLevel: 4,
    blastRadius: 2,
    streakBonus: "Fewer hop-toads spawn",
  },
  {
    id: "ember_phoenix",
    name: "Ember Phoenix",
    rarity: "rare",
    desc: "Flame sweep — clears a full row.",
    unlockLevel: 6,
    blastRadius: 0,
    streakBonus: "+1 horizontal vial on streak 4+",
  },
  {
    id: "viper",
    name: "Viper",
    rarity: "rare",
    desc: "Venom line — poisons and clears a column.",
    unlockLevel: 8,
    blastRadius: 0,
    streakBonus: "+5% quota head start",
  },
  {
    id: "griffin",
    name: "Griffin",
    rarity: "legendary",
    desc: "Mega blast — devastating 5×5 zone.",
    unlockLevel: 12,
    blastRadius: 2,
    streakBonus: "+1 elixir on streak 5+",
  },
];

export const FAMILIARS_BY_ID = Object.fromEntries(FAMILIARS.map((f) => [f.id, f]));

export const FAMILIAR_METER_MAX = 100;
export const FAMILIAR_MAX_TIER = 5;
export const STAR_CHEST_COST = 20;
export const PACK_EVERY_PUZZLES = 8;
