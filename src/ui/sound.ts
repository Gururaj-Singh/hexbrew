/**
 * Procedural sound effects via the Web Audio API. No asset files needed -
 * every cue is synthesised from oscillators + envelopes so the build stays
 * lightweight and works the same in the browser and inside Capacitor.
 */

import { Settings } from "../systems/Settings";

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let muted = false;
const MUTE_KEY = "hexbrew.muted.v1";

function ensureCtx(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (!ctx) {
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.5;
    master.connect(ctx.destination);
  }
  if (ctx.state === "suspended") void ctx.resume();
  return ctx;
}

let voice: SpeechSynthesisVoice | null = null;

// Known female / witchy voice names across platforms, highest preference first.
const FEMALE_HINTS = [
  "hazel", "zira", "susan", "samantha", "karen", "moira", "tessa", "fiona",
  "serena", "kate", "stephanie", "victoria", "female", "google uk english female",
];

function scoreVoice(v: SpeechSynthesisVoice): number {
  const name = v.name.toLowerCase();
  let s = 0;
  if (/^en-gb/i.test(v.lang)) s += 5; // British lilt suits a witch
  else if (/^en/i.test(v.lang)) s += 3;
  const hintIdx = FEMALE_HINTS.findIndex((h) => name.includes(h));
  if (hintIdx >= 0) s += 20 - hintIdx; // earlier hint = stronger preference
  if (name.includes("male") && !name.includes("female")) s -= 8;
  return s;
}

function pickVoice() {
  if (typeof speechSynthesis === "undefined") return;
  const vs = speechSynthesis.getVoices();
  if (!vs.length) return;
  // Prefer a female English voice so the combo announcer sounds like a witch.
  voice = [...vs].sort((a, b) => scoreVoice(b) - scoreVoice(a))[0] ?? null;
}

/** Attach a one-time gesture listener so audio is unlocked on first tap. */
export function initSound(): void {
  try {
    muted = localStorage.getItem(MUTE_KEY) === "1";
  } catch {
    /* ignore */
  }
  const unlock = () => {
    ensureCtx();
    window.removeEventListener("pointerdown", unlock);
    window.removeEventListener("keydown", unlock);
  };
  window.addEventListener("pointerdown", unlock);
  window.addEventListener("keydown", unlock);

  if (typeof speechSynthesis !== "undefined") {
    pickVoice();
    speechSynthesis.onvoiceschanged = pickVoice;
  }
}

// Witch-flavoured escalating combo callouts.
const COMBO_WORDS = [
  "",
  "",
  "Bubbling!",
  "Wicked!",
  "Potent brew!",
  "Spellbinding!",
  "Bewitching!",
  "Cauldron's fury!",
  "Pure sorcery!",
];

/** Escalating witch combo word for a given cascade depth. */
export function comboWord(cascade: number): string {
  return COMBO_WORDS[Math.min(cascade, COMBO_WORDS.length - 1)] || "Brew on!";
}

/** Speak tutorial / narrator lines (Morgana). Respects master mute, not combo toggle. */
export function narrate(text: string): void {
  if (muted || !text || typeof speechSynthesis === "undefined") return;
  if (!Settings.get("journeyNarrator")) return;
  try {
    if (!voice) pickVoice();
    const u = new SpeechSynthesisUtterance(text);
    if (voice) u.voice = voice;
    u.rate = 0.88;
    u.pitch = 0.55;
    u.volume = 1;
    speechSynthesis.cancel();
    speechSynthesis.speak(u);
  } catch {
    /* speech unsupported - ignore */
  }
}

/** Speak a short hype line in the witch announcer voice (long rallies). */
export function announce(text: string): void {
  if (muted || !text || typeof speechSynthesis === "undefined") return;
  if (!Settings.get("comboVoice")) return;
  try {
    if (!voice) pickVoice();
    const u = new SpeechSynthesisUtterance(text);
    if (voice) u.voice = voice;
    // Deep, slow, slightly uneven delivery for a proper cackling-witch cadence.
    u.rate = 0.82 + Math.random() * 0.06;
    u.pitch = 0.5 + Math.random() * 0.08;
    u.volume = 1;
    speechSynthesis.cancel();
    speechSynthesis.speak(u);
  } catch {
    /* speech unsupported - ignore */
  }
}

export function isMuted(): boolean {
  return muted;
}

export function setMuted(v: boolean): void {
  muted = v;
  try {
    localStorage.setItem(MUTE_KEY, v ? "1" : "0");
  } catch {
    /* ignore */
  }
}

interface ToneOpts {
  freq: number;
  to?: number; // optional pitch sweep target
  dur: number;
  type?: OscillatorType;
  gain?: number;
  delay?: number;
  attack?: number;
}

function tone(o: ToneOpts) {
  const c = ensureCtx();
  if (!c || !master || muted) return;
  const t0 = c.currentTime + (o.delay ?? 0);
  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = o.type ?? "sine";
  osc.frequency.setValueAtTime(o.freq, t0);
  if (o.to) osc.frequency.exponentialRampToValueAtTime(Math.max(1, o.to), t0 + o.dur);
  const peak = o.gain ?? 0.3;
  const atk = o.attack ?? 0.005;
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(peak, t0 + atk);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + o.dur);
  osc.connect(g);
  g.connect(master);
  osc.start(t0);
  osc.stop(t0 + o.dur + 0.02);
}

function noise(dur: number, gain = 0.2, delay = 0) {
  const c = ensureCtx();
  if (!c || !master || muted) return;
  const t0 = c.currentTime + delay;
  const frames = Math.floor(c.sampleRate * dur);
  const buf = c.createBuffer(1, frames, c.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < frames; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / frames);
  const src = c.createBufferSource();
  src.buffer = buf;
  const g = c.createGain();
  g.gain.value = gain;
  const hp = c.createBiquadFilter();
  hp.type = "highpass";
  hp.frequency.value = 800;
  src.connect(hp);
  hp.connect(g);
  g.connect(master);
  src.start(t0);
}

export type Sfx =
  | "click"
  | "select"
  | "swap"
  | "invalid"
  | "match"
  | "cascade"
  | "special"
  | "coin"
  | "sell"
  | "error"
  | "win"
  | "lose"
  | "bossIntro"
  | "attack"
  | "skill"
  | "potion"
  | "potionPop"
  | "reroll";

/** Play a named cue. Cheap to call; safe to spam during cascades. */
export function sfx(name: Sfx, level = 0): void {
  switch (name) {
    case "click":
      tone({ freq: 420, to: 520, dur: 0.08, type: "triangle", gain: 0.18 });
      break;
    case "select":
      tone({ freq: 520, to: 720, dur: 0.12, type: "triangle", gain: 0.22 });
      break;
    case "swap":
      tone({ freq: 300, to: 380, dur: 0.09, type: "sine", gain: 0.18 });
      break;
    case "invalid":
      tone({ freq: 220, to: 120, dur: 0.16, type: "sawtooth", gain: 0.16 });
      break;
    case "match": {
      const base = 280 + Math.min(level, 10) * 48;
      tone({ freq: base, to: base * 1.4, dur: 0.1, type: "sine", gain: 0.22 });
      tone({ freq: base * 1.6, to: base * 2.1, dur: 0.08, type: "triangle", gain: 0.14, delay: 0.05 });
      tone({ freq: 520 + level * 35, dur: 0.07, type: "sine", gain: 0.1, delay: 0.09 });
      tone({ freq: 780 + level * 25, dur: 0.05, type: "sine", gain: 0.07, delay: 0.13 });
      noise(0.07, 0.05);
      break;
    }
    case "potionPop":
      tone({ freq: 400 + level * 30, to: 700, dur: 0.11, type: "sine", gain: 0.18 });
      tone({ freq: 950, dur: 0.06, type: "triangle", gain: 0.1, delay: 0.06 });
      noise(0.05, 0.04);
      break;
    case "cascade":
      tone({ freq: 600 + Math.min(level, 8) * 90, dur: 0.1, type: "sine", gain: 0.2 });
      break;
    case "special":
      tone({ freq: 200, to: 900, dur: 0.3, type: "sawtooth", gain: 0.22 });
      noise(0.25, 0.18);
      break;
    case "coin":
      tone({ freq: 880, to: 1320, dur: 0.1, type: "square", gain: 0.18 });
      tone({ freq: 1320, dur: 0.1, type: "square", gain: 0.14, delay: 0.07 });
      break;
    case "sell":
      tone({ freq: 660, to: 440, dur: 0.12, type: "triangle", gain: 0.18 });
      break;
    case "error":
      tone({ freq: 180, to: 110, dur: 0.22, type: "sawtooth", gain: 0.2 });
      break;
    case "reroll":
      tone({ freq: 500, to: 300, dur: 0.14, type: "triangle", gain: 0.16 });
      noise(0.1, 0.1);
      break;
    case "potion":
      tone({ freq: 360, to: 760, dur: 0.28, type: "sine", gain: 0.22 });
      break;
    case "win": {
      const seq = [523, 659, 784, 1046];
      seq.forEach((f, i) => tone({ freq: f, dur: 0.28, type: "triangle", gain: 0.24, delay: i * 0.12 }));
      break;
    }
    case "lose": {
      const seq = [392, 330, 262, 196];
      seq.forEach((f, i) => tone({ freq: f, dur: 0.34, type: "sawtooth", gain: 0.2, delay: i * 0.16 }));
      break;
    }
    case "bossIntro": {
      tone({ freq: 110, to: 70, dur: 0.9, type: "sawtooth", gain: 0.24 });
      tone({ freq: 220, to: 180, dur: 0.9, type: "square", gain: 0.12 });
      noise(0.5, 0.16, 0.1);
      break;
    }
    case "attack":
      tone({ freq: 160, to: 60, dur: 0.4, type: "sawtooth", gain: 0.26 });
      noise(0.3, 0.22);
      break;
    case "skill":
      tone({ freq: 660, to: 990, dur: 0.18, type: "triangle", gain: 0.24 });
      tone({ freq: 990, to: 1480, dur: 0.18, type: "triangle", gain: 0.18, delay: 0.1 });
      break;
  }
}
