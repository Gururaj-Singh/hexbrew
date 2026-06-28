import Phaser from "phaser";
import { GAME_W, GAME_H } from "../game/layout";

/** Shared atmospheric backdrop: gradient + drifting cauldron bubbles. */
export function drawBackdrop(scene: Phaser.Scene): void {
  const g = scene.add.graphics();
  g.fillGradientStyle(0x1a0f2e, 0x1a0f2e, 0x070410, 0x140a22, 1);
  g.fillRect(0, 0, GAME_W, GAME_H);

  // faint vignette glow near top (the cauldron light)
  const glow = scene.add.graphics();
  glow.fillStyle(0x6a3fb0, 0.18);
  glow.fillCircle(GAME_W / 2, 140, 360);

  for (let i = 0; i < 14; i++) {
    const x = Phaser.Math.Between(20, GAME_W - 20);
    const y = Phaser.Math.Between(0, GAME_H);
    const r = Phaser.Math.Between(3, 9);
    const bubble = scene.add.circle(x, y, r, 0x9a5cff, 0.12);
    scene.tweens.add({
      targets: bubble,
      y: y - Phaser.Math.Between(120, 320),
      alpha: 0,
      duration: Phaser.Math.Between(4000, 9000),
      delay: Phaser.Math.Between(0, 4000),
      repeat: -1,
      onRepeat: () => {
        bubble.y = GAME_H + 20;
        bubble.x = Phaser.Math.Between(20, GAME_W - 20);
        bubble.setAlpha(0.12);
      },
    });
  }
}
