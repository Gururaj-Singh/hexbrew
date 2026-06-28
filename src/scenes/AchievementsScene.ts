import Phaser from "phaser";
import { GAME_W, GAME_H } from "../game/layout";
import { UI } from "../core/theme";
import { makeButton, panel, label } from "../ui/widgets";
import { drawBackdrop } from "../ui/backdrop";
import { Store } from "../game/store";
import { ACHIEVEMENTS } from "../systems/Achievements";
import { ICON } from "../ui/icons";

export class AchievementsScene extends Phaser.Scene {
  constructor() {
    super("Achievements");
  }

  create() {
    drawBackdrop(this);
    label(this, GAME_W / 2, 72, "ACHIEVEMENTS", 44, UI.accentText).setStroke("#1a0f2e", 8);
    label(this, GAME_W / 2, 118, "milestones of the alchemist's journey", 17, UI.inkDim);

    const unlocked = Store.meta.achievements ?? {};
    const count = Object.keys(unlocked).length;
    label(this, GAME_W / 2, 152, `${count} / ${ACHIEVEMENTS.length} unlocked`, 18, UI.gold);

    const startY = 188;
    const rowH = 88;
    ACHIEVEMENTS.forEach((a, i) => {
      const y = startY + i * rowH;
      const done = !!unlocked[a.id];
      panel(this, 40, y, GAME_W - 80, rowH - 10, done ? 0x1c2a1c : UI.bgPanel, 14);
      const titleCol = done ? UI.good : UI.inkDim;
      label(this, 64, y + 28, a.name, 20, titleCol, 0);
      label(this, 64, y + 54, a.desc, 14, UI.inkFaint, 0).setWordWrapWidth(GAME_W - 200);
      if (done) {
        label(this, GAME_W - 64, y + 28, "DONE", 16, UI.good, 1);
      } else {
        this.add.image(GAME_W - 90, y + 40, ICON.essence).setScale(0.38);
        label(this, GAME_W - 64, y + 40, `+${a.essence}`, 16, UI.accentText, 1);
      }
    });

    makeButton(this, GAME_W / 2, GAME_H - 100, "BACK", () => this.scene.start("Menu"), {
      width: 320, height: 64, fontSize: 24, fill: 0x3a2b55,
    });
  }
}
