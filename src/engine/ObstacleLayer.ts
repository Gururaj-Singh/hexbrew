import { RNG } from "../core/rng";
import { Pos } from "../core/types";
import { GoalKind } from "../core/goals";

export type ObstacleKind = "crate" | "crate2" | "hoptoad" | "coinchest";

export interface Obstacle {
  kind: ObstacleKind;
  row: number;
  col: number;
  hp: number;
}

const key = (r: number, c: number) => r * 1000 + c;

/** Board blockers: crates, hop-toads, coin chests (HP P&S-style hazards). */
export class ObstacleLayer {
  private map = new Map<number, Obstacle>();

  constructor(
    readonly rows: number,
    readonly cols: number,
  ) {}

  snapshot(): Obstacle[] {
    return [...this.map.values()];
  }

  at(r: number, c: number): Obstacle | null {
    return this.map.get(key(r, c)) ?? null;
  }

  isBlocked(r: number, c: number): boolean {
    return this.map.has(key(r, c));
  }

  blockedPositions(): Pos[] {
    return [...this.map.values()].map((o) => ({ row: o.row, col: o.col }));
  }

  /** Seed obstacles from secondary puzzle goals. */
  seed(goals: GoalKind[], rng: RNG): void {
    this.map.clear();
    for (const g of goals) {
      if (g === "crates") {
        const n = 4 + rng.int(0, 3);
        for (let i = 0; i < n; i++) this.place(rng, "crate");
      }
      if (g === "hoptoads") {
        const n = 2 + rng.int(0, 2);
        for (let i = 0; i < n; i++) this.place(rng, "hoptoad");
      }
      if (g === "coinChests") {
        const n = 1 + rng.int(0, 1);
        for (let i = 0; i < n; i++) this.place(rng, "coinchest");
      }
    }
  }

  private place(rng: RNG, kind: ObstacleKind): void {
    for (let t = 0; t < 40; t++) {
      const row = rng.int(0, Math.max(1, this.rows - 3));
      const col = rng.int(0, Math.max(0, this.cols - 1));
      const k = key(row, col);
      if (this.map.has(k)) continue;
      const hp = kind === "coinchest" ? 3 : 1;
      this.map.set(k, { kind, row, col, hp });
      return;
    }
  }

  /** Damage blockers adjacent to a cleared cell. */
  damageAdjacent(r: number, c: number): ObstacleKind[] {
    const cleared: ObstacleKind[] = [];
    const neighbors = [
      { row: r - 1, col: c },
      { row: r + 1, col: c },
      { row: r, col: c - 1 },
      { row: r, col: c + 1 },
    ];
    for (const p of neighbors) {
      if (p.row < 0 || p.row >= this.rows || p.col < 0 || p.col >= this.cols) continue;
      const o = this.at(p.row, p.col);
      if (!o) continue;
      if (o.kind === "hoptoad") {
        cleared.push(o.kind);
        this.map.delete(key(p.row, p.col));
        continue;
      }
      o.hp -= 1;
      if (o.hp <= 0) {
        cleared.push(o.kind);
        this.map.delete(key(p.row, p.col));
      }
    }
    return cleared;
  }

  /** Hop-toads skitter each stir. */
  tickHoptoads(rng: RNG): { from: Pos; to: Pos }[] {
    const moves: { from: Pos; to: Pos }[] = [];
    const toads = [...this.map.values()].filter((o) => o.kind === "hoptoad");
    for (const toad of toads) {
      const from = { row: toad.row, col: toad.col };
      const dirs = [
        { dr: 1, dc: -1 },
        { dr: 1, dc: 1 },
        { dr: 0, dc: -1 },
        { dr: 0, dc: 1 },
      ];
      const options = dirs
        .map((d) => ({ row: toad.row + d.dr, col: toad.col + d.dc }))
        .filter(
          (p) =>
            p.row >= 0 &&
            p.row < this.rows &&
            p.col >= 0 &&
            p.col < this.cols &&
            !this.map.has(key(p.row, p.col)),
        );
      if (!options.length) continue;
      const dest = rng.pick(options);
      this.map.delete(key(toad.row, toad.col));
      toad.row = dest.row;
      toad.col = dest.col;
      this.map.set(key(dest.row, dest.col), toad);
      moves.push({ from, to: dest });
    }
    return moves;
  }

  removeAt(r: number, c: number): ObstacleKind | null {
    const o = this.at(r, c);
    if (!o) return null;
    this.map.delete(key(r, c));
    return o.kind;
  }
}
