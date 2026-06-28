import { BossDef } from "../core/contracts";
import { School } from "../core/types";

/** Boss customers. Each applies a Hex AND performs an active sabotage attack. */
export const BOSSES: BossDef[] = [
  {
    id: "plague_rat",
    name: "The Plague Rat",
    blurb: "\"Make it... potent. Cough.\"",
    hex: "Bloom reagents are barred from the cauldron.",
    applyHex: (_run, hex) => {
      hex.disabledSchool = School.Bloom;
    },
    attack: {
      kind: "rot",
      every: 3,
      tell: "The Rat coughs - reagents rot to Bone!",
    },
  },
  {
    id: "hollow_bride",
    name: "The Hollow Bride",
    blurb: "\"My groom never came. Neither will your stirs.\"",
    hex: "-1 Stir this order.",
    applyHex: (_run, hex) => {
      hex.stirPenalty = 1;
    },
    attack: {
      kind: "drain",
      every: 3,
      tell: "The Bride weeps - a Stir is stolen!",
    },
  },
  {
    id: "frost_warden",
    name: "The Frost Warden",
    blurb: "\"Everything freezes, given time.\"",
    hex: "The four corner reagents are frozen and cannot be swapped.",
    applyHex: (_run, hex) => {
      hex.frozenCorners = true;
    },
    attack: {
      kind: "freeze",
      every: 2,
      tell: "A cold snap freezes more reagents!",
    },
  },
  {
    id: "fog_seer",
    name: "The Fog Seer",
    blurb: "\"You don't get to see the future. Only me.\"",
    hex: "Reagents are shrouded in fog until matched nearby.",
    applyHex: (_run, hex) => {
      hex.fog = true;
    },
    attack: {
      kind: "scramble",
      every: 3,
      tell: "The Seer warps the board into fog!",
    },
  },
  {
    id: "tax_collector",
    name: "The Tax Collector",
    blurb: "\"The order just went up. Inflation.\"",
    hex: "Quota is 25% higher than usual.",
    applyHex: (_run, hex) => {
      hex.quotaMult = 1.25;
    },
    attack: {
      kind: "tax",
      every: 2,
      tell: "The Collector taxes your brewed Essence!",
    },
  },
  {
    id: "ash_baron",
    name: "The Ash Baron",
    blurb: "\"Burn it all down for me, won't you?\"",
    hex: "Ember reagents are barred. Find another way.",
    applyHex: (_run, hex) => {
      hex.disabledSchool = School.Ember;
    },
    attack: {
      kind: "freeze",
      every: 3,
      tell: "Cinders scorch and seal reagents shut!",
    },
  },
];
