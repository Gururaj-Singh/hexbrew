/** Castle mystery narrative — single source of truth for player-facing copy. */

export const FLOOR_TITLES: Record<number, string> = {
  1: "The Forgotten Gate",
  2: "Hall of Whispers",
  3: "Vault of Echoes",
  4: "Throne of the Lich Brewer",
};

export const ENDLESS_FLOOR_TITLES = [
  "Spire of Endless Mist",
  "Banquet of Shadows",
  "Cauldron Depths",
  "Abyssal Ramparts",
  "Crown of Ash",
  "Nightmare Gallery",
  "Obsidian Belfry",
  "Witch's Eclipse",
];

export function floorTitle(chapter: number, endless: boolean): string {
  if (!endless) return FLOOR_TITLES[chapter] ?? `Unknown Depths ${chapter}`;
  return ENDLESS_FLOOR_TITLES[(chapter - 1) % ENDLESS_FLOOR_TITLES.length];
}

export const NARRATIVE = {
  gameName: "HEXBREW",
  tagline: "shatter the seals — claim the castle",

  /** Puzzle objective (was "order/quota"). */
  sealPower: "Seal Power",
  arcaneMoves: "Arcane Moves",
  infuseSeal: "Infuse the Seal",
  sealProgress: (cur: number, max: number) => `${cur} / ${max} essence`,

  chamberTrial: "Trial Chamber",
  chamberElite: "Elite Trial",
  chamberBoss: "Guardian Duel",
  chamberBonus: "Hidden Vault",

  winBanner: "SEAL SHATTERED!",
  loseBanner: "THE CURSE HOLDS...",
  loseNoLives: "OUT OF ARCANE VIGOR",

  mapClimb: "Ascend the castle — break every seal to go deeper.",
  mapStart: "Enter from the dungeon gate below.",

  spiritWaiting: "A trapped spirit watches the seal…",
  eliteSpirit: "ELITE SEAL",
  bossSpirit: "GUARDIAN SEAL",

  goalInfuse: (n: number) => `Infuse seal with ${n} essence`,
  goalCrates: (n: number) => `Shatter ${n} cursed crates`,
  goalMedallions: (n: number) => `Drop ${n} soul medallions`,
  goalPhials: (n: number) => `Deliver ${n} binding phials`,
  goalHoptoads: (n: number) => `Banish ${n} hop-toads`,
  goalChests: (n: number) => `Open ${n} arcane chests`,

  charms: "RELICS",
  potions: "ELIXIRS",
  surgeMeter: "SURGE",
};
