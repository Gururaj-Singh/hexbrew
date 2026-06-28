import { SpecialType } from "../core/types";
import { ResolveStep } from "../engine/BoardEngine";
import { StepScore } from "../engine/ScoreEngine";

/** Score contributed in one chapter, split by where it came from. */
export interface ChapterScore {
  match: number; // plain matches
  cascade: number; // cascade follow-ups
  special: number; // special-tile detonations
}

/**
 * Cumulative, run-wide telemetry used to power the end-of-run breakdown screen.
 * Lives on the Store so it survives the per-order BoardScene rebuilds.
 */
export interface RunStats {
  totalScore: number;
  byChapter: ChapterScore[]; // index = chapter - 1
  tilesCleared: number;
  specialsCreated: Record<SpecialType, number>;
  specialsTriggered: number;
  bestCombo: number; // deepest cascade reached
  biggestBrew: number; // best single-stir score
  surgeStirs: number; // free stirs earned mid-order
  ordersCleared: number;
  bossesDefeated: number;
  coinEarned: number; // total payout coin
  potionsUsed: number;
  stirsTaken: number;
}

export function newRunStats(): RunStats {
  return {
    totalScore: 0,
    byChapter: [],
    tilesCleared: 0,
    specialsCreated: { none: 0, vialH: 0, vialV: 0, bomb: 0, elixir: 0, rune: 0, medallion: 0, phial: 0 },
    specialsTriggered: 0,
    bestCombo: 0,
    biggestBrew: 0,
    surgeStirs: 0,
    ordersCleared: 0,
    bossesDefeated: 0,
    coinEarned: 0,
    potionsUsed: 0,
    stirsTaken: 0,
  };
}

function chapterBucket(stats: RunStats, chapter: number): ChapterScore {
  const i = Math.max(0, chapter - 1);
  while (stats.byChapter.length <= i) {
    stats.byChapter.push({ match: 0, cascade: 0, special: 0 });
  }
  return stats.byChapter[i];
}

/** Fold a single resolve step (and its score) into the run totals. */
export function recordStep(
  stats: RunStats,
  chapter: number,
  step: ResolveStep,
  sc: StepScore,
): void {
  const bucket = chapterBucket(stats, chapter);
  if (step.triggered > 0) bucket.special += sc.score;
  else if (step.cascadeStep > 0) bucket.cascade += sc.score;
  else bucket.match += sc.score;

  stats.totalScore += sc.score;
  stats.tilesCleared += step.cleared.length;
  stats.specialsTriggered += step.triggered;
  stats.bestCombo = Math.max(stats.bestCombo, step.cascadeStep);
  for (const made of step.created) {
    stats.specialsCreated[made.special] = (stats.specialsCreated[made.special] ?? 0) + 1;
  }
}

export function chapterTotal(c: ChapterScore): number {
  return c.match + c.cascade + c.special;
}
