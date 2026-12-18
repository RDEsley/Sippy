/**
 * Coming back to the computer: the pet greets you differently depending on
 * how long you were away, the time of day and how it feels about you, and
 * tells you what it got up to meanwhile.
 *
 * English here, Portuguese in pt.ts; lines with numbers or names use L().
 */
import { L } from "../shared/i18n";
import { pick } from "../shared/math";
import type { Question } from "./dialogue";
import type { Expression } from "./Face";
import type { Bond } from "./feelings";

const PROUD: Expression = { eyes: "star", mouth: "laugh", brows: "none" };
const SMUG: Expression = { eyes: "half", mouth: "smirk", brows: "sly" };
const LOVE: Expression = { eyes: "heart", mouth: "cat", brows: "none", blush: true };
const SOFT: Expression = { eyes: "normal", mouth: "smile", brows: "worried" };

/** What it did while you were away. */
export const AWAY_DEEDS: readonly string[] = [
  "While you were away, I counted every pixel on this screen. Twice.",
  "I guarded your desktop. No intruders. 🛡️",
  "I practised my hobby. I'm getting good.",
  "I took a nap. A professional one. 😴",
  "I reorganised your taskbar. In my head.",
  "I watched the clock for you. It kept going.",
  'I wrote a poem about water. It was mostly "splash".',
  "I tried to open the fridge. No hands. 🧊",
  "I had a staring contest with the cursor. I won.",
  "I made friends with a dust particle. Its name is Steve.",
  "I rehearsed my welcome back speech. This is it.",
  "I kept your seat warm. Well, the screen.",
];

export type AwayKind = "short" | "long" | "overnight";

export function awayKind(awayMs: number, hour: number): AwayKind {
  if (awayMs > 4 * 60 * 60 * 1000 && hour >= 5 && hour < 12) return "overnight";
  return awayMs > 20 * 60 * 1000 ? "long" : "short";
}

/** The question asked when you come back. */
export function welcomeBack(awayMs: number, bond: Bond, name: string, hour = new Date().getHours()): Question {
  const kind = awayKind(awayMs, hour);
  const minutes = Math.max(1, Math.round(awayMs / 60_000));
  const hello = name ? L(`, ${name}`, `, ${name}`) : "";
  const yes = { label: "Yes! 💧", reply: "Good human! Logged it. ✍️", expression: PROUD, action: "drink" as const };
  const no = { label: "No...", reply: "Then that's your next mission! 🥤", expression: SMUG };

  if (bond === "hurt") {
    return {
      text: L(
        `Oh... you're back${hello}. Did you drink some water, at least?`,
        `Ah... você voltou${hello}. Pelo menos bebeu água?`,
      ),
      choices: [
        { ...yes, reply: "...Good. I'm glad. 💧", expression: SOFT },
        { label: "Sorry 💙", reply: "...Okay. Thank you for saying that.", expression: SOFT },
      ],
    };
  }

  if (kind === "overnight") {
    return {
      text: L(
        `Good morning${hello}! ☀️ I slept too. Start the day with a glass?`,
        `Bom dia${hello}! ☀️ Eu dormi também. Começa o dia com um copo?`,
      ),
      choices: [
        { ...yes, reply: "Best way to start a day! ☀️💧" },
        { label: "In a minute", reply: "I'll hold you to that. ⏰", expression: SMUG },
      ],
    };
  }

  const missed =
    bond === "devoted"
      ? L(`You're back${hello}!! I missed you! 💙`, `Você voltou${hello}!! Senti sua falta! 💙`)
      : bond === "fond"
        ? L(`Yay, you're back${hello}! 😊`, `Eba, você voltou${hello}! 😊`)
        : bond === "wary"
          ? L(`You're back${hello}. Hi.`, `Você voltou${hello}. Oi.`)
          : L(`Welcome back${hello}!`, `Que bom que voltou${hello}!`);

  if (kind === "long") {
    const gone =
      minutes >= 120
        ? L(`You were gone ${Math.round(minutes / 60)} hours!`, `Você sumiu por ${Math.round(minutes / 60)} horas!`)
        : L(`You were gone ${minutes} minutes!`, `Você sumiu por ${minutes} minutos!`);
    return {
      text: `${missed} ${gone}\n${L("Did you drink water out there? 👀", "Bebeu água por aí? 👀")}`,
      choices: [yes, no, { label: "Tell me!", reply: () => pick(AWAY_DEEDS), expression: LOVE }],
    };
  }

  return {
    text: `${missed}\n${L("Did you drink water while you were away? 👀", "Bebeu água enquanto estava fora? 👀")}`,
    choices: bond === "devoted" ? [yes, { ...no, expression: LOVE, reply: "Then let's go together! 🥤💙" }] : [yes, no],
  };
}
