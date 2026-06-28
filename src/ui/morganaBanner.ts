import Phaser from "phaser";
import { GAME_W, GAME_H } from "../game/layout";
import { UI } from "../core/theme";
import { label } from "../ui/widgets";
import { drawWitchNarrator, WitchNarrator } from "./witchNarratorArt";
import { narrate } from "./sound";
import { Settings } from "../systems/Settings";

export interface MorganaBannerOpts {
  line: string;
  /** If true, blocks input until dismissed. Default true. */
  blocking?: boolean;
  onDismiss?: () => void;
}

export interface MorganaBannerHandle {
  dismiss: () => void;
}

/**
 * Compact Morgana narrator strip — witch portrait + speech bubble at the bottom.
 * Used for journey beats across map, shop, events, etc.
 */
export function showMorganaBanner(
  scene: Phaser.Scene,
  opts: MorganaBannerOpts,
): MorganaBannerHandle {
  const blocking = opts.blocking !== false;
  const depth = 80;
  const objs: Phaser.GameObjects.GameObject[] = [];

  let witch: WitchNarrator | null = null;
  let dismissed = false;

  const dismiss = () => {
    if (dismissed) return;
    dismissed = true;
    witch?.speak(false);
    witch?.container.destroy();
    objs.forEach((o) => o.destroy());
    opts.onDismiss?.();
  };

  if (!Settings.get("journeyNarrator")) {
    opts.onDismiss?.();
    return { dismiss };
  }

  const panelH = 168;
  const panelY = GAME_H - panelH - 24;

  if (blocking) {
    const dim = scene.add.graphics().setDepth(depth);
    dim.fillStyle(0x05030c, 0.55);
    dim.fillRect(0, 0, GAME_W, panelY);
    dim.setInteractive(new Phaser.Geom.Rectangle(0, 0, GAME_W, GAME_H), Phaser.Geom.Rectangle.Contains);
    dim.on("pointerup", dismiss);
    objs.push(dim);
  }

  const panel = scene.add.graphics().setDepth(depth + 1);
  panel.fillStyle(0x190f2b, 0.97);
  panel.fillRoundedRect(24, panelY, GAME_W - 48, panelH, 18);
  panel.lineStyle(2, UI.accent, 0.85);
  panel.strokeRoundedRect(24, panelY, GAME_W - 48, panelH, 18);
  objs.push(panel);

  witch = drawWitchNarrator(scene, 108, panelY + panelH / 2 - 8, 0.52);
  witch.container.setDepth(depth + 2);
  witch.speak(true);

  objs.push(
    label(scene, 200, panelY + 28, "MORGANA", 13, UI.gold, 0).setDepth(depth + 3),
    label(scene, 200, panelY + 58, opts.line, 18, UI.ink, 0)
      .setWordWrapWidth(GAME_W - 240)
      .setDepth(depth + 3),
    label(scene, GAME_W - 48, panelY + panelH - 22, "tap to continue", 13, UI.inkFaint, 1).setDepth(depth + 3),
  );

  narrate(opts.line);

  const hit = scene.add
    .rectangle(GAME_W / 2, panelY + panelH / 2, GAME_W - 48, panelH)
    .setDepth(depth + 4)
    .setInteractive({ useHandCursor: true });
  hit.on("pointerup", dismiss);
  objs.push(hit);

  // Auto-dismiss after long lines so players aren't stuck if voice fails.
  scene.time.delayedCall(Math.min(14000, 4000 + opts.line.length * 45), () => {
    if (!dismissed && !blocking) dismiss();
  });

  return { dismiss };
}
