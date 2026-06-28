import { AlchemistDef } from "../core/contracts";
import { School } from "../core/types";

/** Starting characters. Each is an archetype with a passive + starting charm. */
export const ALCHEMISTS: AlchemistDef[] = [
  {
    id: "pyromancer",
    name: "Vael",
    title: "The Pyromancer",
    blurb: "Starts with Sweet Tooth. Ember reagents appear more often.",
    startingCharmId: "sweet_tooth",
    apply: (run) => {
      run.reagentWeights[School.Ember] += 6;
    },
  },
  {
    id: "banker",
    name: "Coyne",
    title: "The Banker",
    blurb: "Starts with +6 Coin and a higher interest cap.",
    apply: (run) => {
      run.coin += 6;
      run.interestCap += 5;
    },
  },
  {
    id: "herbalist",
    name: "Mira",
    title: "The Herbalist",
    blurb: "Starts with Green Thumb and +1 base Stir.",
    startingCharmId: "green_thumb",
    apply: (run) => {
      run.baseStirs += 1;
    },
  },
  {
    id: "occultist",
    name: "Nyx",
    title: "The Occultist",
    blurb: "Starts with Necromancer. Dusk reagents appear more often.",
    startingCharmId: "necromancer",
    apply: (run) => {
      run.reagentWeights[School.Dusk] += 6;
    },
  },
];

export const ALCHEMISTS_BY_ID: Record<string, AlchemistDef> = Object.fromEntries(
  ALCHEMISTS.map((a) => [a.id, a]),
);
