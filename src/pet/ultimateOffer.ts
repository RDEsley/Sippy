/**
 * When the pet offers its ultimate: once a day, and that's that. It waits for
 * somebody to be there and asks. A yes, a no or no answer at all: there's no
 * second question until tomorrow.
 */
import { randomBetween } from "../shared/math";
import type { Choice, Question } from "./dialogue";

const KEY = "pdsw.ultimate-offer";
const MINUTE = 60_000;
/** Time spent together before the question, in minutes. */
const WAIT = [5, 15] as const;
/** How long the question waits for an answer before it goes. */
export const OFFER_MS = 2 * MINUTE;
/** Nothing touched for this long means nobody is watching. */
export const PRESENT_MS = 45_000;

type Store = Pick<Storage, "getItem" | "setItem">;

interface Day {
  day: string;
  asked: boolean;
  seen: boolean;
  refused: boolean;
}

const dayOf = (now: Date): string => `${now.getFullYear()}-${now.getMonth() + 1}-${now.getDate()}`;

export class UltimateOffer {
  private state: Day = { day: "", asked: false, seen: false, refused: false };
  private waitMs = randomBetween(...WAIT) * MINUTE;

  constructor(
    private readonly store: Store | undefined = globalThis.localStorage,
    private readonly now: () => Date = () => new Date(),
  ) {
    try {
      const saved = JSON.parse(store?.getItem(KEY) ?? "null") as Record<string, unknown> | null;
      if (saved?.day)
        this.state = {
          day: String(saved.day),
          // It used to be a count of the questions.
          asked: saved.asked === true || Number(saved.asked) > 0,
          seen: saved.seen === true,
          refused: saved.refused === true,
        };
    } catch {
      // Unreadable: it simply starts the day over.
    }
    this.today();
  }

  /** Seen today, or turned down: nothing more about it until tomorrow, surprises included. */
  get closed(): boolean {
    this.today();
    return this.state.seen || this.state.refused;
  }

  /** Counts time spent together. True when it's a good moment to ask. */
  due(deltaMs: number, present: boolean): boolean {
    this.today();
    if (this.state.asked || this.state.seen || !present) return false;
    this.waitMs -= deltaMs;
    return this.waitMs <= 0;
  }

  /** Today's question is on screen. */
  asked(): void {
    this.mark("asked");
  }

  /** A no. */
  refused(): void {
    this.mark("refused");
  }

  /** The ultimate really happened. */
  seen(): void {
    this.mark("seen");
  }

  private mark(what: "asked" | "seen" | "refused"): void {
    this.today();
    this.state[what] = true;
    try {
      this.store?.setItem(KEY, JSON.stringify(this.state));
    } catch {
      // No storage: it may ask once more after a restart. No harm done.
    }
  }

  private today(): void {
    const day = dayOf(this.now());
    if (this.state.day === day) return;
    this.state = { day, asked: false, seen: false, refused: false };
    this.waitMs = randomBetween(...WAIT) * MINUTE;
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
      label: "Yes",
      kind: "yes",
      reply: yes,
      expression: { eyes: "sparkle", mouth: "grin", brows: "focused" },
      action: "special",
    },
    {
      label: "No",
      kind: "no",
      reply: REFUSED[id] ?? REFUSED.droplet,
      expression: { eyes: "teary", mouth: "pout", brows: "worried" },
      action: "refuse",
    },
  ];
  return { text, choices };
}
