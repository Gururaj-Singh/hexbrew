import { MetaSave, SaveSystem } from "./SaveSystem";
import {
  FAMILIARS,
  FAMILIAR_MAX_TIER,
  PACK_EVERY_PUZZLES,
  STAR_CHEST_COST,
} from "../data/familiars";
import { SPELLS, BOOSTS } from "../data/spells";
import { RNG } from "../core/rng";
import { TreasureVault } from "./TreasureVault";

/** XP, stars, familiars, spells, win streak — HP P&S-style meta layer. */
export const PlayerProfile = {
  xpForLevel(level: number): number {
    return 50 + level * 25;
  },

  addXp(meta: MetaSave, amount: number): MetaSave {
    const oldLevel = meta.playerLevel;
    let level = meta.playerLevel;
    let xp = meta.playerXp + amount;
    while (xp >= this.xpForLevel(level)) {
      xp -= this.xpForLevel(level);
      level += 1;
    }
    let next = { ...meta, playerLevel: level, playerXp: xp };
    for (let lv = oldLevel + 1; lv <= level; lv++) {
      next = this.grantLevelRewards(next, lv);
    }
    SaveSystem.save(next);
    return next;
  },

  addStars(meta: MetaSave, stars: number): MetaSave {
    const next = {
      ...meta,
      totalStars: meta.totalStars + stars,
      starChestPoints: meta.starChestPoints + stars,
    };
    SaveSystem.save(next);
    return next;
  },

  recordPuzzleWin(meta: MetaSave, stars: number, firstTry: boolean): {
    meta: MetaSave;
    packOpened: boolean;
    starChest: boolean;
    crystals: number;
  } {
    let m = this.addStars(meta, stars);
    m = this.addXp(m, 15 + stars * 10);
    m = { ...m, winStreak: m.winStreak + 1, puzzlesCleared: m.puzzlesCleared + 1 };
    if (firstTry) m = { ...m, creatureCrystals: m.creatureCrystals + 1 };

    let packOpened = false;
    if (m.puzzlesCleared % PACK_EVERY_PUZZLES === 0) {
      m = this.openCreaturePack(m);
      packOpened = true;
    }

    let starChest = false;
    if (m.starChestPoints >= STAR_CHEST_COST) {
      m = { ...m, starChestPoints: m.starChestPoints - STAR_CHEST_COST };
      m = this.openCreaturePack(m);
      starChest = true;
    }

    SaveSystem.save(m);
    return { meta: m, packOpened, starChest, crystals: firstTry ? 1 : 0 };
  },

  recordPuzzleLoss(meta: MetaSave): MetaSave {
    const m = { ...meta, winStreak: 0 };
    SaveSystem.save(m);
    return m;
  },

  openCreaturePack(meta: MetaSave): MetaSave {
    const rng = new RNG(Date.now() ^ meta.puzzlesCleared);
    const pool = FAMILIARS.filter((f) => f.unlockLevel <= meta.playerLevel);
    const pick = rng.pick(pool.length ? pool : FAMILIARS);
    const fams = { ...meta.familiars };
    const cur = fams[pick.id] ?? { tier: 0, dups: 0 };
    if (cur.tier === 0) {
      fams[pick.id] = { tier: 1, dups: 0 };
      if (!meta.equippedFamiliarId) meta = { ...meta, equippedFamiliarId: pick.id };
    } else if (cur.tier < FAMILIAR_MAX_TIER) {
      cur.dups += 1;
      if (cur.dups >= cur.tier) {
        cur.tier += 1;
        cur.dups = 0;
      }
      fams[pick.id] = cur;
    } else {
      meta = { ...meta, creaturePoints: meta.creaturePoints + rarityPoints(pick.rarity) };
    }
    const next = { ...meta, familiars: fams };
    SaveSystem.save(next);
    return next;
  },

  spendCreaturePoints(meta: MetaSave): MetaSave | null {
    if (meta.creaturePoints < 30) return null;
    let m = { ...meta, creaturePoints: meta.creaturePoints - 30 };
    m = this.openCreaturePack(m);
    return m;
  },

  unlockedSpells(meta: MetaSave): string[] {
    return SPELLS.filter((s) => s.unlockLevel <= meta.playerLevel).map((s) => s.id);
  },

  unlockedBoosts(meta: MetaSave): string[] {
    return BOOSTS.filter((b) => b.unlockLevel <= meta.playerLevel).map((b) => b.id);
  },

  familiarTier(meta: MetaSave, id: string): number {
    return meta.familiars[id]?.tier ?? 0;
  },

  ensureDefaults(meta: MetaSave): MetaSave {
    let m = TreasureVault.ensure(meta);
    if (!m.equippedFamiliarId) m = { ...m, equippedFamiliarId: "moon_owl" };
    if (!m.equippedCookieId) m = { ...m, equippedCookieId: "brave" };
    if (!m.equippedSpells?.length) m = { ...m, equippedSpells: ["arc_strike", "hex_burst"] };
    if (m.lives == null) m = { ...m, lives: 5, livesUpdatedAt: Date.now() };
    if (!m.familiars["moon_owl"]) {
      m = { ...m, familiars: { ...m.familiars, moon_owl: { tier: 1, dups: 0 } } };
    }
    if (!m.boostInventory["extra_stir"]) {
      m = { ...m, boostInventory: { ...m.boostInventory, extra_stir: 1, rune_seed: 1 } };
    }
    SaveSystem.save(m);
    return m;
  },

  grantLevelRewards(meta: MetaSave, newLevel: number): MetaSave {
    const inv = { ...meta.boostInventory };
    if (newLevel === 2) inv.extra_stir = (inv.extra_stir ?? 0) + 1;
    if (newLevel === 4) inv.rune_seed = (inv.rune_seed ?? 0) + 1;
    if (newLevel === 6) inv.vial_seed = (inv.vial_seed ?? 0) + 1;
    if (newLevel === 8) inv.lucky_star = (inv.lucky_star ?? 0) + 1;
    const next = { ...meta, boostInventory: inv };
    SaveSystem.save(next);
    return next;
  },

  addAlbumMoment(meta: MetaSave, momentId: string): MetaSave {
    if (meta.albumMoments.includes(momentId)) return meta;
    const next = { ...meta, albumMoments: [...meta.albumMoments, momentId] };
    SaveSystem.save(next);
    return next;
  },

  /** Grant a specific familiar card from a chest (new unlock or duplicate). */
  grantFamiliarCard(meta: MetaSave, familiarId: string): MetaSave {
    const fams = { ...meta.familiars };
    const cur = fams[familiarId] ?? { tier: 0, dups: 0 };
    let m = meta;
    if (cur.tier === 0) {
      fams[familiarId] = { tier: 1, dups: 0 };
      if (!m.equippedFamiliarId) m = { ...m, equippedFamiliarId: familiarId };
    } else if (cur.tier < FAMILIAR_MAX_TIER) {
      cur.dups += 1;
      if (cur.dups >= cur.tier) {
        cur.tier += 1;
        cur.dups = 0;
      }
      fams[familiarId] = cur;
    } else {
      m = { ...m, creaturePoints: m.creaturePoints + 3 };
    }
    const next = { ...m, familiars: fams };
    SaveSystem.save(next);
    return next;
  },
};

function rarityPoints(rarity: string): number {
  switch (rarity) {
    case "legendary":
      return 5;
    case "rare":
      return 3;
    case "uncommon":
      return 2;
    default:
      return 1;
  }
}
