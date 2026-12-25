/**
 * When the pet offers its ultimate. It asks at least twice on a normal day, only
 * with somebody there to answer, and stops once the show has been seen: the
 * next one is tomorrow's. A question stays open until it gets a yes or a no.
 */
import { randomBetween } from "../shared/math";
import type { Choice, Question } from "./dialogue";

const KEY = "pdsw.ultimate-offer";
const MINUTE = 60_000;
/** Time spent together before each question: the first comes early, so that short days get two as well. */
const WAITS: readonly (readonly [number, number])[] = [
  [5, 12],
  [20, 35],
  [100, 160],
  [150, 220],
];
/** Nothing touched for this long means nobody is watching. */
export const PRESENT_MS = 45_000;

type Store = Pick<Storage, "getItem" | "setItem">;

interface Day {
  day: string;
  asked: number;
  seen: boolean;
  /** Asked, and still without an answer. */
  open: boolean;
}

const dayOf = (now: Date): string => `${now.getFullYear()}-${now.getMonth() + 1}-${now.getDate()}`;

export class UltimateOffer {
  private state: Day = { day: "", asked: 0, seen: false, open: false };
  private waitMs = 0;

  constructor(
    private readonly store: Store | undefined = globalThis.localStorage,
    private readonly now: () => Date = () => new Date(),
  ) {
    try {
      const saved = JSON.parse(store?.getItem(KEY) ?? "null") as Partial<Day> | null;
      if (saved?.day)
        this.state = {
          day: String(saved.day),
          asked: Number(saved.asked) || 0,
          seen: saved.seen === true,
          open: saved.open === true,
        };
    } catch {
      // Unreadable: it simply starts the day over.
    }
    this.today();
    this.schedule();
  }

  /** The show was already on today: no more questions, and no surprises either. */
  get seenToday(): boolean {
    this.today();
    return this.state.seen;
  }

  /** Counts time spent together. True when it's a good moment to ask. */
  due(deltaMs: number, present: boolean): boolean {
    this.today();
    if (this.state.open) return present;
    if (this.state.seen || this.state.asked >= WAITS.length) return false;
    if (present) this.waitMs -= deltaMs;
    return present && this.waitMs <= 0;
  }

  /** The question is on screen, for the first time or back after something more urgent. */
  asked(): void {
    this.today();
    if (this.state.open) return;
    this.state.open = true;
    this.state.asked += 1;
    this.save();
    this.schedule();
  }

  /** A yes or a no. After a no, it lets some time pass before the next question. */
  answered(): void {
    this.today();
    this.state.open = false;
    this.save();
    this.schedule();
  }

  /** The ultimate really happened. */
  seen(): void {
    this.today();
    this.state.seen = true;
    this.state.open = false;
    this.save();
  }

  private today(): void {
    const day = dayOf(this.now());
    if (this.state.day === day) return;
    this.state = { day, asked: 0, seen: false, open: false };
    this.schedule();
  }

  private schedule(): void {
    const [from, to] = WAITS[Math.min(this.state.asked, WAITS.length - 1)];
    this.waitMs = randomBetween(from, to) * MINUTE;
  }

  private save(): void {
    try {
      this.store?.setItem(KEY, JSON.stringify(this.state));
    } catch {
      // No storage: it may ask once more after a restart. No harm done.
    }
  }
}

/** How each pet offers it: the question, and what it says to a yes. */
export const OFFERS: Readonly<Record<string, readonly [ask: string, yes: string]>> = {
  droplet: ["Want to see my ultimate? Bring a towel. 🌊", "Everybody, hold your breath!"],
  mochi: ["Want to see my ultimate? It's soft. Technically. ☄️", "Look up. No, further up!"],
  cloud: ["Want to see my ultimate? The forecast is... loud. ⛈️", "Here comes the weather!"],
  elf: ["Would you like to see my final spell? It's been a few decades.", "Very well. Look at the sky."],
  frog: ["Want to see my ultimate? I've been meditating for this. 🪷", "Breathe in..."],
  penguin: ["Want to see my ultimate? Wear a coat. ❄️", "Winter is on its way!"],
  mage: ["Do you wish to witness my ULTIMATE spell?! Say yes. SAY YES! 💥", "HAHAHA! Stand back! WAY back!"],
  slime: ["« Notice: ultimate skill ready. » ...Want to see it?", "« Confirmed. » Okay, here goes!"],
  ghost: ["Want to see my final attack? You can cover your eyes. 🧿", "Don't say I didn't warn you..."],
  rock: ["Want to see my ultimate? I'll move. A lot. For me.", "The ground is going to help."],
  spider: ["Want to see my ultimate? It took all eight legs. 🕸️", "Watch the threads!"],
  fox: ["Want to see my ultimate? Nine flames, one very handsome fox. 🔥", "Eyes on me!"],
  reindeer: ["W-want to see my ultimate? It's not like I practised for you!", "O-okay! Here goes!"],
  knight: ["Shall I show you my final strike?", "Stay behind me."],
  zombie: ["Want to meet my friends? They're... downstairs. 🧟", "Rise and shine, everybody!"],
  bunny: ["Want to see my ultimate? It's the shiny kind. 🪙", "Get your pockets ready!"],
  guardian: ["Want to see my ultimate? Come hungry. 🍔", "One last order, coming right up!"],
  pirate: [
    "Want to see what a king's will looks like? Hold on to your glass. 🌊",
    "Don't blink. And stay close to me.",
  ],
};

/** What each pet says to a no. It hurts a little. */
export const REFUSED: Readonly<Record<string, string>> = {
  droplet: "Oh... okay. I'll just evaporate over here. 💧",
  mochi: "It's fine. I'm soft. Soft things bruise. 🥺",
  cloud: "Oh. ...It might drizzle a little now. 🌧️",
  elf: "I see. I waited forty years for that question. I can wait more.",
  frog: "Oh. ...ribbit. 🥺",
  penguin: "I had the coat ready and everything... 🧣",
  mage: "N-no?! B-but I already memorised the chant... 🥺",
  slime: "« Notice: feelings hurt. » ...I'm fine. I'm a puddle, but I'm fine.",
  ghost: "Oh. Guess I'll be invisible for a while. 👻",
  rock: "...I had started warming up. In March.",
  spider: "Oh. I'll unspin it, then. All of it. 🕸️",
  fox: "Fine. My ears aren't drooping. They're resting. 🥺",
  reindeer: "I-it's not like I wanted to show you... *sniff*",
  knight: "As you wish. ...I shall polish the sword. Alone.",
  zombie: "Okay. I'll tell them to keep sleeping. All of them. 🥺",
  bunny: "Oh... no refunds on hurt feelings, you know. 🐰",
  guardian: "Fine. I'll tell the kitchen to close. ...It's a sad kitchen. 🍔",
  pirate: "Ha... fair enough. I'll tell the sea to go back to bed. ⛵",
};

/** The question itself. `show` runs on a yes. */
export function offerQuestion(id: string): Question {
  const [text, yes] = OFFERS[id] ?? OFFERS.droplet;
  const choices: Choice[] = [
    {
      label: "Yes, show me! ✨",
      reply: yes,
      expression: { eyes: "sparkle", mouth: "grin", brows: "focused" },
      action: "special",
    },
    {
      label: "No, thanks",
      reply: REFUSED[id] ?? REFUSED.droplet,
      expression: { eyes: "teary", mouth: "pout", brows: "worried" },
      action: "refuse",
    },
  ];
  return { text, choices };
}
