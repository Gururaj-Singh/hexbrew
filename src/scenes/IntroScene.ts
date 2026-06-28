import Phaser from "phaser";
import { GAME_W, GAME_H } from "../game/layout";
import { makeButton } from "../ui/widgets";
import { gameText, wrapBody } from "../ui/typography";
import { Store } from "../game/store";
import { SaveSystem } from "../systems/SaveSystem";
import { NARRATIVE } from "../data/narrative";
import { sfx } from "../ui/sound";

/** Shadow Fight 2–style cinematic launch intro (one-time). */
interface CinematicBeat {
  line: string;
  sub?: string;
  pause?: number;
}

const CINEMATIC: CinematicBeat[] = [
  { line: "Long ago, the Guild of Hexbrewers guarded the realm…", pause: 2200 },
  { line: "…until the Mystery Castle rose from the mist.", pause: 2000 },
  { line: "Its floors are sealed by ancient curses.", pause: 1800 },
  { line: "Only matching potions can infuse enough essence to break them.", pause: 2200 },
  { line: "You are the last brewer who remembers the art.", pause: 2000 },
  { line: "Ascend. Shatter every seal. Reclaim the throne.", sub: "— Morgana", pause: 2800 },
];

export class IntroScene extends Phaser.Scene {
  private fromMenu = false;
  private beat = 0;
  private lineText!: Phaser.GameObjects.Text;
  private subText!: Phaser.GameObjects.Text;
  private vignette!: Phaser.GameObjects.Graphics;

  constructor() {
    super("Intro");
  }

  init(data: { fromMenu?: boolean }) {
    this.fromMenu = !!data?.fromMenu;
    this.beat = 0;
  }

  create() {
    // cinematic backdrop
    const bg = this.add.graphics();
    bg.fillGradientStyle(0x05030c, 0x05030c, 0x1a0a28, 0x0a0614, 1);
    bg.fillRect(0, 0, GAME_W, GAME_H);

    // castle silhouette
    const castle = this.add.graphics().setAlpha(0.35);
    castle.fillStyle(0x1a1228, 1);
    castle.fillTriangle(GAME_W / 2, 180, GAME_W / 2 - 280, GAME_H - 100, GAME_W / 2 + 280, GAME_H - 100);
    castle.fillRect(GAME_W / 2 - 120, 280, 240, GAME_H - 380);
    for (let i = 0; i < 5; i++) {
      castle.fillStyle(0xffd35e, 0.15);
      castle.fillRect(GAME_W / 2 - 90 + i * 40, 320 + i * 90, 24, 36);
    }

    this.vignette = this.add.graphics();
    this.vignette.fillStyle(0x000000, 0.45);
    this.vignette.fillRect(0, 0, GAME_W, 120);
    this.vignette.fillRect(0, GAME_H - 160, GAME_W, 160);

    gameText(this, GAME_W / 2, 72, NARRATIVE.gameName, "title");
    gameText(this, GAME_W / 2, 128, NARRATIVE.tagline, "caption");

    this.lineText = wrapBody(gameText(this, GAME_W / 2, GAME_H / 2 - 20, "", "body"), GAME_W - 100).setAlpha(0);
    this.subText = gameText(this, GAME_W / 2, GAME_H / 2 + 80, "", "gold").setAlpha(0);

    if (this.fromMenu) {
      makeButton(this, GAME_W / 2, GAME_H - 100, "BACK TO MENU", () => this.finish(), {
        width: 320, height: 58, fontSize: 20, fill: 0x3a2b55,
      });
      this.showHowToPlay();
      return;
    }

    makeButton(this, GAME_W - 110, 56, "SKIP", () => this.finish(), {
      width: 140, height: 48, fontSize: 17, fill: 0x3a2b55,
    });

    this.time.delayedCall(400, () => this.playBeat());
  }

  /** Full how-to from menu (non-cinematic pages). */
  private showHowToPlay() {
    const pages = [
      {
        t: "SHATTER THE SEALS",
        b: "Each castle chamber holds a cursed seal. Match potions to gather essence and break it before your Arcane Moves run out.",
      },
      {
        t: "CLIMB THE CASTLE",
        b: "Choose chambers on the map. Shops sell relics, hearths restore you, elites guard rare charms, and the throne room holds the floor guardian.",
      },
      {
        t: "ROGUELITE POWER",
        b: "Charms stack across the run. Interest pays on leftover coin. Every floor grows harder — plan your path like a true roguelike ascent.",
      },
    ];
    let p = 0;
    const title = gameText(this, GAME_W / 2, 280, pages[0].t, "heading");
    const body = wrapBody(gameText(this, GAME_W / 2, 480, pages[0].b, "body"), GAME_W - 120);
    makeButton(this, GAME_W / 2, GAME_H - 200, "NEXT", () => {
      p++;
      if (p >= pages.length) {
        this.finish();
        return;
      }
      title.setText(pages[p].t);
      body.setText(pages[p].b);
    }, { width: 280, height: 56, fontSize: 20 });
  }

  private playBeat() {
    if (this.beat >= CINEMATIC.length) {
      this.finish();
      return;
    }
    const b = CINEMATIC[this.beat];
    sfx("cascade", this.beat);
    this.lineText.setText(b.line).setAlpha(0);
    this.subText.setText(b.sub ?? "").setAlpha(0);
    this.tweens.add({
      targets: [this.lineText, this.subText],
      alpha: 1,
      duration: 600,
      ease: "Cubic.out",
      onComplete: () => {
        this.time.delayedCall(b.pause ?? 2000, () => {
          this.tweens.add({
            targets: [this.lineText, this.subText],
            alpha: 0,
            duration: 400,
            onComplete: () => {
              this.beat++;
              this.playBeat();
            },
          });
        });
      },
    });
  }

  private finish() {
    if (this.fromMenu) {
      this.scene.start("Menu");
      return;
    }
    Store.meta = { ...Store.meta, seenIntro: true, seenLaunchCinematic: true };
    SaveSystem.save(Store.meta);
    if (Store.meta.seenMasterTutorial) {
      this.scene.start("Menu");
    } else {
      this.scene.start("Menu", { showTutorial: true });
    }
  }
}
