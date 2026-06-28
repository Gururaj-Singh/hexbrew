import Phaser from "phaser";
import { GAME_W, GAME_H } from "../game/layout";
import { UI } from "../core/theme";
import { makeButton, panel, label } from "../ui/widgets";
import { ALCHEMISTS } from "../data/alchemists";
import { CHARMS_BY_ID } from "../data/charms";
import { Store } from "../game/store";
import { drawBackdrop } from "../ui/backdrop";
import { drawAlchemistPortrait, alchemistAccent } from "../ui/alchemistArt";
import { sfx } from "../ui/sound";
import { Lives, MAX_LIVES } from "../systems/Lives";
import { BOOSTS } from "../data/spells";
import { JourneyNarrator } from "../systems/JourneyNarrator";
import { SaveSystem } from "../systems/SaveSystem";

/** Pick an alchemist + stake, then launch an Adventure or Endless run. */
export class SetupScene extends Phaser.Scene {
  private index = 0;
  private endless = false;
  private special = false;
  private portrait?: Phaser.GameObjects.Container;
  private nameText!: Phaser.GameObjects.Text;
  private blurbText!: Phaser.GameObjects.Text;
  private bonusText!: Phaser.GameObjects.Text;
  private stakeLabel!: Phaser.GameObjects.Text;

  constructor() {
    super("Setup");
  }

  init(data: { endless?: boolean; special?: boolean }) {
    this.endless = !!data?.endless;
    this.special = !!data?.special;
  }

  create() {
    drawBackdrop(this);
    Store.meta = Lives.sync(Store.meta);
    this.index = Math.max(0, ALCHEMISTS.findIndex((a) => a.id === Store.selectedAlchemist));

    const modeName = this.special ? "BONUS TOWER" : this.endless ? "CHAMPIONS" : "ADVENTURE";
    label(this, GAME_W / 2, 64, modeName, 44,
      this.special ? "#6ee07a" : this.endless ? "#ff9a7a" : UI.accentText).setStroke("#1a0f2e", 8);
    const hearts = "♥".repeat(Store.meta.lives) + "♡".repeat(MAX_LIVES - Store.meta.lives);
    label(this, GAME_W / 2, 108, `Lives ${hearts}`, 18, "#ff6a8a");

    this.portrait = drawAlchemistPortrait(this, ALCHEMISTS[this.index].id, GAME_W / 2, 320, 150);
    makeButton(this, 86, 320, "<", () => this.cycle(-1), { width: 72, height: 96, fontSize: 40, fill: 0x3a2b55 });
    makeButton(this, GAME_W - 86, 320, ">", () => this.cycle(1), { width: 72, height: 96, fontSize: 40, fill: 0x3a2b55 });

    this.nameText = label(this, GAME_W / 2, 500, "", 30, UI.gold);
    panel(this, 60, 530, GAME_W - 120, 116, UI.bgPanel, 16);
    this.blurbText = label(this, GAME_W / 2, 566, "", 19, UI.ink).setWordWrapWidth(GAME_W - 170);
    this.bonusText = label(this, GAME_W / 2, 616, "", 16, UI.accentText).setWordWrapWidth(GAME_W - 170);

    label(this, GAME_W / 2, 132, "choose your alchemist", 20, UI.inkDim);

    // pre-match boost toggles (Cookie Run style)
    label(this, 80, 668, "BOOSTS (pick up to 2)", 14, UI.inkFaint, 0);
    const selected = new Set(Store.meta.selectedBoosts ?? []);
    BOOSTS.filter((b) => b.unlockLevel <= Store.meta.playerLevel).forEach((b, i) => {
      const on = selected.has(b.id);
      const bx = 80 + (i % 2) * 300;
      const by = 692 + Math.floor(i / 2) * 44;
      makeButton(this, bx + 100, by, `${b.name}${on ? " ✓" : ""}`, () => {
        if (on) selected.delete(b.id);
        else if (selected.size < 2) selected.add(b.id);
        else {
          const first = [...selected][0];
          selected.delete(first);
          selected.add(b.id);
        }
        Store.meta = { ...Store.meta, selectedBoosts: [...selected] };
        SaveSystem.save(Store.meta);
        sfx("click");
        this.scene.restart();
      }, { width: 196, height: 36, fontSize: 13, fill: on ? 0x2c9a6a : 0x3a2b55 });
    });

    const stakeY = 806;
    panel(this, 60, stakeY - 34, GAME_W - 120, 68);
    label(this, 96, stakeY, "STAKE", 22, UI.gold, 0);
    makeButton(this, GAME_W / 2 + 110, stakeY, "-", () => this.changeStake(-1), { width: 56, height: 50 });
    this.stakeLabel = label(this, GAME_W / 2 + 196, stakeY, "", 24, UI.ink);
    makeButton(this, GAME_W / 2 + 282, stakeY, "+", () => this.changeStake(1), { width: 56, height: 50 });
    this.updateStakeLabel();

    if (this.endless) {
      label(this, GAME_W / 2, 886, `Trophies: ${Store.meta.championsTrophies}  —  climb forever!`, 15, UI.inkFaint);
    }
    if (this.special) {
      label(this, GAME_W / 2, 886, "Clear all 5 chambers in one run — fail resets!", 15, UI.inkFaint);
    }

    const startLabel = this.special ? "ENTER BONUS TOWER" : this.endless ? "BEGIN CHAMPIONS" : "START BREWING";
    makeButton(this, GAME_W / 2, 960, startLabel, () => this.start(), {
      width: 440, height: 76, fontSize: 26, fill: this.special ? 0x2c9a6a : this.endless ? 0xff7a4d : UI.accent,
    });

    makeButton(this, GAME_W / 2, GAME_H - 110, "BACK", () => this.scene.start("Menu"), {
      width: 300, height: 60, fontSize: 22, fill: 0x3a2b55,
    });

    this.refresh();
  }

  private cycle(d: number) {
    this.index = (this.index + d + ALCHEMISTS.length) % ALCHEMISTS.length;
    Store.selectedAlchemist = ALCHEMISTS[this.index].id;
    sfx("select");
    this.refresh();
  }

  private refresh() {
    const a = ALCHEMISTS[this.index];
    this.portrait?.destroy();
    this.portrait = drawAlchemistPortrait(this, a.id, GAME_W / 2, 320, 150);
    this.portrait.setScale(0);
    this.tweens.add({ targets: this.portrait, scale: 150 / 160, duration: 260, ease: "Back.out" });

    this.nameText.setText(`${a.name} - ${a.title}`).setColor(`#${alchemistAccent(a.id).toString(16).padStart(6, "0")}`);
    this.blurbText.setText(a.blurb);
    const charm = a.startingCharmId ? CHARMS_BY_ID[a.startingCharmId] : null;
    this.bonusText.setText(charm ? `Starts with charm: ${charm.name}` : "Starts with a coin & economy boost");
  }

  private changeStake(d: number) {
    Store.selectedStake = Phaser.Math.Clamp(Store.selectedStake + d, 1, Store.meta.unlockedStake);
    this.updateStakeLabel();
  }

  private updateStakeLabel() {
    this.stakeLabel.setText(`${Store.selectedStake}`);
  }

  private start() {
    Store.meta = Lives.sync(Store.meta);
    if (!Lives.canPlay(Store.meta)) {
      sfx("invalid");
      return;
    }
    Store.mode = this.special ? "special" : this.endless ? "endless" : "adventure";
    void JourneyNarrator.tryBeat(this, "boosts_intro");
    Store.newRun();
    this.scene.start("Map");
  }
}
