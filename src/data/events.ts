import { RunState, CharmDef } from "../core/contracts";
import { ALL_SCHOOLS, School } from "../core/types";
import { SCHOOL_STYLES } from "../core/theme";
import { CHARMS } from "./charms";

/** Context handed to event options so they can safely mutate the run. */
export interface EventCtx {
  run: RunState;
  addCharm: (def: CharmDef) => boolean;
  ownedCharmIds: () => Set<string>;
}

export interface EventOption {
  label: string;
  desc?: string;
  enabled?: (ctx: EventCtx) => boolean;
  apply: (ctx: EventCtx) => string; // returns a short result line
}

export interface EventDef {
  id: string;
  title: string;
  text: string;
  art: "fountain" | "gamble" | "relic" | "reagent" | "cache" | "campfire";
  options: EventOption[];
}

function randomUnownedCharm(ctx: EventCtx): CharmDef | null {
  const owned = ctx.ownedCharmIds();
  const pool = CHARMS.filter((c) => !owned.has(c.id));
  if (!pool.length) return null;
  return pool[ctx.run.rng.int(0, pool.length - 1)];
}

function weakestActiveSchool(run: RunState): School | null {
  const active = ALL_SCHOOLS.filter((s) => run.reagentWeights[s] > 0);
  if (active.length <= 1) return null;
  return active.reduce((lo, s) => (run.schoolSugar[s] < run.schoolSugar[lo] ? s : lo));
}

/** Random (non-campfire) events. */
export const EVENTS: EventDef[] = [
  {
    id: "fountain",
    title: "The Alchemist's Fountain",
    text: "A spring of shimmering quicksilver bubbles up through the floorboards. It smells of long, patient afternoons.",
    art: "fountain",
    options: [
      {
        label: "Drink deeply",
        desc: "+1 base Stir for the rest of the run",
        apply: (ctx) => {
          ctx.run.baseStirs += 1;
          return "Your hands steady. +1 base Stir, permanently.";
        },
      },
      { label: "Leave it be", apply: () => "You step around the fountain and move on." },
    ],
  },
  {
    id: "thin_pool",
    title: "Thin the Cauldron",
    text: "Junk reagents keep clogging your brews. A ratcatcher offers to scoop the worst of them out - for a fee.",
    art: "reagent",
    options: [
      {
        label: "Pay 3 Coin to purge",
        desc: "Remove your weakest reagent from the drop pool",
        enabled: (ctx) => ctx.run.coin >= 3 && weakestActiveSchool(ctx.run) !== null,
        apply: (ctx) => {
          const s = weakestActiveSchool(ctx.run);
          if (s === null) return "Nothing worth removing.";
          ctx.run.coin -= 3;
          ctx.run.reagentWeights[s] = 0;
          return `${SCHOOL_STYLES[s].name} reagents banished from the cauldron.`;
        },
      },
      { label: "Decline", apply: () => "You keep the pool as it is." },
    ],
  },
  {
    id: "gamble",
    title: "The Wandering Gambler",
    text: "\"Double or nothing,\" she grins, shuffling a deck of tarot that shouldn't exist. \"The cauldron always pays its debts.\"",
    art: "gamble",
    options: [
      {
        label: "Wager 5 Coin",
        desc: "50/50: win +10 Coin or lose your wager",
        enabled: (ctx) => ctx.run.coin >= 5,
        apply: (ctx) => {
          ctx.run.coin -= 5;
          if (ctx.run.rng.chance(0.5)) {
            ctx.run.coin += 15;
            return "The cards favour you. +10 Coin net!";
          }
          return "The cards laugh. Your wager is gone.";
        },
      },
      { label: "Walk away", apply: () => "You pocket your coin and leave." },
    ],
  },
  {
    id: "reliquary",
    title: "The Cursed Reliquary",
    text: "A relic hums on a velvet cushion, beautiful and wrong. Taking it will cost you something you cannot name.",
    art: "relic",
    options: [
      {
        label: "Take the relic",
        desc: "Gain a free Charm, but -1 base Stir",
        enabled: (ctx) =>
          ctx.run.charms.length < ctx.run.charmSlots &&
          randomUnownedCharm(ctx) !== null &&
          ctx.run.baseStirs > 1,
        apply: (ctx) => {
          const def = randomUnownedCharm(ctx);
          if (!def) return "The cushion is empty.";
          ctx.addCharm(def);
          ctx.run.baseStirs = Math.max(1, ctx.run.baseStirs - 1);
          return `${def.name} is yours - but the cauldron demands a Stir.`;
        },
      },
      { label: "Resist temptation", apply: () => "You back away. Some bargains aren't worth it." },
    ],
  },
  {
    id: "refinery",
    title: "The Reagent Refinery",
    text: "An old still drips concentrated essence. Run a batch of one school through it and it will brew sweeter forever.",
    art: "reagent",
    options: [
      {
        label: "Refine a reagent",
        desc: "+5 base Sugar to a random school",
        apply: (ctx) => {
          const s = ctx.run.rng.pick(ALL_SCHOOLS);
          ctx.run.schoolSugar[s] += 5;
          return `${SCHOOL_STYLES[s].name} now brews +5 Sugar.`;
        },
      },
      { label: "Move along", apply: () => "You leave the still humming to itself." },
    ],
  },
  {
    id: "cache",
    title: "A Hidden Cache",
    text: "Loose floorboards reveal a dusty strongbox left by the last apothecary. It rattles with coin.",
    art: "cache",
    options: [
      {
        label: "Pry it open",
        desc: "Gain a handful of Coin",
        apply: (ctx) => {
          const gain = ctx.run.rng.int(6, 12);
          ctx.run.coin += gain;
          return `You scoop up ${gain} Coin.`;
        },
      },
      { label: "Leave it sealed", apply: () => "You decide not to tempt fate." },
    ],
  },
];

/** Curated rest stop, used by campfire nodes. */
export const CAMPFIRE: EventDef = {
  id: "campfire",
  title: "A Quiet Campfire",
  text: "The shop is still for once. You set down your ladle and take a breath. What do you do with the lull?",
  art: "campfire",
  options: [
    {
      label: "Mend",
      desc: "Repair shattered Charms (e.g. Glass Cannon)",
      apply: (ctx) => {
        let mended = 0;
        for (const c of ctx.run.charms) {
          if (c.runtime.broken) {
            c.runtime.broken = 0;
            mended += 1;
          }
        }
        if (mended) return `Mended ${mended} Charm(s).`;
        ctx.run.coin += 4;
        return "Nothing was broken - you rest instead. +4 Coin.";
      },
    },
    {
      label: "Study",
      desc: "+1 base Stir for the rest of the run",
      apply: (ctx) => {
        ctx.run.baseStirs += 1;
        return "You pore over old recipes. +1 base Stir.";
      },
    },
    {
      label: "Forage",
      desc: "+8 Coin",
      apply: (ctx) => {
        ctx.run.coin += 8;
        return "You gather sellable herbs. +8 Coin.";
      },
    },
  ],
};
