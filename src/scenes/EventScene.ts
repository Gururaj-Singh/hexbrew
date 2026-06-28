import Phaser from "phaser";
import { GAME_W, GAME_H } from "../game/layout";
import { UI } from "../core/theme";
import { makeButton, label } from "../ui/widgets";
import { Store } from "../game/store";
import { drawBackdrop } from "../ui/backdrop";
import { sfx } from "../ui/sound";
import { JourneyNarrator } from "../systems/JourneyNarrator";
import { EVENTS, CAMPFIRE, EventDef, EventOption, EventCtx } from "../data/events";

export class EventScene extends Phaser.Scene {
  private isCampfire = false;
  private def!: EventDef;
  private resolved = false;

  constructor() {
    super("Event");
  }

  init(data: { campfire?: boolean }) {
    this.isCampfire = !!data?.campfire;
    this.resolved = false;
  }

  create() {
    drawBackdrop(this);
    const rng = Store.run!.run.rng;
    this.def = this.isCampfire ? CAMPFIRE : EVENTS[rng.int(0, EVENTS.length - 1)];

    label(this, GAME_W / 2, 120, this.def.title, 36, UI.gold)
      .setWordWrapWidth(GAME_W - 100)
      .setAlign("center");

    const art = this.add.container(GAME_W / 2, 320);
    this.drawArt(art, this.def.art);

    label(this, GAME_W / 2, 470, this.def.text, 20, UI.ink)
      .setWordWrapWidth(GAME_W - 120)
      .setAlign("center");

    this.renderOptions();
    void JourneyNarrator.tryBeat(this, this.isCampfire ? "campfire_intro" : "event_intro");
  }

  private ctx(): EventCtx {
    const rm = Store.run!;
    return {
      run: rm.run,
      addCharm: (def) => rm.charms.add(def),
      ownedCharmIds: () => new Set(rm.run.charms.map((c) => c.def.id)),
    };
  }

  private renderOptions() {
    const opts = this.def.options;
    const baseY = 660;
    const gap = 116;
    opts.forEach((opt, i) => {
      const y = baseY + i * gap;
      const enabled = opt.enabled ? opt.enabled(this.ctx()) : true;
      makeButton(this, GAME_W / 2, y, opt.label, () => this.pick(opt), {
        width: 520,
        height: 64,
        fontSize: 23,
        fill: 0x4a3170,
        disabled: !enabled,
      });
      if (opt.desc) {
        label(this, GAME_W / 2, y + 44, opt.desc, 14, enabled ? UI.inkDim : UI.inkFaint)
          .setWordWrapWidth(GAME_W - 140)
          .setAlign("center");
      }
    });
  }

  private pick(opt: EventOption) {
    if (this.resolved) return;
    this.resolved = true;
    const result = opt.apply(this.ctx());
    sfx("select");

    // dim out the options and show the result + continue
    const veil = this.add.graphics().setDepth(20);
    veil.fillStyle(0x05030c, 0.82);
    veil.fillRect(0, 600, GAME_W, GAME_H - 600);

    label(this, GAME_W / 2, 760, result, 22, UI.accentText)
      .setWordWrapWidth(GAME_W - 140)
      .setAlign("center")
      .setDepth(21);

    makeButton(this, GAME_W / 2, GAME_H - 150, "CONTINUE", () => this.finish(), {
      width: 420,
      height: 72,
      fontSize: 26,
      fill: 0x2c7a4a,
    }).setDepth(21);
  }

  private finish() {
    Store.run!.resolveSelected();
    this.scene.start("Map");
  }

  // ---- decorative art ------------------------------------------------------

  private drawArt(c: Phaser.GameObjects.Container, kind: EventDef["art"]) {
    const g = this.add.graphics();
    c.add(g);
    switch (kind) {
      case "fountain":
        g.fillStyle(0x49b6ff, 0.18);
        g.fillCircle(0, 0, 120);
        g.fillStyle(0x2a3a5a, 1);
        g.fillEllipse(0, 60, 200, 50);
        g.fillStyle(0x9fe0ff, 1);
        g.fillRect(-8, -90, 16, 150);
        g.fillStyle(0x9fe0ff, 0.8);
        g.fillCircle(0, -90, 22);
        break;
      case "gamble":
        g.fillStyle(0xffd35e, 0.16);
        g.fillCircle(0, 0, 120);
        g.fillStyle(0xefe7ff, 1);
        g.fillRoundedRect(-70, -50, 70, 110, 8);
        g.fillRoundedRect(0, -50, 70, 110, 8);
        g.fillStyle(0xb03a4a, 1);
        g.fillCircle(-35, 5, 16);
        g.fillStyle(0x2a1730, 1);
        g.fillCircle(35, 5, 16);
        break;
      case "relic":
        g.fillStyle(0x9a5cff, 0.2);
        g.fillCircle(0, 0, 120);
        g.fillStyle(0x9a5cff, 1);
        g.fillPoints(
          [
            new Phaser.Geom.Point(0, -70),
            new Phaser.Geom.Point(54, 0),
            new Phaser.Geom.Point(0, 70),
            new Phaser.Geom.Point(-54, 0),
          ],
          true,
        );
        g.fillStyle(0xffffff, 0.5);
        g.fillTriangle(0, -70, 54, 0, 0, 0);
        break;
      case "reagent":
        g.fillStyle(0x6ee07a, 0.16);
        g.fillCircle(0, 0, 120);
        g.fillStyle(0x2a2238, 1);
        g.fillRect(-10, -80, 20, 30);
        g.fillStyle(0x12101c, 1);
        g.fillCircle(0, 0, 60);
        g.fillStyle(0x6ee07a, 1);
        g.fillCircle(0, 0, 50);
        break;
      case "cache":
        g.fillStyle(0xffd35e, 0.16);
        g.fillCircle(0, 0, 120);
        g.fillStyle(0x5a3a1a, 1);
        g.fillRoundedRect(-80, -40, 160, 100, 10);
        g.fillStyle(0x8a5a2a, 1);
        g.fillRoundedRect(-80, -40, 160, 30, 8);
        g.fillStyle(0xffd35e, 1);
        g.fillCircle(0, 10, 12);
        break;
      case "campfire":
        g.fillStyle(0xff7a4d, 0.18);
        g.fillCircle(0, 0, 120);
        g.fillStyle(0x5a3a1a, 1);
        g.fillRect(-70, 50, 140, 14);
        g.fillStyle(0xff9a3c, 1);
        g.fillTriangle(-40, 50, 40, 50, 0, -60);
        g.fillStyle(0xffd35e, 1);
        g.fillTriangle(-20, 50, 20, 50, 0, -10);
        break;
    }
  }
}
