import Phaser from "phaser";
import { GAME_W, GAME_H } from "../game/layout";
import { UI } from "../core/theme";
import { makeButton, label } from "../ui/widgets";
import { Store } from "../game/store";
import { SaveSystem } from "../systems/SaveSystem";
import { SKILLS, BRANCHES, SkillDef, BranchDef } from "../data/skills";
import { drawBackdrop } from "../ui/backdrop";
import { sfx } from "../ui/sound";
import { ICON } from "../ui/icons";

export class SkillTreeScene extends Phaser.Scene {
  private from = "Menu";
  private essenceText!: Phaser.GameObjects.Text;
  private cards: Phaser.GameObjects.GameObject[] = [];

  constructor() {
    super("SkillTree");
  }

  init(data: { from?: string }) {
    this.from = data?.from ?? "Menu";
  }

  create() {
    drawBackdrop(this);
    this.cards = [];
    label(this, GAME_W / 2, 50, "ALCHEMIST'S CODEX", 32, UI.accentText).setDepth(2);
    label(this, GAME_W / 2, 86, "Spend Essence on permanent upgrades that carry across every run.", 14, UI.inkDim)
      .setWordWrapWidth(GAME_W - 80)
      .setDepth(2);

    // Essence purse with icon
    this.add.image(GAME_W / 2 - 70, 124, ICON.essence).setScale(0.62).setDepth(2);
    this.essenceText = label(this, GAME_W / 2 - 44, 124, "", 26, UI.accentText, 0).setDepth(2);

    this.renderCards();

    makeButton(this, GAME_W / 2, GAME_H - 64, "DONE", () => this.scene.start(this.from), {
      width: 360,
      height: 70,
      fontSize: 26,
      fill: 0x2c7a4a,
    });

    this.updateEssence();
  }

  private renderCards() {
    this.cards.forEach((o) => o.destroy());
    this.cards = [];

    const cols = BRANCHES.length;
    const margin = 16;
    const cw = (GAME_W - margin * 2 - (cols - 1) * 12) / cols;
    const headerY = 170;
    const y0 = 304;
    const ch = 198;
    const gap = 40;

    BRANCHES.forEach((branch, col) => {
      const cx = margin + cw / 2 + col * (cw + 12);
      this.drawBranchHeader(cx, headerY, cw, branch);

      const skills = SKILLS.filter((s) => s.branch === branch.id);
      // connector spine down the column
      const lastY = y0 + (skills.length - 1) * (ch + gap);
      const spine = this.add.graphics().setDepth(4);
      spine.lineStyle(4, branch.color, 0.35);
      spine.lineBetween(cx, headerY + 30, cx, lastY);
      this.cards.push(spine);

      skills.forEach((s, row) => {
        const cy = y0 + row * (ch + gap);
        this.makeCard(cx, cy, cw - 6, ch, s, branch);
      });
    });
  }

  private drawBranchHeader(cx: number, cy: number, w: number, branch: BranchDef) {
    const g = this.add.graphics().setDepth(5);
    g.fillStyle(branch.color, 0.16);
    g.fillRoundedRect(cx - w / 2, cy - 26, w, 52, 12);
    g.lineStyle(2, branch.color, 0.8);
    g.strokeRoundedRect(cx - w / 2, cy - 26, w, 52, 12);
    const cssColor = "#" + branch.color.toString(16).padStart(6, "0");
    this.cards.push(
      g,
      label(this, cx, cy - 8, branch.title, 17, cssColor).setDepth(6),
      label(this, cx, cy + 12, branch.blurb, 11, UI.inkFaint).setDepth(6),
    );
  }

  private makeCard(cx: number, cy: number, w: number, h: number, s: SkillDef, branch: BranchDef) {
    const lvl = Store.meta.skills[s.id] ?? 0;
    const maxed = lvl >= s.maxLevel;
    const afford = Store.meta.skillPoints >= s.cost;
    const cssColor = "#" + branch.color.toString(16).padStart(6, "0");

    const bg = this.add.rectangle(cx, cy, w, h, UI.bgPanel);
    bg.setStrokeStyle(maxed ? 3 : 2, maxed ? branch.color : afford ? 0x3a7a4a : UI.stroke).setDepth(5);
    bg.setInteractive({ useHandCursor: true });

    // icon disc, tinted by branch
    const disc = this.add.graphics().setDepth(6);
    disc.fillStyle(maxed ? branch.color : 0x2c2142, 1);
    disc.fillCircle(cx, cy - h / 2 + 34, 22);
    disc.lineStyle(2, branch.color, 0.7);
    disc.strokeCircle(cx, cy - h / 2 + 34, 22);
    const icon = label(this, cx, cy - h / 2 + 34, s.icon, 22, maxed ? "#1a1026" : "#ffffff").setDepth(7);

    const nameTxt = label(this, cx, cy - h / 2 + 66, s.name, 17, UI.ink).setDepth(6);
    const descTxt = label(this, cx, cy - 6, s.desc, 12, UI.inkDim)
      .setWordWrapWidth(w - 26)
      .setAlign("center")
      .setOrigin(0.5, 0.5)
      .setDepth(6);

    // level pips
    const pips = this.add.graphics().setDepth(6);
    const pipW = s.maxLevel * 18;
    for (let p = 0; p < s.maxLevel; p++) {
      const px = cx - pipW / 2 + 9 + p * 18;
      const py = cy + h / 2 - 46;
      pips.fillStyle(p < lvl ? branch.color : 0x2a2238, 1);
      pips.fillCircle(px, py, 6);
      pips.lineStyle(2, UI.stroke, 1);
      pips.strokeCircle(px, py, 6);
    }

    const footer = maxed ? "MAXED OUT" : afford ? `UPGRADE - ${s.cost}` : `NEED ${s.cost}`;
    const footTxt = label(
      this,
      cx,
      cy + h / 2 - 20,
      footer,
      15,
      maxed ? cssColor : afford ? UI.good : UI.inkFaint,
    ).setDepth(6);

    this.cards.push(bg, disc, icon, nameTxt, descTxt, pips, footTxt);

    bg.on("pointerover", () => !maxed && bg.setFillStyle(UI.bgPanelLight));
    bg.on("pointerout", () => bg.setFillStyle(UI.bgPanel));
    bg.on("pointerup", () => this.tryUpgrade(s, bg));
  }

  private tryUpgrade(s: SkillDef, bg: Phaser.GameObjects.Rectangle) {
    const lvl = Store.meta.skills[s.id] ?? 0;
    if (lvl >= s.maxLevel) {
      sfx("error");
      return;
    }
    if (Store.meta.skillPoints < s.cost) {
      sfx("error");
      this.tweens.add({ targets: bg, x: bg.x - 6, duration: 50, yoyo: true, repeat: 2 });
      return;
    }
    Store.meta.skillPoints -= s.cost;
    Store.meta.skills[s.id] = lvl + 1;
    SaveSystem.save(Store.meta);
    sfx("skill");
    this.updateEssence();
    this.renderCards();
  }

  private updateEssence() {
    this.essenceText.setText(`${Store.meta.skillPoints}`);
  }
}
