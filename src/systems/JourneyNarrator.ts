import Phaser from "phaser";
import { Store } from "../game/store";
import { SaveSystem } from "./SaveSystem";
import { showMorganaBanner } from "../ui/morganaBanner";

/** One-time journey beats Morgana explains across a full run. */
export type JourneyBeat =
  | "map_intro"
  | "map_elite"
  | "map_boss"
  | "shop_intro"
  | "event_intro"
  | "campfire_intro"
  | "reward_intro"
  | "elite_battle"
  | "floor_cleared"
  | "endless_intro"
  | "daily_brew"
  | "spells_intro"
  | "familiars_intro"
  | "boosts_intro";

const LINES: Record<JourneyBeat, string> = {
  map_intro:
    "This is a floor of the Mystery Castle. Start at the dungeon gate and climb the stairs. Each glowing chamber is a seal you must break.",
  map_elite:
    "Orange Elite Trials hold stronger seals. Shatter one and I shall offer you a relic charm from the vault.",
  map_boss:
    "The crimson throne room awaits at the summit. Defeat the guardian to descend deeper — or end your legend in glory.",
  shop_intro:
    "A hidden apothecary! Spend coin on relic charms and elixirs. Upgrade your cauldron slots here — every witch needs room to grow.",
  event_intro:
    "A crossroads curse. Read each bargain carefully — the castle loves to trick the greedy.",
  campfire_intro:
    "A hearth in the dark. Mend a relic, brew an elixir, or tune your reagent weights before the next seal.",
  reward_intro:
    "The seal yielded a relic! Choose one charm — it stays with you until sold or the run ends.",
  elite_battle:
    "An elite seal strains the board. Higher essence demand, but a relic awaits if you shatter it.",
  floor_cleared:
    "Floor conquered! Your relics and coin climb with you. The castle only grows hungrier below.",
  endless_intro:
    "The Champions Spire has no final floor — shatter seals until the curse claims you. How high can you climb?",
  daily_brew:
    "The guild left today's vial of Essence at the gate. Return tomorrow for another sip of power.",
  spells_intro:
    "Match rune gems to fill your spell gauge. Equip two spells in the Grimoire, then tap the board to cast without spending a move.",
  familiars_intro:
    "Familiars charge when you create power-ups. Visit the Familiar Den to collect, upgrade, and equip your companion.",
  boosts_intro:
    "Before a run, pick up to two boosts in Setup — extra moves, rune showers, and more. Candy-clever planning wins castles.",
};

export const JourneyNarrator = {
  hasBeat(id: JourneyBeat): boolean {
    return !!Store.meta.journeyBeats?.[id];
  },

  markBeat(id: JourneyBeat): void {
    if (!Store.meta.journeyBeats) Store.meta.journeyBeats = {};
    Store.meta.journeyBeats[id] = true;
    SaveSystem.save(Store.meta);
  },

  tryBeat(scene: Phaser.Scene, id: JourneyBeat, blocking = true): Promise<void> {
    if (this.hasBeat(id)) return Promise.resolve();
    this.markBeat(id);
    return new Promise((resolve) => {
      showMorganaBanner(scene, {
        line: LINES[id],
        blocking,
        onDismiss: () => resolve(),
      });
    });
  },

  tip(scene: Phaser.Scene, line: string): void {
    showMorganaBanner(scene, { line, blocking: false });
  },
};
