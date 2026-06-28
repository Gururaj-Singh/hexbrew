import { RunState, HookPayload, ActiveCharm } from "../core/contracts";
import { CharmHook, ScoreContext, School, SpecialType } from "../core/types";

/**
 * Dispatches game events to every active charm. This is the bus that lets
 * charms compose into emergent engines (Balatro's Joker interactions).
 */
export class CharmSystem {
  constructor(private run: RunState) {}

  emit(
    hook: CharmHook,
    extra?: { ctx?: ScoreContext; school?: School; special?: SpecialType },
  ): void {
    const charms = this.run.charms;
    for (let i = 0; i < charms.length; i++) {
      const charm = charms[i];
      const handler = charm.def.hooks?.[hook];
      if (!handler) continue;
      const payload: HookPayload = {
        hook,
        run: this.run,
        rng: this.run.rng,
        self: charm,
        ctx: extra?.ctx,
        school: extra?.school,
        special: extra?.special,
      };
      handler(payload);
    }
  }

  add(def: ActiveCharm["def"]): boolean {
    if (this.run.charms.length >= this.run.charmSlots) return false;
    this.run.charms.push({ def, runtime: {} });
    return true;
  }

  removeAt(index: number): void {
    this.run.charms.splice(index, 1);
  }
}
