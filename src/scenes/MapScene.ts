import Phaser from "phaser";
import { GAME_W } from "../game/layout";
import { UI } from "../core/theme";
import { label } from "../ui/widgets";
import { Store } from "../game/store";
import { ICON } from "../ui/icons";
import { sfx } from "../ui/sound";
import { Settings } from "../systems/Settings";
import { FloorMap, MapNode, NodeType, reachableNodeIds, nodeById } from "../core/map";
import { JourneyNarrator } from "../systems/JourneyNarrator";
import { drawCastleFloor, drawCastleRoom, drawCastleStairs } from "../ui/castleMapArt";
import { Lives, MAX_LIVES } from "../systems/Lives";
import { floorTitle, NARRATIVE } from "../data/narrative";
import { gameText } from "../ui/typography";

const COLS = 5;
const TOP_Y = 248;
const BOTTOM_Y = 1020;
const GATE_Y = BOTTOM_Y + 52;

interface NodeStyle {
  glyph: string;
  word: string;
}

const NODE_STYLE: Record<NodeType, NodeStyle> = {
  battle: { glyph: "⚔", word: "Chamber" },
  elite: { glyph: "†", word: "Elite" },
  boss: { glyph: "♛", word: "Throne" },
  shop: { glyph: "◎", word: "Shop" },
  event: { glyph: "?", word: "Mystery" },
  campfire: { glyph: "♨", word: "Hearth" },
  bonus: { glyph: "★", word: "Bonus" },
};

export class MapScene extends Phaser.Scene {
  private traveling = false;

  constructor() {
    super("Map");
  }

  create() {
    this.traveling = false;
    Store.meta = Lives.sync(Store.meta);
    const rm = Store.run!;
    const map = rm.run.floorMap;

    drawCastleFloor(this, {
      floor: rm.run.chapter,
      endless: rm.endless,
      bottomY: BOTTOM_Y,
      topY: TOP_Y,
    });

    const title = floorTitle(rm.run.chapter, rm.endless);
    gameText(this, GAME_W / 2, 88, title, "heading").setDepth(10);
    gameText(this, GAME_W / 2, 128,
      rm.endless ? `Champions Spire — Floor ${rm.run.chapter}` : `Mystery Castle — Floor ${rm.run.chapter}`,
      "caption").setDepth(10);
    label(this, 40, 148, `Stake ${rm.run.stake}`, 18, UI.inkDim, 0).setDepth(10);
    this.add.image(GAME_W / 2 - 150, 148, ICON.coin).setScale(0.5).setDepth(10);
    label(this, GAME_W / 2 - 126, 148, `${rm.run.coin}`, 22, UI.gold, 0).setDepth(10);
    this.add.image(GAME_W / 2 + 36, 148, ICON.essence).setScale(0.5).setDepth(10);
    label(this, GAME_W / 2 + 60, 148, `${Store.meta.skillPoints}`, 22, UI.accentText, 0).setDepth(10);

    const hearts = "♥".repeat(Store.meta.lives) + "♡".repeat(MAX_LIVES - Store.meta.lives);
    label(this, GAME_W - 100, 148, hearts, 20, "#ff6a8a", 0).setDepth(10);

    const climbHint = map.currentId === null ? NARRATIVE.mapStart : NARRATIVE.mapClimb;
    label(this, GAME_W / 2, 178, climbHint, 16, UI.inkFaint).setDepth(10);

    const reachable = new Set(reachableNodeIds(map));
    this.drawStairPaths(map, reachable);
    map.nodes.forEach((n) => this.drawChamber(n, reachable.has(n.id)));

    if (map.currentId === null) this.drawEntranceMarker();
    this.drawLegend();
    void this.journeyOnEnter(rm);
  }

  private async journeyOnEnter(rm: NonNullable<typeof Store.run>) {
    if (Store.pendingJourneyBeat) {
      const b = Store.pendingJourneyBeat;
      Store.pendingJourneyBeat = null;
      await JourneyNarrator.tryBeat(this, b);
    }
    await JourneyNarrator.tryBeat(this, "map_intro");
    if (rm.run.chapter === 1) {
      await JourneyNarrator.tryBeat(this, "map_elite");
      await JourneyNarrator.tryBeat(this, "map_boss");
    }
    if (rm.endless) await JourneyNarrator.tryBeat(this, "endless_intro");
  }

  private xFor(col: number): number {
    const margin = 110;
    const gap = (GAME_W - margin * 2) / (COLS - 1);
    return margin + col * gap;
  }

  /** Row 0 = bottom (dungeon), boss = top (throne). */
  private yFor(row: number, rows: number): number {
    const t = rows <= 1 ? 0 : row / (rows - 1);
    return BOTTOM_Y - t * (BOTTOM_Y - TOP_Y);
  }

  private drawEntranceMarker() {
    label(this, GAME_W / 2, GATE_Y + 58, "▼ START HERE", 15, UI.accentText).setDepth(8);
    const pulse = this.add.circle(GAME_W / 2, GATE_Y + 24, 12, 0x9a5cff, 0.5).setDepth(7);
    this.tweens.add({ targets: pulse, scale: 1.8, alpha: 0, duration: 900, repeat: -1 });
  }

  private drawStairPaths(map: FloorMap, reachable: Set<string>) {
    for (const node of map.nodes) {
      const x1 = this.xFor(node.col);
      const y1 = this.yFor(node.row, map.rows);
      for (const nextId of node.next) {
        const tgt = nodeById(map, nextId);
        if (!tgt) continue;
        const live = node.done || reachable.has(node.id);
        drawCastleStairs(this, x1, y1 - 36, this.xFor(tgt.col), this.yFor(tgt.row, map.rows) + 36, live);
      }
    }
  }

  private drawChamber(node: MapNode, isReachable: boolean) {
    const style = NODE_STYLE[node.type];
    const x = this.xFor(node.col);
    const y = this.yFor(node.row, Store.run!.run.floorMap.rows);
    const state = node.done ? "done" : isReachable ? "active" : "locked";

    drawCastleRoom(this, x, y, node.type, state, node.stars ?? 0);

    if (node.done) {
      label(this, x, y, "✓", 28, "#6ee07a").setDepth(7);
    } else {
      label(this, x, y - 4, style.glyph, node.type === "boss" ? 32 : 26,
        state === "active" ? "#ffffff" : UI.inkFaint).setDepth(7);
      label(this, x, y + (node.type === "boss" ? 52 : 44), style.word, 13,
        state === "active" ? UI.gold : UI.inkFaint).setDepth(7);
    }

    if (isReachable && !node.done) {
      const ring = this.add.circle(x, y, 42).setStrokeStyle(3, 0xffd35e, 0.9).setDepth(6);
      this.tweens.add({ targets: ring, scale: 1.25, alpha: 0, duration: 1000, repeat: -1, ease: "Cubic.out" });

      const hit = this.add.circle(x, y, 44, 0xffffff, 0.001).setInteractive({ useHandCursor: true }).setDepth(9);
      hit.on("pointerup", () => this.choose(node));
    }
  }

  private choose(node: MapNode) {
    if (this.traveling) return;
    sfx("click");
    const rm = Store.run!;
    const map = rm.run.floorMap;

    const enter = () => {
      rm.selectNode(node);
      this.route(node);
    };

    if (Settings.get("reducedMotion")) {
      enter();
      return;
    }

    this.traveling = true;
    const tx = this.xFor(node.col);
    const ty = this.yFor(node.row, map.rows);
    let sx = GAME_W / 2;
    let sy = GATE_Y + 20;
    if (map.currentId) {
      const cur = nodeById(map, map.currentId);
      if (cur) {
        sx = this.xFor(cur.col);
        sy = this.yFor(cur.row, map.rows);
      }
    }

    const token = this.add.circle(sx, sy, 14, 0xffd35e).setStrokeStyle(3, 0xffffff, 0.9).setDepth(40);
    const trail = this.add.particles(sx, sy, "spark", {
      follow: token,
      speed: { min: 10, max: 40 },
      lifespan: 400,
      scale: { start: 0.5, end: 0 },
      quantity: 2,
      frequency: 28,
      tint: [0xffd35e, 0x9a5cff],
      blendMode: "ADD",
    }).setDepth(39);

    this.tweens.add({
      targets: token,
      x: tx,
      y: ty,
      duration: 640,
      ease: "Sine.inOut",
      onComplete: () => {
        sfx("select");
        this.cameras.main.flash(200, 80, 60, 120);
        trail.explode(12);
        this.tweens.add({
          targets: token,
          scale: 2.2,
          alpha: 0,
          duration: 200,
          onComplete: () => {
            token.destroy();
            trail.destroy();
            enter();
          },
        });
      },
    });
  }

  private route(node: MapNode) {
    const rm = Store.run!;
    switch (node.type) {
      case "battle":
      case "elite":
      case "boss":
      case "bonus":
        Store.lastOrder = rm.current;
        this.scene.start("Board");
        break;
      case "shop":
        this.scene.start("Shop");
        break;
      case "event":
        this.scene.start("Event", { campfire: false });
        break;
      case "campfire":
        this.scene.start("Event", { campfire: true });
        break;
    }
  }

  private drawLegend() {
    const items: NodeType[] = ["battle", "elite", "boss", "shop", "event", "campfire"];
    const y = 1142;
    let x = 48;
    items.forEach((t) => {
      const s = NODE_STYLE[t];
      label(this, x, y, `${s.glyph} ${s.word}`, 13, UI.inkDim, 0).setDepth(10);
      x += 108;
    });
  }
}
