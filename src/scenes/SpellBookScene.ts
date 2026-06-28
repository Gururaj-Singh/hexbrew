import Phaser from "phaser";
import { GAME_W, GAME_H } from "../game/layout";
import { UI } from "../core/theme";
import { label, makeButton, panel } from "../ui/widgets";
import { drawBackdrop } from "../ui/backdrop";
import { Store } from "../game/store";
import { SPELLS, BOOSTS, SPELL_GAUGE_MAX } from "../data/spells";
import { SaveSystem } from "../systems/SaveSystem";
import { sfx } from "../ui/sound";

/** Spell book — equip 2 of 4 spells before puzzles (HP P&S-style). */
export class SpellBookScene extends Phaser.Scene {
  private selected: string[] = [];

  constructor() {
    super("SpellBook");
  }

  create() {
    drawBackdrop(this);
    const meta = Store.meta;
    this.selected = [...(meta.equippedSpells ?? []).slice(0, 2)];

    label(this, GAME_W / 2, 56, "GRIMOIRE OF SPELLS", 40, UI.accentText).setStroke("#1a0f2e", 8);
    label(this, GAME_W / 2, 100,
      `Wizard Level ${meta.playerLevel}  ·  Pick 2 spells  ·  Gauge ${SPELL_GAUGE_MAX}`,
      17, UI.inkDim);

    let y = 148;
    for (const s of SPELLS) {
      const unlocked = s.unlockLevel <= meta.playerLevel;
      const picked = this.selected.includes(s.id);
      panel(this, 40, y, GAME_W - 80, 92, unlocked ? UI.bgPanel : 0x1a1228, 14);
      label(this, 60, y + 28, s.name, 24, unlocked ? UI.ink : UI.inkFaint);
      label(this, 60, y + 56, unlocked ? s.desc : `Unlocks at Level ${s.unlockLevel}`, 14, UI.inkDim)
        .setWordWrapWidth(520);
      if (unlocked) {
        makeButton(this, GAME_W - 110, y + 46, picked ? "On" : "Off", () => {
          if (picked) {
            this.selected = this.selected.filter((id) => id !== s.id);
          } else if (this.selected.length < 2) {
            this.selected.push(s.id);
          } else {
            this.selected.shift();
            this.selected.push(s.id);
          }
          sfx("click");
          this.scene.restart();
        }, { width: 100, height: 40, fontSize: 15, fill: picked ? 0x2c9a6a : 0x3a2b55 });
      }
      y += 102;
    }

    label(this, 40, y + 12, "PRE-MATCH BOOSTS", 16, UI.inkFaint);
    y += 36;
    for (const b of BOOSTS) {
      const unlocked = b.unlockLevel <= meta.playerLevel;
      const count = meta.boostInventory[b.id] ?? 0;
      panel(this, 40, y, GAME_W - 80, 72, UI.bgPanel, 12);
      label(this, 56, y + 24, b.name, 20, unlocked ? UI.ink : UI.inkFaint);
      label(this, 56, y + 48, b.desc, 13, UI.inkDim);
      label(this, GAME_W - 80, y + 36, unlocked ? `×${count}` : `Lv ${b.unlockLevel}`, 18, UI.gold);
      y += 80;
    }

    makeButton(this, GAME_W / 2, GAME_H - 150, "SAVE LOADOUT", () => {
      Store.meta = { ...Store.meta, equippedSpells: [...this.selected] };
      SaveSystem.save(Store.meta);
      sfx("win");
      label(this, GAME_W / 2, GAME_H - 200, "Spells equipped!", 20, UI.good).setDepth(30);
    }, { width: 300, height: 52, fontSize: 18, fill: 0x4a3170 });

    makeButton(this, GAME_W / 2, GAME_H - 80, "BACK", () => this.scene.start("Menu"), {
      width: 260, height: 52, fontSize: 20, fill: 0x2a2238,
    });
  }
}
