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
import { UI, SCHOOL_STYLES } from "../core/theme";
import { panel, label, makeButton } from "../ui/widgets";
import { tileKey, TILE_TEX } from "../ui/tiles";
import { buzz } from "../ui/haptics";
import { drawBackdrop } from "../ui/backdrop";
import { sfx, announce, comboWord, narrate } from "../ui/sound";
import { Settings } from "../systems/Settings";
import { Achievements } from "../systems/Achievements";
import { RNG } from "../core/rng";
import { defaultReagentWeights } from "../core/contracts";
import { BoardEngine, ResolveStep } from "../engine/BoardEngine";
import { Pos, School, SpecialType, ALL_SCHOOLS } from "../core/types";

const TILE_SCALE = (CELL - 8) / TILE_TEX;
const ROUND_MS = 60_000;
const BONUS_MS = 5_000;
const BEST_KEY = "hexbrew.potionrush.best.v1";
const LEGACY_BEST_KEY = "hexbrew.witch.best.v1";

const SPECIAL_SUGAR: Record<string, number> = {
  none: 0, vialH: 30, vialV: 30, bomb: 40, elixir: 60,
};

const T = { swap: 150, snap: 150, clear: 240, afterClear: 230, settle: 240, spawn: 320 };

/** Timed puzzle rush — match potions fast; bonus school grants banked +5s extensions. */
export class WitchMatchScene extends Phaser.Scene {
  private engine!: BoardEngine;
  private rng!: RNG;
  private sprites = new Map<number, Phaser.GameObjects.Image>();
  private swaps = 0;
  private score = 0;
  private best = 0;
  private bestThisCombo = 0;
  private busy = false;
  private over = false;
  private endAt = 0;
  /** Banked seconds from bonus potion matches — added when the main clock hits zero. */
  private bufferMs = 0;
  private bonusSchool!: School;

  private downPos: Pos | null = null;
  private downXY = { x: 0, y: 0 };
  private highlight!: Phaser.GameObjects.Graphics;

  private scoreText!: Phaser.GameObjects.Text;
  private timeBar!: Phaser.GameObjects.Graphics;
  private timeText!: Phaser.GameObjects.Text;
  private bufferText!: Phaser.GameObjects.Text;

  constructor() {
    super("WitchMatch");
  }

  create() {
    drawBackdrop(this);
    this.rng = new RNG();
    this.engine = new BoardEngine(BOARD_ROWS, BOARD_COLS, this.rng, defaultReagentWeights(), null);
    this.sprites.clear();
    this.swaps = 0;
    this.score = 0;
    this.busy = false;
    this.over = false;
    this.bufferMs = 0;
    this.best = this.loadBest();
    this.bonusSchool = this.rng.pick(ALL_SCHOOLS);
    // Initialised on the first update() so it shares the same clock source.
    this.endAt = 0;

    label(this, GAME_W / 2, 40, "POTION RUSH", 38, "#c9f5d6").setStroke("#0d2418", 7);
    label(this, GAME_W / 2, 72, "timed puzzle rush", 16, UI.inkDim);

    // score + best
    panel(this, 40, 88, GAME_W - 80, 64);
    label(this, 70, 120, "SCORE", 14, UI.inkFaint, 0);
    this.scoreText = label(this, 70, 140, "0", 30, UI.gold, 0);
    label(this, GAME_W - 70, 110, "BEST", 13, UI.inkFaint, 1);
    label(this, GAME_W - 70, 134, `${this.best.toLocaleString()}`, 22, UI.accentText, 1);

    // bonus potion callout
    panel(this, 40, 162, GAME_W - 80, 52, 0x10221a, 12);
    const bonusName = SCHOOL_STYLES[this.bonusSchool].name;
    label(this, 120, 188, `Bonus: ${bonusName}  (+5s each match)`, 16, UI.gold, 0);
    if (this.textures.exists(tileKey(this.bonusSchool, "none"))) {
      this.add
        .image(72, 188, tileKey(this.bonusSchool, "none"))
        .setScale(0.42);
    }
    this.bufferText = label(this, GAME_W - 60, 188, "+0s banked", 15, "#c9f5d6", 1);

    // timer bar
    panel(this, 40, 224, GAME_W - 80, 44);
    this.timeBar = this.add.graphics();
    this.timeText = label(this, GAME_W / 2, 246, "60.0s", 20, UI.ink);

    this.buildBoardFrame();
    this.spawnInitialSprites();
    this.highlight = this.add.graphics().setDepth(8);

    label(this, GAME_W / 2, GAME_H - 60, "Bank bonus seconds — they extend the clock when time runs out!", 15, UI.inkFaint);

    this.input.on("pointerdown", this.onDown, this);
    this.input.on("pointerup", this.onUp, this);

    narrate(`Match ${bonusName} potions for five extra seconds!`);
  }

  update(time: number) {
    if (this.over) return;
    if (this.endAt === 0) this.endAt = time + ROUND_MS;
    const left = Math.max(0, this.endAt - time);
    const pct = Math.min(1, left / ROUND_MS);
    this.timeBar.clear();
    this.timeBar.fillStyle(0x0a0614, 1);
    this.timeBar.fillRoundedRect(52, 234, GAME_W - 104, 24, 8);
    this.timeBar.fillStyle(pct < 0.2 ? 0xff5a4d : 0x6ee07a, 1);
    this.timeBar.fillRoundedRect(52, 234, (GAME_W - 104) * pct, 24, 8);
    this.timeText.setText(`${(left / 1000).toFixed(1)}s`);
    this.bufferText.setText(`+${(this.bufferMs / 1000).toFixed(0)}s banked`);

    if (left <= 0 && !this.busy) {
      if (this.bufferMs > 0) {
        const added = this.bufferMs;
        this.bufferMs = 0;
        this.endAt = time + added;
        this.bufferText.setText("+0s banked");
        this.toast(`+${(added / 1000).toFixed(0)}s bonus time!`, "#c9f5d6");
        sfx("potion");
        narrate("Bonus time!");
        return;
      }
      this.finish();
    }
  }

  private toast(msg: string, color: string) {
    const t = label(this, GAME_W / 2, BOARD_TOP - 28, msg, 26, color).setDepth(40).setStroke("#0d2418", 6);
    this.tweens.add({ targets: t, y: "-=50", alpha: 0, duration: 1200, onComplete: () => t.destroy() });
  }

  // ---- board build ----
  private buildBoardFrame() {
    panel(this, BOARD_LEFT - 12, BOARD_TOP - 12, BOARD_PX + 24, BOARD_PX + 24, 0x10221a, 20);
    const frame = this.add.graphics();
    frame.lineStyle(3, 0x2c9a6a, 0.6);
    frame.strokeRoundedRect(BOARD_LEFT - 12, BOARD_TOP - 12, BOARD_PX + 24, BOARD_PX + 24, 20);
    const cb = this.add.graphics();
    for (let r = 0; r < BOARD_ROWS; r++)
      for (let c = 0; c < BOARD_COLS; c++)
        if ((r + c) % 2 === 0) {
          cb.fillStyle(0xffffff, 0.03);
          cb.fillRoundedRect(BOARD_LEFT + c * CELL + 3, BOARD_TOP + r * CELL + 3, CELL - 6, CELL - 6, 10);
        }
  }

  private spawnInitialSprites() {
    this.engine.snapshot().forEach((cell, i) => {
      const row = Math.floor(i / BOARD_COLS);
      const col = i % BOARD_COLS;
      const { x, y } = cellCenter(row, col);
      const img = this.add.image(x, -CELL, tileKey(cell.school, cell.special)).setScale(TILE_SCALE).setDepth(6);
      img.setData("school", cell.school);
      img.setData("special", cell.special);
      this.sprites.set(cell.id, img);
      this.tweens.add({ targets: img, y, duration: T.spawn, delay: (row + col) * 12, ease: "Cubic.out" });
    });
  }

  // ---- input ----
  private posFromXY(x: number, y: number): Pos | null {
    if (x < BOARD_LEFT || x >= BOARD_LEFT + BOARD_PX) return null;
    if (y < BOARD_TOP || y >= BOARD_TOP + BOARD_PX) return null;
    return { row: Math.floor((y - BOARD_TOP) / CELL), col: Math.floor((x - BOARD_LEFT) / CELL) };
  }

  private onDown(p: Phaser.Input.Pointer) {
    if (this.busy || this.over) return;
    this.downPos = this.posFromXY(p.x, p.y);
    this.downXY = { x: p.x, y: p.y };
    if (this.downPos) this.drawHighlight(this.downPos);
  }

  private onUp(p: Phaser.Input.Pointer) {
    this.highlight.clear();
    if (this.busy || this.over || !this.downPos) {
      this.downPos = null;
      return;
    }
    const dx = p.x - this.downXY.x;
    const dy = p.y - this.downXY.y;
    const from = this.downPos;
    this.downPos = null;
    if (Math.hypot(dx, dy) < CELL * 0.35) return;
    const target: Pos =
      Math.abs(dx) > Math.abs(dy)
        ? { row: from.row, col: from.col + (dx > 0 ? 1 : -1) }
        : { row: from.row + (dy > 0 ? 1 : -1), col: from.col };
    this.attemptSwap(from, target);
  }

  private drawHighlight(pos: Pos) {
    const { x, y } = cellCenter(pos.row, pos.col);
    this.highlight.clear();
    this.highlight.lineStyle(4, 0xffffff, 0.8);
    this.highlight.strokeRoundedRect(x - CELL / 2 + 3, y - CELL / 2 + 3, CELL - 6, CELL - 6, 10);
  }

  private inBounds(p: Pos) {
    return p.row >= 0 && p.row < BOARD_ROWS && p.col >= 0 && p.col < BOARD_COLS;
  }

  // ---- swap & resolve ----
  private async attemptSwap(a: Pos, b: Pos) {
    if (!this.inBounds(a) || !this.inBounds(b) || this.busy || this.over) return;
    const ta = this.engine.tileAt(a.row, a.col);
    const tb = this.engine.tileAt(b.row, b.col);
    if (!ta || !tb) return;

    this.busy = true;
    this.swaps += 1;
    const result = this.engine.applySwap(a, b, this.swaps);
    const sa = this.sprites.get(ta.id);
    const sb = this.sprites.get(tb.id);
    const ca = cellCenter(a.row, a.col);
    const cb = cellCenter(b.row, b.col);
    if (sa && sb) {
      this.tweens.add({ targets: sa, x: cb.x, y: cb.y, duration: T.swap, ease: "Quad.out" });
      this.tweens.add({ targets: sb, x: ca.x, y: ca.y, duration: T.swap, ease: "Quad.out" });
    }
    sfx("swap");
    await this.wait(T.swap + 10);

    if (!result.legal) {
      if (sa && sb) {
        this.tweens.add({ targets: sa, x: ca.x, y: ca.y, duration: T.snap });
        this.tweens.add({ targets: sb, x: cb.x, y: cb.y, duration: T.snap });
      }
      buzz("warning");
      sfx("invalid");
      await this.wait(T.snap + 10);
      this.busy = false;
      return;
    }

    this.bestThisCombo = 0;
    buzz("light");
    for (const step of result.steps) await this.playStep(step);

    if (!this.engine.hasMove()) {
      this.engine.scrambleBoard();
      this.reconcileFull();
      await this.wait(300);
    }
    this.busy = false;
    if (this.endAt - this.time.now <= 0) this.finish();
  }

  private async playStep(step: ResolveStep) {
    for (const cell of step.cleared) {
      const img = this.sprites.get(cell.id);
      if (!img) continue;
      this.sprites.delete(cell.id);
      this.popBurst(img.x, img.y, cell.school, cell.bySpecial);
      this.tweens.add({
        targets: img, scale: 0, alpha: 0, angle: 180, duration: T.clear, ease: "Back.in",
        onComplete: () => img.destroy(),
      });
    }
    if (step.triggered > 0) {
      sfx("special");
      if (Settings.get("screenShake")) this.cameras.main.shake(140, 0.004);
    } else if (step.cascadeStep > 0) sfx("cascade", step.cascadeStep);
    else sfx("match", step.cascadeStep);

    // score
    let sugar = 0;
    for (const cell of step.cleared) sugar += 10 + (SPECIAL_SUGAR[cell.special] ?? 0);
    const mult = 1 + step.cascadeStep * 0.5 + step.triggered * 0.5 + Math.max(0, step.cleared.length - 3) * 0.25;
    const gained = Math.round(sugar * mult);
    this.score += gained;
    this.scoreText.setText(this.score.toLocaleString());
    this.tweens.add({ targets: this.scoreText, scale: 1.2, duration: 90, yoyo: true });

    const center = step.cleared.length ? this.avgPos(step.cleared) : { x: GAME_W / 2, y: BOARD_TOP + BOARD_PX / 2 };
    this.scorePopup(center.x, center.y, gained);

    this.bestThisCombo = Math.max(this.bestThisCombo, step.cascadeStep);
    if (step.cascadeStep >= 2) this.comboText(step.cascadeStep);

    // Bonus potion: each match step that clears the chosen school banks +5s.
    const bonusClears = step.cleared.some((c) => c.school === this.bonusSchool);
    if (bonusClears) {
      this.bufferMs += BONUS_MS;
      this.bufferText.setText(`+${(this.bufferMs / 1000).toFixed(0)}s banked`);
      this.tweens.add({ targets: this.bufferText, scale: 1.25, duration: 100, yoyo: true });
      const bc = step.cleared.find((c) => c.school === this.bonusSchool)!;
      const p = cellCenter(bc.row, bc.col);
      this.timePopup(p.x, p.y, "+5s");
      sfx("coin");
    }

    await this.wait(T.afterClear);
    this.reconcile(step.grid);
    await this.wait(T.settle);
  }

  private avgPos(cells: { row: number; col: number }[]) {
    let x = 0, y = 0;
    for (const c of cells) {
      const p = cellCenter(c.row, c.col);
      x += p.x; y += p.y;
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
        img = this.add.image(x, startY, tileKey(cell.school, cell.special)).setScale(TILE_SCALE).setDepth(6);
        img.setData("school", cell.school);
        img.setData("special", cell.special);
        this.sprites.set(cell.id, img);
      } else if (img.getData("school") !== cell.school || img.getData("special") !== cell.special) {
        img.setTexture(tileKey(cell.school, cell.special));
        img.setData("school", cell.school);
        img.setData("special", cell.special);
      }
      this.tweens.add({ targets: img, x, y, duration: T.settle, ease: "Bounce.out" });
    });
  }

  private reconcileFull() {
    this.reconcile(this.engine.snapshot());
  }

  // ---- fx ----
  private popBurst(x: number, y: number, school: School, big: boolean) {
    const e = this.add.particles(x, y, "spark", {
      speed: { min: 60, max: big ? 360 : 200 },
      lifespan: big ? 520 : 380,
      scale: { start: big ? 1.4 : 0.9, end: 0 },
      quantity: big ? 16 : 6,
      tint: SCHOOL_STYLES[school].glow,
      blendMode: "ADD",
    }).setDepth(15);
    this.time.delayedCall(560, () => e.destroy());
  }

  private scorePopup(x: number, y: number, n: number) {
    const t = this.add.text(x, y, `+${n}`, {
      fontFamily: UI.font, fontSize: "30px", color: "#ffffff", fontStyle: "bold",
    }).setOrigin(0.5).setDepth(30).setStroke("#13241b", 6);
    this.tweens.add({ targets: t, y: "-=70", scale: 1.2, alpha: 0, duration: 900, ease: "Cubic.out", onComplete: () => t.destroy() });
  }

  private timePopup(x: number, y: number, text: string) {
    const t = this.add.text(x, y - 20, text, {
      fontFamily: UI.font, fontSize: "26px", color: "#c9f5d6", fontStyle: "bold",
    }).setOrigin(0.5).setDepth(31).setStroke("#0d2418", 6);
    this.tweens.add({ targets: t, y: "-=60", alpha: 0, duration: 800, ease: "Cubic.out", onComplete: () => t.destroy() });
  }

  private comboText(cascade: number) {
    const word = comboWord(cascade);
    announce(word);
    const size = Math.min(34 + cascade * 4, 64);
    const t = this.add.text(GAME_W / 2, BOARD_TOP - 8, `${word}  x${cascade}`, {
      fontFamily: UI.font, fontSize: `${size}px`, color: cascade >= 5 ? "#c9f5d6" : "#ffe08a", fontStyle: "bold",
    }).setOrigin(0.5).setDepth(31).setStroke("#13241b", 7).setScale(0.3).setAngle(-6 + Math.random() * 12);
    this.tweens.add({ targets: t, scale: 1, duration: 200, ease: "Back.out" });
    this.tweens.add({ targets: t, alpha: 0, delay: 600, duration: 400, onComplete: () => t.destroy() });
  }

  private wait(ms: number): Promise<void> {
    return new Promise((res) => this.time.delayedCall(ms, () => res()));
  }

  // ---- end of round ----
  private finish() {
    if (this.over) return;
    this.over = true;
    this.input.off("pointerdown", this.onDown, this);
    this.input.off("pointerup", this.onUp, this);

    const isBest = this.score > this.best;
    if (isBest) this.saveBest(this.score);
    Achievements.checkRushScore(this.score);
    sfx(isBest ? "win" : "lose");
    buzz(isBest ? "success" : "warning");

    const dim = this.add.graphics().setDepth(60);
    dim.fillStyle(0x05030c, 0.86);
    dim.fillRect(0, 0, GAME_W, GAME_H);

    label(this, GAME_W / 2, GAME_H / 2 - 200, "TIME'S UP!", 44, "#c9f5d6").setDepth(61).setStroke("#0d2418", 7);
    label(this, GAME_W / 2, GAME_H / 2 - 110, "Your score", 20, UI.inkDim).setDepth(61);
    const big = label(this, GAME_W / 2, GAME_H / 2 - 50, "0", 64, UI.gold).setDepth(61).setStroke("#190f2b", 8);
    this.tweens.addCounter({
      from: 0, to: this.score, duration: 1000, ease: "Cubic.out",
      onUpdate: (tw) => big.setText(Math.round(tw.getValue() as number).toLocaleString()),
    });
    label(this, GAME_W / 2, GAME_H / 2 + 20, isBest ? "NEW BEST!" : `Best ${this.best.toLocaleString()}`, 24, isBest ? UI.gold : UI.accentText).setDepth(61);

    makeButton(this, GAME_W / 2 - 130, GAME_H / 2 + 120, "PLAY AGAIN", () => this.scene.restart(), {
      width: 240, height: 70, fontSize: 24, fill: 0x2c9a6a,
    }).setDepth(61);
    makeButton(this, GAME_W / 2 + 130, GAME_H / 2 + 120, "MENU", () => this.scene.start("Menu"), {
      width: 200, height: 70, fontSize: 24, fill: 0x3a2b55,
    }).setDepth(61);
  }

  private loadBest(): number {
    try {
      const cur = parseInt(localStorage.getItem(BEST_KEY) ?? "0", 10) || 0;
      const legacy = parseInt(localStorage.getItem(LEGACY_BEST_KEY) ?? "0", 10) || 0;
      const best = Math.max(cur, legacy);
      if (legacy > cur) localStorage.setItem(BEST_KEY, `${best}`);
      return best;
    } catch {
      return 0;
    }
  }

  private saveBest(v: number) {
    try {
      localStorage.setItem(BEST_KEY, `${v}`);
    } catch {
      /* ignore */
    }
  }
}
