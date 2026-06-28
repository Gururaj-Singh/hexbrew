import Phaser from "phaser";

/**
 * Procedurally generated icon textures: the three currencies/actions
 * (coin, essence, dice) and a themed bottle icon for every potion. Generated
 * once at boot so they can be used as Images and flung around in animations.
 */

export const ICON = {
  coin: "icon_coin",
  essence: "icon_essence",
  dice: "icon_dice",
  gem: "icon_gem",
};

export function potionIconKey(id: string): string {
  return `picon_${id}`;
}

const SZ = 64;

function drawCoin(g: Phaser.GameObjects.Graphics) {
  const c = SZ / 2;
  g.fillStyle(0xffd35e, 1);
  g.fillCircle(c, c, 26);
  g.fillStyle(0xb8870f, 1);
  g.fillCircle(c, c, 26);
  g.fillStyle(0xffd35e, 1);
  g.fillCircle(c, c, 21);
  g.fillStyle(0xfff0b8, 1);
  g.fillCircle(c, c, 21);
  g.fillStyle(0xe0a82a, 1);
  g.fillCircle(c, c, 16);
  // sparkle
  g.fillStyle(0xffffff, 0.9);
  g.fillCircle(c - 7, c - 7, 4);
  // "alchemy" rune notch
  g.fillStyle(0x8a5a0f, 1);
  g.fillRect(c - 3, c - 9, 6, 18);
  g.fillRect(c - 9, c - 3, 18, 6);
}

function drawGem(g: Phaser.GameObjects.Graphics) {
  const c = SZ / 2;
  g.fillStyle(0x49b6ff, 0.2);
  g.fillCircle(c, c, 28);
  g.fillStyle(0x2a8ad8, 1);
  g.fillPoints(
    [
      new Phaser.Geom.Point(c, c - 22),
      new Phaser.Geom.Point(c + 18, c),
      new Phaser.Geom.Point(c, c + 22),
      new Phaser.Geom.Point(c - 18, c),
    ],
    true,
  );
  g.fillStyle(0x9fe0ff, 0.85);
  g.fillPoints(
    [
      new Phaser.Geom.Point(c, c - 14),
      new Phaser.Geom.Point(c + 10, c - 2),
      new Phaser.Geom.Point(c, c + 10),
      new Phaser.Geom.Point(c - 10, c - 2),
    ],
    true,
  );
}

function drawEssence(g: Phaser.GameObjects.Graphics) {
  const c = SZ / 2;
  g.fillStyle(0xb479ff, 0.25);
  g.fillCircle(c, c, 30);
  // faceted gem (teardrop diamond)
  g.fillStyle(0x7a3fd0, 1);
  g.fillPoints(
    [
      new Phaser.Geom.Point(c, c - 24),
      new Phaser.Geom.Point(c + 18, c - 2),
      new Phaser.Geom.Point(c, c + 26),
      new Phaser.Geom.Point(c - 18, c - 2),
    ],
    true,
  );
  g.fillStyle(0xc89bff, 1);
  g.fillTriangle(c, c - 24, c + 18, c - 2, c, c);
  g.fillStyle(0xeadbff, 1);
  g.fillTriangle(c, c - 24, c - 18, c - 2, c, c - 4);
  // glints
  g.fillStyle(0xffffff, 0.85);
  g.fillCircle(c - 6, c - 10, 2.5);
}

function drawDice(g: Phaser.GameObjects.Graphics) {
  const c = SZ / 2;
  g.fillStyle(0xefe7ff, 1);
  g.fillRoundedRect(c - 22, c - 22, 44, 44, 10);
  g.lineStyle(3, 0x7a6a9a, 1);
  g.strokeRoundedRect(c - 22, c - 22, 44, 44, 10);
  g.fillStyle(0x2a1730, 1);
  const o = 11;
  // five-face pips
  [[-o, -o], [o, -o], [0, 0], [-o, o], [o, o]].forEach(([dx, dy]) => g.fillCircle(c + dx, c + dy, 4.5));
}

interface PotionStyle {
  liquid: number;
  symbol: (g: Phaser.GameObjects.Graphics, cx: number, cy: number) => void;
}

function star(g: Phaser.GameObjects.Graphics, cx: number, cy: number, r: number) {
  const pts: Phaser.Geom.Point[] = [];
  for (let i = 0; i < 10; i++) {
    const rad = i % 2 === 0 ? r : r * 0.45;
    const a = (Math.PI / 5) * i - Math.PI / 2;
    pts.push(new Phaser.Geom.Point(cx + rad * Math.cos(a), cy + rad * Math.sin(a)));
  }
  g.fillPoints(pts, true);
}

const POTION_STYLES: Record<string, PotionStyle> = {
  surge_brew: {
    liquid: 0xffd35e,
    symbol: (g, cx, cy) => {
      g.fillStyle(0xffffff, 1);
      g.fillPoints(
        [
          new Phaser.Geom.Point(cx + 4, cy - 14),
          new Phaser.Geom.Point(cx - 8, cy + 2),
          new Phaser.Geom.Point(cx - 1, cy + 2),
          new Phaser.Geom.Point(cx - 4, cy + 14),
          new Phaser.Geom.Point(cx + 9, cy - 4),
          new Phaser.Geom.Point(cx + 1, cy - 4),
        ],
        true,
      );
    },
  },
  transmute: {
    liquid: 0xffcf5e,
    symbol: (g, cx, cy) => {
      g.fillStyle(0xffffff, 1);
      star(g, cx, cy, 13);
    },
  },
  crystallize: {
    liquid: 0x9fe0ff,
    symbol: (g, cx, cy) => {
      g.fillStyle(0xffffff, 1);
      g.fillPoints(
        [
          new Phaser.Geom.Point(cx, cy - 14),
          new Phaser.Geom.Point(cx + 11, cy),
          new Phaser.Geom.Point(cx, cy + 14),
          new Phaser.Geom.Point(cx - 11, cy),
        ],
        true,
      );
    },
  },
  stir_the_pot: {
    liquid: 0xb479ff,
    symbol: (g, cx, cy) => {
      g.lineStyle(4, 0xffffff, 1);
      g.beginPath();
      g.arc(cx, cy, 11, -0.4 * Math.PI, 1.3 * Math.PI);
      g.strokePath();
      g.fillStyle(0xffffff, 1);
      g.fillTriangle(cx + 11, cy - 8, cx + 16, cy - 2, cx + 6, cy - 2);
    },
  },
  purge: {
    liquid: 0x6ee07a,
    symbol: (g, cx, cy) => {
      g.lineStyle(5, 0xffffff, 1);
      g.lineBetween(cx - 10, cy - 10, cx + 10, cy + 10);
      g.lineBetween(cx + 10, cy - 10, cx - 10, cy + 10);
    },
  },
  windfall: {
    liquid: 0xffd35e,
    symbol: (g, cx, cy) => {
      g.fillStyle(0xffffff, 1);
      g.fillCircle(cx, cy, 11);
      g.fillStyle(0xffd35e, 1);
      g.fillCircle(cx, cy, 7);
    },
  },
};

function drawPotion(g: Phaser.GameObjects.Graphics, style: PotionStyle) {
  const cx = SZ / 2;
  const cy = SZ / 2 + 6;
  // neck + cork
  g.fillStyle(0x2a2238, 1);
  g.fillRect(cx - 7, cy - 32, 14, 16);
  g.fillStyle(0xcaa06a, 1);
  g.fillRoundedRect(cx - 9, cy - 40, 18, 12, 3);
  // glass body
  g.fillStyle(0x12101c, 1);
  g.fillCircle(cx, cy, 24);
  // liquid
  g.fillStyle(style.liquid, 1);
  g.fillCircle(cx, cy, 20);
  g.fillStyle(0xffffff, 0.18);
  g.fillEllipse(cx - 7, cy - 8, 12, 8);
  // symbol
  style.symbol(g, cx, cy);
}

export function generateIcons(scene: Phaser.Scene): void {
  const make = (key: string, draw: (g: Phaser.GameObjects.Graphics) => void) => {
    if (scene.textures.exists(key)) return;
    const g = scene.add.graphics();
    draw(g);
    g.generateTexture(key, SZ, SZ);
    g.destroy();
  };

  make(ICON.coin, drawCoin);
  make(ICON.gem, drawGem);
  make(ICON.essence, drawEssence);
  make(ICON.dice, drawDice);

  for (const [id, style] of Object.entries(POTION_STYLES)) {
    make(potionIconKey(id), (g) => drawPotion(g, style));
  }
}
