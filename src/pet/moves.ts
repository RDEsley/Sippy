/**
 * What each pet can do: three hobbies (six for the event pets) and one ultimate. Hobbies happen on
 * their own, whenever the pet feels like it: nobody can ask for one, except
 * in tester mode. The ultimate is learned at level 10, and is there for the
 * asking. The Pet page and the pet itself both read this list.
 */
import { checkUp, cottonCandy, gentleGiant, grassNap } from "./azulPlay";
import {
  arcaneBlast,
  bellySlide,
  bubbleRide,
  bubbles,
  denInTheGround,
  dewCatcher,
  flyCatcher,
  haunt,
  mitosis,
  practiceSpell,
  shinyCursor,
  skipStone,
  snack,
  teaTime,
  threeKnocks,
  thunderstorm,
  zenStones,
  type Activity,
  type PetHandle,
} from "./hobbies";
import {
  birdPerch,
  butterflyChase,
  cloudShapes,
  dangoJuggling,
  doughStretch,
  iceFishing,
  leafPile,
  leafUmbrella,
  littleGardener,
  pebbleGift,
  pocketFireworks,
  pondChoir,
  potionBrewing,
  silkHarp,
  silkYoyo,
  snowDay,
} from "./pastimes";
import { burgerTime, lastOrder, nightWatch, targetPractice } from "./burgPlay";
import { coinRush, frontRow, roomService, treasureHunt } from "./bunnyPlay";
import { campfire, practiceCharge, standGuard, thousandCuts } from "./knightPlay";
import { armBackOn, brainSnack, bringTheGang, towardsTheLight } from "./zombiePlay";
import { blackFlame, caveTaster, demonWings, littleTown, shadowWolf, stormFriend } from "./slimeLife";
import { friendInNeed, protectHer, splitTheSky } from "./xaksDeeds";
import { at } from "./xaksScenes";
import { banquet, lendHat, setSail, treasureMap } from "./xaksPlay";
import { kingsWill } from "./xaksWill";
import {
  familyReunion,
  geyser,
  iceDance,
  joyride,
  megaBounce,
  megaLeap,
  poltergeist,
  sealRitual,
  silkBungee,
  toyPounce,
} from "./specials";
import {
  announced,
  foxfires,
  lotusFall,
  meteor,
  mountain,
  sage,
  seals,
  spears,
  starWeb,
  thunder,
  tsunami,
  winter,
} from "./ultimates";

import { badHiding, fluffGuard, lanternGoldfish, paperCranes, pinkSnow } from "./eventPlay";
import { broomRide, dailyCastle, grandExplosion, hatFamiliar } from "./kabooMagic";
import { flowerField, piercingLights } from "./lumiMagic";
import {
  bookJuggling,
  cloudBed,
  constellation,
  mirrorGame,
  moonSwing,
  paperButterflies,
  rainbowSlide,
  shavedIce,
  starWhale,
} from "./lumiPlay";
import { barrier, heroSword } from "./lumiWards";

export interface Move {
  icon: string;
  name: string;
  description: string;
  play(pet: PetHandle): Activity;
}

export interface MoveSet {
  /** Three for most pets; six for the event ones (counting both shapes, if it has two). */
  hobbies: readonly Move[];
  /** Small games of its own, played now and then between hobbies. */
  subHobbies?: readonly Move[];
  ultimate: Move;
  /** Something bigger than a hobby that it does once in a while, unannounced: a nice surprise. */
  encore?: Move["play"];
}

const move = (icon: string, name: string, description: string, play: Move["play"]): Move => ({
  icon,
  name,
  description,
  play,
});

/** By character id. */
const GRAND_EXPLOSION = announced(
  "Grand explosion",
  [0x4a0f16, 0xe0402f, 0xffd36b],
  { eyes: "normal", mouth: "grin", brows: "focused" },
  grandExplosion,
);
const GENTLE_GIANT = announced(
  "Gentle giant",
  [0x3a2350, 0xf07fb0, 0xffe08a],
  { eyes: "sparkle", mouth: "grin", brows: "focused" },
  gentleGiant,
);
const GREATSWORD_STORM = announced(
  "Greatsword storm",
  [0x1c1f2c, 0xc9283a, 0xf1f5fb],
  { eyes: "normal", mouth: "flat", brows: "angry" },
  thousandCuts,
);

const GANG = announced(
  "Bring the gang",
  [0x241d3f, 0x4f8a4a, 0xf5a04a],
  { eyes: "star", mouth: "laugh", brows: "raised" },
  bringTheGang,
);
const CONQUERORS_HAKI = announced(
  "Conqueror's Haki",
  [0x14020a, 0xd0122c, 0xffd9a0],
  { eyes: "normal", mouth: "flat", brows: "angry" },
  kingsWill,
);

const LAST_ORDER = announced(
  "Last order",
  [0x2a1014, 0xd23c36, 0xffd36b],
  { eyes: "normal", mouth: "flat", brows: "angry" },
  lastOrder,
);

export const MOVES: Readonly<Record<string, MoveSet>> = {
  droplet: {
    hobbies: [
      move("🫧", "Bubble blower", "Blows soap bubbles that float up and pop.", bubbles),
      move("🎈", "Bubble ride", "Climbs into a giant bubble and floats away. For a while.", bubbleRide),
      move("🌱", "Little gardener", "Waters a seed with a bit of itself until it blooms.", littleGardener),
    ],
    ultimate: move("🌊", "Tidal wave", "Calls the whole sea to your screen, and surfs it.", tsunami),
    encore: geyser,
  },
  mochi: {
    hobbies: [
      move("🍡", "Snack hunter", "Spots a snack falling from the sky and runs to eat it.", snack),
      move("🥞", "Dough stretch", "Stretches up tall, flattens into a pancake and springs back.", doughStretch),
      move("🤹", "Dango juggling", "Juggles three dango without hands, then eats them all.", dangoJuggling),
    ],
    ultimate: move(
      "☄️",
      "Mochi meteor",
      "Jumps out of the sky and comes back as the biggest, softest meteor ever.",
      meteor,
    ),
    encore: megaBounce,
  },
  cloud: {
    hobbies: [
      move("⛈️", "Thunderstorm", "Flies up, rains a little and zaps your cursor with lightning.", thunderstorm),
      move("☁️", "Cloud art", "Puffs out little clouds shaped like a heart, a star and a fish.", cloudShapes),
      move("⛄", "Snow day", "Snows on one spot until there's a snowman in it.", snowDay),
    ],
    ultimate: move(
      "⛈️",
      "King of thunder",
      "Gathers every cloud there is, lets the lightning loose, and leaves a rainbow.",
      thunder,
    ),
    encore: joyride,
  },
  elf: {
    hobbies: [
      move(
        "🌸",
        "Flower field",
        "A useless spell that fills your whole screen with flowers. Her favourite.",
        flowerField,
      ),
      move(
        "⚡",
        "Piercing lights",
        "A dozen circles take aim at your cursor. The last beam takes it along for the ride.",
        piercingLights,
      ),
      move("🍵", "Tea time", "Her favourite spell of all: warming up a cup of tea.", teaTime),
      move("🛡️", "Barrier", "Hides behind a wall of magic hexagons. Nothing gets through. Usually.", barrier),
      move("✨", "Shiny cursor", "A spell that polishes your cursor. It has no other use.", shinyCursor),
      move("🗡️", "Hero's sword", "Only a true hero can pull it out. Nobody said anything about the rock.", heroSword),
    ],
    subHobbies: [
      move("🐋", "Star whale", "Calls down a whale made of night sky. It stays a while and plays with her.", starWhale),
      move("🌙", "Moon swing", "Borrows the moon and swings on it.", moonSwing),
      move("🌈", "Rainbow slide", "Paints a rainbow, only to slide down it.", rainbowSlide),
      move("🪞", "Mirror match", "Rock, paper, scissors against her own reflection. It cheats.", mirrorGame),
      move(
        "🦋",
        "Paper butterflies",
        "Folds a boring grimoire into butterflies. One likes her nose.",
        paperButterflies,
      ),
      move("🍧", "Shaved ice", "A spell for dessert. The brain freeze comes free.", shavedIce),
      move("🐇", "Constellation", "Draws a rabbit in the stars, and it hops away.", constellation),
      move("☁️", "Cloud bed", "Naps on a cloud. Clouds don't last.", cloudBed),
      move("📚", "Book juggling", "Three grimoires, no hands, one bump on the head.", bookJuggling),
    ],
    ultimate: move(
      "🌌",
      "Rain of spears",
      "The night sky opens and rains spears of light. Then, something that only happens every fifty years.",
      spears,
    ),
    encore: arcaneBlast,
  },
  frog: {
    hobbies: [
      move("🪰", "Fly catcher", "Snaps flies out of the air with its tongue. Sometimes your cursor.", flyCatcher),
      move("🎶", "Pond choir", "Sings along with a choir of tiny frogs.", pondChoir),
      move("☔", "Leaf umbrella", "Enjoys a private rain shower under a big leaf.", leafUmbrella),
    ],
    ultimate: move(
      "🪷",
      "Lotus storm",
      "Climbs the sky on lily pads, dives, and a giant lotus blooms from the splash.",
      lotusFall,
    ),
    encore: megaLeap,
  },
  penguin: {
    hobbies: [
      move("🛷", "Belly slide", "Takes a running start and slides across your screen. Weee!", bellySlide),
      move("🎣", "Ice fishing", "Fishes through a hole in the ice. Not everything that bites is a fish.", iceFishing),
      move("🎁", "Pebble gift", "Finds the prettiest pebble around and brings it to you.", pebbleGift),
    ],
    ultimate: move("❄️", "Absolute winter", "One pirouette and your whole screen freezes over.", winter),
    encore: iceDance,
  },
  mage: {
    hobbies: [
      move("🔥", "Practice spell", "Tries a small spell. It goes off. Mostly where she aimed.", practiceSpell),
      move("🎆", "Pocket fireworks", "Her explosions, small enough to share.", pocketFireworks),
      move("🧪", "Potion brewing", "Brews a very secret recipe. The result may surprise her.", potionBrewing),
      move("🏰", "Daily castle", "Blows up one abandoned castle a day, and gives it a score.", dailyCastle),
      move("🐈‍⬛", "Hat familiar", "Something with wings lives in her hat. It breathes fire. A little.", hatFamiliar),
      move("🧹", "Broom ride", "Two laps around your screen. The landing is another matter.", broomRide),
    ],
    ultimate: move("💥", "Grand explosion", "The biggest explosion of all. She'll need a rest after.", GRAND_EXPLOSION),
  },
  slime: {
    hobbies: [
      move(
        "💎",
        "Cave tasting",
        "Grows a crystal cave around itself, and eats it one careful analysis at a time.",
        caveTaster,
      ),
      move(
        "🐉",
        "Storm roommate",
        "Its best friend is a tiny storm dragon. Very loud, until somebody hands him a comic.",
        stormFriend,
      ),
      move("🏘️", "Little town", "Founds a town of tiny slimes, with lanterns, a flag and a festival.", littleTown),
    ],
    ultimate: move(
      "👁️",
      "Great sage",
      "Water blades, black lightning, sunlight bent through drops of water... and then it eats the sky.",
      sage,
    ),
    encore: mitosis,
  },
  ghost: {
    hobbies: [
      move("👻", "Haunting", "Vanishes, then pops up next to your cursor. BOO!", haunt),
      move("🚪", "Three knocks", "Three knocks on an old school door. Somebody answers.", threeKnocks),
      move("🧿", "Seventh seal", "Circles your cursor with paper seals. It's joking. Mostly.", sealRitual),
      move("🌀", "Poltergeist", "Things start to float. Including, sometimes, your cursor.", poltergeist),
      move(
        "🐟",
        "Lantern goldfish",
        "Opens the lantern and lets goldfish of light swim across the screen.",
        lanternGoldfish,
      ),
      move("🕊️", "Paper cranes", "Folds spare seals into cranes. One always finds your cursor.", paperCranes),
    ],
    ultimate: move(
      "🌕",
      "A hundred seals",
      "The moon comes up, a hundred paper seals spin around him, and the biggest one falls.",
      seals,
    ),
  },
  rock: {
    hobbies: [
      move("🧘", "Zen garden", "Meditates with stones floating around it.", zenStones),
      move("🌊", "Stone skipping", "Skips a flat stone across your desktop, as if it were a lake.", skipStone),
      move("🐦", "Bird perch", "Holds very still while a little bird rests on its head.", birdPerch),
    ],
    ultimate: move(
      "⛰️",
      "Born a mountain",
      "Raises a mountain from under your taskbar. Sits on top. Says nothing.",
      mountain,
    ),
    encore: familyReunion,
  },
  spider: {
    hobbies: [
      move(
        "🕸️",
        "Dew catcher",
        "Climbs a silk thread, hangs upside down and weaves a web full of dewdrops.",
        dewCatcher,
      ),
      move("🪀", "Silk yo-yo", "Does yo-yo tricks on a thread of its own.", silkYoyo),
      move("🎵", "Silk harp", "Plays a little tune on a harp strung with silk.", silkHarp),
    ],
    ultimate: move("🌟", "Web of stars", "Weaves a web as big as your screen and catches a night sky in it.", starWeb),
    encore: silkBungee,
  },
  fox: {
    hobbies: [
      move(
        "🕳️",
        "Cozy burrow",
        "Digs a burrow in the ground, hides inside and watches you from the dark.",
        denInTheGround,
      ),
      move("🦋", "Butterfly chase", "Chases a butterfly until it lands right on its nose.", butterflyChase),
      move("🍂", "Leaf pile", "Gathers a pile of autumn leaves and jumps right in.", leafPile),
    ],
    ultimate: move(
      "🔥",
      "Nine foxfires",
      "Nine flames, one for each tail, and something very old standing behind them.",
      foxfires,
    ),
    encore: toyPounce,
  },
  reindeer: {
    hobbies: [
      move("🍭", "Cotton candy", "Eats a cotton candy, the cloud you can eat.", cottonCandy),
      move("🩺", "Duckling check-up", "Listens to the heart of a very small patient.", checkUp),
      move("🌼", "Grass nap", "Grows some grass and takes a nap in it.", grassNap),
      move("❄️", "Pink snow", "Makes a winter tree bloom, and the snow comes down pink.", pinkSnow),
      move("🪵", "Hide and peek", "Hides behind a post. On the wrong side of it.", badHiding),
      move("🧶", "Emergency fluff", "Turns into a ball of fur. It protects, and it bounces.", fluffGuard),
    ],
    ultimate: move("🟡", "Gentle giant", "Swallows a golden ball and turns into a gentle giant.", GENTLE_GIANT),
  },
  knight: {
    hobbies: [
      move("🔥", "Campfire", "Plants the sword in the ground and warms his hands by a small fire.", campfire),
      move("🛡️", "Standing guard", "Both hands on the greatsword, still as a statue. Only his eyes move.", standGuard),
      move("⚔️", "Practice charge", "Runs with the sword dragging behind and cuts the air in half.", practiceCharge),
    ],
    ultimate: move(
      "🗡️",
      "Greatsword storm",
      "The runes light up, and five blows follow, each one bigger.",
      GREATSWORD_STORM,
    ),
  },
  zombie: {
    hobbies: [
      move(
        "💡",
        "Towards the light",
        "Sees a light bulb, walks to it as if in a dream and gives it a hug.",
        towardsTheLight,
      ),
      move("💪", "Some assembly required", "His arm falls off. He picks it up and clicks it back in.", armBackOn),
      move("🧠", "Brain break", "Pulls a brain out of his pocket and eats it. It's jelly!", brainSnack),
    ],
    ultimate: move(
      "🧟",
      "Bring the gang",
      "Night falls and a whole gang of zombies comes out for a walk with him.",
      GANG,
    ),
  },
  bunny: {
    hobbies: [
      move("🥞", "Room service", "Offers you pancakes and a cup of tea on a tray.", roomService),
      move("📡", "Treasure hunt", "Sweeps the floor with a metal detector until it finds a coin.", treasureHunt),
      move("🎶", "Front row", "Waves two glow sticks at a concert only it can hear.", frontRow),
    ],
    ultimate: move("🪙", "Coin rush", "Runs from side to side dropping coins everywhere. Just for show!", coinRush),
  },
  guardian: {
    hobbies: [
      move(
        "🍔",
        "Burger time",
        "Sits down, lifts his mask and eats a burger with all the respect it deserves.",
        burgerTime,
      ),
      move("🎯", "Target practice", "Three tins on a crate, and two pistols that almost never miss.", targetPractice),
      move(
        "🌙",
        "Night watch",
        "Keeps an eye on your desktop from a rooftop. Something is hiding up there.",
        nightWatch,
      ),
    ],
    ultimate: move(
      "🛎️",
      "Last order",
      "Shadows surround him, he takes them all down, and each one turns out to be an ingredient.",
      LAST_ORDER,
    ),
  },
  pirate: {
    hobbies: [
      move(
        "⛵",
        "Set sail",
        "The Good Tide takes him to the other end of your screen, with a little sea monster in its wake.",
        at("voyage", setSail),
      ),
      move(
        "👒",
        "The straw hat",
        "Lends his favourite hat to your cursor. It looks good on it.",
        at("headland", lendHat),
      ),
      move(
        "🌙",
        "My daughter",
        "A whole navy came for his daughter. He stands in front of her, and tells them once.",
        at("cove", protectHer),
      ),
      move(
        "🗡️",
        "That's far enough",
        "A fist of fire falls on your cursor. He gets there first.",
        at("volcano", friendInNeed),
      ),
      move(
        "🥤",
        "Captain's banquet",
        "Water for everybody, because your cursor just got its first bounty.",
        at("harbour", banquet),
      ),
      move("🗺️", "Treasure hunt", "X marks the spot of the greatest treasure in the world.", at("island", treasureMap)),
    ],
    ultimate: move(
      "👁️",
      "Conqueror's Haki",
      "The sea rises, a monster comes out of it, and he only looks at it. Then one swing parts the night.",
      CONQUERORS_HAKI,
    ),
    encore: splitTheSky,
  },
};

/** What a pet does for fun in its other shape, by character id. */
const FORM_HOBBIES: Readonly<Record<string, MoveSet["hobbies"]>> = {
  slime: [
    move("🐺", "Shadow wolf", "A fearsome wolf lives in its shadow. Mind the tail.", shadowWolf),
    move("⚫", "Black flame", "Target practice with a flame that doesn't do 'a little'.", blackFlame),
    move("🌙", "Demon wings", "Wings, a moon and a very serious face, for as long as it lasts.", demonWings),
  ],
};

/** The hobbies of its other shape, for a pet that has one. */
export const formHobbies = (id: string): MoveSet["hobbies"] | undefined => FORM_HOBBIES[id];

export const movesOf = (id: string): MoveSet => MOVES[id] ?? MOVES.droplet;
