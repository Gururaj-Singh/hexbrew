import Phaser from "phaser";

/**
 * Procedural boss portraits drawn to match each boss's name/theme.
 * Each draw fn works in a local space centred at (0,0), roughly within a
 * 130px radius. Returned container can be positioned and scaled by callers.
 */

type DrawFn = (g: Phaser.GameObjects.Graphics, scene: Phaser.Scene, c: Phaser.GameObjects.Container) => void;

const PORTRAITS: Record<string, { bg: number; draw: DrawFn }> = {
  plague_rat: {
    bg: 0x33402a,
    draw: (g) => {
      // sickly aura
      g.fillStyle(0x7bbf3a, 0.18);
      g.fillCircle(0, 0, 120);
      // ears
      g.fillStyle(0x8a8f96, 1);
      g.fillCircle(-46, -64, 26);
      g.fillCircle(46, -64, 26);
      g.fillStyle(0xd8a3b0, 1);
      g.fillCircle(-46, -64, 13);
      g.fillCircle(46, -64, 13);
      // head
      g.fillStyle(0x9aa0a8, 1);
      g.fillCircle(0, -8, 66);
      // snout
      g.fillStyle(0xaab0b8, 1);
      g.fillTriangle(-30, 30, 30, 30, 0, 92);
      // nose
      g.fillStyle(0xe06a86, 1);
      g.fillCircle(0, 78, 9);
      // eyes (beady red)
      g.fillStyle(0x1a0e0e, 1);
      g.fillCircle(-26, -12, 12);
      g.fillCircle(26, -12, 12);
      g.fillStyle(0xff4b4b, 1);
      g.fillCircle(-26, -12, 5);
      g.fillCircle(26, -12, 5);
      // whiskers
      g.lineStyle(2, 0xdfe3e8, 0.8);
      for (const s of [-1, 1]) {
        g.lineBetween(s * 14, 60, s * 78, 46);
        g.lineBetween(s * 14, 70, s * 80, 70);
        g.lineBetween(s * 14, 80, s * 78, 92);
      }
    },
  },

  hollow_bride: {
    bg: 0x2a2740,
    draw: (g) => {
      // trailing veil
      g.fillStyle(0xe9e6f5, 0.92);
      g.fillTriangle(-92, 120, 92, 120, 0, -70);
      g.fillStyle(0xffffff, 1);
      g.fillCircle(0, -56, 40); // crown of veil
      // pale face
      g.fillStyle(0xcfc7da, 1);
      g.fillCircle(0, 6, 52);
      // hollow eye sockets
      g.fillStyle(0x120c1e, 1);
      g.fillCircle(-20, -2, 14);
      g.fillCircle(20, -2, 14);
      g.fillStyle(0x9a7bff, 0.8);
      g.fillCircle(-20, -2, 5);
      g.fillCircle(20, -2, 5);
      // sorrow mouth
      g.lineStyle(3, 0x3a2c4a, 1);
      g.strokeCircle(0, 50, 12);
      // wilted bouquet
      g.fillStyle(0x7a5a3a, 1);
      g.fillRect(-4, 70, 8, 44);
      g.fillStyle(0x6a4a6a, 1);
      g.fillCircle(-10, 70, 8);
      g.fillCircle(10, 72, 8);
      g.fillCircle(0, 64, 8);
    },
  },

  frost_warden: {
    bg: 0x16384a,
    draw: (g) => {
      g.fillStyle(0x8fdcff, 0.16);
      g.fillCircle(0, 0, 120);
      // crystal shards behind
      g.fillStyle(0x5fb8e6, 0.9);
      g.fillTriangle(-70, 90, -30, -90, 6, 70);
      g.fillTriangle(70, 90, 34, -96, -6, 70);
      // core crystal head (diamond)
      g.fillStyle(0xbfeaff, 1);
      g.fillPoints(
        [
          new Phaser.Geom.Point(0, -70),
          new Phaser.Geom.Point(56, 4),
          new Phaser.Geom.Point(0, 92),
          new Phaser.Geom.Point(-56, 4),
        ],
        true,
      );
      g.fillStyle(0x86cdf0, 1);
      g.fillTriangle(0, -70, 56, 4, 0, 10);
      // glowing eyes
      g.fillStyle(0x0a2a3a, 1);
      g.fillCircle(-20, -6, 11);
      g.fillCircle(20, -6, 11);
      g.fillStyle(0xeafdff, 1);
      g.fillCircle(-20, -6, 5);
      g.fillCircle(20, -6, 5);
      // frost spikes
      g.lineStyle(3, 0xffffff, 0.8);
      g.lineBetween(0, -70, 0, -100);
      g.lineBetween(-30, -40, -50, -60);
      g.lineBetween(30, -40, 50, -60);
    },
  },

  fog_seer: {
    bg: 0x232634,
    draw: (g) => {
      // fog swirls
      g.fillStyle(0xaab4c8, 0.14);
      g.fillCircle(-40, 40, 60);
      g.fillCircle(50, 20, 50);
      g.fillCircle(0, -30, 70);
      // cloak/hood
      g.fillStyle(0x3a3550, 1);
      g.fillPoints(
        [
          new Phaser.Geom.Point(0, -92),
          new Phaser.Geom.Point(74, 110),
          new Phaser.Geom.Point(-74, 110),
        ],
        true,
      );
      // hood opening (dark void)
      g.fillStyle(0x0b0a14, 1);
      g.fillEllipse(0, 0, 70, 96);
      // single all-seeing eye
      g.fillStyle(0xffffff, 0.95);
      g.fillEllipse(0, 0, 44, 26);
      g.fillStyle(0x6a4bd0, 1);
      g.fillCircle(0, 0, 13);
      g.fillStyle(0x0b0a14, 1);
      g.fillCircle(0, 0, 6);
    },
  },

  tax_collector: {
    bg: 0x2c3a2c,
    draw: (g) => {
      // top hat
      g.fillStyle(0x161616, 1);
      g.fillRect(-44, -96, 88, 56);
      g.fillRect(-66, -44, 132, 14);
      g.fillStyle(0x2c7a4a, 1);
      g.fillRect(-44, -54, 88, 10); // money-green band
      // face
      g.fillStyle(0xd9b48a, 1);
      g.fillCircle(0, 6, 54);
      // monocle
      g.lineStyle(4, 0xffd35e, 1);
      g.strokeCircle(22, 0, 18);
      g.lineBetween(40, 0, 54, 40);
      // eyes
      g.fillStyle(0x241a12, 1);
      g.fillCircle(-22, -2, 7);
      g.fillCircle(22, 0, 7);
      // smug moustache
      g.fillStyle(0x3a2a1a, 1);
      g.fillEllipse(-14, 30, 26, 12);
      g.fillEllipse(14, 30, 26, 12);
      // gold coin
      g.fillStyle(0xffd35e, 1);
      g.fillCircle(-44, 78, 20);
      g.lineStyle(3, 0xb8932f, 1);
      g.strokeCircle(-44, 78, 20);
    },
  },

  ash_baron: {
    bg: 0x3a1c18,
    draw: (g) => {
      g.fillStyle(0xff6a2a, 0.18);
      g.fillCircle(0, 0, 120);
      // ember crown
      g.fillStyle(0xff8a2a, 1);
      for (let i = -2; i <= 2; i++) {
        g.fillTriangle(i * 30 - 12, -56, i * 30 + 12, -56, i * 30, -104);
      }
      // dark skull
      g.fillStyle(0x2a2222, 1);
      g.fillCircle(0, -6, 60);
      g.fillRect(-44, -6, 88, 56);
      g.fillStyle(0x1a1414, 1);
      g.fillTriangle(-18, 60, 18, 60, 0, 92); // jaw point
      // glowing eyes
      g.fillStyle(0x000000, 1);
      g.fillCircle(-24, -10, 16);
      g.fillCircle(24, -10, 16);
      g.fillStyle(0xffae3a, 1);
      g.fillCircle(-24, -10, 8);
      g.fillCircle(24, -10, 8);
      // nose
      g.fillStyle(0x000000, 1);
      g.fillTriangle(-7, 16, 7, 16, 0, 34);
      // flame wisps
      g.lineStyle(3, 0xff7a2a, 0.9);
      g.lineBetween(-50, -30, -68, -54);
      g.lineBetween(50, -30, 68, -54);
    },
  },
};

export function drawBossPortrait(
  scene: Phaser.Scene,
  bossId: string,
  x: number,
  y: number,
  radius = 90,
): Phaser.GameObjects.Container {
  const c = scene.add.container(x, y);
  const spec = PORTRAITS[bossId];
  const ring = scene.add.graphics();
  ring.fillStyle(spec ? spec.bg : 0x241a30, 1);
  ring.fillCircle(0, 0, 130);
  ring.lineStyle(4, 0xb03a4a, 1);
  ring.strokeCircle(0, 0, 130);
  c.add(ring);

  const g = scene.add.graphics();
  if (spec) spec.draw(g, scene, c);
  c.add(g);

  c.setScale(radius / 130);
  return c;
}
