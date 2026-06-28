import Phaser from "phaser";
import { GAME_W, GAME_H } from "../game/layout";
import { UI, RARITY_COLOR, RARITY_TEXT } from "../core/theme";
import { makeButton, label } from "../ui/widgets";
import { Store } from "../game/store";
import { drawBackdrop } from "../ui/backdrop";
import { sfx } from "../ui/sound";
import { JourneyNarrator } from "../systems/JourneyNarrator";
import { CHARMS } from "../data/charms";
import { CharmDef } from "../core/contracts";
import { Rarity } from "../core/types";

const RARITY_WEIGHT: Record<Rarity, number> = {
  common: 100,
  uncommon: 42,
  rare: 14,
  legendary: 3,
};

export class RewardScene extends Phaser.Scene {
  private resolved = false;

  constructor() {
    super("Reward");
  }

  create() {
    drawBackdrop(this);
    this.resolved = false;
    const rm = Store.run!;
    const wasBoss = rm.selectedNode?.type === "boss";

    label(this, GAME_W / 2, 120, wasBoss ? "BOSS RELIC" : "ELITE RELIC", 40, UI.gold);
    label(this, GAME_W / 2, 170, "Choose one Relic to add to your run", 18, UI.inkDim);

    const choices = this.pickChoices(3);
    const slotsFree = rm.run.charms.length < rm.run.charmSlots;

    if (!choices.length) {
      label(this, GAME_W / 2, 420, "You already own every Charm!", 22, UI.inkDim);
    } else {
      if (!slotsFree) {
        label(this, GAME_W / 2, 214, "Charm slots full - skip, or sell one in the shop later", 14, UI.bad);
      }
      const y0 = 300;
      choices.forEach((def, i) => {
        this.makeCard(GAME_W / 2, y0 + i * 168, def, slotsFree);
      });
    }

    makeButton(this, GAME_W / 2, GAME_H - 120, "SKIP", () => this.proceed(), {
      width: 360,
      height: 64,
      fontSize: 24,
      fill: 0x3a2b55,
    });

    void JourneyNarrator.tryBeat(this, "reward_intro");
  }

  private pickChoices(n: number): CharmDef[] {
    const owned = new Set(Store.run!.run.charms.map((c) => c.def.id));
    const pool = CHARMS.filter((c) => !owned.has(c.id));
    const rng = Store.run!.run.rng;
    const out: CharmDef[] = [];
    for (let i = 0; i < n && pool.length; i++) {
      const chosen = rng.weighted(pool, pool.map((c) => RARITY_WEIGHT[c.rarity]));
      out.push(chosen);
      pool.splice(pool.indexOf(chosen), 1);
    }
    return out;
  }

  private makeCard(cx: number, cy: number, def: CharmDef, enabled: boolean) {
    const w = 560;
    const h = 148;
    const rc = RARITY_COLOR[def.rarity] ?? UI.accent;

    const bg = this.add.rectangle(cx, cy, w, h, UI.bgPanel);
    bg.setStrokeStyle(3, enabled ? rc : UI.stroke);

    label(this, cx - w / 2 + 24, cy - h / 2 + 24, def.name, 24, enabled ? UI.ink : UI.inkFaint, 0);
    label(this, cx + w / 2 - 24, cy - h / 2 + 24, def.rarity.toUpperCase(), 14, RARITY_TEXT[def.rarity], 1);
    label(this, cx - w / 2 + 24, cy + 6, def.desc, 16, UI.inkDim, 0).setWordWrapWidth(w - 48);
    label(this, cx - w / 2 + 24, cy + h / 2 - 24, enabled ? "TAP TO TAKE" : "slots full", 14, enabled ? UI.good : UI.inkFaint, 0);

    // rarity gem
    const gem = this.add.graphics();
    gem.fillStyle(rc, 1);
    gem.fillCircle(cx + w / 2 - 120, cy - h / 2 + 24, 7);

    if (!enabled) return;
    bg.setInteractive({ useHandCursor: true });
    bg.on("pointerover", () => bg.setFillStyle(UI.bgPanelLight));
    bg.on("pointerout", () => bg.setFillStyle(UI.bgPanel));
    bg.on("pointerup", () => this.take(def));
  }

  private take(def: CharmDef) {
    if (this.resolved) return;
    const ok = Store.run!.charms.add(def);
    if (!ok) {
      sfx("error");
      return;
    }
    sfx("skill");
    this.proceed();
  }

  private proceed() {
    if (this.resolved) return;
    this.resolved = true;
    const rm = Store.run!;
    const wasBoss = rm.selectedNode?.type === "boss";
    if (wasBoss) {
      const more = rm.nextFloor();
      if (!more) {
        Store.finalWin = true;
        Store.endRun(true);
        this.scene.start("GameOver");
        return;
      }
      Store.pendingJourneyBeat = "floor_cleared";
    }
    this.scene.start("Map");
  }
}
