import { VoucherDef } from "../core/contracts";

/** Permanent run-wide upgrades. */
export const VOUCHERS: VoucherDef[] = [
  {
    id: "extra_slot",
    name: "Charm Cabinet",
    cost: 10,
    desc: "+1 Charm slot.",
    rarity: "rare",
    apply: (run) => {
      run.charmSlots += 1;
    },
  },
  {
    id: "extra_stir",
    name: "Iron Ladle",
    cost: 9,
    desc: "+1 base Stir every order.",
    rarity: "rare",
    apply: (run) => {
      run.baseStirs += 1;
    },
  },
  {
    id: "potion_belt",
    name: "Potion Belt",
    cost: 7,
    desc: "+1 Potion slot.",
    rarity: "uncommon",
    apply: (run) => {
      run.potionSlots += 1;
    },
  },
  {
    id: "cheap_rerolls",
    name: "Loose Floorboard",
    cost: 6,
    desc: "Shop rerolls cost 1 less (min 1).",
    rarity: "common",
    apply: (run) => {
      run.rerollBaseCost = Math.max(1, run.rerollBaseCost - 1);
    },
  },
  {
    id: "wider_meter",
    name: "Bubbling Core",
    cost: 8,
    desc: "Brew Meter fills with 1 fewer cascade.",
    rarity: "uncommon",
    apply: (run) => {
      run.brewMeterMax = Math.max(2, run.brewMeterMax - 1);
    },
  },
  {
    id: "fat_interest",
    name: "Velvet Purse",
    cost: 8,
    desc: "+5 interest cap.",
    rarity: "uncommon",
    apply: (run) => {
      run.interestCap += 5;
    },
  },
];

export const VOUCHERS_BY_ID: Record<string, VoucherDef> = Object.fromEntries(
  VOUCHERS.map((v) => [v.id, v]),
);
