/** Local top-scores table, persisted alongside the meta save. */
export interface ScoreEntry {
  name: string;
  score: number;
}

const KEY = "hexbrew.scores.v1";
const MAX = 8;

const SEED: ScoreEntry[] = [
  { name: "Mortar Magnus", score: 300000 },
  { name: "Vialene", score: 250000 },
  { name: "Brewmaster Sol", score: 200000 },
  { name: "Cinder", score: 150000 },
  { name: "Tideweaver", score: 90000 },
];

export const HighScores = {
  load(): ScoreEntry[] {
    try {
      const raw = localStorage.getItem(KEY);
      if (!raw) return [...SEED];
      const list = JSON.parse(raw) as ScoreEntry[];
      if (!Array.isArray(list) || list.length === 0) return [...SEED];
      return list;
    } catch {
      return [...SEED];
    }
  },

  save(list: ScoreEntry[]): void {
    try {
      localStorage.setItem(KEY, JSON.stringify(list.slice(0, MAX)));
    } catch {
      /* storage unavailable - ignore */
    }
  },

  /** Would this score make it onto the board? */
  qualifies(score: number): boolean {
    if (score <= 0) return false;
    const list = this.load();
    return list.length < MAX || score > list[list.length - 1].score;
  },

  /** Insert a score, persist, and return the sorted list + the new row index. */
  insert(name: string, score: number): { list: ScoreEntry[]; rank: number } {
    const list = this.load();
    const entry: ScoreEntry = { name: name.trim() || "Player", score };
    list.push(entry);
    list.sort((a, b) => b.score - a.score);
    const trimmed = list.slice(0, MAX);
    const rank = trimmed.indexOf(entry);
    this.save(trimmed);
    return { list: trimmed, rank };
  },
};
