import Phaser from "phaser";
import { UI } from "../core/theme";
import { buzz } from "./haptics";
import { sfx } from "./sound";

export interface ButtonOpts {
  width?: number;
  height?: number;
  fill?: number;
  textColor?: string;
  fontSize?: number;
  disabled?: boolean;
}

/** A rounded, tappable button as a Container (rect + label). */
export function makeButton(
  scene: Phaser.Scene,
  x: number,
  y: number,
  label: string,
  onTap: () => void,
  opts: ButtonOpts = {},
): Phaser.GameObjects.Container {
  const w = opts.width ?? 200;
  const h = opts.height ?? 56;
  const fill = opts.fill ?? UI.accent;
  const c = scene.add.container(x, y);

  const g = scene.add.graphics();
  const draw = (color: number, alpha = 1) => {
    g.clear();
    g.fillStyle(color, alpha);
    g.fillRoundedRect(-w / 2, -h / 2, w, h, 14);
    g.lineStyle(2, 0xffffff, 0.08);
    g.strokeRoundedRect(-w / 2, -h / 2, w, h, 14);
  };
  draw(fill);

  const txt = scene.add
    .text(0, 0, label, {
      fontFamily: UI.fontUi,
      fontSize: `${opts.fontSize ?? 20}px`,
      color: opts.textColor ?? "#ffffff",
      fontStyle: "bold",
    })
    .setOrigin(0.5);

  c.add([g, txt]);
  c.setSize(w, h);
  c.setData("label", txt);
  c.setData("draw", draw);
  c.setData("fill", fill);

  if (opts.disabled) {
    draw(0x3a3450, 0.6);
    txt.setColor("#7a728f");
    return c;
  }

  c.setInteractive(
    new Phaser.Geom.Rectangle(-w / 2, -h / 2, w, h),
    Phaser.Geom.Rectangle.Contains,
  );
  c.on("pointerdown", () => {
    draw(fill, 0.75);
    c.setScale(0.97);
  });
  c.on("pointerup", () => {
    draw(fill);
    c.setScale(1);
    buzz("light");
    sfx("click");
    onTap();
  });
  c.on("pointerout", () => {
    draw(fill);
    c.setScale(1);
  });
  return c;
}

export function setButtonEnabled(
  c: Phaser.GameObjects.Container,
  enabled: boolean,
): void {
  const draw = c.getData("draw") as (color: number, a?: number) => void;
  const txt = c.getData("label") as Phaser.GameObjects.Text;
  const fill = c.getData("fill") as number;
  if (enabled) {
    draw(fill);
    txt.setColor("#ffffff");
    c.setInteractive();
  } else {
    draw(0x3a3450, 0.6);
    txt.setColor("#7a728f");
    c.disableInteractive();
  }
}

/** A soft rounded panel graphic. */
export function panel(
  scene: Phaser.Scene,
  x: number,
  y: number,
  w: number,
  h: number,
  fill = UI.bgPanel,
  radius = 18,
): Phaser.GameObjects.Graphics {
  const g = scene.add.graphics();
  g.fillStyle(fill, 1);
  g.fillRoundedRect(x, y, w, h, radius);
  g.lineStyle(2, UI.stroke, 0.8);
  g.strokeRoundedRect(x, y, w, h, radius);
  return g;
}

export function label(
  scene: Phaser.Scene,
  x: number,
  y: number,
  text: string,
  size: number,
  color = UI.ink,
  origin = 0.5,
): Phaser.GameObjects.Text {
  return scene.add
    .text(x, y, text, {
      fontFamily: UI.fontUi,
      fontSize: `${size}px`,
      color,
      stroke: "#0a0614",
      strokeThickness: size >= 20 ? 4 : 2,
      shadow: { offsetX: 0, offsetY: 1, color: "#000", blur: 4, fill: true },
    })
    .setOrigin(origin);
}
