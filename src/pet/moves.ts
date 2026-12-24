/**
 * What each pet can do: three hobbies and one ultimate. Hobbies happen on
 * their own, whenever the pet feels like it: nobody can ask for one, except
 * in tester mode. The ultimate is learned at level 10, and is there for the
 * asking. The Pet page and the pet itself both read this list.
 */
import { pick } from "../shared/math";
import { checkUp, cottonCandy, gentleGiant, grassNap } from "./azulPlay";
import {
  arcaneBlast,
  barrier,
  bellySlide,
  bubbleRide,
  bubbles,
  denInTheGround,
  dewCatcher,
  flowerField,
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
  jellyShapes,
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
  treasureGulp,
} from "./pastimes";
import { campfire, practiceCharge, standGuard, thousandCuts } from "./knightPlay";
import { humanLessons, tinyCircus, waterFish } from "./personPlay";
import {
  arcaneBarrage,
  familyReunion,
  geyser,
  grandExplosion,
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
  starWeb,
  thunder,
  tsunami,
  winter,
  withSpears,
} from "./ultimates";

export interface Move {
  icon: string;
  name: string;
  description: string;
  play(pet: PetHandle): Activity;
}

export interface MoveSet {
  hobbies: readonly [Move, Move, Move];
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
      move("🌸", "Flower field", "A useless spell that makes flowers bloom all around her.", flowerField),
      move("🍵", "Tea time", "Her favourite spell of all: warming up a cup of tea.", teaTime),
      move("📖", "Spell collection", "An arcane blast, a barrier or a shiny cursor. She decides.", (pet) =>
        pick([arcaneBlast, arcaneBlast, barrier, shinyCursor])(pet),
      ),
    ],
    ultimate: move(
      "🌌",
      "Arcane barrage",
      "A thousand years of magic, a sky full of spears, and then flowers. The flowers are the point.",
      withSpears(arcaneBarrage),
    ),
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
    ],
    ultimate: move("💥", "Grand explosion", "The biggest explosion of all. She'll need a rest after.", GRAND_EXPLOSION),
  },
  slime: {
    hobbies: [
      move("💧", "Mitosis", "Splits into tiny slimes that bounce around, then merges back.", mitosis),
      move("🗝️", "Treasure gulp", "Swallows little treasures and shows them floating inside.", treasureGulp),
      move("🧊", "Shape practice", "Turns into a cube, a star and a heart. All of them jelly.", jellyShapes),
    ],
    ultimate: move(
      "👁️",
      "Great sage",
      "Water blades, black lightning, sunlight bent through drops of water... and then it eats the sky.",
      sage,
    ),
    encore: megaBounce,
  },
  ghost: {
    hobbies: [
      move("👻", "Haunting", "Vanishes, then pops up next to your cursor. BOO!", haunt),
      move("🚪", "Three knocks", "Three knocks on an old school door. Somebody answers.", threeKnocks),
      move("🧿", "Seventh seal", "Circles your cursor with paper seals. It's joking. Mostly.", sealRitual),
    ],
    ultimate: move(
      "🌕",
      "A hundred seals",
      "The moon comes up, a hundred paper seals spin around him, and the biggest one falls.",
      seals,
    ),
    encore: poltergeist,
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
};

/** What a pet does for fun in its other shape, by character id. */
const FORM_HOBBIES: Readonly<Record<string, MoveSet["hobbies"]>> = {
  slime: [
    move("🎪", "Tiny circus", "Throws the tiny slime into triple somersaults. It has almost never missed.", tinyCircus),
    move("🐟", "Water fish", "Shapes a fish out of water that swims around it.", waterFish),
    move("📖", "Human lessons", "Reads a book on how to be a person, and has a few comments.", humanLessons),
  ],
};

/** The hobbies of its other shape, for a pet that has one. */
export const formHobbies = (id: string): MoveSet["hobbies"] | undefined => FORM_HOBBIES[id];

export const movesOf = (id: string): MoveSet => MOVES[id] ?? MOVES.droplet;

/** Which hobby comes next: any of the three, but never the same one twice in a row. */
export function nextHobby(last: number): number {
  return pick([0, 1, 2].filter((index) => index !== last));
}
