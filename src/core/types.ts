// Shared domain types for Hexbrew.

/** The six reagent schools. Index doubles as the canonical color id. */
export enum School {
  Ember = 0, // red - aggressive Mult
  Tide = 1, // blue - cascades / refills
  Bloom = 2, // green - extra stirs / healing
  Bone = 3, // bone white - economy / coin
  Dusk = 4, // purple - risk / curse manipulation
  Star = 5, // gold - rare wildcard
}

export const SCHOOL_COUNT = 6;
export const ALL_SCHOOLS: School[] = [
  School.Ember,
  School.Tide,
  School.Bloom,
  School.Bone,
  School.Dusk,
  School.Star,
];

/** Special tile kinds produced by big matches. */
export type SpecialType =
  | "none"
  | "vialH" // line clear across the row
  | "vialV" // line clear down the column
  | "bomb" // 3x3 area clear
  | "elixir" // clears every tile of one school
  | "rune" // spell-gem: match runes to charge the spell gauge
  | "medallion" // drop to the bottom row to collect
  | "phial"; // deliver to the cauldron row via adjacent matches

export interface Tile {
  id: number;
  school: School;
  special: SpecialType;
  /** Stir index at which this tile last entered/changed. Used by Mutation. */
  bornStir: number;
  /** Marks a tile as frozen by a Hex (cannot be swapped). */
  frozen?: boolean;
}

export interface Pos {
  row: number;
  col: number;
}

export type Rarity = "common" | "uncommon" | "rare" | "legendary";

export type CharmHook =
  | "onOrderStart"
  | "onStirStart"
  | "onTileCleared"
  | "onCascadeStep"
  | "onSpecialCreated"
  | "onSpecialTriggered"
  | "onScore"
  | "onOrderWin"
  | "onShopEnter";

/** Mutable per-step scoring accumulator passed through charm hooks. */
export interface ScoreContext {
  sugar: number;
  mult: number;
  /** Multiplicative bonus applied on top of additive mult (e.g. x3). */
  xmult: number;
  coin: number;
  cascadeStep: number;
  /** Count of cleared tiles by school in this step. */
  cleared: number[];
  /** Total tiles cleared in this step. */
  clearedCount: number;
  /** Number of special tiles triggered in this step. */
  specialsTriggered: number;
}
