import Phaser from "phaser";
import { GAME_W, GAME_H } from "../game/layout";
import { UI } from "../core/theme";
import { MetaSave } from "../systems/SaveSystem";
import { makeButton, panel, label } from "./widgets";
import { ICON } from "./icons";
import { gameText } from "./typography";
import { MAX_LIVES } from "../systems/Lives";
import { PlayerProfile } from "../systems/PlayerProfile";
import { CHEST_TIERS, ChestSave, VAULT_SLOT_COUNT } from "../data/chests";
import { TreasureVault, ChestLoot, ChestSlotState } from "../systems/TreasureVault";
import { Store } from "../game/store";
import { sfx } from "./sound";

export interface MenuHubCallbacks {
  onBattle: () => void;
  onMode: (mode: "adventure" | "endless" | "special" | "rush") => void;
  onNav: (dest: "familiars" | "spells" | "tree" | "achievements" | "settings" | "howto") => void;
  onMetaChange: () => void;
}

export interface MenuHubHandle {
  refresh: () => void;
  destroy: () => void;
}

/** Clash Royale–style hub: top bar, arena card, chest vault, battle dock, bottom nav. */
export function buildMenuHub(scene: Phaser.Scene, cb: MenuHubCallbacks): MenuHubHandle {
  const layer = scene.add.container(0, 0).setDepth(5);
  const objs: Phaser.GameObjects.GameObject[] = [];
  let goldText!: Phaser.GameObjects.Text;
  let essenceText!: Phaser.GameObjects.Text;
  let crystalText!: Phaser.GameObjects.Text;
  let livesText!: Phaser.GameObjects.Text;
  let xpFill!: Phaser.GameObjects.Graphics;
  let xpLabel!: Phaser.GameObjects.Text;
  const chestSlots: Phaser.GameObjects.Container[] = [];

  const add = <T extends Phaser.GameObjects.GameObject>(o: T): T => {
    layer.add(o);
    objs.push(o);
    return o;
  };

  const slotW = 148;
  const slotGap = 12;
  const rowW = VAULT_SLOT_COUNT * slotW + (VAULT_SLOT_COUNT - 1) * slotGap;
  const startX = (GAME_W - rowW) / 2 + slotW / 2;

  // ---- top bar ----
  const topBg = add(scene.add.graphics());
  topBg.fillStyle(0x05030c, 0.92);
  topBg.fillRect(0, 0, GAME_W, 118);
  topBg.lineStyle(2, 0x3a2360, 0.6);
  topBg.lineBetween(0, 118, GAME_W, 118);

  const avatar = add(scene.add.graphics());
  avatar.fillStyle(0x2a1a48, 1);
  avatar.fillCircle(52, 58, 34);
  avatar.lineStyle(3, 0xffd35e, 1);
  avatar.strokeCircle(52, 58, 34);
  avatar.fillStyle(0x9a5cff, 1);
  avatar.fillCircle(52, 54, 18);

  xpFill = add(scene.add.graphics());
  xpLabel = add(label(scene, 108, 44, "", 14, UI.gold, 0));
  add(gameText(scene, 108, 72, "Brewer", "caption", 0));

  add(scene.add.image(GAME_W - 200, 42, ICON.coin).setScale(0.46));
  goldText = add(label(scene, GAME_W - 168, 42, "0", 20, UI.gold, 0));
  add(scene.add.image(GAME_W - 200, 82, ICON.essence).setScale(0.46));
  essenceText = add(label(scene, GAME_W - 168, 82, "0", 20, UI.accentText, 0));
  add(scene.add.image(GAME_W - 72, 42, ICON.gem).setScale(0.46));
  crystalText = add(label(scene, GAME_W - 40, 42, "0", 20, "#9fe0ff", 0.5));
  livesText = add(label(scene, GAME_W - 40, 82, "", 18, "#ff8aaa", 0.5));

  // ---- arena card ----
  const arena = add(scene.add.graphics());
  arena.fillStyle(0x120a22, 1);
  arena.fillRoundedRect(28, 132, GAME_W - 56, 148, 20);
  arena.lineStyle(3, 0xffd35e, 0.35);
  arena.strokeRoundedRect(28, 132, GAME_W - 56, 148, 20);
  arena.fillStyle(0x9a5cff, 0.12);
  arena.fillEllipse(GAME_W / 2, 206, 280, 90);

  add(gameText(scene, GAME_W / 2, 162, "MYSTERY CASTLE", "heading"));
  const arenaSub = add(label(scene, GAME_W / 2, 248, "", 16, UI.inkDim));

  // ---- treasure vault ----
  add(gameText(scene, GAME_W / 2, 308, "TREASURE VAULT", "gold"));
  add(label(scene, GAME_W / 2, 338, "Win seals to earn chests · Tap to unlock", 14, UI.inkFaint));

  for (let i = 0; i < VAULT_SLOT_COUNT; i++) {
    const cx = startX + i * (slotW + slotGap);
    const c = scene.add.container(cx, 430);
    chestSlots.push(c);
    add(c);
  }

  // ---- battle dock ----
  const battleGlow = add(scene.add.graphics());
  battleGlow.fillStyle(0x2c9a6a, 0.2);
  battleGlow.fillEllipse(GAME_W / 2, 620, 340, 100);

  const battleBtn = makeButton(scene, GAME_W / 2, 620, "BATTLE", () => {
    showModePicker(scene, (mode) => {
      if (mode === "rush") cb.onMode("rush");
      else cb.onMode(mode);
    });
  }, { width: 340, height: 96, fontSize: 42, fill: 0x2c9a6a });
  battleBtn.setDepth(8);
  layer.add(battleBtn);
  objs.push(battleBtn);
  (battleBtn.getData("label") as Phaser.GameObjects.Text).setStroke("#0a3020", 8);

  add(label(scene, GAME_W / 2, 688, "Choose your ascent", 15, UI.inkFaint));

  const chips = [
    { t: "Tower", m: "special" as const, x: GAME_W / 2 - 160, c: 0x6ee07a },
    { t: "Endless", m: "endless" as const, x: GAME_W / 2, c: 0xff7a4d },
    { t: "Rush", m: "rush" as const, x: GAME_W / 2 + 160, c: 0x49b6ff },
  ];
  for (const ch of chips) {
    const b = makeButton(scene, ch.x, 748, ch.t, () => cb.onMode(ch.m), {
      width: 140, height: 48, fontSize: 17, fill: ch.c,
    });
    b.setDepth(8);
    layer.add(b);
    objs.push(b);
  }

  // ---- bottom nav ----
  const bottomBar = add(scene.add.graphics());
  bottomBar.fillStyle(0x05030c, 0.95);
  bottomBar.fillRect(0, GAME_H - 130, GAME_W, 130);
  bottomBar.setDepth(-1);

  const navY = GAME_H - 88;
  const navItems = [
    { icon: "🦉", label: "Pets", dest: "familiars" as const },
    { icon: "✦", label: "Spells", dest: "spells" as const },
    { icon: "🌳", label: "Tree", dest: "tree" as const },
    { icon: "🏆", label: "Goals", dest: "achievements" as const },
    { icon: "⚙", label: "More", dest: "settings" as const },
  ];
  const navStep = GAME_W / (navItems.length + 1);
  navItems.forEach((item, i) => {
    const x = navStep * (i + 1);
    const hit = add(
      scene.add.circle(x, navY - 8, 34, 0xffffff, 0.001).setInteractive({ useHandCursor: true }),
    );
    add(label(scene, x, navY - 10, item.icon, 26, UI.ink));
    add(label(scene, x, navY + 22, item.label, 12, UI.inkFaint));
    hit.on("pointerup", () => {
      sfx("click");
      cb.onNav(item.dest);
    });
  });

  function meta(): MetaSave {
    return TreasureVault.sync(Store.meta);
  }

  function paintXp(m: MetaSave) {
    const need = PlayerProfile.xpForLevel(m.playerLevel);
    const pct = Phaser.Math.Clamp(m.playerXp / need, 0, 1);
    xpFill.clear();
    xpFill.fillStyle(0x1a1028, 1);
    xpFill.fillRoundedRect(98, 54, 200, 14, 7);
    xpFill.fillStyle(0x9a5cff, 1);
    xpFill.fillRoundedRect(98, 54, 200 * pct, 14, 7);
    xpLabel.setText(`Lv ${m.playerLevel}  ${m.playerXp}/${need}`);
  }

  function paintChestSlot(idx: number, m: MetaSave) {
    const c = chestSlots[idx];
    c.removeAll(true);
    const chest = m.chestSlots[idx];
    const state = TreasureVault.slotState(chest);
    const g = scene.add.graphics();
    c.add(g);

    g.fillStyle(0x1a1028, 1);
    g.fillRoundedRect(-slotW / 2 + 8, 36, slotW - 16, 28, 8);
    g.lineStyle(2, 0x3a2360, 0.8);
    g.strokeRoundedRect(-slotW / 2 + 8, 36, slotW - 16, 28, 8);

    if (state === "empty") {
      g.lineStyle(2, 0x4a3450, 0.5);
      g.strokeRoundedRect(-slotW / 2 + 14, -20, slotW - 28, 56, 10);
      c.add(label(scene, 0, 8, "+", 36, UI.inkFaint));
      c.add(label(scene, 0, 52, "Empty", 12, UI.inkFaint));
      return;
    }

    const tier = chest!.tier;
    const def = CHEST_TIERS[tier];
    drawChestGraphic(g, def.frame, def.lid, def.band, -slotW / 2 + 18, -28, slotW - 36, 52);

    let status = "";
    let color = UI.inkDim;
    if (state === "waiting") {
      status = "Tap to unlock";
      color = UI.gold;
    } else if (state === "unlocking") {
      status = TreasureVault.formatTimer(chest!.readyAt - Date.now());
      color = "#9fe0ff";
    } else {
      status = "OPEN!";
      color = UI.good;
    }

    c.add(label(scene, 0, 52, status, 12, color));
    c.add(label(scene, 0, 68, def.name.split(" ")[0], 11, UI.inkFaint));

    const hit = scene.add.rectangle(0, 10, slotW - 20, 80, 0xffffff, 0.001)
      .setInteractive({ useHandCursor: true });
    c.add(hit);
    hit.on("pointerup", () => onChestTap(idx, chest!, state));
  }

  function onChestTap(idx: number, chest: ChestSave, state: ChestSlotState) {
    sfx("click");
    Store.meta = meta();
    if (state === "waiting") {
      showChestWaitingSheet(scene, idx, chest, () => {
        cb.onMetaChange();
        refresh();
      });
      return;
    }
    if (state === "ready") {
      const res = TreasureVault.openReady(Store.meta, idx);
      if (!res) return;
      Store.meta = res.meta;
      showChestReveal(scene, res.loot, () => {
        cb.onMetaChange();
        refresh();
      });
      return;
    }
    if (state === "unlocking") {
      showChestUnlockSheet(scene, idx, chest, () => {
        cb.onMetaChange();
        refresh();
      });
    }
  }

  function refresh() {
    Store.meta = meta();
    const m = Store.meta;
    goldText.setText(formatNum(m.metaGold));
    essenceText.setText(formatNum(m.skillPoints));
    crystalText.setText(`${m.creatureCrystals}`);
    livesText.setText("♥".repeat(m.lives) + "♡".repeat(MAX_LIVES - m.lives));
    paintXp(m);
    arenaSub.setText(
      `Best Floor ${m.bestChapter}  ·  ★ ${m.totalStars}  ·  🏆 ${m.championsTrophies}`,
    );
    for (let i = 0; i < VAULT_SLOT_COUNT; i++) paintChestSlot(i, m);
  }

  refresh();

  return {
    refresh,
    destroy: () => {
      objs.forEach((o) => o.destroy());
      layer.destroy();
    },
  };
}

function formatNum(n: number): string {
  if (n >= 10000) return `${(n / 1000).toFixed(1)}k`;
  if (n >= 1000) return `${(n / 1000).toFixed(1)}k`;
  return `${n}`;
}

function drawChestGraphic(
  g: Phaser.GameObjects.Graphics,
  frame: number,
  lid: number,
  band: number,
  x: number,
  y: number,
  w: number,
  h: number,
) {
  g.fillStyle(frame, 1);
  g.fillRoundedRect(x, y + h * 0.35, w, h * 0.65, 6);
  g.fillStyle(lid, 1);
  g.fillRoundedRect(x, y, w, h * 0.45, 8);
  g.fillStyle(band, 1);
  g.fillRect(x + 4, y + h * 0.38, w - 8, 6);
  g.fillStyle(0xffffff, 0.25);
  g.fillCircle(x + w * 0.5, y + h * 0.42, 5);
}

export function showModePicker(
  scene: Phaser.Scene,
  onPick: (mode: "adventure" | "endless" | "special" | "rush") => void,
) {
  const dim = scene.add.graphics().setDepth(80);
  dim.fillStyle(0x05030c, 0.88);
  dim.fillRect(0, 0, GAME_W, GAME_H);
  dim.setInteractive(new Phaser.Geom.Rectangle(0, 0, GAME_W, GAME_H), Phaser.Geom.Rectangle.Contains);

  const box = panel(scene, 40, GAME_H / 2 - 280, GAME_W - 80, 560, UI.bgPanel, 22).setDepth(81);
  gameText(scene, GAME_W / 2, GAME_H / 2 - 230, "CHOOSE MODE", "heading").setDepth(82);

  const modes: { title: string; sub: string; mode: "adventure" | "endless" | "special" | "rush"; color: number }[] = [
    { title: "ADVENTURE", sub: "Roguelike castle climb", mode: "adventure", color: 0x9a5cff },
    { title: "ENDLESS", sub: "Champions spire — trophies forever", mode: "endless", color: 0xff7a4d },
    { title: "BONUS TOWER", sub: "5-chamber special episode", mode: "special", color: 0x6ee07a },
    { title: "POTION RUSH", sub: "Timed score attack", mode: "rush", color: 0x49b6ff },
  ];

  const cleanup: Phaser.GameObjects.GameObject[] = [dim, box];
  modes.forEach((m, i) => {
    const y = GAME_H / 2 - 150 + i * 108;
    const btn = makeButton(scene, GAME_W / 2, y, m.title, () => {
      cleanup.forEach((o) => o.destroy());
      close.destroy();
      onPick(m.mode);
    }, { width: 520, height: 76, fontSize: 28, fill: m.color }).setDepth(82);
    (btn.getData("label") as Phaser.GameObjects.Text).setY(-10);
    const sub = label(scene, GAME_W / 2, y + 22, m.sub, 14, UI.inkDim).setDepth(82);
    cleanup.push(btn, sub);
  });

  const close = makeButton(scene, GAME_W / 2, GAME_H / 2 + 230, "CLOSE", () => {
    cleanup.forEach((o) => o.destroy());
    close.destroy();
  }, { width: 200, height: 52, fontSize: 18, fill: 0x3a2b55 }).setDepth(82);
}

function showChestWaitingSheet(
  scene: Phaser.Scene,
  slotIndex: number,
  chest: ChestSave,
  onDone: () => void,
) {
  const def = CHEST_TIERS[chest.tier];
  const dim = scene.add.graphics().setDepth(90);
  dim.fillStyle(0x05030c, 0.9);
  dim.fillRect(0, 0, GAME_W, GAME_H);
  dim.setInteractive(new Phaser.Geom.Rectangle(0, 0, GAME_W, GAME_H), Phaser.Geom.Rectangle.Contains);

  const box = panel(scene, 60, GAME_H / 2 - 200, GAME_W - 120, 400, UI.bgPanel, 20).setDepth(91);
  gameText(scene, GAME_W / 2, GAME_H / 2 - 150, def.name, "heading").setDepth(92);
  label(scene, GAME_W / 2, GAME_H / 2 - 100, "Start unlocking or open instantly", 18, UI.inkDim).setDepth(92);
  label(scene, GAME_W / 2, GAME_H / 2 - 60,
    `Rewards: ${def.goldMin}-${def.goldMax} gold · ${def.essenceMin}-${def.essenceMax} essence`,
    15, UI.inkFaint).setDepth(92);

  const cleanup: Phaser.GameObjects.GameObject[] = [dim, box];
  const start = makeButton(scene, GAME_W / 2, GAME_H / 2 + 10, "START UNLOCK", () => {
    const next = TreasureVault.startUnlock(TreasureVault.ensure(Store.meta), slotIndex);
    if (!next) {
      hubToast(scene, "Another chest is unlocking");
      return;
    }
    Store.meta = next;
    cleanup.forEach((o) => o.destroy());
    close.destroy();
    start.destroy();
    instant.destroy();
    onDone();
  }, { width: 400, height: 64, fontSize: 22, fill: 0x2c7a4a }).setDepth(92);
  cleanup.push(start);

  const instant = makeButton(scene, GAME_W / 2, GAME_H / 2 + 90,
    `OPEN NOW  💎 ${def.crystalCost}`, () => {
      const res = TreasureVault.instantOpen(TreasureVault.ensure(Store.meta), slotIndex);
      if (!res) {
        hubToast(scene, "Not enough crystals");
        return;
      }
      Store.meta = res.meta;
      cleanup.forEach((o) => o.destroy());
      close.destroy();
      showChestReveal(scene, res.loot, onDone);
    }, { width: 400, height: 64, fontSize: 22, fill: 0x4a2080 }).setDepth(92);
  cleanup.push(instant);

  const close = makeButton(scene, GAME_W / 2, GAME_H / 2 + 170, "CLOSE", () => {
    cleanup.forEach((o) => o.destroy());
    close.destroy();
  }, { width: 240, height: 56, fontSize: 20, fill: 0x3a2b55 }).setDepth(92);
}

function showChestUnlockSheet(
  scene: Phaser.Scene,
  slotIndex: number,
  chest: ChestSave,
  onDone: () => void,
) {
  const def = CHEST_TIERS[chest.tier];
  const left = Math.max(0, chest.readyAt - Date.now());
  const dim = scene.add.graphics().setDepth(90);
  dim.fillStyle(0x05030c, 0.9);
  dim.fillRect(0, 0, GAME_W, GAME_H);
  dim.setInteractive(new Phaser.Geom.Rectangle(0, 0, GAME_W, GAME_H), Phaser.Geom.Rectangle.Contains);

  const box = panel(scene, 60, GAME_H / 2 - 200, GAME_W - 120, 400, UI.bgPanel, 20).setDepth(91);
  gameText(scene, GAME_W / 2, GAME_H / 2 - 150, def.name, "heading").setDepth(92);
  label(scene, GAME_W / 2, GAME_H / 2 - 100, `Unlocks in ${TreasureVault.formatTimer(left)}`, 20, UI.inkDim).setDepth(92);
  label(scene, GAME_W / 2, GAME_H / 2 - 60,
    `Rewards: ${def.goldMin}-${def.goldMax} gold · ${def.essenceMin}-${def.essenceMax} essence`,
    15, UI.inkFaint).setDepth(92);

  const cleanup: Phaser.GameObjects.GameObject[] = [dim, box];
  const instant = makeButton(scene, GAME_W / 2, GAME_H / 2 + 20,
    `OPEN NOW  💎 ${def.crystalCost}`, () => {
      const res = TreasureVault.instantOpen(TreasureVault.ensure(Store.meta), slotIndex);
      if (!res) {
        hubToast(scene, "Not enough crystals");
        return;
      }
      Store.meta = res.meta;
      cleanup.forEach((o) => o.destroy());
      close.destroy();
      showChestReveal(scene, res.loot, onDone);
    }, { width: 400, height: 64, fontSize: 22, fill: 0x4a2080 }).setDepth(92);
  cleanup.push(instant);

  const close = makeButton(scene, GAME_W / 2, GAME_H / 2 + 110, "WAIT", () => {
    cleanup.forEach((o) => o.destroy());
    close.destroy();
  }, { width: 240, height: 56, fontSize: 20, fill: 0x3a2b55 }).setDepth(92);
}

export function showChestReveal(scene: Phaser.Scene, loot: ChestLoot, onDone: () => void) {
  const def = CHEST_TIERS[loot.tier];
  sfx("win");

  const dim = scene.add.graphics().setDepth(100);
  dim.fillStyle(0x05030c, 0.92);
  dim.fillRect(0, 0, GAME_W, GAME_H);

  const burst = scene.add.graphics().setDepth(101);
  burst.fillStyle(def.lid, 0.2);
  burst.fillCircle(GAME_W / 2, GAME_H / 2 - 80, 180);

  const title = gameText(scene, GAME_W / 2, 200, "CHEST OPENED!", "title").setDepth(102);
  const name = gameText(scene, GAME_W / 2, 268, def.name, "gold").setDepth(102);

  const lines: string[] = [`+${loot.gold} Gold`, `+${loot.essence} Essence`];
  if (loot.crystals) lines.push(`+${loot.crystals} Crystals`);
  for (const [, n] of Object.entries(loot.boosts)) {
    lines.push(`+${n} pre-match boost${n > 1 ? "s" : ""}`);
  }
  if (loot.familiarName) {
    lines.push(loot.familiarNew ? `NEW: ${loot.familiarName}!` : `${loot.familiarName} card`);
  }

  const body = label(scene, GAME_W / 2, GAME_H / 2, lines.join("\n"), 24, UI.ink)
    .setAlign("center")
    .setDepth(102);

  scene.tweens.add({
    targets: body,
    scale: { from: 0.8, to: 1 },
    alpha: { from: 0, to: 1 },
    duration: 500,
    ease: "Back.out",
  });

  const spark = scene.add.particles(GAME_W / 2, GAME_H / 2 - 60, "spark", {
    speed: { min: 80, max: 220 },
    lifespan: 900,
    scale: { start: 0.8, end: 0 },
    quantity: 24,
    tint: [def.lid, def.band, 0xffffff],
    blendMode: "ADD",
  }).setDepth(101);
  spark.explode(30);

  const btn = makeButton(scene, GAME_W / 2, GAME_H - 180, "COLLECT", () => {
    [dim, burst, body, btn, spark, title, name].forEach((o) => o.destroy());
    onDone();
  }, { width: 320, height: 72, fontSize: 28, fill: 0x2c9a6a }).setDepth(102);
}

function hubToast(scene: Phaser.Scene, msg: string) {
  const t = label(scene, GAME_W / 2, GAME_H / 2 + 200, msg, 18, UI.bad)
    .setDepth(200)
    .setStroke("#1a0808", 4);
  scene.tweens.add({
    targets: t,
    alpha: 0,
    y: t.y - 30,
    delay: 1400,
    duration: 400,
    onComplete: () => t.destroy(),
  });
}
