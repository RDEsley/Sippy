import type { Mood } from "../bridge";
import type { Mouth } from "./placeholder";

/** How the pet looks, moves and talks in each mood. */
export interface MoodStyle {
  /** Size multiplier: the pet grows as it gets angrier. */
  growth: number;
  /** Opacity of the red overlay. */
  anger: number;
  /** Walking speed in px per ms. */
  walkSpeed: number;
  /** Whether it chases the cursor instead of wandering. */
  followsCursor: boolean;
  /** Max shake offset in px. */
  shake: number;
  frowning: boolean;
  mouth: Mouth;
  showGlass: boolean;
  /** What it keeps saying; empty means it stays quiet. */
  lines: readonly string[];
}

export const MOOD_STYLES: Record<Mood, MoodStyle> = {
  calm: {
    growth: 1,
    anger: 0,
    walkSpeed: 0.06,
    followsCursor: false,
    shake: 0,
    frowning: false,
    mouth: "happy",
    showGlass: false,
    lines: [],
  },
  reminding: {
    growth: 1,
    anger: 0,
    walkSpeed: 0.06,
    followsCursor: false,
    shake: 0,
    frowning: false,
    mouth: "happy",
    showGlass: true,
    lines: ["Time for some water! 💧\nClick my glass after you drink.", "Psst... water break? 🥤"],
  },
  annoyed: {
    growth: 1.15,
    anger: 0.3,
    walkSpeed: 0.14,
    followsCursor: true,
    shake: 0,
    frowning: true,
    mouth: "flat",
    showGlass: true,
    lines: ["Hey. Water. Now. 😤", "I'm still waiting...", "Click. The. Glass."],
  },
  angry: {
    growth: 1.6,
    anger: 0.65,
    walkSpeed: 0.2,
    followsCursor: true,
    shake: 1,
    frowning: true,
    mouth: "shout",
    showGlass: true,
    lines: ["DRINK. WATER. 💢", "Don't make me take your mouse!", "I can see you ignoring me!"],
  },
  chaos: {
    growth: 2.2,
    anger: 0.9,
    walkSpeed: 0.32,
    followsCursor: true,
    shake: 3,
    frowning: true,
    mouth: "shout",
    showGlass: true,
    lines: ["YOUR MOUSE IS MINE UNTIL YOU DRINK!!", "HYDRATE OR ELSE!! 💢", "GLASS. CLICK IT. NOW!!"],
  },
};
