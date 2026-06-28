import { SpecialType } from "../core/types";

/** Cookie Run: Puzzle World — cookie roster with skill booster types. */
export interface CookieDef {
  id: string;
  name: string;
  desc: string;
  unlockLevel: number;
  /** Booster spawned when skill meter fills. */
  booster: SpecialType;
}

export const COOKIES: CookieDef[] = [
  { id: "brave", name: "Brave Cookie", desc: "Spawns a line-clear vial.", unlockLevel: 1, booster: "vialH" },
  { id: "strawberry", name: "Strawberry Cookie", desc: "Spawns a 3×3 bomb.", unlockLevel: 2, booster: "bomb" },
  { id: "wizard", name: "Wizard Cookie", desc: "Spawns a color-clear elixir.", unlockLevel: 4, booster: "elixir" },
  { id: "angel", name: "Angel Cookie", desc: "Spawns a vertical vial.", unlockLevel: 6, booster: "vialV" },
  { id: "devil", name: "Devil Cookie", desc: "Spawns a powerful bomb.", unlockLevel: 8, booster: "bomb" },
  { id: "herb", name: "Herb Cookie", desc: "Spawns rune gems for spells.", unlockLevel: 10, booster: "rune" },
];

export const COOKIES_BY_ID = Object.fromEntries(COOKIES.map((c) => [c.id, c]));

export const SKILL_METER_MAX = 100;
