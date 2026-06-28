import { NARRATIVE } from "../data/narrative";
export type GoalKind =
  | "brew"
  | "crates"
  | "medallions"
  | "phials"
  | "hoptoads"
  | "coinChests";

export interface PuzzleGoal {
  kind: GoalKind;
  label: string;
  target: number;
  current: number;
}

export function goalLabel(kind: GoalKind, target: number): string {
  switch (kind) {
    case "brew":
      return NARRATIVE.goalInfuse(target);
    case "crates":
      return NARRATIVE.goalCrates(target);
    case "medallions":
      return NARRATIVE.goalMedallions(target);
    case "phials":
      return NARRATIVE.goalPhials(target);
    case "hoptoads":
      return NARRATIVE.goalHoptoads(target);
    case "coinChests":
      return NARRATIVE.goalChests(target);
  }
}

export function isGoalMet(g: PuzzleGoal): boolean {
  return g.current >= g.target;
}

export function allGoalsMet(goals: PuzzleGoal[]): boolean {
  return goals.every(isGoalMet);
}
