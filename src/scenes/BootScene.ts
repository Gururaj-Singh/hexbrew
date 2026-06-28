import Phaser from "phaser";
import { generateTileTextures } from "../ui/tiles";
import { generateIcons } from "../ui/icons";
import { generateObstacleTextures } from "../ui/obstacleArt";
import { Store } from "../game/store";
import { PlayerProfile } from "../systems/PlayerProfile";

export class BootScene extends Phaser.Scene {
  constructor() {
    super("Boot");
  }

  create() {
    generateTileTextures(this);
    generateIcons(this);
    generateObstacleTextures(this);
    Store.meta = PlayerProfile.ensureDefaults(Store.meta);
    const loading = document.getElementById("loading");
    if (loading) loading.style.display = "none";
    this.scene.start(Store.meta.seenIntro ? "Menu" : "Intro");
  }
}
