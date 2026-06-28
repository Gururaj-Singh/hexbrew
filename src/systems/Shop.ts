import { RunState } from "../core/contracts";
import { Rarity, School, ALL_SCHOOLS } from "../core/types";
import { SCHOOL_STYLES } from "../core/theme";
import { CHARMS } from "../data/charms";
import { POTIONS } from "../data/potions";
import { VOUCHERS } from "../data/vouchers";

export type ShopKind = "charm" | "potion" | "voucher" | "reagent";

export interface ShopItem {
  kind: ShopKind;
  refId: string;
  name: string;
  cost: number;
  desc: string;
  rarity?: Rarity;
  sold: boolean;
  /** For reagent packs: mutate the run deck directly. */
  apply?: (run: RunState) => void;
}

const RARITY_WEIGHT: Record<Rarity, number> = {
  common: 100,
  uncommon: 42,
  rare: 14,
  legendary: 3,
};

export class ShopModel {
  charms: ShopItem[] = [];
  potions: ShopItem[] = [];
  vouchers: ShopItem[] = [];
  reagents: ShopItem[] = [];
  rerolls = 0;

  constructor(private run: RunState) {
    this.restock();
  }

  rerollCost(): number {
    return this.run.rerollBaseCost + this.rerolls;
  }

  reroll(): boolean {
    const cost = this.rerollCost();
    if (this.run.coin < cost) return false;
    this.run.coin -= cost;
    this.rerolls++;
    this.restock();
    return true;
  }

  buy(item: ShopItem): boolean {
    if (item.sold || this.run.coin < item.cost) return false;
    this.run.coin -= item.cost;
    item.sold = true;
    return true;
  }

  private restock(): void {
    const rng = this.run.rng;
    const ownedCharms = new Set(this.run.charms.map((c) => c.def.id));

    // Only one charm per restock: relics arrive slowly so the inventory and
    // charm slots stay meaningful (also obtainable from elite/boss rewards).
    const charmPool = CHARMS.filter((c) => !ownedCharms.has(c.id));
    this.charms = this.pickN(1, charmPool, (c) => RARITY_WEIGHT[c.rarity]).map((c) => ({
      kind: "charm" as const,
      refId: c.id,
      name: c.name,
      cost: c.cost,
      desc: c.desc,
      rarity: c.rarity,
      sold: false,
    }));

    this.potions = this.pickN(1, POTIONS, (p) => RARITY_WEIGHT[p.rarity]).map((p) => ({
      kind: "potion" as const,
      refId: p.id,
      name: p.name,
      cost: p.cost,
      desc: p.desc,
      rarity: p.rarity,
      sold: false,
    }));

    const voucher = this.pickN(1, VOUCHERS, (v) => RARITY_WEIGHT[v.rarity])[0] ?? rng.pick(VOUCHERS);
    this.vouchers = [
      {
        kind: "voucher",
        refId: voucher.id,
        name: voucher.name,
        cost: voucher.cost,
        desc: voucher.desc,
        rarity: voucher.rarity,
        sold: false,
      },
    ];

    this.reagents = this.makeReagentPacks(1);
  }

  private pickN<T>(n: number, pool: T[], weight: (t: T) => number): T[] {
    const items = [...pool];
    const out: T[] = [];
    for (let i = 0; i < n && items.length; i++) {
      const w = items.map(weight);
      const chosen = this.run.rng.weighted(items, w);
      out.push(chosen);
      items.splice(items.indexOf(chosen), 1);
    }
    return out;
  }

  /** Deckbuilding offers: enrich, concentrate, banish, or upgrade a school. */
  private makeReagentPacks(n: number): ShopItem[] {
    const rng = this.run.rng;
    const out: ShopItem[] = [];
    const kinds = ["enrich", "banish", "upgrade", "concentrate"];
    const kindRarity: Record<string, Rarity> = {
      enrich: "common",
      banish: "uncommon",
      upgrade: "uncommon",
      concentrate: "rare",
    };
    const usedSchools = new Set<School>();

    for (let i = 0; i < n; i++) {
      // Rarer reagent effects surface less often.
      const kind = rng.weighted(kinds, kinds.map((k) => RARITY_WEIGHT[kindRarity[k]]));
      let school = rng.pick(ALL_SCHOOLS);
      let guard = 0;
      while (usedSchools.has(school) && guard++ < 6) school = rng.pick(ALL_SCHOOLS);
      usedSchools.add(school);
      const style = SCHOOL_STYLES[school];

      if (kind === "enrich") {
        out.push({
          kind: "reagent",
          refId: `enrich_${school}`,
          name: `Sack of ${style.name}`,
          cost: 4,
          desc: `${style.name} reagents appear much more often (+6 weight).`,
          rarity: kindRarity.enrich,
          sold: false,
          apply: (run) => {
            run.reagentWeights[school] += 6;
          },
        });
      } else if (kind === "banish") {
        const banishable = this.run.reagentWeights[school] > 0;
        out.push({
          kind: "reagent",
          refId: `banish_${school}`,
          name: `Banish ${style.name}`,
          cost: 5,
          desc: banishable
            ? `Remove ${style.name} from the cauldron entirely. Thin the deck.`
            : `${style.name} already banished.`,
          rarity: kindRarity.banish,
          sold: !banishable,
          apply: (run) => {
            run.reagentWeights[school] = 0;
          },
        });
      } else if (kind === "upgrade") {
        out.push({
          kind: "reagent",
          refId: `upgrade_${school}`,
          name: `Refined ${style.name}`,
          cost: 5,
          desc: `Permanently +5 base Sugar for ${style.name}.`,
          rarity: kindRarity.upgrade,
          sold: false,
          apply: (run) => {
            run.schoolSugar[school] += 5;
          },
        });
      } else {
        out.push({
          kind: "reagent",
          refId: `concentrate_${school}`,
          name: `Concentrate: ${style.name}`,
          cost: 6,
          desc: `${style.name} +10 weight, but all other schools -1.`,
          rarity: kindRarity.concentrate,
          sold: false,
          apply: (run) => {
            for (const s of ALL_SCHOOLS) {
              if (s === school) run.reagentWeights[s] += 10;
              else if (run.reagentWeights[s] > 0)
                run.reagentWeights[s] = Math.max(1, run.reagentWeights[s] - 1);
            }
          },
        });
      }
    }
    return out;
  }
}
