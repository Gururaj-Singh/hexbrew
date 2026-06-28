import Phaser from "phaser";

/**
 * Morgana - the tutorial witch narrator. Drawn with layered shading so she reads
 * as a dimensional (2.5D) figure: robe folds, lit face, brimmed hat, floating
 * familiar. Exposes speak() for a subtle talking bob while she guides the player.
 */

export interface WitchNarrator {
  container: Phaser.GameObjects.Container;
  /** Gentle talking motion while a line is on screen. */
  speak: (active: boolean) => void;
}

export function drawWitchNarrator(
  scene: Phaser.Scene,
  x: number,
  y: number,
  scale = 1,
): WitchNarrator {
  const c = scene.add.container(x, y);

  // mystical backdrop halo
  const halo = scene.add.graphics();
  halo.fillStyle(0x9a5cff, 0.12);
  halo.fillCircle(0, -20, 150);
  halo.fillStyle(0x6ee07a, 0.06);
  halo.fillCircle(30, 40, 90);
  c.add(halo);

  // shadow
  const shadow = scene.add.graphics();
  shadow.fillStyle(0x000000, 0.35);
  shadow.fillEllipse(0, 130, 160, 36);
  c.add(shadow);

  const g = scene.add.graphics();

  // robe (layered for depth)
  g.fillStyle(0x1a0f28, 1);
  g.fillEllipse(0, 72, 130, 110);
  g.fillStyle(0x2a1840, 1);
  g.fillEllipse(-8, 68, 118, 100);
  g.fillStyle(0x3d2558, 1);
  g.fillTriangle(-70, 130, 70, 130, 0, 20);
  // robe highlight fold
  g.fillStyle(0x5a3a78, 0.5);
  g.fillTriangle(-20, 130, 20, 130, 0, 50);

  // arms
  g.fillStyle(0xd4b896, 1);
  g.fillEllipse(-78, 58, 28, 22);
  g.fillEllipse(78, 58, 28, 22);
  // hands holding staff
  g.lineStyle(6, 0x4a3170, 1);
  g.lineBetween(82, 58, 110, -40);
  g.fillStyle(0xffd35e, 1);
  g.fillCircle(110, -44, 12);
  g.fillStyle(0xc9a8ff, 0.9);
  g.fillCircle(110, -44, 6);

  // neck
  g.fillStyle(0xd4b896, 1);
  g.fillRect(-14, 18, 28, 22);

  // face (shaded sphere)
  g.fillStyle(0xb8926a, 1);
  g.fillCircle(0, -8, 44);
  g.fillStyle(0xd4b896, 1);
  g.fillCircle(-4, -12, 38);
  g.fillStyle(0xf0dcc4, 0.45);
  g.fillEllipse(-18, -28, 22, 18);

  // hair strands
  g.fillStyle(0x2a1838, 1);
  g.fillEllipse(-36, -18, 28, 50);
  g.fillEllipse(36, -18, 28, 50);
  g.fillEllipse(0, -38, 50, 30);

  // hat brim
  g.fillStyle(0x120a1c, 1);
  g.fillEllipse(0, -52, 120, 28);
  // hat cone
  g.fillStyle(0x1e1230, 1);
  g.fillTriangle(-38, -56, 38, -56, 8, -148);
  g.fillStyle(0x3a2550, 1);
  g.fillTriangle(-20, -56, 20, -56, 8, -120);
  // hat band + buckle
  g.fillStyle(0xffd35e, 1);
  g.fillRect(-34, -62, 68, 10);
  g.fillStyle(0xff9ddd, 1);
  g.fillCircle(0, -57, 7);

  c.add(g);

  // glowing eyes (animated separately)
  const eyes = scene.add.container(0, -8);
  for (const ex of [-14, 14]) {
    const white = scene.add.graphics();
    white.fillStyle(0xffffff, 1);
    white.fillEllipse(ex, 0, 16, 20);
    const iris = scene.add.graphics();
    iris.fillStyle(0x6ee07a, 1);
    iris.fillCircle(ex, 2, 7);
    iris.fillStyle(0x14101f, 1);
    iris.fillCircle(ex, 2, 3);
    eyes.add([white, iris]);
  }
  c.add(eyes);

  // smile
  const mouth = scene.add.graphics();
  mouth.lineStyle(3, 0x5a4030, 1);
  mouth.beginPath();
  mouth.arc(0, 14, 14, 0.2 * Math.PI, 0.8 * Math.PI, false);
  mouth.strokePath();
  c.add(mouth);

  // floating familiar (tiny imp)
  const imp = scene.add.container(-95, -30);
  const ig = scene.add.graphics();
  ig.fillStyle(0x9a5cff, 1);
  ig.fillCircle(0, 0, 18);
  ig.fillStyle(0xc9a8ff, 0.6);
  ig.fillCircle(-6, -4, 6);
  ig.fillStyle(0x14101f, 1);
  ig.fillCircle(-5, 0, 4);
  ig.fillCircle(5, 0, 4);
  imp.add(ig);
  c.add(imp);

  c.setScale(scale);

  // idle animations
  scene.tweens.add({
    targets: c,
    y: y - 8 * scale,
    duration: 2200,
    yoyo: true,
    repeat: -1,
    ease: "Sine.inOut",
  });
  scene.tweens.add({
    targets: halo,
    alpha: 0.5,
    duration: 1800,
    yoyo: true,
    repeat: -1,
  });
  scene.tweens.add({
    targets: imp,
    y: -36 * scale,
    angle: 8,
    duration: 1400,
    yoyo: true,
    repeat: -1,
    ease: "Sine.inOut",
  });

  let talkTween: Phaser.Tweens.Tween | null = null;
  const speak = (active: boolean) => {
    talkTween?.stop();
    talkTween = null;
    c.setScale(scale);
    if (active) {
      talkTween = scene.tweens.add({
        targets: c,
        scaleX: scale * 1.02,
        scaleY: scale * 0.98,
        duration: 140,
        yoyo: true,
        repeat: -1,
      });
    }
  };

  return { container: c, speak };
}
