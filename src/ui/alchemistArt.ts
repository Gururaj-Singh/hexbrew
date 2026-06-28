import Phaser from "phaser";

/**
 * Procedural "full model" busts for each alchemist, shown large on the
 * character-select screen. Drawn in local space centred at (0,0), ~150 radius.
 */

type DrawFn = (g: Phaser.GameObjects.Graphics) => void;

interface PortraitSpec {
  bg: number;
  accent: number;
  draw: DrawFn;
}

function bust(g: Phaser.GameObjects.Graphics, robe: number, robeDark: number) {
  // shoulders / robe
  g.fillStyle(robeDark, 1);
  g.fillRoundedRect(-110, 70, 220, 110, 40);
  g.fillStyle(robe, 1);
  g.fillRoundedRect(-96, 80, 192, 100, 36);
  // collar
  g.fillStyle(robeDark, 1);
  g.fillTriangle(-40, 80, 40, 80, 0, 140);
}

const PORTRAITS: Record<string, PortraitSpec> = {
  pyromancer: {
    bg: 0x3a1c18,
    accent: 0xff7a3c,
    draw: (g) => {
      g.fillStyle(0xff6a2a, 0.16);
      g.fillCircle(0, -10, 150);
      bust(g, 0xb33a2a, 0x7a261c);
      // flame crest above head
      g.fillStyle(0xffae3a, 1);
      g.fillTriangle(-26, -110, 26, -110, 0, -180);
      g.fillStyle(0xff5a2a, 1);
      g.fillTriangle(-14, -110, 14, -110, 0, -158);
      // head / hood
      g.fillStyle(0x8a2c20, 1);
      g.fillCircle(0, -40, 70);
      g.fillStyle(0xe8b98f, 1); // face
      g.fillCircle(0, -34, 50);
      // glowing eyes
      g.fillStyle(0xff7a2a, 1);
      g.fillCircle(-20, -38, 9);
      g.fillCircle(20, -38, 9);
      g.fillStyle(0xffe08a, 1);
      g.fillCircle(-20, -38, 4);
      g.fillCircle(20, -38, 4);
      // confident grin
      g.lineStyle(4, 0x6a3a2a, 1);
      g.beginPath();
      g.arc(0, -14, 18, 0.15 * Math.PI, 0.85 * Math.PI);
      g.strokePath();
    },
  },

  banker: {
    bg: 0x1c3a28,
    accent: 0xffd35e,
    draw: (g) => {
      g.fillStyle(0x2c7a4a, 0.16);
      g.fillCircle(0, -10, 150);
      bust(g, 0x244d36, 0x163524);
      // top hat
      g.fillStyle(0x14110f, 1);
      g.fillRect(-46, -150, 92, 64);
      g.fillRect(-72, -92, 144, 16);
      g.fillStyle(0xffd35e, 1);
      g.fillRect(-46, -100, 92, 10);
      // face
      g.fillStyle(0xe2bf95, 1);
      g.fillCircle(0, -34, 52);
      // monocle
      g.lineStyle(5, 0xffd35e, 1);
      g.strokeCircle(22, -34, 18);
      g.lineBetween(40, -34, 52, 6);
      // eyes
      g.fillStyle(0x241a12, 1);
      g.fillCircle(-22, -36, 7);
      g.fillCircle(22, -34, 7);
      // moustache
      g.fillStyle(0x3a2a1a, 1);
      g.fillEllipse(-14, -6, 26, 12);
      g.fillEllipse(14, -6, 26, 12);
      // coins
      g.fillStyle(0xffd35e, 1);
      g.fillCircle(-70, 120, 20);
      g.fillCircle(-44, 140, 16);
      g.lineStyle(3, 0xb8932f, 1);
      g.strokeCircle(-70, 120, 20);
    },
  },

  herbalist: {
    bg: 0x213a1c,
    accent: 0x6ee07a,
    draw: (g) => {
      g.fillStyle(0x6ee07a, 0.16);
      g.fillCircle(0, -10, 150);
      bust(g, 0x3a7a3f, 0x255227);
      // leafy crown
      g.fillStyle(0x4caf50, 1);
      for (let i = -2; i <= 2; i++) {
        g.fillEllipse(i * 30, -104, 30, 18);
      }
      g.fillStyle(0x6ee07a, 1);
      g.fillEllipse(0, -118, 28, 16);
      // hair
      g.fillStyle(0x6a4a2a, 1);
      g.fillCircle(0, -44, 66);
      // face
      g.fillStyle(0xe8c79b, 1);
      g.fillCircle(0, -34, 50);
      // kind eyes
      g.fillStyle(0x2a3a20, 1);
      g.fillCircle(-20, -38, 8);
      g.fillCircle(20, -38, 8);
      g.fillStyle(0xffffff, 0.8);
      g.fillCircle(-22, -40, 3);
      g.fillCircle(18, -40, 3);
      // smile
      g.lineStyle(4, 0x7a5a3a, 1);
      g.beginPath();
      g.arc(0, -16, 16, 0.1 * Math.PI, 0.9 * Math.PI);
      g.strokePath();
      // sprig
      g.fillStyle(0x6ee07a, 1);
      g.fillEllipse(64, 110, 18, 30);
    },
  },

  occultist: {
    bg: 0x2a1c3a,
    accent: 0xb479ff,
    draw: (g) => {
      g.fillStyle(0xb479ff, 0.16);
      g.fillCircle(0, -10, 150);
      bust(g, 0x3a2660, 0x241640);
      // hood
      g.fillStyle(0x2a1a4a, 1);
      g.fillTriangle(0, -150, 92, 30, -92, 30);
      // moon crest
      g.fillStyle(0xd9b8ff, 1);
      g.fillCircle(0, -118, 16);
      g.fillStyle(0x2a1a4a, 1);
      g.fillCircle(8, -122, 14);
      // face shadow
      g.fillStyle(0x120a22, 1);
      g.fillEllipse(0, -34, 84, 100);
      // glowing eyes
      g.fillStyle(0xb479ff, 1);
      g.fillCircle(-20, -38, 10);
      g.fillCircle(20, -38, 10);
      g.fillStyle(0xeadbff, 1);
      g.fillCircle(-20, -38, 4);
      g.fillCircle(20, -38, 4);
      // floating stars
      g.fillStyle(0xd9b8ff, 0.9);
      g.fillCircle(-66, -70, 3);
      g.fillCircle(70, -40, 4);
      g.fillCircle(-58, 10, 3);
    },
  },
};

export function alchemistAccent(id: string): number {
  return PORTRAITS[id]?.accent ?? 0x9a5cff;
}

export function drawAlchemistPortrait(
  scene: Phaser.Scene,
  id: string,
  x: number,
  y: number,
  radius = 150,
): Phaser.GameObjects.Container {
  const c = scene.add.container(x, y);
  const spec = PORTRAITS[id];
  const ring = scene.add.graphics();
  ring.fillStyle(spec ? spec.bg : 0x241a30, 1);
  ring.fillCircle(0, 0, 160);
  ring.lineStyle(5, spec ? spec.accent : 0x9a5cff, 1);
  ring.strokeCircle(0, 0, 160);
  c.add(ring);
  const g = scene.add.graphics();
  if (spec) spec.draw(g);
  c.add(g);
  c.setScale(radius / 160);
  return c;
}
