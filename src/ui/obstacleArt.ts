import Phaser from "phaser";
import { ObstacleKind } from "../engine/ObstacleLayer";

const S = 72;

export function obstacleKey(kind: ObstacleKind): string {
  return `obstacle_${kind}`;
}

export function generateObstacleTextures(scene: Phaser.Scene): void {
  const kinds: ObstacleKind[] = ["crate", "hoptoad", "coinchest"];
  for (const kind of kinds) {
    const key = obstacleKey(kind);
    if (scene.textures.exists(key)) continue;
    const g = scene.add.graphics();
    if (kind === "crate") {
      g.fillStyle(0x6b4a2a, 1);
      g.fillRoundedRect(4, 4, S - 8, S - 8, 8);
      g.lineStyle(3, 0x3d2814, 1);
      g.strokeRoundedRect(4, 4, S - 8, S - 8, 8);
      g.lineStyle(2, 0x9a6b3a, 0.8);
      g.lineBetween(8, S / 2, S - 8, S / 2);
      g.lineBetween(S / 2, 8, S / 2, S - 8);
    } else if (kind === "hoptoad") {
      g.fillStyle(0x3d8b4a, 1);
      g.fillEllipse(S / 2, S / 2 + 4, S * 0.7, S * 0.55);
      g.fillStyle(0xffe08a, 1);
      g.fillCircle(S / 2 - 10, S / 2 - 6, 6);
      g.fillCircle(S / 2 + 10, S / 2 - 6, 6);
      g.fillStyle(0x1a1a1a, 1);
      g.fillCircle(S / 2 - 10, S / 2 - 6, 3);
      g.fillCircle(S / 2 + 10, S / 2 - 6, 3);
    } else {
      g.fillStyle(0x4a3170, 1);
      g.fillRoundedRect(6, 10, S - 12, S - 16, 10);
      g.lineStyle(3, 0xffd35e, 1);
      g.strokeRoundedRect(6, 10, S - 12, S - 16, 10);
      g.fillStyle(0xffd35e, 1);
      g.fillCircle(S / 2, S / 2 + 2, 10);
    }
    g.generateTexture(key, S, S);
    g.destroy();
  }
}

export function drawFamiliarIcon(scene: Phaser.Scene, id: string, x: number, y: number, size: number) {
  const g = scene.add.graphics();
  const colors: Record<string, number> = {
    moon_owl: 0xc8b8ff,
    shadow_cat: 0x6a5a8a,
    hop_toad: 0x4a9a5a,
    ember_phoenix: 0xff6a3a,
    viper: 0x7acc4a,
    griffin: 0xffd35e,
  };
  g.fillStyle(colors[id] ?? 0x9a5cff, 1);
  g.fillCircle(0, 0, size / 2);
  g.lineStyle(2, 0xffffff, 0.6);
  g.strokeCircle(0, 0, size / 2);
  const c = scene.add.container(x, y, [g]);
  return c;
}
