import Phaser from "phaser";
import { GAME_W, GAME_H } from "../game/layout";
import { UI } from "../core/theme";
import { makeButton, panel, label } from "../ui/widgets";
import { Store } from "../game/store";
import { drawBackdrop } from "../ui/backdrop";
import { sfx } from "../ui/sound";
import { ICON } from "../ui/icons";
import { chapterTotal } from "../systems/RunStats";
import { HighScores, ScoreEntry } from "../systems/HighScores";

const WIN_LINES = [
  "The guild bows. Your name is etched in the Codex.",
  "Every seal shattered. A master of the cauldron.",
];
const LOSE_LINES = [
  "The cauldron goes cold... but the Codex remembers.",
  "A setback, not an ending. Spend your Essence and return.",
  "Even the great alchemists failed a hundred brews.",
];

const RANKS = [
  { name: "Novice", at: 0 },
  { name: "Apprentice", at: 250_000 },
  { name: "Journeyman", at: 600_000 },
  { name: "Adept", at: 1_200_000 },
  { name: "Master", at: 2_500_000 },
  { name: "Grand Alchemist", at: 5_000_000 },
];

// Breakdown source colours (match the legend).
const C_MATCH = 0xff3df0;
const C_CASCADE = 0xeaff5a;
const C_SPECIAL = 0xff9a3c;

function fmtK(n: number): string {
  if (n >= 1000) return `${Math.round(n / 1000)}k`;
  return `${Math.round(n)}`;
}

export class GameOverScene extends Phaser.Scene {
  private leaderboardObjs: Phaser.GameObjects.GameObject[] = [];
  private nameInput?: HTMLInputElement;
  private submitted = false;

  constructor() {
    super("GameOver");
  }

  create() {
    drawBackdrop(this);
    this.leaderboardObjs = [];
    this.submitted = false;

    const won = Store.finalWin;
    const stats = Store.stats;
    const m = Store.meta;
    const finalScore = stats.totalScore;
    const earned = m.lastEarnedPoints;

    // ---- Title + final score ------------------------------------------------
    const floor = Store.run?.run.chapter ?? 1;
    const titleText =
      Store.mode === "endless"
        ? `ENDLESS  -  REACHED FLOOR ${floor}`
        : won
          ? "VICTORY  -  FINAL SCORE"
          : "FINAL SCORE";
    label(this, GAME_W / 2, 46, titleText, 22, Store.mode === "endless" ? "#ff9a7a" : UI.inkDim);
    const scoreTxt = label(this, GAME_W / 2, 96, "0", 58, won ? UI.gold : UI.accentText)
      .setStroke("#190f2b", 8);
    this.tweens.addCounter({
      from: 0,
      to: finalScore,
      duration: 1100,
      ease: "Cubic.out",
      onUpdate: (tw) => scoreTxt.setText(Math.round(tw.getValue() as number).toLocaleString()),
    });
    sfx(won ? "win" : "lose");

    this.buildRankBar(finalScore);
    this.buildNamePanel(finalScore, earned, won);
    this.buildAchievementToast();
    this.buildLeaderboard();
    this.buildBreakdown();

    // ---- Actions ------------------------------------------------------------
    makeButton(this, GAME_W / 2 - 188, GAME_H - 60, "NEW RUN", () => {
      this.cleanup();
      Store.newRun();
      this.scene.start("Map");
    }, { width: 220, height: 64, fontSize: 24 });

    makeButton(this, GAME_W / 2 + 48, GAME_H - 60, "SKILL TREE", () => {
      this.cleanup();
      this.scene.start("SkillTree", { from: "GameOver" });
    }, { width: 200, height: 64, fontSize: 22, fill: 0x4a3170 });

    makeButton(this, GAME_W / 2 + 250, GAME_H - 60, "MENU", () => {
      this.cleanup();
      this.scene.start("Menu");
    }, { width: 120, height: 64, fontSize: 20, fill: 0x3a2b55 });
  }

  // ---- rank progress bar ----------------------------------------------------

  private buildRankBar(score: number) {
    let cur = RANKS[0];
    let next: typeof RANKS[number] | null = null;
    for (let i = 0; i < RANKS.length; i++) {
      if (score >= RANKS[i].at) {
        cur = RANKS[i];
        next = RANKS[i + 1] ?? null;
      }
    }
    const x = 28;
    const y = 150;
    const w = GAME_W - 56;
    const h = 56;
    panel(this, x, y, w, h, 0x2a1b1b, 14);

    // crown chip
    const g = this.add.graphics();
    g.fillStyle(UI.accent, 1);
    g.fillRoundedRect(x + 10, y + 8, 150, h - 16, 10);
    const rankNo = RANKS.indexOf(cur) + 1;
    label(this, x + 85, y + h / 2, `Rank: ${rankNo}`, 22, "#ffffff");

    label(this, GAME_W / 2, y + h / 2, cur.name, 24, UI.gold);

    if (next) {
      const toGo = next.at - score;
      label(this, x + w - 16, y + h / 2, `${fmtK(toGo)} to go`, 18, UI.inkDim, 1);
      // thin progress fill under the bar
      const pct = Phaser.Math.Clamp((score - cur.at) / (next.at - cur.at), 0, 1);
      const bar = this.add.graphics();
      bar.fillStyle(UI.accent, 0.55);
      bar.fillRoundedRect(x + 6, y + h - 12, (w - 12) * pct, 6, 3);
    } else {
      label(this, x + w - 16, y + h / 2, "MAX RANK", 18, UI.gold, 1);
    }
  }

  // ---- new achievements ---------------------------------------------------

  private buildAchievementToast() {
    const fresh = Store.lastUnlockedAchievements;
    if (!fresh.length) return;
    const names = fresh.map((a) => a.name).join(",  ");
    panel(this, 28, 218, GAME_W - 56, 52, 0x1c2a1c, 12);
    label(this, GAME_W / 2, 244, `Achievement unlocked: ${names}`, 16, UI.good)
      .setWordWrapWidth(GAME_W - 80);
  }

  // ---- name entry / reward panel -------------------------------------------

  private buildNamePanel(score: number, earned: number, won: boolean) {
    const x = 28;
    const y = 224;
    const w = 344;
    const h = 196;
    panel(this, x, y, w, h, 0x241a12, 16);

    const lines = won ? WIN_LINES : LOSE_LINES;
    const flavour = lines[Math.floor(Math.random() * lines.length)];

    const qualifies = HighScores.qualifies(score);
    if (qualifies) {
      label(this, x + w / 2, y + 30, "A NEW TOP SCORE!", 22, UI.gold);
      label(this, x + w / 2, y + 60, "Enter your name:", 15, UI.inkDim);

      const input = document.createElement("input");
      input.type = "text";
      input.value = "Player";
      input.maxLength = 16;
      input.style.cssText =
        "width:240px;padding:8px 10px;border-radius:8px;border:2px solid #4a3170;" +
        "background:#100a1c;color:#efe7ff;font:bold 18px 'Trebuchet MS',sans-serif;text-align:center;outline:none;";
      this.nameInput = input;
      this.add.dom(x + w / 2, y + 96, input);
      setTimeout(() => {
        input.focus();
        input.select();
      }, 50);

      const okBtn = makeButton(this, x + w / 2, y + 150, "SAVE SCORE", () => {
        if (this.submitted) return;
        this.submitted = true;
        const name = this.nameInput?.value ?? "Player";
        const { list, rank } = HighScores.insert(name, score);
        this.nameInput?.remove();
        this.nameInput = undefined;
        okBtn.destroy();
        label(this, x + w / 2, y + 96, `Saved as #${rank + 1}!`, 20, UI.good);
        this.renderLeaderboardRows(list, name);
      }, { width: 220, height: 50, fontSize: 20 });
    } else {
      label(this, x + w / 2, y + 34, won ? "MASTER ALCHEMIST" : "RUN ENDED", 24, won ? UI.gold : UI.bad);
      label(this, x + w / 2, y + 96, flavour, 15, UI.inkDim)
        .setWordWrapWidth(w - 36)
        .setAlign("center");
    }

    // essence earned chip (always shown)
    const gem = this.add.image(x + 40, y + h - 28, ICON.essence).setScale(0.5);
    const ess = label(this, x + 64, y + h - 28, "+0 Essence", 18, UI.accentText, 0);
    this.tweens.addCounter({
      from: 0,
      to: earned,
      duration: 900,
      delay: 400,
      ease: "Cubic.out",
      onUpdate: (tw) => ess.setText(`+${Math.round(tw.getValue() as number)} Essence`),
    });
    this.tweens.add({ targets: [gem, ess], scale: "*=1.15", duration: 120, yoyo: true, delay: 1300 });
  }

  // ---- high-score table -----------------------------------------------------

  private buildLeaderboard() {
    const x = 388;
    const y = 224;
    const w = GAME_W - x - 28;
    const h = 196;
    panel(this, x, y, w, h, UI.bgPanel, 16);
    label(this, x + w / 2, y + 24, "TOP SCORES", 20, UI.accentText).setStroke("#160d22", 5);
    // Shown immediately; re-rendered with the player's row highlighted once
    // they save a qualifying score.
    this.renderLeaderboardRows(HighScores.load(), null);
  }

  private renderLeaderboardRows(list: ScoreEntry[], highlightName: string | null) {
    this.leaderboardObjs.forEach((o) => o.destroy());
    this.leaderboardObjs = [];
    const x = 388;
    const y = 224;
    const w = GAME_W - x - 28;
    const rows = list.slice(0, 5);
    rows.forEach((e, i) => {
      const ry = y + 54 + i * 29;
      const isMe = highlightName !== null && e.name === highlightName;
      const color = isMe ? UI.gold : UI.inkDim;
      this.leaderboardObjs.push(
        label(this, x + 16, ry, `${i + 1}.`, 18, color, 0).setStroke("#160d22", 3),
        label(this, x + 44, ry, e.name, 18, isMe ? "#ffffff" : UI.ink, 0).setWordWrapWidth(w - 140).setStroke("#160d22", 3),
        label(this, x + w - 14, ry, e.score.toLocaleString(), 18, color, 1).setStroke("#160d22", 3),
      );
    });
  }

  // ---- run breakdown chart + stat legend -----------------------------------

  private buildBreakdown() {
    const stats = Store.stats;
    const x = 28;
    const y = 440;
    const w = GAME_W - 56;
    const h = 470;
    panel(this, x, y, w, h, 0x241627, 16);
    label(this, x + w / 2, y + 26, "THE GRIMOIRE OF THIS BREW", 20, UI.accentText)
      .setStroke("#160d22", 5);

    // legend of stat chips (top)
    const chips: [number, string, number][] = [
      [0x49b6ff, "LINES", (stats.specialsCreated.vialH ?? 0) + (stats.specialsCreated.vialV ?? 0)],
      [0xff7a4d, "BOMBS", stats.specialsCreated.bomb ?? 0],
      [0xffd35e, "ELIXIRS", stats.specialsCreated.elixir ?? 0],
      [0x9a5cff, "BEST COMBO", stats.bestCombo],
      [0xff3df0, "TILES", stats.tilesCleared],
      [0x6ee07a, "TOP BREW", stats.biggestBrew],
    ];
    const colW = w / 3;
    chips.forEach((c, i) => {
      const cx = x + 30 + (i % 3) * colW;
      const cy = y + 70 + Math.floor(i / 3) * 48;
      const g = this.add.graphics();
      g.fillStyle(c[0], 1);
      g.fillRoundedRect(cx - 11, cy - 11, 22, 22, 5);
      label(this, cx + 22, cy - 12, c[1], 14, UI.inkDim, 0);
      label(this, cx + 22, cy + 6, `${c[2].toLocaleString()}`, 21, UI.ink, 0).setStroke("#160d22", 4);
    });

    // chart legend
    const legY = y + 176;
    const leg: [number, string][] = [
      [C_MATCH, "MATCHES"],
      [C_CASCADE, "CASCADES"],
      [C_SPECIAL, "SPECIALS"],
    ];
    let lx = x + 26;
    leg.forEach(([col, name]) => {
      const g = this.add.graphics();
      g.fillStyle(col, 1);
      g.fillRoundedRect(lx, legY, 18, 18, 4);
      const t = label(this, lx + 24, legY + 9, name, 15, UI.inkDim, 0).setStroke("#160d22", 3);
      lx += 32 + t.width + 26;
    });

    this.drawChart(x + 20, legY + 36, w - 40, h - (legY - y) - 70);
  }

  private drawChart(ax: number, ay: number, aw: number, ah: number) {
    const stats = Store.stats;
    const data = stats.byChapter.length
      ? stats.byChapter
      : [{ match: 0, cascade: 0, special: 0 }];
    const maxVal = Math.max(1, ...data.map(chapterTotal));

    // gridlines + axis labels
    const grid = this.add.graphics();
    grid.lineStyle(1, 0x5a4a68, 0.6);
    for (let i = 0; i <= 4; i++) {
      const gy = ay + ah - (ah * i) / 4;
      grid.lineBetween(ax + 42, gy, ax + aw, gy);
      label(this, ax + 36, gy, fmtK((maxVal * i) / 4), 13, UI.inkDim, 1);
    }

    const plotX = ax + 44;
    const plotW = aw - 44;
    const n = data.length;
    const slot = plotW / n;
    const barW = Math.min(64, slot * 0.6);

    data.forEach((c, i) => {
      const cx = plotX + slot * i + slot / 2;
      const total = chapterTotal(c);
      let yCursor = ay + ah;
      const seg = (val: number, color: number) => {
        if (val <= 0) return;
        const segH = (val / maxVal) * ah;
        const g = this.add.graphics();
        g.fillStyle(color, 1);
        g.fillRect(cx - barW / 2, yCursor - segH, barW, segH);
        yCursor -= segH;
      };
      seg(c.match, C_MATCH);
      seg(c.cascade, C_CASCADE);
      seg(c.special, C_SPECIAL);

      // total above bar
      if (total > 0) {
        label(this, cx, yCursor - 14, fmtK(total), 15, UI.gold).setStroke("#160d22", 4);
      }
      label(this, cx, ay + ah + 18, `F${i + 1}`, 16, UI.inkDim).setStroke("#160d22", 3);
    });
  }

  private cleanup() {
    this.nameInput?.remove();
    this.nameInput = undefined;
  }
}
