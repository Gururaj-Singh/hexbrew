import Phaser from "phaser";
import { GAME_W, GAME_H } from "../game/layout";
import { UI } from "../core/theme";
import { makeButton, panel, label } from "../ui/widgets";
import { drawBackdrop } from "../ui/backdrop";
import { sfx, isMuted, setMuted, announce } from "../ui/sound";
import { Settings, GameSettings } from "../systems/Settings";

interface Row {
  title: string;
  desc: string;
  get: () => boolean;
  set: (v: boolean) => void;
}

export class SettingsScene extends Phaser.Scene {
  private returnScene = "Menu";

  constructor() {
    super("Settings");
  }

  init(data: { from?: string }) {
    this.returnScene = data?.from ?? "Menu";
  }

  create() {
    drawBackdrop(this);
    label(this, GAME_W / 2, 80, "SETTINGS", 48, UI.accentText).setStroke("#1a0f2e", 8);
    label(this, GAME_W / 2, 132, "tune your brewing experience", 18, UI.inkDim);

    const toggle = (k: keyof GameSettings): Row => ({
      title: "",
      desc: "",
      get: () => Settings.get(k) as boolean,
      set: (v) => Settings.set(k, v),
    });

    const rows: Row[] = [
      {
        title: "Sound",
        desc: "Master sound effects",
        get: () => !isMuted(),
        set: (v) => setMuted(!v),
      },
      { ...toggle("comboVoice"), title: "Witch Voice", desc: "Spoken combo callouts on big rallies" },
      { ...toggle("journeyNarrator"), title: "Morgana Guide", desc: "Witch narrator throughout your journey" },
      { ...toggle("haptics"), title: "Vibration", desc: "Haptic feedback on matches & taps" },
      { ...toggle("screenShake"), title: "Screen Shake", desc: "Camera shake on big brews" },
      { ...toggle("reducedMotion"), title: "Reduced Motion", desc: "Shorten transitions & flourishes" },
    ];

    const startY = 200;
    const rowH = 96;
    rows.forEach((row, i) => this.buildRow(row, startY + i * rowH));

    // Witch voice preview
    makeButton(this, GAME_W / 2 - 130, startY + rows.length * rowH + 24, "TEST VOICE", () => {
      announce("Wicked brew!");
    }, { width: 230, height: 56, fontSize: 18, fill: 0x4a3170 });

    // Reset progress (with confirm)
    makeButton(this, GAME_W / 2 + 130, startY + rows.length * rowH + 24, "RESET PROGRESS", () => {
      this.confirmReset();
    }, { width: 230, height: 56, fontSize: 16, fill: 0x6a2530 });

    makeButton(this, GAME_W / 2, GAME_H - 110, "BACK", () => {
      this.scene.start(this.returnScene);
    }, { width: 360, height: 72, fontSize: 26, fill: 0x2c7a4a });
  }

  private buildRow(row: Row, y: number) {
    panel(this, 60, y, GAME_W - 120, 84, UI.bgPanel, 16);
    label(this, 92, y + 26, row.title, 24, UI.ink, 0);
    label(this, 92, y + 56, row.desc, 14, UI.inkFaint, 0);

    const pill = makeButton(this, GAME_W - 150, y + 42, "", () => {
      const nv = !row.get();
      row.set(nv);
      this.paintPill(pill, nv);
      sfx(nv ? "select" : "click");
    }, { width: 150, height: 56, fontSize: 22 });
    this.paintPill(pill, row.get());
  }

  private paintPill(btn: Phaser.GameObjects.Container, on: boolean) {
    const draw = btn.getData("draw") as (color: number, a?: number) => void;
    const txt = btn.getData("label") as Phaser.GameObjects.Text;
    draw(on ? 0x2c7a4a : 0x4a3450);
    txt.setText(on ? "ON" : "OFF");
    txt.setColor(on ? "#d6ffe2" : "#9b91b3");
    btn.setData("fill", on ? 0x2c7a4a : 0x4a3450);
  }

  private confirmReset() {
    const dim = this.add.graphics().setDepth(60);
    dim.fillStyle(0x05030c, 0.86);
    dim.fillRect(0, 0, GAME_W, GAME_H);
    dim.setInteractive(new Phaser.Geom.Rectangle(0, 0, GAME_W, GAME_H), Phaser.Geom.Rectangle.Contains);

    const box = panel(this, 90, GAME_H / 2 - 160, GAME_W - 180, 320, UI.bgPanel, 18).setDepth(61);
    const title = label(this, GAME_W / 2, GAME_H / 2 - 110, "RESET EVERYTHING?", 28, UI.bad).setDepth(62);
    const body = label(this, GAME_W / 2, GAME_H / 2 - 40, "This wipes your Essence, skill tree,\nunlocks and high scores. Cannot be undone.", 18, UI.inkDim)
      .setAlign("center")
      .setDepth(62);

    const cleanup: Phaser.GameObjects.GameObject[] = [dim, box, title, body];
    const yes = makeButton(this, GAME_W / 2 - 110, GAME_H / 2 + 80, "WIPE", () => {
      this.doReset();
    }, { width: 190, height: 64, fontSize: 22, fill: 0x6a2530 }).setDepth(62);
    const no = makeButton(this, GAME_W / 2 + 110, GAME_H / 2 + 80, "CANCEL", () => {
      [...cleanup, yes, no].forEach((o) => o.destroy());
    }, { width: 190, height: 64, fontSize: 22, fill: 0x3a2b55 }).setDepth(62);
  }

  private doReset() {
    try {
      localStorage.removeItem("hexbrew.meta.v1");
      localStorage.removeItem("hexbrew.scores.v1");
      localStorage.removeItem("hexbrew.settings.v1");
      localStorage.removeItem("hexbrew.muted.v1");
    } catch {
      /* ignore */
    }
    // Hard reload so every in-memory store re-reads fresh defaults.
    if (typeof location !== "undefined") location.reload();
  }
}
