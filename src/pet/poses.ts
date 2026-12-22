/**
 * Which of the user's pictures a pet shows. Every pose is optional: a
 * missing one falls back to the closest it has, and in the end to "idle".
 */
import type { Expression } from "./Face";

export const POSES = [
  "idle",
  "blink",
  "smile",
  "happy",
  "excited",
  "laugh",
  "wink",
  "surprised",
  "thinking",
  "confused",
  "angry",
  "sad",
  "shy",
  "sleepy",
  "sleep",
  "left",
  "right",
  "up",
  "down",
  "ask",
  "drink",
  "drag",
  "float",
  "fall",
  "land",
  "walk1",
  "walk2",
  "walk3",
  "walk4",
] as const;
export type Pose = (typeof POSES)[number];

/** What the pet is doing, when that matters more than what it feels. */
export type Action = "drag" | "fall" | "land" | "sleep" | "walk" | "drink" | "ask" | "float";

const FALLBACK: Partial<Record<Pose, Pose>> = {
  smile: "happy",
  happy: "smile",
  excited: "happy",
  laugh: "happy",
  confused: "thinking",
  shy: "smile",
  sleep: "sleepy",
  sleepy: "blink",
  drink: "happy",
  fall: "surprised",
  drag: "float",
};

const WALK: readonly Pose[] = ["walk1", "walk2", "walk3", "walk4"];
const STEP_MS = 150;
/** How far the cursor has to be before the pet turns to it (looks go from -1 to 1). */
const GLANCE = 0.55;

/** "03_happy.png" → "happy": numbers and the extension don't matter. */
export function poseFromFile(name: string): Pose | null {
  const word = name
    .toLowerCase()
    .replace(/\.[a-z]+$/, "")
    .replace(/^\d+[\s_-]*/, "");
  return POSES.find((pose) => pose === word) ?? null;
}

function feeling({ eyes, mouth, blush, tears }: Expression): Pose | null {
  if (tears || eyes === "teary" || mouth === "frown") return "sad";
  if (eyes === "heart" || (blush && eyes !== "happy")) return "shy";
  if (eyes === "star" || eyes === "sparkle") return "excited";
  if (mouth === "laugh") return "laugh";
  if (eyes === "happy") return mouth === "grin" ? "happy" : "smile";
  if (eyes === "wink") return "wink";
  if (eyes === "dizzy" || eyes === "confused") return "confused";
  if (eyes === "wide" || eyes === "tiny") return "surprised";
  if (mouth === "pout" || eyes === "squeeze") return "angry";
  if (eyes === "half") return "thinking";
  if (eyes === "closed") return "sleepy";
  return null;
}

export interface PoseState {
  action: Action | null;
  expression: Expression | null;
  look: { x: number; y: number };
  clockMs: number;
  blinking: boolean;
}

export function choosePose(state: PoseState, has: (pose: Pose) => boolean): Pose {
  const find = (pose: Pose | null): Pose | null => {
    for (let at: Pose | undefined = pose ?? undefined, i = 0; at && i < 4; at = FALLBACK[at], i++) {
      if (has(at)) return at;
    }
    return null;
  };
  const { action, expression, look } = state;
  if (action === "walk") {
    const steps = WALK.filter(has);
    if (steps.length > 0) return steps[Math.floor(state.clockMs / STEP_MS) % steps.length];
  } else if (action && action !== "float") {
    const pose = find(action);
    if (pose) return pose;
  }
  const mood = find(expression && feeling(expression));
  if (mood) return mood;
  if (action === "float" && has("float")) return "float";
  if (state.blinking && has("blink")) return "blink";
  const sideways = Math.abs(look.x) >= Math.abs(look.y);
  const glance: Pose = sideways ? (look.x < 0 ? "left" : "right") : look.y < 0 ? "up" : "down";
  if (Math.abs(sideways ? look.x : look.y) > GLANCE && has(glance)) return glance;
  return "idle";
}
