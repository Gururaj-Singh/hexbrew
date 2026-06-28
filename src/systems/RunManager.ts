import { RNG } from "../core/rng";
import {
  RunState,
  BossDef,
  HexState,
  emptyHex,
  defaultSchoolSugar,
  defaultReagentWeights,
} from "../core/contracts";
import { MapNode, NodeType } from "../core/map";
import { CharmSystem } from "./CharmSystem";
import { ALCHEMISTS_BY_ID } from "../data/alchemists";
import { CHARMS_BY_ID } from "../data/charms";
import { BOSSES } from "../data/bosses";
import { generateFloor, generateSpecialEpisode } from "./MapGen";
import { buildPuzzleGoals } from "./LevelGoals";
import { PuzzleGoal } from "../core/goals";

export interface OrderConfig {
  chapter: number;
  orderInChapter: number; // tier index: 0 battle, 1 elite, 2 boss
  quota: number;
  stirs: number;
  isBoss: boolean;
  boss: BossDef | null;
  hex: HexState;
  label: string;
  goals: PuzzleGoal[];
  nodeType: NodeType;
}

export interface Payout {
  base: number;
  stirBonus: number;
  interest: number;
  total: number;
}

// Number of floors (acts) in a full run, and rows per floor map.
export const MAX_CHAPTER = 4;
export const FLOOR_ROWS = 6;

const TIER_LABEL = ["Trial Chamber", "Elite Trial", "Guardian Duel"];
const TIER_REWARD = [5, 7, 10];
const TIER_QUOTA_MULT = [1, 1.6, 2.2];
// Bigger orders and later chapters get more stirs so each section lasts longer.
const TIER_STIR_BONUS = [0, 1, 1];

/** Node types that launch a Match-3 order (vs. shop/event/campfire). */
export function isOrderNode(type: NodeType): boolean {
  return type === "battle" || type === "elite" || type === "boss" || type === "bonus";
}

function tierForNode(type: NodeType): number {
  if (type === "boss") return 2;
  if (type === "elite") return 1;
  return 0;
}

export class RunManager {
  readonly run: RunState;
  readonly charms: CharmSystem;
  readonly endless: boolean;
  current!: OrderConfig;
  /** The map node the player is currently resolving (set on selection). */
  selectedNode: MapNode | null = null;

  constructor(opts: { alchemistId: string; stake: number; seed?: number; endless?: boolean; special?: boolean }) {
    this.endless = !!opts.endless;
    const seed = opts.seed ?? Math.floor(Math.random() * 2 ** 31);
    const rng = new RNG(seed);
    this.run = {
      seed,
      rng,
      coin: 6,
      interestCap: 25,
      rerollBaseCost: 5,
      charmSlots: 5,
      charms: [],
      potionSlots: 2,
      potions: [],
      baseStirs: 5,
      pendingStirs: 0,
      schoolSugar: defaultSchoolSugar(),
      reagentWeights: defaultReagentWeights(),
      mutationStirs: 6,
      brewMeterMax: 5,
      chapter: 1,
      orderInChapter: 0,
      stake: opts.stake,
      alchemistId: opts.alchemistId,
      floorMap: opts.special
        ? generateSpecialEpisode(rng)
        : generateFloor(1, rng, { rows: FLOOR_ROWS }),
      flags: {},
    };
    this.charms = new CharmSystem(this.run);

    const alch = ALCHEMISTS_BY_ID[opts.alchemistId] ?? ALCHEMISTS_BY_ID["pyromancer"];
    alch.apply(this.run);
    if (alch.startingCharmId && CHARMS_BY_ID[alch.startingCharmId]) {
      this.charms.add(CHARMS_BY_ID[alch.startingCharmId]);
    }
  }

  /** Pick a node to travel to. For order nodes this also builds `current`. */
  selectNode(node: MapNode): void {
    this.selectedNode = node;
    if (isOrderNode(node.type)) this.beginOrderForNode(node);
  }

  /** Build (and store) the order config for a battle/elite/boss node. */
  beginOrderForNode(node: MapNode): OrderConfig {
    const { chapter } = this.run;
    const tier = tierForNode(node.type);
    const isBoss = node.type === "boss";
    const hex = emptyHex();
    let boss: BossDef | null = null;

    if (isBoss) {
      boss = this.run.rng.pick(BOSSES);
      boss.applyHex(this.run, hex);
    } else if (node.type === "elite") {
      // Reuse a boss Hex as a passive elite modifier (no active attack).
      this.run.rng.pick(BOSSES).applyHex(this.run, hex);
    }

    const stakeMult = 1 + 0.2 * (this.run.stake - 1);
    // Gentler difficulty ramp: quotas climb ~1.7x per floor (was 2.2x) so
    // progression feels less punishing as chapters advance.
    const anteBase = 260 * Math.pow(1.7, chapter - 1);
    const quota = Math.round(anteBase * TIER_QUOTA_MULT[tier] * stakeMult * hex.quotaMult);

    const chapterStirBonus = Math.floor((chapter - 1) / 2);
    const stirs = Math.max(
      1,
      this.run.baseStirs + TIER_STIR_BONUS[tier] + chapterStirBonus - hex.stirPenalty,
    );

    this.run.orderInChapter = tier;
    this.current = {
      chapter,
      orderInChapter: tier,
      quota,
      stirs,
      isBoss,
      boss,
      hex,
      label: isBoss && boss ? boss.name : TIER_LABEL[tier],
      nodeType: node.type,
      goals: buildPuzzleGoals({
        quota,
        chapter,
        tier,
        nodeType: node.type,
        rng: this.run.rng,
      }),
    };
    return this.current;
  }

  /** Mark the selected node complete and move the player onto it. */
  resolveSelected(): void {
    if (!this.selectedNode) return;
    this.selectedNode.done = true;
    this.run.floorMap.currentId = this.selectedNode.id;
  }

  /** True once this floor's boss node has been cleared. */
  isFloorComplete(): boolean {
    return this.run.floorMap.nodes.some((n) => n.type === "boss" && n.done);
  }

  /** Advance to the next floor. Returns false when the whole run is complete. */
  nextFloor(): boolean {
    this.run.chapter += 1;
    // Endless never "completes" - the cauldron keeps escalating forever.
    if (!this.endless && this.run.chapter > MAX_CHAPTER) return false;
    this.run.orderInChapter = 0;
    this.selectedNode = null;
    this.run.floorMap = generateFloor(this.run.chapter, this.run.rng, { rows: FLOOR_ROWS });
    return true;
  }

  /** Apply payout for a won order. */
  awardPayout(leftoverStirs: number): Payout {
    const base = TIER_REWARD[this.current.orderInChapter];
    const stirBonus = Math.max(0, leftoverStirs);
    const interest = Math.min(
      Math.floor(this.run.coin / 5),
      Math.floor(this.run.interestCap / 5),
    );
    const total = base + stirBonus + interest;
    this.run.coin += total;
    return { base, stirBonus, interest, total };
  }
}
