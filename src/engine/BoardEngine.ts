import { RNG } from "../core/rng";
import { School, SpecialType, Tile, Pos, ALL_SCHOOLS } from "../core/types";
import { PotionBoardApi } from "../core/contracts";

export interface CellRef {
  id: number;
  school: School;
  special: SpecialType;
}

export interface ClearedCell {
  id: number;
  row: number;
  col: number;
  school: School;
  special: SpecialType;
  bySpecial: boolean;
}

export interface CreatedSpecial {
  id: number;
  row: number;
  col: number;
  school: School;
  special: SpecialType;
}

export interface ResolveStep {
  cascadeStep: number;
  cleared: ClearedCell[];
  created: CreatedSpecial[];
  triggered: number;
  /** Full board snapshot after gravity+refill, row-major. */
  grid: CellRef[];
}

export interface SwapResult {
  legal: boolean;
  steps: ResolveStep[];
}

const key = (r: number, c: number) => r * 1000 + c;

export class BoardEngine implements PotionBoardApi {
  readonly rows: number;
  readonly cols: number;
  private grid: (Tile | null)[][];
  private nextId = 1;
  private frozen = new Set<number>();
  private blocked = new Set<number>();

  constructor(
    rows: number,
    cols: number,
    private rng: RNG,
    private weights: number[],
    private disabledSchool: School | null,
  ) {
    this.rows = rows;
    this.cols = cols;
    this.grid = [];
    this.fillInitial();
  }

  // ---- public board access -------------------------------------------------

  snapshot(): CellRef[] {
    const out: CellRef[] = [];
    for (let r = 0; r < this.rows; r++) {
      for (let c = 0; c < this.cols; c++) {
        const t = this.grid[r][c]!;
        out.push({ id: t.id, school: t.school, special: t.special });
      }
    }
    return out;
  }

  tileAt(r: number, c: number): Tile | null {
    return this.grid[r]?.[c] ?? null;
  }

  isFrozen(r: number, c: number): boolean {
    return this.frozen.has(key(r, c));
  }

  setFrozen(positions: Pos[]): void {
    this.frozen.clear();
    for (const p of positions) this.frozen.add(key(p.row, p.col));
  }

  setBlockedCells(positions: Pos[]): void {
    this.blocked.clear();
    for (const p of positions) {
      if (p.row < 0 || p.row >= this.rows || p.col < 0 || p.col >= this.cols) continue;
      this.blocked.add(key(p.row, p.col));
      this.grid[p.row][p.col] = null;
    }
  }

  isBlocked(r: number, c: number): boolean {
    return this.blocked.has(key(r, c));
  }

  /** Additively freeze tiles (boss attacks) without clearing existing freezes. */
  addFrozen(positions: Pos[]): void {
    for (const p of positions) this.frozen.add(key(p.row, p.col));
  }

  /** Thaw specific tiles. */
  unfreeze(positions: Pos[]): void {
    for (const p of positions) this.frozen.delete(key(p.row, p.col));
  }

  /** Is there at least one legal, match-forming swap available? */
  hasMove(): boolean {
    for (let r = 0; r < this.rows; r++) {
      for (let c = 0; c < this.cols; c++) {
        if (this.grid[r][c]?.special !== "none") return true;
        if (c + 1 < this.cols && this.trySwapFormsMatch(r, c, r, c + 1)) return true;
        if (r + 1 < this.rows && this.trySwapFormsMatch(r, c, r + 1, c)) return true;
      }
    }
    return false;
  }

  /** Deep copy with an independent RNG. Used for AI/sim move evaluation. */
  clone(): BoardEngine {
    const e = new BoardEngine(
      this.rows,
      this.cols,
      new RNG(this.rng.int(0, 2 ** 30)),
      this.weights,
      this.disabledSchool,
    );
    e.grid = this.grid.map((row) => row.map((t) => (t ? { ...t } : null)));
    e.nextId = this.nextId;
    e.frozen = new Set(this.frozen);
    return e;
  }

  // ---- swapping & resolution ----------------------------------------------

  applySwap(a: Pos, b: Pos, currentStir: number): SwapResult {
    if (
      this.isFrozen(a.row, a.col) ||
      this.isFrozen(b.row, b.col) ||
      this.isBlocked(a.row, a.col) ||
      this.isBlocked(b.row, b.col)
    ) {
      return { legal: false, steps: [] };
    }
    const ta = this.grid[a.row][a.col];
    const tb = this.grid[b.row][b.col];
    if (!ta || !tb) return { legal: false, steps: [] };

    const activation = ta.special !== "none" || tb.special !== "none";

    this.swap(a, b);

    if (!activation && this.findMatchedCells().size === 0) {
      this.swap(a, b); // revert
      return { legal: false, steps: [] };
    }

    const steps: ResolveStep[] = [];
    let cascade = 0;

    if (activation) {
      steps.push(this.resolveActivation(a, b, currentStir));
      cascade = 1;
    }

    // Cascade loop.
    for (;;) {
      const step = this.resolveMatchStep(cascade, currentStir);
      if (!step) break;
      steps.push(step);
      cascade++;
    }

    return { legal: true, steps };
  }

  // ---- internals -----------------------------------------------------------

  private spawnableSchools(): School[] {
    return ALL_SCHOOLS.filter(
      (s) => s !== this.disabledSchool && this.weights[s] > 0,
    );
  }

  private rollSchool(): School {
    const pool = this.spawnableSchools();
    const w = pool.map((s) => this.weights[s]);
    return this.rng.weighted(pool, w);
  }

  private makeTile(school: School, stir: number): Tile {
    return { id: this.nextId++, school, special: "none", bornStir: stir };
  }

  private fillInitial(): void {
    this.grid = [];
    for (let r = 0; r < this.rows; r++) {
      const row: (Tile | null)[] = [];
      for (let c = 0; c < this.cols; c++) {
        let s: School;
        let guard = 0;
        do {
          s = this.rollSchool();
          guard++;
        } while (guard < 30 && this.causesInitialMatch(row, r, c, s));
        row.push({ id: this.nextId++, school: s, special: "none", bornStir: 0 });
      }
      this.grid.push(row);
    }
    // Guarantee at least one move exists.
    if (!this.hasMove()) this.scrambleBoard();
  }

  private causesInitialMatch(
    row: (Tile | null)[],
    r: number,
    c: number,
    s: School,
  ): boolean {
    if (c >= 2 && row[c - 1]?.school === s && row[c - 2]?.school === s) return true;
    if (
      r >= 2 &&
      this.grid[r - 1]?.[c]?.school === s &&
      this.grid[r - 2]?.[c]?.school === s
    )
      return true;
    return false;
  }

  private swap(a: Pos, b: Pos): void {
    const t = this.grid[a.row][a.col];
    this.grid[a.row][a.col] = this.grid[b.row][b.col];
    this.grid[b.row][b.col] = t;
  }

  private trySwapFormsMatch(r1: number, c1: number, r2: number, c2: number): boolean {
    if (this.isFrozen(r1, c1) || this.isFrozen(r2, c2)) return false;
    this.swap({ row: r1, col: c1 }, { row: r2, col: c2 });
    const ok = this.findMatchedCells().size > 0;
    this.swap({ row: r1, col: c1 }, { row: r2, col: c2 });
    return ok;
  }

  private cellsMatch(r1: number, c1: number, r2: number, c2: number): boolean {
    const a = this.grid[r1][c1];
    const b = this.grid[r2][c2];
    if (!a || !b) return false;
    if (a.special === "medallion" || a.special === "phial") return false;
    if (b.special === "medallion" || b.special === "phial") return false;
    if (a.special === "rune" || b.special === "rune") {
      return a.special === "rune" && b.special === "rune";
    }
    return a.school === b.school;
  }

  /** Returns the set of matched cell keys (runs of >=3). */
  private findMatchedCells(): Set<number> {
    const matched = new Set<number>();
    // horizontal
    for (let r = 0; r < this.rows; r++) {
      let run = 1;
      for (let c = 1; c <= this.cols; c++) {
        const same =
          c < this.cols &&
          this.grid[r][c] &&
          this.grid[r][c - 1] &&
          this.cellsMatch(r, c, r, c - 1);
        if (same) {
          run++;
        } else {
          if (run >= 3) for (let k = c - run; k < c; k++) matched.add(key(r, k));
          run = 1;
        }
      }
    }
    // vertical
    for (let c = 0; c < this.cols; c++) {
      let run = 1;
      for (let r = 1; r <= this.rows; r++) {
        const same =
          r < this.rows &&
          this.grid[r][c] &&
          this.grid[r - 1][c] &&
          this.cellsMatch(r, c, r - 1, c);
        if (same) {
          run++;
        } else {
          if (run >= 3) for (let k = r - run; k < r; k++) matched.add(key(k, c));
          run = 1;
        }
      }
    }
    return matched;
  }

  private runLengthH(r: number, c: number): number {
    const s = this.grid[r][c]!.school;
    let len = 1;
    let cc = c - 1;
    while (cc >= 0 && this.grid[r][cc]?.school === s) {
      len++;
      cc--;
    }
    cc = c + 1;
    while (cc < this.cols && this.grid[r][cc]?.school === s) {
      len++;
      cc++;
    }
    return len;
  }

  private runLengthV(r: number, c: number): number {
    const s = this.grid[r][c]!.school;
    let len = 1;
    let rr = r - 1;
    while (rr >= 0 && this.grid[rr][c]?.school === s) {
      len++;
      rr--;
    }
    rr = r + 1;
    while (rr < this.rows && this.grid[rr][c]?.school === s) {
      len++;
      rr++;
    }
    return len;
  }

  /** Resolve one cascade of natural matches. Returns null if none. */
  private resolveMatchStep(cascade: number, stir: number): ResolveStep | null {
    const matched = this.findMatchedCells();
    if (matched.size === 0) return null;

    const anchors = this.chooseSpecialAnchors(matched, null, null);

    // Cells to clear = matched minus anchors.
    const clearSet = new Set<number>();
    for (const m of matched) if (!anchors.has(m)) clearSet.add(m);

    const triggered = this.expandSpecialsInto(clearSet);
    return this.commitStep(cascade, clearSet, anchors, triggered, stir);
  }

  /** Resolve a special-activation swap (no natural match required). */
  private resolveActivation(a: Pos, b: Pos, stir: number): ResolveStep {
    const clearSet = new Set<number>();
    const ta = this.grid[a.row][a.col]!;
    const tb = this.grid[b.row][b.col]!;

    // Elixir combos / activations resolve via school targeting.
    const handle = (here: Pos, other: Pos) => {
      const t = this.grid[here.row][here.col]!;
      if (t.special === "none") return;
      if (t.special === "elixir") {
        const target = this.grid[other.row][other.col];
        const targetSchool =
          target && target.special === "none" ? target.school : null;
        if (targetSchool === null) {
          for (let r = 0; r < this.rows; r++)
            for (let c = 0; c < this.cols; c++) clearSet.add(key(r, c));
        } else {
          for (let r = 0; r < this.rows; r++)
            for (let c = 0; c < this.cols; c++)
              if (this.grid[r][c]?.school === targetSchool) clearSet.add(key(r, c));
        }
        clearSet.add(key(here.row, here.col));
      } else {
        clearSet.add(key(here.row, here.col));
      }
    };
    handle(a, b);
    handle(b, a);
    // If neither was elixir, also clear the partner so a vial/bomb swap reads well.
    if (ta.special !== "none") clearSet.add(key(b.row, b.col));
    if (tb.special !== "none") clearSet.add(key(a.row, a.col));

    const triggered = this.expandSpecialsInto(clearSet);
    return this.commitStep(0, clearSet, new Map(), triggered, stir);
  }

  /**
   * Decide which matched cells become special tiles. Returns map of cellKey ->
   * special type. swapA/swapB bias anchor placement toward the player's move.
   */
  private chooseSpecialAnchors(
    matched: Set<number>,
    _swapA: Pos | null,
    _swapB: Pos | null,
  ): Map<number, SpecialType> {
    const anchors = new Map<number, SpecialType>();
    const used = new Set<number>();

    const cells = [...matched].map((k) => ({ r: Math.floor(k / 1000), c: k % 1000, k }));

    // 1. Bombs at L/T intersections (highest priority).
    for (const { r, c, k } of cells) {
      if (this.runLengthH(r, c) >= 3 && this.runLengthV(r, c) >= 3) {
        anchors.set(k, "bomb");
        used.add(k);
      }
    }

    // 2. Horizontal runs.
    this.scanRunsForSpecials(true, matched, used, anchors);
    // 3. Vertical runs.
    this.scanRunsForSpecials(false, matched, used, anchors);

    return anchors;
  }

  private scanRunsForSpecials(
    horizontal: boolean,
    matched: Set<number>,
    used: Set<number>,
    anchors: Map<number, SpecialType>,
  ): void {
    const outer = horizontal ? this.rows : this.cols;
    const inner = horizontal ? this.cols : this.rows;
    for (let o = 0; o < outer; o++) {
      let start = -1;
      let school: School | null = null;
      for (let i = 0; i <= inner; i++) {
        const r = horizontal ? o : i;
        const c = horizontal ? i : o;
        const t = i < inner ? this.grid[r][c] : null;
        const inMatch = i < inner && matched.has(key(r, c));
        if (inMatch && t && (school === null || t.school === school)) {
          if (start === -1) {
            start = i;
            school = t.school;
          }
        } else {
          if (start !== -1) {
            const len = i - start;
            if (len >= 4) {
              const type: SpecialType = len >= 5 ? "elixir" : horizontal ? "vialH" : "vialV";
              // Anchor at the middle of the run if free.
              const mid = start + Math.floor(len / 2);
              for (let off = 0; off < len; off++) {
                const idx = ((mid - start + off) % len) + start;
                const rr = horizontal ? o : idx;
                const cc = horizontal ? idx : o;
                const kk = key(rr, cc);
                if (!used.has(kk)) {
                  anchors.set(kk, type);
                  used.add(kk);
                  break;
                }
              }
            }
            start = -1;
            school = null;
          }
          if (inMatch && t) {
            start = i;
            school = t.school;
          }
        }
      }
    }
  }

  /** BFS-expand the clear set through any special tiles it touches. */
  private expandSpecialsInto(clearSet: Set<number>): number {
    const queue = [...clearSet];
    const triggeredCells = new Set<number>();
    let triggered = 0;

    while (queue.length) {
      const k = queue.pop()!;
      const r = Math.floor(k / 1000);
      const c = k % 1000;
      const t = this.grid[r][c];
      if (!t || t.special === "none") continue;
      if (triggeredCells.has(k)) continue;
      triggeredCells.add(k);
      triggered++;

      const add = (rr: number, cc: number) => {
        if (rr < 0 || rr >= this.rows || cc < 0 || cc >= this.cols) return;
        if (!this.grid[rr][cc]) return;
        const nk = key(rr, cc);
        if (!clearSet.has(nk)) {
          clearSet.add(nk);
          queue.push(nk);
        } else if (this.grid[rr][cc]!.special !== "none" && !triggeredCells.has(nk)) {
          queue.push(nk);
        }
      };

      switch (t.special) {
        case "vialH":
          for (let cc = 0; cc < this.cols; cc++) add(r, cc);
          break;
        case "vialV":
          for (let rr = 0; rr < this.rows; rr++) add(rr, c);
          break;
        case "bomb":
          for (let dr = -1; dr <= 1; dr++)
            for (let dc = -1; dc <= 1; dc++) add(r + dr, c + dc);
          break;
        case "elixir": {
          const target = t.school;
          for (let rr = 0; rr < this.rows; rr++)
            for (let cc = 0; cc < this.cols; cc++)
              if (this.grid[rr][cc]?.school === target) add(rr, cc);
          break;
        }
        default:
          break;
      }
    }
    return triggered;
  }

  private commitStep(
    cascade: number,
    clearSet: Set<number>,
    anchors: Map<number, SpecialType>,
    triggered: number,
    stir: number,
  ): ResolveStep {
    const cleared: ClearedCell[] = [];
    const created: CreatedSpecial[] = [];

    // Record + remove cleared cells.
    for (const k of clearSet) {
      const r = Math.floor(k / 1000);
      const c = k % 1000;
      const t = this.grid[r][c];
      if (!t) continue;
      cleared.push({
        id: t.id,
        row: r,
        col: c,
        school: t.school,
        special: t.special,
        bySpecial: t.special !== "none",
      });
      this.grid[r][c] = null;
    }

    // Transform anchors into special tiles in place (they survive).
    for (const [k, type] of anchors) {
      const r = Math.floor(k / 1000);
      const c = k % 1000;
      const t = this.grid[r][c];
      if (!t) continue; // could have been consumed by a special blast
      t.special = type;
      t.bornStir = stir;
      created.push({ id: t.id, row: r, col: c, school: t.school, special: type });
    }

    this.applyGravity(stir);

    return { cascadeStep: cascade, cleared, created, triggered, grid: this.snapshot() };
  }

  private applyGravity(stir: number): void {
    for (let c = 0; c < this.cols; c++) {
      let write = this.rows - 1;
      for (let r = this.rows - 1; r >= 0; r--) {
        if (this.isBlocked(r, c)) {
          write = r - 1;
          continue;
        }
        const t = this.grid[r][c];
        if (t) {
          this.grid[write][c] = t;
          if (write !== r) this.grid[r][c] = null;
          write--;
          while (write >= 0 && this.isBlocked(write, c)) write--;
        }
      }
      for (let r = write; r >= 0; r--) {
        if (this.isBlocked(r, c)) continue;
        this.grid[r][c] = this.makeTile(this.rollSchool(), stir);
      }
    }
  }

  // ---- mutation (unique mechanic) -----------------------------------------

  /** Tiles idle for too long mutate to a random school. Returns changed ids. */
  mutateIdle(currentStir: number, mutationStirs: number): number[] {
    if (mutationStirs <= 0) return [];
    const changed: number[] = [];
    for (let r = 0; r < this.rows; r++) {
      for (let c = 0; c < this.cols; c++) {
        const t = this.grid[r][c];
        if (!t || t.special !== "none" || this.isFrozen(r, c)) continue;
        if (currentStir - t.bornStir >= mutationStirs) {
          const old = t.school;
          let s = this.rollSchool();
          if (s === old) s = this.rollSchool();
          t.school = s;
          t.bornStir = currentStir;
          changed.push(t.id);
        }
      }
    }
    return changed;
  }

  // ---- PotionBoardApi ------------------------------------------------------

  transmuteSchool(from: School, to: School): number {
    let n = 0;
    for (let r = 0; r < this.rows; r++)
      for (let c = 0; c < this.cols; c++) {
        const t = this.grid[r][c];
        if (t && t.school === from && t.special === "none") {
          t.school = to;
          n++;
        }
      }
    return n;
  }

  scrambleBoard(): void {
    const schools: School[] = [];
    for (let r = 0; r < this.rows; r++)
      for (let c = 0; c < this.cols; c++) {
        const t = this.grid[r][c];
        if (t) schools.push(t.school);
      }
    this.rng.shuffle(schools);
    let i = 0;
    for (let r = 0; r < this.rows; r++)
      for (let c = 0; c < this.cols; c++) {
        const t = this.grid[r][c];
        if (t) t.school = schools[i++];
      }
  }

  clearRandom(n: number): void {
    const cells: Pos[] = [];
    for (let r = 0; r < this.rows; r++)
      for (let c = 0; c < this.cols; c++)
        if (this.grid[r][c] && !this.isFrozen(r, c)) cells.push({ row: r, col: c });
    this.rng.shuffle(cells);
    for (let i = 0; i < Math.min(n, cells.length); i++) {
      this.grid[cells[i].row][cells[i].col] = null;
    }
    this.applyGravity(9999);
  }

  schoolOnBoard(): School[] {
    const set = new Set<School>();
    for (let r = 0; r < this.rows; r++)
      for (let c = 0; c < this.cols; c++) {
        const t = this.grid[r][c];
        if (t) set.add(t.school);
      }
    return [...set];
  }

  /** Candy Crush–style hint: first legal swap found, or null. */
  getHintSwap(): [Pos, Pos] | null {
    for (let r = 0; r < this.rows; r++) {
      for (let c = 0; c < this.cols; c++) {
        if (c + 1 < this.cols && this.trySwapFormsMatch(r, c, r, c + 1)) {
          return [{ row: r, col: c }, { row: r, col: c + 1 }];
        }
        if (r + 1 < this.rows && this.trySwapFormsMatch(r, c, r + 1, c)) {
          return [{ row: r, col: c }, { row: r + 1, col: c }];
        }
      }
    }
    return null;
  }

  /** Place goal pieces for HP P&S-style objectives. */
  placeGoalPiece(special: SpecialType, stir: number): boolean {
    const cells: Pos[] = [];
    for (let r = 0; r < this.rows; r++)
      for (let c = 0; c < this.cols; c++) {
        if (!this.grid[r][c] || this.isBlocked(r, c)) continue;
        if (this.grid[r][c]!.special !== "none") continue;
        cells.push({ row: r, col: c });
      }
    if (!cells.length) return false;
    this.rng.shuffle(cells);
    const p = cells[0];
    const t = this.grid[p.row][p.col]!;
    t.special = special;
    if (special === "rune") t.school = School.Star;
    if (special === "medallion") t.school = School.Bone;
    if (special === "phial") t.school = School.Tide;
    t.bornStir = stir;
    return true;
  }

  /** Medallions/phials that reached the bottom row. */
  collectBottomGoals(): { medallions: number; phials: number } {
    let medallions = 0;
    let phials = 0;
    for (let c = 0; c < this.cols; c++) {
      const t = this.grid[this.rows - 1][c];
      if (!t) continue;
      if (t.special === "medallion") {
        medallions++;
        this.grid[this.rows - 1][c] = null;
      }
      if (t.special === "phial") {
        phials++;
        this.grid[this.rows - 1][c] = null;
      }
    }
    if (medallions || phials) this.applyGravity(9999);
    return { medallions, phials };
  }

  /** Nudge phials down one row when a match happened nearby (cauldron delivery). */
  nudgePhials(): number {
    let moved = 0;
    for (let r = this.rows - 2; r >= 0; r--) {
      for (let c = 0; c < this.cols; c++) {
        const t = this.grid[r][c];
        if (!t || t.special !== "phial") continue;
        const below = r + 1;
        if (this.isBlocked(below, c) || this.grid[below][c]) continue;
        this.grid[below][c] = t;
        this.grid[r][c] = null;
        moved++;
      }
    }
    return moved;
  }

  clearRow(row: number, stir: number): ResolveStep[] {
    const clearSet = new Set<number>();
    for (let c = 0; c < this.cols; c++) {
      if (this.grid[row][c] && !this.isBlocked(row, c)) clearSet.add(key(row, c));
    }
    return this.commitClearOnly(clearSet, stir);
  }

  clearCol(col: number, stir: number): ResolveStep[] {
    const clearSet = new Set<number>();
    for (let r = 0; r < this.rows; r++) {
      if (this.grid[r][col] && !this.isBlocked(r, col)) clearSet.add(key(r, col));
    }
    return this.commitClearOnly(clearSet, stir);
  }

  clearBurst(center: Pos, radius: number, stir: number): ResolveStep[] {
    const clearSet = new Set<number>();
    for (let dr = -radius; dr <= radius; dr++) {
      for (let dc = -radius; dc <= radius; dc++) {
        const r = center.row + dr;
        const c = center.col + dc;
        if (r < 0 || r >= this.rows || c < 0 || c >= this.cols) continue;
        if (this.grid[r][c] && !this.isBlocked(r, c)) clearSet.add(key(r, c));
      }
    }
    return this.commitClearOnly(clearSet, stir);
  }

  clearMostCommonSchool(stir: number): ResolveStep[] {
    const counts = new Array(6).fill(0);
    for (let r = 0; r < this.rows; r++)
      for (let c = 0; c < this.cols; c++) {
        const t = this.grid[r][c];
        if (t && t.special === "none") counts[t.school]++;
      }
    let best = 0;
    for (let i = 1; i < counts.length; i++) if (counts[i] > counts[best]) best = i;
    const clearSet = new Set<number>();
    for (let r = 0; r < this.rows; r++)
      for (let c = 0; c < this.cols; c++) {
        const t = this.grid[r][c];
        if (t && t.school === best && t.special === "none") clearSet.add(key(r, c));
      }
    return this.commitClearOnly(clearSet, stir);
  }

  private commitClearOnly(clearSet: Set<number>, stir: number): ResolveStep[] {
    if (!clearSet.size) return [];
    const steps: ResolveStep[] = [];
    const triggered = this.expandSpecialsInto(clearSet);
    steps.push(this.commitStep(0, clearSet, new Map(), triggered, stir));
    let cascade = 1;
    for (;;) {
      const step = this.resolveMatchStep(cascade, stir);
      if (!step) break;
      steps.push(step);
      cascade++;
    }
    return steps;
  }
}
