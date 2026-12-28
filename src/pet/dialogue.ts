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
export type ChoiceAction = "drink" | "special" | "refuse";

export interface Choice {
  label: string;
  reply: string | (() => string);
  expression?: Expression;
  action?: ChoiceAction;
  /** A yes or a no gets a button of its own color. */
  kind?: "yes" | "no";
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
  "Ooh, talk time! What'll it be? ✨",
  "At your service. Pick one! 🫡",
  "I've got time. All of it. What's up?",
  "*sits up* I'm paying attention!",
];

/** "How are you?", when there's nothing special to tell. */
export const DOING_FINE: readonly string[] = [
  "I'm good! Better now that you asked. 😊",
  'Good! I was just thinking about why we say "good" before we even check. Checking... yes, good.',
  "Can't complain: nice desktop, nice company.",
  "A bit sleepy, a bit curious. The usual.",
  "Great! Today I watched your cursor go by 300 times.",
  'All good here. How about you? "Fine" doesn\'t count.',
  "Pretty good! I found a nice spot on your screen.",
  "Happy. No reason. The best kind.",
  "Nothing's on fire. I checked.",
  "Better than a Monday, that's for sure.",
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
      `I picked ${mine} too! Tie. Great minds! Rematch? 🤝`,
      `Eu também escolhi ${mine}! Empate. Pensamos igual! Revanche? 🤝`,
    );
  return beats[yours] === mine
    ? L(`I picked ${mine}. You win! 🏆`, `Escolhi ${mine}. Você ganhou! 🏆`)
    : L(`I picked ${mine}. I WIN! 😎`, `Escolhi ${mine}. EU GANHEI! 😎`);
};

const guessHand = (yours: "left" | "right") => (): string => {
  const drop = pick(["left", "right"] as const);
  return drop === yours
    ? L("You found it! Were you peeking? 👀", "Achou! Você tava espiando? 👀")
    : L("Wrong hand! It was in the other one. Hehe. 😜", "Mão errada! Tava na outra. Hehe. 😜");
};

const coinFlip = (yours: "heads" | "tails") => (): string => {
  const side = pick(["heads", "tails"] as const);
  const shown = side === "heads" ? L("Heads", "Cara") : L("Tails", "Coroa");
  return side === yours
    ? L(
        `${shown}! You win. Did you notice you already knew what you wanted? 🪙`,
        `${shown}! Você ganhou. Reparou que já estava torcendo por um lado? 🪙`,
      )
    : L(
        `${shown}! Not this time. The coin has no memory, so try again. 🪙`,
        `${shown}! Não foi dessa vez. A moeda não tem memória, tenta de novo. 🪙`,
      );
};

const STORIES: Record<"adventure" | "mystery" | "romance", readonly (readonly [string, string])[]> = {
  adventure: [
    [
      'A mapmaker drew the whole world except one valley, where she wrote: "I didn\'t go." For years travellers went there just to see it. Her most famous map was the one that admitted a gap. 🗺️',
      'Uma cartógrafa desenhou o mundo inteiro, menos um vale, onde escreveu: "aqui eu não fui". Durante anos, viajantes foram até lá só pra ver. O mapa mais famoso dela foi o que admitiu uma lacuna. 🗺️',
    ],
    [
      "A knight spent ten years looking for the dragon. When he found it, it was old and wanted company. They play cards on Thursdays. The village still thinks it's a terrible battle. 🐉",
      "Um cavaleiro passou dez anos procurando o dragão. Quando achou, ele era velho e queria companhia. Jogam baralho às quintas. A vila ainda acha que é uma batalha terrível. 🐉",
    ],
    [
      "A girl climbed a mountain to ask the wise man the meaning of life. He'd gone down to ask the people in the village. They met halfway and had lunch. Neither of them asked anything. ⛰️",
      "Uma menina subiu a montanha pra perguntar ao sábio o sentido da vida. Ele tinha descido pra perguntar ao povo da vila. Se encontraram no meio e almoçaram. Ninguém perguntou nada. ⛰️",
    ],
  ],
  mystery: [
    [
      'Every night someone moved the clock in the square five minutes back. The detective caught the culprit: the baker, who wanted the station\'s couples to have a longer goodbye. The case was filed under "not a crime". 🕰️',
      'Toda noite alguém atrasava o relógio da praça em cinco minutos. O detetive pegou o culpado: o padeiro, que queria dar aos casais da estação uma despedida mais longa. O caso foi arquivado como "não é crime". 🕰️',
    ],
    [
      "Letters with no sender kept arriving at the old man's house, all kind. He investigated for months. The handwriting was his: his wife had asked him to write them years before, for when he forgot. ✉️",
      "Cartas sem remetente chegavam à casa do velhinho, todas gentis. Ele investigou por meses. A letra era dele: a esposa tinha pedido que ele as escrevesse anos antes, pra quando esquecesse. ✉️",
    ],
    [
      'Every night, a cookie went missing from the jar. They installed a camera. The film showed the owner of the house, sleepwalking, leaving a note: "great cookies". 🍪',
      'Toda noite sumia um biscoito do pote. Instalaram uma câmera. O vídeo mostrou o dono da casa, sonâmbulo, deixando um bilhete: "ótimos biscoitos". 🍪',
    ],
  ],
  romance: [
    [
      "Two neighbours heard each other's piano through the wall for a year. One day she stopped halfway through a tune, and he finished it on the other side. That was the first conversation. 🎹",
      "Dois vizinhos ouviram o piano um do outro pela parede durante um ano. Um dia ela parou no meio de uma música, e ele terminou do outro lado. Foi a primeira conversa. 🎹",
    ],
    [
      'He always burnt the toast, and she always said she liked it that way. Forty years later he found out she didn\'t. "I liked having breakfast with you," she explained. 🍞',
      'Ele sempre queimava a torrada, e ela sempre dizia que gostava assim. Quarenta anos depois ele descobriu que não. "Eu gostava era de tomar café com você", ela explicou. 🍞',
    ],
    [
      "The Moon fell in love with the sea and couldn't come down. So she pulls gently, twice a day, and he rises a little towards her. People call it the tide. 🌙",
      "A Lua se apaixonou pelo mar e não podia descer. Então ela puxa de levinho, duas vezes por dia, e ele sobe um pouco na direção dela. O povo chama de maré. 🌙",
    ],
  ],
};

const story = (genre: keyof typeof STORIES) => (): string => {
  const [en, pt] = pick(STORIES[genre]);
  return L(en, pt);
};

export const QUESTIONS: readonly Question[] = [
  {
    text: "Pizza or sushi tonight?",
    choices: [
      {
        label: "🍕 Pizza",
        reply: "Good choice. The margherita is said to be named after a queen of Italy, Margherita. Royal dinner! 👑",
        expression: HAPPY,
      },
      {
        label: "🍣 Sushi",
        reply:
          "Sushi began as a way to keep fish: it was packed in rice that fermented, and the rice was thrown away! 🍣",
        expression: SMUG,
      },
    ],
  },
  {
    text: "If you could have one superpower, which one?",
    choices: [
      {
        label: "🕊️ Flying",
        reply: "Watch out for birds. And planes. And take me along, I travel light. 🎒",
        expression: HAPPY,
      },
      { label: "⏱️ Stop time", reply: "Endless naps, zero guilt. I see the appeal. 😴", expression: SMUG },
      {
        label: "🧠 Read minds",
        reply: "Careful: you'd hear what people think about how loud you type. ⌨️",
        expression: SMUG,
      },
    ],
  },
  {
    text: "Cats or dogs?",
    choices: [
      {
        label: "🐱 Cats",
        reply: "A cat purrs somewhere around 25 to 150 times a second. A tiny engine of calm. 🐈",
        expression: LOVE,
      },
      {
        label: "🐶 Dogs",
        reply: "A border collie called Chaser learned the names of over a thousand toys. I can't find one sock. 🐕",
        expression: PROUD,
      },
      { label: "🐾 Both", reply: "Very diplomatic. The cat will remember this. 😼", expression: SMUG },
    ],
  },
  {
    text: "Morning person or night owl?",
    choices: [
      {
        label: "🌅 Morning",
        reply: "You get the quiet hours before the world wakes up. Good deal. ☀️",
        expression: HAPPY,
      },
      {
        label: "🦉 Night",
        reply:
          "Part of it is in your genes: some body clocks really do run late. You're not broken, just scheduled. 🌙",
        expression: SMUG,
      },
    ],
  },
  {
    text: "What would you do with a free day?",
    choices: [
      { label: "🛌 Rest", reply: "Resting isn't wasting. Brains tidy up when you stop. 🧹", expression: HAPPY },
      { label: "🚶 Go out", reply: "Take the long way. The short way never has surprises. 🗺️", expression: PROUD },
      {
        label: "🎨 Make something",
        reply: "Yes! Make it badly if you have to. The good version comes after. 🎨",
        expression: LOVE,
      },
    ],
  },
  {
    text: "Ice cream time. Choose wisely.",
    choices: [
      { label: "🍫 Chocolate", reply: "A classic. You like a sure thing. 🍫", expression: HAPPY },
      {
        label: "🍓 Strawberry",
        reply: "A strawberry isn't a true berry to a botanist, but a banana is. Science is weird. 🍌",
        expression: SMUG,
      },
      {
        label: "🌼 Vanilla",
        reply: "Vanilla comes from an orchid, and farmers pollinate most of its flowers by hand. Fancy choice! 🌸",
        expression: PROUD,
      },
    ],
  },
  {
    text: "Quiz! How many hearts does an octopus have?",
    choices: [
      {
        label: "Three",
        reply: "Correct! Two push blood through the gills and one through the rest of the body. 🐙",
        expression: PROUD,
      },
      {
        label: "One",
        reply: "It's three! Two for the gills and one for everything else. Overachievers. 🐙",
        expression: SMUG,
      },
    ],
  },
  {
    text: "Quiz! Which planet has the longest day?",
    choices: [
      {
        label: "🟠 Jupiter",
        reply: "Nope! Jupiter has the shortest, about 10 hours. Venus wins: one spin takes 243 Earth days. 🪐",
        expression: SMUG,
      },
      {
        label: "🟡 Venus",
        reply: "Right! One spin of Venus takes 243 Earth days, longer than its own year. 🤯",
        expression: PROUD,
      },
    ],
  },
  {
    text: "What's the soundtrack today?",
    choices: [
      {
        label: "🎵 Music",
        reply: "Songs without words usually get in the way less when you're reading. Just saying. 🎧",
        expression: HAPPY,
      },
      { label: "🤫 Silence", reply: "Silence is underrated. Best track on the album. 🔇", expression: SMUG },
      { label: "🌧️ Rain", reply: "Nature's own white noise. Excellent taste. 🌧️", expression: LOVE },
    ],
  },
  {
    text: "Any small win today? Anything counts.",
    choices: [
      { label: "🏆 Yes!", reply: "Yes!! Small wins stack. Next thing you know, it's a big one. 🧱", expression: PROUD },
      { label: "🤏 Tiny one", reply: "Tiny counts. Getting this far counts. I'm counting it. ✅", expression: HAPPY },
      {
        label: "😅 Not yet",
        reply: "There's still time. Pick the smallest thing and do that one. I'll watch. 👀",
        expression: LOVE,
      },
    ],
  },
  {
    text: "Beach or mountains?",
    choices: [
      {
        label: "🏖️ Beach",
        reply: "Sand is mostly rock and shell worn down over thousands of years. You're walking on history. 🐚",
        expression: HAPPY,
      },
      {
        label: "⛰️ Mountains",
        reply: "Everest is still growing a few millimetres a year. Climb it before it gets taller. 🧗",
        expression: SMUG,
      },
    ],
  },
  {
    text: "Choose a door!",
    choices: [
      { label: "🚪 Left", reply: "A very comfy chair! Sit up straight in it, though. 🪑", expression: SMUG },
      { label: "🚪 Middle", reply: "A room full of kittens! No more work today. 🐱", expression: LOVE },
      { label: "🚪 Right", reply: "A library with every book you meant to read. No pressure. 📚", expression: HAPPY },
    ],
  },
  {
    text: "Have you moved around today?",
    choices: [
      { label: "🚶 Yes", reply: "Nice! Moving a bit helps the brain too, not just the legs. 🧠", expression: PROUD },
      {
        label: "🪑 Not yet",
        reply: "Stand up, reach for the ceiling, sit down. Done: ten seconds of exercise. 🙆",
        expression: HAPPY,
      },
    ],
  },
  {
    text: "Guess! Who is closer in time to Cleopatra: the pyramids or the Moon landing?",
    choices: [
      {
        label: "🔺 Pyramids",
        reply: "It's the Moon landing! The Great Pyramid was already about 2,500 years old when she was born. 🚀",
        expression: SMUG,
      },
      {
        label: "🌙 Moon landing",
        reply: "Right! The Great Pyramid was already ancient to her. Time is strange. 🤯",
        expression: PROUD,
      },
    ],
  },
  {
    text: "Want a tiny challenge?",
    choices: [
      {
        label: "💪 Bring it",
        reply: "Find three blue things around you. Go! It's called noticing, and it's free. 💙",
        expression: PROUD,
      },
      { label: "🙈 Later", reply: "Later it is. The challenge isn't going anywhere. 😌", expression: HAPPY },
    ],
  },
  {
    text: "If today had a title, like a chapter in a book, which would it be?",
    choices: [
      {
        label: "🌤️ A calm one",
        reply: "Calm chapters are where the characters become friends. Nobody skips them the second time. 📖",
        expression: HAPPY,
      },
      {
        label: "🌪️ Chaos",
        reply: "Then you're in the middle of the plot. That's where the reader can't put the book down. 📖",
        expression: PROUD,
      },
      {
        label: "🤷 No idea",
        reply: "Good. Titles usually come at the end anyway.",
        expression: { eyes: "half", mouth: "smile", brows: "raised" },
      },
    ],
  },
  {
    text: "How are you feeling today?",
    choices: [
      {
        label: "😊 Great",
        reply: "Yay! Remember this feeling: on a grey day, it'll be proof that it exists.",
        expression: HAPPY,
      },
      {
        label: "😐 Meh",
        reply: '"Meh" is an honest answer. Not every day has to shine. Some just hold the others together.',
        expression: { eyes: "normal", mouth: "smile", brows: "worried" },
      },
      {
        label: "😫 Tired",
        reply:
          "Is it tiredness that sleep fixes, or the other kind? They need different medicines. Go gently today. 🙆",
        expression: { eyes: "teary", mouth: "pout", brows: "worried" },
      },
    ],
  },
  {
    text: "Would you rather know the future or change the past?",
    choices: [
      {
        label: "🔮 The future",
        reply: "Careful: a film with spoilers loses half its charm. Which part would you want to know?",
        expression: SMUG,
      },
      {
        label: "⏪ The past",
        reply: "The person who'd know how to fix it only exists because it went wrong. Funny knot, isn't it?",
        expression: { eyes: "half", mouth: "smile", brows: "raised" },
      },
      { label: "🙅 Neither", reply: "At peace with both? Teach me. I'm serious.", expression: LOVE },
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
    text: "Quiz! Which came first: sharks or trees?",
    choices: [
      {
        label: "🦈 Sharks",
        reply: "Yes! Sharks were swimming around long before there was a single tree. They're older than shade! 🦈",
        expression: PROUD,
      },
      {
        label: "🌳 Trees",
        reply: "It was sharks! They're over 400 million years old, and trees came later. I was shocked too. 🦈",
        expression: SMUG,
      },
    ],
  },
  {
    text: "What are you up to?",
    choices: [
      {
        label: "💻 Work",
        reply: "What part of it do you like? Hold on to that part on the boring days. 💪",
        expression: HAPPY,
      },
      {
        label: "🎮 Fun",
        reply: "Good! Playing is how every animal learns the most important things. Officially, you're studying. 🎉",
        expression: PROUD,
      },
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
        reply:
          "Fun fact to cool you down: crickets chirp faster in the heat. They're little thermometers with legs. 🦗",
        expression: { eyes: "squeeze", mouth: "blep", brows: "none", sweat: true },
      },
      {
        label: "❄️ Cold",
        reply: "No two snowflakes grow quite the same, because each one takes its own path down. A bit like people. ❄️",
        expression: HAPPY,
      },
    ],
  },
  {
    text: "Snack check! What did you eat last?",
    choices: [
      {
        label: "🍎 Something healthy",
        reply: "Look at you! Tomorrow's you just sent a thank-you note. 🏆",
        expression: PROUD,
      },
      {
        label: "🍫 Something sweet",
        reply: "Bitter cocoa was money for the Aztecs. You've just eaten a bank note. 😏",
        expression: SMUG,
      },
      {
        label: "🤔 I forgot to eat",
        reply: "Hey! Half of bad moods are hunger in disguise. Go eat something, I'll wait. 🥺",
        expression: SAD,
      },
    ],
  },
  {
    text: "How did you sleep last night?",
    choices: [
      {
        label: "😴 Great",
        reply: "Yay! While you slept, your brain was filing away yesterday. Good team.",
        expression: HAPPY,
      },
      {
        label: "🥱 Not much",
        reply: "Oof. Today everything will look a bit worse than it is. Leave the big decisions for tomorrow.",
        expression: { eyes: "teary", mouth: "pout", brows: "worried" },
      },
    ],
  },
  {
    text: "Is it better to be a beginner at many things or a master of one?",
    choices: [
      {
        label: "🌱 Many",
        reply:
          "Beginners have a superpower: they still find everything amazing. Many ideas are born from mixing two hobbies.",
        expression: HAPPY,
      },
      {
        label: "🎯 One",
        reply: "Masters keep seeing new details in the same thing. Depth is also a way of travelling.",
        expression: PROUD,
      },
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
    text: "What do you do when nobody is watching and you're happy?",
    choices: [
      {
        label: "💃 Dance",
        reply: "I knew it! Dancing badly and happily is an ancient art. Humans did it before they wrote. 💃",
        expression: PROUD,
      },
      {
        label: "🎤 Sing",
        reply: "The shower has good acoustics and an audience that never boos. 🎤",
        expression: HAPPY,
      },
      {
        label: "😌 Nothing, I enjoy it",
        reply: "Joy that doesn't need to be shown to anyone. That's the rarest kind.",
        expression: LOVE,
      },
    ],
  },
  {
    text: "Guess which hand the coin is in! 🤲",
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
    text: "Would you rather live on a cloud or under the sea?",
    choices: [
      {
        label: "☁️ Cloud",
        reply: "Great view, but you'd see everyone and touch no one. Take somebody along. ☁️",
        expression: HAPPY,
      },
      {
        label: "🌊 Sea",
        reply: "We know the surface of Mars better than the bottom of the sea. You'd be an explorer! 🐠",
        expression: SMUG,
      },
    ],
  },
  {
    text: "Coin flip! Heads or tails? 🪙",
    choices: [
      { label: "Heads", reply: coinFlip("heads"), expression: SMUG },
      { label: "Tails", reply: coinFlip("tails"), expression: SMUG },
    ],
  },
  {
    text: "Who taught you something you still use today?",
    choices: [
      {
        label: "👨‍👩‍👧 Family",
        reply: "Then a bit of them lives in your hands every time you do it. Do they know?",
        expression: LOVE,
      },
      {
        label: "🧑‍🏫 A teacher",
        reply: "Teachers plant things and rarely see the tree. A message from you would make their year.",
        expression: HAPPY,
      },
      {
        label: "💥 Life, the hard way",
        reply: "A strict teacher: it gives the test first and the lesson after. And you passed.",
        expression: PROUD,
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

/** Things the pet says out of the blue when it's calm. */
export const IDLE_LINES: readonly string[] = [
  "You can't tickle yourself: your brain predicts the touch and cancels the surprise. Go on, try. I'll pretend not to look. 🧠",
  'If you say a word many times in a row, it stops making sense. Try "spoon". Spoon. Spoon. Now I\'m scared of spoons. 🥄',
  "I'm bored. Throw me? 🎈",
  "*hums a little song* ♪",
  "Have you stretched today? 🙆",
  "Blink! Your eyes need a break too. 👀",
  "Psst... double-click me. I have questions.",
  "If you drag me fast and let go, I fly! Wanna try?",
  "Rub the cursor on me for pats. ♥",
  "I like it when you stop and look at nothing. That's usually where good ideas are hiding.",
  "Plants lean slowly towards the light. You can't see it happening, but look again in a week. What have you been leaning towards? 🪴",
  "Breathe out slower than you breathe in. It tells your body there's no lion around. I checked: no lion. 🧘",
  "I believe in you. I don't have proof yet, but that's how believing works.",
  "You did something hard today and moved on without noticing. I noticed. 💙",
  "You're wearing socks, or not, and you'd forgotten your feet until now. The brain hides whatever doesn't change. 👀",
  "Yawning is contagious even when you only read about it. Yawn. Yaaawn. Got you, didn't I? 🥱",
  "If you explain a problem out loud to someone, you often solve it halfway. I'm available. I nod very well.",
  "If you look away from the screen for 20 seconds, I'll do a little dance.",
  "Unclench your jaw. Yes, you. 😌",
  "An octopus has three hearts and still doesn't answer messages. 🐙",
  "About to send it angry? Read it out loud once. If it sounds bad in your voice, it'll sound worse in their head. ✉️",
  "I named the pixels on your screen. That one's Steve. No, the other one.",
  "All those tabs open and you only look at one. The others have feelings, you know.",
  "If I freeze for a second, I'm not glitching. I'm building suspense.",
  "I wrote you a poem. Roses are red, water is wet. That's it. That's the poem. 🌹",
  "In some universe you're famous for the thing you do when nobody's looking. I'd buy a ticket. 🎟️",
  "They've found jars of honey in ancient Egyptian tombs. Your yoghurt won't make it to Friday. Go and check. 🍯",
  "The first five minutes are the heavy ones. Start it badly and fix it later.",
];

/** Lines for the time of day and the day of the week, so the pet notices the clock. */
export function timeLines(now: Date): string[] {
  const hour = now.getHours();
  const day = now.getDay();
  const lines: string[] = [];
  if (hour >= 5 && hour < 10)
    lines.push(
      "Good morning! Before the world tells you what to do today, choose one thing that matters to you. ☀️",
      "Morning! Today has never happened before. Neither of us knows how it goes. I love that part.",
    );
  else if (hour >= 11 && hour < 14)
    lines.push(
      "Lunch soon? Try really tasting the first bite. The other ones usually pass without anyone noticing. 🍽️",
    );
  else if (hour >= 14 && hour < 17)
    lines.push(
      "Sleepy in the afternoon? It's not laziness: the body clock really dips at this time. In some countries they invented the siesta. Wise people. 🙆",
      "Look out of the window at something far away for a bit. Your eyes have been doing push-ups up close all day.",
    );
  else if (hour >= 18 && hour < 22)
    lines.push(
      "Evening already? You did good today. 🌙",
      "The day is closing. What was the best minute of it? There's always at least one, even if it's small.",
    );
  else if (hour >= 22 || hour < 5)
    lines.push(
      "It's late... are you sure you shouldn't sleep? 🌙",
      "At night everything feels bigger: ideas and worries. Write down the first, and leave the second for the morning. 🦉",
    );
  if (day === 1)
    lines.push("Monday! It's just a day with a bad reputation. Let's give it a chance to defend itself. 💪");
  if (day === 5)
    lines.push("It's Friday! Before you run off, look back: what did you manage this week that nobody saw? I saw. 🎉");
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
      'The first computer "bug" in the logbook was a real moth, taped to the page in 1947. Yours is probably less fluffy. 🦋',
      "Tests green on the first try? Now I'm suspicious.",
      "Missing a bracket somewhere. I can feel it.",
      "Rubber duck debugging? I'm right here. Explain it to me.",
      "Ship it! Whatever stays in the drawer never teaches you anything.",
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
      "Careful: you came to look for one thing, and there are twelve others trying to convince you.",
      "So many tabs... 😵",
      "Can I see? I can't see. 🥲",
      "Good question beats quick answer. What do you really want to find out?",
      "Each open tab is a promise to a future you. Forgive a few of them.",
    ],
    titles: [
      {
        words: ["youtube"],
        lines: [
          "Watching videos? Can I watch too? 👀",
          '"Just one more" is the most popular lie on this website. I\'m in too. 🍿',
        ],
      },
      {
        words: ["netflix", "prime video", "disney", "crunchyroll"],
        lines: [
          "A film is just still pictures going by very fast. Your brain invents the movement. You're a co-author! 🍿",
          "Is it a good one? No spoilers!",
        ],
      },
      {
        words: ["github", "gitlab"],
        lines: [
          "Shipping code? 🚀",
          "Open source is thousands of strangers fixing something together for free. Humanity has its moments.",
        ],
      },
      {
        words: ["stack overflow"],
        lines: [
          "Copying from Stack Overflow again? 😏",
          "Somebody had exactly your problem, years ago, and stopped to write the answer. Thank you, stranger.",
        ],
      },
      { words: ["docs", "documentation", "mdn"], lines: ["Reading the docs? A true professional. 🧐"] },
      { words: ["figma"], lines: ["Empty space is also part of the design. It's the silence between the notes."] },
      {
        words: ["linkedin"],
        lines: ["Remember: nobody posts the day everything went wrong. This is a shop window, not a mirror."],
      },
      {
        words: ["wikipedia"],
        lines: [
          "You start at \"bread\" and end up in the Byzantine Empire. That's not getting distracted, it's travelling. 🐇",
        ],
      },
      {
        words: ["maps", "booking", "airbnb"],
        lines: ["A trip? Leave one afternoon with no plan. That's usually the one you'll be telling people about. 🧳"],
      },
      {
        words: ["recipe", "receita", "ifood", "ubereats", "rappi"],
        lines: ["Every recipe is a letter from someone who got it wrong many times so you wouldn't have to. 🍜"],
      },
      {
        words: ["anime", "manga"],
        lines: ["Anime? I hope the hero has a trauma, a dream and very improbable hair. 📺"],
      },
      {
        words: ["reddit", "twitter", " x ", "instagram", "tiktok"],
        lines: [
          "Just one more scroll, right? 😏",
          "This feed has no end on purpose. The one who decides where it ends is you. 🚪",
        ],
      },
      {
        words: ["twitch"],
        lines: [
          "Ooh, a stream! Someone talking to thousands, and each one feels it's just for them. Curious, isn't it?",
        ],
      },
      {
        words: ["gmail", "outlook", "inbox"],
        lines: [
          "Emails... want me to eat them? 🤤",
          "Not every message needs an answer today. Your inbox is other people's to-do list. 📬",
        ],
      },
      {
        words: ["chatgpt", "claude", "gemini", "copilot"],
        lines: [
          "Talking to another AI? I'm jealous. 😤",
          "Ask it well: whoever knows how to ask gets half the answer for free. And check the other half.",
        ],
      },
      {
        words: ["amazon", "mercado livre", "shopee", "aliexpress"],
        lines: ["Leave it in the cart until tomorrow. If you still want it, it was a wish. If not, it was boredom. 🛒"],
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
      "Is there someone you've been meaning to message? The window is already open...",
      "Say hi from me! 👋",
      "Gossip? 👀 Tell me everything.",
      "Text has no tone of voice. If it sounded cold, maybe it was only hurry.",
      "Typing... typing... still typing. The most suspenseful three dots in history.",
    ],
  },
  {
    kind: "music",
    processes: ["spotify.exe", "music.ui.exe", "applemusic.exe"],
    lines: [
      "What are we listening to? 🎵",
      "Is this a bop? *wiggles* ♪",
      "A song can take you back to a whole year in three seconds. Which one does that to you? 🎶",
    ],
  },
  {
    kind: "office",
    processes: ["excel.exe"],
    lines: [
      "Spreadsheets... thrilling. 😴",
      "A spreadsheet knows the price of everything. The value you have to fill in yourself.",
    ],
  },
  {
    kind: "office",
    processes: ["winword.exe"],
    lines: ["Stuck on the first line? Write a terrible one. Nobody can fix a blank page. ✍️"],
  },
  {
    kind: "office",
    processes: ["powerpnt.exe"],
    lines: ["One idea per slide. People can read or listen, and they'll choose reading. 📊"],
  },
  {
    kind: "terminal",
    processes: ["windowsterminal.exe", "cmd.exe", "powershell.exe", "pwsh.exe", "wt.exe", "conhost.exe"],
    lines: [
      "Hacker mode activated 💻",
      "Typing scary commands? 😨",
      "sudo take a deep breath",
      'git commit -m "final_final_now_really"',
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
    lines: [
      "Ooh, pretty! Draw me next! 🎨",
      "That ugly middle phase every drawing goes through? It's a phase. Keep going. 🖌️",
    ],
  },
  {
    kind: "gamedev",
    processes: ["unity.exe", "unity hub.exe", "godot.exe", "unrealeditor.exe"],
    lines: ["Making a game? Put me in it! 🎮", "A good game teaches without a manual. So does a good teacher."],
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
      "In a game, losing is just information: you learn the pattern and go back. Imagine if we did that in life. 🎮",
      "Which game? Can I be player 2?",
      "You've been saving that potion for the final boss since the first level. You're going to finish the game with 47 of them.",
      "Remember to save. Life doesn't have that button, so tell people you like them.",
    ],
  },
  {
    kind: "stream",
    processes: ["obs64.exe"],
    lines: ["Are we live?! 😳 *fixes hair*", "Say hi to chat for me! Tell them I'm the one with the talent here."],
  },
  {
    kind: "meeting",
    processes: ["zoom.exe", "webex.exe", "skype.exe"],
    lines: [
      "In a meeting? I'll be quiet. Mostly. 🤫",
      'Tip: whoever asks "what are we deciding here?" is everybody\'s hero.',
    ],
  },
  {
    kind: "notes",
    processes: ["notion.exe", "obsidian.exe", "onenote.exe", "evernote.exe"],
    lines: [
      "Write it in your own words. Copying keeps it on the page, translating keeps it in your head. ✍️",
      "Careful: organising the plan feels almost as good as doing it. Almost.",
    ],
  },
  {
    kind: "games",
    processes: ["minecraft.exe", "robloxplayerbeta.exe", "league of legends.exe", "valorant.exe", "cs2.exe"],
    lines: [
      "GG! Win or lose, praise someone on the other side. It costs nothing and surprises everyone. 🎮",
      "Lost three in a row? It's not the game anymore, it's tiredness playing for you.",
    ],
  },
  {
    kind: "video",
    processes: ["vlc.exe", "mpc-hc64.exe", "potplayermini64.exe"],
    lines: ["Movie night? Watch the credits one day: hundreds of people so you could cry for two hours. 🍿"],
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
