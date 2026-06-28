import Phaser from "phaser";
import { GAME_W, GAME_H } from "../game/layout";
import { UI } from "../core/theme";
import { label, makeButton, panel } from "../ui/widgets";
import { drawBackdrop } from "../ui/backdrop";
import { Store } from "../game/store";
import { FAMILIARS, STAR_CHEST_COST } from "../data/familiars";
import { PlayerProfile } from "../systems/PlayerProfile";
import { SaveSystem } from "../systems/SaveSystem";
import { drawFamiliarIcon } from "../ui/obstacleArt";
import { sfx } from "../ui/sound";

/** Hagrid's Hut equivalent — collect and upgrade magical familiars. */
export class FamiliarDenScene extends Phaser.Scene {
  constructor() {
    super("FamiliarDen");
  }

  create() {
    drawBackdrop(this);
    const meta = Store.meta;

    label(this, GAME_W / 2, 56, "FAMILIAR DEN", 44, UI.accentText).setStroke("#1a0f2e", 8);
    label(this, GAME_W / 2, 100,
      `Stars ${meta.totalStars}  |  Chest ${meta.starChestPoints}/${STAR_CHEST_COST}  |  Crystals ${meta.creatureCrystals}`,
      17, UI.inkDim);

    let y = 150;
    for (const f of FAMILIARS) {
      const owned = meta.familiars[f.id];
      const tier = owned?.tier ?? 0;
      const locked = f.unlockLevel > meta.playerLevel;
      panel(this, 40, y, GAME_W - 80, 108, locked ? 0x1a1228 : UI.bgPanel, 14);
      drawFamiliarIcon(this, f.id, 88, y + 54, 52);
      label(this, 130, y + 28, f.name, 22, locked ? UI.inkFaint : UI.ink);
      label(this, 130, y + 54, f.desc, 14, UI.inkDim).setWordWrapWidth(420);
      const status = locked
        ? `Unlocks at Lv ${f.unlockLevel}`
        : tier === 0
          ? "Locked — open a card pack"
          : `Tier ${tier}/5  ·  ${f.streakBonus}`;
      label(this, 130, y + 78, status, 14, tier > 0 ? UI.good : UI.inkFaint);
      if (meta.equippedFamiliarId === f.id && tier > 0) {
        label(this, GAME_W - 70, y + 54, "EQUIPPED", 13, UI.gold);
      } else if (!locked && tier > 0) {
        makeButton(this, GAME_W - 110, y + 54, "Equip", () => {
          Store.meta = { ...Store.meta, equippedFamiliarId: f.id };
          SaveSystem.save(Store.meta);
          sfx("click");
          this.scene.restart();
        }, { width: 100, height: 40, fontSize: 15, fill: 0x4a3170 });
      }
      y += 118;
    }

    if (meta.creaturePoints >= 30) {
      makeButton(this, GAME_W / 2, GAME_H - 160, "Open Bonus Pack (30 pts)", () => {
        const next = PlayerProfile.spendCreaturePoints(Store.meta);
        if (next) {
          Store.meta = next;
          sfx("win");
          this.scene.restart();
        }
      }, { width: 380, height: 54, fontSize: 18, fill: 0x6a4a20 });
    }

    makeButton(this, GAME_W / 2, GAME_H - 88, "BACK", () => this.scene.start("Menu"), {
      width: 260, height: 54, fontSize: 20, fill: 0x2a2238,
    });
  }
}
