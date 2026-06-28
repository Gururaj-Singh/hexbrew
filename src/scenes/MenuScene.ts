import Phaser from "phaser";
import { GAME_W } from "../game/layout";
import { UI } from "../core/theme";
import { label } from "../ui/widgets";
import { Store } from "../game/store";
import { drawBackdrop } from "../ui/backdrop";
import { sfx, isMuted, setMuted } from "../ui/sound";
import { DailyBrew } from "../systems/DailyBrew";
import { JourneyNarrator } from "../systems/JourneyNarrator";
import { Lives } from "../systems/Lives";
import { NARRATIVE } from "../data/narrative";
import { gameText } from "../ui/typography";
import { showMasterTutorial } from "../ui/masterTutorial";
import { buildMenuHub, MenuHubHandle } from "../ui/menuHub";
import { PlayerProfile } from "../systems/PlayerProfile";
import { TreasureVault } from "../systems/TreasureVault";

/** Clash Royale–style main hub with treasure vault, resource bar, and battle dock. */
export class MenuScene extends Phaser.Scene {
  private muteText!: Phaser.GameObjects.Text;
  private hub?: MenuHubHandle;
  private refreshTimer?: Phaser.Time.TimerEvent;

  constructor() {
    super("Menu");
  }

  init(data: { showTutorial?: boolean }) {
    this.registry.set("showTutorial", !!data?.showTutorial);
  }

  create() {
    drawBackdrop(this);
    Store.meta = Lives.sync(Store.meta);
    Store.meta = PlayerProfile.ensureDefaults(Store.meta);
    Store.meta = TreasureVault.ensure(Store.meta);

    // Title watermark behind hub
    gameText(this, GAME_W / 2, 28, NARRATIVE.gameName, "caption").setAlpha(0.55).setDepth(1);

    this.hub = buildMenuHub(this, {
      onBattle: () => this.startMode("adventure"),
      onMode: (mode) => this.startMode(mode),
      onNav: (dest) => this.nav(dest),
      onMetaChange: () => {
        Store.meta = TreasureVault.ensure(Store.meta);
      },
    });

    // Mute toggle (top-right corner)
    this.muteText = label(this, GAME_W - 44, 56, "", 28, UI.inkDim).setDepth(20);
    this.updateMute();
    this.add.rectangle(GAME_W - 44, 56, 56, 56, 0xffffff, 0.001)
      .setInteractive({ useHandCursor: true })
      .setDepth(20)
      .on("pointerup", () => {
        setMuted(!isMuted());
        this.updateMute();
        if (!isMuted()) sfx("click");
      });

    this.maybeDailyBrew();

    // Refresh chest timers every second
    this.refreshTimer = this.time.addEvent({
      delay: 1000,
      loop: true,
      callback: () => this.hub?.refresh(),
    });

    if (this.registry.get("showTutorial") || !Store.meta.seenMasterTutorial) {
      this.registry.set("showTutorial", false);
      this.time.delayedCall(500, () => {
        showMasterTutorial(this, () => {});
      });
    }
  }

  shutdown() {
    this.refreshTimer?.remove(false);
    this.hub?.destroy();
    this.hub = undefined;
  }

  private startMode(mode: "adventure" | "endless" | "special" | "rush") {
    if (mode === "rush") {
      this.scene.start("WitchMatch");
      return;
    }
    Store.mode = mode === "special" ? "special" : mode === "endless" ? "endless" : "adventure";
    this.scene.start("Setup", { endless: mode === "endless", special: mode === "special" });
  }

  private nav(dest: "familiars" | "spells" | "tree" | "achievements" | "settings" | "howto") {
    switch (dest) {
      case "familiars":
        void JourneyNarrator.tryBeat(this, "familiars_intro");
        this.scene.start("FamiliarDen");
        break;
      case "spells":
        void JourneyNarrator.tryBeat(this, "spells_intro");
        this.scene.start("SpellBook");
        break;
      case "tree":
        this.scene.start("SkillTree");
        break;
      case "achievements":
        this.scene.start("Achievements");
        break;
      case "settings":
        this.scene.start("Settings", { from: "Menu" });
        break;
      case "howto":
        this.scene.start("Intro", { fromMenu: true });
        break;
    }
  }

  private maybeDailyBrew() {
    if (!DailyBrew.canClaim()) return;
    DailyBrew.claim();
    this.time.delayedCall(400, () => {
      void JourneyNarrator.tryBeat(this, "daily_brew");
      label(this, GAME_W / 2, 900,
        `Daily Brew  +${DailyBrew.bonusGold()} Gold  +${DailyBrew.bonusEssence()} Essence`,
        20, UI.gold)
        .setStroke("#1a0f2e", 6)
        .setDepth(30);
      this.hub?.refresh();
    });
  }

  private updateMute() {
    this.muteText.setText(isMuted() ? "[x]" : "[o]");
  }
}
