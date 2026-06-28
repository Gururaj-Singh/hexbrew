/**
 * Branching floor map (Slay-the-Spire-style layered DAG). Pure data so it can
 * be generated and reasoned about without Phaser.
 */

export type NodeType = "battle" | "elite" | "boss" | "shop" | "event" | "campfire" | "bonus";

export interface MapNode {
  id: string;
  type: NodeType;
  row: number; // depth, 0 = entry row (castle dungeon gate)
  col: number; // column slot for layout
  next: string[]; // node ids in row+1 this node links to
  done: boolean;
  /** Stars earned (0–3) on this chamber. */
  stars?: number;
}

export interface FloorMap {
  floor: number; // == run.chapter
  rows: number;
  nodes: MapNode[];
  /** Last resolved node id. null = at the entrance (any row-0 node reachable). */
  currentId: string | null;
}

export function nodeById(map: FloorMap, id: string): MapNode | undefined {
  return map.nodes.find((n) => n.id === id);
}

export function nodesInRow(map: FloorMap, row: number): MapNode[] {
  return map.nodes.filter((n) => n.row === row);
}

/** Ids the player may travel to right now. */
export function reachableNodeIds(map: FloorMap): string[] {
  if (map.currentId === null) {
    return nodesInRow(map, 0).map((n) => n.id);
  }
  const cur = nodeById(map, map.currentId);
  return cur ? [...cur.next] : [];
}
