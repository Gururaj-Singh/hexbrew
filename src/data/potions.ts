import { PotionDef } from "../core/contracts";
import { School, ALL_SCHOOLS } from "../core/types";
import { SCHOOL_STYLES } from "../core/theme";

/** One-shot consumables (the "Tarot/Planet" layer). */
export const POTIONS: PotionDef[] = [
  {
    id: "surge_brew",
    name: "Surge Brew",
    rarity: "common",
    cost: 3,
    desc: "+2 Stirs for the current order, right now.",
    apply: (run) => {
      run.pendingStirs += 2;
      return "+2 Surge Stirs";
    },
  },
  {
    id: "transmute",
    name: "Transmutation",
    rarity: "uncommon",
    cost: 4,
    desc: "Turn every reagent of one random school into Star.",
    apply: (run, board) => {
      const present = board.schoolOnBoard().filter((s) => s !== School.Star);
      if (present.length === 0) return "Nothing to transmute";
      const from = present[Math.floor(run.rng.next() * present.length)];
      const n = board.transmuteSchool(from, School.Star);
      return `${n} ${SCHOOL_STYLES[from].name} -> Star`;
    },
  },
  {
    id: "crystallize",
    name: "Crystallize",
    rarity: "uncommon",
    cost: 4,
    desc: "Permanently +4 base Sugar to one random school.",
    apply: (run) => {
      const s = ALL_SCHOOLS[Math.floor(run.rng.next() * ALL_SCHOOLS.length)];
      run.schoolSugar[s] += 4;
      return `${SCHOOL_STYLES[s].name} Sugar +4`;
    },
  },
  {
    id: "stir_the_pot",
    name: "Stir the Pot",
    rarity: "common",
    cost: 2,
    desc: "Reshuffle the whole board (no charge of a stir).",
    apply: (_run, board) => {
      board.scrambleBoard();
      return "Board reshuffled";
    },
  },
  {
    id: "purge",
    name: "Purge",
    rarity: "common",
    cost: 3,
    desc: "Vaporize 8 random reagents on the board.",
    apply: (_run, board) => {
      board.clearRandom(8);
      return "8 reagents purged";
    },
  },
  {
    id: "windfall",
    name: "Windfall",
    rarity: "common",
    cost: 3,
    desc: "Gain 6 Coin instantly. Don't ask where it came from.",
    apply: (run) => {
      run.coin += 6;
      return "+6 Coin";
    },
  },
];

export const POTIONS_BY_ID: Record<string, PotionDef> = Object.fromEntries(
  POTIONS.map((p) => [p.id, p]),
);
