import { School } from "./types";

/** Visual identity for each school. Shapes keep it colorblind-safe. */
export type TileShape = "circle" | "diamond" | "square" | "hexagon" | "triangle" | "star";

export interface SchoolStyle {
  name: string;
  color: number;
  glow: number;
  shape: TileShape;
}

export const SCHOOL_STYLES: Record<School, SchoolStyle> = {
  [School.Ember]: { name: "Ember", color: 0xff5a4d, glow: 0xff9a73, shape: "triangle" },
  [School.Tide]: { name: "Tide", color: 0x49b6ff, glow: 0x9fe0ff, shape: "circle" },
  [School.Bloom]: { name: "Bloom", color: 0x6ee07a, glow: 0xbdf5c4, shape: "diamond" },
  [School.Bone]: { name: "Bone", color: 0xe9e2cf, glow: 0xfffaf0, shape: "square" },
  [School.Dusk]: { name: "Dusk", color: 0xb479ff, glow: 0xd9b8ff, shape: "hexagon" },
  [School.Star]: { name: "Star", color: 0xffd35e, glow: 0xfff0b8, shape: "star" },
};

export const UI = {
  bg: 0x0b0713,
  bgPanel: 0x190f2b,
  bgPanelLight: 0x261642,
  ink: "#efe7ff",
  inkDim: "#b39ddb",
  inkFaint: "#7a6a9a",
  gold: "#ffd35e",
  good: "#6ee07a",
  bad: "#ff5a4d",
  accent: 0x9a5cff,
  accentText: "#c9a8ff",
  stroke: 0x3a2360,
  font: '"Georgia", "Palatino Linotype", "Book Antiqua", serif',
  fontUi: '"Segoe UI", "Trebuchet MS", system-ui, sans-serif',
};

export const RARITY_COLOR: Record<string, number> = {
  common: 0x8a93a8,
  uncommon: 0x49b6ff,
  rare: 0xff7ad1,
  legendary: 0xffd35e,
};

export const RARITY_TEXT: Record<string, string> = {
  common: "#a7b0c4",
  uncommon: "#7fcbff",
  rare: "#ff9ddd",
  legendary: "#ffe08a",
};
