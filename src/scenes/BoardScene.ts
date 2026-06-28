import Phaser from "phaser";
import {
  GAME_W,
  GAME_H,
  BOARD_COLS,
  BOARD_ROWS,
  CELL,
  BOARD_PX,
  BOARD_LEFT,
  BOARD_TOP,
  cellCenter,
} from "../game/layout";
import { UI, SCHOOL_STYLES, RARITY_COLOR, RARITY_TEXT } from "../core/theme";
import { panel, label, makeButton } from "../ui/widgets";
import { tileKey, TILE_TEX } from "../ui/tiles";
import { buzz } from "../ui/haptics";
import { Store } from "../game/store";
import { drawBossPortrait } from "../ui/bossArt";
import { drawCustomer, CustomerHandle } from "../ui/customerArt";
import { sfx, announce, comboWord } from "../ui/sound";
import { ICON, potionIconKey } from "../ui/icons";
import { SaveSystem } from "../systems/SaveSystem";
import { startTutorialGuide } from "../ui/tutorialGuide";
import { JourneyNarrator } from "../systems/JourneyNarrator";
import { showPauseMenu } from "../ui/pauseMenu";
import { BoardEngine, ResolveStep } from "../engine/BoardEngine";
import { ScoreEngine } from "../engine/ScoreEngine";
import { RunManager, OrderConfig } from "../systems/RunManager";
import { recordStep } from "../systems/RunStats";
import { Settings } from "../systems/Settings";
import { RunState, BossAttack } from "../core/contracts";
import { Pos, School, SpecialType } from "../core/types";
import { POTIONS_BY_ID } from "../data/potions";
import { PuzzleGoal, allGoalsMet, GoalKind } from "../core/goals";
import { ObstacleLayer } from "../engine/ObstacleLayer";
import { computeStars } from "../systems/LevelGoals";
import { PlayerProfile } from "../systems/PlayerProfile";
import { SPELLS_BY_ID, SPELL_GAUGE_MAX } from "../data/spells";
import { FAMILIARS_BY_ID, FAMILIAR_METER_MAX } from "../data/familiars";
import { COOKIES_BY_ID } from "../data/cookies";
import { obstacleKey } from "../ui/obstacleArt";
import { NARRATIVE } from "../data/narrative";
import { Lives } from "../systems/Lives";
import { TreasureVault } from "../systems/TreasureVault";
import { CHEST_TIERS } from "../data/chests";

const TILE_SCALE = (CELL - 8) / TILE_TEX;

// Animation timings (ms). Deliberately unhurried so matches are readable.
const T = {
  swap: 170,
  snap: 170,
  clear: 300,
  afterClear: 360,
  settle: 320,
  spawn: 380,
};

// Per-chapter accent used for vignette / frame glow / combo flavour.
const CHAPTER_TINTS = [
  0x9a5cff, 0x49b6ff, 0xffd35e, 0xff5a4d, 0x6ee07a, 0xb479ff, 0xff7ad1, 0xff8a3c,
];

export class BoardScene extends Phaser.Scene {
  private rm!: RunManager;
  private run!: RunState;
  private order!: OrderConfig;
  private engine!: BoardEngine;
  private scorer!: ScoreEngine;

  private sprites = new Map<number, Phaser.GameObjects.Image>();
  private stirNo = 0;
  private stirsLeft = 0;
  private brewed = 0;
  private brewMeter = 0;
  private stirScore = 0;
  private maxCascadeThisStir = 0;
  private busy = false;
  private accent = 0x9a5cff;

  private downPos: Pos | null = null;
  private downXY = { x: 0, y: 0 };
  private selected: Pos | null = null;
  private highlight!: Phaser.GameObjects.Graphics;
  private customer?: CustomerHandle;
  private paused = false;

  // HUD refs
  private quotaBar!: Phaser.GameObjects.Graphics;
  private brewedText!: Phaser.GameObjects.Text;
  private stirsText!: Phaser.GameObjects.Text;
  private coinText!: Phaser.GameObjects.Text;
  private meterBar!: Phaser.GameObjects.Graphics;
  private potionRow!: Phaser.GameObjects.Container;
  private sugarVal!: Phaser.GameObjects.Text;
  private multVal!: Phaser.GameObjects.Text;
  private scoreVal!: Phaser.GameObjects.Text;

  // HP P&S-style puzzle layer
  private goals: PuzzleGoal[] = [];
  private obstacles!: ObstacleLayer;
  private obstacleSprites = new Map<string, Phaser.GameObjects.Image>();
  private goalTexts: Phaser.GameObjects.Text[] = [];
  private spellGauge = 0;
  private familiarMeter = 0;
  private spellGaugeBar!: Phaser.GameObjects.Graphics;
  private familiarMeterBar!: Phaser.GameObjects.Graphics;
  private castingSpell: string | null = null;
  private castingFamiliar = false;
  private orderAttempts = 0;
  private spellBtns: Phaser.GameObjects.Container[] = [];
  private fogActive = false;
  private fogHidden = new Set<string>();
  private fogOverlays = new Map<string, Phaser.GameObjects.Graphics>();
  private hintGfx!: Phaser.GameObjects.Graphics;
  private idleStirTimer?: Phaser.Time.TimerEvent;

  constructor() {
    super("Board");
  }

  private get fx(): number {
    return Math.min(this.run.chapter, 8);
  }

  create() {
    this.rm = Store.run!;
    this.run = this.rm.run;
    this.order = this.rm.current;
    this.stirNo = 0;
    this.stirsLeft = this.order.stirs;
    this.brewed = 0;
    this.brewMeter = 0;
    this.stirScore = 0;
    this.busy = false;
    this.sprites.clear();
    this.selected = null;
    this.customer = undefined;
    this.accent = CHAPTER_TINTS[(this.run.chapter - 1) % CHAPTER_TINTS.length];

    this.engine = new BoardEngine(
      BOARD_ROWS,
      BOARD_COLS,
      this.run.rng,
      this.run.reagentWeights,
      this.order.hex.disabledSchool,
    );
    this.goals = this.order.goals.map((g) => ({ ...g }));
    this.obstacles = new ObstacleLayer(BOARD_ROWS, BOARD_COLS);
    this.obstacles.seed(
      this.goals.filter((g) => g.kind !== "brew").map((g) => g.kind),
      this.run.rng,
    );
    this.engine.setBlockedCells(this.obstacles.blockedPositions());
    this.seedGoalPieces();
    this.applyWinStreakBoosts();
    this.applyPreMatchBoosts();
    this.initFog();
    this.spellGauge = 0;
    this.familiarMeter = 0;
    this.orderAttempts = 1;
    if (this.order.hex.frozenCorners) {
      this.engine.setFrozen([
        { row: 0, col: 0 },
        { row: 0, col: BOARD_COLS - 1 },
        { row: BOARD_ROWS - 1, col: 0 },
        { row: BOARD_ROWS - 1, col: BOARD_COLS - 1 },
      ]);
    }
    this.scorer = new ScoreEngine(this.run, this.rm.charms);
    this.rm.charms.emit("onOrderStart");

    this.buildBackground();
    this.buildHUD();
    this.buildPuzzleHUD();
    this.renderObstacles();
    this.spawnInitialSprites();
    this.buildPotionRow();

    this.input.on("pointerdown", this.onPointerDown, this);
    this.input.on("pointerup", this.onPointerUp, this);

    this.hintGfx = this.add.graphics().setDepth(7);
    this.resetIdleHint();

    this.updateHUD();
    if (this.order.isBoss && this.order.boss) this.playBossIntro();
    else if (this.rm.selectedNode?.type === "elite") void JourneyNarrator.tryBeat(this, "elite_battle");
    else this.maybeShowTutorial();
  }

  shutdown() {
    this.input.off("pointerdown", this.onPointerDown, this);
    this.input.off("pointerup", this.onPointerUp, this);
    this.idleStirTimer?.remove(false);
    this.idleStirTimer = undefined;
  }

  // ---- build ---------------------------------------------------------------

  private buildBackground() {
    const g = this.add.graphics();
    g.fillGradientStyle(0x160d28, 0x160d28, 0x090514, 0x120a20, 1);
    g.fillRect(0, 0, GAME_W, GAME_H);

    // chapter-tinted vignette glow behind the board
    const glow = this.add.graphics();
    glow.fillStyle(this.accent, 0.1 + this.fx * 0.015);
    glow.fillCircle(GAME_W / 2, BOARD_TOP + BOARD_PX / 2, BOARD_PX * 0.75);

    panel(this, BOARD_LEFT - 12, BOARD_TOP - 12, BOARD_PX + 24, BOARD_PX + 24, 0x120a22, 20);
    const frame = this.add.graphics();
    frame.lineStyle(3, this.accent, 0.5);
    frame.strokeRoundedRect(BOARD_LEFT - 12, BOARD_TOP - 12, BOARD_PX + 24, BOARD_PX + 24, 20);

    const cb = this.add.graphics();
    for (let r = 0; r < BOARD_ROWS; r++)
      for (let c = 0; c < BOARD_COLS; c++) {
        if ((r + c) % 2 === 0) {
          cb.fillStyle(0xffffff, 0.03);
          cb.fillRoundedRect(BOARD_LEFT + c * CELL + 3, BOARD_TOP + r * CELL + 3, CELL - 6, CELL - 6, 10);
        }
      }

    this.highlight = this.add.graphics().setDepth(8);
  }

  private buildHUD() {
    label(this, GAME_W / 2, 32, this.order.label, 28, this.order.isBoss ? UI.bad : UI.ink).setDepth(20);
    if (this.order.isBoss && this.order.boss) {
      label(this, GAME_W / 2, 58, this.order.boss.hex, 14, UI.inkDim)
        .setWordWrapWidth(560)
        .setDepth(20);
      drawBossPortrait(this, this.order.boss.id, 52, 40, 34).setDepth(20);
    } else {
      this.spawnCustomer();
    }

    // Quota progress
    panel(this, 40, 76, GAME_W - 80, 58);
    this.quotaBar = this.add.graphics().setDepth(11);
    this.brewedText = label(this, GAME_W / 2, 105, "", 22, UI.ink).setDepth(12);

    // Stat chips
    const chip = (x: number, txt: string, color: string) => {
      panel(this, x, 150, 200, 54, UI.bgPanel, 14);
      return label(this, x + 100, 177, txt, 23, color).setDepth(12);
    };
    this.stirsText = chip(40, "", UI.accentText);
    this.coinText = chip(GAME_W - 240, "", UI.gold);
    this.add.image(GAME_W - 240 + 30, 177, ICON.coin).setScale(0.5).setDepth(12);

    // Charm row (compact) - each chip is bordered + dotted by rarity
    label(this, 40, 222, NARRATIVE.charms, 12, UI.inkFaint, 0).setDepth(20);
    this.run.charms.forEach((c, i) => {
      const x = 44 + i * 132;
      const rc = RARITY_COLOR[c.def.rarity] ?? UI.stroke;
      const g = this.add.graphics().setDepth(11);
      g.fillStyle(UI.bgPanelLight, 1);
      g.fillRoundedRect(x, 236, 124, 56, 10);
      g.lineStyle(2, rc, 1);
      g.strokeRoundedRect(x, 236, 124, 56, 10);
      g.fillStyle(rc, 1);
      g.fillCircle(x + 12, 248, 5);
      label(this, x + 62, 266, c.def.name, 13, UI.ink).setWordWrapWidth(116).setDepth(12);
    });

    this.buildScoreRack();

    label(this, GAME_W - 30, BOARD_TOP - 28, NARRATIVE.surgeMeter, 12, UI.gold).setDepth(20);
    this.meterBar = this.add.graphics().setDepth(11);

    makeButton(this, 44, 56, "II", () => this.openPause(), {
      width: 52, height: 52, fontSize: 22, fill: 0x3a2b55,
    }).setDepth(25);
  }

  private openPause() {
    if (this.paused) return;
    this.paused = true;
    const wasBusy = this.busy;
    this.busy = true;
    showPauseMenu(
      this,
      () => {
        this.paused = false;
        this.busy = wasBusy;
      },
      () => {
        this.paused = false;
        this.busy = false;
        Store.endRun(false, { abandoned: true });
        this.scene.start("Menu");
      },
    );
  }

  /** A trapped spirit watches the seal in this chamber. */
  private spawnCustomer() {
    const idStr = this.rm.selectedNode?.id ?? `c${this.run.chapter}`;
    let seed = this.run.chapter * 1000 + this.order.orderInChapter * 37;
    for (let i = 0; i < idStr.length; i++) seed += idStr.charCodeAt(i) * (i + 1);

    const targetX = 60;
    const targetY = 52;
    this.customer = drawCustomer(this, seed, targetX, targetY, 42);
    this.customer.container.setDepth(20);
    this.customer.container.x = -90;
    this.tweens.add({ targets: this.customer.container, x: targetX, duration: 520, ease: "Back.out" });

    const ticket = this.order.isBoss
      ? NARRATIVE.bossSpirit
      : this.order.orderInChapter === 1
        ? NARRATIVE.eliteSpirit
        : NARRATIVE.spiritWaiting;
    const t = label(this, targetX + 56, 86, ticket, 12, UI.inkFaint, 0).setDepth(20).setAlpha(0);
    this.tweens.add({ targets: t, alpha: 1, duration: 300, delay: 420 });
  }

  private buildScoreRack() {
    const y = 312;
    const h = 64;
    panel(this, BOARD_LEFT - 12, y, BOARD_PX + 24, h, 0x1c1233, 14);
    const cy = y + h / 2 + 8;
    const cap = (x: number, t: string, col: string) =>
      label(this, x, y + 14, t, 11, col, 0.5).setDepth(13);

    cap(150, "SUGAR", "#7fcbff");
    this.sugarVal = label(this, 150, cy, "0", 30, "#7fcbff").setDepth(13);
    this.sugarVal.setData("val", 0);

    label(this, 268, cy, "x", 26, UI.inkDim).setDepth(13);

    cap(370, "MULT", "#ff9a7a");
    this.multVal = label(this, 370, cy, "1.0", 30, "#ff9a7a").setDepth(13);
    this.multVal.setData("val", 1);

    label(this, 488, cy, "=", 26, UI.inkDim).setDepth(13);

    cap(590, NARRATIVE.sealPower.toUpperCase(), UI.gold);
    this.scoreVal = label(this, 590, cy, "0", 28, UI.gold).setDepth(13);
    this.scoreVal.setData("val", 0);
  }

  private resetRack() {
    this.stirScore = 0;
    this.setRack(this.sugarVal, 0, (n) => `${Math.round(n)}`);
    this.setRack(this.multVal, 1, (n) => n.toFixed(1));
    this.setRack(this.scoreVal, 0, (n) => `${Math.round(n)}`);
  }

  private setRack(t: Phaser.GameObjects.Text, v: number, fmt: (n: number) => string) {
    t.setData("val", v);
    t.setText(fmt(v));
  }

  private countTo(t: Phaser.GameObjects.Text, to: number, fmt: (n: number) => string, dur = 280) {
    const from = (t.getData("val") as number) ?? 0;
    this.tweens.addCounter({
      from,
      to,
      duration: dur,
      ease: "Cubic.out",
      onUpdate: (tw) => {
        const v = tw.getValue() as number;
        t.setData("val", v);
        t.setText(fmt(v));
      },
    });
    this.tweens.add({ targets: t, scale: 1.25, duration: 110, yoyo: true });
  }

  private spawnInitialSprites() {
    const snap = this.engine.snapshot();
    snap.forEach((cell, i) => {
      const row = Math.floor(i / BOARD_COLS);
      const col = i % BOARD_COLS;
      const { x, y } = cellCenter(row, col);
      const img = this.add
        .image(x, -CELL, tileKey(cell.school, cell.special))
        .setScale(TILE_SCALE)
        .setDepth(6);
      img.setData("school", cell.school);
      img.setData("special", cell.special);
      if (this.engine.isFrozen(row, col)) img.setTint(0x7fbfff);
      this.sprites.set(cell.id, img);
      this.tweens.add({ targets: img, y, duration: T.spawn, delay: (row + col) * 14, ease: "Cubic.out" });
    });
  }

  private buildPotionRow() {
    this.potionRow = this.add.container(0, GAME_H - 70).setDepth(20);
    this.refreshPotionRow();
  }

  private refreshPotionRow() {
    this.potionRow.removeAll(true);
    label(this, 40, GAME_H - 110, "POTIONS  -  tap to use", 13, UI.inkFaint, 0).setDepth(20);
    if (this.run.potions.length === 0) {
      this.potionRow.add(label(this, 50, GAME_H - 70, "(none - buy some in the shop)", 15, UI.inkFaint, 0));
      return;
    }
    this.run.potions.forEach((pid, i) => {
      const def = POTIONS_BY_ID[pid];
      if (!def) return;
      const x = 40 + i * 222;
      const rc = RARITY_COLOR[def.rarity] ?? UI.accent;
      const bg = this.add.rectangle(x + 105, -2, 210, 64, UI.bgPanelLight);
      bg.setStrokeStyle(2, rc);
      bg.setInteractive({ useHandCursor: true });
      bg.on("pointerover", () => bg.setFillStyle(0x33214f));
      bg.on("pointerout", () => bg.setFillStyle(UI.bgPanelLight));
      bg.on("pointerup", () => this.usePotion(i));
      this.potionRow.add(bg);
      // themed potion icon + rarity + name + USE pill
      const iconKey = potionIconKey(pid);
      if (this.textures.exists(iconKey)) {
        this.potionRow.add(this.add.image(x + 32, -2, iconKey).setScale(0.62));
      }
      this.potionRow.add(label(this, x + 64, -18, def.rarity.toUpperCase(), 10, RARITY_TEXT[def.rarity], 0));
      this.potionRow.add(label(this, x + 122, 0, def.name, 15, UI.ink).setWordWrapWidth(120));
      this.potionRow.add(label(this, x + 186, -18, "USE", 12, UI.good, 0.5));
    });
  }

  // ---- input ---------------------------------------------------------------

  private posFromXY(x: number, y: number): Pos | null {
    if (x < BOARD_LEFT || x >= BOARD_LEFT + BOARD_PX) return null;
    if (y < BOARD_TOP || y >= BOARD_TOP + BOARD_PX) return null;
    return {
      row: Math.floor((y - BOARD_TOP) / CELL),
      col: Math.floor((x - BOARD_LEFT) / CELL),
    };
  }

  private onPointerDown(p: Phaser.Input.Pointer) {
    if (this.busy) return;
    this.hintGfx?.clear();
    this.idleStirTimer?.remove(false);
    this.downPos = this.posFromXY(p.x, p.y);
    this.downXY = { x: p.x, y: p.y };
  }

  private onPointerUp(p: Phaser.Input.Pointer) {
    if (this.busy || !this.downPos) {
      this.downPos = null;
      return;
    }
    const tapPos = this.posFromXY(p.x, p.y);
    if (this.castingSpell && tapPos) {
      void this.castSpellAt(tapPos);
      this.downPos = null;
      return;
    }
    if (this.castingFamiliar && tapPos) {
      void this.castFamiliarAt(tapPos);
      this.downPos = null;
      return;
    }
    const dx = p.x - this.downXY.x;
    const dy = p.y - this.downXY.y;
    const dist = Math.hypot(dx, dy);
    const from = this.downPos;
    this.downPos = null;

    if (dist > CELL * 0.4) {
      let target: Pos;
      if (Math.abs(dx) > Math.abs(dy)) target = { row: from.row, col: from.col + (dx > 0 ? 1 : -1) };
      else target = { row: from.row + (dy > 0 ? 1 : -1), col: from.col };
      this.clearSelection();
      this.attemptSwap(from, target);
    } else {
      if (this.selected && this.adjacent(this.selected, from)) {
        const a = this.selected;
        this.clearSelection();
        this.attemptSwap(a, from);
      } else if (this.selected && this.samePos(this.selected, from)) {
        this.clearSelection();
      } else {
        this.selected = from;
        this.drawHighlight(from);
      }
    }
  }

  private adjacent(a: Pos, b: Pos) {
    return Math.abs(a.row - b.row) + Math.abs(a.col - b.col) === 1;
  }
  private samePos(a: Pos, b: Pos) {
    return a.row === b.row && a.col === b.col;
  }
  private clearSelection() {
    this.selected = null;
    this.highlight.clear();
  }
  private drawHighlight(pos: Pos) {
    const { x, y } = cellCenter(pos.row, pos.col);
    this.highlight.clear();
    this.highlight.lineStyle(4, 0xffffff, 0.9);
    this.highlight.strokeRoundedRect(x - CELL / 2 + 3, y - CELL / 2 + 3, CELL - 6, CELL - 6, 10);
  }

  // ---- swap & resolution ---------------------------------------------------

  private inBounds(p: Pos) {
    return p.row >= 0 && p.row < BOARD_ROWS && p.col >= 0 && p.col < BOARD_COLS;
  }

  private async attemptSwap(a: Pos, b: Pos) {
    if (!this.inBounds(a) || !this.inBounds(b)) return;
    if (this.busy || this.stirsLeft <= 0) return;

    const ta = this.engine.tileAt(a.row, a.col);
    const tb = this.engine.tileAt(b.row, b.col);
    if (!ta || !tb) return;

    if (this.engine.isFrozen(a.row, a.col) || this.engine.isFrozen(b.row, b.col)) {
      buzz("warning");
      this.shakeSprite(ta.id);
      this.shakeSprite(tb.id);
      return;
    }

    this.busy = true;
    const result = this.engine.applySwap(a, b, this.stirNo + 1);

    const sa = this.sprites.get(ta.id);
    const sb = this.sprites.get(tb.id);
    const ca = cellCenter(a.row, a.col);
    const cb = cellCenter(b.row, b.col);
    if (sa && sb) {
      this.tweens.add({ targets: sa, x: cb.x, y: cb.y, duration: T.swap, ease: "Quad.out" });
      this.tweens.add({ targets: sb, x: ca.x, y: ca.y, duration: T.swap, ease: "Quad.out" });
    }
    sfx("swap");
    await this.wait(T.swap + 20);

    if (!result.legal) {
      if (sa && sb) {
        this.tweens.add({ targets: sa, x: ca.x, y: ca.y, duration: T.snap });
        this.tweens.add({ targets: sb, x: cb.x, y: cb.y, duration: T.snap });
      }
      buzz("warning");
      sfx("invalid");
      await this.wait(T.snap + 20);
      this.busy = false;
      return;
    }

    this.stirNo += 1;
    this.stirsLeft -= 1;
    this.maxCascadeThisStir = 0;
    Store.stats.stirsTaken += 1;
    this.scorer.beginStir();
    this.resetRack();
    buzz("light");

    for (const step of result.steps) {
      await this.playStep(step);
      if (this.checkGoalsComplete()) break;
    }
    Store.stats.biggestBrew = Math.max(Store.stats.biggestBrew, this.stirScore);

    // Level-wise stir gain: a long enough rally rewards a free Surge Stir.
    if (this.maxCascadeThisStir >= this.comboStirThreshold()) {
      this.run.pendingStirs += 1;
    }

    if (this.run.pendingStirs > 0) {
      this.stirsLeft += this.run.pendingStirs;
      Store.stats.surgeStirs += this.run.pendingStirs;
      this.toast(`+${this.run.pendingStirs} Surge Stir!`, UI.good);
      this.run.pendingStirs = 0;
    }

    const mutated = this.engine.mutateIdle(this.stirNo, this.run.mutationStirs);
    if (mutated.length) this.applyMutations();

    this.updateHUD();

    // Boss sabotage: periodic active attacks
    if (
      !this.checkGoalsComplete() &&
      this.order.isBoss &&
      this.order.boss?.attack &&
      this.stirNo % this.order.boss.attack.every === 0
    ) {
      await this.bossAttack(this.order.boss.attack);
      this.updateHUD();
    }

    this.postStirPuzzleTick();

    if (this.checkGoalsComplete()) {
      await this.win();
      return;
    }
    if (this.stirsLeft <= 0) {
      await this.lose();
      return;
    }
    if (!this.engine.hasMove()) {
      this.engine.scrambleBoard();
      this.reconcileFull();
      this.toast("No moves — the cauldron reshuffles!", UI.inkDim);
      await this.wait(400);
    }

    this.resetIdleHint();
    this.busy = false;
  }

  /** Candy Crush–style idle hint after 8s without a move. */
  private resetIdleHint() {
    this.idleStirTimer?.remove(false);
    this.hintGfx?.clear();
    if (this.busy || this.paused) return;
    this.idleStirTimer = this.time.delayedCall(8000, () => this.showMoveHint());
  }

  private showMoveHint() {
    if (this.busy || this.paused) return;
    const hint = this.engine.getHintSwap();
    if (!hint) return;
    this.hintGfx.clear();
    for (const p of hint) {
      const c = cellCenter(p.row, p.col);
      this.hintGfx.lineStyle(3, 0xffffff, 0.9);
      this.hintGfx.strokeCircle(c.x, c.y, CELL * 0.36);
      this.hintGfx.fillStyle(0xffffff, 0.12);
      this.hintGfx.fillCircle(c.x, c.y, CELL * 0.36);
    }
    this.time.delayedCall(2800, () => this.hintGfx?.clear());
  }

  private async playStep(step: ResolveStep) {
    for (const cell of step.cleared) {
      const img = this.sprites.get(cell.id);
      if (!img) continue;
      this.sprites.delete(cell.id);
      if (cell.bySpecial) this.specialBurst(img.x, img.y, cell.special, cell.school);
      else this.popBurst(img.x, img.y, cell.school);
      this.tweens.add({
        targets: img,
        scale: 0,
        alpha: 0,
        angle: 180,
        duration: T.clear,
        ease: "Back.in",
        onComplete: () => img.destroy(),
      });
    }
    buzz(step.triggered > 0 ? "heavy" : "light");
    if (step.triggered > 0) {
      sfx("special");
      this.shakeCam(160, 0.003 + this.fx * 0.0012);
    } else if (step.cascadeStep > 0) {
      sfx("cascade", step.cascadeStep);
    } else {
      sfx("match", step.cascadeStep);
      sfx("potionPop", step.cleared.length);
    }

    const sc = this.scorer.scoreStep(step);
    this.brewed += sc.score;
    this.stirScore += sc.score;
    this.syncBrewGoal();
    recordStep(Store.stats, this.run.chapter, step, sc);

    for (const cell of step.cleared) {
      const kinds = this.obstacles.damageAdjacent(cell.row, cell.col);
      for (const k of kinds) this.bumpGoalFromObstacle(k);
      this.revealFogAround(cell.row, cell.col);
      if (cell.special === "rune") this.spellGauge = Math.min(SPELL_GAUGE_MAX, this.spellGauge + 15);
      if (cell.school === School.Star && cell.special === "none") {
        this.spellGauge = Math.min(SPELL_GAUGE_MAX, this.spellGauge + 2);
      }
    }
    const meterBefore = this.familiarMeter;
    for (const _cr of step.created) {
      this.familiarMeter = Math.min(FAMILIAR_METER_MAX, this.familiarMeter + 25);
      this.spellGauge = Math.min(SPELL_GAUGE_MAX, this.spellGauge + 5);
    }
    if (step.triggered > 0) {
      this.familiarMeter = Math.min(FAMILIAR_METER_MAX, this.familiarMeter + 15 * step.triggered);
    }
    if (meterBefore < FAMILIAR_METER_MAX && this.familiarMeter >= FAMILIAR_METER_MAX) {
      this.familiarMeter = 0;
      this.spawnCookieBooster();
    }

    // rack-up: count Sugar, Mult, and brewed-this-stir
    this.countTo(this.sugarVal, sc.sugar, (n) => `${Math.round(n)}`);
    this.countTo(this.multVal, sc.mult, (n) => n.toFixed(1));
    this.countTo(this.scoreVal, this.stirScore, (n) => `${Math.round(n)}`);

    const center = step.cleared.length
      ? this.avgPos(step.cleared)
      : { x: GAME_W / 2, y: BOARD_TOP + BOARD_PX / 2 };
    this.scorePopup(center.x, center.y, sc.score);

    this.maxCascadeThisStir = Math.max(this.maxCascadeThisStir, step.cascadeStep);
    if (step.cascadeStep >= 2) this.comboText(step.cascadeStep);
    if (sc.score >= this.order.quota * 0.5) {
      this.flash(this.accent);
      this.shakeCam(220, 0.004 + this.fx * 0.0015);
    }

    if (step.cascadeStep > 0) {
      this.brewMeter += 1;
      if (this.brewMeter >= this.run.brewMeterMax) {
        this.brewMeter = 0;
        this.run.pendingStirs += 1;
      }
    }

    this.updateHUD();
    await this.wait(T.afterClear);
    this.reconcile(step.grid);
    await this.wait(T.settle);
  }

  private avgPos(cells: { row: number; col: number }[]) {
    let x = 0;
    let y = 0;
    for (const c of cells) {
      const p = cellCenter(c.row, c.col);
      x += p.x;
      y += p.y;
    }
    return { x: x / cells.length, y: y / cells.length };
  }

  private reconcile(grid: { id: number; school: School; special: SpecialType }[]) {
    const newPerCol: number[] = new Array(BOARD_COLS).fill(0);
    grid.forEach((cell, i) => {
      const row = Math.floor(i / BOARD_COLS);
      const col = i % BOARD_COLS;
      const { x, y } = cellCenter(row, col);
      let img = this.sprites.get(cell.id);
      if (!img) {
        newPerCol[col] += 1;
        const startY = BOARD_TOP - newPerCol[col] * CELL - CELL / 2;
        img = this.add
          .image(x, startY, tileKey(cell.school, cell.special))
          .setScale(TILE_SCALE)
          .setDepth(6);
        img.setData("school", cell.school);
        img.setData("special", cell.special);
        this.sprites.set(cell.id, img);
      } else if (
        img.getData("school") !== cell.school ||
        img.getData("special") !== cell.special
      ) {
        img.setTexture(tileKey(cell.school, cell.special));
        img.setData("school", cell.school);
        img.setData("special", cell.special);
      }
      if (this.engine.isFrozen(row, col)) img.setTint(0x7fbfff);
      else img.clearTint();
      this.tweens.add({ targets: img, x, y, duration: T.settle, ease: "Bounce.out" });
    });
  }

  private reconcileFull() {
    this.reconcile(this.engine.snapshot());
  }

  private applyMutations() {
    const snap = this.engine.snapshot();
    snap.forEach((cell) => {
      const img = this.sprites.get(cell.id);
      if (!img) return;
      if (img.getData("school") !== cell.school) {
        img.setData("school", cell.school);
        img.setTexture(tileKey(cell.school, cell.special));
        this.tweens.add({ targets: img, scale: TILE_SCALE * 1.18, duration: 150, yoyo: true });
      }
    });
  }

  // ---- HP P&S-style puzzle mechanics ---------------------------------------

  private buildPuzzleHUD() {
    const gy = BOARD_TOP + BOARD_PX + 18;
    label(this, 52, gy, "GOALS", 12, UI.inkFaint).setDepth(20);
    this.goalTexts = this.goals.map((_, i) =>
      label(this, 52, gy + 22 + i * 22, "", 14, UI.ink).setDepth(20),
    );
    this.updateGoalHUD();

    label(this, 52, gy + 22 + this.goals.length * 22 + 8, "SPELL", 11, UI.inkFaint).setDepth(20);
    this.spellGaugeBar = this.add.graphics().setDepth(20);
    label(this, 400, gy + 22 + this.goals.length * 22 + 8, "COOKIE SKILL", 11, UI.inkFaint).setDepth(20);
    this.familiarMeterBar = this.add.graphics().setDepth(20);

    const spellY = GAME_H - 118;
    (Store.meta.equippedSpells ?? []).slice(0, 2).forEach((id, i) => {
      const def = SPELLS_BY_ID[id];
      if (!def) return;
      const btn = makeButton(this, 120 + i * 200, spellY, def.name.slice(0, 10), () => {
        if (this.spellGauge < SPELL_GAUGE_MAX) {
          this.toast("Charge spell gauge with runes!", UI.inkDim);
          return;
        }
        this.castingSpell = id;
        this.castingFamiliar = false;
        this.toast(`Tap board: ${def.name}`, UI.accentText);
      }, { width: 180, height: 46, fontSize: 15, fill: 0x4a3170 });
      btn.setDepth(25);
      this.spellBtns.push(btn);
    });

    const famId = Store.meta.equippedFamiliarId;
    const fam = FAMILIARS_BY_ID[famId];
    if (fam && PlayerProfile.familiarTier(Store.meta, famId) > 0) {
      makeButton(this, GAME_W / 2, spellY, fam.name.slice(0, 12), () => {
        if (this.familiarMeter < FAMILIAR_METER_MAX) {
          this.toast("Create power-ups to charge familiar!", UI.inkDim);
          return;
        }
        this.castingFamiliar = true;
        this.castingSpell = null;
        this.toast(`Tap board: ${fam.name}`, UI.gold);
      }, { width: 200, height: 46, fontSize: 15, fill: 0x2c9a6a }).setDepth(25);
    }
    this.updateSpellFamiliarHUD();
  }

  private seedGoalPieces() {
    for (const g of this.goals) {
      if (g.kind === "medallions") {
        for (let i = 0; i < g.target; i++) this.engine.placeGoalPiece("medallion", 0);
      }
      if (g.kind === "phials") {
        for (let i = 0; i < g.target; i++) this.engine.placeGoalPiece("phial", 0);
      }
    }
    for (let i = 0; i < 4; i++) this.engine.placeGoalPiece("rune", 0);
  }

  private applyWinStreakBoosts() {
    const streak = Store.meta.winStreak;
    const famId = Store.meta.equippedFamiliarId;
    const tier = PlayerProfile.familiarTier(Store.meta, famId);
    if (streak >= 2) {
      for (let i = 0; i < Math.min(2, streak); i++) this.engine.placeGoalPiece("rune", 0);
    }
    if (streak >= 3 && famId === "moon_owl") this.engine.placeGoalPiece("bomb", 0);
    if (streak >= 4 && famId === "ember_phoenix") this.engine.placeGoalPiece("vialH", 0);
    if (tier >= 3 && streak >= 2) this.stirsLeft += 1;
  }

  private applyPreMatchBoosts() {
    const boosts = Store.meta.selectedBoosts ?? [];
    const inv = { ...Store.meta.boostInventory };
    const used: string[] = [];
    for (const id of boosts) {
      if ((inv[id] ?? 0) <= 0) continue;
      used.push(id);
      inv[id] -= 1;
      switch (id) {
        case "extra_stir":
          this.stirsLeft += 3;
          break;
        case "rune_seed":
          for (let i = 0; i < 6; i++) this.engine.placeGoalPiece("rune", 0);
          break;
        case "vial_seed":
          this.engine.placeGoalPiece("vialH", 0);
          this.engine.placeGoalPiece("vialV", 0);
          break;
        case "lucky_star":
          this.engine.placeGoalPiece("bomb", 0);
          break;
      }
    }
    if (used.length) {
      Store.meta = { ...Store.meta, boostInventory: inv };
      SaveSystem.save(Store.meta);
      this.toast(`Boosts active: ${used.join(", ")}`, UI.gold);
    }
  }

  private initFog() {
    if (!this.order.hex.fog) return;
    this.fogActive = true;
    for (let r = 0; r < BOARD_ROWS; r++) {
      for (let c = 0; c < BOARD_COLS; c++) {
        this.fogHidden.add(`${r}_${c}`);
      }
    }
    this.syncFogOverlays();
  }

  private revealFogAround(row: number, col: number) {
    if (!this.fogActive) return;
    const cells = [
      { row, col },
      { row: row - 1, col },
      { row: row + 1, col },
      { row, col: col - 1 },
      { row, col: col + 1 },
    ];
    for (const p of cells) {
      if (p.row < 0 || p.row >= BOARD_ROWS || p.col < 0 || p.col >= BOARD_COLS) continue;
      this.fogHidden.delete(`${p.row}_${p.col}`);
    }
    this.syncFogOverlays();
  }

  private syncFogOverlays() {
    this.fogOverlays.forEach((g) => g.destroy());
    this.fogOverlays.clear();
    if (!this.fogActive) return;
    for (const key of this.fogHidden) {
      const [rs, cs] = key.split("_");
      const r = Number(rs);
      const c = Number(cs);
      const { x, y } = cellCenter(r, c);
      const g = this.add.graphics().setDepth(10);
      g.fillStyle(0x1a1030, 0.75);
      g.fillRoundedRect(x - CELL / 2 + 4, y - CELL / 2 + 4, CELL - 8, CELL - 8, 10);
      g.lineStyle(2, 0x6a5a9a, 0.5);
      g.strokeRoundedRect(x - CELL / 2 + 4, y - CELL / 2 + 4, CELL - 8, CELL - 8, 10);
      this.fogOverlays.set(key, g);
    }
  }

  private spawnCookieBooster() {
    const cookie = COOKIES_BY_ID[Store.meta.equippedCookieId] ?? COOKIES_BY_ID.brave;
    const booster = cookie.booster;
    if (this.engine.placeGoalPiece(booster, this.stirNo)) {
      this.toast(`${cookie.name} Booster ready!`, UI.gold);
      sfx("special");
      this.reconcileFull();
    }
  }

  private renderObstacles() {
    this.obstacleSprites.forEach((s) => s.destroy());
    this.obstacleSprites.clear();
    for (const o of this.obstacles.snapshot()) {
      const { x, y } = cellCenter(o.row, o.col);
      const img = this.add
        .image(x, y, obstacleKey(o.kind))
        .setScale((CELL - 10) / 72)
        .setDepth(9);
      this.obstacleSprites.set(`${o.row}_${o.col}`, img);
    }
  }

  private syncBrewGoal() {
    const brew = this.goals.find((g) => g.kind === "brew");
    if (brew) brew.current = this.brewed;
  }

  private bumpGoalFromObstacle(kind: string) {
    if (kind === "crate") this.bumpGoal("crates");
    if (kind === "coinchest") {
      this.bumpGoal("coinChests");
      this.run.coin += 3;
      this.toast("+3 Coin from chest!", UI.gold);
    }
    if (kind === "hoptoad") this.bumpGoal("hoptoads");
  }

  private bumpGoal(kind: GoalKind) {
    const g = this.goals.find((x) => x.kind === kind);
    if (g) g.current = Math.min(g.target, g.current + 1);
    this.updateGoalHUD();
  }

  private updateGoalHUD() {
    this.goals.forEach((g, i) => {
      const t = this.goalTexts[i];
      if (!t) return;
      const done = g.current >= g.target;
      t.setText(`${done ? "✓" : "○"} ${g.label}  (${Math.min(g.current, g.target)}/${g.target})`);
      t.setColor(done ? UI.good : UI.ink);
    });
  }

  private updateSpellFamiliarHUD() {
    const gy = BOARD_TOP + BOARD_PX + 40;
    const row = this.goals.length;
    const spellY = gy + row * 22 + 10;
    this.spellGaugeBar?.clear();
    this.spellGaugeBar?.fillStyle(0x0a0614, 1);
    this.spellGaugeBar?.fillRoundedRect(52, spellY, 300, 14, 6);
    this.spellGaugeBar?.fillStyle(0x9a5cff, 1);
    this.spellGaugeBar?.fillRoundedRect(52, spellY, 300 * (this.spellGauge / SPELL_GAUGE_MAX), 14, 6);
    this.familiarMeterBar?.clear();
    this.familiarMeterBar?.fillStyle(0x0a0614, 1);
    this.familiarMeterBar?.fillRoundedRect(400, spellY, 300, 14, 6);
    this.familiarMeterBar?.fillStyle(0x2c9a6a, 1);
    this.familiarMeterBar?.fillRoundedRect(400, spellY, 300 * (this.familiarMeter / FAMILIAR_METER_MAX), 14, 6);
  }

  private checkGoalsComplete(): boolean {
    this.syncBrewGoal();
    return allGoalsMet(this.goals);
  }

  private postStirPuzzleTick() {
    this.engine.nudgePhials();
    const collected = this.engine.collectBottomGoals();
    if (collected.medallions) {
      const g = this.goals.find((x) => x.kind === "medallions");
      if (g) g.current = Math.min(g.target, g.current + collected.medallions);
    }
    if (collected.phials) {
      const g = this.goals.find((x) => x.kind === "phials");
      if (g) g.current = Math.min(g.target, g.current + collected.phials);
    }
    if (collected.medallions || collected.phials) this.reconcileFull();

    const hopMoves = this.obstacles.tickHoptoads(this.run.rng);
    if (hopMoves.length) this.renderObstacles();

    this.updateGoalHUD();
    this.updateSpellFamiliarHUD();
  }

  private async castSpellAt(pos: Pos) {
    const id = this.castingSpell;
    this.castingSpell = null;
    if (!id || this.busy) return;
    const def = SPELLS_BY_ID[id];
    if (!def || this.spellGauge < SPELL_GAUGE_MAX) return;
    this.busy = true;
    this.spellGauge = 0;
    let steps: ResolveStep[] = [];
    if (def.kind === "row") steps = this.engine.clearRow(pos.row, this.stirNo);
    else if (def.kind === "col") steps = this.engine.clearCol(pos.col, this.stirNo);
    else if (def.kind === "burst") {
      const tier = PlayerProfile.familiarTier(Store.meta, Store.meta.equippedFamiliarId);
      steps = this.engine.clearBurst(pos, tier >= 3 ? 2 : 1, this.stirNo);
    } else steps = this.engine.clearMostCommonSchool(this.stirNo);

    for (const step of steps) await this.playStep(step);
    this.postStirPuzzleTick();
    this.renderObstacles();
    this.reconcileFull();
    this.updateHUD();
    sfx("special");
    if (this.checkGoalsComplete()) {
      await this.win();
      return;
    }
    this.busy = false;
  }

  private async castFamiliarAt(pos: Pos) {
    this.castingFamiliar = false;
    if (this.busy || this.familiarMeter < FAMILIAR_METER_MAX) return;
    const famId = Store.meta.equippedFamiliarId;
    const fam = FAMILIARS_BY_ID[famId];
    const tier = PlayerProfile.familiarTier(Store.meta, famId);
    if (!fam || tier <= 0) return;
    this.busy = true;
    this.familiarMeter = 0;
    let steps: ResolveStep[] = [];
    if (famId === "shadow_cat") {
      this.engine.transmuteSchool(School.Ember, School.Star);
      this.engine.transmuteSchool(School.Tide, School.Star);
      this.reconcileFull();
    } else if (famId === "ember_phoenix" || famId === "viper") {
      steps = famId === "viper"
        ? this.engine.clearCol(pos.col, this.stirNo)
        : this.engine.clearRow(pos.row, this.stirNo);
    } else {
      const radius = fam.blastRadius + Math.floor(tier / 2);
      steps = this.engine.clearBurst(pos, radius, this.stirNo);
    }
    if (this.obstacles.removeAt(pos.row, pos.col) === "hoptoad") this.bumpGoal("hoptoads");
    for (const step of steps) await this.playStep(step);
    this.postStirPuzzleTick();
    this.renderObstacles();
    this.reconcileFull();
    this.updateHUD();
    sfx("win");
    if (this.checkGoalsComplete()) {
      await this.win();
      return;
    }
    this.busy = false;
  }

  // ---- potions -------------------------------------------------------------

  private usePotion(index: number) {
    if (this.busy) return;
    const pid = this.run.potions[index];
    const def = POTIONS_BY_ID[pid];
    if (!def) return;
    this.run.potions.splice(index, 1);
    Store.stats.potionsUsed += 1;
    const msg = def.apply(this.run, this.engine);
    if (this.run.pendingStirs > 0) {
      this.stirsLeft += this.run.pendingStirs;
      this.run.pendingStirs = 0;
    }
    this.reconcileFull();
    this.refreshPotionRow();
    this.updateHUD();
    this.toast(msg, UI.accentText);
    buzz("medium");
    sfx("potion");
  }

  // ---- win / lose ----------------------------------------------------------

  private async win() {
    this.busy = true;
    buzz("success");
    sfx("win");
    this.shakeCam(300, 0.005 + this.fx * 0.0015);
    const stars = computeStars({
      stirsLeft: this.stirsLeft,
      brewed: this.brewed,
      quota: this.order.quota,
      firstTry: this.orderAttempts === 1,
    });
    const profile = PlayerProfile.recordPuzzleWin(Store.meta, stars, this.orderAttempts === 1);
    Store.meta = profile.meta;
    const nodeType = this.rm.selectedNode?.type ?? "battle";
    const goldEarned = TreasureVault.puzzleGoldAmount(Store.meta, stars, nodeType);
    Store.meta = TreasureVault.awardPuzzleGold(Store.meta, stars, nodeType);
    const chestDrop = TreasureVault.tryEnqueueChest(Store.meta, nodeType);
    Store.meta = chestDrop.meta;
    if (profile.packOpened) this.toast("Card pack opened!", UI.gold);
    if (profile.starChest) this.toast("Star chest opened!", UI.gold);
    if (chestDrop.tier) {
      this.toast(`${CHEST_TIERS[chestDrop.tier].name} earned!`, UI.gold);
    }
    if (chestDrop.overflowGold > 0) {
      this.toast(`Vault full — +${chestDrop.overflowGold} gold`, UI.accentText);
    }
    this.toast(`+${goldEarned} gold`, UI.gold);
    this.toast(`${"★".repeat(stars)}  +${15 + stars * 10} XP`, UI.accentText);
    if (this.rm.selectedNode) {
      this.rm.selectedNode.stars = Math.max(this.rm.selectedNode.stars ?? 0, stars);
    }
    if (Store.mode === "endless") {
      Store.meta = {
        ...Store.meta,
        championsTrophies: Store.meta.championsTrophies + 1,
      };
      SaveSystem.save(Store.meta);
    }
    const payout = this.rm.awardPayout(this.stirsLeft);
    Store.lastPayout = payout;
    Store.stats.coinEarned += payout.total;
    Store.stats.ordersCleared += 1;
    if (this.order.isBoss) Store.stats.bossesDefeated += 1;
    this.customer?.cheer();
    this.banner(NARRATIVE.winBanner, UI.good);
    this.updateHUD();
    this.rm.resolveSelected();
    await this.wait(1200);

    // Elite and boss wins go to a relic reward; battles return to the map.
    const type = this.rm.selectedNode?.type;
    if (Store.mode === "special" && type === "boss") {
      Store.meta = {
        ...Store.meta,
        specialEpisodeBest: Math.max(Store.meta.specialEpisodeBest, 5),
      };
      Store.meta = PlayerProfile.addAlbumMoment(Store.meta, "bonus_tower_clear");
      Store.finalWin = true;
      Store.endRun(true);
      this.scene.start("GameOver");
      return;
    }
    if (type === "elite" || type === "boss") {
      this.scene.start("Reward");
    } else {
      this.scene.start("Map");
    }
  }

  private async lose() {
    this.busy = true;
    buzz("warning");
    sfx("lose");
    Store.meta = PlayerProfile.recordPuzzleLoss(Store.meta);
    Store.meta = Lives.spend(Store.meta);
    this.customer?.slump();
    this.banner(Store.meta.lives > 0 ? NARRATIVE.loseBanner : NARRATIVE.loseNoLives, UI.bad);
    Store.finalWin = false;
    if (Store.mode === "special") {
      Store.endRun(false);
      await this.wait(1400);
      this.scene.start("Menu");
      return;
    }
    Store.endRun(false);
    await this.wait(1400);
    this.scene.start("GameOver");
  }

  // ---- HUD update ----------------------------------------------------------

  private updateHUD() {
    const pct = Phaser.Math.Clamp(this.brewed / this.order.quota, 0, 1);
    this.quotaBar.clear();
    this.quotaBar.fillStyle(0x0a0614, 1);
    this.quotaBar.fillRoundedRect(52, 88, GAME_W - 104, 36, 10);
    this.quotaBar.fillStyle(this.brewed >= this.order.quota ? 0x6ee07a : this.accent, 1);
    this.quotaBar.fillRoundedRect(52, 88, (GAME_W - 104) * pct, 36, 10);
    this.brewedText.setText(NARRATIVE.sealProgress(this.brewed, this.order.quota));
    this.updateGoalHUD();
    this.updateSpellFamiliarHUD();
    this.stirsText.setText(`${NARRATIVE.arcaneMoves} ${this.stirsLeft}`);
    this.coinText.setText(`${this.run.coin} Coin`);

    const mh = BOARD_PX;
    const mx = GAME_W - 26;
    const my = BOARD_TOP;
    this.meterBar.clear();
    this.meterBar.fillStyle(0x0a0614, 1);
    this.meterBar.fillRoundedRect(mx - 8, my, 16, mh, 8);
    const fill = (this.brewMeter / this.run.brewMeterMax) * mh;
    this.meterBar.fillStyle(0xffd35e, 1);
    this.meterBar.fillRoundedRect(mx - 8, my + mh - fill, 16, fill, 8);
  }

  // ---- FX ------------------------------------------------------------------

  private popBurst(x: number, y: number, school: School) {
    const e = this.add.particles(x, y, "spark", {
      speed: { min: 60, max: 200 + this.fx * 20 },
      lifespan: 400,
      scale: { start: 0.9, end: 0 },
      quantity: 5 + this.fx,
      tint: SCHOOL_STYLES[school].glow,
      blendMode: "ADD",
    });
    e.setDepth(15);
    this.time.delayedCall(450, () => e.destroy());
  }

  private specialBurst(x: number, y: number, special: SpecialType, school: School) {
    const color = special === "elixir" ? 0xffffff : SCHOOL_STYLES[school].glow;
    const e = this.add.particles(x, y, "spark", {
      speed: { min: 120, max: 380 + this.fx * 30 },
      lifespan: 550,
      scale: { start: 1.5, end: 0 },
      quantity: 14 + this.fx * 3,
      tint: color,
      blendMode: "ADD",
    });
    e.setDepth(16);
    this.time.delayedCall(600, () => e.destroy());
  }

  private scorePopup(x: number, y: number, score: number) {
    const big = this.add
      .text(x, y, `+${score}`, {
        fontFamily: UI.font,
        fontSize: "32px",
        color: "#ffffff",
        fontStyle: "bold",
      })
      .setOrigin(0.5)
      .setDepth(30)
      .setStroke("#2a1730", 6);
    this.tweens.add({
      targets: big,
      y: "-=80",
      scale: 1.2,
      alpha: 0,
      duration: 1000,
      ease: "Cubic.out",
      onComplete: () => big.destroy(),
    });
  }

  private comboStirThreshold(): number {
    // Bigger rallies are required for a free stir as chapters get tougher.
    return 3 + Math.floor((this.run.chapter - 1) / 3);
  }

  private comboText(cascade: number) {
    const word = comboWord(cascade);
    announce(word);
    const size = Math.min(34 + cascade * 4, 64);
    const t = this.add
      .text(GAME_W / 2, BOARD_TOP - 6, `${word}  x${cascade}`, {
        fontFamily: UI.font,
        fontSize: `${size}px`,
        color: cascade >= 5 ? "#ff9ddd" : "#ffe08a",
        fontStyle: "bold",
      })
      .setOrigin(0.5)
      .setDepth(31)
      .setStroke("#2a1730", 7)
      .setScale(0.3)
      .setAngle(-6 + Math.random() * 12);
    this.tweens.add({ targets: t, scale: 1, duration: 220, ease: "Back.out" });
    this.tweens.add({ targets: t, alpha: 0, delay: 650, duration: 420, onComplete: () => t.destroy() });
  }

  private shakeCam(duration: number, intensity: number) {
    if (!Settings.get("screenShake")) return;
    this.cameras.main.shake(duration, intensity);
  }

  private flash(color: number) {
    this.cameras.main.flash(180, (color >> 16) & 0xff, (color >> 8) & 0xff, color & 0xff, false);
  }

  private toast(msg: string, color: string) {
    const t = this.add
      .text(GAME_W / 2, BOARD_TOP - 46, msg, {
        fontFamily: UI.font,
        fontSize: "24px",
        color,
        fontStyle: "bold",
      })
      .setOrigin(0.5)
      .setDepth(30)
      .setStroke("#190f2b", 6);
    this.tweens.add({ targets: t, y: "-=40", alpha: 0, duration: 1500, ease: "Cubic.out", onComplete: () => t.destroy() });
  }

  private banner(msg: string, color: string) {
    const g = this.add.graphics().setDepth(40);
    g.fillStyle(0x000000, 0.55);
    g.fillRect(0, GAME_H / 2 - 110, GAME_W, 220);
    const t = this.add
      .text(GAME_W / 2, GAME_H / 2, msg, {
        fontFamily: UI.font,
        fontSize: "46px",
        color,
        fontStyle: "bold",
      })
      .setOrigin(0.5)
      .setDepth(41)
      .setStroke("#000000", 8)
      .setScale(0.6);
    this.tweens.add({ targets: t, scale: 1, duration: 350, ease: "Back.out" });
  }

  private shakeSprite(id: number) {
    const img = this.sprites.get(id);
    if (!img) return;
    const x0 = img.x;
    this.tweens.add({ targets: img, x: x0 - 6, duration: 50, yoyo: true, repeat: 3 });
  }

  private wait(ms: number): Promise<void> {
    return new Promise((res) => this.time.delayedCall(ms, () => res()));
  }

  // ---- boss intro + attacks ------------------------------------------------

  /** Cinematic boss reveal. Stays up until the player taps CONTINUE. */
  private playBossIntro(): void {
    const boss = this.order.boss!;
    this.busy = true;
    const dim = this.add.graphics().setDepth(60);
    dim.fillStyle(0x05030c, 0.9);
    dim.fillRect(0, 0, GAME_W, GAME_H);

    const cyMid = GAME_H / 2;
    label(this, GAME_W / 2, cyMid - 320, "A CURSED CUSTOMER ARRIVES", 18, UI.inkDim).setDepth(61);
    const portrait = drawBossPortrait(this, boss.id, -240, cyMid - 150, 120).setDepth(61);
    this.tweens.add({ targets: portrait, x: GAME_W / 2, duration: 540, ease: "Back.out" });

    const name = label(this, GAME_W / 2, cyMid + 30, boss.name, 42, UI.bad)
      .setDepth(61)
      .setStroke("#000000", 7)
      .setAlpha(0);
    const blurb = label(this, GAME_W / 2, cyMid + 80, boss.blurb, 20, UI.inkDim)
      .setDepth(61)
      .setWordWrapWidth(600)
      .setAlpha(0);
    const hex = label(this, GAME_W / 2, cyMid + 132, `HEX  -  ${boss.hex}`, 18, UI.accentText)
      .setDepth(61)
      .setWordWrapWidth(600)
      .setAlpha(0);
    const atk = label(
      this,
      GAME_W / 2,
      cyMid + 184,
      boss.attack ? `ATTACK  -  ${boss.attack.tell}` : "",
      16,
      "#ff8a7a",
    )
      .setDepth(61)
      .setWordWrapWidth(600)
      .setAlpha(0);

    sfx("bossIntro");
    buzz("heavy");
    this.shakeCam(520, 0.006);
    this.tweens.add({ targets: [name, blurb, hex, atk], alpha: 1, duration: 400, delay: 320 });

    let dismissed = false;
    const elems: Phaser.GameObjects.GameObject[] = [dim, portrait, name, blurb, hex, atk];
    const btn = makeButton(
      this,
      GAME_W / 2,
      cyMid + 260,
      "CONTINUE",
      () => {
        if (dismissed) return;
        dismissed = true;
        const all = [...elems, btn];
        this.tweens.add({
          targets: all,
          alpha: 0,
          duration: 320,
          onComplete: () => {
            all.forEach((o) => o.destroy());
            this.busy = false;
          },
        });
      },
      { width: 300, height: 64, fontSize: 24, fill: 0x2c7a4a },
    )
      .setDepth(62)
      .setAlpha(0);
    this.tweens.add({ targets: btn, alpha: 1, duration: 300, delay: 800 });
  }

  private async bossAttack(atk: BossAttack) {
    this.toast(atk.tell, UI.bad);
    sfx("attack");
    buzz("heavy");
    this.flash(0xb03a4a);
    this.shakeCam(280, 0.006 + this.fx * 0.0012);
    await this.wait(720);

    switch (atk.kind) {
      case "freeze": {
        const pts = this.randomCells(3).filter((p) => !this.engine.isFrozen(p.row, p.col));
        this.engine.addFrozen(pts);
        for (const p of pts) {
          const t = this.engine.tileAt(p.row, p.col);
          if (t) this.sprites.get(t.id)?.setTint(0x7fbfff);
        }
        this.time.delayedCall(6000, () => {
          this.engine.unfreeze(pts);
          for (const p of pts) {
            const t = this.engine.tileAt(p.row, p.col);
            if (t && !this.engine.isFrozen(p.row, p.col)) this.sprites.get(t.id)?.clearTint();
          }
        });
        break;
      }
      case "scramble":
        this.engine.scrambleBoard();
        this.reconcileFull();
        break;
      case "tax": {
        const loss = Math.max(1, Math.round(this.order.quota * 0.08));
        this.brewed = Math.max(0, this.brewed - loss);
        this.lossPopup(`-${loss}`);
        break;
      }
      case "drain":
        this.stirsLeft = Math.max(0, this.stirsLeft - 1);
        this.lossPopup("-1 Stir");
        break;
      case "rot": {
        const present = this.engine.schoolOnBoard().filter((s) => s !== School.Bone);
        if (present.length) {
          const from = present[Math.floor(this.run.rng.next() * present.length)];
          this.engine.transmuteSchool(from, School.Bone);
          this.reconcileFull();
        }
        break;
      }
    }
    await this.wait(420);
  }

  private randomCells(n: number): Pos[] {
    const out: Pos[] = [];
    for (let i = 0; i < n; i++) {
      out.push({
        row: Math.floor(this.run.rng.next() * BOARD_ROWS),
        col: Math.floor(this.run.rng.next() * BOARD_COLS),
      });
    }
    return out;
  }

  private lossPopup(text: string) {
    const t = this.add
      .text(GAME_W / 2, BOARD_TOP - 10, text, {
        fontFamily: UI.font,
        fontSize: "34px",
        color: "#ff6a6a",
        fontStyle: "bold",
      })
      .setOrigin(0.5)
      .setDepth(31)
      .setStroke("#2a0f14", 6);
    this.tweens.add({ targets: t, y: "+=46", alpha: 0, duration: 1100, ease: "Cubic.in", onComplete: () => t.destroy() });
  }

  // ---- first-run tutorial --------------------------------------------------

  private maybeShowTutorial() {
    if (Store.meta.seenTutorial) return;
    if (this.run.chapter !== 1 || this.order.orderInChapter !== 0) return;
    this.busy = true;

    startTutorialGuide(this, () => {
      Store.meta.seenTutorial = true;
      SaveSystem.save(Store.meta);
      this.busy = false;
    });
  }
}
