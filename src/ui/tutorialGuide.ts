import Phaser from "phaser";
import { GAME_W, GAME_H, BOARD_LEFT, BOARD_TOP, BOARD_PX } from "../game/layout";
import { UI } from "../core/theme";
import { label, makeButton } from "../ui/widgets";
import { drawWitchNarrator } from "./witchNarratorArt";
import { narrate } from "./sound";
import { NARRATIVE } from "../data/narrative";

export interface TutorialStep {
  line: string;
  spotlight?: "board" | "quota" | "stirs" | "rack" | "potions" | "none";
  side?: "left" | "right";
}

const STEPS: TutorialStep[] = [
  {
    line: "Welcome, fledgling Hexbrewer. I am Morgana. The Mystery Castle awaits — let me teach you to shatter its seals.",
    spotlight: "none",
    side: "left",
  },
  {
    line: "This is your cauldron board. Swipe a potion onto its neighbour to swap. Match three or more of the same reagent.",
    spotlight: "board",
    side: "right",
  },
  {
    line: "Sugar times Mult equals essence gathered. Big matches create vials, bombs, and elixirs — chain cascades for huge Mult!",
    spotlight: "rack",
    side: "left",
  },
  {
    line: `Infuse the Seal Power bar before your ${NARRATIVE.arcaneMoves} run out. Watch the goals below — crates, phials, and more may block your path.`,
    spotlight: "quota",
    side: "right",
  },
  {
    line: "Fill the Cookie Skill meter to spawn a booster on the board. Match rune gems to charge spells. Now go — shatter your first seal!",
    spotlight: "none",
    side: "left",
  },
];

export interface TutorialGuideHandle {
  destroy: () => void;
}

export function startTutorialGuide(
  scene: Phaser.Scene,
  onDone: () => void,
): TutorialGuideHandle {
  let step = 0;
  let witch: ReturnType<typeof drawWitchNarrator> | null = null;
  const objs: Phaser.GameObjects.GameObject[] = [];

  const dim = scene.add.graphics().setDepth(55);
  dim.fillStyle(0x05030c, 0.78);
  dim.fillRect(0, 0, GAME_W, GAME_H);
  objs.push(dim);

  const spot = scene.add.graphics().setDepth(56);
  objs.push(spot);

  const panel = scene.add.graphics().setDepth(57);
  objs.push(panel);

  const nameTag = label(scene, 0, 0, "MORGANA", 14, UI.gold, 0.5).setDepth(58);
  const body = label(scene, 0, 0, "", 20, UI.ink)
    .setWordWrapWidth(GAME_W - 120)
    .setAlign("center")
    .setDepth(58);
  const hint = label(scene, 0, 0, "tap to continue", 15, UI.inkFaint).setDepth(58);
  objs.push(nameTag, body, hint);

  const btn = makeButton(scene, GAME_W / 2, GAME_H - 88, "SHATTER THE SEAL", () => advance(), {
    width: 320, height: 58, fontSize: 20, fill: 0x2c7a4a,
  }).setDepth(58).setVisible(false);
  objs.push(btn);

  const destroyAll = () => {
    witch?.speak(false);
    witch?.container.destroy();
    objs.forEach((o) => o.destroy());
  };

  const drawSpotlight = (kind: TutorialStep["spotlight"]) => {
    spot.clear();
    if (!kind || kind === "none") return;
    const pad = 14;
    let x = 40;
    let y = 76;
    let w = GAME_W - 80;
    let h = 58;
    if (kind === "board") {
      x = BOARD_LEFT - pad;
      y = BOARD_TOP - pad;
      w = BOARD_PX + pad * 2;
      h = BOARD_PX + pad * 2;
    } else if (kind === "rack") {
      x = BOARD_LEFT - pad;
      y = 300;
      w = BOARD_PX + pad * 2;
      h = 78;
    } else if (kind === "quota") {
      x = 40;
      y = 76;
      w = GAME_W - 80;
      h = 58;
    } else if (kind === "stirs") {
      x = 36;
      y = 144;
      w = 208;
      h = 62;
    }
    spot.lineStyle(4, 0xc9a8ff, 0.95);
    spot.strokeRoundedRect(x, y, w, h, 16);
    spot.fillStyle(0x9a5cff, 0.08);
    spot.fillRoundedRect(x, y, w, h, 16);
  };

  const render = () => {
    const s = STEPS[step];
    drawSpotlight(s.spotlight);

    witch?.container.destroy();
    witch = null;
    const side = s.side ?? "left";
    const wx = side === "left" ? 130 : GAME_W - 130;
    const wy = s.spotlight === "board" ? 250 : 420;
    witch = drawWitchNarrator(scene, wx, wy, 0.72);
    witch.container.setDepth(59);
    witch.speak(true);
    narrate(s.line);

    panel.clear();
    panel.fillStyle(0x190f2b, 0.96);
    panel.fillRoundedRect(40, GAME_H - 280, GAME_W - 80, 200, 20);
    panel.lineStyle(2, UI.accent, 0.9);
    panel.strokeRoundedRect(40, GAME_H - 280, GAME_W - 80, 200, 20);

    nameTag.setPosition(GAME_W / 2, GAME_H - 252);
    body.setText(s.line).setPosition(GAME_W / 2, GAME_H - 200);
    hint.setVisible(step < STEPS.length - 1);
    btn.setVisible(step === STEPS.length - 1);
    hint.setPosition(GAME_W / 2, GAME_H - 118);
  };

  const advance = () => {
    step++;
    if (step >= STEPS.length) {
      destroyAll();
      onDone();
      return;
    }
    render();
  };

  dim.setInteractive(new Phaser.Geom.Rectangle(0, 0, GAME_W, GAME_H), Phaser.Geom.Rectangle.Contains);
  dim.on("pointerup", () => {
    if (step < STEPS.length - 1) advance();
  });

  render();

  return { destroy: destroyAll };
}
