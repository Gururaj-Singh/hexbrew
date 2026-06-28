import Phaser from "phaser";
import { GAME_W, GAME_H } from "../game/layout";
import { UI, RARITY_TEXT, RARITY_COLOR } from "../core/theme";
import { makeButton, panel, label } from "../ui/widgets";
import { Store } from "../game/store";
import { ShopModel, ShopItem } from "../systems/Shop";
import { CHARMS_BY_ID } from "../data/charms";
import { POTIONS_BY_ID } from "../data/potions";
import { VOUCHERS_BY_ID } from "../data/vouchers";
import { RunManager } from "../systems/RunManager";
import { drawBackdrop } from "../ui/backdrop";
import { buzz } from "../ui/haptics";
import { sfx } from "../ui/sound";
import { JourneyNarrator } from "../systems/JourneyNarrator";
import { ICON, potionIconKey } from "../ui/icons";

const TAG_COLOR: Record<string, number> = {
  CHARM: 0x9a5cff,
  POTION: 0x49b6ff,
  VOUCHER: 0xffd35e,
  REAGENT: 0x6ee07a,
};

// One-line clarifier so players know how each purchase behaves.
const USE_HINT: Record<string, string> = {
  CHARM: "passive - always active",
  POTION: "usable - tap during a brew",
  VOUCHER: "permanent run upgrade",
  REAGENT: "changes your reagent deck",
};

export class ShopScene extends Phaser.Scene {
  private rm!: RunManager;
  private shop!: ShopModel;
  private coinText!: Phaser.GameObjects.Text;
  private rerollBtn!: Phaser.GameObjects.Container;
  private cardObjects: Phaser.GameObjects.GameObject[] = [];
  private ownedObjects: Phaser.GameObjects.GameObject[] = [];
  private serviceObjects: Phaser.GameObjects.GameObject[] = [];

  constructor() {
    super("Shop");
  }

  create() {
    drawBackdrop(this);
    this.cardObjects = [];
    this.ownedObjects = [];
    this.serviceObjects = [];
    this.rm = Store.run!;
    this.rm.charms.emit("onShopEnter");
    this.shop = new ShopModel(this.rm.run);

    label(this, GAME_W / 2, 48, "THE APOTHECARY", 34, UI.accentText).setDepth(2);
    if (Store.lastPayout) {
      const p = Store.lastPayout;
      label(
        this,
        GAME_W / 2,
        84,
        `Payout: ${p.base} base + ${p.stirBonus} stirs + ${p.interest} interest = ${p.total}`,
        16,
        UI.gold,
      ).setDepth(2);
    }
    this.add.image(GAME_W / 2 - 72, 116, ICON.coin).setScale(0.55).setDepth(2);
    this.coinText = label(this, GAME_W / 2 - 48, 116, "", 26, UI.gold, 0).setDepth(2);

    this.rerollBtn = makeButton(this, GAME_W - 120, 48, "", () => this.doReroll(), {
      width: 180,
      height: 50,
      fontSize: 18,
      fill: 0x4a3170,
    });
    this.add.image(GAME_W - 188, 48, ICON.dice).setScale(0.5).setDepth(3);

    this.renderShop();
    this.buildServices();
    this.renderOwned();

    makeButton(this, GAME_W / 2, GAME_H - 64, "CONTINUE", () => this.continue(), {
      width: 420,
      height: 72,
      fontSize: 26,
      fill: 0x2c7a4a,
    });

    this.updateCoin();
    void JourneyNarrator.tryBeat(this, "shop_intro");
  }

  private renderShop() {
    this.cardObjects.forEach((o) => o.destroy());
    this.cardObjects = [];
    const positions = [
      { x: 195, y: 232 },
      { x: 525, y: 232 },
      { x: 195, y: 420 },
      { x: 525, y: 420 },
    ];
    const items: { item: ShopItem; tag: string }[] = [
      ...this.shop.charms.map((i) => ({ item: i, tag: "CHARM" })),
      ...this.shop.potions.map((i) => ({ item: i, tag: "POTION" })),
      ...this.shop.vouchers.map((i) => ({ item: i, tag: "VOUCHER" })),
      ...this.shop.reagents.map((i) => ({ item: i, tag: "REAGENT" })),
    ];
    items.forEach((entry, idx) => {
      if (idx >= positions.length) return;
      this.makeCard(positions[idx].x, positions[idx].y, entry.item, entry.tag);
    });
  }

  /** Coin sinks: permanent run upgrades so coin always has something to buy. */
  private buildServices() {
    this.serviceObjects.forEach((o) => o.destroy());
    this.serviceObjects = [];
    const run = this.rm.run;
    const y = 548;
    this.serviceObjects.push(
      panel(this, 40, y, GAME_W - 80, 168, 0x1c1233, 16),
      label(this, GAME_W / 2, y + 24, "CAULDRON UPGRADES  -  spend your coin", 16, UI.accentText),
    );

    const stirBought = run.flags.svcStir ?? 0;
    const defs = [
      { name: "+1 Charm Slot", cur: run.charmSlots, cap: 8, cost: 8 + 6 * (run.charmSlots - 5), apply: () => { run.charmSlots += 1; } },
      { name: "+1 Potion Slot", cur: run.potionSlots, cap: 4, cost: 6 + 5 * (run.potionSlots - 2), apply: () => { run.potionSlots += 1; } },
      { name: "+1 Base Stir", cur: run.baseStirs, cap: 10, cost: 7 + 4 * stirBought, apply: () => { run.baseStirs += 1; run.flags.svcStir = stirBought + 1; } },
    ];

    defs.forEach((d, i) => {
      const cx = GAME_W / 2 + (i - 1) * 224;
      const maxed = d.cur >= d.cap;
      this.serviceObjects.push(label(this, cx, y + 64, d.name, 17, UI.ink));
      this.serviceObjects.push(label(this, cx, y + 88, `now ${d.cur}`, 13, UI.inkFaint));
      const btn = makeButton(
        this,
        cx,
        y + 128,
        maxed ? "MAXED" : `${d.cost}`,
        () => {
          if (maxed) return;
          if (run.coin < d.cost) {
            sfx("error");
            this.toast("Not enough coin");
            return;
          }
          run.coin -= d.cost;
          d.apply();
          buzz("medium");
          sfx("coin");
          this.coinBurst(cx, y + 128);
          this.updateCoin();
          this.buildServices();
          this.renderOwned();
        },
        { width: 196, height: 50, fontSize: 18, fill: maxed ? 0x2a2238 : 0x4a3170, disabled: maxed },
      );
      this.serviceObjects.push(btn);
      if (!maxed) {
        this.serviceObjects.push(this.add.image(cx - 44, y + 128, ICON.coin).setScale(0.42).setDepth(1));
      }
    });
  }

  private makeCard(cx: number, cy: number, item: ShopItem, tag: string) {
    const w = 322;
    const h = 178;

    // Interactive background rectangle (directly on scene -> reliable input).
    const bg = this.add.rectangle(cx, cy, w, h, item.sold ? 0x16101f : UI.bgPanel);
    bg.setStrokeStyle(2, item.sold ? 0x2a2238 : UI.stroke);
    bg.setDepth(5);
    bg.setInteractive({ useHandCursor: true });

    // colored tag stripe down the left edge
    const stripe = this.add
      .rectangle(cx - w / 2 + 5, cy, 6, h - 14, TAG_COLOR[tag] ?? UI.accent)
      .setDepth(6);

    const left = cx - w / 2 + 18;
    const rarityColor = item.rarity ? RARITY_TEXT[item.rarity] : UI.accentText;
    const tagTxt = label(this, left, cy - h / 2 + 16, tag, 13, UI.inkFaint, 0).setDepth(6);
    const nameTxt = label(this, left, cy - h / 2 + 42, item.name, 19, rarityColor, 0)
      .setWordWrapWidth(w - 56)
      .setDepth(6);
    const descTxt = label(this, left, cy - h / 2 + 96, item.desc, 14, UI.inkDim, 0)
      .setWordWrapWidth(w - 34)
      .setDepth(6);
    const costTxt = label(this, left, cy + h / 2 - 24, `${item.cost} Coin`, 18, UI.gold, 0).setDepth(6);
    const statusTxt = label(
      this,
      cx + w / 2 - 16,
      cy + h / 2 - 24,
      item.sold ? "SOLD" : "BUY",
      18,
      item.sold ? UI.inkFaint : UI.good,
      1,
    ).setDepth(6);

    this.cardObjects.push(bg, stripe, tagTxt, nameTxt, descTxt, costTxt, statusTxt);

    // rarity tell-sign: coloured gem + label top-right
    if (item.rarity) {
      const rc = RARITY_COLOR[item.rarity] ?? UI.accent;
      const gem = this.add.graphics().setDepth(6);
      gem.fillStyle(rc, 1);
      gem.fillCircle(cx + w / 2 - 20, cy - h / 2 + 20, 7);
      gem.lineStyle(2, 0xffffff, 0.45);
      gem.strokeCircle(cx + w / 2 - 20, cy - h / 2 + 20, 7);
      const rtxt = label(this, cx + w / 2 - 34, cy - h / 2 + 20, item.rarity.toUpperCase(), 11, RARITY_TEXT[item.rarity], 1).setDepth(6);
      this.cardObjects.push(gem, rtxt);
    }
    // themed potion icon gives usables real character
    if (tag === "POTION" && this.textures.exists(potionIconKey(item.refId))) {
      const icon = this.add
        .image(cx + w / 2 - 32, cy + 4, potionIconKey(item.refId))
        .setScale(0.78)
        .setDepth(6);
      this.cardObjects.push(icon);
    }

    // usable hint clarifies what each item does once bought
    const hint = USE_HINT[tag];
    if (hint) {
      const ht = label(this, left, cy - h / 2 + 68, hint, 12, UI.inkFaint, 0).setDepth(6);
      this.cardObjects.push(ht);
    }

    bg.on("pointerover", () => {
      if (!item.sold) bg.setFillStyle(UI.bgPanelLight);
    });
    bg.on("pointerout", () => {
      if (!item.sold) bg.setFillStyle(UI.bgPanel);
    });
    bg.on("pointerup", () => {
      if (item.sold) return;
      if (this.tryBuy(item, tag)) {
        buzz("medium");
        sfx("coin");
        bg.setFillStyle(0x16101f).setStrokeStyle(2, 0x2a2238);
        statusTxt.setText("SOLD").setColor(UI.inkFaint);
        this.tweens.add({ targets: bg, scaleX: 1.04, scaleY: 1.04, duration: 90, yoyo: true });
        this.coinBurst(cx, cy);
        this.updateCoin();
        this.renderOwned();
      } else {
        buzz("warning");
        sfx("error");
        this.flash(costTxt);
      }
    });
  }

  private tryBuy(item: ShopItem, tag: string): boolean {
    const run = this.rm.run;
    if (item.sold || run.coin < item.cost) return false;

    if (tag === "CHARM") {
      const def = CHARMS_BY_ID[item.refId];
      if (!def) return false;
      if (run.charms.length >= run.charmSlots) {
        this.toast("No free charm slots - sell one first");
        return false;
      }
      this.shop.buy(item);
      this.rm.charms.add(def);
      return true;
    }
    if (tag === "POTION") {
      if (run.potions.length >= run.potionSlots) {
        this.toast("Potion slots full");
        return false;
      }
      this.shop.buy(item);
      run.potions.push(item.refId);
      return true;
    }
    if (tag === "VOUCHER") {
      const v = VOUCHERS_BY_ID[item.refId];
      if (!v) return false;
      this.shop.buy(item);
      v.apply(run);
      return true;
    }
    if (item.apply) {
      this.shop.buy(item);
      item.apply(run);
      return true;
    }
    return false;
  }

  private renderOwned() {
    this.ownedObjects.forEach((o) => o.destroy());
    this.ownedObjects = [];
    const run = this.rm.run;
    this.ownedObjects.push(
      label(
        this,
        40,
        744,
        `YOUR CHARMS  (${run.charms.length}/${run.charmSlots})  - tap to sell`,
        15,
        UI.inkFaint,
        0,
      ).setDepth(6),
    );
    run.charms.forEach((charm, i) => {
      const x = 40 + (i % 5) * 134;
      const y = 784 + Math.floor(i / 5) * 66;
      const bg = this.add.rectangle(x + 62, y + 28, 124, 56, UI.bgPanelLight);
      bg.setStrokeStyle(2, RARITY_COLOR[charm.def.rarity] ?? UI.stroke).setDepth(5);
      bg.setInteractive({ useHandCursor: true });
      const n = label(this, x + 62, y + 18, charm.def.name, 13, UI.ink)
        .setWordWrapWidth(116)
        .setDepth(6);
      const s = label(this, x + 62, y + 42, `sell +${this.sellValue(charm.def.cost)}`, 12, UI.gold).setDepth(6);
      bg.on("pointerover", () => bg.setFillStyle(0x33214f));
      bg.on("pointerout", () => bg.setFillStyle(UI.bgPanelLight));
      bg.on("pointerup", () => {
        run.coin += this.sellValue(charm.def.cost);
        this.rm.charms.removeAt(i);
        buzz("light");
        sfx("sell");
        this.updateCoin();
        this.renderOwned();
      });
      this.ownedObjects.push(bg, n, s);
    });

    // Held potions, so the inventory shows everything you currently carry.
    const potNames = run.potions
      .map((id) => POTIONS_BY_ID[id]?.name)
      .filter((x): x is string => !!x);
    this.ownedObjects.push(
      label(
        this,
        40,
        936,
        `POTIONS HELD  (${run.potions.length}/${run.potionSlots}):  ${potNames.join(",  ") || "none"}`,
        14,
        UI.inkFaint,
        0,
      ).setDepth(6),
    );
  }

  private sellValue(cost: number) {
    return Math.max(1, Math.floor(cost / 2));
  }

  private doReroll() {
    if (this.shop.reroll()) {
      sfx("reroll");
      this.renderShop();
      this.updateCoin();
    } else {
      sfx("error");
      this.toast("Not enough coin to reroll");
    }
  }

  private updateCoin() {
    this.coinText.setText(`${this.rm.run.coin} Coin`);
    const lbl = this.rerollBtn.getData("label") as Phaser.GameObjects.Text;
    lbl.setText(`Reroll ${this.shop.rerollCost()}`);
  }

  private continue() {
    this.rm.resolveSelected();
    this.scene.start("Map");
  }

  /** A few coins spin off the card toward the purse to sell the spend. */
  private coinBurst(x: number, y: number) {
    for (let i = 0; i < 4; i++) {
      const c = this.add.image(x, y, ICON.coin).setScale(0.5).setDepth(40);
      this.tweens.add({
        targets: c,
        x: GAME_W / 2 - 72 + (Math.random() * 30 - 15),
        y: 116,
        scale: 0.32,
        alpha: 0,
        duration: 480 + i * 60,
        ease: "Cubic.in",
        onComplete: () => c.destroy(),
      });
    }
  }

  private flash(t: Phaser.GameObjects.Text) {
    t.setColor("#ff5a4d");
    this.time.delayedCall(400, () => t.setColor(UI.gold));
  }

  private toast(msg: string) {
    const t = label(this, GAME_W / 2, 158, msg, 18, UI.bad).setDepth(50);
    this.tweens.add({ targets: t, y: 128, alpha: 0, duration: 1500, onComplete: () => t.destroy() });
  }
}
