// Headless end-to-end simulation of the core game logic (no Phaser).
// Proves BoardEngine + ScoreEngine + CharmSystem + RunManager work together.
import { RunManager, isOrderNode } from "../src/systems/RunManager";
import { BoardEngine } from "../src/engine/BoardEngine";
import { ScoreEngine } from "../src/engine/ScoreEngine";
import { ShopModel } from "../src/systems/Shop";
import { CHARMS_BY_ID } from "../src/data/charms";
import { BOARD_ROWS, BOARD_COLS } from "../src/game/layout";
import { Pos } from "../src/core/types";
import { MapNode, NodeType } from "../src/core/map";
import { reachableNodeIds, nodeById } from "../src/core/map";

// Pick the swap that clears the most tiles (emulates competent play).
function bestSwap(engine: BoardEngine): { a: Pos; b: Pos } | null {
  let best: { a: Pos; b: Pos; score: number } | null = null;
  for (let r = 0; r < BOARD_ROWS; r++) {
    for (let c = 0; c < BOARD_COLS; c++) {
      const tries: [Pos, Pos][] = [];
      if (c + 1 < BOARD_COLS) tries.push([{ row: r, col: c }, { row: r, col: c + 1 }]);
      if (r + 1 < BOARD_ROWS) tries.push([{ row: r, col: c }, { row: r + 1, col: c }]);
      for (const [a, b] of tries) {
        const probe = engine.clone();
        const res = probe.applySwap(a, b, 1);
        if (!res.legal) continue;
        let cleared = 0;
        for (const s of res.steps) cleared += s.cleared.length + s.created.length * 3;
        if (!best || cleared > best.score) best = { a, b, score: cleared };
      }
    }
  }
  return best;
}

function playOrder(rm: RunManager, label: string) {
  const order = rm.current;
  const engine = new BoardEngine(
    BOARD_ROWS,
    BOARD_COLS,
    rm.run.rng,
    rm.run.reagentWeights,
    order.hex.disabledSchool,
  );
  const scorer = new ScoreEngine(rm.run, rm.charms);
  rm.charms.emit("onOrderStart");

  let brewed = 0;
  let stirsLeft = order.stirs;
  let stirNo = 0;
  let specialsSeen = 0;
  let maxCascade = 0;

  // Sim focuses on the brew (essence) goal; secondary goals need obstacle rendering.
  while (stirsLeft > 0 && brewed < order.quota) {
    stirNo++;
    stirsLeft--;
    scorer.beginStir();

    const swap = bestSwap(engine);
    if (!swap) {
      engine.scrambleBoard();
      stirsLeft++; // a forced reshuffle shouldn't cost the player a stir
      continue;
    }
    const res = engine.applySwap(swap.a, swap.b, stirNo);
    for (const step of res.steps) {
      const sc = scorer.scoreStep(step);
      brewed += sc.score;
      specialsSeen += step.created.length;
      maxCascade = Math.max(maxCascade, step.cascadeStep);
    }
    if (rm.run.pendingStirs > 0) {
      stirsLeft += rm.run.pendingStirs;
      rm.run.pendingStirs = 0;
    }
    engine.mutateIdle(stirNo, rm.run.mutationStirs);
  }

  const won = brewed >= order.quota;
  console.log(
    `  ${label.padEnd(14)} quota=${String(order.quota).padStart(6)} stirs=${order.stirs} ` +
      `brewed=${String(brewed).padStart(7)} specials=${specialsSeen} maxCascade=${maxCascade} ` +
      `=> ${won ? "WIN" : "lose"}`,
  );
  if (won) {
    const pay = rm.awardPayout(stirsLeft);
    console.log(`      payout total=${pay.total} (base ${pay.base}, stirs ${pay.stirBonus}, interest ${pay.interest}) coin=${rm.run.coin}`);
  }
  return won;
}

function pickNextOrderNode(rm: RunManager): MapNode | null {
  const map = rm.run.floorMap;
  const ids = reachableNodeIds(map);
  const orderIds = ids.filter((id) => {
    const n = nodeById(map, id);
    return n && isOrderNode(n.type);
  });
  if (!orderIds.length) return null;
  // Prefer battles, then elites, then boss/bonus.
  const priority: NodeType[] = ["battle", "bonus", "elite", "boss"];
  for (const t of priority) {
    const hit = orderIds.map((id) => nodeById(map, id)!).find((n) => n.type === t);
    if (hit) return hit;
  }
  return nodeById(map, orderIds[0]) ?? null;
}

function main() {
  console.log("=== Hexbrew headless simulation ===");
  const rm = new RunManager({ alchemistId: "pyromancer", stake: 1, seed: 12345 });
  rm.charms.add(CHARMS_BY_ID["chain_witch"]);
  rm.charms.add(CHARMS_BY_ID["stargazer"]);
  rm.charms.add(CHARMS_BY_ID["overflow_cauldron"]);
  console.log(
    "Alchemist=pyromancer charms=" + rm.run.charms.map((c) => c.def.id).join(",") +
      " coin=" + rm.run.coin,
  );

  let alive = true;
  while (alive && rm.run.chapter <= 3) {
    console.log(`Floor ${rm.run.chapter}:`);
    let clearedThisFloor = false;

    while (alive) {
      const node = pickNextOrderNode(rm);
      if (!node) break;

      rm.selectNode(node);
      const won = playOrder(rm, node.type);
      if (!won) {
        alive = false;
        break;
      }
      rm.resolveSelected();

      if (node.type === "boss") {
        clearedThisFloor = true;
        break;
      }

      const shop = new ShopModel(rm.run);
      const buyable = shop.charms.find((c) => c.cost <= rm.run.coin);
      if (buyable) {
        const def = CHARMS_BY_ID[buyable.refId];
        if (def && rm.run.charms.length < rm.run.charmSlots) {
          shop.buy(buyable);
          rm.charms.add(def);
          console.log(`      shop: bought charm ${def.name} (coin left ${rm.run.coin})`);
        }
      }
    }

    if (!alive) break;
    if (!clearedThisFloor) {
      console.log("  (no boss reached — stopping)");
      break;
    }
    if (!rm.nextFloor()) break;
  }
  console.log("=== sim complete ===");
}

main();
