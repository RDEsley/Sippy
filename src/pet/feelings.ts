/**
 * How the pet feels about you, worked out from what you've done together:
 * pats, chats, glasses of water and cuddles bring it closer; slamming it
 * into walls, shaking it and spilling its water push it away. Recent days
 * count the most, so a rough day heals with time and kindness.
 *
 * Everything comes from the history the core already keeps (and backs up),
 * so feelings follow you to another computer and never need saving apart.
 * It isn't AI: just memories and triggers, written to feel alive.
 *
 * English here, Portuguese in pt.ts; lines with numbers use L().
 */
import type { History } from "../shared/bridge";
import { L } from "../shared/i18n";
import { clamp } from "../shared/math";
import { goalOn } from "../shared/stats";
import type { Expression } from "./Face";

export type Bond = "hurt" | "wary" | "neutral" | "fond" | "devoted";
export const BONDS: readonly Bond[] = ["hurt", "wary", "neutral", "fond", "devoted"];

/** What the pet remembers, in numbers. */
export interface Memory {
  daysTogether: number;
  throwsToday: number;
  hurtsToday: number;
  hurtsWeek: number;
  petsToday: number;
  petsWeek: number;
  chatsWeek: number;
  drinksToday: number;
  drinksYesterday: number;
  /** The goal yesterday had, when the history knows it. */
  goalYesterday?: number;
  comfortsToday: number;
  /** Days since the last pat, or null if never. */
  daysSincePet: number | null;
  /** Minutes since it last got hurt, or null if never. */
  minutesSinceHurt: number | null;
}

export interface Feelings {
  /** Points of affection: 0 for strangers, below it when it's hurt, up to FULL_HEART. */
  score: number;
  bond: Bond;
  /** Points won (or lost) today. */
  today: number;
  /** On the way to the next bond: how far along it is (0 to 1), and the points it still takes. */
  next: { bond: Bond | null; progress: number; missing: number };
  memory: Memory;
}

const DAY_MS = 24 * 60 * 60 * 1000;
/** Feelings fade by half every few days. */
const HALF_LIFE_DAYS = 4;
const WINDOW_DAYS = 21;
/**
 * What each moment is worth, and how many of them count per day: a hundred
 * pats in a row aren't a hundred times the love, and no single thing can fill
 * (or empty) its heart in one go. Throwing is play, up to a point.
 */
const WEIGHTS = {
  pets: { points: 1.2, perDay: 12 },
  chats: { points: 2.5, perDay: 8 },
  drinks: { points: 2, perDay: 10 },
  tricks: { points: 0.6, perDay: 5 },
  tasks: { points: 1.5, perDay: 5 },
  comforts: { points: 5, perDay: 3 },
  hurts: { points: -4.5, perDay: 8 },
  spills: { points: -1, perDay: 3 },
  throws: { points: -0.8, perDay: 10, free: 10 },
  snoozes: { points: -0.6, perDay: 5 },
} as const satisfies Partial<Record<keyof History, { points: number; perDay: number; free?: number }>>;

/** Where each bond begins, in points, from the worst to the best. */
const BOND_FROM: Record<Bond, number> = { hurt: -120, wary: -50, neutral: -15, fond: 40, devoted: 100 };
/** As close as it gets. */
const FULL_HEART = 200;
/** This many bumps in a day weigh on it right now, whatever the long run says. */
const ROUGH_DAY = 6;

function startOfDay(time: number): number {
  const date = new Date(time);
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
}

/** Each event's weight, fading with age; `perDay` caps how many count each day. */
function weigh(times: readonly number[] | undefined, now: number, perDay: number, skipPerDay = 0): number {
  const counts = new Map<number, number>();
  let total = 0;
  for (const time of times ?? []) {
    const age = now - time;
    if (age < 0 || age > WINDOW_DAYS * DAY_MS) continue;
    const day = startOfDay(time);
    const n = (counts.get(day) ?? 0) + 1;
    counts.set(day, n);
    if (n <= skipPerDay || n > perDay + skipPerDay) continue;
    total += Math.pow(0.5, age / DAY_MS / HALF_LIFE_DAYS);
  }
  return total;
}

function bondFor(score: number): Bond {
  return [...BONDS].reverse().find((bond) => score >= BOND_FROM[bond]) ?? "hurt";
}

/** The affection in `history` at `now`, counting only what happened from `since` on. */
function pointsOf(history: History, now: number, since = 0): number {
  let points = 0;
  for (const [key, weight] of Object.entries(WEIGHTS)) {
    const times = history[key as keyof typeof WEIGHTS]?.filter((time) => time >= since);
    points += weight.points * weigh(times, now, weight.perDay, "free" in weight ? weight.free : 0);
  }
  return Math.round(clamp(points, BOND_FROM.hurt, FULL_HEART));
}

function goalYesterday(history: History, today: number): number | undefined {
  const goals = goalOn(history, 0, new Date(today));
  return typeof goals === "number" ? undefined : goals(today - 1);
}

export function remember(history: History, now = Date.now()): Memory {
  const today = startOfDay(now);
  const week = now - 7 * DAY_MS;
  const since = (times: readonly number[] | undefined, from: number, to = Infinity): number =>
    (times ?? []).filter((time) => time >= from && time < to).length;
  const last = (times: readonly number[] | undefined): number | null =>
    times && times.length > 0 ? Math.max(...times) : null;
  const first = Math.min(
    ...[history.drinks[0], history.sessions[0]?.[0], history.pets[0]].filter((time): time is number => !!time),
    now,
  );
  const lastPet = last(history.pets);
  const lastHurt = last(history.hurts);
  return {
    daysTogether: Math.max(1, Math.floor((today - startOfDay(first)) / DAY_MS) + 1),
    throwsToday: since(history.throws, today),
    hurtsToday: since(history.hurts, today),
    hurtsWeek: since(history.hurts, week),
    petsToday: since(history.pets, today),
    petsWeek: since(history.pets, week),
    chatsWeek: since(history.chats, week),
    drinksToday: since(history.drinks, today),
    drinksYesterday: since(history.drinks, today - DAY_MS, today),
    goalYesterday: goalYesterday(history, today),
    comfortsToday: since(history.comforts, today),
    daysSincePet: lastPet === null ? null : Math.floor((now - lastPet) / DAY_MS),
    minutesSinceHurt: lastHurt === null ? null : Math.floor((now - lastHurt) / 60_000),
  };
}

export function feel(history: History, now = Date.now()): Feelings {
  const memory = remember(history, now);
  let score = pointsOf(history, now);
  // One bond down for a rough day, and the points say so too.
  if (memory.hurtsToday >= ROUGH_DAY && score >= BOND_FROM.wary) score = BOND_FROM[bondFor(score)] - 1;
  const bond = bondFor(score);
  const above = BONDS[BONDS.indexOf(bond) + 1] ?? null;
  const goal = above ? BOND_FROM[above] : FULL_HEART;
  const from = BOND_FROM[bond];
  return {
    score,
    bond,
    today: pointsOf(history, now, startOfDay(now)),
    next: { bond: above, progress: (score - from) / (goal - from), missing: goal - score },
    memory,
  };
}

// --- What it says --------------------------------------------------------

/** Out-of-the-blue lines for each bond (neutral uses the usual chatter). */
export const BOND_LINES: Record<Bond, readonly string[]> = {
  hurt: [
    "...",
    "I flinch when the cursor comes close. Sorry.",
    "Please be gentle with me today.",
    "I'm trying to be brave.",
    "Did I do something wrong?",
    "I'll still remind you to drink. That's my job.",
    "*keeps a little distance*",
    "I just want us to be friends again.",
  ],
  wary: [
    "I'm keeping an eye on that cursor. 👀",
    "You'll be nice today, right?",
    "Trust grows like a tree: slowly, and nobody hears it.",
    "I forgive. Slowly.",
    "My bruises say hi.",
    "Maybe pats instead of throws?",
    "I'm okay. Mostly.",
    "Let's start over? A pat is a good first word.",
  ],
  neutral: [],
  fond: [
    "I like it here with you.",
    "You're good company. 💙",
    "Today feels like a good day.",
    "I saved you a spot on the desktop.",
    "Being your pet is a pretty good job.",
    "I'm happy. Just so you know. 😊",
    "We make a good team.",
    "Thanks for looking after me.",
  ],
  devoted: [
    "Best desktop in the world. Because you're on the other side. 💙",
    "I'd follow you to any monitor.",
    "Whatever happens today, I'm on your side.",
    "I keep every pat in a little memory jar. ✨",
    "You make this screen feel like home.",
    "I trust you. Completely.",
    "If I had a heart-shaped glass, I'd give it to you. 💖",
    "Be as kind to yourself as you are to me.",
  ],
};

/** Said when the bond changes. */
export function bondChangeLine(from: Bond, to: Bond): string | null {
  const up = BONDS.indexOf(to) > BONDS.indexOf(from);
  if (up) {
    return {
      hurt: null,
      wary: "Okay... I'm feeling a little better.",
      neutral: "I'm not mad anymore. Promise.",
      fond: "I think... I really like you. 💙",
      devoted: "I trust you completely now. ✨",
    }[to];
  }
  return {
    hurt: "I... don't feel so good about us right now.",
    wary: "Ouch... I'll be a bit careful around you.",
    neutral: "Hey... are we okay?",
    fond: null,
    devoted: null,
  }[to];
}

export type FeelingMoment = "petted" | "thrown" | "shaken" | "splat" | "poke" | "comfort";

/** Moments that sound different depending on the bond. */
export const MOMENT_LINES: Partial<Record<Bond, Partial<Record<FeelingMoment, readonly string[]>>>> = {
  hurt: {
    petted: ["...Oh. That's nice. Thank you.", "*flinches, then leans in a little*", "...Okay. You can do that again."],
    thrown: ["Not again...!", "Please, not the wall!", "Why do you keep doing this?!"],
    shaken: ["Stop, please... I'm dizzy.", "Please put me down..."],
    splat: ["Ow... that one really hurt.", "*sniff* ...ow."],
    poke: ["Eek! ...Oh. It's you.", "*flinches*"],
    comfort: ["*sniff* ...thank you. I needed that.", "I... I'll try to forget. Just be gentle, okay?"],
  },
  wary: {
    petted: ["...Okay. That's nice.", "Pats are much better than walls. ♥"],
    thrown: ["Again?!", "I knew it!", "Careful, careful!"],
    shaken: ["Hey! Gently!", "I'm not a snow globe!"],
    splat: ["Ow. Noted.", "That's going in my diary."],
    poke: ["What are you planning? 👀", "Gently, please."],
    comfort: ["Okay. I forgive you. 💙", "A cuddle? ...Alright. Apology accepted."],
  },
  neutral: {
    comfort: ["Aww, a cuddle! ♥", "Hehe, warm! ♥"],
  },
  fond: {
    thrown: ["Wheee! Catch me later! ✨", "Fun! Just not too hard!"],
    comfort: ["Best. Cuddle. Ever. 💖", "I needed that. You too, probably. ♥"],
  },
  devoted: {
    thrown: ["Wheee! I trust you! ✨", "Flying with full confidence! 🚀"],
    petted: ["Every pat goes in my memory jar. ✨", "You always know when I need one. ♥"],
    comfort: ["I'll remember this one forever. 💖", "Home is wherever your cursor is. ♥"],
  },
};

/** How the bond shows on its face when nothing else is going on. */
export function bondExpression(bond: Bond, base: Expression, clockMs: number): Expression {
  // Comes and goes, so the usual face still shows most of the time.
  const showing = Math.sin(clockMs / 7000) > 0.2;
  if (!showing) return base;
  switch (bond) {
    case "hurt":
      return { ...base, mouth: "flat", brows: "worried" };
    case "wary":
      return { ...base, brows: "worried" };
    case "devoted":
      return { ...base, blush: true };
    default:
      return base;
  }
}

/** Something it remembers, said now and then; null when nothing stands out. */
export function memoryLine(feelings: Feelings, goal: number): string | null {
  const m = feelings.memory;
  const options: string[] = [];
  if (m.throwsToday >= 8)
    options.push(
      L(
        `You've thrown me ${m.throwsToday} times today. My stomach is somewhere over there.`,
        `Você me jogou ${m.throwsToday} vezes hoje. Meu estômago ficou ali atrás.`,
      ),
    );
  if (m.hurtsToday >= 2)
    options.push(
      L(`That's ${m.hurtsToday} bumps today. I'm counting. 🩹`, `Já são ${m.hurtsToday} batidas hoje. Tô contando. 🩹`),
    );
  if (m.petsToday >= 10)
    options.push(
      L(`${m.petsToday} pats today! I'm writing this down. ♥`, `${m.petsToday} carinhos hoje! Vou anotar. ♥`),
    );
  if (m.daysSincePet !== null && m.daysSincePet >= 3)
    options.push(
      L(
        `It's been ${m.daysSincePet} days since my last pat... just saying.`,
        `Faz ${m.daysSincePet} dias desde o meu último carinho... só comentando.`,
      ),
    );
  if (m.daysTogether >= 2 && [7, 14, 30, 50, 100, 200, 365].includes(m.daysTogether))
    options.push(L(`We've been together ${m.daysTogether} days now. 💙`, `Já são ${m.daysTogether} dias juntos. 💙`));
  else if (m.daysTogether >= 3 && Math.random() < 0.3)
    options.push(
      L(
        `Day ${m.daysTogether} of us. Still the best job there is.`,
        `Dia ${m.daysTogether} de nós dois. Continua sendo o melhor trabalho que existe.`,
      ),
    );
  if (m.drinksYesterday >= (m.goalYesterday ?? goal) && goal > 0)
    options.push(
      L(
        `Yesterday you drank ${m.drinksYesterday} glasses. I was proud. 💧`,
        `Ontem você bebeu ${m.drinksYesterday} copos. Fiquei orgulhoso. 💧`,
      ),
    );
  if (m.chatsWeek >= 5)
    options.push(
      L(
        `We talked ${m.chatsWeek} times this week. I like our chats.`,
        `Conversamos ${m.chatsWeek} vezes essa semana. Gosto dos nossos papos.`,
      ),
    );
  if (m.minutesSinceHurt !== null && m.minutesSinceHurt < 60 && m.comfortsToday === 0)
    options.push(L("Still a bit sore from earlier...", "Ainda tô meio dolorido de mais cedo..."));
  if (m.comfortsToday >= 1 && m.hurtsToday >= 1)
    options.push(L("Thanks for the cuddle earlier. It helped.", "Obrigado pelo abraço de mais cedo. Ajudou."));
  return options.length > 0 ? options[Math.floor(Math.random() * options.length)] : null;
}
