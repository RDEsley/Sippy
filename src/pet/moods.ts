import type { Mood } from "../bridge";
import type { Expression } from "./Face";

/** How the pet looks, moves and talks in each mood. */
export interface MoodStyle {
  expression: Expression;
  /** Walking speed in px per ms. */
  walkSpeed: number;
  /** Whether it chases the cursor instead of wandering. */
  followsCursor: boolean;
  /** Max trembling offset in px. */
  shake: number;
  /** How often a puff of steam comes out of its head (0: never). */
  steamEveryMs: number;
  /** Impatient foot-tapping while standing still. */
  tapsFoot: boolean;
  showGlass: boolean;
  /** What it keeps saying; empty means it stays quiet. */
  lines: readonly string[];
}

export const MOOD_STYLES: Record<Mood, MoodStyle> = {
  calm: {
    expression: { eyes: "normal", mouth: "smile", brows: "none" },
    walkSpeed: 0.06,
    followsCursor: false,
    shake: 0,
    steamEveryMs: 0,
    tapsFoot: false,
    showGlass: false,
    lines: [],
  },
  reminding: {
    expression: { eyes: "normal", mouth: "grin", brows: "none" },
    walkSpeed: 0.06,
    followsCursor: false,
    shake: 0,
    steamEveryMs: 0,
    tapsFoot: false,
    showGlass: true,
    lines: ["Time for some water! 💧\nClick my glass after you drink.", "Psst... water break? 🥤", "Glass. Water. You. Now? 🙂"],
  },
  annoyed: {
    expression: { eyes: "half", mouth: "pout", brows: "annoyed" },
    walkSpeed: 0.14,
    followsCursor: true,
    shake: 0,
    steamEveryMs: 0,
    tapsFoot: true,
    showGlass: true,
    lines: ["Hey. Water. Now. 😤", "I'm still waiting...", "Click. The. Glass.", "I'm not going anywhere."],
  },
  angry: {
    expression: { eyes: "normal", mouth: "shout", brows: "angry", vein: true },
    walkSpeed: 0.2,
    followsCursor: true,
    shake: 0.6,
    steamEveryMs: 900,
    tapsFoot: true,
    showGlass: true,
    lines: ["DRINK. WATER. 💢", "Don't make me take your mouse!", "I can see you ignoring me!", "Shove incoming!"],
  },
  chaos: {
    expression: { eyes: "wild", mouth: "evil", brows: "angry", vein: true },
    walkSpeed: 0.32,
    followsCursor: true,
    shake: 1.2,
    steamEveryMs: 450,
    tapsFoot: false,
    showGlass: true,
    lines: ["YOUR MOUSE IS MINE UNTIL YOU DRINK!!", "HYDRATE OR ELSE!! 💢", "GLASS. CLICK IT. NOW!!", "Slurp time 😈"],
  },
};
