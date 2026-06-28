import Phaser from "phaser";
import { GAME_W, GAME_H } from "./game/layout";
import { UI } from "./core/theme";
import { BootScene } from "./scenes/BootScene";
import { IntroScene } from "./scenes/IntroScene";
import { MenuScene } from "./scenes/MenuScene";
import { SetupScene } from "./scenes/SetupScene";
import { MapScene } from "./scenes/MapScene";
import { BoardScene } from "./scenes/BoardScene";
import { ShopScene } from "./scenes/ShopScene";
import { EventScene } from "./scenes/EventScene";
import { RewardScene } from "./scenes/RewardScene";
import { GameOverScene } from "./scenes/GameOverScene";
import { SkillTreeScene } from "./scenes/SkillTreeScene";
import { SettingsScene } from "./scenes/SettingsScene";
import { WitchMatchScene } from "./scenes/WitchMatchScene";
import { AchievementsScene } from "./scenes/AchievementsScene";
import { FamiliarDenScene } from "./scenes/FamiliarDenScene";
import { SpellBookScene } from "./scenes/SpellBookScene";
import { initSound } from "./ui/sound";
import { initMobileShell } from "./mobile/init";

initSound();
void initMobileShell();

const config: Phaser.Types.Core.GameConfig = {
  type: Phaser.AUTO,
  parent: "game",
  backgroundColor: UI.bg,
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
    width: GAME_W,
    height: GAME_H,
  },
  dom: {
    createContainer: true,
  },
  render: {
    antialias: true,
    roundPixels: false,
  },
  scene: [
    BootScene,
    IntroScene,
    MenuScene,
    SetupScene,
    MapScene,
    BoardScene,
    ShopScene,
    EventScene,
    RewardScene,
    GameOverScene,
    SkillTreeScene,
    SettingsScene,
    WitchMatchScene,
    AchievementsScene,
    FamiliarDenScene,
    SpellBookScene,
  ],
};

const game = new Phaser.Game(config);

if (import.meta.env.DEV) {
  (window as unknown as { game: Phaser.Game }).game = game;
}
