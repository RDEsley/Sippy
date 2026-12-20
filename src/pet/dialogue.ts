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
export type ChoiceAction = "drink" | "trick" | "special";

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

/** How it starts when you ask to talk. */
export const TALK_OPENERS: readonly string[] = [
  "I'm all ears! What'll it be? 💬",
  "Oh, a chat! What about?",
  "Yes? I'm listening. 👂",
];

/** "How are you?", when there's nothing special to tell. */
export const DOING_FINE: readonly string[] = [
  "I'm good! Better now that you asked. 😊",
  "Hydrated and happy. And you, had your water?",
  "Can't complain: nice desktop, nice company.",
  "A bit sleepy, a bit curious. The usual.",
  "Great! Today I watched your cursor go by 300 times.",
];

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

const guessHand = (yours: "left" | "right") => (): string => {
  const drop = pick(["left", "right"] as const);
  return drop === yours
    ? L("You found it! The drop is yours. Drink it. 💧", "Achou! A gota é sua. Agora bebe. 💧")
    : L("Wrong hand! It was in the other one. Hehe. 😜", "Mão errada! Tava na outra. Hehe. 😜");
};

const coinFlip = (): string =>
  Math.random() < 0.5
    ? L("Heads! You drink a glass. 💧", "Cara! Você bebe um copo. 💧")
    : L("Tails! You drink a glass. Funny how that works. 😏", "Coroa! Você bebe um copo. Engraçado, né? 😏");

const STORIES: Record<"adventure" | "mystery" | "romance", readonly (readonly [string, string])[]> = {
  adventure: [
    [
      "A brave human crossed the Desert of Desk. Their only weapon: a water bottle. They won. The end. 🏜️",
      "Um humano corajoso atravessou o Deserto da Mesa. Sua única arma: uma garrafa d'água. Venceu. Fim. 🏜️",
    ],
    [
      "Once, a hero climbed Mount Keyboard to find the Legendary Glass. It was in the kitchen all along. 🏔️",
      "Um herói escalou o Monte Teclado atrás do Copo Lendário. Ele estava na cozinha o tempo todo. 🏔️",
    ],
  ],
  mystery: [
    [
      "The case of the empty glass: who drank it? ...It was you. Case closed. 🕵️",
      "O caso do copo vazio: quem bebeu? ...Foi você. Caso encerrado. 🕵️",
    ],
    [
      "Every night, a cookie went missing from the jar. The culprit left crumbs... and a puddle. 🍪",
      "Toda noite sumia um biscoito do pote. O culpado deixou migalhas... e uma poça. 🍪",
    ],
  ],
  romance: [
    [
      "A lonely glass waited on the desk every day. One day, a hand finally reached for it. ♥",
      "Um copo solitário esperava na mesa todo dia. Até que uma mão finalmente o pegou. ♥",
    ],
    [
      "Ice met Water. It melted. They were together forever after. 🧊💧",
      "O Gelo conheceu a Água. Derreteu. Ficaram juntos para sempre. 🧊💧",
    ],
  ],
};

const story = (genre: keyof typeof STORIES) => (): string => {
  const [en, pt] = pick(STORIES[genre]);
  return L(en, pt);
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
  {
    text: "Snack check! What did you eat last?",
    choices: [
      {
        label: "🍎 Something healthy",
        reply: "Look at you! Add a glass of water and it's a perfect combo. 🏆",
        expression: PROUD,
      },
      { label: "🍫 Something sweet", reply: "Sweet tooth! Water helps with that too. 😏", expression: SMUG },
      { label: "🤔 I forgot to eat", reply: "Hey! Food AND water, please. I'll wait. 🥺", expression: SAD },
    ],
  },
  {
    text: "How did you sleep last night?",
    choices: [
      { label: "😴 Great", reply: "Yay! Rested and hydrated is the dream combo.", expression: HAPPY },
      {
        label: "🥱 Not much",
        reply: "Oof. Water can help you feel less foggy. Go easy on yourself today.",
        expression: { eyes: "teary", mouth: "pout", brows: "worried" },
      },
    ],
  },
  {
    text: "Would you rather fight one giant glass or a hundred tiny glasses?",
    choices: [
      { label: "One giant", reply: "Brave! Very brave. Start with a normal one. 💪", expression: PROUD },
      { label: "100 tiny", reply: "Smart. Sip by sip. That's the way. 🥤", expression: HAPPY },
    ],
  },
  {
    text: "Pick my next hat!",
    choices: [
      { label: "🎩 Fancy", reply: "Ooh la la. Check the Accessories in settings! 🎩", expression: LOVE },
      { label: "👑 Royal", reply: "A crown? I'll have to level up for that one. 👑", expression: PROUD },
      { label: "🙅 No hat", reply: "Au naturel. Respect.", expression: SMUG },
    ],
  },
  {
    text: "Quick! Shoulders up or down?",
    choices: [
      {
        label: "Up... oops",
        reply: "Drop them! Deep breath. Better? 🙆",
        expression: { eyes: "normal", mouth: "smile", brows: "worried" },
      },
      { label: "Down", reply: "Relaxed and ready. Nice posture! 🪑", expression: PROUD },
    ],
  },
  {
    text: "Is your water bottle full right now?",
    choices: [
      { label: "Yes", reply: "Then take a sip! It's not decoration. 😄", expression: SMUG },
      {
        label: "Empty",
        reply: "Refill mission! Go go go! 🚰",
        expression: { eyes: "wide", mouth: "grin", brows: "raised" },
      },
      { label: "What bottle?", reply: "...We need to talk. Get a bottle. 😤", expression: SAD },
    ],
  },
  {
    text: "Guess which hand the water drop is in! 🤲",
    choices: [
      { label: "👈 Left", reply: guessHand("left"), expression: SMUG },
      { label: "Right 👉", reply: guessHand("right"), expression: SMUG },
    ],
  },
  {
    text: "High five? ✋",
    choices: [
      { label: "✋ High five!", reply: "YEAH! 🙌 Best hand ever.", expression: PROUD },
      { label: "🙅 Leave you hanging", reply: "...My hand is still up. Forever. 😢", expression: SAD },
    ],
  },
  {
    text: "Want to see my special move? ✨",
    choices: [
      { label: "Show me!", reply: "Stand back... this is the big one!", expression: PROUD, action: "special" },
      {
        label: "Not now",
        reply: "Fine. I'll save it for a special occasion.",
        expression: { eyes: "half", mouth: "pout", brows: "worried", puffed: true },
      },
    ],
  },
  {
    text: "Would you rather live on a cloud or under the sea?",
    choices: [
      { label: "☁️ Cloud", reply: "Fluffy and rainy! Free water every day. ☁️", expression: HAPPY },
      { label: "🌊 Sea", reply: "Surrounded by water and still can't drink it. Poetic. 🐠", expression: SMUG },
    ],
  },
  {
    text: "Coin flip! Heads or tails? 🪙",
    choices: [
      { label: "Heads", reply: coinFlip, expression: SMUG },
      { label: "Tails", reply: coinFlip, expression: SMUG },
    ],
  },
  {
    text: "Let's sip together! On three. One... two...",
    choices: [
      { label: "Three! 💧", reply: "Cheers! 🥂 Hydration buddies!", expression: LOVE },
      {
        label: "No glass here",
        reply: "Then go fill one! I'll count again later. 🚰",
        expression: { eyes: "wide", mouth: "o", brows: "raised" },
      },
    ],
  },
  {
    text: "Story time! Pick a genre. 📖",
    choices: [
      { label: "⚔️ Adventure", reply: story("adventure"), expression: PROUD },
      { label: "🕵️ Mystery", reply: story("mystery"), expression: { eyes: "half", mouth: "smirk", brows: "raised" } },
      { label: "♥ Romance", reply: story("romance"), expression: LOVE },
    ],
  },
];

/** Asked when the user comes back after a while away. */ export const WELCOME_BACK: Question = {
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
  "Your plants get water. Do you? 🪴",
  "Breathe in... breathe out... now sip. 🧘",
  "I believe in you. And in water. Mostly water.",
  "Tiny reminder: you're doing great today. 💙",
  "Ever notice you get thirsty right after a reminder? Coincidence? 👀",
  "Fun fact: by the time you feel thirsty, you're already a bit dehydrated.",
  "Fun fact: water helps you focus. You're welcome, brain.",
  "If you look away from the screen for 20 seconds, I'll do a little dance.",
  "Unclench your jaw. Yes, you. 😌",
];

/** Lines for the time of day and the day of the week, so the pet notices the clock. */
export function timeLines(now: Date): string[] {
  const hour = now.getHours();
  const day = now.getDay();
  const lines: string[] = [];
  if (hour >= 5 && hour < 10)
    lines.push("Good morning! Start the day with a glass of water. ☀️", "Morning! Water first, coffee second. Deal?");
  else if (hour >= 11 && hour < 14) lines.push("Lunch time soon? Bring a glass of water with you. 🍽️");
  else if (hour >= 14 && hour < 17)
    lines.push(
      "Afternoon slump? Water and a stretch work wonders. 🙆",
      "The 3 pm sleepies are here. Fight them with water!",
    );
  else if (hour >= 18 && hour < 22)
    lines.push("Evening already? You did good today. 🌙", "Winding down? A last glass before bed is nice.");
  else if (hour >= 22 || hour < 5)
    lines.push(
      "It's late... are you sure you shouldn't sleep? 🌙",
      "Night owl mode. At least keep your water close. 🦉",
    );
  if (day === 1) lines.push("Monday! New week, new chance to drink water. 💪");
  if (day === 5) lines.push("It's Friday! Hydrate for the weekend. 🎉");
  if (day === 0 || day === 6) lines.push("Weekend at the computer? I'm not judging. I'm here too. 😄");
  return lines;
}
/** What kind of app is in front, for pets with their own take on it. */
export type AppKind =
  | "code"
  | "browser"
  | "chat"
  | "music"
  | "office"
  | "terminal"
  | "art"
  | "gamedev"
  | "files"
  | "games"
  | "stream"
  | "meeting"
  | "notes"
  | "video";

export interface Category {
  kind: AppKind;
  processes: readonly string[];
  lines: readonly string[];
  /** Lines picked by a word in the window title instead. */
  titles?: readonly { words: readonly string[]; lines: readonly string[] }[];
}

export const CATEGORIES: readonly Category[] = [
  {
    kind: "code",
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
      "Tests green? Glass full? Then we're good.",
      "Missing a bracket somewhere. I can feel it.",
      "Rubber duck debugging? I'm right here. Explain it to me.",
      "Ship it! ...after a sip.",
    ],
  },
  {
    kind: "browser",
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
      "Researching something important? Hydrate the brain first.",
      "Close a tab, drink a glass. Fair trade.",
    ],
    titles: [
      { words: ["youtube"], lines: ["Watching videos? Can I watch too? 👀", "One more video, then water. Promise?"] },
      {
        words: ["netflix", "prime video", "disney", "crunchyroll"],
        lines: ["Movie time? Grab some water first! 🍿💧", "Is it a good one? No spoilers!"],
      },
      { words: ["github", "gitlab"], lines: ["Shipping code? 🚀", "Is the build green? Is YOUR water glass full?"] },
      {
        words: ["stack overflow"],
        lines: ["Copying from Stack Overflow again? 😏", "Marked as duplicate. Of a glass of water. 💧"],
      },
      { words: ["docs", "documentation", "mdn"], lines: ["Reading the docs? A true professional. 🧐"] },
      { words: ["figma"], lines: ["Pixel pushing? Push a glass of water too."] },
      { words: ["linkedin"], lines: ["Networking? Tell them about me. I'm very hydrated."] },
      { words: ["wikipedia"], lines: ["Wiki rabbit hole? Bring water, it's a long way down. 🐇"] },
      { words: ["maps", "booking", "airbnb"], lines: ["Planning a trip? Pack a water bottle! 🧳"] },
      { words: ["recipe", "receita", "ifood", "ubereats", "rappi"], lines: ["Food! Can I have some? With water? 🍜"] },
      { words: ["anime", "manga"], lines: ["Anime time? Hydrate between episodes! 📺"] },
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
    kind: "chat",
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
      "Send a water reminder to your friends too. Spread the hydration.",
      "Typing... typing... still typing. Sip while you wait for a reply.",
    ],
  },
  {
    kind: "music",
    processes: ["spotify.exe", "music.ui.exe", "applemusic.exe"],
    lines: ["What are we listening to? 🎵", "Is this a bop? *wiggles* ♪", "Turn it up! ...and drink some water. 🎶"],
  },
  {
    kind: "office",
    processes: ["excel.exe"],
    lines: ["Spreadsheets... thrilling. 😴", "Add a column for glasses of water!"],
  },
  { kind: "office", processes: ["winword.exe"], lines: ["Writing something? Use the word 'water'! ✍️"] },
  { kind: "office", processes: ["powerpnt.exe"], lines: ["Slides! Add one about hydration. 📊"] },
  {
    kind: "terminal",
    processes: ["windowsterminal.exe", "cmd.exe", "powershell.exe", "pwsh.exe", "wt.exe", "conhost.exe"],
    lines: [
      "Hacker mode activated 💻",
      "Typing scary commands? 😨",
      "sudo drink water",
      'git commit -m "drank water"',
      "Please don't rm -rf me. 🥺",
    ],
  },
  {
    kind: "art",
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
    kind: "gamedev",
    processes: ["unity.exe", "unity hub.exe", "godot.exe", "unrealeditor.exe"],
    lines: ["Making a game? Put me in it! 🎮", "Is there a water level? There should be."],
  },
  {
    kind: "files",
    processes: ["explorer.exe"],
    lines: ["Looking for something? 🔍", "Lost a file? I didn't eat it. Probably."],
  },
  {
    kind: "games",
    processes: ["steam.exe", "steamwebhelper.exe", "epicgameslauncher.exe", "battle.net.exe", "riotclientservices.exe"],
    lines: [
      "Gaming? Hydrate before the boss fight! 🎮",
      "Which game? Can I be player 2?",
      "Health potion = glass of water. Use it.",
      "Remember to save. And to drink.",
    ],
  },
  {
    kind: "stream",
    processes: ["obs64.exe"],
    lines: ["Are we live?! 😳 *fixes hair*", "Say hi to chat for me! And tell them to drink water."],
  },
  {
    kind: "meeting",
    processes: ["zoom.exe", "webex.exe", "skype.exe"],
    lines: ["In a meeting? I'll be quiet. Mostly. 🤫", "Meetings are thirsty work. Keep a glass nearby."],
  },
  {
    kind: "notes",
    processes: ["notion.exe", "obsidian.exe", "onenote.exe", "evernote.exe"],
    lines: ["Taking notes? Write down: drink water. ✍️", "Organizing your life? Start with hydration."],
  },
  {
    kind: "games",
    processes: ["minecraft.exe", "robloxplayerbeta.exe", "league of legends.exe", "valorant.exe", "cs2.exe"],
    lines: ["GG! Now drink some water. 🎮", "Don't rage, hydrate. 💧"],
  },
  {
    kind: "video",
    processes: ["vlc.exe", "mpc-hc64.exe", "potplayermini64.exe"],
    lines: ["Movie night? Popcorn and water! 🍿"],
  },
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

/** The kind of app in front, or null when it's unknown or not worth a remark. */
export function appKind(process: string): AppKind | null {
  if (IGNORED.has(process)) return null;
  return CATEGORIES.find((c) => c.processes.includes(process))?.kind ?? null;
}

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
