import { School, SpecialType, ScoreContext, Rarity, CharmHook, SCHOOL_COUNT } from "./types";
import { RNG } from "./rng";
import { FloorMap } from "./map";

/**
 * The full mutable state of a single run. Charms, potions, vouchers and the
 * boss Hex all read/write this. Kept as a plain data interface (no Phaser) so
 * the simulation is testable in isolation.
 */
export interface RunState {
  seed: number;
  rng: RNG;

  // economy
  coin: number;
  interestCap: number; // max interest paid per order (Balatro-style)
  rerollBaseCost: number;

  // inventory
  charmSlots: number;
  charms: ActiveCharm[];
  potionSlots: number;
  potions: string[]; // potion def ids currently held

  // board tuning
  baseStirs: number;
  pendingStirs: number; // surge stirs granted mid-order by charms/potions
  schoolSugar: number[]; // base sugar per school
  reagentWeights: number[]; // spawn weight per school (0 = removed from pool)
  mutationStirs: number; // tile mutates after this many stirs idle (0 = off)
  brewMeterMax: number; // cascades needed to bank a surge stir

  // progress
  chapter: number; // 1-based (the current floor)
  orderInChapter: number; // legacy tier index; retained for compatibility
  stake: number; // difficulty tier

  // branching floor map (Phase 1 roguelite)
  floorMap: FloorMap;

  // identity
  alchemistId: string;

  // misc persistent counters for charm logic
  flags: Record<string, number>;
}

export interface ActiveCharm {
  def: CharmDef;
  /** Per-instance scratch state (e.g. Glass Cannon "broken" flag). */
  runtime: Record<string, number>;
}

/** Payload handed to every charm hook. Optional fields depend on the hook. */
export interface HookPayload {
  hook: CharmHook;
  run: RunState;
  rng: RNG;
  self: ActiveCharm;
  ctx?: ScoreContext;
  school?: School;
  special?: SpecialType;
}

export type CharmHandlers = Partial<Record<CharmHook, (p: HookPayload) => void>>;

export interface CharmDef {
  id: string;
  name: string;
  rarity: Rarity;
  cost: number;
  sell?: number;
  desc: string;
  hooks?: CharmHandlers;
}

export interface PotionDef {
  id: string;
  name: string;
  rarity: Rarity;
  cost: number;
  desc: string;
  /** Returns a short toast describing what happened. */
  apply: (run: RunState, board: PotionBoardApi) => string;
}

/** Minimal board surface potions are allowed to touch (avoids import cycle). */
export interface PotionBoardApi {
  transmuteSchool(from: School, to: School): number;
  scrambleBoard(): void;
  clearRandom(n: number): void;
  schoolOnBoard(): School[];
}

export interface VoucherDef {
  id: string;
  name: string;
  cost: number;
  desc: string;
  rarity: Rarity;
  apply: (run: RunState) => void;
}

export type BossAttackKind = "freeze" | "scramble" | "tax" | "drain" | "rot";

export interface BossAttack {
  kind: BossAttackKind;
  every: number; // triggers every N stirs
  tell: string; // short telegraph shown to the player
}

export interface BossDef {
  id: string;
  name: string;
  blurb: string;
  hex: string; // short hex description
  /** Mutates run/board config when the boss order starts. */
  applyHex: (run: RunState, hexState: HexState) => void;
  /** Active sabotage performed periodically during the boss order. */
  attack?: BossAttack;
}

/** Live Hex configuration the board reads each order. */
export interface HexState {
  disabledSchool: School | null;
  stirPenalty: number;
  frozenCorners: boolean;
  fog: boolean;
  quotaMult: number;
}

export interface AlchemistDef {
  id: string;
  name: string;
  title: string;
  blurb: string;
  startingCharmId?: string;
  /** Applied once when the run is created. */
  apply: (run: RunState) => void;
}

export function emptyHex(): HexState {
  return {
    disabledSchool: null,
    stirPenalty: 0,
    frozenCorners: false,
    fog: false,
    quotaMult: 1,
  };
}

export function defaultSchoolSugar(): number[] {
  return new Array(SCHOOL_COUNT).fill(10);
}

export function defaultReagentWeights(): number[] {
  // Star is rarer than the rest.
  return [10, 10, 10, 10, 10, 5];
}
