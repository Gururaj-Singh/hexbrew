import { RunState } from "../core/contracts";
import { ALL_SCHOOLS } from "../core/types";

/**
 * Permanent meta upgrades bought with Essence (skill points) earned at the end
 * of every run. Applied once, at run creation, after the alchemist passive.
 */
export interface SkillDef {
  id: string;
  name: string;
  desc: string; // {n} is replaced with per-level value when shown
  maxLevel: number;
  cost: number; // Essence per level
  icon: string; // single glyph for the node
  branch: BranchId;
  apply: (run: RunState, level: number) => void;
}

export type BranchId = "coffers" | "cauldron" | "workshop";

export interface BranchDef {
  id: BranchId;
  title: string;
  blurb: string;
  color: number;
}

/** Three thematic study branches the upgrades hang off of. */
export const BRANCHES: BranchDef[] = [
  { id: "coffers", title: "THE COFFERS", blurb: "Gold & economy", color: 0xffd35e },
  { id: "cauldron", title: "THE CAULDRON", blurb: "Raw brewing power", color: 0xb479ff },
  { id: "workshop", title: "THE WORKSHOP", blurb: "Slots & tools", color: 0x49b6ff },
];

export const SKILLS: SkillDef[] = [
  // ---- Coffers (economy) ----
  {
    id: "rich_start",
    name: "Seed Capital",
    desc: "Start every run with +3 Coin per level, so you can buy early.",
    maxLevel: 5,
    cost: 2,
    icon: "C",
    branch: "coffers",
    apply: (run, lvl) => {
      run.coin += 3 * lvl;
    },
  },
  {
    id: "deep_pockets",
    name: "Deep Pockets",
    desc: "+5 interest cap per level - bank more Coin between orders.",
    maxLevel: 3,
    cost: 4,
    icon: "$",
    branch: "coffers",
    apply: (run, lvl) => {
      run.interestCap += 5 * lvl;
    },
  },
  {
    id: "bargain",
    name: "Haggler",
    desc: "Reroll base cost -1 per level - hunt for the perfect shop.",
    maxLevel: 3,
    cost: 3,
    icon: "%",
    branch: "coffers",
    apply: (run, lvl) => {
      run.rerollBaseCost = Math.max(1, run.rerollBaseCost - lvl);
    },
  },
  // ---- Cauldron (brewing power) ----
  {
    id: "steady_stir",
    name: "Steady Hands",
    desc: "+1 base Stir per level - more moves to fill each order.",
    maxLevel: 2,
    cost: 6,
    icon: "S",
    branch: "cauldron",
    apply: (run, lvl) => {
      run.baseStirs += lvl;
    },
  },
  {
    id: "sweet_base",
    name: "Sweet Tooth",
    desc: "+2 base Sugar to every potion school per level.",
    maxLevel: 5,
    cost: 3,
    icon: "*",
    branch: "cauldron",
    apply: (run, lvl) => {
      for (const s of ALL_SCHOOLS) run.schoolSugar[s] += 2 * lvl;
    },
  },
  {
    id: "fast_meter",
    name: "Quick Brew",
    desc: "Surge meter fills 1 cascade faster per level - free Stirs sooner.",
    maxLevel: 2,
    cost: 6,
    icon: "@",
    branch: "cauldron",
    apply: (run, lvl) => {
      run.brewMeterMax = Math.max(2, run.brewMeterMax - lvl);
    },
  },
  // ---- Workshop (slots & tools) ----
  {
    id: "extra_hands",
    name: "Wider Bench",
    desc: "+1 Charm slot per level - stack more passives.",
    maxLevel: 2,
    cost: 5,
    icon: "+",
    branch: "workshop",
    apply: (run, lvl) => {
      run.charmSlots += lvl;
    },
  },
  {
    id: "potion_belt",
    name: "Potion Belt",
    desc: "+1 Potion slot per level - carry more usables into a brew.",
    maxLevel: 2,
    cost: 5,
    icon: "P",
    branch: "workshop",
    apply: (run, lvl) => {
      run.potionSlots += lvl;
    },
  },
];

export const SKILLS_BY_ID: Record<string, SkillDef> = Object.fromEntries(
  SKILLS.map((s) => [s.id, s]),
);

/** Apply all purchased skill levels to a freshly created run. */
export function applySkills(run: RunState, skills: Record<string, number>): void {
  for (const [id, lvl] of Object.entries(skills)) {
    const def = SKILLS_BY_ID[id];
    if (def && lvl > 0) def.apply(run, Math.min(lvl, def.maxLevel));
  }
}
