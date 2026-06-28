import { MetaSave, SaveSystem } from "./SaveSystem";

export const MAX_LIVES = 5;
const REGEN_MS = 20 * 60 * 1000; // 20 minutes per life (Cookie Run style)

/** Lives system — required to attempt puzzles; regenerate over time. */
export const Lives = {
  sync(meta: MetaSave): MetaSave {
    if (meta.lives >= MAX_LIVES) return meta;
    const now = Date.now();
    const elapsed = now - (meta.livesUpdatedAt || now);
    const gained = Math.floor(elapsed / REGEN_MS);
    if (gained <= 0) return meta;
    const lives = Math.min(MAX_LIVES, meta.lives + gained);
    const next = {
      ...meta,
      lives,
      livesUpdatedAt: now - (elapsed % REGEN_MS),
    };
    SaveSystem.save(next);
    return next;
  },

  canPlay(meta: MetaSave): boolean {
    return this.sync(meta).lives > 0;
  },

  spend(meta: MetaSave): MetaSave {
    const m = this.sync(meta);
    if (m.lives <= 0) return m;
    const next = {
      ...m,
      lives: m.lives - 1,
      livesUpdatedAt: Date.now(),
    };
    SaveSystem.save(next);
    return next;
  },

  timeToNext(meta: MetaSave): number {
    const m = this.sync(meta);
    if (m.lives >= MAX_LIVES) return 0;
    return REGEN_MS - (Date.now() - (m.livesUpdatedAt || Date.now())) % REGEN_MS;
  },

  formatTimer(ms: number): string {
    const m = Math.ceil(ms / 60000);
    return `${m}m`;
  },
};
