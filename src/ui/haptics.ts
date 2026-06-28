/**
 * Thin haptics wrapper. Uses Capacitor Haptics when available (native build),
 * otherwise falls back to the Web Vibration API. Safe to call anywhere.
 */
import { Settings } from "../systems/Settings";

type Style = "light" | "medium" | "heavy" | "success" | "warning";

let capHaptics: any = null;
let triedLoad = false;

async function ensure() {
  if (triedLoad) return;
  triedLoad = true;
  try {
    const mod = await import("@capacitor/haptics");
    capHaptics = mod;
  } catch {
    capHaptics = null;
  }
}

function webVibrate(ms: number | number[]) {
  if (typeof navigator !== "undefined" && "vibrate" in navigator) {
    try {
      navigator.vibrate(ms);
    } catch {
      /* ignore */
    }
  }
}

export function buzz(style: Style = "light"): void {
  if (!Settings.get("haptics")) return;
  void ensure().then(() => {
    if (capHaptics) {
      try {
        if (style === "success") capHaptics.Haptics.notification({ type: "SUCCESS" });
        else if (style === "warning") capHaptics.Haptics.notification({ type: "WARNING" });
        else {
          const map: Record<string, string> = {
            light: "LIGHT",
            medium: "MEDIUM",
            heavy: "HEAVY",
          };
          capHaptics.Haptics.impact({ style: map[style] ?? "LIGHT" });
        }
        return;
      } catch {
        /* fall through to web */
      }
    }
    const ms: Record<Style, number | number[]> = {
      light: 10,
      medium: 22,
      heavy: 40,
      success: [12, 40, 18],
      warning: [30, 30, 30],
    };
    webVibrate(ms[style]);
  });
}
