import Phaser from "phaser";
import { UI } from "../core/theme";

export type TextRole = "title" | "heading" | "body" | "caption" | "gold" | "danger";

const ROLE: Record<TextRole, { size: number; color: string; stroke?: string; strokeThickness?: number }> = {
  title: { size: 56, color: UI.accentText, stroke: "#1a0f2e", strokeThickness: 10 },
  heading: { size: 32, color: UI.gold, stroke: "#1a0f2e", strokeThickness: 6 },
  body: { size: 22, color: UI.ink, stroke: "#0a0614", strokeThickness: 4 },
  caption: { size: 16, color: UI.inkDim, stroke: "#0a0614", strokeThickness: 3 },
  gold: { size: 22, color: UI.gold, stroke: "#1a1208", strokeThickness: 5 },
  danger: { size: 24, color: UI.bad, stroke: "#1a0808", strokeThickness: 5 },
};

/** Readable game text with stroke for contrast on busy backgrounds. */
export function gameText(
  scene: Phaser.Scene,
  x: number,
  y: number,
  text: string,
  role: TextRole = "body",
  origin = 0.5,
): Phaser.GameObjects.Text {
  const r = ROLE[role];
  const t = scene.add
    .text(x, y, text, {
      fontFamily: role === "title" || role === "heading" ? UI.font : UI.fontUi,
      fontSize: `${r.size}px`,
      color: r.color,
      fontStyle: role === "title" || role === "heading" ? "bold" : "normal",
      stroke: r.stroke,
      strokeThickness: r.strokeThickness ?? 0,
      shadow: {
        offsetX: 0,
        offsetY: 2,
        color: "#000000",
        blur: 6,
        fill: true,
      },
    })
    .setOrigin(origin);
  return t;
}

export function wrapBody(t: Phaser.GameObjects.Text, width: number): Phaser.GameObjects.Text {
  return t.setWordWrapWidth(width).setAlign("center");
}
