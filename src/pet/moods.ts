import type { Mood } from "../shared/bridge";
import type { Expression } from "./Face";

/** How the pet looks, moves and talks in each mood. */
export interface MoodStyle {
  expression: Expression;
  /** Walking speed in px per ms. */
  walkSpeed: number;
  /** Whether it chases the cursor instead of wandering. */
  followsCursor: boolean;
  /** Impatient foot-tapping while standing still. */
  tapsFoot: boolean;
  /** Happy little bounce while standing still. */
  bounces: boolean;
  showGlass: boolean;
  /** What it keeps saying; empty means it stays quiet. */
  lines: readonly string[];
}

/**
 * The pet never gets angry: it goes from asking nicely, to pouting, to
 * plotting, to being cross enough to eat your cursor.
 */
export const MOOD_STYLES: Record<Mood, MoodStyle> = {
  calm: {
    expression: { eyes: "normal", mouth: "smile", brows: "none" },
    walkSpeed: 0.06,
    followsCursor: false,
    tapsFoot: false,
    bounces: false,
    showGlass: false,
    lines: [],
  },
  reminding: {
    expression: { eyes: "wide", mouth: "smile", brows: "raised", blush: true },
    walkSpeed: 0.06,
    followsCursor: false,
    tapsFoot: false,
    bounces: true,
    showGlass: true,
    lines: ["Water break! 💧\nClick my glass after you drink.", "Psst... water? 🥤", "Glass. Water. You. 🙂"],
  },
  pouting: {
    expression: { eyes: "half", mouth: "pout", brows: "worried", puffed: true },
    walkSpeed: 0.12,
    followsCursor: true,
    tapsFoot: true,
    bounces: false,
    showGlass: true,
    lines: ["Hmph. Still no water? 😗", "I'll just wait here. Pouting.", "You forgot about me...", "*taps foot*"],
  },
  mischievous: {
    expression: { eyes: "half", mouth: "smirk", brows: "sly" },
    walkSpeed: 0.18,
    followsCursor: true,
    tapsFoot: false,
    bounces: false,
    showGlass: true,
    lines: ["Hehehe... nice cursor you have there.", "Drink, or I'll start shoving. 😏", "Oops, did your mouse slip?"],
  },
  hungry: {
    expression: { eyes: "normal", mouth: "frown", brows: "angry", puffed: true },
    walkSpeed: 0.26,
    followsCursor: true,
    tapsFoot: false,
    bounces: true,
    showGlass: true,
    lines: [
      "Are you ignoring me?! 😠",
      "Drink water or I eat your mouse!",
      "I've asked and asked! 😤",
      "Fine. Your cursor will pay for this.",
    ],
  },
};

/** Every mood, from harmless to most disruptive. */
export const MOODS: readonly Mood[] = ["calm", "reminding", "pouting", "mischievous", "hungry"];

/**
 * What the pet adds over one of the user's own reminders left unanswered,
 * as it escalates (the reminder itself follows on the next line).
 */
export const TASK_NAGS: Partial<Record<Mood, readonly string[]>> = {
  pouting: ["Hmph. Still waiting on this one. 😗", "I asked nicely. I'm pouting now."],
  mischievous: ["Do it, or I start shoving. 😏", "Your cursor is looking very shovable..."],
  hungry: ["Last call before I eat your cursor! 😠", "Do it now, or the cursor gets it. 😤"],
};

/** Giving the cursor back over one of the user's own reminders. */
export const TASK_LET_GO: readonly string[] = [
  "Fine, fine! Ptui! 💦\nNow go do it. I'm watching. 👀",
  "Okay, it's yours! Now, that reminder. ⏰",
];
