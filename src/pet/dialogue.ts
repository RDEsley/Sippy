/**
 * What the pet says on its own: questions with answers to click, idle
 * chatter, and curious remarks about the app you're using. The app name
 * and window title only pick a line here; they never leave the computer
 * and are never shown back in full.
 */
import { L } from "../shared/i18n";
import { pick } from "../shared/math";
import type { Expression } from "./Face";

/** What picking an answer does, besides the pet's reply. */
export type ChoiceAction = "drink" | "trick";

export interface Choice {
  label: string;
  reply: string | (() => string);
  expression?: Expression;
  action?: ChoiceAction;
}

export interface Question {
  text: string;
  choices: Choice[];
}

const HAPPY: Expression = { eyes: "happy", mouth: "grin", brows: "none" };
const PROUD: Expression = { eyes: "star", mouth: "laugh", brows: "none" };
const SAD: Expression = { eyes: "teary", mouth: "wavy", brows: "worried", tears: true };
const LOVE: Expression = { eyes: "heart", mouth: "cat", brows: "none", blush: true };
const SMUG: Expression = { eyes: "half", mouth: "smirk", brows: "sly" };

const rps = (yours: "🪨" | "📄" | "✂️") => (): string => {
  const mine = pick(["🪨", "📄", "✂️"] as const);
  const beats = { "🪨": "✂️", "📄": "🪨", "✂️": "📄" } as const;
  if (mine === yours)
    return L(
      `I picked ${mine} too! Tie. Rematch after a glass? 💧`,
      `Eu também escolhi ${mine}! Empate. Revanche depois de um copo? 💧`,
    );
  return beats[yours] === mine
    ? L(`I picked ${mine}. You win! 🏆`, `Escolhi ${mine}. Você ganhou! 🏆`)
    : L(`I picked ${mine}. I WIN! 😎`, `Escolhi ${mine}. EU GANHEI! 😎`);
};

export const QUESTIONS: readonly Question[] = [
  {
    text: "Did you drink water recently? 💧",
    choices: [
      { label: "Yes! 💧", reply: "Yay! I'll write that down. 📝", expression: PROUD, action: "drink" },
      { label: "Not yet", reply: "Then go get a glass! I'll wait right here. 👀", expression: SMUG },
    ],
  },
  {
    text: "How are you feeling today?",
    choices: [
      { label: "😊 Great", reply: "Yay! Hydrated and happy, just how I like you!", expression: HAPPY },
      {
        label: "😐 Meh",
        reply: "Water helps with meh. Trust me. 💧",
        expression: { eyes: "normal", mouth: "smile", brows: "worried" },
      },
      {
        label: "😫 Tired",
        reply: "Tired? Could be thirst! Have a glass and a stretch. 🙆",
        expression: { eyes: "teary", mouth: "pout", brows: "worried" },
      },
    ],
  },
  {
    text: "Want to see a trick? ✨",
    choices: [
      { label: "Yes!", reply: "Okay, watch closely...", expression: PROUD, action: "trick" },
      {
        label: "Later",
        reply: "Aww, okay. It's a really good trick though.",
        expression: { eyes: "half", mouth: "pout", brows: "worried", puffed: true },
      },
    ],
  },
  {
    text: "Coffee, tea or water?",
    choices: [
      { label: "☕ Coffee", reply: "Coffee's fine... but a glass of water after, deal? 🤝", expression: SMUG },
      { label: "🍵 Tea", reply: "Tea is basically fancy water. Approved. 🍵", expression: HAPPY },
      { label: "💧 Water", reply: "CORRECT ANSWER! 🏆", expression: PROUD },
    ],
  },
  {
    text: "Do you like me? 🥺",
    choices: [
      { label: "♥ Of course", reply: "Hehe... ♥ I like you too!", expression: LOVE },
      { label: "Meh", reply: "...😢 I'll just be over here. Being liquid.", expression: SAD },
    ],
  },
  {
    text: "Rock, paper or scissors?",
    choices: [
      { label: "🪨", reply: rps("🪨"), expression: SMUG },
      { label: "📄", reply: rps("📄"), expression: SMUG },
      { label: "✂️", reply: rps("✂️"), expression: SMUG },
    ],
  },
  {
    text: "Quiz! How much of your body is water?",
    choices: [
      { label: "~30%", reply: "Nope! About 60%. You're mostly water, like me! 💧", expression: SMUG },
      { label: "~60%", reply: "Correct! About 60%. Big brain! 🧠", expression: PROUD },
      {
        label: "~90%",
        reply: "That's a jellyfish! You're about 60%. 🪼",
        expression: { eyes: "confused", mouth: "o", brows: "confused" },
      },
    ],
  },
  {
    text: "What are you up to?",
    choices: [
      { label: "💻 Work", reply: "Work hard, sip often. 💪", expression: HAPPY },
      { label: "🎮 Fun", reply: "Fun is better hydrated! 🎉", expression: PROUD },
      {
        label: "🤫 Secret",
        reply: "Ooh, mysterious... 🕵️ I'll find out.",
        expression: { eyes: "half", mouth: "smirk", brows: "raised" },
      },
    ],
  },
  {
    text: "Is it hot where you are?",
    choices: [
      {
        label: "🔥 Hot",
        reply: "Then double the water! 🥵💧",
        expression: { eyes: "squeeze", mouth: "blep", brows: "none", sweat: true },
      },
      { label: "❄️ Cold", reply: "You still need water when it's cold! Warm tea counts. 🍵", expression: HAPPY },
    ],
  },
];

/** Asked when the user comes back after a while away. */
export const WELCOME_BACK: Question = {
  text: "Welcome back! Did you drink water while you were away? 👀",
  choices: [
    { label: "Yes! 💧", reply: "Good human! Logged it. ✍️", expression: PROUD, action: "drink" },
    { label: "No...", reply: "Then that's your next mission! 🥤", expression: SMUG },
  ],
};

/** Things the pet says out of the blue when it's calm. */
export const IDLE_LINES: readonly string[] = [
  "Fun fact: your brain is about 75% water. 🧠",
  "Thirst often feels like hunger. Just saying. 🍪💧",
  "I'm bored. Throw me? 🎈",
  "*hums a little song* ♪",
  "Have you stretched today? 🙆",
  "Blink! Your eyes need a break too. 👀",
  "Psst... double-click me. I have questions.",
  "If you drag me fast and let go, I fly! Wanna try?",
  "Rub the cursor on me for pats. ♥",
  "A glass of water a day keeps... me happy.",
];

interface Category {
  processes: readonly string[];
  lines: readonly string[];
  /** Lines picked by a word in the window title instead. */
  titles?: readonly { words: readonly string[]; lines: readonly string[] }[];
}

const CATEGORIES: readonly Category[] = [
  {
    processes: [
      "code.exe",
      "cursor.exe",
      "devenv.exe",
      "idea64.exe",
      "pycharm64.exe",
      "webstorm64.exe",
      "rider64.exe",
      "sublime_text.exe",
      "notepad++.exe",
      "zed.exe",
      "windsurf.exe",
    ],
    lines: [
      "Ooh, coding? What does that do? 🤔",
      "Is that a bug or a feature?",
      "So many semicolons... 😵",
      "Did you try turning it off and on again?",
      "I'd help, but I don't have fingers. 🙃",
      "Commit, then sip. Deal?",
    ],
  },
  {
    processes: [
      "chrome.exe",
      "msedge.exe",
      "firefox.exe",
      "brave.exe",
      "opera.exe",
      "opera_gx.exe",
      "vivaldi.exe",
      "arc.exe",
    ],
    lines: [
      "What are you looking at? 👀",
      "Searching for 'how to drink water'?",
      "So many tabs... 😵",
      "Can I see? I can't see. 🥲",
    ],
    titles: [
      { words: ["youtube"], lines: ["Watching videos? Can I watch too? 👀", "One more video, then water. Promise?"] },
      {
        words: ["netflix", "prime video", "disney", "crunchyroll"],
        lines: ["Movie time? Grab some water first! 🍿💧", "Is it a good one? No spoilers!"],
      },
      { words: ["github", "gitlab"], lines: ["Shipping code? 🚀", "Is the build green? Is YOUR water glass full?"] },
      { words: ["stack overflow"], lines: ["Copying from Stack Overflow again? 😏"] },
      {
        words: ["reddit", "twitter", " x ", "instagram", "tiktok"],
        lines: ["Just one more scroll, right? 😏", "Doomscrolling detected. Hydrate to escape!"],
      },
      { words: ["twitch"], lines: ["Ooh, a stream! Is the streamer hydrated?"] },
      {
        words: ["gmail", "outlook", "inbox"],
        lines: ["Emails... want me to eat them? 🤤", "Inbox zero, water one. 💧"],
      },
      {
        words: ["chatgpt", "claude", "gemini", "copilot"],
        lines: ["Talking to another AI? I'm jealous. 😤", "Ask it if YOU drank water today."],
      },
      {
        words: ["amazon", "mercado livre", "shopee", "aliexpress"],
        lines: ["Shopping? Buy a bigger water bottle! 🛒"],
      },
    ],
  },
  {
    processes: [
      "discord.exe",
      "slack.exe",
      "whatsapp.exe",
      "whatsapp.root.exe",
      "telegram.exe",
      "teams.exe",
      "ms-teams.exe",
      "signal.exe",
    ],
    lines: [
      "Who are you talking to? Tell them to drink water!",
      "Say hi from me! 👋",
      "Gossip? 👀 Tell me everything.",
    ],
  },
  {
    processes: ["spotify.exe", "music.ui.exe", "applemusic.exe"],
    lines: ["What are we listening to? 🎵", "Is this a bop? *wiggles* ♪", "Turn it up! ...and drink some water. 🎶"],
  },
  { processes: ["excel.exe"], lines: ["Spreadsheets... thrilling. 😴", "Add a column for glasses of water!"] },
  { processes: ["winword.exe"], lines: ["Writing something? Use the word 'water'! ✍️"] },
  { processes: ["powerpnt.exe"], lines: ["Slides! Add one about hydration. 📊"] },
  {
    processes: ["windowsterminal.exe", "cmd.exe", "powershell.exe", "pwsh.exe", "wt.exe", "conhost.exe"],
    lines: ["Hacker mode activated 💻", "Typing scary commands? 😨", "sudo drink water"],
  },
  {
    processes: [
      "figma.exe",
      "photoshop.exe",
      "illustrator.exe",
      "blender.exe",
      "krita.exe",
      "aseprite.exe",
      "clipstudiopaint.exe",
    ],
    lines: ["Ooh, pretty! Draw me next! 🎨", "Art takes time. Water takes 10 seconds."],
  },
  {
    processes: ["unity.exe", "unity hub.exe", "godot.exe", "unrealeditor.exe"],
    lines: ["Making a game? Put me in it! 🎮", "Is there a water level? There should be."],
  },
  { processes: ["explorer.exe"], lines: ["Looking for something? 🔍", "Lost a file? I didn't eat it. Probably."] },
  {
    processes: ["steam.exe", "steamwebhelper.exe", "epicgameslauncher.exe", "battle.net.exe", "riotclientservices.exe"],
    lines: ["Gaming? Hydrate before the boss fight! 🎮", "Which game? Can I be player 2?"],
  },
  { processes: ["obs64.exe"], lines: ["Are we live?! 😳 *fixes hair*"] },
];

/** Apps the pet never comments on (system pop-ups and the like). */
const IGNORED = new Set([
  "",
  "searchhost.exe",
  "shellexperiencehost.exe",
  "startmenuexperiencehost.exe",
  "lockapp.exe",
  "textinputhost.exe",
]);

/** A curious remark about the app in front, or null to stay quiet. */
export function commentOn(process: string, title: string): string | null {
  if (IGNORED.has(process)) return null;
  const category = CATEGORIES.find((c) => c.processes.includes(process));
  if (!category) {
    const name = process.replace(/\.exe$/, "");
    const pretty = name.charAt(0).toUpperCase() + name.slice(1);
    return pick([
      L(`What's ${pretty}? 🤔`, `O que é ${pretty}? 🤔`),
      "Hmm, what are you doing? 🧐",
      L(`Ooh, ${pretty}! Is it fun?`, `Ooh, ${pretty}! É divertido?`),
    ]);
  }
  const lowered = ` ${title.toLowerCase()} `;
  const byTitle = category.titles?.find((t) => t.words.some((word) => lowered.includes(word)));
  return pick(byTitle?.lines ?? category.lines);
}

/** A friendly name for the app in front, for "you've been in X for an hour". */
export function appName(process: string): string {
  const name = process.replace(/\.exe$/, "");
  const known: Record<string, string> = {
    code: "VS Code",
    chrome: "Chrome",
    msedge: "Edge",
    firefox: "Firefox",
    discord: "Discord",
    winword: "Word",
    excel: "Excel",
    powerpnt: "PowerPoint",
    windowsterminal: "the terminal",
    explorer: "Explorer",
  };
  return known[name] ?? name.charAt(0).toUpperCase() + name.slice(1);
}
