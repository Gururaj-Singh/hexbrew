import { RunManager, OrderConfig, Payout } from "../systems/RunManager";
import { SaveSystem, MetaSave } from "../systems/SaveSystem";
import { applySkills } from "../data/skills";
import { RunStats, newRunStats } from "../systems/RunStats";
import { Achievements, AchievementDef } from "../systems/Achievements";
import { JourneyBeat } from "../systems/JourneyNarrator";
import { TreasureVault } from "../systems/TreasureVault";

/**
 * Process-wide glue between scenes. Phaser scenes are recreated freely, so the
 * authoritative run/meta lives here.
 */
class GameStore {
  run: RunManager | null = null;
  meta: MetaSave = SaveSystem.load();

  lastOrder: OrderConfig | null = null;
  lastPayout: Payout | null = null;
  finalWin = false;

  // Cumulative telemetry for the end-of-run breakdown screen.
  stats: RunStats = newRunStats();

  // Carries the menu selection into a new run.
  selectedAlchemist = "pyromancer";
  selectedStake = 1;
  mode: "adventure" | "endless" | "special" = "adventure";
  pendingJourneyBeat: JourneyBeat | null = null;

  /** Achievements unlocked on the most recent run end (for Game Over display). */
  lastUnlockedAchievements: AchievementDef[] = [];

  newRun(): RunManager {
    this.stats = newRunStats();
    this.finalWin = false;
    this.run = new RunManager({
      alchemistId: this.selectedAlchemist,
      stake: this.selectedStake,
      endless: this.mode === "endless",
      special: this.mode === "special",
    });
    // Apply permanent skill-tree upgrades on top of the alchemist passive.
    applySkills(this.run.run, this.meta.skills);
    this.meta = SaveSystem.recordRunStart(this.meta);
    return this.run;
  }

  endRun(won: boolean, opts?: { abandoned?: boolean }): void {
    if (!this.run) return;
    this.lastUnlockedAchievements = Achievements.checkRunEnd(
      this.stats,
      this.run.run.chapter,
      won,
      this.mode,
    );
    if (!opts?.abandoned) {
      this.meta = TreasureVault.awardRunEndGold(
        this.meta,
        this.run.run.chapter,
        won,
        this.run.run.coin,
      );
    }
    this.meta = SaveSystem.recordRunEnd(
      this.meta,
      this.run.run.chapter,
      won,
      this.run.run.stake,
      this.run.run.coin,
    );
    this.run = null;
  }
}

export const Store = new GameStore();
