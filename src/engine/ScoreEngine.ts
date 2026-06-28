import { ScoreContext, SCHOOL_COUNT } from "../core/types";
import { RunState } from "../core/contracts";
import { CharmSystem } from "../systems/CharmSystem";
import { ResolveStep } from "./BoardEngine";

export interface StepScore {
  sugar: number;
  mult: number;
  score: number;
  coinBefore: number;
  coinAfter: number;
}

/** Bonus sugar granted by clearing / triggering a special tile. */
const SPECIAL_SUGAR: Record<string, number> = {
  none: 0,
  vialH: 30,
  vialV: 30,
  bomb: 40,
  elixir: 60,
};

/**
 * Turns a BoardEngine ResolveStep into a score using the Balatro Sugar x Mult
 * model, routing every event through active charms so they can amplify it.
 */
export class ScoreEngine {
  constructor(
    private run: RunState,
    private charms: CharmSystem,
  ) {}

  /** Call once at the start of each player stir. */
  beginStir(): void {
    this.charms.emit("onStirStart", { ctx: this.freshContext(0) });
  }

  private freshContext(cascadeStep: number): ScoreContext {
    return {
      sugar: 0,
      mult: 1,
      xmult: 1,
      coin: 0,
      cascadeStep,
      cleared: new Array(SCHOOL_COUNT).fill(0),
      clearedCount: 0,
      specialsTriggered: 0,
    };
  }

  scoreStep(step: ResolveStep): StepScore {
    const ctx = this.freshContext(step.cascadeStep);
    const coinBefore = this.run.coin;

    // Base sugar from cleared tiles + base mult from cascade depth.
    for (const cell of step.cleared) {
      ctx.sugar += this.run.schoolSugar[cell.school];
      if (cell.special !== "none") ctx.sugar += SPECIAL_SUGAR[cell.special] ?? 0;
      ctx.cleared[cell.school] += 1;
      ctx.clearedCount += 1;
    }
    // Mult now grows on every brew, not just cascades, so it always matters:
    //  - deeper cascades add the most,
    //  - bigger matches (4+, L/T shapes) add a little,
    //  - each special detonated adds a punchy bonus.
    ctx.mult += step.cascadeStep * 0.5;
    ctx.mult += Math.max(0, ctx.clearedCount - 3) * 0.25;
    ctx.mult += step.triggered * 0.5;
    ctx.specialsTriggered = step.triggered;

    // Charm hooks: per-tile, then per-cascade, then per-special, then final.
    for (const cell of step.cleared) {
      this.charms.emit("onTileCleared", {
        ctx,
        school: cell.school,
        special: cell.special,
      });
    }
    for (const made of step.created) {
      this.charms.emit("onSpecialCreated", { ctx, special: made.special });
    }
    for (let i = 0; i < step.triggered; i++) {
      // Best-effort: report each triggered special so charms like Twin Flame fire.
      this.charms.emit("onSpecialTriggered", { ctx });
    }
    this.charms.emit("onCascadeStep", { ctx });
    this.charms.emit("onScore", { ctx });

    // Glass Cannon style charms can break themselves on a no-score stir.
    if (ctx.clearedCount === 0) {
      for (const charm of this.run.charms) {
        if (charm.def.id === "glass_cannon" && !charm.runtime.scoredThisStir) {
          charm.runtime.broken = 1;
        }
      }
    }

    const score = Math.round(ctx.sugar * ctx.mult * ctx.xmult);
    this.run.coin += ctx.coin;

    return {
      sugar: ctx.sugar,
      mult: ctx.mult * ctx.xmult,
      score,
      coinBefore,
      coinAfter: this.run.coin,
    };
  }
}
