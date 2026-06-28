import { RNG } from "../core/rng";
import { GoalKind, PuzzleGoal, goalLabel } from "../core/goals";
import { NodeType } from "../core/map";

const SECONDARY: GoalKind[] = ["crates", "medallions", "phials", "hoptoads", "coinChests"];

/** Build HP P&S-style multi-goal objectives for an order. */
export function buildPuzzleGoals(opts: {
  quota: number;
  chapter: number;
  tier: number;
  nodeType: NodeType;
  rng: RNG;
}): PuzzleGoal[] {
  const goals: PuzzleGoal[] = [
    { kind: "brew", label: goalLabel("brew", opts.quota), target: opts.quota, current: 0 },
  ];

  const extraCount = opts.nodeType === "boss" ? 2 : opts.nodeType === "elite" ? 1 : 1;
  const pool = [...SECONDARY];
  opts.rng.shuffle(pool);

  for (let i = 0; i < extraCount && i < pool.length; i++) {
    const kind = pool[i];
    const target = targetFor(kind, opts.chapter, opts.tier);
    goals.push({ kind, label: goalLabel(kind, target), target, current: 0 });
  }
  return goals;
}

function targetFor(kind: GoalKind, chapter: number, tier: number): number {
  const scale = 1 + Math.floor((chapter - 1) / 2) + tier;
  switch (kind) {
    case "crates":
      return 3 + scale;
    case "medallions":
      return 2 + Math.min(3, scale);
    case "phials":
      return 2 + Math.min(2, scale);
    case "hoptoads":
      return 1 + Math.min(2, scale);
    case "coinChests":
      return 1 + (tier >= 1 ? 1 : 0);
    default:
      return 1;
  }
}

/** Star rating (1–3) like HP P&S first-try rewards. */
export function computeStars(opts: {
  stirsLeft: number;
  brewed: number;
  quota: number;
  firstTry: boolean;
}): number {
  let stars = 1;
  if (opts.stirsLeft >= 2) stars = 2;
  if (opts.stirsLeft >= 4 && opts.brewed >= opts.quota * 1.25) stars = 3;
  if (opts.firstTry && stars < 3 && opts.stirsLeft >= 1) stars = Math.min(3, stars + 1);
  return stars;
}
