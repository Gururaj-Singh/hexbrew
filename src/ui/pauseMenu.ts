import Phaser from "phaser";
import { GAME_W, GAME_H } from "../game/layout";
import { UI } from "../core/theme";
import { makeButton, label } from "../ui/widgets";

/** In-run pause overlay — essential for mobile. */
export function showPauseMenu(
  scene: Phaser.Scene,
  onResume: () => void,
  onQuit: () => void,
): () => void {
  const depth = 90;
  const objs: Phaser.GameObjects.GameObject[] = [];

  const dim = scene.add.graphics().setDepth(depth);
  dim.fillStyle(0x05030c, 0.88);
  dim.fillRect(0, 0, GAME_W, GAME_H);
  objs.push(dim);

  objs.push(
    label(scene, GAME_W / 2, GAME_H / 2 - 160, "PAUSED", 48, UI.accentText)
      .setDepth(depth + 1)
      .setStroke("#1a0f2e", 8),
    label(scene, GAME_W / 2, GAME_H / 2 - 100, "The cauldron simmers...", 18, UI.inkDim).setDepth(depth + 1),
  );

  const close = () => {
    objs.forEach((o) => o.destroy());
    resume.destroy();
    quit.destroy();
  };

  const resume = makeButton(scene, GAME_W / 2, GAME_H / 2, "RESUME", () => {
    close();
    onResume();
  }, { width: 360, height: 72, fontSize: 26, fill: 0x2c7a4a }).setDepth(depth + 2);

  const quit = makeButton(scene, GAME_W / 2, GAME_H / 2 + 96, "QUIT TO MENU", () => {
    close();
    onQuit();
  }, { width: 360, height: 64, fontSize: 22, fill: 0x6a2530 }).setDepth(depth + 2);

  return close;
}
