import { CharmDef } from "../core/contracts";
import { School } from "../core/types";

/**
 * Charms are the "Joker" layer: permanent passive buffs that hook into board
 * events to build a scoring/economy engine. Effects are pure functions of the
 * payload so balancing lives entirely in this file.
 */
export const CHARMS: CharmDef[] = [
  {
    id: "sweet_tooth",
    name: "Sweet Tooth",
    rarity: "common",
    cost: 4,
    desc: "+4 Sugar for every Ember reagent cleared.",
    hooks: {
      onTileCleared: (p) => {
        if (p.school === School.Ember && p.ctx) p.ctx.sugar += 4;
      },
    },
  },
  {
    id: "chain_witch",
    name: "Chain Witch",
    rarity: "uncommon",
    cost: 6,
    desc: "+0.6 Mult for each cascade step beyond the first.",
    hooks: {
      onCascadeStep: (p) => {
        if (p.ctx) p.ctx.mult += 0.6 * p.ctx.cascadeStep;
      },
    },
  },
  {
    id: "hoarder",
    name: "Hoarder",
    rarity: "common",
    cost: 5,
    desc: "Earn +1 Coin for every 3 Bone reagents cleared this order.",
    hooks: {
      onOrderStart: (p) => {
        p.self.runtime.bone = 0;
      },
      onTileCleared: (p) => {
        if (p.school === School.Bone) {
          p.self.runtime.bone = (p.self.runtime.bone ?? 0) + 1;
          if (p.self.runtime.bone >= 3) {
            p.self.runtime.bone -= 3;
            p.run.coin += 1;
          }
        }
      },
    },
  },
  {
    id: "tide_caller",
    name: "Tide Caller",
    rarity: "common",
    cost: 4,
    desc: "+3 Sugar per Tide reagent cleared.",
    hooks: {
      onTileCleared: (p) => {
        if (p.school === School.Tide && p.ctx) p.ctx.sugar += 3;
      },
    },
  },
  {
    id: "glass_cannon",
    name: "Glass Cannon",
    rarity: "rare",
    cost: 7,
    desc: "x3 Mult while intact. Shatters (disabled) if a stir scores nothing.",
    hooks: {
      onScore: (p) => {
        if (p.self.runtime.broken) return;
        if (p.ctx) p.ctx.xmult *= 3;
      },
      onStirStart: (p) => {
        p.self.runtime.scoredThisStir = 0;
      },
      onTileCleared: (p) => {
        p.self.runtime.scoredThisStir = 1;
      },
    },
  },
  {
    id: "overflow_cauldron",
    name: "Overflow Cauldron",
    rarity: "rare",
    cost: 7,
    desc: "Every 4th cascade this order brews a free Surge Stir.",
    hooks: {
      onOrderStart: (p) => {
        p.self.runtime.casc = 0;
      },
      onCascadeStep: (p) => {
        if (!p.ctx || p.ctx.cascadeStep === 0) return;
        p.self.runtime.casc = (p.self.runtime.casc ?? 0) + 1;
        if (p.self.runtime.casc >= 4) {
          p.self.runtime.casc -= 4;
          p.run.pendingStirs += 1;
        }
      },
    },
  },
  {
    id: "twin_flame",
    name: "Twin Flame",
    rarity: "legendary",
    cost: 10,
    desc: "Each special tile that triggers grants +2 Mult.",
    hooks: {
      onSpecialTriggered: (p) => {
        if (p.ctx) p.ctx.mult += 2;
      },
    },
  },
  {
    id: "necromancer",
    name: "Necromancer",
    rarity: "uncommon",
    cost: 6,
    desc: "Clearing Dusk reagents adds +2 Mult each.",
    hooks: {
      onTileCleared: (p) => {
        if (p.school === School.Dusk && p.ctx) p.ctx.mult += 2;
      },
    },
  },
  {
    id: "compound_interest",
    name: "Compound Interest",
    rarity: "uncommon",
    cost: 6,
    desc: "Raises interest cap by 5 Coin. The cauldron pays.",
    hooks: {
      onShopEnter: (p) => {
        if (!p.self.runtime.applied) {
          p.run.interestCap += 5;
          p.self.runtime.applied = 1;
        }
      },
    },
  },
  {
    id: "green_thumb",
    name: "Green Thumb",
    rarity: "common",
    cost: 5,
    desc: "First Bloom cleared each stir grants +1.5 Mult.",
    hooks: {
      onStirStart: (p) => {
        p.self.runtime.used = 0;
      },
      onTileCleared: (p) => {
        if (p.school === School.Bloom && !p.self.runtime.used && p.ctx) {
          p.ctx.mult += 1.5;
          p.self.runtime.used = 1;
        }
      },
    },
  },
  {
    id: "stargazer",
    name: "Stargazer",
    rarity: "rare",
    cost: 8,
    desc: "+10 Sugar and +1 Mult per Star reagent cleared.",
    hooks: {
      onTileCleared: (p) => {
        if (p.school === School.Star && p.ctx) {
          p.ctx.sugar += 10;
          p.ctx.mult += 1;
        }
      },
    },
  },
  {
    id: "big_cauldron",
    name: "Big Cauldron",
    rarity: "uncommon",
    cost: 6,
    desc: "+6 flat Sugar on every scoring stir. Simple. Reliable.",
    hooks: {
      onScore: (p) => {
        if (p.ctx && p.ctx.clearedCount > 0) p.ctx.sugar += 6;
      },
    },
  },
  {
    id: "midas_touch",
    name: "Midas Touch",
    rarity: "legendary",
    cost: 10,
    desc: "Every Elixir or Bomb you trigger mints +3 Coin.",
    hooks: {
      onSpecialTriggered: (p) => {
        if (p.special === "elixir" || p.special === "bomb") p.run.coin += 3;
      },
    },
  },
];

export const CHARMS_BY_ID: Record<string, CharmDef> = Object.fromEntries(
  CHARMS.map((c) => [c.id, c]),
);
