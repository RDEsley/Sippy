import { Container, Graphics, type FederatedPointerEvent } from "pixi.js";

import type {
  Accessories,
  Activity as UserActivity,
  BagItem,
  CustomReminder,
  Mischief,
  Mood,
  PetEvent,
  Personality,
  Point,
  Rect,
} from "../shared/bridge";
import type { ScreenLayout } from "../overlay/screens";
import { clamp, pick, randomBetween } from "../shared/math";
import { L, tr } from "../shared/i18n";
import type { IconName } from "../shared/icons";
import { sipsFor } from "../shared/plan";
import { dressUp, NO_ACCESSORIES, wearBack } from "./accessories";
import { Recent, SubjectDeck, type Subject } from "./chatter";
import { createSwallowedCursor, type Character } from "./characters";
import { drinkCheer } from "./cheers";
import { neverHit, vanishFrom } from "./xaksDeeds";
import { crackAt, crashFor, crashLines, type Crash, type Surface } from "./crashes";
import { cuddleLines, startCuddle } from "./cuddle";
import {
  appKind,
  appName,
  commentOn,
  DOING_FINE,
  IDLE_LINES,
  QUESTIONS,
  TALK_OPENERS,
  timeLines,
  type Question,
} from "./dialogue";
import type { Effects } from "./Effects";
import { Face, type Expression } from "./Face";
import { fidgetCount, startFidget } from "./fidgets";
import { LAB_FACES, type LabMove } from "./labActions";
import { BurgBody } from "./burgBody";
import { Grudge } from "./burgGrudge";
import { burgerTime, rollAlong } from "./burgPlay";
import { landsBetween, strideAt, strideStep } from "./gaits";
import { Glass } from "./Glass";
import { focusMode, NEUTRAL_POSE, type Activity, type PetHandle, type Pose } from "./hobbies";
import { MOOD_STYLES, MOODS, TASK_LET_GO, TASK_NAGS, type MoodStyle } from "./moods";
import { OWN_VOICE, personaFor, type Moment, type Persona } from "./personas";
import { catchArea, catches, type Flyer } from "./catching";
import { PetMenu, type MenuItem } from "./PetMenu";
import type { CardQuestion } from "./ReminderCard";
import { REACTIONS, type Reactions } from "./reactions";
import { VOICE_CHANCE, VOICES } from "./voices";
import { wallSplat } from "./slosh";
import { grandFinale } from "./finale";
import { bodyOf, faceOf, hasPetImage } from "./petImages";
import type { Action } from "./poses";
import { Float } from "./Float";
import { isWatching, movieNight, MOVIE_BYE, SETTLE_MS } from "./movieNight";
import { drawRoyalThrone, hasRoyalThrone } from "./royalThrone";
import { drawCushion, drawThrone, seatOf, SIT_LINES, STAND_LINES, THRONE_LIFT, THRONE_LINES } from "./sitting";
import { grandFirework } from "./treats";
import { sounds } from "./sounds";
import { happyDance, levelUpBurst } from "./specials";
import { formHobbies, movesOf, type Move } from "./moves";
import { Cycle } from "./cycle";
import { DailyPlan, inPetDay } from "./dailyPlan";
import { NAP_END, NAP_MS, NAP_PET, NAP_START, NAP_WAKE, NapGear, napsToday, SLUMP } from "./napping";
import { offerQuestion, OFFER_MS, PRESENT_MS, UltimateOffer } from "./ultimateOffer";
import { castCircle } from "./spellCircle";
import { hasUnlocked, MAX_PET_LEVEL, PET_UNLOCKS } from "../shared/petLevel";
import { PALETTE } from "./palette";
import { becomePerson, becomeSlime, PERSON_MS, pourInto, SHIFT_LINES, SLIME_MS } from "./shapeshift";
import { BUBBLE_FILL, SpeechBubble } from "./SpeechBubble";
import { STONE_TONES } from "./stones";
import { StoneThrow } from "./stoneThrow";
import { nextSeal, SpellThrow, type Seal, type Throw } from "./lumiAttacks";
import { Trail } from "./trails";
import { whaleAround } from "./starWhale";
import { TRIPS, type Trip } from "./trips";
import { escapeX } from "./typing";
import {
  BOND_LINES,
  BONDS as BONDS_ORDER,
  bondChangeLine,
  bondExpression,
  memoryLine,
  MOMENT_LINES,
  type FeelingMoment,
  type Feelings,
} from "./feelings";
import { DEFAULT_TOPICS, LESSONS, topicOf } from "./lessons";
import { welcomeBack } from "./welcome";
import { appear, vanish } from "./transitions";

/** Whether the pet is on the desktop, or away while reminders are paused. */
type Presence = "here" | "leaving" | "gone" | "arriving";

/** What the pet is physically doing right now. */
type Mode =
  "idle" | "walking" | "dragging" | "flying" | "gliding" | "carried" | "splat" | "crash" | "fetching" | "ceiling";

/**
 * What the pet is doing to the cursor, as told by the core:
 * inhaling it, carrying it in its belly, or too heavy to move with it.
 */
type Belly = "empty" | "inhaling" | "full" | "heavy";

export interface PetOptions {
  effects: Effects;
  /** Called when the user clicks the glass (or says so) to confirm they drank water. */
  onDrink: () => void;
  /** Called from the gear in the pet's menu. */
  onOpenSettings: () => void;
  /** Counts something for XP and trophies. */
  record: (event: PetEvent) => void;
  /** Pushes the cursor, for hobbies like lightning or a frog's tongue. */
  pushCursor: (dx: number, dy: number) => void;
  /** Lets the cursor fall to `floor`, sliding `vx` px per ms to the side. */
  dropCursor?: (floor: number, vx: number) => void;
  /** The user clicked the pet while it has the cursor: ask for it back. */
  onLetGo?: () => void;
  /** The user postponed the water reminder from the pet's bubble. */
  onPostpone?: () => void;
  /** Takes an item out of the bag; false if there was none left. */
  onUseItem?: (item: BagItem) => Promise<boolean>;
  /** The user asked the pet never to say this line again. */
  onMute?: (line: string) => void;
}

/** A quest the pet can cheer the user on with. */
export interface QuestNudge {
  title: string;
  value: number;
  target: number;
  weekly: boolean;
}

/** Something the core just paid, for the pet to celebrate. */
export interface RewardParty {
  kind: "quest" | "dailies" | "weekly" | "weeklies" | "trophy" | "level" | "goal" | "other";
  /** What was done, already in the user's language. */
  text: string;
  drops: number;
}

const GROUND_MARGIN = 2; // px between the pet's feet and the taskbar
const EDGE_MARGIN = 70; // px the pet keeps from the screen edges when walking
const GRAVITY = 0.0025; // px per ms²
const GLIDE_DRAG = 0.9955; // velocity kept per ms by a weightless pet
const GLIDE_STOP = 0.03; // px per ms: slower than this it hangs in place
const SIP_MS = 2200;
/** Double-clicked away, a reminder leaves the screen clear for this long before asking again. */
const DISMISSED_MS = 30_000;
/** A cursor parked on the bubble this long isn't reading anymore. */
const READING_MS = 60_000;
/** How far around the bubble the cursor still counts as on it. */
const READING_SLACK = 6;
const VEIL_MS = 220; // how fast a ghost turns see-through and back
const AIR_DRAG = 0.99965; // velocity kept per ms in the air
const GROUND_FRICTION = 0.993; // velocity kept per ms while sliding
const MAX_THROW = 3.2; // px per ms
const BOUNCE_STOP = 0.28; // px per ms: slower floor hits stop bouncing
const SPIN = 0.004; // rad per ms per px/ms of sideways speed
const DRAG_THRESHOLD = 4; // px the pointer must move before a press becomes a drag
const THROW_SAMPLE_MS = 90; // how far back the release velocity is measured
const DIZZY_LANDING_SPEED = 1.6;
const SPLAT_SPEED = 2.1; // wall hits faster than this stick for a moment
const SHIFT_SPEED = 0.25; // wall hits faster than this change the shape of a pet that has two
/** Xaks slips away from walls and ceilings he meets faster than this, and answers above the other. */
const SLIP_SPEED = 0.6;
const ANSWER_SPEED = 1.6;
const CRASH_SPEED = 1.7; // wall hits faster than this play the pet's own crash
const FLOOR_CRASH_SPEED = 1.75; // and floor hits faster than this
/** Lumi blinks away instead of braking this often. */
const BLINK_CHANCE = 0.35;
const SPILL_SPEED = 1.3; // throws and hits that spill a full glass
const SLOSH_SPEED = 1.1; // drag speeds that slosh water over the rim
const SCARED_FALL_SPEED = 0.35;
/** A flight that never gets this high above the floor is just fun, in px. */
const SCARED_HEIGHT = 300;

/** Whether a flight is high enough, and falling fast enough, to be frightening. */
export function isScaryFall(peak: number, height: number, vy: number): boolean {
  return peak >= SCARED_HEIGHT && height > 50 && vy > SCARED_FALL_SPEED;
}
const GLASS_OFFSET_X = 18; // px between the body's edge and the glass
const HOP_MS = 450;
/** A film with nobody touching the computer for this long is playing to an empty room. */
const MOVIE_IDLE_MS = 3 * 3_600_000;
/** How solid the pet is while it watches something with you. */
const WATCH_ALPHA = 0.82;
/** What the bag adds to the menu, while there's any left. */
const BAG_BUTTONS: readonly (readonly [BagItem, IconName, string])[] = [
  ["ultimate", "sparkle", "Use an Ultimate"],
  ["hobby", "palette", "Do a hobby"],
  ["firework", "firework", "Light a firework"],
];
/** How long it takes to sit down or get up. */
const SEAT_MS = 320;
const SQUASH_MS = 260;
const SLIME_SPLAT_MS = 1800;
const BUMP_SPLAT = { x: 0.55, y: 1.15 };
const DIZZY_MS = 2200;
const SLEEP_AFTER_MS = 75_000;
const LINE_EVERY_MS = 14_000;
const PET_STROKES = 3; // back-and-forth strokes that count as petting
const PET_WINDOW_MS = 1200;
const DOUBLE_TAP_MS = 350;
const COMMENT_COOLDOWN_MS = 8 * 60_000;
/** Between one thing said out of the blue and the next, in minutes (times the temper's pace). */
const CHATTER_MINUTES = [4, 8] as const;
/** Between two fidgets while standing around. */
const FIDGET_MS = [7_000, 18_000] as const;
/** How often Burg rolls instead of walking, when there's room for it. */
const ROLL_CHANCE = 0.2;
/** How long a gait takes to ease in and out. */
const GAIT_BLEND_MS = 140;
/** Modes in which its feet touch nothing. */
const AIRBORNE: ReadonlySet<string> = new Set(["flying", "gliding", "dragging", "carried", "splat", "crash"]);
/** Petting: a line at most this often, and a big reaction every few pets in a row. */
const PET_LINE_GAP_MS = 12_000;
/** Long enough to read a line, lessons included. */
const readingMs = (text: string): number => clamp(1800 + tr(text).length * 65, 4500, 22_000);
/** Said after the user hides a line for good. */
export const MUTED_REPLIES = [
  "Oh, sorry! I won't say that again...",
  "Got it. That one's gone forever. 🤐",
  "Oops. Noted, I won't repeat it.",
  "Deleted from my repertoire. Forever. 🗑️",
  "Fair. That one wasn't my best.",
  "Say no more. Literally, I won't.",
] as const;
/** For a reminder of the user's that got done, and for one put off. */
export const DONE_REPLIES = [
  "Great job! ⭐",
  "Proud of you! 💪",
  "Checked! ✅",
  "One less thing! 🎯",
  "Crushed it! 🔥",
  "Look at you go! 🚀",
  "Done and dusted! ✨",
  "That's my human! 💙",
] as const;
export const SNOOZE_REPLIES = [
  "Okay, 10 more minutes. I'm counting. ⏳",
  "Fine. I'll be back. I always am. 👀",
  "Snoozed! Don't make me chase you. 🏃",
  "Ten minutes. My timer is very dramatic. ⏰",
] as const;
const PET_STREAK = 5;
const PET_STREAK_GAP_MS = 8000;
const PET_REACTIONS: readonly { expression: Expression; effect: "hearts" | "notes" | "sparkles" | "wiggle" | "hop" }[] =
  [
    { expression: { eyes: "happy", mouth: "cat", brows: "none", blush: true }, effect: "hearts" },
    { expression: { eyes: "closed", mouth: "smile", brows: "none", blush: true }, effect: "notes" },
    { expression: { eyes: "heart", mouth: "grin", brows: "none", blush: true }, effect: "hearts" },
    { expression: { eyes: "sparkle", mouth: "smile", brows: "raised" }, effect: "sparkles" },
    { expression: { eyes: "wink", mouth: "cat", brows: "none", blush: true }, effect: "hop" },
    { expression: { eyes: "happy", mouth: "laugh", brows: "none", blush: true }, effect: "wiggle" },
    { expression: { eyes: "star", mouth: "grin", brows: "raised" }, effect: "sparkles" },
    { expression: { eyes: "closed", mouth: "o", brows: "none", blush: true }, effect: "notes" },
    { expression: { eyes: "half", mouth: "cat", brows: "none", blush: true }, effect: "hearts" },
  ];
const AWAY_AFTER_MS = 4 * 60_000;
const LONG_FOCUS_MS = 50 * 60_000;
/** Hobbies in a day, from 8 in the morning to 11 at night: 1 is "Sometimes", 2 is "Often". */
const HOBBIES_A_DAY: Record<number, number> = { 1: 12, 2: 24 };
/** The same for sub hobbies, the little games of a pet that has them. */
const SUB_HOBBIES_A_DAY: Record<number, number> = { 1: 60, 2: 110 };
/** What tester mode can play on demand: a hobby, a small gesture or a face of its choice, or any other move. */
export type TestMove = LabMove | { hobby: number } | { sub: number } | { gesture: number } | { face: number };
/** What a tester asks for stays out of the stats for this long, bumps and spills included. */
const TEST_MS = 20_000;
const TEST_REMINDER: CustomReminder = {
  id: "test-lab",
  emoji: "⏰",
  text: "Just testing your reminder!",
  kind: "every",
  minutes: 60,
  enabled: true,
};

/** With ultimates on their own, the share of hobby turns that become one. */
const AUTO_SPECIAL_CHANCE = 0.08;
/** The share of hobbies that turn into the pet's encore (see moves.ts). */
const ENCORE_CHANCE = 0.15;
/** How often a finished hobby leaves it with something to say. */
const AFTERTHOUGHT_CHANCE = 0.25;
/** How long it takes to go soft, falling asleep. */
const SLUMP_MS = 900;
/** The "z"s of a nap, growing. */
const NAP_ZS: readonly (readonly [size: number, glyph: string])[] = [
  [13, "z"],
  [17, "z"],
  [23, "Z"],
];
/** The faces of somebody who was just woken up. */
const ROUSED: readonly Expression[] = [
  { eyes: "wide", mouth: "shout", brows: "worried" },
  { eyes: "half", mouth: "wavy", brows: "raised" },
  { eyes: "dizzy", mouth: "o", brows: "none" },
  { eyes: "squeeze", mouth: "pout", brows: "worried", blush: true },
];
/** Bubble colors for a question and for the offer of the ultimate; topics have their own. */
const QUESTION_COLOR = 0xf6e6ff;
const OFFER_COLOR = 0xffeab0;

/**
 * One switch for how much the pet bothers you between reminders. `pace`
 * stretches the talking timers (chatter, comments), `comment` is the
 * chance it remarks on an app you switch to, `push` scales how hard
 * hobbies shove the cursor. Reminders themselves are untouched.
 */
const TEMPERS: Record<Personality, { pace: number; comment: number; nag: number; push: number; sniff: boolean }> = {
  chill: { pace: 2.2, comment: 0.15, nag: 0.1, push: 0, sniff: false },
  normal: { pace: 1, comment: 0.45, nag: 0.3, push: 1, sniff: true },
  chaotic: { pace: 0.45, comment: 0.8, nag: 0.6, push: 1.6, sniff: true },
};

/** What Pebble says when its stone hits the cursor. */
export const STONE_HITS = ["Bonk! 🪨", "Bullseye. 🎯", "That was a hint. Drink.", "I have more stones. 🪨"];

export const LINES = {
  back: ["I'm back! 👋", "Did you miss me? 😄", "Back from a little walk!"],
  poke: [
    "Hehe, that tickles!",
    "Glub glub!",
    "You rang? 🔔",
    "Careful, I'm holding this whole screen up.",
    "That button does nothing. Keep trying.",
    "One more and I start charging.",
    'Poke received. Filing it under "important".',
    "Ooh, something's happening! Best part of my day.",
    "Is this a test? Did I pass?",
    "Boop returned. 👉",
    "You found the secret button! It does this.",
    "Yes, boss? 🫡",
    "That's one poke. I'm keeping score.",
  ],
  pokeWhileWaiting: ["Don't poke me, click the glass! 🥤", "Poking won't hydrate you.", "Glass. Click. Please?"],
  petted: [
    "Hehe ♥",
    "Mmm, more pats!",
    "*happy wobble*",
    "That's the spot ♥",
    "*leans into your hand*",
    "Pats received. Mood: excellent ♥",
    "My schedule just cleared up ♥",
    "*forgets what it was mad about* ♥",
    "Mmm, you're good at this.",
    "*purrs, somehow* ♥",
    "Stress level: zero ♥",
    "Don't stop. Or stop and start again ♥",
    "That one goes in my favorites ♥",
    "*melts a tiny bit* ♥",
  ],
  /** After a long petting session. */
  pettedLots: [
    "Okay okay, I'm melting ♥",
    "Pat overload! ♥♥♥",
    "I could get used to this ♥",
    "Okay, you win. I love you ♥",
    "My cheeks can't get any pinker ♥",
    "Is this a spa? This is a spa ♥",
    "Pat record broken! ♥♥",
  ],
  wakeUp: [
    "Huh?! I'm up! I'm up!",
    "Five more minutes... 😪",
    "I wasn't sleeping!",
    "*yawn* What did I miss?",
    "Who turned on the lights?",
    "I was just... checking my eyelids.",
    "Mmph. Is it tomorrow already?",
    "Reporting for duty! Mostly.",
    "Your timing is excellent. Terrible. But excellent.",
  ],
  nudge: ["Boop!", "Oops! 😏", "Shove!", "Hehe, slippery mouse!", "Coming through! 😏", "Was that yours? 😏"],
  inhale: ["Hhhhhhhhhh!! 😮", "Come here, little cursor...", "Aaaaah-"],
  swallow: [
    "GULP! 😠 NOW will you look at me?\nClick me if you want it back.",
    "You ignored me, so I ate it! 😤\n(Click me to get your mouse back.)",
  ],
  letGo: [
    "Fine, fine! Ptui! 💦\nNow go drink. I'm watching. 👀",
    "Okay, it's yours! Water, now. 💧",
    "Bleh! Here. Glass. Go. 🥤",
  ],
  heavy: [
    "AGAIN! Because you're STILL ignoring me! 😡\nClick me if you want it back.",
    "I'm not moving until you listen! 😤\n(Click me to get your mouse back.)",
    "How many times do I have to ask?! 😠\nClick me to free your mouse.",
  ],
  struggle: ["No! 😤", "Hnngh... nope!", "Not until you listen!", "Not budging!"],
  carried: ["Hey! I'm still mad! 😠", "Hmph! Shaking me won't help!", "Take me to the water, then!"],
  spit: [
    "Ptui! 😤 Next time, answer me!",
    "Bleh, tastes like procrastination.",
    "Hmph! Take it. And don't ignore me again! 😠",
  ],
  release: ["Aww, it got away...", "Next time, cursor. Next time."],
  dizzy: [
    "Whoa... the room is spinning 😵‍💫",
    "Again! ...no wait, don't.",
    "Which one of you is the real cursor?",
    "The screen is doing a little dance 😵‍💫",
    "Everything's spinning, even the taskbar.",
    "I'm seeing double. Hi, both of you.",
  ],
  drag: {
    calm: ["Wheee! 🎈", "Where are we going? 🗺️", "Free ride! 🚕", "Higher! Higher!", "Careful, precious cargo! 📦"],
    waiting: [
      "Carry me to the water! 💧",
      "Good idea: straight to the glass! 🥤",
      "Take me somewhere with water. Please. 💧",
    ],
  },
  scared: ["AAAAAH! 😱", "Too high! Too high!", "I can't fly!! 😨", "Mommy! 😭"],
  thrown: [
    "Wheeeee! 🚀",
    "To infinity! ✨",
    "Yahoo!",
    "Tell my glass I love it!",
    "I'm a bird! A very round bird!",
    "Wooooo, the whole screen!",
    "Best. Ride. Ever.",
    "Houston, we have a throw!",
    "Again! Again! ...after I land.",
  ],
  wall: [
    "Bonk! 😵",
    "Ouch, my face!",
    "Who put a wall there?!",
    "*SPLAT*",
    "The wall started it.",
    "I meant to do that.",
    "Wall: 1. Me: 0.",
    "I've discovered the edge of the world!",
    "That wall came out of nowhere!",
    "Note to self: walls are solid.",
    "Ow. Architecture is rude.",
  ],
  splat: [
    "...I live here now.",
    "Stuck. Help. 🥲",
    "Ow.",
    "Tell my story.",
    "Just resting on the wall. On purpose.",
    "Call the glue department.",
    "Gravity will help me. Any second now.",
    "I'm a sticker now.",
  ],
  shaken: [
    "Stop shaking me! 😵",
    "I'm gonna be sick...",
    "Earthquake!!",
    "I'm not a snow globe! ❄️",
    "Shaken, not stirred, please. 🍸",
    "My thoughts are all mixed up now!",
    "Great, now I'm a smoothie.",
  ],
  spill: [
    "Noooo, my water! 😭",
    "I SPILLED IT! You did this!",
    "My glass! 😱",
    "It was a good glass. It had dreams.",
    "The five-second rule doesn't work on water!",
    "Well, the floor is hydrated now.",
  ],
  fetching: ["Wait here, I'll get more water!", "BRB, refilling! 🏃", "Don't move. I'll be right back."],
  refilled: ["Got more water! Now DRINK it. 💧", "Refilled! No throwing this time. 😤", "I'm back! With water!"],
  cursorShake: [
    "Lost your cursor? It's right here! 👉",
    "Why is the mouse dancing? 💃",
    "Calm down, little cursor!",
    "If you're fanning me, thank you.",
    "Wiggle wiggle! Is it a game?",
    "The cursor's got the zoomies! 🌀",
    "Found it! It's that little arrow.",
    "You're going to wear a hole in the screen.",
  ],
  sniff: [
    "Whatcha doing there? 🤔",
    "*sniff sniff*",
    "Is that... a cursor?",
    "Don't mind me. Quality control. 🧐",
    "Is that important? It looks important.",
    "*peeks* I won't tell anyone.",
    "Interesting. Very interesting. What is it?",
    "Supervising. Carry on. 👷",
    "*sniff* Smells like a deadline.",
  ],
  nagApp: ["Switching apps won't save you. Drink! 😤", "I can see you! Water! 💧"],
  ghostPhase: [
    "Now you see me... now you see through me. 👻",
    "Whoooo~ right through me!",
    "Pick me up! I weigh nothing. 👻",
    "Ooooh, spooky!",
  ],
  ghostDrag: ["Wooo, ghost taxi! 👻", "Higher! I'm not scared of heights.", "Careful with the lantern!"],
  ghostHang: [
    "I'll haunt this spot. Come get me if you need me. 👻",
    "Nice view from up here.",
    "Gravity? Never met them.",
  ],
  rockDrag: ["...", "Wheee. (said the rock)", "I am being moved."],
} as const;

/**
 * The desktop pet: owns its view and runs its own behaviour loop
 * (wandering, sleeping, physics when thrown, hobbies, chatting, curiosity)
 * on top of the mood and mouse mischief it gets from the core.
 */
export class Pet {
  readonly view = new Container();
  /** Things drawn in front of the pet (a desk...), in overlay coordinates. */
  readonly front = new Container();

  /** The body and the glass, scaled together. */
  private readonly figure = new Container();
  private body = new Container();
  private face!: Face;
  private outfit: Container = new Container();
  /** What it has on its back, behind its body. */
  private back = new Container();
  /** The user asked it to sit: it stays put until told otherwise. */
  private sitting = false;
  /** 0: up, 1: settled on its cushion. */
  private seat = 0;
  /** How far it has gone soft in a nap, from 0 to 1. */
  private slump = 0;
  private cushion: Container = new Container();
  /** Whether what's under it now is a throne. */
  private throneUnder = false;
  private readonly glass = new Glass();
  private readonly swallowed = createSwallowedCursor();
  /** The user clicked to get the cursor back: the next spit says so. */
  private askedForCursor = false;
  private readonly bubble = new SpeechBubble();
  private readonly menu = new PetMenu();
  private level = 1;
  /** Lumi stopping herself in mid-air with magic, instead of crashing. */
  private brake: { ms: number; side: number; up: boolean; smug: boolean } | null = null;
  /** A pet-specific crash animation (see crashes.ts) and what it draws. */
  private crash: { animation: Crash; side: -1 | 0 | 1 } | null = null;
  private readonly crashLayer = new Container();
  private readonly inhaleFx = new Graphics();
  private readonly effects: Effects;
  /** The pet as it looks right now: the chosen one, or its other shape. */
  private character!: Character;
  /** The pet the user picked. */
  private chosen!: Character;
  /** In its other shape (Gloop as a person), and how long until it changes. */
  private shifted = false;
  private shiftInMs = SLIME_MS;
  /** Thrown, and hasn't hit a side wall yet: the first one changes its shape. */
  private wallShift = false;
  /** Jelly clearing up over a body that changed in mid-air. */
  private clearing: Activity | null = null;
  private accessories: Accessories = NO_ACCESSORIES;
  private userScale = 1;

  private mood: Mood = "calm";
  private style: MoodStyle = MOOD_STYLES.calm;
  /** One of the user's own reminders, held until it's done or snoozed. */
  private task: { reminder: CustomReminder; onDone: () => void; onSnooze: () => void } | null = null;
  /** How far the pet has gone over that reminder, left unanswered. */
  private taskMood: Mood = "calm";
  private cursor: Point | null = null;
  private belly: Belly = "empty";
  private reaction: { expression: Expression; remainingMs: number } | null = null;
  /** How much longer the pet is "saying" its last line out loud (a beak flaps meanwhile). */
  private talkMs = 0;
  private speech = true;
  private curious = true;
  private hobbyLevel = 1;
  private temper = TEMPERS.normal;
  /** Until when the cursor is asked for many times a second. */
  private chasingUntilMs = 0;
  private paused = false;
  private presence: Presence = "here";
  private userName = "";

  private mode: Mode = "idle";
  private modeTimeMs = randomBetween(1500, 4000);
  private targetX = 0;
  private vx = 0;
  private vy = 0;
  private spin = 0;
  private grounded = false;
  private scaredSaid = false;
  /** The highest this flight has been above the floor, in px. */
  private flightPeak = 0;
  private flightMs = 0;
  private clockMs = 0;

  private hopMs = 0;
  private squash = { ms: 0, axis: "y" as "x" | "y", strength: 0 };
  private jiggle = 0;
  private dizzyMs = 0;
  private leanKick = 0;
  private petStreak = 0;
  private feelings: Feelings | null = null;
  private dailyGoal = 8;
  private topics: readonly string[] = DEFAULT_TOPICS;
  private muted = new Set<string>();
  private quests: QuestNudge[] = [];
  private parties: RewardParty[] = [];
  private partyInMs = 0;
  private lastThudMs = -Infinity;
  private lastHurtMs = -Infinity;
  private awaySince = 0;
  private lastPetMs = -Infinity;
  private lastPetLineMs = -Infinity;
  private lastPetReaction = -1;
  /** How far into its walk it is, which way it goes, and how much of the gait shows (0 to 1). */
  private strideMs = 0;
  /** Where the body was on the last frame, hobbies' hovering included. */
  private bodyWas: Point | null = null;
  private strideDir = 1;
  /** The way it last moved: 1 for right, -1 for left. */
  private faceSide = 1;
  private striding = false;
  private gait = 0;
  /** How high the gait has it off the floor right now, in its own units. */
  private lift = 0;
  /** Something being thrown at the cursor. */
  private stone: Throw | null = null;
  /** How Lumi holds the cursor this time. */
  private seal: Seal | null = null;
  /** What a pet of level 50 leaves behind when thrown. */
  private trail: Trail | null = null;
  private wobbleMs = 0;
  private shakeMs = 0;
  /** How see-through a ghost is right now: 0 (normal) to 1. */
  private veil = 0;
  /** Keeps a weightless pet up where it was let go. */
  private readonly float = new Float();
  private calmIdleMs = 0;
  private asleep = false;
  /** Drinking along with you, right after a glass. */
  private sipMs = 0;
  private nextLineMs = 0;
  private nextSnoreMs = 0;
  private nextStarMs = 0;
  private nextWindMs = 0;

  private splat = { side: 0, ms: 0 };
  /**
   * A trip off the screen: to get a glass of water, for a wander, or up to
   * the ceiling. It leaves on `side` and comes back on `back` (-1 left, 1 right).
   */
  private fetch: {
    phase: "sad" | "leaving" | "away" | "returning";
    ms: number;
    side: number;
    back: number;
    kind: "glass" | "wander" | "ceiling";
    /** Where it was standing, to come back to. */
    home: number;
    /** You drank meanwhile: it still comes back, but has nothing to add. */
    done?: boolean;
    /** A tester is waiting for it: only a moment off the screen. */
    quick?: boolean;
  } | null = null;
  /** The leaving or arriving animation of a pet that doesn't walk to the water (see trips.ts). */
  private travel: Activity | null = null;
  /** Walking on the ceiling, upside down, until `ms` runs out. */
  private ceiling: { ms: number; targetX: number; exiting: boolean } | null = null;
  /** Time until the next little adventure off the screen. */
  private wanderInMs = randomBetween(4, 9) * 60_000;
  private wanders = true;
  /** Whether a pet that changes with its level (Nix's tails) shows it. */
  private grows = true;
  /** Whether a master sits on its throne, or on the cushion it had before. */
  private likesThrone = true;
  /** The user's choice for how long chatter stays up; null for each line's own. */
  private messageMs: number | null = null;
  private postponeMinutes = 10;
  /** Just answered the water bubble: wait for the core before asking again. */
  private askAgainInMs = 0;
  /** The user is typing: for how much longer, and in which window. */
  private typingMs = 0;
  private typingField: Rect | null = null;
  private glassGone = false;
  private spillPending = false;

  private activity: Activity | null = null;
  private readonly pose: Pose = { ...NEUTRAL_POSE };
  private readonly hobbyPlan = new DailyPlan("pdsw.hobbies", () => HOBBIES_A_DAY[this.hobbyLevel] ?? 0, [10, 100]);
  private readonly napPlan = new DailyPlan("pdsw.naps", () => napsToday(), [40, 150]);
  private readonly subPlan = new DailyPlan("pdsw.subhobbies", () => SUB_HOBBIES_A_DAY[this.hobbyLevel] ?? 0, [3, 20]);
  /** A real nap under way: how much longer, and what it sleeps with. */
  private nap: { ms: number; gear: NapGear } | null = null;
  private snores = 0;
  /** The hobby under way is one it chose: when it's done, it may have something to say. */
  private musing = false;
  /** Tester mode: until when nothing counts, what comes next, and when it's back after a goodbye. */
  private testUntil = -Infinity;
  private testSteps: { inMs: number; run: () => void }[] = [];
  private backInMs = 0;
  /** Only pretends to have the cursor: the real one stays free. */
  private pretending = false;
  /** Whether Lumi blinks away from the next crash or brakes; null: whatever she feels like. */
  private blinks: boolean | null = null;
  private surpriseUltimate = false;
  /** When to ask if you want to see the ultimate. */
  private readonly offer = new UltimateOffer();
  /** For how long nobody has touched the mouse or the keyboard. */
  private untouchedMs = 0;
  private focusing = false;
  /** "Work with me" stays on until it's called off, whatever interrupts it. */
  private wantsFocus = false;
  private keyTaps = 0;
  private servingMl = 0;
  private chatterInMs = randomBetween(2, 4) * 60_000;
  private readonly subjects = new SubjectDeck();
  private bubbleColors = true;
  /** Lines, questions and hobbies take turns, in order, until all have had one. */
  private readonly cycle = new Cycle();
  /** Reactions said lately: they take turns instead of coming up again right away. */
  private readonly recentReactions = new Recent(50);
  private lastTopic = "";
  private fidgetInMs = randomBetween(...FIDGET_MS);
  /** The activity is just a fidget: anything else may interrupt it. */
  private fidgeting = false;
  private pendingSpecialMs = 0;
  private mastered = false;
  private bag: Readonly<Record<BagItem, number>> = { ultimate: 0, hobby: 0, firework: 0 };
  /** Watching something with you, popcorn and all. */
  private watching = false;
  private movieSince: number | null = null;
  /** Waiting for the core to take an item out of the bag. */
  private takingItem = false;
  /** Told to stop watching: not again until something else is on. */
  private moviePassed = false;
  /** Asked to watch from the menu: it stays until told to stop. */
  private movieAsked = false;
  private pendingDanceMs = 0;
  private pendingFinaleMs = 0;
  private lastTapMs = -Infinity;
  private lastRightClickMs = -Infinity;

  private app = { process: "", since: 0, nagged: false };
  private away = false;
  private lastCommentMs = -Infinity;
  private cursorTrail: { x: number; time: number }[] = [];
  private lastCursorShakeMs = -Infinity;
  private cursorStillMs = 0;
  private lastCursorMoveMs = 0;
  /** Where the bubble's tail points while the user reads it: it stays right there. */
  private reading: Point | null = null;
  private lastSniffMs = -Infinity;
  private lastPhaseLineMs = -Infinity;

  /** Burg isn't talking to you, and only a burger will fix it. */
  private grudge: Grudge | null = null;
  /** Things lying around that you can pick up, in overlay coordinates. */
  readonly loose = new Container();

  private press: Point | null = null;
  private dragOffset: Point = { x: 0, y: 0 };
  private lastDragX = 0;
  private samples: { x: number; y: number; time: number }[] = [];
  private shakes = { direction: 0, times: [] as number[], said: false };
  private strokes: { direction: number; lastX: number; times: number[] } = { direction: 0, lastX: 0, times: [] };

  private readonly handle: PetHandle;

  constructor(
    stage: Container,
    private readonly screens: ScreenLayout,
    character: Character,
    private readonly options: PetOptions,
  ) {
    this.effects = options.effects;
    this.glass.eventMode = "static";
    this.glass.cursor = "pointer";
    this.glass.visible = false; // Only shown while reminding.
    this.glass.on("pointertap", () => this.options.onDrink());
    this.swallowed.visible = false;
    this.inhaleFx.eventMode = "none";

    this.crashLayer.eventMode = "none";
    this.figure.addChild(this.crashLayer, this.glass);
    this.view.addChild(this.figure, this.menu, this.bubble);
    // The mouth moves when a line really shows up, not when it was queued.
    this.bubble.onShow = (text, ms) => (this.talkMs = Math.min(ms, 400 + text.length * 45));
    this.bubble.onDismiss = () => {
      this.askAgainInMs = DISMISSED_MS;
      this.nextLineMs = Math.max(this.nextLineMs, DISMISSED_MS);
    };
    this.front.eventMode = "none";
    this.effects.front.addChild(this.inhaleFx);
    this.setCharacter(character);
    this.handle = this.createHandle();

    const start = this.screens.randomX(0, EDGE_MARGIN);
    this.view.position.set(start, this.groundY);

    stage.on("globalpointermove", this.onPointerMove);
    stage.on("pointerdown", (event) => {
      // Clicks on the pet itself, its bubble or its menu are theirs.
      if (event.target !== stage || event.button !== 0) return;
      const flyer = this.flyer;
      if (flyer && catches(event.global, flyer)) this.catchInAir(event.global);
    });
    stage.on("pointerup", this.onPointerUp);
    stage.on("pointerupoutside", this.onPointerUp);
  }

  // --- Public API ------------------------------------------------------

  get isDragging(): boolean {
    return this.mode === "dragging";
  }

  /** Whether you're carrying something for it. */
  get isCarrying(): boolean {
    return !!this.grudge?.burger?.held;
  }

  /** Another clickable spot, away from the pet, in overlay coordinates. */
  looseHitbox(): Rect | null {
    return this.grudge?.hitbox() ?? null;
  }

  /** Whether the pet is busy with the cursor and wants frequent updates. */
  get isGrabbing(): boolean {
    return this.belly !== "empty";
  }

  /** Whether something follows the cursor's every move (a hat on it...). */
  get isChasing(): boolean {
    return this.clockMs < this.chasingUntilMs;
  }

  /** Whether a stone is flying at the cursor (so it has to be tracked closely). */
  get isAiming(): boolean {
    return this.stone !== null;
  }

  /** Whether the cursor is in the pet's belly (and so should be hidden). */
  get hasCursorInside(): boolean {
    return !this.pretending && (this.belly === "full" || this.belly === "heavy");
  }

  /**
   * How many frames per second the pet needs right now: smooth while it
   * walks, hops, flies, is dragged, eats the cursor or plays an animation, gentler while
   * it just stands around, and next to nothing while it's away. Drawing a
   * see-through window the size of the desktop isn't free.
   */
  get frameRate(): number {
    if (this.presence === "gone" || this.offScreen) return 4;
    if (
      this.presence !== "here" ||
      (this.activity && !this.watching && !this.grudge?.sulking) ||
      this.grudge?.burger?.moving ||
      this.belly !== "empty" ||
      this.mode !== "idle" ||
      this.hopMs > 0 ||
      this.menu.isOpen
    ) {
      return 60;
    }
    return this.asleep ? 15 : 30; // Films included: they can go on for hours.
  }

  /** Out getting water or on a stroll. Up on the ceiling, it's in plain sight. */
  private get offScreen(): boolean {
    return this.fetch?.phase === "away" && this.mode !== "ceiling";
  }

  /** Asleep, or somewhere you can't see it: it isn't watching the cursor. */
  get isResting(): boolean {
    return this.frameRate <= 15;
  }

  /** Away while reminders are paused: nothing to see or click. */
  get isGone(): boolean {
    return this.presence === "gone";
  }

  /** The pet's clickable area (body, glass and any open question), in overlay coordinates. */
  hitbox(): Rect | null {
    if (this.presence === "gone" || this.offScreen) return null;
    const figure = this.figure.getBounds();
    const areas: Rect[] = [figure];
    if (this.menu.isOpen) areas.push(this.menu.getBounds());
    else if (this.bubble.clickable) areas.push(this.bubble.getBounds());
    const flyer = this.flyer;
    if (flyer) areas.push(catchArea(flyer));
    const x = Math.min(...areas.map((area) => area.x));
    const y = Math.min(...areas.map((area) => area.y));
    return {
      x,
      y,
      width: Math.max(...areas.map((area) => area.x + area.width)) - x,
      height: Math.max(...areas.map((area) => area.y + area.height)) - y,
    };
  }

  /** Thrown and still moving, so it can be caught; null otherwise. */
  private get flyer(): Flyer | null {
    const inAir = (this.mode === "flying" && !this.grounded) || this.mode === "gliding";
    if (!inAir || this.belly !== "empty" || this.presence !== "here") return null;
    // It spins around its feet: the middle of its body swings along.
    const middle = this.height / 2;
    const tilt = this.body.rotation;
    return {
      x: this.view.x + Math.sin(tilt) * middle,
      y: this.view.y - Math.cos(tilt) * middle,
      vx: this.vx,
      vy: this.vy,
      reach: Math.max(middle, this.halfWidth),
    };
  }

  /** Where to put something next to it, or null while it can't be seen. */
  get spot(): { x: number; y: number; half: number; left: number; right: number } | null {
    if (this.presence !== "here" || this.offScreen) return null;
    const area = this.screens.areaAt(this.view.x);
    const half = this.halfWidth + (this.seat > 0 ? 24 : 0);
    return {
      x: this.view.x,
      y: Math.max(area.y + 60, this.view.y - this.height * 0.45),
      half,
      left: area.x,
      right: area.x + area.width,
    };
  }

  mouth(): Point {
    const { x, y } = this.body.toGlobal(this.character.mouth);
    return { x, y };
  }

  /** Whether the pet seals the cursor away with magic instead of eating it. */
  private get binds(): boolean {
    return this.character.inhale === "bind" && !!this.character.wand;
  }

  /** Lumi's way of holding the cursor, while she's the one doing it. */
  private get sealed(): Seal | null {
    return this.character.id === "elf" ? this.seal : null;
  }

  /** Where a caught cursor is held: in the mouth, or at the staff's tip. */
  grip(): Point {
    if (!this.binds) return this.mouth();
    const { x, y } = this.body.toGlobal(this.character.wand!);
    return { x, y };
  }

  /** @param redraw Even if it's the same pet: its picture may have changed. */
  setCharacter(character: Character, redraw = false): void {
    if (character === this.chosen && !redraw) return;
    // Whatever the last pet was saying, or about to do, leaves with it.
    if (this.chosen && character.id !== this.chosen.id) {
      this.hush();
      this.makeUp();
      this.pendingSpecialMs = this.pendingDanceMs = this.pendingFinaleMs = 0;
    }
    this.chosen = character;
    this.shifted = false;
    this.shiftInMs = SLIME_MS;
    this.dropStone();
    this.cancelActivity();
    // The menu lists the old pet's moves, and magic brakes belong to pets that levitate.
    this.menu.close();
    this.brake = null;
    if (this.mode === "gliding") this.enterIdle();
    // Only a weightless pet stays up there.
    if (!character.traits.floats && this.float.isUp) {
      this.float.reset();
      if (this.mode === "idle") this.launch(0, 0);
    }
    this.embody(character);

    // A rock left mid-walk just stops.
    if (!character.traits.walks && this.mode === "walking") this.enterIdle();
    if (this.fetch && (this.travel || !character.traits.walks)) this.finishFetch(false);
    if (redraw) this.applyGrowth(true); // A new pet's level comes with setLevel.
    this.wake(); // The last pet's nap isn't this one's.
    this.layout();
  }

  /** Swaps the body and the face for those of `character`. */
  private embody(character: Character): void {
    this.wake(); // A nap's bubble and cap go with the body they were put on.
    const previous = this.body;
    this.character = character;
    this.clearing = null; // Its jelly goes away with the old body.
    // The swallowed cursor is kept across characters: take it out first, or
    // destroying the old body would destroy it too and the new pet would
    // never render (adding a destroyed child throws).
    if (previous) {
      previous.removeChild(this.swallowed);
      previous.destroy({ children: true });
    }
    this.body = bodyOf(character);
    this.face = faceOf(character);
    this.back = wearBack(character, this.accessories, this.body.getLocalBounds().width);
    this.outfit = dressUp(character, this.accessories);
    character.dress?.(this.body, this.accessories);
    this.body.addChildAt(this.back, 0);
    this.body.addChild(this.face, this.outfit, this.swallowed);
    const held = character.inhale === "bind" && character.wand ? character.wand : character.belly;
    this.swallowed.position.set(held.x, held.y);
    this.cushion.destroy();
    this.makeSeat();
    this.figure.addChildAt(this.body, 1);
    this.resize();

    this.body.eventMode = "static";
    // A swallowed cursor stays hidden in the new pet, and a drag keeps its closed hand.
    this.body.cursor =
      this.belly === "full" || this.belly === "heavy" ? "none" : this.mode === "dragging" ? "grabbing" : "grab";
    this.body.on("pointerdown", this.onPointerDown);
    this.body.on("pointermove", this.onStroke);
    this.body.on("pointerover", () => {
      if (this.character.id === "ghost" && !this.press) this.phaseThrough();
    });
    this.body.on("rightclick", this.onRightClick);
  }

  /** Takes its other shape, or goes back to its own. */
  private shift(shifted: boolean): void {
    this.shifted = shifted;
    this.shiftInMs = shifted ? PERSON_MS : SLIME_MS;
    this.embody(shifted ? { ...this.chosen, ...this.chosen.form } : this.chosen);
    this.layout();
  }

  /** Hits a wall in one shape and bounces off it already turning into the other. */
  private shiftOnWall(side: -1 | 1, speed: number): void {
    const goo = this.chosen.traits.goo ?? this.chosen.color;
    const person = !this.shifted;
    this.impact(side, 0, speed);
    // A slime makes its own splash.
    if (!person) this.effects.wallSplash(this.contactPoint(side, 0), side, goo, this.height * 0.6);
    this.shift(person);
    this.clearing = pourInto(this.body, person);
    this.effects.splash({ x: this.view.x, y: this.view.y - this.height / 2 }, -side * 0.3, -0.6, goo, 14, 1.4);

    // A soft arc back into the room, upright.
    const span = this.screens.span;
    this.view.x = clamp(this.view.x, span.left + this.halfWidth, span.right - this.halfWidth);
    this.vx = -side * clamp(speed * 0.25, 0.16, 0.42);
    this.vy = Math.min(0, this.vy * 0.3) - 0.3;
    this.spin = 0;
    this.body.rotation = 0;
    this.squash.ms = 0;
    this.jiggle = 0.14;

    sounds.play(person ? "sparkle" : "splash");
    if (person) this.react({ eyes: "sparkle", mouth: "laugh", brows: "raised" }, 1500);
    else this.react({ eyes: "happy", mouth: "grin", brows: "none" }, 1200);
    // Instead of what it says about any other wall.
    if (!this.bubble.hasChoices) this.bubble.clear();
    this.say(pick(person ? SHIFT_LINES.thrown : SHIFT_LINES.splashed), 2600);
  }

  /** Back to its own shape at once: a person can't splat, split or bounce like a slime. */
  private collapse(): void {
    if (!this.shifted) return;
    this.shift(false);
    this.jiggle = 0.2;
    const middle = { x: this.view.x, y: this.view.y - this.height / 2 };
    this.effects.splash(middle, 0, -0.6, this.character.color, 14, 1.4);
  }

  /** Straight into the shape that a hobby or a gesture belongs to. */
  private takeShape(other: boolean): void {
    if (this.chosen.form && other !== this.shifted) this.shift(other);
  }

  /** Changes shape with the whole show: two bounces one way, a jump the other. */
  private changeShape(): void {
    this.wake();
    this.cancelActivity();
    this.enterIdle();
    const shifter = { pet: this.handle, layer: this.crashLayer, become: (to: boolean) => this.shift(to) };
    this.activity = this.shifted ? becomeSlime(shifter) : becomePerson(shifter);
  }

  setAccessories(accessories: Accessories): void {
    this.accessories = accessories;
    this.outfit.destroy({ children: true });
    this.back.destroy({ children: true });
    this.back = wearBack(this.character, accessories, (this.halfWidth * 2) / this.figure.scale.x);
    this.body.addChildAt(this.back, 0);
    this.outfit = dressUp(this.character, accessories);
    this.character.dress?.(this.body, accessories);
    this.body.addChildAt(this.outfit, this.body.getChildIndex(this.face) + 1);
    this.showHats();
  }

  /** Any hat it wears comes off while a nightcap is on. */
  private showHats(): void {
    const capped = this.nap?.gear.capped ?? false;
    for (const hat of this.outfit.getChildrenByLabel("hat")) hat.visible = !capped;
  }

  setScale(scale: number): void {
    this.userScale = clamp(scale, 0.5, 2);
    this.resize();
    this.layout();
  }

  /** The size the user picked, times the pet's own. */
  private resize(): void {
    this.figure.scale.set(this.userScale * (this.character.size ?? 1));
  }

  setSpeechBubbles(enabled: boolean): void {
    this.speech = enabled;
    if (!enabled) this.bubble.clear();
  }

  setCurious(enabled: boolean): void {
    this.curious = enabled;
  }

  /** How often hobbies happen: 0 never, 1 sometimes, 2 often. */
  setHobbies(level: number): void {
    if (level === this.hobbyLevel) return;
    this.hobbyLevel = level;
    this.hobbyPlan.retarget();
    this.subPlan.retarget();
  }

  /** Whether the pet may use its ultimate on its own, now and then. */
  setSurpriseUltimate(enabled: boolean): void {
    this.surpriseUltimate = enabled;
  }

  /** How much the user drinks per reminder, for the pet to ask for. */
  setServing(ml: number): void {
    this.servingMl = ml;
  }

  /** Chill, normal or chaotic: how much it bothers you between reminders. */
  setPersonality(personality: Personality): void {
    const temper = TEMPERS[personality] ?? TEMPERS.normal;
    if (temper === this.temper) return;
    this.temper = temper;
    this.chatterInMs = Math.min(this.chatterInMs, randomBetween(...CHATTER_MINUTES) * 60_000 * temper.pace);
  }

  /** The user's name from their profile, to greet them with. */
  setUserName(name: string): void {
    this.userName = name.trim();
  }

  /**
   * Pausing reminders sends the pet away, with its own exit animation, and
   * resuming brings it back. `quietly` skips the show (e.g. at startup).
   */
  setPaused(paused: boolean, quietly = false): void {
    if (paused === this.paused) return;
    this.paused = paused;
    if (paused) this.leave(quietly);
    else this.arrive(quietly);
  }

  /**
   * Brings up one of the user's own reminders. The pet holds on to it, and
   * asks again whenever its bubble is free (or on the card in the corner,
   * with bubbles off), until it's done or snoozed.
   * False if it can't take one right now.
   */
  remind(reminder: CustomReminder, onDone: () => void, onSnooze: () => void): boolean {
    if (this.presence !== "here" || (this.task && this.task.reminder.id !== reminder.id)) return false;
    this.task = { reminder, onDone, onSnooze };
    this.wake();
    this.cancelActivity();
    if (this.mode === "flying" || this.mode === "splat") this.landNow();
    if (this.mode === "gliding") this.hangHere();
    this.hop();
    this.effects.emote(this.headTop(), reminder.emoji || "⏰");
    sounds.play("remind");
    this.react({ eyes: "wide", mouth: "smile", brows: "raised", blush: true }, 2000);
    this.askForTask();
    return true;
  }

  /** Which of the user's reminders the pet is holding, if any. */
  get heldReminder(): string | null {
    return this.task?.reminder.id ?? null;
  }

  /** Drops the reminder it holds (deleted or turned off meanwhile). */
  dropReminder(): void {
    this.bubble.drop("task");
    if (this.bubble.tag === "task") this.bubble.hide();
    this.task = null;
    this.setTaskMood("calm");
  }

  /** How far the pet goes over the reminder it holds, as the core escalates it. */
  setTaskMood(mood: Mood): void {
    const before = this.taskMood;
    this.taskMood = this.task ? mood : "calm";
    this.restyle();
    // Worse than before: say so, with the reminder still on the buttons.
    if (MOODS.indexOf(this.taskMood) > MOODS.indexOf(before) && this.taskMood !== "reminding" && this.task) {
      if (this.bubble.tag === "task") this.bubble.hide();
      this.react(this.style.expression, 1500);
      this.effects.emote(this.headTop(), this.task.reminder.emoji || "⏰");
    }
  }

  /** The look and pace of whichever reminder has gone further, water or the user's own. */
  private restyle(): void {
    const water = MOOD_STYLES[this.mood];
    this.style =
      this.task && MOODS.indexOf(this.taskMood) > MOODS.indexOf(this.mood)
        ? { ...MOOD_STYLES[this.taskMood], showGlass: water.showGlass, lines: [] }
        : water;
  }

  /** Giving the cursor back: off to drink, or to do the user's own reminder. */
  private letGoLine(): string {
    const forTask = this.task && MOODS.indexOf(this.taskMood) > MOODS.indexOf(this.mood);
    return forTask ? pick(TASK_LET_GO) : this.line("letGo");
  }

  /** Nothing to remind the user of: free for hobbies, chatter and naps. */
  private get settled(): boolean {
    return this.mood === "calm" && !this.task;
  }

  /** Puts the held reminder in the bubble, whenever the bubble is free. */
  private askForTask(): void {
    const task = this.task;
    if (
      !task ||
      this.presence !== "here" ||
      !this.speech ||
      this.bubble.hasChoices ||
      this.menu.isOpen ||
      this.belly !== "empty" ||
      this.mode === "fetching" ||
      this.mode === "ceiling" ||
      this.activity ||
      this.askAgainInMs > 0
    ) {
      // A reminder goes before the question about the ultimate, which is then off for today.
      if (task) this.dropOffer();
      return;
    }
    const { reminder } = task;
    const name = this.userName ? `${this.userName}! ` : "";
    const nag = TASK_NAGS[this.taskMood];
    const text = `${reminder.emoji} ${nag ? "" : name}${tr(reminder.text)}`;
    this.bubble.ask(
      nag ? `${tr(pick(nag))}\n${text}` : text,
      [
        {
          label: "✓ Done",
          kind: "yes",
          onPick: () => this.answerTask(true),
        },
        {
          label: "⏰ 10 min",
          kind: "no",
          onPick: () => this.answerTask(false),
        },
      ],
      Infinity,
      "task",
    );
    this.nextLineMs = 20_000;
  }

  /** The held reminder was done, or put off. */
  private answerTask(done: boolean): void {
    const task = this.task;
    if (!task) return;
    this.task = null;
    this.askAgainInMs = 3000;
    this.setTaskMood("calm");
    if (done) {
      task.onDone();
      this.react({ eyes: "star", mouth: "laugh", brows: "none" }, 1800);
      this.effects.sparkles(this.headTop(), 10, 20, [0xffd166, 0x3ee08f, 0xffffff]);
      this.say(this.turn(DONE_REPLIES), 2200);
    } else {
      task.onSnooze();
      this.react({ eyes: "half", mouth: "pout", brows: "worried" }, 1500);
      this.say(this.turn(SNOOZE_REPLIES), 2200);
    }
  }

  /** The water reminder was answered: a glass, or later. */
  private answerWater(drank: boolean): void {
    // Answering closes the question before the core has calmed the pet down:
    // don't pop it right back up in between.
    this.askAgainInMs = 3000;
    if (drank) {
      this.options.onDrink();
      return;
    }
    this.options.onPostpone?.();
    this.react({ eyes: "half", mouth: "pout", brows: "worried" }, 1500);
  }

  /**
   * With speech bubbles off, what the card in the corner asks instead: water
   * first, then the user's own reminder. Null for nothing.
   */
  get cardQuestion(): CardQuestion | null {
    if (this.speech || this.presence !== "here" || this.askAgainInMs > 0) return null;
    const pet = this.chosen.id;
    if (this.mood !== "calm") {
      return {
        reminder: null,
        pet,
        minutes: this.postponeMinutes,
        onYes: () => this.answerWater(true),
        onLater: () => this.answerWater(false),
      };
    }
    if (!this.task) return null;
    return {
      reminder: this.task.reminder,
      pet,
      minutes: 10,
      onYes: () => this.answerTask(true),
      onLater: () => this.answerTask(false),
    };
  }

  /**
   * The pet's own level, from the time it has spent with you. Going up
   * celebrates, and reaching a new move says so.
   */
  setLevel(level: number, quietly = false): void {
    const previous = this.level;
    this.level = level;
    const celebrates = !quietly && level > previous && this.presence === "here";
    this.applyGrowth(!celebrates);
    if (level >= MAX_PET_LEVEL !== previous >= MAX_PET_LEVEL) this.makeSeat();
    if (!celebrates) return;
    this.wake();
    this.hop();
    levelUpBurst(this.handle, level);
    this.persona?.flair.levelUp?.(this.effects, this.headTop());
    sounds.play("levelUp");
    this.react({ eyes: "star", mouth: "laugh", brows: "none" }, 2000);
    const grown = (this.grows && this.character.growth?.line(previous, level)) || null;
    if (grown)
      this.effects.sparkles(
        this.handle.toGlobal({ x: 0, y: -60 }),
        24,
        80 * this.handle.scale,
        [0xffb6c6, 0xeaf5ff, 0xffffff],
      );
    const unlocked = PET_UNLOCKS.find((unlock) => unlock.level > previous && unlock.level <= level);
    if (level >= MAX_PET_LEVEL) {
      this.say(L("I'm a master now! 👑", "Agora eu sou mestre! 👑"), 3000);
      this.pendingFinaleMs = 2500;
    } else if (unlocked) {
      const move = L(`New move: ${unlocked.name}! ✨`, `Golpe novo: ${tr(unlocked.name)}! ✨`);
      this.say(grown ? `${grown} ${move}` : move, grown ? 5000 : 3500);
    } else if (grown) {
      this.say(grown, 3500);
    } else {
      this.say(this.persona ? pick(this.persona.levelUp(level)) : L(`Level ${level}! ✨`, `Nível ${level}! ✨`), 2600);
    }
  }

  /** Shows the body as it is at the pet's level, or as it started if the user prefers it that way. */
  private applyGrowth(instantly: boolean): void {
    this.character.growth?.apply(this.body, this.grows ? this.level : 0, instantly);
  }

  /** Whether it really is at the top level, and not just borrowed by tester mode. */
  setMastered(mastered: boolean): void {
    this.mastered = mastered;
  }

  /** What's in the bag for it to use. */
  setBag(bag: Readonly<Record<BagItem, number>>): void {
    this.bag = bag;
  }

  /**
   * Uses something from the bag. It's only taken out when the pet can really
   * do it, so nothing is wasted.
   */
  async use(item: BagItem): Promise<void> {
    if (this.presence !== "here") return;
    if (!this.settled || this.grudge) return this.unlessBusy(() => {});
    const busy = (): boolean =>
      this.belly !== "empty" ||
      (this.activity !== null && !this.fidgeting && !this.watching) ||
      this.mode === "ceiling";
    const away =
      this.mode === "dragging" || this.mode === "flying" || this.mode === "fetching" || this.mode === "crash";
    if (busy() || away) return this.say("One thing at a time! Ask me again in a second.", 2500);
    // A second click before the core answers would take another one for nothing.
    if (this.takingItem) return;
    this.takingItem = true;
    const taken = await this.options.onUseItem?.(item);
    this.takingItem = false;
    if (!taken) return;
    // What it was saying makes way for the show's own words.
    this.hush();
    if (item === "ultimate") return this.perform("special");
    if (item === "hobby") return this.doTrick();
    this.wake();
    this.cancelActivity();
    this.enterIdle();
    this.activity = grandFirework(this.handle);
    this.record("trick");
  }

  // --- Tester mode -------------------------------------------------------

  /** Counts something in the stats, unless a tester asked for it. */
  private record(kind: Parameters<PetOptions["record"]>[0]): void {
    if (this.clockMs >= this.testUntil) this.options.record(kind);
  }

  /** Plays a move on demand, in any mood, without counting it in the stats. */
  test(move: TestMove): void {
    if (this.presence !== "here" || this.mode === "dragging") return;
    // It really has the cursor: that comes first.
    if (this.belly !== "empty" && !this.pretending) return;
    this.testUntil = this.clockMs + TEST_MS;
    this.stopForTest(move);
    if (typeof move === "string") return this.testMove(move);
    if ("hobby" in move) return this.doTrick(false, move.hobby);
    if ("sub" in move) return this.doSubHobby(move.sub);
    if ("face" in move) return this.react(LAB_FACES[move.face].expression, 3500);
    const own = fidgetCount(this.chosen.act ?? this.chosen.id);
    this.takeShape(move.gesture >= own);
    this.activity = startFidget(this.handle, this.shifted ? move.gesture - own : move.gesture);
    this.fidgeting = this.activity !== null;
  }

  /** Whatever it's in the middle of makes way, so the next thing can be seen right away. */
  private stopForTest(next: TestMove): void {
    this.testSteps = [];
    this.parties = [];
    this.pendingDanceMs = this.pendingSpecialMs = this.pendingFinaleMs = 0;
    this.menu.close();
    this.hush();
    this.dropStone();
    if (this.task?.reminder.id === TEST_REMINDER.id) this.dropReminder();
    // Asking for these again is how they end.
    const again = (next === "work" && this.wantsFocus) || (next === "movie" && (this.watching || this.movieAsked));
    if (!again) {
      // A film it noticed by itself can wait; one it was asked to watch comes back after.
      if (this.watching && !this.movieAsked) this.moviePassed = true;
      this.cancelActivity();
    }
    this.digest();
    this.cancelFetch();
    if (this.crash) this.clearCrash();
    this.dizzyMs = 0;
    if (this.mode === "gliding" || this.mode === "walking") this.enterIdle();
    else if (this.mode !== "idle") this.landNow();
    // Up in the air is where a weightless pet was put: it stays there.
    if (!this.traits.floats) this.float.reset();
    this.view.y = this.groundY;
    this.reaction = null;
    if (next !== "wakeUp") this.wake();
  }

  /** Does `run` in a moment, unless something else is asked for first. */
  private later(inMs: number, run: () => void): void {
    this.testSteps.push({ inMs, run });
  }

  private updateTest(deltaMs: number): void {
    if (this.testSteps.length === 0) return;
    for (const step of this.testSteps) step.inMs -= deltaMs;
    const due = this.testSteps.filter(({ inMs }) => inMs <= 0);
    this.testSteps = this.testSteps.filter(({ inMs }) => inMs > 0);
    for (const { run } of due) run();
  }

  private testMove(move: LabMove): void {
    const head = this.headTop();
    const { left, right } = this.screens.span;
    /** Towards the side with more room, so there's a flight to see. */
    const side = this.view.x - left < right - this.view.x ? 1 : -1;
    const party = (kind: RewardParty["kind"]): void => {
      this.partyInMs = 0;
      this.rewarded([{ kind, drops: 0, text: "" }]);
    };
    /** The whole act with the cursor, only for show: the real one stays free. */
    const eat = (heavy: boolean): void => {
      this.onMischief({ kind: "inhale" });
      this.pretending = true;
      this.later(1500, () => {
        if (this.belly !== "inhaling") return;
        this.onMischief({ kind: "swallow", heavy, count: 1 });
        this.body.cursor = "grab";
      });
      this.later(3400, () => this.pretending && this.onMischief({ kind: "struggle" }));
      this.later(5200, () => this.pretending && this.onMischief({ kind: "spit", dx: side * 160, dy: -60 }));
    };

    switch (move) {
      // Big moves
      case "trick":
        return this.doTrick(false);
      case "special":
      case "dance":
      case "finale":
        return this.perform(move, false);
      case "encore": {
        this.takeShape(false);
        this.enterIdle();
        this.activity = movesOf(this.chosen.id).encore?.(this.handle) ?? null;
        return;
      }
      case "firework":
        this.enterIdle();
        this.activity = grandFirework(this.handle);
        return;
      case "shape":
        if (this.chosen.form) this.changeShape();
        return;

      // Day to day
      case "walk":
        this.targetX = clamp(this.view.x + side * 420, left + EDGE_MARGIN, right - EDGE_MARGIN);
        this.mode = "walking";
        return;
      case "roll":
        this.enterIdle();
        this.activity = rollAlong(this.handle, clamp(this.view.x + side * 560, left, right));
        return;
      case "hop":
        return this.hop();
      case "sit":
        return this.toggleSit();
      case "sleep":
        return this.startNap();
      case "wakeUp":
        if (!this.nap) this.startNap(true);
        return this.poke();
      case "work":
        return this.wantsFocus ? this.stopFocus() : this.startFocus();
      case "movie":
        return this.watching || this.movieAsked ? this.stopWatching() : this.startWatching();

      // With you
      case "pat":
        this.lastPetMs = this.lastPetLineMs = -Infinity;
        return this.petted();
      case "pats":
        this.petStreak = PET_STREAK - 1;
        this.lastPetMs = this.clockMs;
        return this.petted();
      case "cuddle":
        return this.comfort();
      case "poke":
        return this.poke();
      case "talk":
        return this.talk();
      case "chatter": {
        const line = this.lesson() ?? this.line("poke");
        this.react({ eyes: "sparkle", mouth: "smile", brows: "raised" }, 2200);
        return this.say(line, readingMs(line));
      }
      case "question":
        return this.ask(this.question());
      case "offer":
        return this.ask(offerQuestion(this.character.id));
      case "sniff":
        return this.sniff(this.cursor ?? { x: this.view.x + side * 300, y: this.view.y });
      case "cursorShake":
        return this.noticeShaking();
      case "phase":
        this.lastPhaseLineMs = -Infinity;
        return this.phaseThrough();

      // Coming and going
      case "leave":
        this.leave(false);
        this.backInMs = 1200;
        return;
      case "arrive":
        return this.arrive(false);
      case "glass":
      case "wander":
      case "ceiling":
        this.startTrip(move);
        if (this.fetch) this.fetch.quick = true;
        if (move === "glass") this.say(this.line("fetching"), 2000);
        return;

      // Throws and falls
      case "tossUp":
        return this.launch(side * 0.15, -1.9);
      case "bump":
        return this.launch(side * 0.7, -0.9);
      case "wall":
        // From the middle of its way there, already as fast as it gets.
        this.view.y = this.groundY - 160;
        return this.launch(side * 3, -0.35);
      case "brake":
      case "blink":
        this.view.y = this.groundY - 160;
        this.launch(side * 2.4, -0.35);
        this.blinks = move === "blink";
        return;
      case "floor":
        this.takeShape(false);
        this.view.y = Math.max(this.groundY - 500, this.screens.areaAt(this.view.x).y + this.height);
        return this.launch(side * 0.1, 2.2);
      case "wallShape":
        this.view.y = this.groundY - 120;
        this.wallShift = true;
        return this.launch(side * 1.3, -0.5);
      case "float":
        this.view.y = this.groundY - 40;
        return this.glide(side * 0.35, -0.9);
      case "dizzy":
        this.dizzyMs = DIZZY_MS * 1.5;
        return this.say(this.line("dizzy"), 2200);
      case "spill":
        this.dropGlass(side);
        return;

      // Mischief with the cursor
      case "throwStone":
        this.onMischief({ kind: "throw", windup: 700, flight: 500 });
        return this.later(1200, () => this.onMischief({ kind: "nudge", dx: side * 40, dy: 0 }));
      case "nudge":
        return this.onMischief({ kind: "nudge", dx: side * 40, dy: 0 });
      case "swallow":
        return eat(false);
      case "swallowHeavy":
        return eat(true);
      case "letEscape":
        this.onMischief({ kind: "inhale" });
        this.pretending = true;
        return this.later(1500, () => this.pretending && this.onMischief({ kind: "release" }));

      // Water and reminders
      case "drink":
        return this.celebrate(1, Math.max(2, this.dailyGoal));
      case "goal":
        return this.celebrate(this.dailyGoal, this.dailyGoal);
      case "tooMuch":
        return this.caution(
          L(
            "That's a lot of water today! Too much at once can be harmful. Let's slow down 💙",
            "Já é muita água hoje! Demais de uma vez pode fazer mal. Vamos com calma 💙",
          ),
        );
      case "sulk":
        return this.sulk();
      case "grudge":
        this.enterIdle();
        return this.resent();
      case "reminder":
        this.remind(
          TEST_REMINDER,
          () => {},
          () => {},
        );
        return;
      case "welcome":
        this.hop();
        return this.ask(welcomeBack(2 * 3_600_000, this.feelings?.bond ?? "neutral", this.userName));
      case "news":
        return this.announce("Just testing how I give you news! ✨");

      // Celebrations
      case "levelUp":
        this.hop();
        levelUpBurst(this.handle, this.level);
        sounds.play("levelUp");
        return this.react({ eyes: "star", mouth: "laugh", brows: "none" }, 2000);
      case "quest":
      case "weekly":
      case "trophy":
      case "dailies":
      case "weeklies":
        return party(move);
      case "friend":
        this.effects.star(head);
        return this.welcomeFriends([this.chosen.name]);
    }
  }

  /** Drops a glass it was holding just for this, and goes to get another. */
  private dropGlass(side: number): void {
    const at = this.glass.getGlobalPosition();
    const copy = this.glass.snapshot();
    copy.scale.set(this.figure.scale.x);
    this.effects.flyingGlass(copy, at, side * 0.5, -0.4);
    this.effects.splash(at, side * 0.5, -0.4, PALETTE.water, 18);
    this.say(this.line("spill"), 2000);
    this.startTrip("glass");
    this.glassGone = true;
    if (this.fetch) Object.assign(this.fetch, { phase: "sad", ms: 1400 });
    this.react({ eyes: "teary", mouth: "wavy", brows: "worried", tears: true }, 1400);
  }

  private leave(quietly: boolean): void {
    this.backInMs = 0;
    this.testSteps = [];
    this.press = null;
    this.bubble.clear();
    this.menu.close();
    this.cancelActivity();
    this.digest();
    this.cancelFetch();
    if (this.mode !== "idle") this.landNow();
    if (quietly) {
      this.presence = "gone";
      this.view.visible = false;
      return;
    }
    this.wake();
    this.presence = "leaving";
    this.dropStone();
    this.activity = vanish(this.handle);
  }

  private arrive(quietly: boolean): void {
    // Stop a goodbye that is still playing first: finishing it marks the pet
    // as gone and hides it, which used to leave it invisible after a quick
    // pause and resume.
    this.cancelActivity();
    this.presence = "gone";
    this.view.visible = true;
    this.view.alpha = 1;
    Object.assign(this.pose, NEUTRAL_POSE);
    if (!this.screens.span || this.view.x < this.screens.span.left || this.view.x > this.screens.span.right) {
      this.view.x = this.screens.randomX(0, EDGE_MARGIN);
    }
    this.view.y = this.groundY;
    if (quietly) {
      this.presence = "here";
      return;
    }
    this.presence = "arriving";
    this.wake();
    this.activity = appear(this.handle);
  }

  setMood(mood: Mood): void {
    if (mood === this.mood) return;
    this.mood = mood;
    this.restyle();
    // Speak up right away, or as soon as it's back (a reminder that comes
    // while it's arriving still gets said).
    this.nextLineMs = 0;
    if (this.presence !== "here") return;
    this.wake();
    if (mood === "reminding") sounds.play("remind");
    if (mood === "calm") {
      // Only its own question: one of the user's reminders may be up by now.
      this.bubble.drop("water");
      if (this.bubble.tag === "water") this.bubble.hide();
      this.digest();
      this.callOffFetch();
    } else {
      this.cancelActivity();
      if (mood === "reminding") this.goForGlass();
    }
  }

  /**
   * Time to drink: the pet leaves the screen to get a glass of water, its own
   * way (see trips.ts) or on foot, and comes back with it. Already out on a
   * wander, it just brings one back.
   */
  private goForGlass(): void {
    if (this.belly !== "empty") return;
    if (this.mode === "ceiling") this.leaveCeiling(false);
    if (this.fetch) {
      this.fetch.kind = "glass";
      if (this.fetch.phase === "away") this.fetch.ms = Math.min(this.fetch.ms, 1500);
    } else if (this.mode === "idle" || this.mode === "walking") {
      this.startTrip("glass");
      this.say(this.line("fetching"), 2000);
    } else {
      return;
    }
    this.glassGone = true;
  }

  /** Leaves the screen by the nearest side, for `kind`. */
  private startTrip(kind: "glass" | "wander" | "ceiling"): void {
    const span = this.screens.span;
    const side = this.view.x - span.left < span.right - this.view.x ? -1 : 1;
    this.mode = "fetching";
    this.fetch = { phase: "leaving", ms: 0, side, back: Math.random() < 0.5 ? -side : side, kind, home: this.home() };
  }

  /** Where to come back to: right here, a little away from the edges. */
  private home(): number {
    const { left, right } = this.screens.span;
    return clamp(this.view.x, left + EDGE_MARGIN, right - EDGE_MARGIN);
  }

  /** The pet's own way to the water, if it's going there and doesn't walk. */
  private get trip(): Trip | undefined {
    return this.fetch?.kind === "glass" ? TRIPS[this.character.id] : undefined;
  }

  /** Plays a travelling animation; true once it's over. */
  private travels(start: () => Activity, deltaMs: number): boolean {
    this.travel ??= start();
    if (this.travel.update(deltaMs)) return false;
    this.endTravel();
    return true;
  }

  private endTravel(): void {
    if (!this.travel) return;
    this.travel.cancel();
    this.travel = null;
    Object.assign(this.pose, NEUTRAL_POSE);
  }

  /**
   * The water reminder stays up until it's answered: drink, or postpone it
   * (the user picks for how long in Reminders).
   */
  private askForWater(): void {
    if (this.mood !== "calm") this.dropOffer();
    if (
      this.mood === "calm" ||
      this.presence !== "here" ||
      !this.speech ||
      this.bubble.hasChoices ||
      this.menu.isOpen ||
      this.belly !== "empty" ||
      this.mode === "fetching" ||
      this.mode === "ceiling" ||
      this.activity ||
      this.askAgainInMs > 0
    ) {
      return;
    }
    const minutes = this.postponeMinutes;
    this.bubble.ask(
      this.moodLine(),
      [
        {
          label: "✓ I drank",
          kind: "yes",
          onPick: () => this.answerWater(true),
        },
        {
          label: `⏰ ${minutes} min`,
          kind: "no",
          onPick: () => this.answerWater(false),
        },
      ],
      Infinity,
      "water",
    );
  }

  /** Settings that shape how the pet talks and roams. */
  setPrefs(prefs: {
    messageSeconds?: number;
    postponeMinutes?: number;
    wanders?: boolean;
    grows?: boolean;
    throne?: boolean;
  }): void {
    this.messageMs = prefs.messageSeconds ? prefs.messageSeconds * 1000 : null;
    this.postponeMinutes = prefs.postponeMinutes || 10;
    this.wanders = prefs.wanders ?? true;
    const grows = prefs.grows ?? true;
    if (grows !== this.grows) {
      this.grows = grows;
      this.applyGrowth(false);
    }
    const throne = prefs.throne ?? true;
    if (throne !== this.likesThrone) {
      this.likesThrone = throne;
      this.makeSeat();
    }
    if (!this.wanders && this.fetch && this.fetch.kind !== "glass") this.cancelFetch();
  }

  /**
   * The user is typing (`keys` presses since the last check) in `field`, the
   * window in front: the pet gets out of its way for a while.
   */
  onTyping(keys: number, field: Rect | null): void {
    if (keys <= 0) return;
    this.typingMs = 4000;
    this.typingField = field;
  }

  /**
   * Walks out of the window being typed in, if it's standing over it. Only
   * within its monitor: with the window maximized there's nowhere to go, and
   * moving to another screen looked like the pet had vanished.
   */
  private stepAside(): boolean {
    if (!this.traits.walks) return false;
    const box = this.figure.getBounds();
    const area = this.screens.areaAt(this.view.x);
    const target =
      this.typingField &&
      escapeX({ x: box.x, y: box.y, width: box.width, height: box.height }, this.typingField, this.view.x, {
        left: area.x + EDGE_MARGIN,
        right: area.x + area.width - EDGE_MARGIN,
      });
    if (target === null || target === undefined) return false;
    this.targetX = target;
    this.mode = "walking";
    return true;
  }

  lookAt(cursor: Point): void {
    const previous = this.cursor;
    this.cursor = cursor;
    if (!previous || Math.hypot(cursor.x - previous.x, cursor.y - previous.y) > 2) this.lastCursorMoveMs = this.clockMs;
    this.watchCursor(previous, cursor);
  }

  /** The core reported what the user is doing (foreground app, idle time). */
  /** Whether the pet is typing along and wants to hear about key presses. */
  get wantsKeys(): boolean {
    return this.focusing && this.activity !== null;
  }

  /** Key presses since the last report, only while typing along. */
  onKeys(count: number): void {
    if (this.wantsKeys) this.keyTaps += count;
  }

  /** Pulls up a chair and a laptop and types along with the user. */
  startFocus(): void {
    const wasAsleep = this.asleep;
    this.asleep = false; // the clacking wakes it up
    if (!this.canChat()) {
      this.asleep = wasAsleep;
      return;
    }
    this.wake();
    this.cancelActivity();
    this.enterIdle();
    this.activity = focusMode(this.handle);
    this.focusing = true;
    this.wantsFocus = true;
    this.movieAsked = false;
  }

  /** Ends a work session asked for from the menu. */
  stopFocus(): void {
    if (!this.wantsFocus && !this.focusing) return;
    this.wantsFocus = false;
    if (this.focusing) this.cancelActivity();
    this.react({ eyes: "happy", mouth: "smile", brows: "none" }, 1000);
    this.say("Good work today.", 2000);
  }

  /** Sits down with popcorn once something has been playing for a while, until it stops. */
  private updateMovie({ process, title, idleMs }: UserActivity): boolean {
    const noticed = !this.wantsFocus && this.curious && idleMs < MOVIE_IDLE_MS && isWatching(process, title);
    const on = this.movieAsked || noticed;
    if (!on) {
      this.movieSince = null;
      this.moviePassed = false;
      if (this.watching) {
        this.cancelActivity();
        this.react({ eyes: "happy", mouth: "smile", brows: "none" }, 1500);
        this.say(pick(this.fresh(MOVIE_BYE)), 3000);
      }
      return false;
    }
    this.movieSince ??= this.clockMs;
    if (
      !this.watching &&
      !this.moviePassed &&
      !this.paused &&
      this.mode === "idle" &&
      (this.movieAsked || this.clockMs - this.movieSince > SETTLE_MS) &&
      this.canChat(true) &&
      !this.bubble.busy
    ) {
      this.wake();
      this.cancelActivity();
      this.sitDownToWatch(this.movieAsked);
    }
    return this.watching;
  }

  private sitDownToWatch(quiet = false): void {
    this.enterIdle();
    this.activity = movieNight(this.handle, (lines) => this.fresh(lines), quiet);
    this.watching = true;
  }

  /** "Watch with me": sits down right away, whatever is on. */
  private startWatching(): void {
    this.movieAsked = true;
    this.moviePassed = false;
    this.wantsFocus = false;
    this.cancelActivity();
    this.sitDownToWatch();
  }

  /** Work or a film you asked for lasts until you call it off: after anything else, it goes back to it. */
  private resumeModes(): void {
    if ((!this.wantsFocus && !this.movieAsked) || this.focusing || this.watching) return;
    if (this.mode === "walking") this.enterIdle();
    if (!this.canChat(true) || this.mode !== "idle" || this.nap || this.stone || this.float.isUp) return;
    if (this.dizzyMs > 0 || this.paused || this.spillPending || this.testSteps.length > 0) return;
    this.wake();
    this.cancelActivity();
    if (!this.wantsFocus) return this.sitDownToWatch(true);
    this.activity = focusMode(this.handle, { quiet: true });
    this.focusing = true;
  }

  onActivity(activity: UserActivity): void {
    this.untouchedMs = activity.idleMs;
    // Watching something together: a still mouse doesn't mean nobody's there.
    if (this.updateMovie(activity)) {
      this.away = false;
      this.app = { process: activity.process, since: this.clockMs, nagged: true };
      return;
    }
    // Away and back.
    if (activity.idleMs > AWAY_AFTER_MS) {
      if (!this.away) this.awaySince = Date.now() - activity.idleMs;
      this.away = true;
    } else if (this.away && activity.idleMs < 3000) {
      this.away = false;
      // Not over a nap: welcomes can wait for it to wake up by itself.
      if (this.settled && this.belly === "empty" && !this.paused && !this.nap) {
        this.wake();
        const bond = this.feelings?.bond ?? "neutral";
        if (bond !== "hurt" && bond !== "wary") this.hop();
        if (bond === "devoted") for (let i = 0; i < 4; i++) this.effects.heart(this.headTop());
        this.ask(welcomeBack(Date.now() - this.awaySince, bond, this.userName));
      }
    }

    if (activity.process !== this.app.process) {
      this.app = { process: activity.process, since: this.clockMs, nagged: false };
      if (activity.process) this.onAppSwitched(activity.process, activity.title);
    } else if (
      !this.app.nagged &&
      this.app.process &&
      this.clockMs - this.app.since > LONG_FOCUS_MS &&
      this.canChat()
    ) {
      this.app.nagged = true;
      this.react({ eyes: "wide", mouth: "o", brows: "raised" }, 2000);
      this.say(
        L(
          `You've been in ${appName(this.app.process)} for almost an hour! Stretch and sip? 🙆💧`,
          `Você está no ${appName(this.app.process)} há quase uma hora! Que tal alongar e dar um gole? 🙆💧`,
        ),
        5000,
      );
    }
  }

  /** The core announced something it is doing to the cursor. */
  onMischief(mischief: Mischief): void {
    if (this.presence !== "here") return;
    switch (mischief.kind) {
      case "throw":
        this.throwStone(mischief.windup, mischief.flight);
        break;
      case "nudge":
        if (this.stone) {
          this.stone.hit(mischief.dx, mischief.dy);
          this.react({ eyes: "wink", mouth: "grin", brows: "sly" }, 1200);
          const words = this.character.id === "rock" ? pick(STONE_HITS) : this.line("nudge");
          this.say(this.stone.quip ?? words, 2200);
          this.stone = null;
          break;
        }
        this.leanKick = Math.sign(mischief.dx) * 0.35;
        this.react({ eyes: "wink", mouth: "grin", brows: "sly" }, 500);
        if (Math.random() < 0.4) this.say(this.line("nudge"), 1500);
        break;
      case "inhale":
        this.cancelActivity();
        this.menu.close();
        if (this.mode === "fetching") this.finishFetch(true);
        if (this.mode === "dragging") {
          // Let go of a pet being dragged, or the drag and the inhale fight over it.
          this.press = null;
          this.body.rotation = 0;
          if (this.traits.floats) this.glide(0, 0);
          else this.launch(0, 0);
        }
        if (this.mode === "flying" || this.mode === "splat") this.landNow();
        this.belly = "inhaling";
        if (this.character.id === "elf") this.seal = nextSeal(this.seal ?? undefined);
        sounds.play("whoosh");
        this.wake();
        this.say(this.line("inhale"), 1500);
        break;
      case "swallow":
        this.belly = mischief.heavy ? "heavy" : "full";
        this.swallowed.visible = true;
        // The real cursor sits in the mouth: hide it, so it looks swallowed.
        this.body.cursor = "none";
        sounds.play("chomp");
        this.squashNow("y", 1);
        if (!this.traits.floats) this.float.reset();
        this.mode = mischief.heavy ? "idle" : "carried";
        this.say(mischief.heavy ? this.line("heavy") : this.line("swallow"), 3000);
        break;
      case "carry":
        this.carryTo(mischief);
        break;
      case "struggle":
        this.wobbleMs = 500;
        this.react(
          this.binds
            ? { eyes: "half", mouth: "flat", brows: "focused" }
            : { eyes: "squeeze", mouth: "frown", brows: "angry", puffed: true, sweat: true },
          600,
        );
        if (Math.random() < 0.5) this.say(this.line("struggle"), 1200);
        break;
      case "spit":
        if (this.binds) {
          // Whatever held it gives way, and the cursor is free.
          const held = this.grip();
          if (this.sealed) this.sealed.burst(this.effects, { x: held.x + 4, y: held.y + 7 });
          else this.effects.sparkles(held, 10, 26);
          sounds.play("sparkle");
        } else {
          this.effects.spit(this.mouth(), mischief.dx, mischief.dy);
          sounds.play("spit");
          this.effects.burp(this.mouth());
        }
        this.react({ eyes: "normal", mouth: "shout", brows: "angry" }, 900);
        this.say(this.askedForCursor ? this.letGoLine() : this.line("spit"), this.askedForCursor ? 3500 : 2000);
        this.askedForCursor = false;
        this.digest();
        break;
      case "release":
        if (this.belly === "inhaling") this.say(this.line("release"), 2000);
        this.digest();
        break;
    }
  }

  /** Calls off a throw: what it threw just falls. */
  private dropStone(): void {
    this.stone?.drop();
    this.stone = null;
  }

  /** Winds up and throws something at the cursor; the core pushes it on impact. */
  private throwStone(windup: number, flight: number): void {
    if (this.mode === "fetching" || this.mode === "ceiling") return; // Not around to throw anything.
    // Sitting at work or at a film, it throws from its seat.
    if (!this.focusing && !this.watching) this.cancelActivity();
    this.wake();
    this.dropStone();
    const scale = this.figure.scale.y;
    this.react({ eyes: "half", mouth: "smirk", brows: "focused" }, windup + flight);
    // No stones for Lumi: she has spells for this.
    if (this.character.id === "elf") {
      this.stone = new SpellThrow(
        this.effects,
        scale,
        windup,
        flight,
        () => this.grip(),
        () => this.cursor,
      );
      return;
    }
    this.stone = new StoneThrow(
      this.effects,
      this.character.id,
      scale,
      windup,
      flight,
      () => {
        const side = this.cursor && this.cursor.x < this.view.x ? -1 : 1;
        return { x: this.view.x + side * 66 * scale, y: this.view.y - 58 * scale };
      },
      () => this.cursor,
    );
  }

  /** Reaction to the user confirming they drank water. */
  celebrate(today: number, goal: number): void {
    this.sipMs = SIP_MS;
    this.dropStone();
    this.wake();
    this.digest();
    this.callOffFetch();
    this.hop();
    sounds.play("gulp");
    this.react({ eyes: "star", mouth: "laugh", brows: "none" }, 2500);
    this.effects.confetti(this.headTop());
    const own = this.persona && Math.random() < OWN_VOICE ? this.persona : undefined;
    if (today === goal) {
      const head = this.headTop();
      this.effects.confetti(head, 40);
      this.effects.firework({ x: head.x - 40, y: head.y + 10 }, 140);
      this.effects.firework({ x: head.x + 40, y: head.y + 10 }, 170);
      this.persona?.flair.goal?.(this.effects, head);
      if (hasUnlocked(this.level, "dance")) this.pendingDanceMs = 1500;
      this.say(
        own
          ? pick(own.goal(today, goal))
          : L(`Daily goal reached! ${today}/${goal} 🏆`, `Meta do dia batida! ${today}/${goal} 🏆`),
        4000,
      );
    } else {
      this.say(this.cheer(today, goal), 3000);
    }
  }

  /** Says something important, with a happy hop. */
  /** A gentle warning (too much water today): concerned, not cross. */
  caution(text: string): void {
    this.wake();
    this.react({ eyes: "wide", mouth: "o", brows: "worried", sweat: true }, 2500);
    this.say(text, 6000);
  }

  announce(text: string): void {
    this.wake();
    this.hop();
    this.react({ eyes: "sparkle", mouth: "grin", brows: "none" }, 2000);
    this.say(text, 6000);
  }

  /** New pets were unlocked: a little party for the new friends. */
  welcomeFriends(names: readonly string[]): void {
    if (this.presence !== "here" || names.length === 0) return;
    this.wake();
    this.hop();
    sounds.play("levelUp");
    const head = this.headTop();
    this.effects.confetti(head, 34);
    this.effects.sparkles(head, 12, 34);
    this.effects.ring(head, 0xffd166, 46, 700);
    this.react({ eyes: "star", mouth: "laugh", brows: "none" }, 2500);
    const list = names.join(", ");
    this.say(
      names.length > 1
        ? L(
            `New friends unlocked: ${list}! 🎉\nPick them in the app.`,
            `Novos amigos desbloqueados: ${list}! 🎉\nEscolha no app.`,
          )
        : L(
            `New friend unlocked: ${list}! 🎉\nPick them in the app.`,
            `Novo amigo desbloqueado: ${list}! 🎉\nEscolha no app.`,
          ),
      5000,
    );
  }

  // --- Voice ---------------------------------------------------------------

  /** Lumi and Kaboo's own voice, or undefined for the other pets. */
  private get persona(): Persona | undefined {
    return personaFor(this.character.id);
  }

  /** A line for a shared moment, in a star's own words most of the time. */
  private line(moment: Moment): string {
    const own = [
      ...(this.persona?.lines[moment] ?? []),
      ...(this.voice.moments[moment] ?? []),
      ...(this.reactions?.moments[moment] ?? []),
    ];
    const chance = this.persona || moment === "petted" ? OWN_VOICE : VOICE_CHANCE;
    return this.turn(own.length > 0 && Math.random() < chance ? own : LINES[moment]);
  }

  /** One of these lines, leaving out the ones said lately. */
  private turn(lines: readonly string[]): string {
    const line = pick(this.recentReactions.due(lines));
    this.recentReactions.add(line);
    return line;
  }

  /** What it says for a glass that isn't the last of the day. */
  private cheer(today: number, goal: number): string {
    const persona = this.persona && Math.random() < 0.3 ? this.persona : undefined;
    if (persona) return pick(persona.drank(today, goal));
    const own = this.reactions?.cheers;
    // Once its own have all come up, the shared ones get their turn.
    const chance = own && this.recentReactions.saidAll(own) ? 0.25 : OWN_VOICE;
    if (!own || Math.random() > chance) return drinkCheer(today, goal);
    return `${tr(this.turn(own))} ${today}/${goal}`;
  }

  private get reactions(): Reactions | undefined {
    return REACTIONS[this.character.act ?? this.character.id];
  }

  /** This pet's own extra lines (see voices.ts). */
  private get voice() {
    return VOICES[this.character.act ?? this.character.id] ?? { moments: {} };
  }

  /** What the pet keeps saying in its current mood. */
  private moodLine(): string {
    const own = [
      ...(this.mood === "calm" ? [] : (this.persona?.moods[this.mood] ?? [])),
      ...(this.reactions?.moods[this.mood] ?? []),
    ];
    return this.turn(own.length > 0 && Math.random() < OWN_VOICE ? own : this.style.lines);
  }

  /** Something to ask, for the menu's "Talk" and for chatter. */
  private question(): Question {
    const own = this.persona?.questions;
    const mine = own && Math.random() < OWN_VOICE ? own : undefined;
    const list = mine ? `question:${this.character.id}` : "question";
    return this.cycle.next(list, mine ?? QUESTIONS, ({ text }) => text)!;
  }

  /** Says something out of the blue, waking up for it if it has to. */
  private chat(): void {
    const subject = this.subjects.next();
    this.wake();
    if (subject === "question") {
      this.ask(this.question());
      return;
    }
    const line = this.chatter(subject);
    const topic = topicOf(line);
    if (topic) {
      this.react({ eyes: "sparkle", mouth: "smile", brows: "raised" }, 2200);
      this.effects.emote(this.headTop(), topic.icon);
    }
    this.say(line, readingMs(line), true, topic?.color);
  }

  /** Something to say about a subject, or about whatever it can. */
  private chatter(subject: Subject): string {
    const now = new Date();
    if (subject === "quest") {
      const nudge = this.questNudge();
      if (nudge) return nudge;
    }
    if (subject === "feeling" && this.feelings) {
      const remembered = Math.random() < 0.5 ? memoryLine(this.feelings, this.dailyGoal) : null;
      const { bond } = this.feelings;
      const line = remembered ?? this.cycle.next(`feeling:${bond}`, this.fresh(BOND_LINES[bond]), String);
      if (line && !this.muted.has(line)) return line;
    }
    if (subject !== "own") {
      const lesson = this.lesson(now);
      if (lesson) return lesson;
    }
    return this.ownLine(now);
  }

  /** Something of its own: about itself, or about the day and the hour. */
  private ownLine(now: Date): string {
    const persona = this.persona;
    const own = [
      ...(persona ? [...persona.times(now), ...persona.idle] : []),
      ...this.character.lines.idle,
      ...(this.voice.idle ?? []),
    ];
    const shared = [...timeLines(now), ...IDLE_LINES];
    const mine = Math.random() < (persona ? 0.7 : 0.4);
    const list = mine ? `own:${this.character.id}` : "idle";
    const pool = mine ? own : shared;
    const unhidden = this.fresh(pool);
    return this.cycle.next(list, unhidden.length > 0 ? unhidden : pool, String)!;
  }

  /** Lines the user hasn't hidden. */
  private fresh(lines: readonly string[]): string[] {
    return lines.filter((line) => !this.muted.has(line));
  }

  /**
   * Something to teach, from the topics the user picked. The moment nudges
   * the choice: deep thoughts at night, encouragement on Monday mornings or
   * when it's been a rough day.
   */
  private lesson(now = new Date()): string | null {
    const topics = this.topics.filter((topic) => LESSONS[topic] && this.fresh(LESSONS[topic]).length > 0);
    if (topics.length === 0) return null;
    const hour = now.getHours();
    const fitting: string[] = [];
    if (hour >= 22 || hour < 5) fitting.push("deep", "faith");
    if (now.getDay() === 1 && hour < 12) fitting.push("inspiration");
    if (this.feelings && this.feelings.bond === "hurt") fitting.push("inspiration", "faith");
    if (this.focusing) fitting.push("inspiration", "life");
    // A different topic each time, whatever the number of lines in each.
    const others = topics.filter((topic) => topic !== this.lastTopic);
    const from = others.length > 0 ? others : topics;
    const preferred = from.filter((topic) => fitting.includes(topic));
    const topic = pick(preferred.length > 0 && Math.random() < 0.4 ? preferred : from);
    this.lastTopic = topic;
    // Which topic is luck; inside it, the lines go in order.
    return this.cycle.next(`topic:${topic}`, this.fresh(LESSONS[topic]), String) ?? null;
  }

  /** Cheers on the quest closest to done. */
  private questNudge(): string | null {
    const open = this.quests.filter((quest) => quest.value < quest.target && quest.target > 0);
    if (open.length === 0) return null;
    const quest = open.reduce((best, q) => (q.value / q.target > best.value / best.target ? q : best));
    const left = quest.target - quest.value;
    const title = tr(quest.title);
    if (left === 1) return L(`Just 1 more for the quest "${title}"! 💪`, `Só falta 1 pra missão "${title}"! 💪`);
    return quest.weekly
      ? L(
          `Weekly quest "${title}": ${quest.value}/${quest.target}. We've got this! 🏆`,
          `Missão semanal "${title}": ${quest.value}/${quest.target}. A gente consegue! 🏆`,
        )
      : L(
          `Quest "${title}": ${quest.value}/${quest.target}. Let's finish it today! ✨`,
          `Missão "${title}": ${quest.value}/${quest.target}. Bora terminar hoje! ✨`,
        );
  }

  /** "Talk" in the menu: you pick what about, and it answers. */
  private talk(): void {
    this.wake();
    this.react({ eyes: "sparkle", mouth: "smile", brows: "raised" }, 1800);
    this.bubble.ask(
      this.cycle.next("talk", TALK_OPENERS, String)!,
      [
        { label: "How are you?", onPick: () => this.tellHowItFeels() },
        { label: "Teach me something", onPick: () => this.teach() },
        { label: "Ask me something", onPick: () => this.ask(this.question()) },
      ],
      15_000,
      null,
      this.paint(QUESTION_COLOR),
    );
    this.nextLineMs = 20_000;
  }

  /** An honest answer: something it remembers about you two, or how it feels. */
  private tellHowItFeels(): void {
    this.record("chat");
    const bond = this.feelings?.bond ?? "neutral";
    const felt = BOND_LINES[bond].length > 0 ? BOND_LINES[bond] : DOING_FINE;
    const remembered = this.feelings && Math.random() < 0.5 ? memoryLine(this.feelings, this.dailyGoal) : null;
    const line = remembered ?? this.cycle.next(`feeling:${bond}`, felt, String)!;
    if (bond === "hurt" || bond === "wary") {
      this.react({ eyes: "teary", mouth: "flat", brows: "worried" }, 2600);
    } else {
      this.react({ eyes: "happy", mouth: "smile", brows: "none", blush: bond !== "neutral" }, 2600);
      this.effects.heart(this.headTop());
    }
    this.say(line, readingMs(line));
  }

  /** Teaches something right now, from the topics the user picked. */
  private teach(): void {
    const lesson = this.lesson();
    if (!lesson) {
      this.say("Turn on some topics in Behavior and I'll teach you things! 📚", 3500);
      return;
    }
    const topic = topicOf(lesson);
    this.react({ eyes: "sparkle", mouth: "smile", brows: "raised" }, 2200);
    if (topic) this.effects.emote(this.headTop(), topic.icon);
    this.record("chat");
    this.say(lesson, readingMs(lesson), true, topic?.color);
  }

  /** A cuddle from the menu: it soothes, more so after a rough day. */
  private comfort(): void {
    this.wake();
    if (this.grudge) return this.grudge.grumble();
    const bond = this.feelings?.bond ?? "neutral";
    const hurting = bond === "hurt" || bond === "wary";
    const line =
      (hurting || Math.random() < 0.35 ? this.feelingLine("comfort", 1) : null) ??
      this.cycle.next(`cuddle:${this.character.id}`, cuddleLines(this.character.id), String)!;
    this.record("comfort");
    const free =
      this.presence === "here" && this.belly === "empty" && (this.mode === "idle" || this.mode === "walking");
    if (free && !this.focusing) {
      this.cancelActivity();
      this.enterIdle();
      this.activity = startCuddle(this.handle, hurting, line);
      return;
    }
    // Both hands busy: a quick one.
    this.react({ eyes: "heart", mouth: "cat", brows: "none", blush: true }, 2600);
    for (let i = 0; i < 4; i++)
      this.effects.heart({ x: this.headTop().x + randomBetween(-26, 26), y: this.headTop().y });
    this.say(line, 3000);
  }

  /** Slammed into something: Burg takes it personally. */
  private resent(): void {
    if (this.grudge) return this.grudge.worsen();
    if (this.chosen.id !== "guardian" || !(this.body instanceof BurgBody)) return;
    this.grudge = new Grudge(this.handle, this.loose, () => this.acceptBurger());
  }

  /** You brought him the burger: all is forgiven. */
  private acceptBurger(): void {
    if (this.presence !== "here" || this.belly !== "empty" || (this.mode !== "idle" && this.mode !== "walking")) return;
    if (!this.settled) return this.unlessBusy(() => {});
    this.wake();
    this.cancelActivity();
    this.makeUp();
    this.hush();
    this.enterIdle();
    this.activity = burgerTime(this.handle, true);
  }

  private makeUp(): void {
    this.grudge?.end();
    this.grudge = null;
  }

  /** Records a bump it'll remember (at most once every few seconds). */
  private hurt(): void {
    if (this.clockMs - this.lastHurtMs < 4000) return;
    this.lastHurtMs = this.clockMs;
    this.record("hurt");
  }

  /** A line that depends on how it feels about you, now and then; null otherwise. */
  private feelingLine(moment: FeelingMoment, chance = 0.5): string | null {
    const bond = this.feelings?.bond;
    const lines = bond ? MOMENT_LINES[bond]?.[moment] : undefined;
    if (!lines || lines.length === 0 || Math.random() > chance) return null;
    return pick(lines);
  }

  /** How it feels about you, worked out from your time together (overlay/main.ts). */
  setFeelings(feelings: Feelings): void {
    const before = this.feelings?.bond;
    this.feelings = feelings;
    if (!before || before === feelings.bond || !this.settled) return;
    const line = bondChangeLine(before, feelings.bond);
    if (!line) return;
    const better = BONDS_ORDER.indexOf(feelings.bond) > BONDS_ORDER.indexOf(before);
    this.react(
      better
        ? { eyes: "happy", mouth: "smile", brows: "none", blush: true }
        : { eyes: "teary", mouth: "wavy", brows: "worried" },
      2800,
    );
    if (better) for (let i = 0; i < 3; i++) this.effects.heart(this.headTop());
    this.say(line, 3500);
  }

  /** Whether each kind of talk has its own bubble color. */
  setBubbleColors(on: boolean | undefined): void {
    this.bubbleColors = on ?? true;
  }

  /** What the user wants to hear about, and the lines they hid. */
  setTopics(topics: readonly string[] | undefined, muted: readonly string[] | undefined): void {
    this.topics = topics ?? DEFAULT_TOPICS;
    this.muted = new Set(muted ?? []);
  }

  /** Today's and this week's quests, to cheer the user on. */
  setQuests(quests: QuestNudge[], dailyGoal: number): void {
    this.quests = quests;
    this.dailyGoal = dailyGoal;
  }

  /**
   * Rewards just paid: the pet celebrates each, one after the other, from a
   * hop for a quest to a grand finale for every weekly quest.
   */
  rewarded(parties: RewardParty[]): void {
    const order: RewardParty["kind"][] = ["weeklies", "dailies", "weekly", "trophy", "quest", "level", "goal", "other"];
    this.parties.push(...parties);
    this.parties.sort((a, b) => order.indexOf(a.kind) - order.indexOf(b.kind));
    // A backlog (say, after a long time off) doesn't turn into a parade.
    this.parties = this.parties.slice(0, 4);
    this.partyInMs = Math.min(this.partyInMs, 1500);
  }

  private updateParties(deltaMs: number): void {
    if (this.parties.length === 0) return;
    this.partyInMs -= deltaMs;
    if (this.partyInMs > 0) return;
    this.dropOffer();
    if (
      this.presence !== "here" ||
      !this.settled ||
      this.belly !== "empty" ||
      this.menu.isOpen ||
      this.bubble.hasChoices
    ) {
      this.partyInMs = 1000;
      return;
    }
    const party = this.parties.shift()!;
    this.partyInMs = party.kind === "weeklies" ? 9000 : party.kind === "dailies" ? 7000 : 4500;
    this.wake();
    const head = this.headTop();
    if (party.drops > 0) this.effects.rewardLabel(head, `+${party.drops} 💧`, 0x2f8fe0);
    switch (party.kind) {
      case "weeklies":
        // The grand finale belongs to mastered pets; the rest dance to it.
        this.perform(this.mastered ? "finale" : "dance", false);
        for (let i = 0; i < 3; i++)
          window.setTimeout(
            () => this.effects.firework({ x: this.view.x + randomBetween(-120, 120), y: this.view.y }),
            i * 450,
          );
        break;
      case "dailies":
        this.perform("dance", false);
        this.effects.confetti(head, 34);
        break;
      case "weekly":
        this.react({ eyes: "star", mouth: "laugh", brows: "raised" }, 2500);
        this.hop();
        this.effects.firework({ x: this.view.x, y: this.view.y });
        sounds.play("fanfare");
        break;
      case "trophy":
        this.react({ eyes: "star", mouth: "grin", brows: "raised" }, 2500);
        for (let i = 0; i < 4; i++) this.effects.star({ x: head.x + randomBetween(-30, 30), y: head.y });
        sounds.play("chime");
        break;
      case "quest":
        this.react({ eyes: "sparkle", mouth: "grin", brows: "raised" }, 2000);
        this.hop();
        this.effects.sparkles(head, 10, 28, [0xffd166, 0x7fd4ff, 0xffffff]);
        sounds.play("sparkle");
        break;
      case "level":
        this.react({ eyes: "star", mouth: "laugh", brows: "none" }, 2200);
        this.effects.sparkles(head, 14, 34);
        sounds.play("levelUp");
        break;
      default:
        this.effects.sparkles(head, 6, 20, [0x7fd4ff, 0xffffff]);
        break;
    }
    if (party.text) window.setTimeout(() => this.say(party.text, 4200), party.kind === "weeklies" ? 600 : 150);
  }

  /** Reaction to the panic hotkey. */
  sulk(): void {
    this.digest();
    this.react({ eyes: "half", mouth: "pout", brows: "worried", puffed: true }, 2500);
    this.say("Fine... but drink some later. 😗", 3000);
  }

  update(deltaMs: number): void {
    this.clockMs += deltaMs;
    this.loose.visible = this.presence === "here";
    if (!this.loose.visible) this.grudge?.burger?.release();
    if (this.presence === "gone") {
      if (this.backInMs > 0 && (this.backInMs -= deltaMs) <= 0) this.arrive(false);
      return;
    }
    this.updateTest(deltaMs);
    this.dizzyMs = Math.max(0, this.dizzyMs - deltaMs);
    this.wobbleMs = Math.max(0, this.wobbleMs - deltaMs);
    this.shakeMs = Math.max(0, this.shakeMs - deltaMs);
    this.updateReading();
    // A slime sloshes for longer than anyone else.
    this.jiggle *= Math.pow(this.traits.goo ? 0.9975 : 0.996, deltaMs);
    this.typingMs = Math.max(0, this.typingMs - deltaMs);
    this.askAgainInMs = Math.max(0, this.askAgainInMs - deltaMs);

    // Picked up, swapped or sent away mid-crash: the crash is over.
    if (this.crash && this.mode !== "crash") this.clearCrash();
    if (this.activity && !this.activity.update(deltaMs)) {
      this.endActivity();
      this.afterHobby();
    }
    if (this.clearing && !this.clearing.update(deltaMs)) this.clearing = null;
    this.menu.update(deltaMs);
    this.front.visible = this.view.visible;
    this.grudge?.update(deltaMs);

    this.resumeModes();
    switch (this.mode) {
      case "idle":
        if (!this.reading) this.updateIdle(deltaMs);
        break;
      case "walking":
        if (!this.reading) this.updateWalking(deltaMs);
        break;
      case "flying":
        this.updateFlying(deltaMs);
        break;
      case "gliding":
        if (!this.reading) this.updateGliding(deltaMs);
        break;
      case "splat":
        this.updateSplat(deltaMs);
        break;
      case "crash":
        this.updateCrash(deltaMs);
        break;
      case "fetching":
        if (!this.reading) this.updateFetch(deltaMs);
        break;
      case "ceiling":
        this.updateCeiling(deltaMs);
        break;
      case "dragging":
      case "carried":
        break; // Position is driven by the pointer or the core.
    }

    if (!this.reading) this.updateSchedule(deltaMs);
    this.updateSleep(deltaMs);
    this.updatePose(deltaMs);
    this.animateBody(deltaMs);
    this.updateGlass(deltaMs);
    this.updateFace(deltaMs);
    this.updateEffects(deltaMs);
    this.updateInhale();
    this.updateSpeech(deltaMs);
    this.updateParties(deltaMs);
    // Upside down on the ceiling, right way up everywhere else.
    this.figure.rotation = this.mode === "ceiling" ? Math.PI : 0;
    this.figure.visible = !this.offScreen;
    this.askForWater();
    this.askForTask();
  }

  /**
   * Something broke while it was moving: whatever it was doing is over, and
   * it stands on the floor, in sight, instead of staying frozen or gone.
   */
  recover(): void {
    this.activity = null;
    this.travel = null;
    this.fetch = null;
    this.ceiling = null;
    this.brake = null;
    this.stone = null;
    this.float.reset();
    this.fidgeting = false;
    this.focusing = false;
    this.watching = false;
    Object.assign(this.pose, NEUTRAL_POSE);
    if (this.crash) this.clearCrash();
    if (this.presence === "arriving") this.presence = "here";
    if (this.presence === "leaving") this.presence = "gone";
    this.view.visible = this.presence !== "gone";
    this.figure.visible = true;
    this.glassGone = false;
    if (this.mode !== "carried" && this.mode !== "dragging") this.landNow();
  }

  // --- Behaviour -------------------------------------------------------

  private get traits() {
    return this.character.traits;
  }

  private get groundY(): number {
    if (!this.float.isUp) return this.floorY;
    // Left up high, it still stays on screen if the screen changes.
    const top = this.screens.areaAt(this.view.x).y + this.height;
    return Math.max(top, this.floorY - this.float.altitude);
  }

  /** Where it stands (or hovers) when nothing holds it up any higher. */
  private get floorY(): number {
    return this.screens.groundAt(this.view.x) - GROUND_MARGIN - this.traits.hover * this.figure.scale.y;
  }

  private get height(): number {
    return this.character.height * this.figure.scale.y;
  }

  /** Top of its head, with its own flower or the hat it's wearing. */
  private get crown(): number {
    const { height, crown = 0 } = this.character;
    return Math.max(height, crown, -this.outfit.getLocalBounds().minY) * this.figure.scale.y;
  }

  private get halfWidth(): number {
    return (
      (this.character.halfWidth ?? this.body.getLocalBounds().width / 2) *
      (this.character.wide ?? 1) *
      this.figure.scale.x
    );
  }

  /** A little hop for joy. A rock can't: it trembles a bit instead. */
  private hop(): void {
    if (this.traits.walks) this.hopMs = HOP_MS;
    else this.wobbleMs = Math.max(this.wobbleMs, 350);
  }

  /** Free to do its own thing: calm, awake (unless naps don't matter), not busy with anything else. */
  private canChat(napping = false): boolean {
    return (
      this.presence === "here" &&
      this.settled &&
      !this.grudge &&
      (napping || !this.asleep) &&
      this.belly === "empty" &&
      (!this.activity || this.fidgeting) &&
      !this.bubble.hasChoices &&
      !this.menu.isOpen &&
      (this.mode === "idle" || this.mode === "walking")
    );
  }

  /** Places the glass and the bubble around the current character and size. */
  private layout(): void {
    this.glass.x = this.body.getLocalBounds().maxX + GLASS_OFFSET_X;
    this.bubble.y = -this.crown - 12;
  }

  private enterIdle(): void {
    this.mode = "idle";
    this.modeTimeMs = this.style.followsCursor ? 250 : randomBetween(2000, 6000);
  }

  private updateIdle(deltaMs: number): void {
    // Follows the taskbar if the screen changes, and never stays on a monitor that was unplugged.
    // Saying goodbye, it may walk right off it.
    if (this.presence !== "leaving" && this.presence !== "gone")
      this.view.x = clamp(this.view.x, this.screens.span.left, this.screens.span.right);
    this.view.y = this.groundY;
    if (this.spillPending) {
      this.startFetch();
      return;
    }
    // Stays put while its menu is open, so the buttons don't wander off.
    if (this.asleep || this.dizzyMs > 0 || this.belly !== "empty" || this.activity || this.menu.isOpen) return;
    if (this.stone) return; // Taking aim.
    if (this.float.isUp) return; // Hanging around where it was let go.
    if (this.grudge && this.settled) {
      this.activity = this.grudge.sulk();
      return;
    }
    if (this.seated) return;

    if (this.typingMs > 0 && this.stepAside()) return;
    if (whaleAround(this.effects)?.playing) return; // Playing with its whale.
    if (this.maybeWander(deltaMs)) return;

    this.modeTimeMs -= deltaMs;
    if (this.modeTimeMs > 0) return;

    // Now and then a calm pet does a little hop instead of walking. A rock
    // does neither: it stays right where you put it.
    if (!this.traits.walks || (this.settled && Math.random() < 0.15)) {
      if (this.traits.walks) this.hop();
      this.enterIdle();
      return;
    }

    // Following the cursor, but it's reaching for the glass: hold still so
    // the glass can be clicked.
    if (this.style.followsCursor && this.cursorReachingIn()) {
      this.enterIdle();
      return;
    }
    const span = this.screens.span;
    const wanted =
      this.style.followsCursor && this.cursor ? this.cursor.x : this.screens.randomX(this.view.x, EDGE_MARGIN);
    this.targetX = clamp(wanted, span.left + EDGE_MARGIN, span.right - EDGE_MARGIN);
    // A round guardian with a long way to go may as well roll.
    if (this.character.id === "guardian" && this.settled && !this.style.followsCursor && Math.random() < ROLL_CHANCE) {
      this.activity = rollAlong(this.handle, this.targetX);
      if (this.activity) return this.enterIdle();
    }
    this.mode = "walking";
  }

  private updateWalking(deltaMs: number): void {
    if (this.belly !== "empty" || this.activity || this.menu.isOpen || this.stone) {
      this.enterIdle(); // Stand still and concentrate.
      return;
    }
    if (this.style.followsCursor && this.cursorReachingIn()) {
      this.enterIdle();
      return;
    }
    if (this.stepTowards(this.targetX, this.style.walkSpeed, deltaMs)) this.enterIdle();
  }

  /**
   * The cursor is on the bubble: the user is reading, so the pet stands still
   * and the bubble stays put. This goes by where the cursor is, since the
   * overlay can't tell when it leaves.
   */
  private updateReading(): void {
    const on =
      this.bubble.visible &&
      this.cursor !== null &&
      this.presence === "here" &&
      !this.press &&
      (this.mode === "idle" || this.mode === "walking" || this.mode === "gliding" || this.mode === "fetching") &&
      this.clockMs - this.lastCursorMoveMs < READING_MS &&
      this.overBubble(this.cursor);
    this.bubble.held = on;
    if (!on) this.reading = null;
    else this.reading ??= { x: this.view.x + this.bubble.x, y: this.view.y + this.bubble.y };
  }

  private overBubble({ x, y }: Point): boolean {
    const { minX, minY, maxX, maxY } = this.bubble.getBounds();
    return x > minX - READING_SLACK && x < maxX + READING_SLACK && y > minY - READING_SLACK && y < maxY + READING_SLACK;
  }

  /** Whether the cursor is right by the pet and its glass, as if to click it. */
  private cursorReachingIn(): boolean {
    if (!this.cursor) return false;
    const reach = this.halfWidth * 2 + GLASS_OFFSET_X + 90;
    const top = this.view.y - this.height - 120;
    return Math.abs(this.cursor.x - this.view.x) < reach && this.cursor.y > top && this.cursor.y < this.view.y + 60;
  }

  /** Walks towards x, falling if the floor drops away; true once there. */
  private stepTowards(x: number, speed: number, deltaMs: number): boolean {
    const distance = x - this.view.x;
    const step = speed * this.stride(Math.sign(distance) || 1, deltaMs) * deltaMs;
    const arrived = Math.abs(distance) <= step;
    this.view.x = arrived ? x : this.view.x + Math.sign(distance) * step;

    // Walking onto another monitor: fall if its floor is lower.
    if (this.groundY > this.view.y + 1 && this.mode === "walking") {
      this.launch(0, 0);
    } else {
      this.view.y = this.groundY;
    }
    return arrived;
  }

  /** Takes the next bit of a stride, its own way (see gaits.ts); returns how fast it advances right now. */
  private stride(direction: number, deltaMs: number): number {
    const id = this.character.gait ?? this.character.id;
    const before = this.strideMs;
    this.strideMs += deltaMs;
    this.strideDir = direction;
    this.striding = true;
    if (landsBetween(id, before, this.strideMs) && this.mode !== "ceiling" && this.pose.hover < 2) {
      const feet = { x: this.view.x, y: this.screens.groundAt(this.view.x) - GROUND_MARGIN };
      if (id === "frog" || id === "mochi") this.effects.dust(feet, -direction, -0.6, 3, this.halfWidth * 0.8);
      if (id === "droplet") this.effects.drip({ x: feet.x - direction * 6, y: feet.y - 10 }, -direction * 0.1);
      if (id === "slime" && Math.random() < 0.4) this.effects.puddle(feet, this.traits.goo, 26);
    }
    return strideAt(id, this.strideMs, direction).pace;
  }

  // --- Physics ---------------------------------------------------------

  /** Sends the pet flying with a velocity in px per ms. */
  private launch(vx: number, vy: number): void {
    this.float.reset(); // Flying is no longer hanging.
    this.mode = "flying";
    this.blinks = null;
    this.vx = vx;
    this.vy = vy;
    this.spin = vx * SPIN * (this.character.id === "ghost" ? 0.3 : 1);
    this.grounded = false;
    this.scaredSaid = false;
    this.flightPeak = 0;
    this.flightMs = 0;
  }

  private updateFlying(deltaMs: number): void {
    const t = this.traits;
    this.flightMs += deltaMs;
    if (t.levitates && !this.brake && this.aboutToCrash() && (this.blinks ?? Math.random() < BLINK_CHANCE)) {
      // Now and then she doesn't bother braking: she just blinks away.
      const side = this.brake!.side;
      this.brake = null;
      if (this.startCrash("wall", side < 0 ? -1 : side > 0 ? 1 : 0, Math.hypot(this.vx, this.vy))) return;
    }
    if (this.brake) {
      this.updateBrake(deltaMs);
      return;
    }
    const keep = Math.pow(AIR_DRAG, deltaMs);
    this.vx *= keep;
    this.vy = this.grounded ? 0 : (this.vy + GRAVITY * t.gravity * deltaMs) * keep;
    if (this.grounded) this.vx *= Math.pow(GROUND_FRICTION, deltaMs);
    this.view.x += this.vx * deltaMs;
    this.view.y += this.vy * deltaMs;

    if (this.grounded) {
      this.body.rotation *= Math.pow(0.985, deltaMs);
    } else {
      this.body.rotation += this.spin * deltaMs;
    }

    // Walls.
    const span = this.screens.span;
    const half = this.halfWidth;
    if (this.view.x < span.left + half && this.vx < 0) {
      this.view.x = span.left + half;
      this.hitWall(-1);
      if (this.mode !== "flying") return;
    } else if (this.view.x > span.right - half && this.vx > 0) {
      this.view.x = span.right - half;
      this.hitWall(1);
      if (this.mode !== "flying") return;
    }

    // Ceiling.
    const area = this.screens.areaAt(this.view.x);
    const ceiling = area.y + this.height;
    if (this.view.y < ceiling && this.vy < 0) {
      this.view.y = ceiling;
      const speed = -this.vy;
      if (this.slipAway(speed)) return;
      this.vy = speed * t.bounce;
      this.impact(0, -1, speed);
    }

    // Floor.
    const ground = this.groundY;
    if (this.view.y >= ground) {
      this.view.y = ground;
      if (!this.grounded) {
        const speed = this.vy;
        if (speed > FLOOR_CRASH_SPEED && this.flightMs > 60 && this.startCrash("floor", 0, speed)) return;
        if (speed > BOUNCE_STOP && this.flightMs > 60) {
          this.vy = -speed * t.bounce;
          this.vx *= 0.8;
          this.spin = this.vx * SPIN;
          this.impact(0, 1, speed);
          if (Math.abs(this.vy) < BOUNCE_STOP * 0.6) this.touchDown(speed);
        } else {
          this.touchDown(speed);
        }
      }
      if (this.grounded && Math.abs(this.vx) < 0.03) this.land();
    } else if (this.grounded) {
      this.grounded = false; // Slid off onto a lower floor.
    }
  }

  /** Let go in mid-air, a weightless pet drifts to a stop instead of falling. */
  private glide(vx: number, vy: number): void {
    this.mode = "gliding";
    this.vx = vx;
    this.vy = vy;
    this.flightMs = 0;
  }

  private updateGliding(deltaMs: number): void {
    this.flightMs += deltaMs;
    const keep = Math.pow(GLIDE_DRAG, deltaMs);
    this.vx *= keep;
    this.vy *= keep;
    this.view.x += this.vx * deltaMs;
    this.view.y += this.vy * deltaMs;
    this.body.rotation *= Math.pow(0.992, deltaMs);

    // Soft bumps against the edges: there's nothing solid to hit.
    const span = this.screens.span;
    const half = this.halfWidth;
    const x = clamp(this.view.x, span.left + half, span.right - half);
    if (x !== this.view.x) this.vx *= -0.5;
    this.view.x = x;
    const top = this.screens.areaAt(x).y + this.height;
    const y = clamp(this.view.y, top, this.floorY);
    if (y !== this.view.y) this.vy *= -0.5;
    this.view.y = y;

    if (Math.random() < Math.hypot(this.vx, this.vy) * 0.5)
      this.effects.sparkles({ x, y: y - this.height / 2 }, 1, half, [0x8df0e4, 0xd9d2ff, 0xffffff]);
    if (Math.hypot(this.vx, this.vy) < GLIDE_STOP) this.hangHere(true);
  }

  /** Stays at this height until somebody moves it (see Float.ts); by the floor it just lands. */
  private hangHere(chatty = false): void {
    this.vx = 0;
    this.vy = 0;
    this.body.rotation = 0;
    this.float.hang(this.floorY - this.view.y);
    this.enterIdle();
    if (chatty && this.float.altitude > 60 && !this.bubble.visible && Math.random() < 0.6)
      this.say(pick(LINES.ghostHang), 2400);
  }

  /** Flying fast towards a wall or the top of the screen, or dropping fast towards the floor. */
  private aboutToCrash(): boolean {
    if (this.grounded || this.flightMs < 120) return false;
    const span = this.screens.span;
    const half = this.halfWidth;
    const lookAheadMs = 140;
    const nextX = this.view.x + this.vx * lookAheadMs;
    const wall = (nextX < span.left + half && this.vx < -0.6) || (nextX > span.right - half && this.vx > 0.6);
    const floor = this.vy > 0.7 && this.view.y + this.vy * lookAheadMs >= this.groundY;
    const ceiling = this.screens.areaAt(this.view.x).y + this.height;
    const up = this.vy < -0.5 && this.view.y + this.vy * lookAheadMs <= ceiling;
    if (!wall && !floor && !up) return false;
    this.brake = { ms: 0, side: wall ? Math.sign(this.vx) : 0, up: !wall && up, smug: false };
    return true;
  }

  /**
   * Lumi doesn't crash: she stops in mid-air, annoyed, floats for a moment,
   * then looks very pleased with herself and drifts down.
   */
  private updateBrake(deltaMs: number): void {
    const brake = this.brake!;
    brake.ms += deltaMs;
    const span = this.screens.span;
    const half = this.halfWidth;
    if (brake.ms - deltaMs <= 0) {
      this.react({ eyes: "half", mouth: "pout", brows: "focused", puffed: true }, 900);
      // A spell circle between her and whatever she was about to hit.
      const at = brake.side
        ? { x: this.view.x + brake.side * (this.halfWidth + 10), y: this.view.y - this.height / 2 }
        : brake.up
          ? { x: this.view.x, y: this.view.y - this.height - 8 }
          : { x: this.view.x, y: this.view.y + 8 };
      castCircle({ effects: this.effects }, at, 44, 0xe3f4ff, 1500, {
        flatten: 0.32,
        tilt: brake.side ? Math.PI / 2 : 0,
        spin: 0.004,
      });
      const lines = this.persona?.brake;
      const stop = brake.side ? lines?.wall : brake.up ? lines?.ceiling : lines?.floor;
      if (Math.random() < 0.7) this.say(pick(stop ?? ["Hmph!", "Excuse me?!", "Rude."]), 1200);
    }
    // Magic brakes: slow right down, no gravity, straighten up.
    const keep = Math.pow(0.985, deltaMs);
    this.vx *= keep;
    this.vy *= keep;
    this.view.x = clamp(this.view.x + this.vx * deltaMs, span.left + half, span.right - half);
    const ceiling = this.screens.areaAt(this.view.x).y + this.height;
    this.view.y = clamp(this.view.y + this.vy * deltaMs, ceiling, this.groundY);
    this.body.rotation *= Math.pow(0.99, deltaMs);
    if (Math.random() < 0.15)
      this.effects.sparkles({ x: this.view.x, y: this.view.y }, 1, this.halfWidth, [0xb48cff, 0xffffff, 0xfff3a6]);

    if (brake.ms > 1000 && !brake.smug) {
      brake.smug = true;
      this.react({ eyes: "half", mouth: "smirk", brows: "sly" }, 2200);
      this.say(pick(this.persona?.brake?.smug ?? ["Hehe. Too slow."]), 2400);
    }
    if (brake.ms > 1600) {
      // Drift gently down to the floor.
      this.vx = 0;
      this.vy = 0;
      this.view.y = Math.min(this.groundY, this.view.y + 0.12 * deltaMs);
      if (this.view.y >= this.groundY) {
        // A last word on the way down, if the smug one has had its moment.
        const landed = this.persona?.brake?.landed;
        if (landed && brake.ms > 3400 && Math.random() < 0.5) this.say(pick(landed), 1800);
        this.brake = null;
        this.land();
      }
    }
  }

  /** Feet on the floor: slide to a stop. */
  private touchDown(speed: number): void {
    this.grounded = true;
    this.vy = 0;
    if (speed > DIZZY_LANDING_SPEED && this.character.id !== "rock" && this.character.id !== "ghost") {
      this.dizzyMs = DIZZY_MS;
      this.say(this.line("dizzy"), 2200);
    }
  }

  private land(): void {
    this.brake = null;
    this.view.y = this.groundY;
    this.body.rotation = 0;
    this.vx = 0;
    this.vy = 0;
    this.grounded = false;
    this.squashNow("y", 0.5);
    this.enterIdle();
  }

  /** Stops any flight right where the pet is, on the floor. */
  private landNow(): void {
    this.view.y = this.groundY;
    this.land();
  }

  /**
   * Xaks is never where the wall is: he's gone before the hit, and back on
   * his feet somewhere else. Thrown hard, he answers. Whether he did it.
   */
  private slipAway(speed: number): boolean {
    if (this.character.id !== "pirate" || speed < SLIP_SPEED || this.presence !== "here") return false;
    vanishFrom(this.handle, { x: this.view.x, y: this.view.y - this.height / 2 });
    this.view.x = this.screens.randomX(this.view.x, EDGE_MARGIN * 2);
    this.landNow();
    this.activity = neverHit(this.handle, speed > ANSWER_SPEED);
    return true;
  }

  private hitWall(side: -1 | 1): void {
    const speed = Math.abs(this.vx);
    if (this.slipAway(speed)) return;
    if (this.wallShift && speed > SHIFT_SPEED && this.chosen.form && !hasPetImage(this.chosen.id)) {
      this.wallShift = false;
      this.shiftOnWall(side, speed);
      return;
    }
    if (speed > CRASH_SPEED && this.startCrash("wall", side, speed)) return;
    const splatSpeed = this.traits.goo ? SPLAT_SPEED * 0.6 : SPLAT_SPEED;
    if (this.shifted && speed > SPLAT_SPEED * 0.6) {
      this.collapse();
      this.hitWall(side);
      return;
    }
    if (speed > splatSpeed && this.character.id !== "ghost" && !this.traits.rigid) {
      this.impact(side, 0, speed);
      this.mode = "splat";
      sounds.play("thud");
      this.splat = { side, ms: this.traits.goo ? SLIME_SPLAT_MS : 900 };
      this.body.rotation = 0;
      this.vx = 0;
      this.vy = 0;
      this.hurt();
      this.resent();
      this.say(this.feelingLine("splat") ?? this.line("splat"), 2000);
      return;
    }
    this.vx = -this.vx * Math.min(0.9, this.traits.bounce + 0.2);
    this.spin = -this.spin * 0.7;
    this.impact(side, 0, speed);
  }

  /** Stuck flat against a wall, then sliding down it. */
  private updateSplat(deltaMs: number): void {
    this.splat.ms -= deltaMs;
    if (this.splat.ms > 0) {
      // Slime slowly oozes down; everyone else just hangs there.
      if (this.traits.goo) {
        this.view.y = Math.min(this.groundY, this.view.y + deltaMs * 0.02);
        if (Math.random() < 0.05) {
          const point = this.body.toGlobal({ x: this.splat.side * 20, y: -this.character.height / 2 });
          this.effects.drip(point, 0, this.traits.goo);
        }
      }
      return;
    }
    this.mode = "flying";
    if (this.traits.goo) this.jiggle = 0.2; // Peels off as one big wobbling drop.
    this.launch(-this.splat.side * 0.12, 0);
  }

  /** Starts this pet's own crash, if it has one for this surface. */
  private startCrash(surface: Surface, side: -1 | 0 | 1, speed: number): boolean {
    if (this.crash || this.presence !== "here") return false;
    // On the floor, a person just takes the bump; a wall turns it back into a slime.
    if (this.shifted && surface === "floor") return false;
    this.collapse();
    const scale = this.figure.scale.x || 1;
    const span = () => this.screens.span;
    const half = this.halfWidth;
    const vx = this.vx;
    const animation = crashFor(
      {
        character: this.character,
        effects: this.effects,
        layer: this.crashLayer,
        side,
        speed,
        vx,
        halfWidth: half / scale,
        scale,
        toScreen: (point) => this.figure.toGlobal(point),
        aboveFloor: () => Math.max(0, (this.groundY - this.view.y) / scale),
        move: (dx, dy) => {
          const { left, right } = span();
          const x = this.view.x + dx * scale;
          this.view.x = clamp(x, left + half, right - half);
          this.view.y = Math.min(this.groundY, this.view.y + dy * scale);
          return this.view.x === x;
        },
        relocate: () => {
          // Into a corner of this screen, the far one: never out in the middle of it.
          const { x, width } = this.screens.areaAt(this.view.x);
          const inset = Math.max(EDGE_MARGIN, this.halfWidth + 8);
          this.view.x = this.view.x < x + width / 2 ? x + width - inset : x + inset;
          this.view.y = this.groundY;
        },
        say: (line, ms) => this.say(line, ms),
        shake: (ms) => (this.shakeMs = Math.max(this.shakeMs, ms)),
      },
      surface,
    );
    if (!animation) return false;
    this.crash = { animation, side };
    if (this.character.id !== "elf") this.hurt(); // Lumi just blinks away.
    this.resent();
    this.mode = "crash";
    this.brake = null;
    this.vx = 0;
    this.vy = 0;
    this.body.rotation = 0;
    this.grounded = false;
    this.squash.ms = 0;
    if (speed > SPILL_SPEED) this.spillGlass(-side * speed * 0.5, -speed * 0.4);
    return true;
  }

  private updateCrash(deltaMs: number): void {
    const crash = this.crash;
    if (!crash) {
      this.landNow();
      return;
    }
    if (crash.animation.update(deltaMs)) return;
    const { exit } = crash.animation;
    this.clearCrash();
    this.body.rotation = 0;
    if (exit) {
      this.launch(exit.vx, exit.vy);
    } else if (this.view.y < this.groundY - 1) {
      this.launch(-crash.side * 0.12, 0);
    } else {
      this.land();
    }
  }

  /** Takes away whatever the crash drew. */
  private clearCrash(): void {
    this.crash = null;
    for (const child of this.crashLayer.removeChildren()) child.destroy({ children: true });
    this.body.alpha = 1;
    if (this.mode === "crash") this.mode = "flying";
  }

  /** What happens on any hit: squash, dust, a face, maybe spilled water. */
  private impact(normalX: number, normalY: number, speed: number): void {
    const t = this.traits;
    const axis = normalX !== 0 ? "x" : "y";
    const strength = clamp(speed / 2, 0.2, 1);
    this.squashNow(axis, strength);
    this.jiggle = Math.max(this.jiggle, strength * t.squish * 0.12);
    if (speed < 0.45) return;

    const contact = this.contactPoint(normalX, normalY);
    if (t.rigid) {
      this.rockImpact(normalX, normalY, speed, contact);
      return;
    }
    if (t.goo) {
      this.effects.splash(contact, -normalX * speed, -normalY * speed - 0.2, t.goo, Math.round(10 + speed * 6));
      if (normalX !== 0) {
        this.effects.wallSplash(contact, normalX > 0 ? 1 : -1, t.goo, this.height * (0.45 + strength * 0.35));
      } else if (normalY > 0) {
        const floor = { x: contact.x, y: this.screens.groundAt(contact.x) - GROUND_MARGIN };
        this.effects.puddle(floor, t.goo, 50);
        this.effects.ripple(floor, t.goo, this.halfWidth * 1.3);
      }
    } else {
      const spread = normalY !== 0 ? this.halfWidth * 0.9 : this.height * 0.45;
      this.effects.dust(contact, -normalX, -normalY, 6, spread);
    }
    if (speed > 1.1) this.effects.impact(contact, -normalX, -normalY);
    if (normalX !== 0 && speed > 1) this.persona?.flair.wall?.(this.effects, contact);

    // Coming down from a little toss is part of the fun; only real hits hurt.
    const playful = normalY > 0 && this.flightPeak < SCARED_HEIGHT && speed < SPILL_SPEED;
    this.react(
      playful
        ? { eyes: "squeeze", mouth: "grin", brows: "none" }
        : { eyes: "squeeze", mouth: speed > 1.2 ? "shout" : "wavy", brows: "worried" },
      500,
    );
    if (normalX !== 0 && speed > 1 && Math.random() < 0.6) {
      this.say(t.goo ? pick(["Splat! 💧", "*squelch*"]) : this.line("wall"), 1500);
    }

    if (speed > SPILL_SPEED) this.spillGlass(-normalX * speed * 0.5, -Math.abs(speed) * 0.4);
  }

  /**
   * Pebble hits hard, doesn't bend and bounces right off, without missing a
   * beat: whatever it hit is what cracks, and stays cracked for a while.
   */
  private rockImpact(normalX: number, normalY: number, speed: number, contact: Point): void {
    const floor = normalY > 0;
    const spread = normalY !== 0 ? this.halfWidth * 0.9 : this.height * 0.45;
    this.effects.dust(contact, -normalX, -normalY, 10, spread);
    sounds.play(speed > 1 ? "thud" : "clack");
    if (speed > 0.7) this.effects.chips(contact, -normalX, -normalY, Math.round(4 + speed * 3));
    if (speed > 1.1) {
      crackAt(this.effects, contact, normalX, normalY, clamp(speed / 2.4, 0.5, 1) * this.figure.scale.y);
      this.effects.impact(contact, -normalX, -normalY);
      this.hurt();
    }
    this.react({ eyes: speed > 1.1 ? "closed" : "half", mouth: "flat", brows: "none" }, 350);
    const lines = speed > 1 ? crashLines(this.character.id, floor ? "floor" : "wall") : undefined;
    // One remark per throw, not one per bounce.
    if (lines && this.clockMs - this.lastThudMs > 2500) {
      this.lastThudMs = this.clockMs;
      this.say(pick(lines), 1600);
    }
    if (speed > SPILL_SPEED) this.spillGlass(-normalX * speed * 0.5, -Math.abs(speed) * 0.4);
  }

  private contactPoint(normalX: number, normalY: number): Point {
    const h = this.height;
    if (normalX !== 0) return { x: this.view.x + normalX * this.halfWidth, y: this.view.y - h / 2 };
    return { x: this.view.x, y: normalY > 0 ? this.view.y : this.view.y - h };
  }

  private squashNow(axis: "x" | "y", strength: number): void {
    this.squash = { ms: SQUASH_MS, axis, strength: strength * this.traits.squish };
  }

  // --- The glass ---------------------------------------------------------

  private get glassShown(): boolean {
    return this.style.showGlass && !this.glassGone;
  }

  private updateGlass(deltaMs: number): void {
    // Not while it's lying down: nobody slides on their belly holding a full glass.
    this.glass.visible = this.glassShown && Math.abs(this.pose.lean) < 0.8;
    // It comes along when the pet hops, or falls from the sky with it.
    const hover = this.mode === "fetching" ? this.pose.hover / Math.max(0.01, this.figure.scale.y) : 0;
    this.glass.y = -this.lift - hover;
    if (!this.glass.visible) return;

    // The glass follows the body's tilt, and the water stays level.
    const tilt = this.mode === "dragging" || this.mode === "flying" ? this.body.rotation * 0.6 : 0;
    this.glass.rotation += (tilt - this.glass.rotation) * Math.min(1, deltaMs / 80);
    this.glass.setTilt(this.glass.rotation);
  }

  /** Shaking the pet sloshes water over the rim. */
  private slosh(speed: number, deltaMs: number): void {
    if (!this.glass.visible || speed < SLOSH_SPEED) return;
    const lost = this.glass.spill((speed - SLOSH_SPEED) * 0.0004 * deltaMs);
    if (lost > 0 && Math.random() < 0.5) {
      const { x, y } = this.glass.toGlobal(this.glass.rim);
      this.effects.drip({ x, y }, this.vx);
    }
    if (!this.glass.isFull && !this.spillPending) {
      this.spillPending = true;
      this.glassGone = true;
      this.record("spill");
      this.react({ eyes: "teary", mouth: "wavy", brows: "worried", tears: true }, 1500);
      this.say(this.line("spill"), 2000);
    }
  }

  /** The glass flies off and spills; the pet will go and get more water. */
  private spillGlass(vx: number, vy: number): void {
    if (!this.glass.visible || !this.glass.isFull) return;
    const at = this.glass.getGlobalPosition();
    const copy = this.glass.snapshot();
    copy.scale.set(this.figure.scale.x);
    this.effects.flyingGlass(copy, at, vx, vy);
    this.effects.splash(at, vx, vy, PALETTE.water, 18);
    this.glass.empty();
    this.glassGone = true;
    this.spillPending = true;
    this.record("spill");
    this.react({ eyes: "tiny", mouth: "scream", brows: "worried", sweat: true }, 900);
    this.say(this.line("spill"), 2000);
  }

  private startFetch(): void {
    this.spillPending = false;
    if (this.mood === "calm") {
      this.glassGone = false;
      this.glass.refill();
      return;
    }
    const span = this.screens.span;
    const side = this.view.x - span.left < span.right - this.view.x ? -1 : 1;
    this.mode = "fetching";
    this.fetch = { phase: "sad", ms: 1400, side, back: side, kind: "glass", home: this.home() };
    this.react({ eyes: "teary", mouth: "wavy", brows: "worried", tears: true }, 1400);
  }

  private updateFetch(deltaMs: number): void {
    const fetch = this.fetch;
    if (!fetch) {
      this.enterIdle();
      return;
    }
    const span = this.screens.span;
    const outside = fetch.side < 0 ? span.left - 120 : span.right + 120;
    const trip = this.trip;
    fetch.ms -= deltaMs;

    switch (fetch.phase) {
      case "sad":
        this.view.y = this.groundY;
        if (fetch.ms <= 0) {
          fetch.phase = "leaving";
          this.say(this.line("fetching"), 2000);
        }
        break;
      case "leaving":
        if (trip ? this.travels(() => trip.leave(this.handle), deltaMs) : this.stepTowards(outside, 0.3, deltaMs)) {
          fetch.phase = "away";
          this.bubble.clear(); // Nobody left there to say it.
          fetch.ms =
            fetch.kind === "wander"
              ? fetch.quick
                ? 1500
                : randomBetween(20_000, 60_000)
              : fetch.kind === "ceiling"
                ? 1200
                : fetch.done
                  ? 300
                  : randomBetween(2500, 4000);
        }
        break;
      case "away":
        if (fetch.ms > 0) break;
        if (fetch.kind === "ceiling") {
          this.enterCeiling(fetch.back);
          break;
        }
        fetch.phase = "returning";
        if (fetch.kind === "glass") {
          this.glass.refill();
          this.glassGone = false;
        }
        if (trip) {
          this.bubble.clear();
          this.updateFetch(0); // Into its first pose before it's seen again.
          break;
        }
        // In from the side it comes back on, off the screen.
        this.view.x = fetch.back < 0 ? span.left - 120 : span.right + 120;
        this.view.y = this.groundY;
        break;
      case "returning": {
        if (trip) {
          if (this.travels(() => trip.arrive(this.handle, fetch.home), deltaMs)) this.finishFetch(false);
          break;
        }
        const home = fetch.back < 0 ? span.left + 160 : span.right - 160;
        if (this.stepTowards(home, 0.22, deltaMs)) this.finishFetch(false);
        break;
      }
    }
  }

  private finishFetch(teleport: boolean): void {
    const fetch = this.fetch;
    const ownWay = this.trip !== undefined;
    this.endTravel();
    this.fetch = null;
    this.ceiling = null;
    this.glass.refill();
    this.glassGone = false;
    if (teleport && fetch) {
      const span = this.screens.span;
      this.view.x = ownWay ? fetch.home : fetch.back < 0 ? span.left + 160 : span.right - 160;
      this.view.y = this.groundY;
    }
    this.enterIdle();
    if (fetch?.done) return;
    this.hop();
    this.react({ eyes: "sparkle", mouth: "grin", brows: "none" }, 1500);
    // Back with a glass, the reminder bubble takes over; back from a wander,
    // it just says hi.
    if (fetch?.kind === "glass" && this.mood === "calm") this.say(this.line("refilled"), 3000);
    else if (fetch?.kind !== "glass") this.say(pick(LINES.back), 2500);
  }

  /**
   * You drank while it was out. One that travels its own way finishes the
   * trip (it would look odd popping back from mid-air); a walker just stops.
   */
  private callOffFetch(): void {
    if (!this.fetch || !this.trip || this.fetch.phase === "sad") {
      this.cancelFetch();
      return;
    }
    this.spillPending = false;
    this.fetch.done = true;
    if (this.fetch.phase === "away") this.fetch.ms = Math.min(this.fetch.ms, 300);
  }

  /** Now and then, a calm pet goes off on a little adventure. */
  private maybeWander(deltaMs: number): boolean {
    if (!this.wanders || !this.settled || !this.traits.walks || this.bubble.hasChoices || this.typingMs > 0) {
      return false;
    }
    this.wanderInMs -= deltaMs;
    if (this.wanderInMs > 0) return false;
    this.wanderInMs = randomBetween(6, 15) * 60_000;
    // Walking on the ceiling is rare: about one adventure in eight.
    this.startTrip(Math.random() < 0.125 ? "ceiling" : "wander");
    return true;
  }

  /** Comes in on the ceiling, upside down, from `side`. */
  private enterCeiling(side: number): void {
    const span = this.screens.span;
    this.view.x = side < 0 ? span.left - 120 : span.right + 120;
    const inside = this.screens.randomX(side < 0 ? span.left + 200 : span.right - 200, EDGE_MARGIN);
    this.ceiling = { ms: randomBetween(8_000, 15_000), targetX: inside, exiting: false };
    this.mode = "ceiling";
    this.float.reset();
    this.view.y = this.ceilingY;
  }

  /** The top of the screen the pet is on (its feet stick to it up there). */
  private get ceilingY(): number {
    return this.screens.areaAt(this.view.x).y + GROUND_MARGIN;
  }

  private updateCeiling(deltaMs: number): void {
    const ceiling = this.ceiling;
    const fetch = this.fetch;
    if (!ceiling || !fetch) {
      this.leaveCeiling(true);
      return;
    }
    ceiling.ms -= deltaMs;
    if (!ceiling.exiting && ceiling.ms <= 0) {
      // Enough of that: off the screen, and back the normal way, from below.
      const span = this.screens.span;
      ceiling.exiting = true;
      ceiling.targetX = this.view.x - span.left < span.right - this.view.x ? span.left - 120 : span.right + 120;
    }
    const arrived = this.walkOnCeiling(ceiling.targetX, deltaMs);
    if (!arrived) return;
    if (ceiling.exiting) {
      this.ceiling = null;
      this.mode = "fetching";
      fetch.kind = fetch.kind === "glass" ? "glass" : "wander";
      fetch.phase = "away";
      fetch.ms = 1500;
      fetch.back = Math.random() < 0.5 ? -1 : 1;
    } else {
      ceiling.targetX = this.screens.randomX(this.view.x, EDGE_MARGIN);
    }
  }

  private walkOnCeiling(x: number, deltaMs: number): boolean {
    const distance = x - this.view.x;
    const step = this.style.walkSpeed * this.stride(Math.sign(distance) || 1, deltaMs) * deltaMs;
    const arrived = Math.abs(distance) <= step;
    this.view.x = arrived ? x : this.view.x + Math.sign(distance) * step;
    this.view.y = this.ceilingY;
    return arrived;
  }

  /** Back on the floor, right way up: dragged down, or the trip was cut short. */
  private leaveCeiling(fall: boolean): void {
    if (this.mode !== "ceiling" && !this.ceiling) return;
    this.ceiling = null;
    this.fetch = null;
    this.figure.rotation = 0;
    if (fall) {
      this.launch(0, 0);
    } else {
      this.view.y = this.groundY;
      this.enterIdle();
    }
  }

  private cancelFetch(): void {
    if (this.mode === "ceiling") this.leaveCeiling(true);
    this.spillPending = false;
    this.glassGone = false;
    this.glass.refill();
    if (this.fetch) {
      const wasAway = this.fetch.phase === "away" || this.fetch.phase === "leaving";
      const { side, home } = this.fetch;
      const ownWay = this.trip !== undefined;
      this.endTravel();
      this.fetch = null;
      if (ownWay) {
        this.view.x = home;
        this.view.y = this.groundY;
      } else if (wasAway) {
        const span = this.screens.span;
        this.view.x = side < 0 ? span.left + 160 : span.right - 160;
        this.view.y = this.groundY;
      }
      if (this.mode === "fetching") this.enterIdle();
    }
  }

  // --- Cursor mischief ---------------------------------------------------

  /** The cursor is in the belly: the core moves the pet with the mouse. */
  private carryTo(target: Point): void {
    const mouth = this.grip();
    const dx = target.x - mouth.x;
    if (this.belly === "full") {
      if (this.mode !== "carried") this.mode = "carried";
      this.view.x += dx;
      this.view.y = Math.min(this.view.y + target.y - mouth.y, this.groundY);
      const swing = clamp(dx * 0.04, -0.5, 0.5);
      this.body.rotation += (swing - this.body.rotation) * 0.3;
      if (Math.random() < 0.01) this.say(this.line("carried"), 1500);
    } else if (this.belly === "heavy") {
      this.view.x += dx; // Waddles sideways, but never leaves the floor.
      this.view.y = this.groundY;
    }
  }

  /** Back to an empty belly; a pet left in the air falls down. */
  private digest(): void {
    this.belly = "empty";
    this.pretending = false;
    this.swallowed.visible = false;
    this.body.cursor = "grab";
    const aloft = this.mode === "carried" || (this.mode !== "flying" && this.view.y < this.groundY - 1);
    if (!aloft) return;
    // A weightless pet stays wherever it was left.
    if (this.traits.floats) {
      this.float.reset();
      this.glide(0, 0);
    } else this.launch(0, 0);
  }

  /** Draws how the pet pulls the cursor in, in its own style. */
  private updateInhale(): void {
    const g = this.inhaleFx.clear();
    const seal = this.sealed;
    if (seal && (this.belly === "full" || this.belly === "heavy")) {
      const { x, y } = this.grip();
      seal.hold(g, { x: x + 4, y: y + 7 }, this.clockMs, this.effects);
      return;
    }
    if (seal && this.belly === "inhaling" && this.cursor) {
      seal.pull(g, this.cursor, this.grip(), this.clockMs, this.effects);
      return;
    }
    if (this.binds && (this.belly === "full" || this.belly === "heavy")) {
      // The sealed cursor floats in a pulsing orb at the staff's tip.
      const { x, y } = this.grip();
      const r = 15 + Math.sin(this.clockMs / 260) * 1.5;
      g.circle(x + 4, y + 7, r)
        .fill({ color: 0xb48cff, alpha: 0.18 })
        .stroke({ width: 2, color: 0xd9c4ff, alpha: 0.9 })
        .circle(x + 4, y + 7, r + 5)
        .stroke({ width: 1, color: 0xffe7a3, alpha: 0.5 });
      for (let i = 0; i < 3; i++) {
        const a = this.clockMs / 500 + (i * Math.PI * 2) / 3;
        g.circle(x + 4 + Math.cos(a) * (r + 5), y + 7 + Math.sin(a) * (r + 5), 1.8).fill(0xffe7a3);
      }
      return;
    }
    if (this.belly !== "inhaling" || !this.cursor) return;
    const from = this.cursor;
    const to = this.grip();
    const dx = to.x - from.x;
    const dy = to.y - from.y;
    const length = Math.hypot(dx, dy) || 1;
    const nx = -dy / length;
    const ny = dx / length;
    const t = this.clockMs;
    const along = (f: number, wave = 0): Point => ({ x: from.x + dx * f + nx * wave, y: from.y + dy * f + ny * wave });

    switch (this.character.inhale) {
      case "tongue":
      case "goo": {
        const color = this.character.inhale === "goo" ? (this.traits.goo ?? 0xa7c8ec) : PALETTE.tongue;
        const width = this.character.inhale === "goo" ? 9 : 6;
        g.moveTo(to.x, to.y);
        for (let i = 1; i <= 12; i++) {
          const p = along(1 - i / 12, Math.sin(t / 90 + i) * (this.character.inhale === "goo" ? 4 : 1.5));
          g.lineTo(p.x, p.y);
        }
        g.stroke({ width, color, cap: "round", join: "round", alpha: 0.9 })
          .circle(from.x, from.y, width * 0.8)
          .fill(color);
        break;
      }
      case "magic":
      case "bind":
        g.moveTo(from.x, from.y)
          .lineTo(to.x, to.y)
          .stroke({ width: 8, color: 0xb48cff, alpha: 0.25 })
          .moveTo(from.x, from.y)
          .lineTo(to.x, to.y)
          .stroke({ width: 2, color: 0xffffff, alpha: 0.8 })
          .circle(from.x, from.y, 14 + Math.sin(t / 80) * 3)
          .stroke({ width: 2, color: 0xb48cff });
        if (Math.random() < 0.3) this.effects.sparkles(from, 1, 12);
        break;
      case "vortex":
        for (let i = 0; i < 3; i++) {
          const start = t / 120 + (i * Math.PI * 2) / 3;
          g.arc(from.x, from.y, 12 + i * 7, start, start + 1.6).stroke({ width: 2, color: 0x9cb7d6, alpha: 0.8 });
        }
        break;
      case "spectral":
        for (let i = 0; i < 3; i++) {
          g.moveTo(from.x, from.y);
          for (let k = 1; k <= 10; k++) {
            const p = along(k / 10, Math.sin(k + t / 120 + i * 2) * (8 - k * 0.6));
            g.lineTo(p.x, p.y);
          }
          g.stroke({ width: 3, color: 0xb9aaff, alpha: 0.45, cap: "round" });
        }
        break;
      case "gravity":
        // A gravity well: rings closing in on the cursor, and stones spiralling into the mouth.
        for (let i = 0; i < 2; i++) {
          const f = 1 - ((t / 600 + i / 2) % 1);
          g.circle(from.x, from.y, 8 + f * 26).stroke({ width: 2, color: 0x7b8498, alpha: 0.7 * (1 - f) });
        }
        for (let i = 0; i < 9; i++) {
          const f = (t / 900 + i / 9) % 1;
          const a = t / 160 + i * 2.4;
          const p = along(f, Math.sin(a) * 20 * (1 - f));
          const r = (6.5 - f * 3) * (0.8 + (i % 3) * 0.2);
          const turned = [0, 1.1, 2.3, 3.4, 4.9].flatMap((k) => [p.x + Math.cos(a + k) * r, p.y + Math.sin(a + k) * r]);
          g.poly(turned)
            .fill(STONE_TONES[i % 3].body)
            .stroke({ width: 1.8, color: STONE_TONES[i % 3].line, join: "round" });
        }
        break;
      case "breath":
        for (let i = 0; i < 4; i++) {
          const f = (t / 350 + i / 4) % 1;
          const a = along(f, Math.sin(i * 2.1) * 12);
          const b = along(Math.min(1, f + 0.12), Math.sin(i * 2.1) * 10);
          g.moveTo(a.x, a.y)
            .lineTo(b.x, b.y)
            .stroke({ width: 2, color: 0xffffff, alpha: 0.75 * (1 - f), cap: "round" });
        }
        break;
    }
  }

  // --- Hobbies, chat and curiosity ------------------------------------

  /** Asks whether you want to see the ultimate, when it's a good moment. True if it just did. */
  private offerUltimate(deltaMs: number): boolean {
    if (!this.speech || !hasUnlocked(this.level, "special")) return false;
    // Asking about it only makes sense to somebody who can answer.
    if (!this.offer.due(deltaMs, this.untouchedMs < PRESENT_MS)) return false;
    if (this.mode !== "idle" || this.bubble.busy || this.menu.isOpen || this.pendingSpecialMs > 0) return false;
    this.ask(offerQuestion(this.character.id), OFFER_MS, "offer");
    this.offer.asked();
    return true;
  }

  /**
   * Cuts off whatever is being said or waiting to be. An unanswered reminder
   * asks again by itself afterwards.
   */
  private hush(): void {
    this.bubble.clear();
  }

  /** Puts the question about the ultimate away for something more urgent. That was today's. */
  private dropOffer(): void {
    this.bubble.drop("offer");
    if (this.bubble.tag === "offer") this.bubble.hide();
  }

  private updateSchedule(deltaMs: number): void {
    if (this.pendingSpecialMs > 0) {
      this.pendingSpecialMs -= deltaMs;
      // In your hand or in the air: it goes once it's back on its feet.
      const busy = this.mode === "dragging" || this.mode === "flying" || this.mode === "fetching";
      if (this.pendingSpecialMs <= 0 && busy) this.pendingSpecialMs = 600;
      else if (this.pendingSpecialMs <= 0) this.perform("special");
    }
    if (this.pendingDanceMs > 0) {
      this.pendingDanceMs -= deltaMs;
      if (this.pendingDanceMs <= 0) this.perform("dance");
    }
    if (this.pendingFinaleMs > 0) {
      this.pendingFinaleMs -= deltaMs;
      if (this.pendingFinaleMs <= 0) this.perform("finale");
    }
    if (this.chosen.form) this.shiftInMs -= deltaMs;
    if (this.nap) {
      // Moved, or something came up that needs it: the nap's over.
      if (this.mode !== "idle" || !this.settled || this.belly !== "empty") this.wake();
      else if ((this.nap.ms -= deltaMs) <= 0) this.endNap();
      return;
    }
    // A nap doesn't stop the clock: the pet wakes up for whatever comes next.
    // (It used to, and a pet that never walks slept its whole life away.)
    if (!this.canChat(true) || this.paused) return;
    // Working together, or nobody there to see it: no hobbies or chatter.
    if (this.focusing || this.watching || this.wantsFocus || this.movieAsked || this.away) return;
    if (
      this.shiftInMs <= 0 &&
      this.mode === "idle" &&
      !this.sitting &&
      !this.bubble.busy &&
      !hasPetImage(this.chosen.id)
    ) {
      this.changeShape();
      return;
    }
    this.updateFidget(deltaMs);
    if (this.offerUltimate(deltaMs)) return;

    // Never in the middle of a sentence: it waits until you've read it.
    if (this.napPlan.due && this.mode === "idle" && !this.bubble.busy && !this.stone && !this.float.isUp) {
      this.napPlan.tick();
      this.startNap();
      return;
    }
    // Told to sit, it sits: tricks wait until it's up again.
    if (this.hobbyPlan.due && !this.sitting && !this.bubble.busy) {
      this.hobbyPlan.tick();
      // Now and then the ultimate instead, rarer than the hobbies.
      if (
        this.surpriseUltimate &&
        hasUnlocked(this.level, "special") &&
        !this.offer.closed &&
        Math.random() < AUTO_SPECIAL_CHANCE
      )
        this.perform("special");
      else this.doTrick();
      return;
    }
    if (this.subPlan.due && this.mode === "idle" && !this.sitting && !this.stone && !this.float.isUp) {
      if (!this.bubble.busy && movesOf(this.character.id).subHobbies) {
        this.subPlan.tick();
        this.doSubHobby();
        return;
      }
    }

    this.chatterInMs -= deltaMs;
    if (this.chatterInMs <= 0) {
      this.chatterInMs = randomBetween(...CHATTER_MINUTES) * 60_000 * this.temper.pace;
      this.chat();
    }
  }

  /** Little signs of life while it stands around. */
  private updateFidget(deltaMs: number): void {
    if (this.mode !== "idle" || this.asleep || this.activity || this.bubble.visible || this.dizzyMs > 0) return;
    this.fidgetInMs -= deltaMs;
    if (this.fidgetInMs > 0) return;
    // A rock fidgets too. At a rock's pace.
    this.fidgetInMs = randomBetween(...FIDGET_MS) * (this.traits.walks ? 1 : 3);
    this.activity = startFidget(this.handle);
    this.fidgeting = this.activity !== null;
  }

  /** Does one of its hobbies: `asked` for by a tester, or whichever it feels like. */
  private doTrick(record = true, asked?: number): void {
    if (this.presence !== "here") return;
    if (this.belly !== "empty" || this.mode === "dragging" || this.mode === "flying" || this.mode === "fetching")
      return;
    this.wake();
    this.cancelActivity();
    this.enterIdle();
    // Each shape has its own hobbies: a tester asking for one gets the shape it needs.
    if (asked !== undefined) this.takeShape(asked >= movesOf(this.chosen.id).hobbies.length);
    const own = movesOf(this.character.id).hobbies;
    const hobbies = (this.shifted && formHobbies(this.character.id)) || own;
    // Once in a while, something bigger than a hobby.
    const { encore } = movesOf(this.character.id);
    let play: Move["play"];
    if (asked !== undefined) {
      play = hobbies[(this.shifted ? asked - own.length + hobbies.length : asked) % hobbies.length].play;
    } else if (!this.shifted && encore && Math.random() < ENCORE_CHANCE) {
      play = encore;
    } else {
      const list = `hobby:${this.character.id}${this.shifted ? ":form" : ""}`;
      play = this.cycle.next(list, hobbies, ({ name }) => name)!.play;
    }
    this.activity = play(this.handle);
    this.focusing = false;
    this.musing = record && asked === undefined;
    if (record) this.record("trick");
  }

  /** A little game of its own: `asked` for by a tester, or the next in line. */
  private doSubHobby(asked?: number): void {
    if (this.presence !== "here") return;
    if (this.belly !== "empty" || this.mode === "dragging" || this.mode === "flying" || this.mode === "fetching")
      return;
    const games = movesOf(this.character.id).subHobbies;
    if (!games) return;
    this.wake();
    this.cancelActivity();
    this.enterIdle();
    const game =
      asked !== undefined
        ? games[asked % games.length]
        : this.cycle.next(`sub:${this.character.id}`, games, ({ name }) => name)!;
    this.activity = game.play(this.handle);
  }

  /** A hobby it chose just ran its course: now and then, a word of its own about things. */
  private afterHobby(): void {
    if (!this.musing) return;
    this.musing = false;
    if (Math.random() >= AFTERTHOUGHT_CHANCE || !this.speech || !this.canChat() || this.bubble.busy) return;
    const line = this.ownLine(new Date());
    this.say(line, readingMs(line), true);
  }

  private cancelActivity(): void {
    if (!this.activity) return;
    this.musing = false;
    this.activity.cancel();
    this.endActivity();
  }

  private endActivity(): void {
    this.activity = null;
    this.focusing = false;
    this.watching = false;
    this.fidgeting = false;
    Object.assign(this.pose, NEUTRAL_POSE);
    if (this.presence === "leaving") {
      this.presence = "gone";
      this.view.visible = false;
      this.bubble.clear();
    } else if (this.presence === "arriving") {
      this.presence = "here";
    }
    if (this.mode === "idle") this.view.y = this.groundY;
  }

  /** Opens a question with answers to click. */
  private ask(question: Question, durationMs?: number, tag: string | null = null): void {
    if (!this.speech || this.menu.isOpen) return;
    this.wake();
    this.react({ eyes: "wide", mouth: "smile", brows: "raised" }, 1200);
    this.effects.emote(this.headTop(), "?");
    this.bubble.ask(
      question.text,
      question.choices.map((choice) => ({
        label: choice.label,
        kind: choice.kind,
        onPick: () => {
          this.record("chat");
          const reply = typeof choice.reply === "function" ? choice.reply() : choice.reply;
          this.say(reply, 3500);
          if (choice.expression) this.react(choice.expression, 2500);
          if (choice.expression?.eyes === "heart") {
            for (let i = 0; i < 3; i++)
              this.effects.heart({ x: this.headTop().x + randomBetween(-20, 20), y: this.headTop().y });
          }
          if (choice.action === "drink") this.options.onDrink();
          if (choice.action === "special") this.pendingSpecialMs = 1800;
          if (choice.action === "refuse") {
            this.offer.refused();
            sounds.play("sigh");
            this.effects.drip(this.headTop());
          }
        },
      })),
      durationMs,
      tag,
      this.paint(tag === "offer" ? OFFER_COLOR : QUESTION_COLOR),
    );
    this.nextLineMs = 20_000;
  }

  /** The pet's menu, on a double-click or a right click. */
  private openMenu(): void {
    if (this.menu.isOpen) {
      this.menu.close();
      return;
    }
    this.wake();
    this.hop();
    this.bubble.clear(); // Out of the way of the buttons.
    this.react({ eyes: "sparkle", mouth: "smile", brows: "raised" }, 1500);
    // Hobbies and dances happen on their own, and the ultimate when the pet
    // offers it: anything else comes out of the bag.
    const unlessBusy = (action: () => void) => (): void => this.unlessBusy(action);
    const items: MenuItem[] = [
      {
        icon: "drop",
        label: "Drink water",
        onPick: () => {
          this.say("Yay! Good human! 💧", 2000);
          this.options.onDrink();
        },
      },
      { icon: "chat", label: "Talk", onPick: unlessBusy(() => this.talk()) },
      { icon: "hug", label: "Cuddle", onPick: () => this.comfort() },
      this.wantsFocus
        ? { icon: "sleep", label: "Stop working", onPick: () => this.stopFocus() }
        : { icon: "laptop", label: "Work with me", onPick: unlessBusy(() => this.startFocus()) },
      this.watching || this.movieAsked
        ? { icon: "popcorn", label: "Stop watching", onPick: () => this.stopWatching() }
        : this.sitting
          ? { icon: "standUp", label: "Stand up", onPick: unlessBusy(() => this.toggleSit()) }
          : {
              icon: this.hasThrone ? "throne" : "sofa",
              label: "Sit down",
              onPick: unlessBusy(() => this.toggleSit()),
            },
    ];
    if (!this.watching && !this.movieAsked)
      items.push({ icon: "popcorn", label: "Watch with me", onPick: unlessBusy(() => this.startWatching()) });
    for (const [item, icon, label] of BAG_BUTTONS)
      if (this.bag[item] > 0) items.push({ icon, label, count: this.bag[item], onPick: () => void this.use(item) });
    if (this.mastered)
      items.push({ icon: "crown", label: "Grand finale", onPick: unlessBusy(() => this.perform("finale")) });
    items.push({ icon: "gear", label: "Settings", onPick: () => this.options.onOpenSettings() });
    // A master's name says it all: it shines.
    const heading = this.mastered ? this.character.name : `${this.character.name} · ${L("Lv", "Nv")} ${this.level}`;
    sounds.play("click");
    const area = this.screens.areaAt(this.view.x);
    this.menu.open(
      items,
      heading,
      this.levelProgress,
      this.character.height * this.figure.scale.y,
      this.halfWidth * 2,
      {
        left: this.view.x - area.x,
        right: area.x + area.width - this.view.x,
        top: this.view.y - area.y,
      },
      this.mastered,
    );
  }

  /** Enough films for now: it won't sit down again until something else is on. */
  private stopWatching(): void {
    this.cancelActivity();
    this.movieAsked = false;
    this.moviePassed = true;
    this.say(pick(this.fresh(MOVIE_BYE)), 2500);
  }

  /** Does what the user asked for, unless a reminder comes first. */
  private unlessBusy(action: () => void): void {
    if (this.task && this.mood === "calm") this.say("Your reminder first! ⏰");
    else if (!this.settled) this.say("Water first! 💧");
    else if (this.grudge) this.grudge.grumble();
    else if (this.belly === "empty") action();
  }

  /** How far into its current level the pet is (0 to 1), for the menu. */
  levelProgress = 0;

  /** Plays one of the moves the pet learned by levelling up. */
  private perform(move: "special" | "dance" | "finale", record = true): void {
    if (this.presence !== "here" || this.belly !== "empty") return;
    if (this.mode === "dragging" || this.mode === "flying" || this.mode === "fetching") return;
    this.wake();
    this.cancelActivity();
    this.hush();
    this.enterIdle();
    if (move !== "dance") this.collapse();
    this.activity =
      move === "special"
        ? movesOf(this.character.id).ultimate.play(this.handle)
        : move === "dance"
          ? happyDance(this.handle)
          : grandFinale(this.handle);
    this.focusing = false;
    if (!record) return;
    this.record("trick");
    if (move === "special") this.offer.seen();
  }

  private onAppSwitched(process: string, title: string): void {
    if (this.paused || this.clockMs - this.lastCommentMs < COMMENT_COOLDOWN_MS * this.temper.pace) return;

    // While waiting for a drink, switching apps gets called out.
    if (this.mood !== "calm" && this.belly === "empty" && Math.random() < this.temper.nag) {
      this.lastCommentMs = this.clockMs;
      this.react({ eyes: "half", mouth: "pout", brows: "sly", puffed: true }, 1500);
      this.say(this.line("nagApp"), 2500);
      return;
    }

    if (!this.curious || !this.canChat() || Math.random() > this.temper.comment) return;
    const kind = appKind(process);
    const own = kind ? this.persona?.apps[kind] : undefined;
    const line = own && Math.random() < OWN_VOICE ? pick(own) : commentOn(process, title);
    if (!line) return;
    this.lastCommentMs = this.clockMs;
    this.react({ eyes: "wide", mouth: "o", brows: "raised" }, 2200);
    this.effects.emote(this.headTop(), "?");
    if (process === "spotify.exe") for (let i = 0; i < 3; i++) this.effects.note(this.headTop());
    this.say(line, 4000);
    this.chatterInMs = Math.max(this.chatterInMs, 60_000); // One thing at a time.
  }

  /** Notices a frantic cursor, or one resting nearby. */
  private watchCursor(previous: Point | null, cursor: Point): void {
    if (!previous) return;
    const moved = Math.hypot(cursor.x - previous.x, cursor.y - previous.y);
    const now = this.clockMs;

    // Shaking the mouse around to find the cursor.
    this.cursorTrail = [...this.cursorTrail.filter((p) => now - p.time < 1500), { x: cursor.x, time: now }];
    let reversals = 0;
    for (let i = 2; i < this.cursorTrail.length; i++) {
      const a = this.cursorTrail[i - 1].x - this.cursorTrail[i - 2].x;
      const b = this.cursorTrail[i].x - this.cursorTrail[i - 1].x;
      if (Math.sign(a) !== Math.sign(b) && Math.abs(a) > 50 && Math.abs(b) > 50) reversals++;
    }
    if (reversals >= 4 && now - this.lastCursorShakeMs > 90_000 && this.canChat()) {
      this.lastCursorShakeMs = now;
      this.cursorTrail = [];
      this.noticeShaking();
    }

    // A cursor resting near the pet gets sniffed.
    const near = Math.abs(cursor.x - this.view.x) < 220 && Math.abs(cursor.y - (this.view.y - this.height / 2)) < 220;
    this.cursorStillMs = near && moved < 3 ? this.cursorStillMs + 120 : 0;
    if (
      this.cursorStillMs > 5000 &&
      now - this.lastSniffMs > 300_000 &&
      this.canChat() &&
      !this.bubble.visible &&
      this.curious &&
      this.temper.sniff
    ) {
      this.lastSniffMs = now;
      this.cursorStillMs = 0;
      this.sniff(cursor);
    }
  }

  private noticeShaking(): void {
    this.react({ eyes: "confused", mouth: "o", brows: "confused" }, 2000);
    this.effects.emote(this.headTop(), "?!");
    this.say(this.line("cursorShake"), 2500);
  }

  /** Goes over to see what the cursor is up to. */
  private sniff(cursor: Point): void {
    this.react({ eyes: "wide", mouth: "o", brows: "raised" }, 2000);
    this.effects.emote(this.headTop(), "?");
    this.say(this.line("sniff"), 2200);
    // Sat down, or hung up in the air: it only looks.
    if (!this.traits.walks || this.sitting || this.float.isUp) return;
    this.targetX = clamp(cursor.x, this.screens.span.left + EDGE_MARGIN, this.screens.span.right - EDGE_MARGIN);
    this.mode = "walking";
  }

  /** Whether the cursor is on the pet. The overlay can't tell when it leaves, so this goes by where it is. */
  private get touched(): boolean {
    if (!this.cursor) return false;
    const { x, y } = this.cursor;
    return Math.abs(x - this.view.x) < this.halfWidth && y < this.view.y + 8 && y > this.view.y - this.height - 8;
  }

  /** A ghost: the cursor passes right through it. */
  private phaseThrough(): void {
    if (this.belly !== "empty" || this.clockMs - this.lastPhaseLineMs < 15_000) return;
    this.lastPhaseLineMs = this.clockMs;
    const middle = this.body.toGlobal({ x: 0, y: -this.character.height / 2 });
    this.effects.ring(middle, 0xb9aaff, 50, 500, 2);
    this.effects.sparkles(middle, 6, 30, [0x8df0e4, 0xd9d2ff, 0xffffff]);
    this.react({ eyes: "happy", mouth: "laugh", brows: "none" }, 900);
    if (!this.bubble.visible) this.say(pick(LINES.ghostPhase), 2000);
  }

  // --- Sleep ---------------------------------------------------------

  /** A calm pet left alone long enough dozes off. */
  private updateSleep(deltaMs: number): void {
    // With somebody around by day it has its naps (see startNap). Left alone,
    // or in the middle of the night, it also just dozes off.
    const resting =
      (this.away || !inPetDay(new Date())) &&
      this.settled &&
      this.mode === "idle" &&
      (this.fidgeting || (!this.reaction && !this.activity && !this.bubble.visible));
    this.calmIdleMs = resting ? this.calmIdleMs + deltaMs * (this.away ? 3 : 1) : 0;
    if (this.calmIdleMs > SLEEP_AFTER_MS) this.asleep = true;
  }

  private wake(): void {
    this.asleep = false;
    this.calmIdleMs = 0;
    if (!this.nap) return;
    const { gear } = this.nap;
    this.nap = null;
    gear.view.destroy({ children: true });
    this.showHats();
  }

  /** Lies down for a real nap: a few minutes, bubble and all. */
  private startNap(quietly = false): void {
    this.cancelActivity();
    this.enterIdle();
    if (!quietly) this.say(this.cycle.next("nap:start", NAP_START, String)!, 3500);
    const gear = new NapGear(this.character);
    this.body.addChild(gear.view);
    this.nap = { ms: randomBetween(...NAP_MS), gear };
    this.showHats();
    this.asleep = true;
    this.snores = 0;
    this.nextSnoreMs = 1500;
  }

  /** Slept its fill: a yawn, and back to it. */
  private endNap(): void {
    this.wake();
    this.hop();
    this.react({ eyes: "squeeze", mouth: "o", brows: "raised" }, 1800);
    this.say(this.cycle.next("nap:end", NAP_END, String)!, 4500);
  }

  /** Poked in the middle of a nap: it has something to say about that. */
  private rouse(): void {
    this.wake();
    this.react(pick(ROUSED), 1600);
    const own = [
      ...(this.persona?.lines.wakeUp ?? []),
      ...(this.voice.moments.wakeUp ?? []),
      ...(this.reactions?.moments.wakeUp ?? []),
    ];
    this.say(this.cycle.next(`wake:${this.character.id}`, [...own, ...NAP_WAKE], String)!, 4000);
  }

  /** Stroked in its sleep: it likes that, and sleeps on. */
  private soothe(): void {
    const now = this.clockMs;
    this.lastPetMs = now;
    this.react({ eyes: "closed", mouth: "cat", brows: "none", blush: true }, 1800);
    const head = this.headTop();
    this.effects.heart({ x: head.x + randomBetween(-22, 22), y: head.y + randomBetween(-4, 6) });
    this.record("pet");
    if (now - this.lastPetLineMs <= PET_LINE_GAP_MS) return;
    this.lastPetLineMs = now;
    this.say(this.cycle.next("nap:pet", NAP_PET, String)!, 2400);
  }

  private poke(): void {
    this.hop();
    sounds.play(this.traits.walks ? "boing" : "pop");
    if (this.nap) {
      this.rouse();
    } else if (this.asleep) {
      this.wake();
      this.react({ eyes: "wide", mouth: "shout", brows: "worried" }, 900);
      this.say(this.line("wakeUp"));
    } else if (this.grudge && this.settled) {
      this.grudge.grumble();
    } else if (this.mood === "calm") {
      this.react({ eyes: "happy", mouth: "grin", brows: "none" }, 700);
      const named = this.userName
        ? [
            L(`Hi ${this.userName}! 💧`, `Oi, ${this.userName}! 💧`),
            L(`${this.userName}! Drink water! ...please? 🥺`, `${this.userName}! Bebe água! ...por favor? 🥺`),
          ]
        : [];
      const wary = this.feelingLine("poke", 0.6);
      if (wary) {
        this.react({ eyes: "wide", mouth: "wavy", brows: "worried" }, 900);
        this.say(wary);
        return;
      }
      this.say(
        this.turn([
          ...(this.persona?.lines.poke ?? LINES.poke),
          ...this.character.lines.poke,
          ...(this.voice.poke ?? []),
          ...named,
        ]),
      );
    } else {
      this.react({ eyes: "half", mouth: "pout", brows: "worried", puffed: true }, 900);
      this.say(this.line("pokeWhileWaiting"), 2500);
    }
  }

  private petted(): void {
    if (this.nap) return this.soothe();
    this.wake();
    if (this.grudge && this.settled) return this.grudge.grumble();
    const now = this.clockMs;
    this.petStreak = now - this.lastPetMs < PET_STREAK_GAP_MS ? this.petStreak + 1 : 1;
    this.lastPetMs = now;
    const head = this.headTop();
    const around = (): Point => ({ x: head.x + randomBetween(-22, 22), y: head.y + randomBetween(-4, 6) });

    // A different little reaction each time, never the same one twice in a row.
    let index = Math.floor(Math.random() * PET_REACTIONS.length);
    if (index === this.lastPetReaction) index = (index + 1) % PET_REACTIONS.length;
    this.lastPetReaction = index;
    const reaction = PET_REACTIONS[index];
    this.react(reaction.expression, 1600);
    switch (reaction.effect) {
      case "hearts":
        for (let i = 0; i < 3; i++) this.effects.heart(around());
        break;
      case "notes":
        for (let i = 0; i < 2; i++) this.effects.note(around());
        this.effects.heart(around());
        break;
      case "sparkles":
        this.effects.sparkles(head, 8, 26, [0xffd166, 0xff8fb8, 0xffffff]);
        break;
      case "wiggle":
        this.wobbleMs = 700;
        this.effects.heart(around());
        break;
      case "hop":
        this.hop();
        this.effects.heart(around());
        this.effects.star(around());
        break;
    }
    this.persona?.flair.petted?.(this.effects, head);
    this.record("pet");

    if (this.petStreak > 0 && this.petStreak % PET_STREAK === 0) {
      // A long petting session: it melts.
      this.react({ eyes: "heart", mouth: "cat", brows: "none", blush: true }, 2600);
      this.wobbleMs = 1200;
      for (let i = 0; i < 6; i++) this.effects.heart(around());
      this.effects.sparkles(head, 12, 36, [0xff8fb8, 0xffd6e8, 0xffffff]);
      this.lastPetLineMs = now;
      this.say(pick(LINES.pettedLots), 2200);
      return;
    }
    if (now - this.lastPetLineMs > PET_LINE_GAP_MS && Math.random() < 0.6) {
      this.lastPetLineMs = now;
      this.say(this.feelingLine("petted", 0.6) ?? this.line("petted"), 1800);
    }
  }

  // --- Looks -----------------------------------------------------------

  private react(expression: Expression, durationMs: number): void {
    this.reaction = { expression, remainingMs: durationMs };
  }

  /** The bubble color for something, unless the user keeps them all white. */
  private paint(color: number | undefined): number {
    return color !== undefined && this.bubbleColors ? color : BUBBLE_FILL;
  }

  private say(text: string, durationMs = 2500, mutable = false, color?: number): void {
    this.nextLineMs = LINE_EVERY_MS;
    if (!this.speech || this.mode === "ceiling") return;
    if (this.bubble.hasChoices) return; // Don't talk over an open question.
    if (this.menu.isOpen) return; // Nor over its own menu: the options stay readable.
    // The user's choice sets how long chatter stays; longer, important
    // messages (a level up, a warning) never get cut shorter than their own.
    const ms = this.messageMs === null ? durationMs : Math.max(this.messageMs, durationMs > 3000 ? durationMs : 0);
    const mute = mutable && this.options.onMute ? () => this.muteLine(text) : undefined;
    this.bubble.say(text, ms, mute, this.paint(color));
  }

  /** The user clicked the × on a line: it never comes back. */
  private muteLine(text: string): void {
    this.muted.add(text);
    this.options.onMute?.(text);
    this.react({ eyes: "normal", mouth: "wavy", brows: "worried", blush: true }, 2200);
    window.setTimeout(() => this.say(pick(MUTED_REPLIES), 2600), 350);
  }

  /** Picks what the face shows, from the most to the least urgent. */
  private expression(): Expression {
    if (this.binds && this.belly !== "empty") {
      // Casting, not eating: focused while pulling, smug once it's sealed.
      if (this.belly === "inhaling") return { eyes: "half", mouth: "smirk", brows: "focused" };
      if (this.reaction) return this.reaction.expression;
      return { eyes: "normal", mouth: "frown", brows: "angry" };
    }
    if (this.belly === "inhaling") return { eyes: "squeeze", mouth: "inhale", brows: "focused" };
    if (this.reaction) return this.reaction.expression;
    // It ate the cursor because it was ignored: cross, not pleased.
    if (this.belly !== "empty") return { eyes: "normal", mouth: "frown", brows: "angry", puffed: true };
    const rock = this.character.id === "rock";
    if (this.mode === "dragging") {
      if (rock) return { eyes: "half", mouth: "flat", brows: "none" };
      if (this.shakes.said) return { eyes: "dizzy", mouth: "wavy", brows: "worried", sweat: true };
      return this.mood === "calm"
        ? { eyes: "happy", mouth: "grin", brows: "none" }
        : { eyes: "wide", mouth: "shout", brows: "worried", sweat: true };
    }
    if (this.mode === "flying" && !this.grounded) return this.flyingExpression();
    if (this.mode === "splat") return { eyes: "dizzy", mouth: "wavy", brows: "none" };
    if (this.mode === "crash" && this.crash?.animation.expression) return this.crash.animation.expression;
    if (this.fetch) {
      return this.fetch.phase === "returning"
        ? { eyes: "normal", mouth: "smile", brows: "focused" }
        : { eyes: "teary", mouth: "wavy", brows: "worried", tears: this.fetch.phase === "sad" };
    }
    if (this.dizzyMs > 0) return { eyes: "dizzy", mouth: "flat", brows: "none" };
    if (this.asleep) {
      if (!this.nap) return { eyes: "closed", mouth: "smile", brows: "none" };
      // Deep asleep: its mouth falls open with each breath.
      const snoring = Math.sin(this.clockMs / 900) > 0.55;
      return { eyes: "closed", mouth: snoring ? "o" : "smile", brows: "none", blush: true };
    }
    if (this.mood === "calm" && this.feelings && !this.activity)
      return bondExpression(this.feelings.bond, this.style.expression, this.clockMs);
    return this.style.expression;
  }

  /** A little toss: thrilled all the way. Dropping from high up: terrified. */
  private flyingExpression(): Expression {
    const id = this.character.id;
    if (id === "rock") return { eyes: "half", mouth: "flat", brows: "none" };
    if (id === "ghost") return { eyes: "happy", mouth: "o", brows: "none" };
    const height = this.groundY - this.view.y;
    this.flightPeak = Math.max(this.flightPeak, height);
    if (isScaryFall(this.flightPeak, height, this.vy)) {
      if (!this.scaredSaid && height > 150) {
        this.scaredSaid = true;
        if (Math.random() < 0.6) this.say(this.line("scared"), 1200);
      }
      return { eyes: "tiny", mouth: "scream", brows: "worried", sweat: true };
    }
    // Too low to worry about: it enjoys the ride, or keeps the mood it was in.
    if (this.flightPeak < SCARED_HEIGHT) {
      return this.mood === "calm" ? { eyes: "happy", mouth: "laugh", brows: "none" } : this.style.expression;
    }
    if (this.vy < -0.3) {
      return this.mood === "calm"
        ? { eyes: "happy", mouth: "laugh", brows: "none" }
        : { eyes: "wide", mouth: "o", brows: "raised" };
    }
    return { eyes: "wide", mouth: "o", brows: "worried" };
  }

  /** What it's busy with, for pets drawn by the user with a pose for it. */
  private action(): Action | null {
    if (this.mode === "dragging") return "drag";
    if (this.mode === "splat" || this.mode === "crash") return "land";
    if (this.mode === "flying" && !this.grounded && this.flightPeak >= SCARED_HEIGHT) return "fall";
    if (this.asleep) return "sleep";
    if (this.mode === "walking" || this.mode === "fetching") return "walk";
    if (this.sipMs > 0) return "drink";
    if (this.mood === "reminding" && !this.reaction) return "ask";
    return this.mode === "gliding" || this.float.isUp ? "float" : null;
  }

  /** Which way it's going: -1 left, 1 right, 0 nowhere in particular. */
  private heading(): number {
    if (this.mode === "walking") return Math.sign(this.targetX - this.view.x);
    return this.mode === "dragging" && Math.abs(this.body.rotation) > 0.08 ? -Math.sign(this.body.rotation) : 0;
  }

  private updateFace(deltaMs: number): void {
    this.sipMs = Math.max(0, this.sipMs - deltaMs);
    if (this.reaction) {
      this.reaction.remainingMs -= deltaMs;
      if (this.reaction.remainingMs <= 0) this.reaction = null;
    }
    this.face.setAction(this.action(), this.heading());
    this.face.show(this.expression());
    this.talkMs = Math.max(0, this.talkMs - deltaMs);
    this.face.setTalking(this.talkMs > 0 && this.bubble.visible);

    // A face that sits to one side goes with the way it's heading.
    const moving =
      this.mode === "flying" ? (Math.abs(this.vx) > 0.15 ? this.vx : 0) : this.gait > 0 ? this.strideDir : 0;
    if (moving) this.faceSide = Math.sign(moving) * (this.mode === "ceiling" ? -1 : 1);
    // It leads the way on the move, so it never seems to walk backwards.
    this.face.turn(this.faceSide, deltaMs, this.gait);
    const glasses = this.outfit.getChildByLabel("glasses");
    if (glasses && this.character.face.facing) glasses.x = this.face.x;

    // Keep an eye on the cursor, unless sleeping. Gloop looks where it's going.
    if (this.chosen.form && this.gait > 0.3 && !this.asleep) {
      this.face.look(this.faceSide * 0.9, 0);
    } else if (this.cursor && !this.asleep) {
      const eyes = this.body.toGlobal({ x: 0, y: this.character.face.eyesY });
      this.face.look(clamp((this.cursor.x - eyes.x) / 150, -1, 1), clamp((this.cursor.y - eyes.y) / 150, -1, 1));
    } else {
      this.face.look(0, 0);
    }
    this.face.update(deltaMs);
  }

  /** Combines breathing, walking, squash, hop, leaning and hobby poses into one. */
  /**
   * Whether it's on its cushion right now. It gets up only for what needs its
   * legs (a trick, a ride in your hand) and sits back down after: told to sit,
   * it stays sat until told to stand.
   */
  private get seated(): boolean {
    return (
      (this.sitting || this.watching || this.nap !== null) &&
      this.mode === "idle" &&
      this.belly === "empty" &&
      (!this.activity || this.fidgeting || this.watching) &&
      !this.float.isUp
    );
  }

  /** Sits down, or gets back up. */
  private toggleSit(): void {
    this.sitting = !this.sitting;
    this.hop();
    sounds.play("pop");
    if (!this.sitting) {
      this.react({ eyes: "wide", mouth: "smile", brows: "raised" }, 1400);
      this.say(pick(this.fresh(STAND_LINES)), 2200);
      return;
    }
    if (this.mode === "walking") this.enterIdle();
    this.react({ eyes: "happy", mouth: "smile", brows: "none", blush: true }, 1800);
    const royal = this.hasThrone && Math.random() < 0.6;
    this.say(royal ? pick(this.fresh(THRONE_LINES)) : (SIT_LINES[this.character.id] ?? SIT_LINES.mochi), 2800);
    if (this.hasThrone) sounds.play("chime");
  }

  /** Whether it sits on a throne: a master's, unless the user prefers the cushion. */
  private get hasThrone(): boolean {
    return this.likesThrone && this.level >= MAX_PET_LEVEL;
  }

  /** Its cushion, or a throne for a master (who naps on the cushion all the same). */
  private makeSeat(): void {
    this.throneUnder = this.hasThrone && !this.nap;
    const { half } = seatOf(this.character);
    this.cushion.destroy({ children: true });
    const height = Math.max(this.character.height, this.character.crown ?? 0);
    this.cushion =
      this.throneUnder && hasRoyalThrone(this.chosen.id)
        ? drawRoyalThrone(half, this.chosen.id, height)
        : this.throneUnder
          ? drawThrone(half, this.character.color, height)
          : drawCushion(half, this.character.color);
    this.cushion.visible = false;
    this.figure.addChildAt(this.cushion, 0);
  }

  private updateSeat(deltaMs: number): void {
    // Watching, it goes a little see-through, so it never gets in the way of the film.
    const faded = this.watching && this.mode === "idle" && this.mood === "calm" ? WATCH_ALPHA : 1;
    const step = deltaMs / 1200;
    this.figure.alpha += clamp(faded - this.figure.alpha, -step, step);
    // The throne is swapped for the cushion to nap, and comes back once it's out of sight or sat on again.
    const throne = this.hasThrone && !this.nap;
    if (throne !== this.throneUnder && (this.nap || this.sitting || this.seat === 0)) this.makeSeat();
    const goal = this.seated ? 1 : 0;
    this.seat += clamp(goal - this.seat, -deltaMs / SEAT_MS, deltaMs / SEAT_MS);
    this.cushion.visible = this.seat > 0;
    // It pops up under the pet, and squashes a little under its weight.
    const pop = Math.min(1, this.seat * 1.6);
    this.cushion.scale.set(pop * (1 + Math.sin(this.seat * Math.PI) * 0.12), pop);
  }

  private updatePose(deltaMs: number): void {
    let scaleX = 1;
    let scaleY = 1;
    let offsetY = 0;
    let lean = 0;
    const squish = this.traits.squish;

    if (this.mode === "idle") {
      const breath =
        Math.sin(this.clockMs / (this.asleep ? 900 : 400)) * (this.asleep ? 0.035 : 0.02) * Math.min(1.5, squish + 0.2);
      scaleY += breath;
      scaleX -= breath / 2;
      // Nodding in its sleep.
      if (this.nap) lean += Math.sin(this.clockMs / 1700) * 0.035;
      if (this.belly === "empty" && !this.activity) {
        if (this.style.tapsFoot) lean += Math.sin(this.clockMs / 140) > 0.3 ? 0.04 : 0; // tap, tap, tap...
        if (this.style.bounces) offsetY -= Math.max(0, Math.sin(this.clockMs / 160)) * 3;
      }
    }

    // Getting around, each its own way; eased, so stopping mid-hop isn't a jolt.
    const moving = this.striding && this.pose.hover < 2 ? 1 : 0;
    this.striding = false;
    const ease = deltaMs / GAIT_BLEND_MS;
    this.gait += clamp(moving - this.gait, -ease, ease);
    this.lift = 0;
    if (this.gait > 0) {
      const stride = strideAt(this.character.gait ?? this.character.id, this.strideMs, this.strideDir);
      this.lift = stride.lift * this.gait;
      offsetY -= this.lift;
      lean += stride.lean * this.gait;
      scaleX += (stride.scaleX - 1) * this.gait;
      scaleY += (stride.scaleY - 1) * this.gait;
    } else {
      this.strideMs = 0;
    }

    // Floaters bob up and down.
    if (this.traits.hover > 0 && this.mode !== "dragging") offsetY -= Math.sin(this.clockMs / 500) * 5;

    if (this.belly === "inhaling") {
      // Leaning in with the mouth wide open, wobbling with effort.
      const towardsCursor = this.cursor ? (this.cursor.x - this.view.x) / 250 : 0;
      lean += clamp(towardsCursor, -0.3, 0.3) + Math.sin(this.clockMs / 45) * 0.03;
      scaleX += 0.05;
    } else if (this.belly !== "empty" && !this.binds) {
      // A round, full belly.
      scaleX += 0.1;
      scaleY -= 0.05;
    }

    if (this.wobbleMs > 0) lean += Math.sin(this.clockMs / 35) * 0.08;
    if (this.dizzyMs > 0) lean += Math.sin(this.clockMs / 100) * 0.12;

    if (this.stone) {
      const towards = this.cursor && this.cursor.x < this.view.x ? -1 : 1;
      const windup = this.stone.windup;
      this.stone.update(deltaMs);
      // Leans back with the stone, then snaps forward as it lets go.
      if (windup > 0 && this.stone.windup === 0) this.leanKick = towards * 0.4;
      lean -= towards * 0.24 * this.stone.windup;
      if (this.stone.done) this.stone = null;
    }
    this.leanKick *= Math.pow(0.002, deltaMs / 1000); // Fades out in a fraction of a second.
    lean += this.leanKick;

    if (this.squash.ms > 0) {
      this.squash.ms = Math.max(0, this.squash.ms - deltaMs);
      const s = (this.squash.ms / SQUASH_MS) * this.squash.strength;
      if (this.squash.axis === "y") {
        scaleY -= 0.3 * s;
        scaleX += 0.25 * s;
      } else {
        scaleX -= 0.3 * s;
        scaleY += 0.2 * s;
      }
    }
    if (this.jiggle > 0.002) {
      const wave = Math.sin(this.clockMs / 55) * this.jiggle;
      scaleX += wave;
      scaleY -= wave;
    }

    if (this.mode === "splat") {
      // Flat against the wall; a slime bursts over it like water instead.
      const flat = this.traits.goo ? wallSplat(SLIME_SPLAT_MS - this.splat.ms, SLIME_SPLAT_MS) : BUMP_SPLAT;
      scaleX *= flat.x;
      scaleY *= flat.y;
    }

    if (this.hopMs > 0) {
      this.hopMs = Math.max(0, this.hopMs - deltaMs);
      const progress = 1 - this.hopMs / HOP_MS;
      offsetY -= Math.sin(progress * Math.PI) * 28;
      if (this.hopMs === 0) this.squashNow("y", 0.5); // Landing.
    }

    this.updateSeat(deltaMs);
    if (this.seat > 0) {
      const { drop, spread } = seatOf(this.character);
      offsetY += (drop - (this.throneUnder ? THRONE_LIFT : 0)) * this.seat;
      scaleX += spread * this.seat;
      scaleY -= spread * this.seat;
    }

    // Asleep, it goes soft and tips over to one side.
    this.slump = clamp(this.slump + (this.nap ? deltaMs : -deltaMs * 3) / SLUMP_MS, 0, 1);
    scaleX *= 1 + (SLUMP.scaleX - 1) * this.slump;
    scaleY *= 1 + (SLUMP.scaleY - 1) * this.slump;
    lean += SLUMP.lean * this.slump;

    // Hobby poses on top.
    scaleX *= this.pose.scaleX;
    scaleY *= this.pose.scaleY;
    // Stone doesn't bend, whatever hits it.
    if (this.traits.rigid) scaleX = scaleY = 1;
    offsetY -= this.pose.hover / Math.max(0.01, this.figure.scale.y);
    lean += this.pose.lean;
    // Leaning tips it over the edge of its base, instead of through the floor.
    offsetY -= Math.abs(Math.sin(lean)) * this.traits.base;

    if (this.shakeMs > 0) {
      this.view.x += randomBetween(-1.5, 1.5);
    }

    // Spin around the middle in the air, lean from the feet on the ground.
    const spinning =
      this.mode === "flying" ||
      this.mode === "gliding" ||
      this.mode === "dragging" ||
      this.mode === "carried" ||
      this.mode === "splat";
    const turning = spinning || this.pose.spin !== 0;
    const pivot = turning ? this.character.height / 2 : 0;
    this.body.pivot.set(0, -pivot);
    this.body.scale.set(scaleX * (this.character.wide ?? 1), scaleY);
    this.body.position.set(
      this.mode === "splat" ? this.splat.side * this.halfWidth * (this.traits.goo ? 1 - scaleX : 0.5) : 0,
      offsetY - pivot * (spinning ? 1 : scaleY),
    );
    if (!spinning) this.body.rotation = lean + this.pose.spin;
    if (this.mode === "splat") this.body.rotation = 0;

    if (this.mode === "crash" && this.crash) {
      // The crash shapes the body on its own.
      const pose = this.crash.animation.pose;
      const middle = this.character.height * pose.pivot;
      this.body.pivot.set(0, -middle);
      this.body.scale.set(pose.scaleX * (this.character.wide ?? 1), pose.scaleY);
      this.body.position.set(pose.x, pose.y - middle * pose.scaleY);
      this.body.rotation = pose.rotation;
      this.body.alpha = pose.alpha;
      this.glass.alpha = pose.alpha;
      return;
    }

    // A ghost turns see-through while the cursor is on it.
    let alpha = this.pose.alpha;
    if (this.character.id === "ghost") {
      const veiled = this.mode === "dragging" || this.touched ? 1 : 0;
      this.veil += clamp(veiled - this.veil, -deltaMs / VEIL_MS, deltaMs / VEIL_MS);
      alpha *= 0.95 - 0.5 * this.veil;
    }
    this.body.alpha = alpha;
    this.glass.alpha = alpha;
  }

  /** Lets a pet with moving parts move them, from how far the body went since the last frame. */
  private animateBody(deltaMs: number): void {
    const scale = Math.max(0.01, this.figure.scale.y);
    // On the ceiling it's upside down, and so are its directions.
    const flip = this.mode === "ceiling" ? -1 : 1;
    const at = { x: this.view.x, y: this.view.y - this.pose.hover };
    const from = this.bodyWas ?? at;
    this.bodyWas = at;
    this.character.animate?.(this.body, {
      deltaMs,
      dx: ((at.x - from.x) / scale) * flip,
      dy: ((at.y - from.y) / scale) * flip,
      gait: this.gait,
      lift: this.lift,
      airborne: AIRBORNE.has(this.mode) || this.float.isUp || this.pose.hover > 2 || this.hopMs > 0,
      asleep: this.asleep,
      step: strideStep(this.character.gait ?? this.character.id, this.strideMs),
      feeling: this.mood !== "calm" || !!this.reaction || AIRBORNE.has(this.mode),
      casting: this.face.expression?.brows === "focused",
      seat: Math.max(this.seat, this.pose.sit),
    });
  }

  private updateEffects(deltaMs: number): void {
    if (this.asleep) {
      this.nextSnoreMs -= deltaMs;
      if (this.nextSnoreMs <= 0) {
        const head = this.headTop();
        const at = { x: head.x + 18, y: head.y + 10 };
        if (this.nap) {
          const [size, glyph] = NAP_ZS[this.snores++ % NAP_ZS.length];
          this.effects.snore(at, size, glyph);
          this.nextSnoreMs = 1100;
        } else {
          this.effects.snore(at);
          this.nextSnoreMs = 1400;
        }
      }
      // The bubble bursting gives it a little jolt, and it sleeps on.
      if (this.nap?.gear.update(deltaMs)) this.squashNow("y", 0.25);
    }

    if (this.dizzyMs > 0 || this.mode === "splat") {
      this.nextStarMs -= deltaMs;
      if (this.nextStarMs <= 0) {
        const head = this.headTop();
        this.effects.star({ x: head.x + randomBetween(-25, 25), y: head.y + randomBetween(-5, 10) });
        this.nextStarMs = 150;
      }
    }

    this.updateTrail(deltaMs);

    // Soft wind streaks rushing past while falling or flying fast.
    if (this.mode === "flying" && !this.grounded) {
      const speed = Math.hypot(this.vx, this.vy);
      this.nextWindMs -= deltaMs;
      if (speed > 0.3 && this.nextWindMs <= 0) {
        this.nextWindMs = clamp(90 / speed, 30, 140);
        const center = { x: this.view.x, y: this.view.y - this.height / 2 };
        this.effects.wind(center, this.vx, this.vy, this.halfWidth + 10);
      }
    }
  }

  /** Level 50: every pet leaves a trail of its own behind when thrown. */
  private updateTrail(deltaMs: number): void {
    const thrown = (this.mode === "flying" && !this.grounded) || this.mode === "gliding";
    if (!thrown || Math.hypot(this.vx, this.vy) < 0.12 || !hasUnlocked(this.level, "stardust")) return;
    if (this.trail?.pet !== this.character.id) this.trail = new Trail(this.effects, this.character.id);
    this.trail.update(
      deltaMs,
      { x: this.view.x, y: this.view.y - this.height / 2 },
      this.vx,
      this.vy,
      this.halfWidth,
      // A little larger than life: it's over in a blink.
      this.figure.scale.x * 1.3,
    );
  }

  private updateSpeech(deltaMs: number): void {
    if (this.style.lines.length > 0 && this.belly === "empty" && this.mode !== "fetching") {
      this.nextLineMs -= deltaMs;
      if (this.nextLineMs <= 0) {
        const [few, many] = sipsFor(this.servingMl);
        const amount = L(
          `Time for ${this.servingMl} ml! 💧\nThat's about ${few}-${many} sips.`,
          `Hora de ${this.servingMl} ml! 💧\nDá uns ${few}-${many} goles.`,
        );
        const useAmount = this.mood === "reminding" && this.servingMl > 0 && Math.random() < 0.5;
        this.say(useAmount ? amount : this.moodLine(), LINE_EVERY_MS + 500);
      }
    }

    this.bubble.update(deltaMs);
    if (!this.bubble.visible) return;
    if (this.reading) {
      // Whatever trick it's in the middle of, the words don't move.
      this.bubble.position.set(this.reading.x - this.view.x, this.reading.y - this.view.y);
      return;
    }
    // Keep the bubble on the monitor the pet is on, and below the top edge.
    const area = this.screens.areaAt(this.view.x);
    const half = this.bubble.width / 2 + 4;
    // Lying down (a belly slide, out of mana): the bubble follows the head.
    const tilt = Math.abs(this.pose.lean) < 1.7 ? this.pose.lean : 0;
    const lying = Math.abs(Math.sin(tilt));
    const top = this.crown + (this.halfWidth - this.crown) * lying;
    const hover = this.pose.hover + this.pose.headroom;
    this.bubble.x = clamp(
      (this.height / 2) * Math.sin(tilt),
      area.x + half - this.view.x,
      area.x + area.width - half - this.view.x,
    );
    const edge = this.view.y - top - hover - 12 - this.bubble.height;
    this.bubble.y = -top - 12 - hover + Math.max(0, area.y + 4 - edge);
  }

  private headTop(): Point {
    const { x, y } = this.body.toGlobal({ x: randomBetween(-6, 6), y: -this.character.height });
    return { x, y };
  }

  // --- Input -----------------------------------------------------------

  private readonly onPointerDown = (event: FederatedPointerEvent): void => {
    if (event.button === 0 && (this.belly === "full" || this.belly === "heavy")) {
      // A click while it has the cursor: it gives it back, so you can go and drink.
      this.options.onLetGo?.();
      this.react(
        this.binds
          ? { eyes: "wink", mouth: "smirk", brows: "sly" }
          : { eyes: "squeeze", mouth: "full", brows: "worried", puffed: true },
        400,
      );
      this.askedForCursor = true;
      return;
    }
    if (event.button !== 0 || this.belly !== "empty" || this.presence !== "here") return;
    if (this.mode === "fetching" && (this.fetch?.phase !== "returning" || this.trip)) return;
    if (this.flyer) {
      this.catchInAir(event.global);
      return;
    }
    this.press = { x: event.global.x, y: event.global.y };
    this.dragOffset = { x: this.view.x - event.global.x, y: this.view.y - event.global.y };
  };

  /** Caught in mid-air: it stops right there, in your hand, without waiting for the cursor to move. */
  private catchInAir({ x, y }: Point): void {
    this.press = { x, y };
    // However it was caught, your hand ends up on its body.
    const wide = this.halfWidth * 0.6;
    const middle = this.height / 2;
    this.dragOffset = {
      x: clamp(this.view.x - x, -wide, wide),
      y: clamp(this.view.y - y, middle * 0.4, middle * 1.6),
    };
    this.vx = this.vy = this.spin = 0;
    this.pickUp(x);
    this.body.rotation = 0;
    const span = this.screens.span;
    this.view.x = clamp(x + this.dragOffset.x, span.left, span.right);
    this.view.y = clamp(y + this.dragOffset.y, this.height, this.groundY);
  }

  /** Rubbing the cursor back and forth over the pet pets it. */
  private readonly onStroke = (event: FederatedPointerEvent): void => {
    if (this.press || this.belly !== "empty") return;
    const x = event.global.x;
    const direction = Math.sign(x - this.strokes.lastX);
    if (Math.abs(x - this.strokes.lastX) < 6) return;
    this.strokes.lastX = x;
    if (direction === this.strokes.direction) return;

    this.strokes.direction = direction;
    const now = this.clockMs;
    this.strokes.times = [...this.strokes.times.filter((time) => now - time < PET_WINDOW_MS), now];
    if (this.strokes.times.length >= PET_STROKES * 2) {
      this.strokes.times = [];
      this.petted();
    }
  };

  /** Off the floor (or out of the air) and into your hand. */
  private pickUp(x: number): void {
    if (this.mode === "ceiling") this.leaveCeiling(false);
    if (this.fetch) this.finishFetch(false);
    this.cancelActivity();
    this.menu.close();
    this.brake = null;
    this.float.reset();
    this.mode = "dragging";
    this.hopMs = 0;
    this.dizzyMs = 0;
    this.lastDragX = x;
    this.samples = [];
    this.shakes = { direction: 0, times: [], said: false };
    this.wake();
    this.body.cursor = "grabbing";
    const line =
      this.character.id === "rock"
        ? pick(LINES.rockDrag)
        : this.traits.floats && this.mood === "calm"
          ? pick(LINES.ghostDrag)
          : this.turn(this.mood === "calm" ? LINES.drag.calm : LINES.drag.waiting);
    this.say(line, 1500);
  }

  private readonly onPointerMove = (event: FederatedPointerEvent): void => {
    if (!this.press) return;
    const { x, y } = event.global;
    const now = performance.now();

    if (this.mode !== "dragging") {
      if (Math.hypot(x - this.press.x, y - this.press.y) < DRAG_THRESHOLD) return;
      this.pickUp(x);
    }

    const span = this.screens.span;
    const previousX = this.view.x;
    this.view.x = clamp(x + this.dragOffset.x, span.left, span.right);
    this.view.y = clamp(y + this.dragOffset.y, this.height, this.groundY);

    // Remember recent positions to throw with the right speed on release.
    this.samples = [
      ...this.samples.filter((s) => now - s.time < THROW_SAMPLE_MS * 2),
      { x: this.view.x, y: this.view.y, time: now },
    ];
    const speed = this.dragSpeed(now);
    this.vx = speed.vx;
    this.slosh(Math.hypot(speed.vx, speed.vy), 16);

    // Shaking it from side to side.
    const dx = this.view.x - previousX;
    if (Math.abs(dx) > 12 && Math.sign(dx) !== this.shakes.direction) {
      this.shakes.direction = Math.sign(dx);
      this.shakes.times = [...this.shakes.times.filter((time) => now - time < 1000), now];
      if (this.shakes.times.length >= 6 && !this.shakes.said && this.character.id !== "rock") {
        this.shakes.said = true;
        this.hurt();
        this.say(this.feelingLine("shaken") ?? this.line("shaken"), 1800);
      }
    }

    // Swing like a pendulum in the direction of movement.
    const swing = clamp((x - this.lastDragX) * 0.03, -0.5, 0.5);
    this.body.rotation += (swing - this.body.rotation) * 0.3;
    this.lastDragX = x;
  };

  /** Pointer velocity over the last few dozen ms, in px per ms. */
  private dragSpeed(now: number): { vx: number; vy: number } {
    const recent = this.samples.filter((s) => now - s.time <= THROW_SAMPLE_MS);
    if (recent.length < 2) return { vx: 0, vy: 0 };
    const first = recent[0];
    const last = recent[recent.length - 1];
    const dt = Math.max(16, last.time - first.time);
    let vx = (last.x - first.x) / dt;
    let vy = (last.y - first.y) / dt;
    const speed = Math.hypot(vx, vy);
    if (speed > MAX_THROW) {
      vx = (vx / speed) * MAX_THROW;
      vy = (vy / speed) * MAX_THROW;
    }
    // A pointer held still before letting go means no throw.
    if (now - last.time > 60) return { vx: 0, vy: 0 };
    return { vx, vy };
  }

  private readonly onPointerUp = (): void => {
    if (!this.press) return;
    this.press = null;

    if (this.mode !== "dragging") {
      this.registerTap();
      this.poke();
      return;
    }

    this.body.cursor = "grab";
    const { vx, vy } = this.dragSpeed(performance.now());
    const speed = Math.hypot(vx, vy);
    if (this.traits.floats) this.glide(vx, vy);
    else this.launch(vx, vy);
    this.wallShift = true;
    if (this.shakes.said) this.dizzyMs = DIZZY_MS;
    if (speed > 0.8) {
      this.record("throw");
      const worried = this.feelings?.bond === "hurt" || this.feelings?.bond === "wary";
      if (this.mood === "calm" && (vy < -0.4 || worried) && this.character.id !== "rock" && Math.random() < 0.5) {
        this.say(this.feelingLine("thrown") ?? this.line("thrown"), 1200);
      }
    }
    if (speed > SPILL_SPEED * 1.2) this.spillGlass(vx * 0.9, vy * 0.9 - 0.2);
  };

  /** The pet's menu. More clicks in a row (a double right click) are the same click. */
  private readonly onRightClick = (): void => {
    const again = this.clockMs - this.lastRightClickMs < DOUBLE_TAP_MS;
    this.lastRightClickMs = this.clockMs;
    if (again || this.press || this.belly !== "empty" || this.presence !== "here") return;
    if (this.mode === "fetching" && (this.fetch?.phase !== "returning" || this.trip)) return;
    this.openMenu();
  };

  private registerTap(): void {
    const now = this.clockMs;
    if (now - this.lastTapMs < DOUBLE_TAP_MS) {
      this.lastTapMs = -Infinity;
      this.openMenu();
    } else {
      this.lastTapMs = now;
    }
  }

  // --- Hobby handle ----------------------------------------------------

  private createHandle(): PetHandle {
    // eslint-disable-next-line @typescript-eslint/no-this-alias
    const pet = this;
    return {
      effects: this.effects,
      screens: this.screens,
      get character() {
        return pet.character;
      },
      get cursor() {
        return pet.cursor;
      },
      get x() {
        return pet.view.x;
      },
      get ground() {
        return pet.screens.groundAt(pet.view.x) - GROUND_MARGIN;
      },
      get scale() {
        return pet.figure.scale.x;
      },
      pose: this.pose,
      front: this.front,
      get body() {
        return pet.body;
      },
      drawHat: () => dressUp(pet.character, { ...NO_ACCESSORIES, hat: pet.accessories.hat }),
      get level() {
        return pet.level;
      },
      get free() {
        return pet.canChat() && !pet.activity && !pet.stone;
      },
      toGlobal: (local) => {
        const { x, y } = pet.body.toGlobal(local);
        return { x, y };
      },
      mouth: () => pet.mouth(),
      headTop: () => pet.headTop(),
      say: (text, durationMs) => pet.say(text, durationMs),
      react: (expression, durationMs) => pet.react(expression, durationMs),
      setX: (x) => {
        pet.view.x = x;
        pet.view.y = pet.groundY;
      },
      walkTowards: (x, speed, deltaMs) => {
        if (!pet.traits.walks) return true;
        const span = pet.screens.span;
        return pet.stepTowards(clamp(x, span.left + EDGE_MARGIN, span.right - EDGE_MARGIN), speed, deltaMs);
      },
      pushCursor: (dx, dy) => {
        if (pet.temper.push > 0) pet.options.pushCursor(dx * pet.temper.push, dy * pet.temper.push);
      },
      dropCursor: () => {
        const { cursor } = pet;
        if (!cursor || pet.temper.push <= 0 || !pet.options.dropCursor) return false;
        const away = Math.sign(cursor.x - pet.view.x) || 1;
        pet.options.dropCursor(pet.screens.groundAt(cursor.x), away * 0.09);
        return true;
      },
      chaseCursor: () => {
        pet.chasingUntilMs = pet.clockMs + 200;
        return pet.cursor;
      },
      takeKeys: () => {
        const taps = pet.keyTaps;
        pet.keyTaps = 0;
        return taps;
      },
    };
  }
}
