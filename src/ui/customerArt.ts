import Phaser from "phaser";

/**
 * Procedural "potion patrons" - the customers you brew for. Drawn with stacked,
 * light-offset fills so each blob reads as a shaded, dimensional (2.5D) creature
 * rather than a flat sticker. Returns a Container with named parts so the board
 * can animate idle bob, blinking, and win/lose reactions.
 *
 * Local space is centred at (0,0) within a ~130px radius (matches bossArt), so
 * callers scale via radius/130.
 */

export interface CustomerHandle {
  container: Phaser.GameObjects.Container;
  /** Play a happy reaction (order filled). */
  cheer: () => void;
  /** Play a disappointed reaction (order failed). */
  slump: () => void;
}

interface Palette {
  dark: number;
  base: number;
  light: number;
  accent: number;
}

const PALETTES: Palette[] = [
  { dark: 0x3a7a4a, base: 0x5fae66, light: 0x8fd98f, accent: 0xffe08a }, // toad green
  { dark: 0x6a3a8a, base: 0x9a5cff, light: 0xc9a8ff, accent: 0x6ee07a }, // arcane violet
  { dark: 0x8a3a4a, base: 0xd86a7a, light: 0xffb0bd, accent: 0xffe08a }, // imp pink
  { dark: 0x2a5a7a, base: 0x49b6ff, light: 0x9fe0ff, accent: 0xffd35e }, // tide blue
  { dark: 0x8a5a2a, base: 0xd8923a, light: 0xffc784, accent: 0xfff0b8 }, // pumpkin
  { dark: 0x4a4a5a, base: 0x8a8fa6, light: 0xc8cfe0, accent: 0xb479ff }, // ghost grey
];

type Hat = "witch" | "horns" | "ears" | "antennae" | "none";

function hashSeed(seed: number) {
  let s = (seed * 2654435761) >>> 0;
  return () => {
    s = (s * 1103515245 + 12345) >>> 0;
    return s / 0xffffffff;
  };
}

/** Stacked fills that fake a lit sphere (light comes from the upper-left). */
function shadeBlob(
  g: Phaser.GameObjects.Graphics,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  p: Palette,
) {
  g.fillStyle(p.dark, 1);
  g.fillEllipse(cx, cy, rx * 2, ry * 2);
  g.fillStyle(p.base, 1);
  g.fillEllipse(cx - rx * 0.06, cy - ry * 0.08, rx * 1.78, ry * 1.78);
  g.fillStyle(p.light, 0.55);
  g.fillEllipse(cx - rx * 0.34, cy - ry * 0.4, rx * 0.9, ry * 0.9);
}

export function drawCustomer(
  scene: Phaser.Scene,
  seed: number,
  x: number,
  y: number,
  radius = 90,
): CustomerHandle {
  const rnd = hashSeed(seed);
  const palette = PALETTES[Math.floor(rnd() * PALETTES.length)];
  const eyeCount = rnd() < 0.18 ? 1 : rnd() < 0.85 ? 2 : 3;
  const hats: Hat[] = ["witch", "horns", "ears", "antennae", "none"];
  const hat = hats[Math.floor(rnd() * hats.length)];

  const c = scene.add.container(x, y);

  // contact shadow
  const shadow = scene.add.graphics();
  shadow.fillStyle(0x000000, 0.3);
  shadow.fillEllipse(0, 118, 150, 34);
  c.add(shadow);

  const g = scene.add.graphics();

  // body
  shadeBlob(g, 0, 40, 70, 64, palette);
  // belly highlight
  g.fillStyle(palette.light, 0.25);
  g.fillEllipse(0, 64, 64, 50);
  // little arms
  g.fillStyle(palette.dark, 1);
  g.fillEllipse(-74, 56, 30, 22);
  g.fillEllipse(74, 56, 30, 22);
  // feet
  g.fillStyle(palette.dark, 1);
  g.fillEllipse(-30, 104, 30, 18);
  g.fillEllipse(30, 104, 30, 18);
  // head
  shadeBlob(g, 0, -46, 52, 48, palette);

  // accessory behind/over head
  drawHat(g, hat, palette);
  c.add(g);

  // ---- face (separate so eyes can blink) ----
  const face = scene.add.container(0, -46);
  const eyeXs =
    eyeCount === 1 ? [0] : eyeCount === 2 ? [-20, 20] : [-26, 0, 26];
  const eyeY = eyeCount === 1 ? -4 : -6;
  const eyeR = eyeCount === 1 ? 18 : 13;
  const lids: Phaser.GameObjects.Graphics[] = [];
  for (const ex of eyeXs) {
    const white = scene.add.graphics();
    white.fillStyle(0xffffff, 1);
    white.fillCircle(ex, eyeY, eyeR);
    const pupil = scene.add.graphics();
    pupil.fillStyle(0x14101f, 1);
    pupil.fillCircle(ex, eyeY + 2, eyeR * 0.55);
    pupil.fillStyle(0xffffff, 0.9);
    pupil.fillCircle(ex - eyeR * 0.25, eyeY - eyeR * 0.1, eyeR * 0.18);
    const lid = scene.add.graphics();
    lid.fillStyle(palette.base, 1);
    lid.fillRect(ex - eyeR - 2, eyeY - eyeR - 2, eyeR * 2 + 4, eyeR * 2 + 4);
    lid.setData("baseY", eyeY - eyeR - 2);
    lid.y = -(eyeR * 2 + 6); // start open (lid raised out of view)
    lids.push(lid);
    face.add([white, pupil, lid]);
  }
  // mouth
  const mouth = scene.add.graphics();
  mouth.lineStyle(4, 0x14101f, 1);
  mouth.beginPath();
  mouth.arc(0, 24, 16, 0.15 * Math.PI, 0.85 * Math.PI, false);
  mouth.strokePath();
  face.add(mouth);
  c.add(face);

  c.setScale(radius / 130);

  // ---- idle animations ----
  scene.tweens.add({
    targets: c,
    y: y - radius * 0.05,
    duration: 1500,
    yoyo: true,
    repeat: -1,
    ease: "Sine.inOut",
  });
  const blink = scene.time.addEvent({
    delay: 2600,
    loop: true,
    callback: () => {
      lids.forEach((lid) => {
        const open = -(Math.abs(lid.getData("baseY") as number) + 6);
        scene.tweens.add({
          targets: lid,
          y: (lid.getData("baseY") as number) + 2,
          duration: 80,
          yoyo: true,
          onComplete: () => {
            lid.y = open;
          },
        });
      });
    },
  });
  c.once(Phaser.GameObjects.Events.DESTROY, () => blink.remove());

  const cheer = () => {
    mouth.clear();
    mouth.lineStyle(5, 0x14101f, 1);
    mouth.beginPath();
    mouth.arc(0, 18, 20, 0.1 * Math.PI, 0.9 * Math.PI, false);
    mouth.strokePath();
    scene.tweens.add({
      targets: c,
      y: y - radius * 0.5,
      duration: 220,
      yoyo: true,
      repeat: 2,
      ease: "Quad.out",
    });
    scene.tweens.add({ targets: c, angle: 6, duration: 120, yoyo: true, repeat: 3 });
  };

  const slump = () => {
    mouth.clear();
    mouth.lineStyle(4, 0x14101f, 1);
    mouth.beginPath();
    mouth.arc(0, 38, 16, 1.15 * Math.PI, 1.85 * Math.PI, false); // frown
    mouth.strokePath();
    scene.tweens.add({ targets: c, y: y + radius * 0.15, scaleY: c.scaleY * 0.9, duration: 400, ease: "Quad.in" });
    scene.tweens.add({ targets: c, alpha: 0.7, duration: 400 });
  };

  return { container: c, cheer, slump };
}

function drawHat(g: Phaser.GameObjects.Graphics, hat: Hat, p: Palette) {
  switch (hat) {
    case "witch":
      // brim
      g.fillStyle(0x201830, 1);
      g.fillEllipse(0, -78, 110, 26);
      // cone
      g.fillStyle(0x2c2140, 1);
      g.fillTriangle(-34, -82, 34, -82, 10, -156);
      // band
      g.fillStyle(p.accent, 1);
      g.fillRect(-30, -90, 60, 10);
      break;
    case "horns":
      g.fillStyle(0xe9e2cf, 1);
      g.fillTriangle(-44, -72, -28, -70, -52, -118);
      g.fillTriangle(44, -72, 28, -70, 52, -118);
      break;
    case "ears":
      g.fillStyle(p.dark, 1);
      g.fillTriangle(-40, -70, -16, -76, -56, -120);
      g.fillTriangle(40, -70, 16, -76, 56, -120);
      g.fillStyle(p.light, 0.6);
      g.fillTriangle(-38, -74, -22, -78, -48, -110);
      g.fillTriangle(38, -74, 22, -78, 48, -110);
      break;
    case "antennae":
      g.lineStyle(5, p.dark, 1);
      g.lineBetween(-14, -80, -30, -126);
      g.lineBetween(14, -80, 30, -126);
      g.fillStyle(p.accent, 1);
      g.fillCircle(-30, -128, 9);
      g.fillCircle(30, -128, 9);
      break;
    default:
      break;
  }
}
