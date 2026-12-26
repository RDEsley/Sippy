/**
 * Everything the test lab can ask a pet to do, in groups: Pet.ts plays them
 * (see `Pet.test`) and the lab draws a button for each. A pet only gets the
 * ones it can do. The hobbies and the small gestures have lists of their own
 * (moves.ts, fidgets.ts).
 */
import type { Character } from "./characters";
import type { Expression } from "./Face";
import { movesOf } from "./moves";

/** An emoji and a name, in English: the lab translates it. */
export interface LabAction {
  id: string;
  icon: string;
  name: string;
  /** Only for the pets that can do it. */
  when?: (pet: Character) => boolean;
}

export interface LabGroup {
  name: string;
  actions: readonly LabAction[];
}

const walks = ({ traits }: Character): boolean => traits.walks;
const floats = ({ traits }: Character): boolean => !!traits.floats;
const levitates = ({ traits }: Character): boolean => !!traits.levitates;
const twoShapes = ({ form }: Character): boolean => !!form;

const GROUPS = [
  {
    name: "Big moves",
    actions: [
      { id: "trick", icon: "🎨", name: "Any hobby" },
      { id: "encore", icon: "🎁", name: "Surprise move", when: ({ id }: Character) => !!movesOf(id).encore },
      { id: "special", icon: "✨", name: "Ultimate" },
      { id: "dance", icon: "💃", name: "Dance" },
      { id: "finale", icon: "👑", name: "Grand finale" },
      { id: "firework", icon: "🎆", name: "Big firework" },
      { id: "shape", icon: "🌀", name: "Change shape", when: twoShapes },
    ],
  },
  {
    name: "Day to day",
    actions: [
      { id: "walk", icon: "🚶", name: "Walk", when: walks },
      { id: "roll", icon: "🌀", name: "Roll along", when: ({ id }: Character) => id === "guardian" },
      { id: "hop", icon: "⬆", name: "Little hop" },
      { id: "sit", icon: "🪑", name: "Sit or stand up" },
      { id: "sleep", icon: "💤", name: "Fall asleep" },
      { id: "wakeUp", icon: "☀", name: "Wake up startled" },
      { id: "work", icon: "💻", name: "Work with you" },
      { id: "movie", icon: "🍿", name: "Watch a film" },
    ],
  },
  {
    name: "With you",
    actions: [
      { id: "pat", icon: "🤚", name: "Pat" },
      { id: "pats", icon: "💖", name: "Lots of pats" },
      { id: "cuddle", icon: "🤗", name: "Cuddle" },
      { id: "poke", icon: "🎯", name: "Poke" },
      { id: "talk", icon: "💬", name: "Talk" },
      { id: "chatter", icon: "🙂", name: "Say something" },
      { id: "question", icon: "❔", name: "Ask you something" },
      { id: "offer", icon: "✨", name: "Offer its ultimate" },
      { id: "sniff", icon: "🐾", name: "Notice your cursor" },
      { id: "cursorShake", icon: "👀", name: "Cursor shaken around" },
      { id: "phase", icon: "👻", name: "Cursor passes through", when: ({ id }: Character) => id === "ghost" },
    ],
  },
  {
    name: "Coming and going",
    actions: [
      { id: "leave", icon: "👋", name: "Say goodbye and come back" },
      { id: "arrive", icon: "🎉", name: "Arrive" },
      { id: "glass", icon: "🥤", name: "Fetch a glass of water" },
      { id: "wander", icon: "🎒", name: "Go for a stroll", when: walks },
      { id: "ceiling", icon: "🔄", name: "Walk on the ceiling", when: walks },
    ],
  },
  {
    name: "Throws and falls",
    actions: [
      { id: "tossUp", icon: "🚀", name: "Thrown up high" },
      { id: "bump", icon: "🎈", name: "Gentle throw" },
      { id: "wall", icon: "💥", name: "Hard into the wall", when: (pet: Character) => !levitates(pet) },
      { id: "brake", icon: "🛡", name: "Brake with magic", when: levitates },
      { id: "blink", icon: "⚡", name: "Blink away", when: levitates },
      { id: "floor", icon: "☄", name: "Hard into the floor", when: (pet: Character) => !levitates(pet) },
      { id: "wallShape", icon: "🌀", name: "Change shape on the wall", when: twoShapes },
      { id: "float", icon: "☁", name: "Hang in the air", when: floats },
      { id: "dizzy", icon: "🌀", name: "Get dizzy" },
      { id: "spill", icon: "🫗", name: "Spill the glass" },
    ],
  },
  {
    name: "Mischief with the cursor",
    actions: [
      { id: "throwStone", icon: "🎯", name: "Throw something" },
      { id: "nudge", icon: "😏", name: "Shove" },
      { id: "swallow", icon: "😠", name: "Swallow it and spit it out" },
      { id: "swallowHeavy", icon: "😤", name: "Swallow it and stay put" },
      { id: "letEscape", icon: "😟", name: "Let it get away" },
    ],
  },
  {
    name: "Water and reminders",
    actions: [
      { id: "drink", icon: "💧", name: "You drank water" },
      { id: "goal", icon: "🏆", name: "Daily goal reached" },
      { id: "tooMuch", icon: "🌊", name: "Too much water" },
      { id: "sulk", icon: "😗", name: "Reminder postponed" },
      { id: "grudge", icon: "😤", name: "Hold a grudge", when: ({ id }: Character) => id === "guardian" },
      { id: "reminder", icon: "⏰", name: "A reminder of yours" },
      { id: "welcome", icon: "👋", name: "Welcome you back" },
      { id: "news", icon: "🔔", name: "Give you news" },
    ],
  },
  {
    name: "Celebrations",
    actions: [
      { id: "levelUp", icon: "⭐", name: "Level up" },
      { id: "quest", icon: "✅", name: "Quest done" },
      { id: "dailies", icon: "📅", name: "All daily quests" },
      { id: "weekly", icon: "🗓", name: "Weekly quest" },
      { id: "weeklies", icon: "🎪", name: "All weekly quests" },
      { id: "trophy", icon: "🏅", name: "New trophy" },
      { id: "friend", icon: "🤝", name: "New friend" },
    ],
  },
] as const satisfies readonly LabGroup[];

export type LabMove = (typeof GROUPS)[number]["actions"][number]["id"];

/** What this pet can be asked to do. */
export const actionsFor = (pet: Character): LabGroup[] =>
  (GROUPS as readonly LabGroup[]).map(({ name, actions }) => ({
    name,
    actions: actions.filter(({ when }) => !when || when(pet)),
  }));

/** Every eye, mouth and brow there is, in faces that make sense. */
export const LAB_FACES: readonly { icon: string; name: string; expression: Expression }[] = [
  { icon: "🙂", name: "Normal", expression: { eyes: "normal", mouth: "smile", brows: "none" } },
  { icon: "😊", name: "Happy", expression: { eyes: "happy", mouth: "grin", brows: "none" } },
  { icon: "🎉", name: "Laughing", expression: { eyes: "star", mouth: "laugh", brows: "raised" } },
  { icon: "🥰", name: "In love", expression: { eyes: "heart", mouth: "cat", brows: "none", blush: true } },
  { icon: "✨", name: "Amazed", expression: { eyes: "sparkle", mouth: "o", brows: "raised" } },
  { icon: "🤪", name: "Winking", expression: { eyes: "wink", mouth: "blep", brows: "none" } },
  { icon: "😌", name: "Eyes closed", expression: { eyes: "closed", mouth: "smile", brows: "none", blush: true } },
  { icon: "😏", name: "Sly", expression: { eyes: "half", mouth: "smirk", brows: "sly" } },
  { icon: "🎯", name: "Focused", expression: { eyes: "normal", mouth: "flat", brows: "focused" } },
  { icon: "❔", name: "Confused", expression: { eyes: "confused", mouth: "wavy", brows: "confused" } },
  { icon: "👀", name: "Surprised", expression: { eyes: "wide", mouth: "o", brows: "raised" } },
  { icon: "🔔", name: "Scared", expression: { eyes: "tiny", mouth: "scream", brows: "worried", sweat: true } },
  { icon: "🥺", name: "Crying", expression: { eyes: "teary", mouth: "frown", brows: "worried", tears: true } },
  { icon: "😗", name: "Pouting", expression: { eyes: "half", mouth: "pout", brows: "worried", puffed: true } },
  { icon: "😠", name: "Angry", expression: { eyes: "normal", mouth: "shout", brows: "angry" } },
  { icon: "🩹", name: "Hurt", expression: { eyes: "squeeze", mouth: "wavy", brows: "worried" } },
  { icon: "🌀", name: "Dizzy", expression: { eyes: "dizzy", mouth: "wavy", brows: "none" } },
  { icon: "🤤", name: "Hungry", expression: { eyes: "normal", mouth: "drool", brows: "sly" } },
  { icon: "🫧", name: "Mouth full", expression: { eyes: "squeeze", mouth: "full", brows: "none", puffed: true } },
  { icon: "🌊", name: "Breathing in", expression: { eyes: "normal", mouth: "inhale", brows: "focused" } },
];
