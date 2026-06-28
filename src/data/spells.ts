/** Castable spells — equip 2 before a puzzle; cast when the gauge is full. */
export interface SpellDef {
  id: string;
  name: string;
  desc: string;
  unlockLevel: number;
  /** Gauge units consumed (gauge max = 100). */
  cost: number;
  kind: "row" | "col" | "burst" | "school";
}

export const SPELLS: SpellDef[] = [
  {
    id: "arc_strike",
    name: "Arc Strike",
    desc: "Clears an entire row of your choice.",
    unlockLevel: 1,
    cost: 100,
    kind: "row",
  },
  {
    id: "landslide",
    name: "Landslide",
    desc: "Clears an entire column of your choice.",
    unlockLevel: 3,
    cost: 100,
    kind: "col",
  },
  {
    id: "hex_burst",
    name: "Hex Burst",
    desc: "Detonates a 3×3 blast where you tap.",
    unlockLevel: 5,
    cost: 100,
    kind: "burst",
  },
  {
    id: "color_wash",
    name: "Color Wash",
    desc: "Banishes every gem of the most common school.",
    unlockLevel: 8,
    cost: 100,
    kind: "school",
  },
];

export const SPELLS_BY_ID = Object.fromEntries(SPELLS.map((s) => [s.id, s]));

/** Pre-level boosts (inventory) — free to use, no stir cost. */
export interface BoostDef {
  id: string;
  name: string;
  desc: string;
  unlockLevel: number;
}

export const BOOSTS: BoostDef[] = [
  { id: "extra_stir", name: "Surge Vial", desc: "+3 stirs at puzzle start.", unlockLevel: 2 },
  { id: "rune_seed", name: "Rune Shower", desc: "Scatter 6 spell runes on the board.", unlockLevel: 4 },
  { id: "vial_seed", name: "Twin Vials", desc: "Start with 2 line-clear vials placed.", unlockLevel: 6 },
  { id: "lucky_star", name: "Lucky Star", desc: "+1 random special on the board.", unlockLevel: 10 },
];

export const BOOSTS_BY_ID = Object.fromEntries(BOOSTS.map((b) => [b.id, b]));

export const SPELL_GAUGE_MAX = 100;
