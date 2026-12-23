/**
 * Lumi and Kaboo, the stars of the shop, speak in their own voice: most of
 * the time they pick from these lines instead of the shared ones, and a few
 * moments come with their own little effects.
 *
 * Lines are written in English and translated through the dictionary in
 * pt.ts, like every other line; lines with a number use L().
 */
import type { Mood, Point } from "../shared/bridge";
import { L } from "../shared/i18n";
import type { AppKind, Question } from "./dialogue";
import type { Effects } from "./Effects";
import type { Expression } from "./Face";

/** The shared moments a star can say in her own words (see LINES in Pet.ts). */
export type Moment =
  | "poke"
  | "pokeWhileWaiting"
  | "petted"
  | "wakeUp"
  | "nudge"
  | "inhale"
  | "swallow"
  | "letGo"
  | "heavy"
  | "struggle"
  | "carried"
  | "spit"
  | "release"
  | "dizzy"
  | "scared"
  | "thrown"
  | "wall"
  | "splat"
  | "shaken"
  | "spill"
  | "fetching"
  | "refilled"
  | "cursorShake"
  | "sniff"
  | "nagApp";

/** Little effects for a star's big moments, at her head. */
export interface Flair {
  petted?: (effects: Effects, head: Point) => void;
  wall?: (effects: Effects, at: Point) => void;
  goal?: (effects: Effects, head: Point) => void;
  levelUp?: (effects: Effects, head: Point) => void;
}

export interface Persona {
  lines: Record<Moment, readonly string[]>;
  /** What she keeps saying in each mood that talks. */
  moods: Record<Exclude<Mood, "calm">, readonly string[]>;
  apps: Record<AppKind, readonly string[]>;
  /** Out-of-the-blue chatter, on top of her character lines. */
  idle: readonly string[];
  /** Chatter for the time of day. */
  times: (now: Date) => string[];
  /** Thanks for a glass, and for reaching the daily goal. */
  drank: (today: number, goal: number) => string[];
  goal: (today: number, goal: number) => string[];
  levelUp: (level: number) => string[];
  questions: readonly Question[];
  flair: Flair;
  /**
   * For pets that levitate: stopping short of a wall or the floor, floating
   * there looking pleased with herself, then touching down.
   */
  brake?: {
    wall: readonly string[];
    floor: readonly string[];
    ceiling: readonly string[];
    smug: readonly string[];
    landed: readonly string[];
  };
}

/** How often a star speaks in her own voice instead of the shared lines. */
export const OWN_VOICE = 0.8;

type DayPart = "morning" | "lunch" | "afternoon" | "evening" | "night";

export function dayPart(now: Date): DayPart {
  const hour = now.getHours();
  if (hour >= 5 && hour < 11) return "morning";
  if (hour >= 11 && hour < 14) return "lunch";
  if (hour >= 14 && hour < 18) return "afternoon";
  if (hour >= 18 && hour < 22) return "evening";
  return "night";
}

const HAPPY: Expression = { eyes: "happy", mouth: "grin", brows: "none" };
const PROUD: Expression = { eyes: "star", mouth: "laugh", brows: "none" };
const SMUG: Expression = { eyes: "half", mouth: "smirk", brows: "sly" };
const SLEEPY: Expression = { eyes: "closed", mouth: "smile", brows: "none" };
const SOFT: Expression = { eyes: "happy", mouth: "cat", brows: "none", blush: true };
const SHOCKED: Expression = { eyes: "wide", mouth: "shout", brows: "raised" };
const POUT: Expression = { eyes: "half", mouth: "pout", brows: "worried", puffed: true };

// --- Lumi: a calm, ancient elf, fondly ironic, who loves useless spells -------

const LUMI_TIMES: Record<DayPart, readonly string[]> = {
  morning: [
    "Morning already? I only closed my eyes for a moment.",
    "Good morning. I found a flower that only opens at dawn. It never once complained about the hour.",
    "Mornings were invented by humans. I don't approve.",
  ],
  lunch: [
    "Lunch time. I've forgotten the names of kings, but never who I ate with. 🍰",
    "Eat something. Then drink something. In that order.",
  ],
  afternoon: [
    "Afternoon. The perfect time for a nap. Many good ideas were born from doing nothing.",
    "The afternoon light is nice. Reminds me of an old journey.",
  ],
  evening: ["Evening. Another day, gone in a blink.", "The sun is setting. It does that every day. Still pretty."],
  night: [
    "It's late. Even mages sleep. Sometimes. 🌙",
    "The stars are out. They're old friends of mine. ✨",
    "The light of some stars left before you were born. It travelled all this way to be seen. Look up. ✨",
  ],
};

const LUMI: Persona = {
  lines: {
    poke: [
      "Mm. You again.",
      "I've been poked by dragons. You're much nicer.",
      "If you poke an elf long enough, she learns your name.",
      "Did you need a spell? I have one for warm socks.",
    ],
    pokeWhileWaiting: [
      "Poking me won't fill the glass. I've checked. For centuries.",
      "The glass, not me. The glass is the important part.",
      "I'll wait. I'm very good at waiting.",
    ],
    petted: [
      "Mm. Acceptable. Continue.",
      "Head pats... it's been a few centuries. ♥",
      "*ears wiggle*",
      "This is nicer than most spells I know.",
      "You may pat the elf. Gently.",
    ],
    wakeUp: [
      "Mm... is it the next century already?",
      "I was resting my eyes. For an hour. Or a decade.",
      "Five more minutes. Elf minutes.",
    ],
    nudge: ["Oops. My elbow has a mind of its own.", "A small push. Purely scientific.", "*innocent elf noises*"],
    inhale: [
      "A binding spell for cursors... hold still.",
      "Come here, little arrow.",
      "Hold still. This is ancient magic.",
    ],
    swallow: [
      "You ignored an elf. Sealed. 😠\nClick me if you want it back.",
      "I asked politely. For ages.\n(Click me to get it back.)",
    ],
    letGo: ["Fine. Released. Now drink, I'm watching. 👀", "Here. A deal is a deal. Water now. 💧"],
    heavy: [
      "Sealed tight. This orb took me a century.\nClick me if you want it back.",
      "Again, then. My patience is old, not endless. 😤\n(Click me to free your mouse.)",
    ],
    struggle: ["No.", "Ancient grip.", "Not until you listen."],
    carried: ["I am still cross, you know.", "Faster, mortal. ...Kidding."],
    spit: ["Seal broken. Do not ignore me again.", "Returned. Slightly enchanted."],
    release: ["It escaped. They usually do.", "I'll catch it in a century or two."],
    dizzy: ["The world spins... it always did, but not this fast. 😵‍💫", "I've seen dragons fly smoother."],
    scared: ["I can float, you know. ...I just forgot how.", "Not again!", "This is undignified! 😨"],
    thrown: ["Wheee. ...that's what humans say, right?", "Ah, flight. An old friend.", "Throwing an elf. Bold."],
    wall: [
      "Ow. That wall has been there for years, too.",
      "I knew a spell for that. I forgot it.",
      "*bonk* ...rude wall.",
    ],
    splat: ["I'll just stay here for a decade.", "Comfortable, actually."],
    shaken: ["Shaking an elf won't make spells fall out.", "Please. My hairpins."],
    spill: ["My water... it was perfectly aged.", "You spilled it. I'll remember this. For a long time."],
    fetching: ["I'll get more. Elves are slow, but sure.", "Wait here. I'll be back before the next century."],
    refilled: [
      "Fresh water, from an enchanted spring. Or the tap. Drink. 💧",
      "Back. Now drink it before it turns into a fossil.",
    ],
    cursorShake: [
      "Lost your cursor? It's right there. Like a moment ago.",
      "Calm down. The cursor isn't going anywhere.",
    ],
    sniff: ["Hm. What's this little arrow?", "Curious. A pointer with no spell on it."],
    nagApp: ["Switching windows won't fool an elf. Water. 💧", "I've watched empires fall. I can watch you drink."],
  },
  moods: {
    reminding: [
      "Water time. 💧\nClick my glass after you drink.",
      "Elves never forget. ...Usually. Water time.",
      "A glass of water, please. For your short human life.",
      "Even ancient mages drink water. Your turn.",
    ],
    pouting: [
      "Hm. Still nothing. I'll wait another hundred years.",
      "I'm not upset. I'm centuries of disappointed.",
      "The glass is getting lonely.",
      "*sighs in elvish*",
    ],
    mischievous: [
      "That cursor would make a lovely spell ingredient.",
      "Drink, or I learn a spell that moves mice.",
      "Oops. My magic slipped. 😏",
    ],
    hungry: [
      "A thousand years of patience, and you used it up. 😠",
      "I've been saving a spell for eating cursors.",
      "Drink, or I add your mouse to my collection.",
    ],
  },
  apps: {
    code: [
      "Spells for machines. Mine rhyme better.",
      "Your incantation is missing a bracket. Probably.",
      "Humans write spells for rocks that think. Impressive.",
    ],
    browser: ["So many scrolls open at once.", "Looking for a grimoire? Try the documentation."],
    chat: ["Tell your friends an elf says hello.", "Messages fly faster than owls now."],
    music: ["Ah, music. Elves had better songs. This one's fine too. ♪"],
    office: ["Ledgers and numbers. Even kings hated those."],
    terminal: ["Typing runes into the dark window. Careful."],
    art: ["Painting? Paint me napping. It's my best pose."],
    gamedev: ["Building a world? Hide a grimoire somewhere in it."],
    files: ["Searching the archives? I lost a spellbook in there once."],
    games: [
      "Adventuring? Take the longest road. That's where the good stories are.",
      "A party needs a mage. Just saying.",
    ],
    stream: ["Are we performing? I'll do the flower spell."],
    meeting: ["A council meeting. I'll be quiet. Mostly."],
    notes: ["Writing things down. Wise. I forget everything."],
    video: ["A moving picture. Humans are so clever."],
  },
  idle: [
    "I once spent forty years on a spell that cleans teacups. Worth it.",
    "A friend of mine lived only eighty years. I still learn from him. Time together isn't measured in years.",
    "Don't tell anyone, but treasure chests make me nervous. 📦",
    "My staff is older than most countries.",
    "A spell to fold laundry. Useless. I love it.",
    "If I nap, don't wake me for something important. Wake me for something beautiful.",
    "That witch with the big hat keeps asking me to rate her explosions.",
  ],
  times: (now) => [...LUMI_TIMES[dayPart(now)]],
  drank: (today, goal) => [
    L(`Good. ${today}/${goal}. I'll remember this one.`, `Muito bem. ${today}/${goal}. Desse eu vou lembrar.`),
    L(
      `Water, drunk. ${today}/${goal}. A small step for a human. 💧`,
      `Água, bebida. ${today}/${goal}. Um passinho pra um humano. 💧`,
    ),
    L(`${today}/${goal}. Not bad, for someone so young.`, `${today}/${goal}. Nada mal, pra alguém tão jovem.`),
  ],
  goal: (today, goal) => [
    L(
      `Goal reached: ${today}/${goal}. I'm... a little proud. 🌸`,
      `Meta batida: ${today}/${goal}. Estou... um pouco orgulhosa. 🌸`,
    ),
    L(`${today}/${goal}! That deserves flowers. Here. 🌸`, `${today}/${goal}! Isso merece flores. Toma. 🌸`),
  ],
  levelUp: (level) => [
    L(`Level ${level}. Slowly, then all at once. ✨`, `Nível ${level}. Devagar, e de repente. ✨`),
    L(
      `Level ${level}. In elf years, that's... still level ${level}.`,
      `Nível ${level}. Em anos de elfa, isso é... nível ${level} mesmo.`,
    ),
  ],
  questions: [
    {
      text: "Want to see a useless spell? ✨",
      choices: [
        { label: "Yes!", reply: "Very well. Watch closely.", expression: PROUD, action: "trick" },
        { label: "Not now", reply: "Your loss. It's a very useless spell.", expression: SMUG },
      ],
    },
    {
      text: "If you had a thousand years, what would you learn first?",
      choices: [
        {
          label: "🎻 An instrument",
          reply: "The first hundred years sound awful. After that, birds stop to listen. Start now.",
          expression: SOFT,
        },
        {
          label: "🗣️ Every language",
          reply: 'Then you\'d discover that people say the same three things in all of them. One of them is "stay".',
          expression: SOFT,
        },
      ],
    },
    {
      text: "Is a useless spell really useless if it makes someone smile?",
      choices: [
        { label: "Not at all", reply: "So you do understand magic. It took me five hundred years.", expression: HAPPY },
        {
          label: "It's still useless",
          reply: "So are flowers, songs and sunsets. Curious what we choose to keep.",
          expression: SMUG,
        },
      ],
    },
    {
      text: "How long have we known each other?",
      choices: [
        { label: "Forever", reply: "Not quite. But it already feels important.", expression: SOFT },
        { label: "A little while", reply: "For an elf, a blink. A very nice blink. ♥", expression: SOFT },
      ],
    },
    {
      text: "Should I take a nap?",
      choices: [
        { label: "Yes, rest", reply: "Wake me in a decade. Or when the flowers open.", expression: SLEEPY },
        { label: "Stay with me", reply: "...Fine. I'll stay. For you.", expression: SOFT },
      ],
    },
    {
      text: "Do you know the hardest spell there is?",
      choices: [
        {
          label: "Tell me",
          reply: 'Saying "I missed you" in time. I learned it late. Don\'t take a century.',
          expression: SOFT,
        },
        { label: "Flying?", reply: "Flying is easy. Staying is what takes practice.", expression: SMUG },
      ],
    },
  ],
  brake: {
    wall: [
      "Hmph!",
      "Excuse me?!",
      "Rude.",
      "Not the wall. Never the wall.",
      "A wall? How unoriginal.",
      "I've hit enough walls for one millennium.",
      "Barrier spell. Basic, but it works.",
      "Stay right there, wall.",
    ],
    floor: [
      "Hmph!",
      "Rude.",
      "Whoa. Gently.",
      "The floor can wait.",
      "I don't do crash landings.",
      "Gravity. Manners, please.",
      "Not today, gravity.",
    ],
    ceiling: [
      "Not the ceiling. Elves have standards.",
      "Mind the sky, please.",
      "Up is fine. Through is not.",
      "I've touched the clouds before. This isn't one.",
      "Whoa. Low ceiling.",
      "Hmph!",
    ],
    smug: [
      "Did you really think that would work? ✨",
      "A thousand years. Never once crashed.",
      "Hehe. Too slow.",
      "Levitation, lesson one. You may take notes.",
      "I learned this before your grandparents were born.",
      "Floating is just napping, but higher.",
      "You'll have to throw harder than that. ...Please don't.",
      "Elves don't fall. We descend. Gracefully.",
      "Mm. The view is nice from up here.",
      "Mages who crash don't live a thousand years.",
      "I'll come down when I feel like it. ...Now. I feel like it now.",
      "A useful spell, for once. Don't get used to it.",
    ],
    landed: [
      "And... landed. Like a feather.",
      "Not a single hair out of place.",
      "Ten out of ten. As always.",
      "See? Gracefully.",
    ],
  },
  flair: {
    // Beside her head, under the speech bubble, so the flowers show.
    petted: (effects, head) => {
      for (const side of [-1, 1]) effects.blossom({ x: head.x + side * 34, y: head.y + 30 });
    },
    goal: (effects, head) => effects.petals(head, 22, 110),
    levelUp: (effects, head) => effects.petals(head, 16, 80),
  },
};

// --- Kaboo: a dramatic arch witch, proud and obsessed with explosions --------

const KABOO_TIMES: Record<DayPart, readonly string[]> = {
  morning: [
    "Morning! The Sun is a giant explosion that has lasted billions of years! My ROLE MODEL! ☀️",
    "Rise and shine! Greatness starts small! Even my explosions begin with a spark!",
  ],
  lunch: ["Lunch! Even arch witches need fuel. Nobody was ever glorious on an empty stomach!"],
  afternoon: ["Afternoon slump? I could wake you up. With a bang. 💥", "3 pm. Peak explosion hour."],
  evening: ["Evening! The sky is perfect for fireworks. 🎆", "A sunset is just the sky exploding very slowly."],
  night: ["It's late! Even I need sleep after a big spell.", "Night time. Dark. Perfect for a dramatic entrance."],
};

const KABOO: Persona = {
  lines: {
    poke: [
      "Hey! Arch witch at work here!",
      "You poke the GREATEST witch of all time?!",
      "One more poke and I start chanting. 🔥",
      "Ah! You startled my mana!",
    ],
    pokeWhileWaiting: [
      "Don't poke the arch witch! Poke the GLASS!",
      "Every poke drains my mana. Drink instead!",
      "You dare poke me instead of drinking?!",
    ],
    petted: [
      "W-what? An arch witch doesn't need pats! ...Do it again.",
      "Hmph. This is acceptable. ♥",
      "My power... it grows... with pats! 🔥",
      "Careful, I might explode. With joy.",
    ],
    wakeUp: [
      "WHO DARES WAKE THE ARCH WITCH?!",
      "I was charging my mana! Obviously!",
      "I wasn't asleep! I was meditating. Explosively.",
    ],
    nudge: ["Boom! Your cursor moved.", "A small blast. For practice.", "Oops. That was a mini spell."],
    inhale: ["Mana absorption! Hhhhhh!", "I'll absorb that cursor's power!", "Come to me, little arrow of destiny!"],
    swallow: [
      "You dare ignore ME?! Sealed! 😡\nClick me if you want it back.",
      "Absorbed! Its power is mine now!\n(Click me to get it back.)",
    ],
    letGo: ["Fine! Take it! Now DRINK, or face my wrath! 💥", "Released! But my eyes are on you. Water. Now."],
    heavy: [
      "Too much power... can't... move!\nClick me if you want it back.",
      "I've absorbed too much! I'm a fortress now!\n(Click me to free your mouse.)",
    ],
    struggle: ["Never!", "An arch witch never lets go!", "Hnngh! My grip is LEGENDARY!"],
    carried: ["Onward, to glory!", "Charge! 🔥"],
    spit: ["BLEH! Your cursor has no mana!", "Ptui! Unworthy of my spell!"],
    release: ["It fled from my power. Wise.", "Next time, cursor. NEXT TIME!"],
    dizzy: ["My mana is sloshing around... 😵‍💫", "Everything's spinning... is that a spell? Is it MY spell?"],
    scared: ["I'm not scared! I'm DRAMATIC! 😱", "This is not how arch witches fly!", "Somebody catch my hat!"],
    thrown: ["Launch the arch witch! 🚀", "I am a MISSILE!", "Behold, flying magic!"],
    wall: [
      "KABOOM! ...that was me hitting the wall.",
      "The wall will pay for this!",
      "My forehead! My beautiful forehead! 💥",
    ],
    splat: ["This is... a strategic position.", "I meant to land here. Obviously."],
    shaken: ["Stop! You'll shake my spell loose!", "Shaking a witch is a TERRIBLE idea!"],
    spill: ["MY WATER! This means war! 😭", "That was my mana water!!"],
    fetching: ["I'll fetch more! Arch witches are fast!", "Stay right here! I'll bring ENORMOUS water!"],
    refilled: ["Behold! A fresh glass! DRINK IT! 💧", "I'm back! With water! Dramatically!"],
    cursorShake: ["Is your cursor doing a summoning dance?", "Calm down, cursor! Save your energy for an explosion!"],
    sniff: ["Hmm... that cursor has potential.", "What a curious arrow. Could it explode?"],
    nagApp: ["Switching apps?! You can't escape me! 💥", "My crimson eyes see everything! Drink!"],
  },
  moods: {
    reminding: [
      "WATER TIME! 💧\nClick my glass after you drink.",
      "Hear me, mortal! Drink water!",
      "The arch witch commands it: hydrate!",
      "A great spell needs a hydrated audience.",
    ],
    pouting: [
      "Hmph! Ignoring an arch witch is DANGEROUS.",
      "I'm not sulking. I'm charging a grudge.",
      "My mana is boiling... drink some water!",
      "*taps foot dramatically*",
    ],
    mischievous: [
      "Your cursor would make a fine target. 😏",
      "Drink, or I cast a small explosion. Small-ish.",
      "Oops, did a spell hit your mouse?",
    ],
    hungry: ["You DARE ignore an arch witch?! 😡", "Drink water, or the cursor gets it!", "My anger is LEGENDARY!"],
  },
  apps: {
    code: [
      "Your code needs more explosions.",
      "An error? Blow it up and start again!",
      "If it compiles, it's a victory! Celebrate! Loudly!",
    ],
    browser: ["Searching for 'biggest explosion ever'? Me too.", "Close those tabs. With FIRE."],
    chat: ["Tell them the great Kaboo says hi!", "Gossip? Is it about explosions?"],
    music: ["Is this battle music? It should be battle music! 🎵", "This song needs more drums. And fire."],
    office: ["Spreadsheets? Boring! Add a column for explosions!"],
    terminal: ["Type the forbidden command! ...no, wait, don't.", "Dark runes on a black screen. I approve."],
    art: ["Draw me! In my most heroic pose!", "Add an explosion to that painting!"],
    gamedev: ["Making a game? Give the mage the BIGGEST spell!", "Put me in as the final boss!"],
    files: ["Searching for treasure? I'll blow the door open!"],
    games: ["Gaming? Pick the mage! Always pick the mage!", "Use your ultimate! What are you saving it for?!"],
    stream: ["We're live?! Behold my magnificence! 🔥"],
    meeting: ["A meeting? I'll stay quiet... dramatically quiet.", "If it gets boring, I can end it. With fire."],
    notes: ["Write this down: Kaboo is the greatest.", "Write down your worst idea too! Mine became an explosion!"],
    video: ["Is there an explosion in this movie? There should be!"],
  },
  idle: [
    "I only know one spell. But it's PERFECT.",
    "My hat is part of my power. Don't touch it.",
    "Someday the whole world will know my name!",
    "After a big spell I need a nap. A BIG nap.",
    "I practised my entrance pose for three hours today.",
    "They told me to learn something useful. I learned what made my eyes shine. Guess who's happier!",
    "That sleepy elf says small spells are 'charming'. Pfft.",
  ],
  times: (now) => [...KABOO_TIMES[dayPart(now)]],
  drank: (today, goal) => [
    L(`A worthy sip! ${today}/${goal} 💥`, `Um gole digno! ${today}/${goal} 💥`),
    L(`Hydration EXPLOSION! ${today}/${goal} 🔥`, `EXPLOSÃO de hidratação! ${today}/${goal} 🔥`),
    L(`${today}/${goal}! Your power grows! Like mine!`, `${today}/${goal}! Seu poder cresce! Que nem o meu!`),
  ],
  goal: (today, goal) => [
    L(`GOAL CRUSHED! ${today}/${goal}! KABOOM! 🎆`, `META DESTRUÍDA! ${today}/${goal}! KABUM! 🎆`),
    L(`${today}/${goal}! A legendary day! Fireworks! 🎆`, `${today}/${goal}! Um dia lendário! Fogos! 🎆`),
  ],
  levelUp: (level) => [
    L(`LEVEL ${level}! My power grows! 🔥`, `NÍVEL ${level}! Meu poder cresce! 🔥`),
    L(`Level ${level}! Tremble before me! 💥`, `Nível ${level}! Tremam diante de mim! 💥`),
  ],
  questions: [
    {
      text: "Want to see my power? 🔥",
      choices: [
        { label: "Yes!", reply: "Stand back! WAY back!", expression: PROUD, action: "special" },
        { label: "No...", reply: "You'll regret this! ...later.", expression: POUT },
      ],
    },
    {
      text: "Rate my last spell!",
      choices: [
        { label: "💯 10/10", reply: "Correct answer! You have great taste.", expression: PROUD },
        { label: "🤔 7/10", reply: "SEVEN?! The next one will be a hundred!", expression: SHOCKED },
      ],
    },
    {
      text: "What would you do if you knew you couldn't fail?",
      choices: [
        {
          label: "🚀 Something huge",
          reply: "THEN DO IT ANYWAY! I fail every day, and look how GLORIOUS I am!",
          expression: PROUD,
        },
        {
          label: "😅 I'd be scared",
          reply: "Fear is just excitement without a cape! ...I keep a spare one. You can borrow it.",
          expression: SOFT,
        },
      ],
    },
    {
      text: "Big spell or small spell?",
      choices: [
        { label: "💥 BIG", reply: "A person of culture! BIG it is!", expression: PROUD },
        { label: "✨ Small", reply: "Small?! There's no such thing!", expression: SHOCKED },
      ],
    },
    {
      text: "Who's the greatest arch witch?",
      choices: [
        { label: "You, Kaboo!", reply: "Hehe! I know! ...Say it again.", expression: SOFT },
        { label: "Lumi?", reply: "WHAT?! She naps through half her spells!", expression: POUT },
      ],
    },
    {
      text: "Why do you think I only cast ONE spell?",
      choices: [
        {
          label: "🔥 You love it",
          reply: "YES! When you love something for real, you don't need a reason or permission!",
          expression: PROUD,
        },
        {
          label: "🤔 It's all you know",
          reply: "Rude! ...And true. But nobody does it like me. Find your explosion too!",
          expression: POUT,
        },
      ],
    },
  ],
  flair: {
    petted: (effects, head) => effects.puff({ x: head.x + (Math.random() < 0.5 ? -22 : 22), y: head.y + 6 }, 0.7),
    wall: (effects, at) => effects.puff(at, 1.1),
    goal: (effects, head) => {
      for (let i = 0; i < 3; i++) effects.firework({ x: head.x + (i - 1) * 50, y: head.y + 20 }, 150 + i * 30);
    },
    levelUp: (effects, head) => effects.firework(head, 140),
  },
};

export const PERSONAS: Readonly<Record<string, Persona>> = { elf: LUMI, mage: KABOO };

export const personaFor = (character: string): Persona | undefined => PERSONAS[character];
