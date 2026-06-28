import Phaser from "phaser";
import { GAME_W, GAME_H } from "../game/layout";
import { UI } from "../core/theme";
import { makeButton } from "../ui/widgets";
import { gameText, wrapBody } from "./typography";
import { drawWitchNarrator } from "./witchNarratorArt";
import { narrate } from "./sound";
import { SaveSystem } from "../systems/SaveSystem";
import { Store } from "../game/store";

const SLIDES: { title: string; body: string }[] = [
  {
    title: "THE MYSTERY CASTLE",
    body: "You are the last Hexbrewer. Climb from the dungeon gate, chamber by chamber, and shatter the cursed seals that bind each floor.",
  },
  {
    title: "MATCH & INFUSE",
    body: "Swap potions on the cauldron board. Match three or more to gather essence. Fill the Seal Power bar before your Arcane Moves run out.",
  },
  {
    title: "POWER-UPS & CASCADES",
    body: "Big matches create vials, bombs, and elixirs — just like the finest match-3 brews. Chain cascades to raise your Mult and earn bonus moves.",
  },
  {
    title: "COOKIE BOOSTERS & SPELLS",
    body: "Fill the Cookie Skill meter to spawn a booster on the board. Match rune gems to charge spells, then tap a spell and the board to cast for free.",
  },
  {
    title: "RELICS & THE MAP",
    body: "Win trials to earn coin. Visit shops for relic charms, rest at hearths, and choose your path up the castle stairs. Orange elites grant relic picks.",
  },
  {
    title: "LIVES, BOOSTS & MODES",
    body: "You have 5 lives that regenerate over time. Pick pre-match boosts before a run. Try Bonus Tower for a perfect climb, or Champions for endless floors.",
  },
];

/** One-time Morgana walkthrough of every major feature. */
export function showMasterTutorial(scene: Phaser.Scene, onDone: () => void): void {
  let page = 0;
  const layer: Phaser.GameObjects.GameObject[] = [];

  const dim = scene.add.graphics().setDepth(80);
  dim.fillStyle(0x05030c, 0.92);
  dim.fillRect(0, 0, GAME_W, GAME_H);
  layer.push(dim);

  const panel = scene.add.graphics().setDepth(81);
  layer.push(panel);

  const render = () => {
    layer.filter((o) => o !== dim && o !== panel).forEach((o) => o.destroy());
    while (layer.length > 2) layer.pop()?.destroy();

    const s = SLIDES[page];
    panel.clear();
    panel.fillStyle(0x140c24, 0.98);
    panel.fillRoundedRect(36, 120, GAME_W - 72, GAME_H - 280, 24);
    panel.lineStyle(3, UI.accent, 0.85);
    panel.strokeRoundedRect(36, 120, GAME_W - 72, GAME_H - 280, 24);

    const witch = drawWitchNarrator(scene, 130, 280, 0.65);
    witch.container.setDepth(82);
    witch.speak(true);
    layer.push(witch.container);
    narrate(s.body);

    const title = gameText(scene, GAME_W / 2, 200, s.title, "heading").setDepth(82);
    const body = wrapBody(gameText(scene, GAME_W / 2, 520, s.body, "body").setDepth(82), GAME_W - 140);
    const prog = gameText(scene, GAME_W / 2, GAME_H - 248, `${page + 1} / ${SLIDES.length}`, "caption").setDepth(82);
    layer.push(title, body, prog);

    const last = page === SLIDES.length - 1;
    const btn = makeButton(
      scene,
      GAME_W / 2,
      GAME_H - 160,
      last ? "BEGIN THE ASCENT" : "NEXT",
      () => {
        page++;
        if (page >= SLIDES.length) finish();
        else render();
      },
      { width: 380, height: 64, fontSize: 22, fill: last ? 0x2c9a6a : UI.accent },
    ).setDepth(83);
    layer.push(btn);

    if (!last) {
      const skip = makeButton(scene, GAME_W - 100, 80, "SKIP", () => finish(), {
        width: 120, height: 44, fontSize: 16, fill: 0x3a2b55,
      }).setDepth(83);
      layer.push(skip);
    }
  };

  const finish = () => {
    layer.forEach((o) => o.destroy());
    Store.meta = { ...Store.meta, seenMasterTutorial: true };
    SaveSystem.save(Store.meta);
    onDone();
  };

  render();
}
