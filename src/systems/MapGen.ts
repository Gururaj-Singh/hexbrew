import { RNG } from "../core/rng";
import { FloorMap, MapNode, NodeType } from "../core/map";

const COLS = 5;

export interface FloorGenOpts {
  rows?: number; // total rows including the boss row
}

/** Build a linear 5-chamber bonus tower (Cookie Run Special Episode style). */
export function generateSpecialEpisode(_rng: RNG): FloorMap {
  const rows = 5;
  const nodes: MapNode[] = [];
  for (let r = 0; r < rows; r++) {
    const id = `se-r${r}`;
    nodes.push({
      id,
      type: r === rows - 1 ? "boss" : r === 2 ? "bonus" : "battle",
      row: r,
      col: 2,
      next: r < rows - 1 ? [`se-r${r + 1}`] : [],
      done: false,
    });
  }
  return { floor: 1, rows, nodes, currentId: null };
}

/** Build a layered, fully-connected DAG for one floor. */
export function generateFloor(floor: number, rng: RNG, opts: FloorGenOpts = {}): FloorMap {
  const rows = Math.max(4, opts.rows ?? 6);
  const lastRow = rows - 1;
  const grid: MapNode[][] = [];

  for (let r = 0; r < rows; r++) {
    let count: number;
    if (r === 0) count = rng.int(2, 3);
    else if (r === lastRow) count = 1; // boss
    else count = rng.int(2, 4);
    count = Math.min(count, COLS);

    // distinct, sorted column slots spread across the width
    const slots = rng.shuffle([...Array(COLS).keys()]).slice(0, count).sort((a, b) => a - b);
    const cols = r === lastRow ? [Math.floor((COLS - 1) / 2)] : slots;

    grid.push(
      cols.map((col, i) => ({
        id: `f${floor}-r${r}-c${col}-${i}`,
        type: "battle" as NodeType,
        row: r,
        col,
        next: [],
        done: false,
      })),
    );
  }

  // ---- edges: connect each row to the next, no dead ends ----
  for (let r = 0; r < lastRow; r++) {
    const from = grid[r];
    const to = grid[r + 1];
    const incoming = new Map<string, number>(to.map((n) => [n.id, 0]));

    for (const src of from) {
      const nearest = nearestByCol(src, to);
      link(src, nearest, incoming);
      // sometimes fork to a second neighbour for branching
      if (to.length > 1 && rng.chance(0.4)) {
        const second = nearestByCol(src, to.filter((n) => n.id !== nearest.id));
        link(src, second, incoming);
      }
    }
    // guarantee every target has at least one parent
    for (const tgt of to) {
      if ((incoming.get(tgt.id) ?? 0) === 0) {
        const src = nearestByCol(tgt, from);
        link(src, tgt, incoming);
      }
    }
  }

  // ---- node types ----
  assignTypes(grid, rows, rng);

  return {
    floor,
    rows,
    nodes: grid.flat(),
    currentId: null,
  };
}

function link(src: MapNode, tgt: MapNode, incoming: Map<string, number>) {
  if (!src.next.includes(tgt.id)) {
    src.next.push(tgt.id);
    incoming.set(tgt.id, (incoming.get(tgt.id) ?? 0) + 1);
  }
}

function nearestByCol(ref: MapNode, pool: MapNode[]): MapNode {
  return pool.reduce((best, n) =>
    Math.abs(n.col - ref.col) < Math.abs(best.col - ref.col) ? n : best,
  );
}

function assignTypes(grid: MapNode[][], rows: number, rng: RNG) {
  const lastRow = rows - 1;
  const restRow = lastRow - 1;
  let shopRows = new Set<number>();

  for (let r = 0; r < rows; r++) {
    for (const node of grid[r]) {
      if (r === 0) {
        node.type = "battle";
      } else if (r === lastRow) {
        node.type = "boss";
      } else if (r === restRow && grid[restRow].indexOf(node) === 0) {
        node.type = "campfire"; // a guaranteed rest before the boss
      } else {
        node.type = pickMiddleType(r, rows, shopRows, rng);
        if (node.type === "shop") shopRows.add(r);
      }
    }
  }

  ensureExists(grid, rows, "shop", rng);
  ensureExists(grid, rows, "event", rng);
}

function pickMiddleType(r: number, rows: number, shopRows: Set<number>, rng: RNG): NodeType {
  const types: NodeType[] = ["battle", "event", "shop", "elite", "campfire"];
  const eliteOk = r >= Math.floor(rows / 2);
  const shopOk = !shopRows.has(r - 1) && !shopRows.has(r + 1);
  const weights = [
    55, // battle
    18, // event
    shopOk ? 12 : 0, // shop
    eliteOk ? 12 : 0, // elite
    5, // campfire
  ];
  return rng.weighted(types, weights);
}

/** Make sure at least one node of `type` exists somewhere in the middle rows. */
function ensureExists(grid: MapNode[][], rows: number, type: NodeType, rng: RNG) {
  const lastRow = rows - 1;
  const present = grid.some((row) => row.some((n) => n.type === type));
  if (present) return;
  const candidates: MapNode[] = [];
  for (let r = 1; r < lastRow - 1; r++) {
    for (const n of grid[r]) if (n.type === "battle") candidates.push(n);
  }
  if (candidates.length) rng.pick(candidates).type = type;
}
