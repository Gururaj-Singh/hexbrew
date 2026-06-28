import Phaser from "phaser";
import { GAME_W } from "../game/layout";
import { UI } from "../core/theme";
import { NodeType } from "../core/map";
import { MAX_CHAPTER } from "../systems/RunManager";

/** Mystery castle floor backdrop — climb from dungeon gate (bottom) to throne (top). */
export function drawCastleFloor(
  scene: Phaser.Scene,
  opts: { floor: number; endless: boolean; bottomY: number; topY: number },
): void {
  const { floor, endless, bottomY, topY } = opts;
  const g = scene.add.graphics().setDepth(0);

  // night sky gradient above the tower
  g.fillGradientStyle(0x0a0618, 0x0a0618, 0x1a1030, 0x120a22, 1);
  g.fillRect(0, 0, GAME_W, topY - 60);

  // outer castle walls
  g.fillStyle(0x2a2238, 1);
  g.fillRect(0, topY - 40, 72, bottomY - topY + 120);
  g.fillRect(GAME_W - 72, topY - 40, 72, bottomY - topY + 120);

  // wall stone texture lines
  g.lineStyle(1, 0x1a1428, 0.6);
  for (let y = topY; y < bottomY + 80; y += 28) {
    g.lineBetween(8, y, 64, y);
    g.lineBetween(GAME_W - 64, y, GAME_W - 8, y);
  }

  // floor interior — stone hall
  g.fillStyle(0x1c1530, 1);
  g.fillRect(72, topY - 20, GAME_W - 144, bottomY - topY + 100);

  // horizontal floor slabs (each row band)
  const bands = 7;
  for (let i = 0; i < bands; i++) {
    const t = i / (bands - 1);
    const y = bottomY + 40 - t * (bottomY - topY + 60);
    g.fillStyle(i % 2 === 0 ? 0x241a38 : 0x1e1630, 0.85);
    g.fillRect(80, y - 18, GAME_W - 160, 36);
    g.lineStyle(1, 0x3a2b55, 0.5);
    g.lineBetween(80, y + 18, GAME_W - 80, y + 18);
  }

  // dungeon gate at bottom (floor entry)
  const gateY = bottomY + 52;
  g.fillStyle(0x0d0820, 1);
  g.fillRoundedRect(GAME_W / 2 - 90, gateY - 10, 180, 70, 8);
  g.lineStyle(4, 0x6a4aa0, 0.9);
  g.strokeRoundedRect(GAME_W / 2 - 90, gateY - 10, 180, 70, 8);
  // arch
  g.fillStyle(0x120a22, 1);
  g.fillCircle(GAME_W / 2, gateY - 10, 50);
  g.lineStyle(3, 0x9a5cff, 0.7);
  g.strokeCircle(GAME_W / 2, gateY - 10, 50);
  // gate glow
  const glow = scene.add.circle(GAME_W / 2, gateY + 20, 40, 0x9a5cff, 0.15).setDepth(1);
  scene.tweens.add({ targets: glow, alpha: 0.35, duration: 1200, yoyo: true, repeat: -1 });

  // throne room at top
  g.fillStyle(0x3a1520, 0.9);
  g.fillRoundedRect(GAME_W / 2 - 100, topY - 70, 200, 56, 10);
  g.lineStyle(3, 0xb03a4a, 1);
  g.strokeRoundedRect(GAME_W / 2 - 100, topY - 70, 200, 56, 10);
  scene.add.text(GAME_W / 2, topY - 42, "THRONE", {
    fontFamily: "Georgia, serif",
    fontSize: "18px",
    color: "#ff9a7a",
  }).setOrigin(0.5).setDepth(2);

  // torches on walls
  for (const x of [52, GAME_W - 52]) {
    for (let ty = topY + 40; ty < bottomY; ty += 180) {
      drawTorch(scene, x, ty);
    }
  }

  // tower sidebar — stacked floors
  if (!endless) {
    drawTowerStack(scene, 28, 200, floor, MAX_CHAPTER);
  }

  // floor title plaque
  const plaque = endless ? `ENDLESS TOWER  F${floor}` : `MYSTERY CASTLE  FLOOR ${floor}`;
  scene.add.text(GAME_W / 2, 48, plaque, {
    fontFamily: "Georgia, serif",
    fontSize: endless ? "26px" : "30px",
    color: "#c8b8ff",
    stroke: "#1a0f2e",
    strokeThickness: 6,
  }).setOrigin(0.5).setDepth(5);
}

function drawTorch(scene: Phaser.Scene, x: number, y: number) {
  const g = scene.add.graphics().setDepth(2);
  g.fillStyle(0x6b4a2a, 1);
  g.fillRect(x - 4, y, 8, 20);
  const flame = scene.add.circle(x, y - 6, 8, 0xff8a3c, 0.9).setDepth(3);
  scene.tweens.add({ targets: flame, scale: 1.3, alpha: 0.6, duration: 400 + Math.random() * 200, yoyo: true, repeat: -1 });
}

function drawTowerStack(scene: Phaser.Scene, x: number, y: number, current: number, max: number) {
  const g = scene.add.graphics().setDepth(3);
  const h = 22;
  for (let f = max; f >= 1; f--) {
    const fy = y + (max - f) * (h + 6);
    const cleared = f < current;
    const active = f === current;
    g.fillStyle(cleared ? 0x2a4a3a : active ? 0x4a3170 : 0x1a1228, 1);
    g.fillRoundedRect(x - 14, fy, 28, h, 4);
    g.lineStyle(2, active ? 0xffd35e : 0x3a2b55, active ? 1 : 0.5);
    g.strokeRoundedRect(x - 14, fy, 28, h, 4);
    if (cleared) {
      scene.add.text(x, fy + h / 2, "✓", { fontSize: "14px", color: "#6ee07a" }).setOrigin(0.5).setDepth(4);
    } else {
      scene.add.text(x, fy + h / 2, `${f}`, { fontSize: "12px", color: active ? "#ffd35e" : "#6a5a8a" })
        .setOrigin(0.5).setDepth(4);
    }
  }
}

const ROOM_COLORS: Record<NodeType, number> = {
  battle: 0x4a3170,
  elite: 0x8a4020,
  boss: 0x6a1828,
  shop: 0x6a5a20,
  event: 0x204a6a,
  campfire: 0x1a4a30,
  bonus: 0x2a6a4a,
};

/** Castle chamber doorway for a map node. */
export function drawCastleRoom(
  scene: Phaser.Scene,
  x: number,
  y: number,
  type: NodeType,
  state: "done" | "active" | "locked",
  stars = 0,
): { g: Phaser.GameObjects.Graphics; hitR: number } {
  const color = ROOM_COLORS[type] ?? 0x4a3170;
  const w = type === "boss" ? 76 : 62;
  const h = type === "boss" ? 88 : 72;
  const g = scene.add.graphics().setDepth(5);

  if (state === "done") {
    g.fillStyle(0x1a3020, 1);
    g.fillRoundedRect(x - w / 2, y - h / 2, w, h, 8);
    g.lineStyle(2, 0x3a7a4a, 1);
    g.strokeRoundedRect(x - w / 2, y - h / 2, w, h, 8);
  } else if (state === "active") {
    g.fillStyle(color, 1);
    g.fillRoundedRect(x - w / 2, y - h / 2, w, h, 8);
    g.lineStyle(3, 0xffd35e, 1);
    g.strokeRoundedRect(x - w / 2, y - h / 2, w, h, 8);
    // door arch
    g.fillStyle(0x0d0820, 1);
    g.fillCircle(x, y - h / 2 + 4, w * 0.32);
  } else {
    g.fillStyle(0x1a1228, 1);
    g.fillRoundedRect(x - w / 2, y - h / 2, w, h, 8);
    g.lineStyle(2, UI.stroke, 0.8);
    g.strokeRoundedRect(x - w / 2, y - h / 2, w, h, 8);
  }

  if (stars > 0 && state === "done") {
    const starStr = "★".repeat(Math.min(3, stars));
    scene.add.text(x, y + h / 2 + 10, starStr, { fontSize: "12px", color: "#ffd35e" })
      .setOrigin(0.5).setDepth(6);
  }

  return { g, hitR: Math.max(w, h) / 2 + 4 };
}

/** Stone staircase path between two chambers. */
export function drawCastleStairs(
  scene: Phaser.Scene,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  live: boolean,
): void {
  const g = scene.add.graphics().setDepth(4);
  const steps = 5;
  g.lineStyle(live ? 5 : 3, live ? 0x8a7aaa : 0x3a2b55, live ? 0.95 : 0.45);
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const sx = x1 + (x2 - x1) * t;
    const sy = y1 + (y2 - y1) * t;
    g.fillStyle(live ? 0x3a2b55 : 0x1a1228, 0.8);
    g.fillRect(sx - 14, sy - 3, 28, 6);
  }
  g.lineBetween(x1, y1, x2, y2);
}
