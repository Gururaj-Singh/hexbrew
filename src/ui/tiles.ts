import Phaser from "phaser";
import { School, SpecialType, ALL_SCHOOLS } from "../core/types";
import { SCHOOL_STYLES, TileShape } from "../core/theme";

export const TILE_TEX = 88; // source texture size in px

export function tileKey(school: School, special: SpecialType): string {
  return `tile_${school}_${special}`;
}

function shade(color: number, f: number): number {
  const r = Math.min(255, Math.floor(((color >> 16) & 0xff) * f));
  const g = Math.min(255, Math.floor(((color >> 8) & 0xff) * f));
  const b = Math.min(255, Math.floor((color & 0xff) * f));
  return (r << 16) | (g << 8) | b;
}

/** The glass body silhouette for each school's potion bottle. */
function bodyPoints(shape: TileShape, cx: number, cy: number, r: number): number[][] | null {
  switch (shape) {
    case "triangle": // Ember: conical flask
      return [
        [cx - r * 0.5, cy - r],
        [cx + r * 0.5, cy - r],
        [cx + r, cy + r * 0.85],
        [cx - r, cy + r * 0.85],
      ];
    case "diamond": // Bloom: rhombus flask
      return [
        [cx, cy - r],
        [cx + r, cy],
        [cx, cy + r],
        [cx - r, cy],
      ];
    case "hexagon": { // Dusk: hex bottle
      const pts: number[][] = [];
      for (let i = 0; i < 6; i++) {
        const a = (Math.PI / 3) * i + Math.PI / 6;
        pts.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]);
      }
      return pts;
    }
    case "star": { // Star: star bottle
      const pts: number[][] = [];
      for (let i = 0; i < 10; i++) {
        const rad = i % 2 === 0 ? r : r * 0.5;
        const a = (Math.PI / 5) * i - Math.PI / 2;
        pts.push([cx + rad * Math.cos(a), cy + rad * Math.sin(a)]);
      }
      return pts;
    }
    default:
      return null; // circle / square handled directly
  }
}

function drawBottle(
  g: Phaser.GameObjects.Graphics,
  shape: TileShape,
  color: number,
  glow: number,
  s: number,
) {
  const cx = s / 2;
  const cy = s / 2 + 8;
  const r = s * 0.3;

  // --- neck + cork (behind body top) ---
  g.fillStyle(shade(color, 0.5), 1);
  g.fillRect(cx - 7, cy - r - 14, 14, 20);
  g.fillStyle(color, 0.95);
  g.fillRect(cx - 5, cy - r - 10, 10, 16);
  g.fillStyle(0xcaa06a, 1); // cork
  g.fillRoundedRect(cx - 9, cy - r - 22, 18, 12, 3);
  g.fillStyle(0xe0bd86, 1);
  g.fillRoundedRect(cx - 9, cy - r - 22, 18, 4, 2);

  // --- glass body (darker rim) ---
  const drawShape = (col: number, alpha: number, scale: number) => {
    g.fillStyle(col, alpha);
    const rr = r * scale;
    if (shape === "circle") {
      g.fillCircle(cx, cy, rr);
    } else if (shape === "square") {
      g.fillRoundedRect(cx - rr, cy - rr * 0.95, rr * 2, rr * 1.95, 8);
    } else {
      const pts = bodyPoints(shape, cx, cy, rr);
      if (pts) g.fillPoints(pts.map((p) => new Phaser.Geom.Point(p[0], p[1])), true);
    }
  };

  drawShape(shade(color, 0.42), 1, 1.06); // glass shell
  drawShape(color, 1, 0.9); // liquid
  drawShape(glow, 0.5, 0.62); // bright core

  // surface shine
  g.fillStyle(0xffffff, 0.28);
  g.fillEllipse(cx - r * 0.35, cy - r * 0.4, r * 0.5, r * 0.32);

  // bubbles
  g.fillStyle(0xffffff, 0.5);
  g.fillCircle(cx + r * 0.25, cy + r * 0.1, 2.5);
  g.fillCircle(cx - r * 0.1, cy + r * 0.35, 2);
  g.fillCircle(cx + r * 0.35, cy + r * 0.4, 1.6);
}

function drawSpecial(g: Phaser.GameObjects.Graphics, special: SpecialType, s: number) {
  const cx = s / 2;
  const cy = s / 2 + 8;
  g.lineStyle(5, 0xffffff, 0.95);
  switch (special) {
    case "vialH":
      g.lineBetween(10, cy, s - 10, cy);
      g.lineStyle(3, 0xffffff, 0.55);
      g.lineBetween(10, cy - 6, s - 10, cy - 6);
      g.lineBetween(10, cy + 6, s - 10, cy + 6);
      break;
    case "vialV":
      g.lineBetween(cx, 12, cx, s - 6);
      g.lineStyle(3, 0xffffff, 0.55);
      g.lineBetween(cx - 6, 12, cx - 6, s - 6);
      g.lineBetween(cx + 6, 12, cx + 6, s - 6);
      break;
    case "bomb":
      g.strokeCircle(cx, cy, s * 0.26);
      g.lineStyle(3, 0xffffff, 0.7);
      g.strokeCircle(cx, cy, s * 0.15);
      break;
    case "elixir":
      g.fillStyle(0xffffff, 0.95);
      g.fillCircle(cx, cy, s * 0.1);
      for (let i = 0; i < 8; i++) {
        const a = (Math.PI / 4) * i;
        g.lineStyle(3, 0xffffff, 0.9);
        g.lineBetween(
          cx + Math.cos(a) * s * 0.16,
          cy + Math.sin(a) * s * 0.16,
          cx + Math.cos(a) * s * 0.3,
          cy + Math.sin(a) * s * 0.3,
        );
      }
      break;
    case "rune":
      g.lineStyle(3, 0xffe08a, 1);
      g.strokeCircle(cx, cy, s * 0.22);
      g.lineStyle(2, 0xffffff, 0.95);
      g.lineBetween(cx, cy - s * 0.14, cx, cy + s * 0.14);
      g.lineBetween(cx - s * 0.1, cy, cx + s * 0.1, cy);
      break;
    case "medallion":
      g.fillStyle(0xd4af37, 1);
      g.fillCircle(cx, cy, s * 0.24);
      g.lineStyle(2, 0xfff2c2, 1);
      g.strokeCircle(cx, cy, s * 0.24);
      g.fillStyle(0x8b6914, 1);
      g.fillCircle(cx, cy, s * 0.1);
      break;
    case "phial":
      g.fillStyle(0x6ee07a, 0.9);
      g.fillRoundedRect(cx - s * 0.12, cy - s * 0.2, s * 0.24, s * 0.36, 6);
      g.fillStyle(0xffffff, 0.5);
      g.fillRect(cx - s * 0.04, cy - s * 0.14, s * 0.08, s * 0.2);
      break;
    default:
      break;
  }
}

const SPECIALS: SpecialType[] = [
  "none", "vialH", "vialV", "bomb", "elixir", "rune", "medallion", "phial",
];

/** Generate every school x special potion-bottle texture once. */
export function generateTileTextures(scene: Phaser.Scene): void {
  const s = TILE_TEX;
  for (const school of ALL_SCHOOLS) {
    const style = SCHOOL_STYLES[school];
    for (const special of SPECIALS) {
      const key = tileKey(school, special);
      if (scene.textures.exists(key)) continue;
      const g = scene.add.graphics();
      // rounded tile backing so bottles read as game pieces
      g.fillStyle(0x0d0820, 0.0);
      g.fillRoundedRect(1, 1, s - 2, s - 2, 14);
      drawBottle(g, style.shape, style.color, style.glow, s);
      if (special !== "none") {
        g.lineStyle(3, 0xffffff, 0.9);
        g.strokeRoundedRect(4, 4, s - 8, s - 8, 14);
        drawSpecial(g, special, s);
      }
      g.generateTexture(key, s, s);
      g.destroy();
    }
  }

  if (!scene.textures.exists("spark")) {
    const g = scene.add.graphics();
    g.fillStyle(0xffffff, 1);
    g.fillCircle(8, 8, 8);
    g.generateTexture("spark", 16, 16);
    g.destroy();
  }
}
