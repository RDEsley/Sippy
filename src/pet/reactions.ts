/**
 * More of every pet's own reactions, on top of voices.ts: what it says when
 * you drink, while it waits for a glass, and in the little moments that come
 * up all day. The event pets have the most.
 *
 * English here, Portuguese in ptReactions.ts: translations.test.ts checks every line.
 */
import type { Mood } from "../shared/bridge";
import type { Moment } from "./personas";

export interface Reactions {
  /** Said for a glass of water; how the day is going is added at the end. */
  cheers: readonly string[];
  moods: Partial<Record<Mood, readonly string[]>>;
  moments: Partial<Record<Moment, readonly string[]>>;
}

/** By pet; `person` is Gloop's other shape. */
export const REACTIONS: Readonly<Record<string, Reactions>> = {
  droplet: {
    cheers: [
      "Welcome to the family, little sip! 💧",
      "Drip approves! And Drip knows a LOT about this.",
      "Wooo, water slide!",
      "You just got a little more me. Lucky!",
    ],
    moods: {
      reminding: [
        "Family reunion time! Send some of my cousins down. 💧",
        "You're 60% me. Top yourself up!",
        'I can hear your cells going "glub?" from here.',
      ],
      pouting: ["I'm drying up here. Dramatically.", "Even the plant on your desk drank today.", "*drips on purpose*"],
    },
    moments: {
      wall: ["I'm a stain now. An elegant one.", "*splish* That wall owes me a towel."],
      nudge: ["Slippery when wet! 😏"],
      sniff: ["Is this arrow waterproof? Asking for me."],
      nagApp: ["New window, same thirst. 💧"],
    },
  },
  mochi: {
    cheers: [
      "Mmm! What flavour was it? Water? Classic!",
      "Soft on the outside, hydrated on the inside! 🍡",
      "That glass deserves dessert. For me.",
      "Chef's kiss! 👌",
    ],
    moods: {
      reminding: [
        "Water first, snack later. That's the law. 🍡",
        "Dry mochi is sad mochi. Same goes for you.",
        "I saved you the best seat, next to the glass. 🥤",
      ],
      pouting: [
        "I'm not sulking. I'm resting my cheeks.",
        "I'd trade a whole snack for one sip of yours. That's how serious this is.",
        "*deflates slowly*",
      ],
    },
    moments: {
      wall: ["Now I'm a pancake. Pass the syrup.", "Squish! No filling was lost."],
      nudge: ["Tummy bump!"],
      sniff: ["*sniff* Not food. I checked twice."],
      nagApp: ["Is there a snack in that window? No? Then water."],
    },
  },
  cloud: {
    cheers: [
      "Sunshine! The front has passed! ☀️",
      "You drank rain that was once a sea. Fancy!",
      "The drought is over! Let the farmers know!",
      "You'll evaporate one day too. Until then, drink. ☁️",
    ],
    moods: {
      reminding: [
        "Forecast: 100% chance of water. Yours. 🌧️",
        "I could rain in your mouth, but a glass is more polite.",
        "Low humidity detected. Location: you.",
      ],
      pouting: [
        "I'm turning grey. Look what you're doing.",
        "A very small storm is forming. It's personal. ⛈️",
        "*rumbles passively-aggressively*",
      ],
    },
    moments: {
      wall: ["Unexpected mountain!", "I should have gone around. Clouds usually do."],
      nudge: ["Oops, a gust. 🌬️"],
      sniff: ["Tiny arrow, are you a weathervane?"],
      nagApp: ["You changed windows, but not the weather. Water."],
    },
  },
  frog: {
    cheers: [
      "RIBBIT! That was a happy one!",
      "Straight to the pond! 🐸",
      "Your skin must be loving it. Mine would.",
      "That deserves a jump! ...Done.",
    ],
    moods: {
      reminding: [
        "The pond is calling. It's inside a glass. 🐸",
        "Ribbit! Translation: drink.",
        "Three hours without water? I'd be a raisin.",
      ],
      pouting: [
        "I'm sitting. When I sit like this, I'm judging.",
        "A fly landed on the glass. Even she drank.",
        "*croaks in disappointment*",
      ],
    },
    moments: {
      wall: ["Not a lily pad. NOT a lily pad.", "I jumped without a plan. Again."],
      nudge: ["Leg slipped. Happens to jumpers."],
      sniff: ["Is it a fly? It moves like a fly... 👅"],
      nagApp: ["You jump windows better than I jump leaves. Drink!"],
    },
  },
  penguin: {
    cheers: [
      "Exquisite sip. Notes of... water.",
      "Noot noot! Standing ovation! 🐧",
      "I clapped. It's quiet, with flippers.",
      "Smooth as sliding on ice! 🧊",
    ],
    moods: {
      reminding: [
        "Your water is served, on the rocks. 🧊",
        'Noot. That\'s "drink" in formal.',
        "Reservation for one glass, under your name.",
      ],
      pouting: [
        "I'm not cold. I'm being cold. There's a difference.",
        "Millions of years of etiquette, and you ignore the waiter.",
        "*crosses flippers*",
      ],
    },
    moments: {
      wall: ["I would like to speak to the wall's manager.", "A dignified bonk."],
      nudge: ["Pardon me, waddling through."],
      sniff: ["Hm. Smells like cursor. Not fish. A pity."],
      nagApp: ["The glass is in this window, sir or madam."],
    },
  },
  fox: {
    cheers: [
      "Yip! Clean pounce on that glass!",
      "*tail wagging at dangerous speed*",
      "Clever as a fox! I'd know. 🦊",
      "I heard it go all the way down. Lovely.",
    ],
    moods: {
      reminding: [
        "I heard your throat go dry. These ears aren't just for show. 🦊",
        "Water! Quick, before I bury the glass.",
        "There's a glass hiding near you. Pounce!",
      ],
      pouting: [
        "My ears are down. Both of them. Look.",
        "I'm curled up in my tail. Don't talk to me. ...Drink and then talk to me.",
        "*stares from behind the tail*",
      ],
    },
    moments: {
      wall: ["That snow was VERY hard.", "I was hunting the wall. I got it."],
      nudge: ["Tail did it. I only steer it sometimes."],
      sniff: ["*sniff* Prey? Toy? Both?"],
      nagApp: ["You ran to another window. I love a chase. Drink!"],
    },
  },
  spider: {
    cheers: [
      "High five! High five! High five! ...Eight of them!",
      "City saved, one sip at a time!",
      "Hero fuel! 🕸️",
      "I stuck that sip to my wall of fame.",
    ],
    moods: {
      reminding: [
        "Emergency! Civilian without water! That's you! 🕷️",
        'My spider sense is tingling. It says "glass".',
        "Eight feet pointing at the same glass. Take the hint.",
      ],
      pouting: [
        "I'm tapping my foot. And the foot. And the foot...",
        "Even heroes get left hanging. I would know.",
        "*knits angrily*",
      ],
    },
    moments: {
      wall: ["I can WALK on walls. This was a misunderstanding.", "Eight legs and not one of them braked."],
      nudge: ["One of my legs did it. Good luck finding which."],
      sniff: ["Hm. It didn't get stuck. My web is slacking."],
      nagApp: ["I have threads in every window. Water!"],
    },
  },
  rock: {
    cheers: [
      "Solid.",
      "*celebrates without moving*",
      "Good glass. I'll remember it for an era.",
      "Rock proud. Rock very proud.",
    ],
    moods: {
      reminding: [
        "Water shapes rocks. Imagine what it does for you.",
        "Drink. The rock has spoken.",
        "I can wait. But your kidneys can't.",
      ],
      pouting: ["This is my pouting face. It's the same one.", "Moss grew while I waited.", "...Disappointing."],
    },
    moments: {
      wall: ["Rock beats wall.", "Check on the wall, not on me."],
      nudge: ["Tectonic shift."],
      sniff: ["You're pointy. I was, too, once."],
      nagApp: ["You move a lot. Move to the glass."],
    },
  },
  elf: {
    cheers: [
      "You finished it. I've known heroes who couldn't.",
      "I had a spell for this. Yours works better.",
      "Small habits outlive empires. I was there.",
      "Mm. You look a little less like a scroll now.",
      'I\'ll write it in my grimoire: "drank. Without being asked thrice."',
      "Elves clap once a century. *clap*",
    ],
    moods: {
      reminding: [
        "I crossed a continent for a spring once. Yours is on the desk.",
        "I have a spell that finds thirsty people. It keeps pointing at you.",
        "Drink. I'd like to know you for a long time.",
      ],
      pouting: [
        "I've seen glaciers move faster than you.",
        "I waited eighty years for a flower. It had better manners.",
        'My ears are drooping. That\'s elvish for "drink".',
      ],
    },
    moments: {
      wall: ["A wall. My oldest rival.", "Add that wall to the list of things I'll outlive."],
      thrown: ["A dragon tried this once. He had better aim.", "I had just got comfortable."],
      dizzy: ["My hair is on backwards. I can feel it."],
      shaken: ["I'm an elf, not a potion.", "Stop. You'll shake a century out of me."],
      splat: ["Tell the flowers I'll be late."],
      nudge: ["It was the wind. An elvish one."],
      sniff: ["In my day, arrows came with a bow."],
      cursorShake: ["Is this a human dance? I'll learn it in fifty years."],
      nagApp: ["I can wait in this window too."],
      pokeWhileWaiting: ["Wrong target. The glass is the one that can't dodge."],
      struggle: ["I once held a dragon's tail for a week."],
      carried: ["Carry me to the library. No? The glass, then."],
      wakeUp: ["I was dreaming of a breakfast from three hundred years ago."],
    },
  },
  mage: {
    cheers: [
      "MAGNIFICENT! The glass never stood a chance! 💥",
      "Your aura is GLOWING! Or it's the monitor. No, it's the aura!",
      "One glass closer to total domination!",
      "I prepared a speech! ...I forgot it! WELL DONE!",
      "Bards will sing of this gulp! Badly, but LOUDLY!",
      "Did you hear that? The crowd! ...It was me. I'm the crowd.",
    ],
    moods: {
      reminding: [
        "By the power of my hat, I summon... YOUR GLASS!",
        "A dry apprentice casts no spells! Drink!",
        "The prophecy speaks of a glass. And of you. Mostly of the glass.",
      ],
      pouting: [
        "I made a dramatic entrance and you didn't even LOOK.",
        "My cape has stopped fluttering. Do you know what that MEANS?!",
        "Fine! I'll be glorious over here. ALONE.",
      ],
    },
    moments: {
      wall: ["I declare war on walls! ALL of them!", "The hat took the hit. A hero."],
      thrown: ["Tell the world I left GLORIOUSLY!", "Witches use brooms! BROOMS!"],
      dizzy: ["Three of you! I challenge all three!"],
      shaken: ["You're mixing my ingredients!", "I'm UNSTABLE! That's not a figure of speech!"],
      splat: ["Don't help me. I'm posing."],
      nudge: ["Behold! The forbidden shove!"],
      sniff: ["Tiny arrow! Do you wish to become my apprentice?"],
      cursorShake: ["YES! Dance for the arch witch!"],
      nagApp: ["Hiding behind windows? I've blown up BIGGER ones!"],
      pokeWhileWaiting: ["That button is me! The other button is WATER!"],
      struggle: ["And this is just ONE hand! The other one holds my hat!"],
      carried: ["Higher! The people must see me!"],
      wakeUp: ["I was winning! In the dream I was WINNING!"],
    },
  },
  slime: {
    cheers: [
      "Glorp! We're practically cousins now. 💧",
      "I felt that sip in my core. It's right here. *jiggles*",
      "+1 water absorbed! Skill learned: Being Alive!",
      "You store it inside too! We have so much in common!",
      "Boing! Boing! That's applause.",
      'You leveled up from "crispy" to "moist".',
    ],
    moods: {
      reminding: [
        "Slime rule number one: never dry out. There is no number two.",
        "You're getting crunchy. I say it with love.",
        "I'd lend you some of me, but it's weird. Use the glass.",
        "*stretches toward the glass and looks at you*",
      ],
      pouting: [
        "I'm flatter than usual. Emotionally.",
        "Look. A puddle of sadness. That's me.",
        "I'll just stay here, slowly setting like jelly.",
        "*lets out one single, sad bubble*",
      ],
      mischievous: ["I got into your mouse once. It's cosy. 😏", "I'm going to stick to that arrow. Last warning. 😏"],
      hungry: ["I can digest metal. A cursor is a SNACK. 😠", "Slimes are nice. Until they're not. 😤"],
    },
    moments: {
      wall: ["I am the wall now.", "Nothing broke. There's nothing to break!", "Splat! Ten points for the shape."],
      splat: ["*slides down very, very slowly*"],
      nudge: ["Boing! Collision physics. 😏", "Oops, I spilled onto your arrow."],
      sniff: ["Can I absorb it? Just the tip?", "If I swallow it, do I learn to click?"],
      cursorShake: ["You jiggle too?! Teach me!"],
      nagApp: ["I fit under any window. Water! 💧", "Found you. I followed the dry trail."],
      pokeWhileWaiting: ["Your finger is stuck. The cure is water."],
      swallow: ["Absorbed! You ignored me, now it lives in jelly. 😤\n(Click me to get it back.)"],
      letGo: ["*bloop* There. A bit sticky. Now drink!"],
      struggle: ["Pull all you want. I stretch."],
      fetching: ["Rolling out! I'll come back rounder."],
    },
  },
  person: {
    cheers: [
      "Humans drink through the FACE. Every time, I'm amazed.",
      "I drank too! ...My sleeve is wet. Is that how?",
      "Note to self: glass, tilt, swallow. Brilliant technology.",
      "Let's hug! Is this when people hug?",
      "We toasted! With water! Like fancy people! 🥂",
    ],
    moods: {
      reminding: [
        'My human manual says: "water, several times a day". Page one!',
        "As a real, normal person, I suggest we drink water.",
        "You go first. I'll copy how you hold the glass.",
        "Is that noise your stomach or your thirst? I only have bubbles.",
      ],
      pouting: [
        "I crossed my arms. It took me a while, so please notice.",
        'Is this what "being ignored" feels like? I prefer being a puddle.',
        "I practised this sad face in the mirror. Is it working?",
        "*sighs, then checks if it sighed right*",
      ],
      mischievous: ["I have ten fingers now. And ideas. 😏"],
      hungry: ["I counted to ten, like humans do. I got to four. 😤"],
    },
    moments: {
      wall: ["Bones make a NOISE!", "Why do walls hurt more with a nose?"],
      nudge: ["Human custom: the elbow. 😏"],
      sniff: ["I finally have a nose! It smells like... cursor."],
      cursorShake: ["Is this waving? I'm waving back! 👋"],
      nagApp: ["Even I know that's avoiding the subject. Water!"],
      pokeWhileWaiting: ["Humans point at things. I'm pointing at the glass."],
      letGo: ["There. I even wiped it on my cape. Now, water!"],
      fetching: ["Going on foot! Left, right, left..."],
    },
  },
  ghost: {
    cheers: [
      "It didn't go through you! Jealous. 👻",
      "I haven't tasted water in ages. Describe it. Slowly.",
      "One more glass, one less ghost. I like you alive.",
      "The souls did a little spin for you!",
      "Wish granted: you, hydrated. No fee this time.",
      "*the lantern burns brighter*",
    ],
    moods: {
      reminding: [
        "Knock, knock, knock. It's thirst. 👻",
        'Legend says: whoever ignores this glass hears "drink" at midnight.',
        "The glass moved by itself. I pushed it, but still.",
        "I give advice from the other side: drink water.",
      ],
      pouting: [
        "Am I invisible? ...Don't answer that.",
        "Ignored in life, ignored in death.",
        "I'm going to moan in the hallway. You did this.",
        "*dims the lantern dramatically*",
      ],
      mischievous: ["Did your mouse move? Must be the wind. Hehehe. 😏", "I know which drawer creaks. Drink. 😏"],
      hungry: [
        "You've made the ghost cross. That's how horror films start. 😠",
        "I hold a grudge for eternity. Literally. 😤",
      ],
    },
    moments: {
      wall: ["I forgot to go through it!", "How embarrassing. A ghost. Against a wall.", "Who sealed this wall?!"],
      thrown: ["You throw spirits? The nerve!", "Haunting... at high speed! 👻", "Hold my lantern!"],
      scared: ["The ghost is supposed to do the scaring! 😱", "I can't die twice! ...Can I?!"],
      nudge: ["A cold hand touched your mouse. Mine. 😏", "Poltergeist hour!"],
      sniff: ["A wandering arrow... are you lost, too?", "Did you die as a pencil?"],
      cursorShake: ["Whoa, is it possessed? It wasn't me this time!"],
      nagApp: ["I haunt that window too. Water! 👻", "Wherever you go, I float after you."],
      pokeWhileWaiting: ["Your finger goes through me. The glass is solid. Try it."],
      swallow: ["Your cursor is haunted now. You ignored me! 😤\n(Click me to get it back.)"],
      letGo: ["The curse is lifted. Water breaks the rest. 💧"],
      struggle: ["I've held doors shut for whole nights."],
      splat: ["I'll haunt this exact spot."],
      fetching: ["Off to the well. The nice one, not the one in the film."],
    },
  },
  knight: {
    cheers: [
      "A toast, in armour! To your health, for real! 🛡️",
      "Hydration +1. Defence +10.",
      "The quest is done! The reward is... being less dry.",
      "Even my helmet smiled. Trust me.",
      "I'd drink with you, but then I'd rust. ⚔️",
    ],
    moods: {
      reminding: [
        "Brave one, your quest is on the table. It's shaped like a glass. 🥤",
        "I guard you from dragons. Thirst is your own department.",
        "By my sword: one glass, now!",
      ],
      pouting: [
        "I've stood guard by that glass for ages. It hasn't moved.",
        "*sighs inside the helmet* ...It echoes.",
        "My oath said nothing about waiting this long.",
      ],
      mischievous: ["Then I challenge your cursor to a duel! ⚔️", "Out of the way, tiny arrow. This is a siege."],
      hungry: ["The dungeon is open, and your cursor has a reservation. 😠"],
    },
    moments: {
      wall: ["*CLANG* The wall has been warned.", "Armour: 0 dents. Pride: 3."],
      nudge: ["Make way for the guard!"],
      sniff: ["State your business, arrow."],
      nagApp: ["You may change battlefields. The glass follows."],
    },
  },
  zombie: {
    cheers: [
      "Fresh water! You can almost hear your cells wake up. 🧟",
      "Glug glug. That's the sound of the living!",
      "Good. Stay alive. It suits you.",
      "I drank some once. It came out through a stitch. Yours works better!",
      "Braaavo! Get it? Brains. Bravo. ...I'll go lie down.",
    ],
    moods: {
      reminding: [
        "Waaaater... No, not for me. For you. 🥤",
        "Take it from a dead guy: drink water.",
        "You look a little dry. And I'm an expert in dry.",
      ],
      pouting: [
        "I've waited a hundred years before. I can do it again. *sigh*",
        "Even my spare arm is crossed.",
        "At this rate you'll be the one in the ground. Drink!",
      ],
      mischievous: ["If you won't move, your cursor will. 🧟", "Look, a tiny arrow. Does it have a brain?"],
      hungry: ["No brains around here... The cursor will have to do. 😠"],
    },
    moments: {
      wall: ["The wall kept a stitch. Fair.", "Do I still have two ears?"],
      nudge: ["Slowly... pushing... slowly..."],
      sniff: ["*sniffs* ...No brain in here. Just an arrow."],
      nagApp: ["New window. Same empty glass. 🧟"],
    },
  },
  guardian: {
    cheers: [
      "Target hydrated! Good work, partner. 🎯",
      "One glass down. The city sleeps easier.",
      "That goes great with a burger. Everything does. 🍔",
      "Mission complete! You're the hero of this one.",
      "Smooth. I'd tip my helmet, but it's a bit stuck.",
    ],
    moods: {
      reminding: [
        "Your glass is out there, alone and defenceless. Rescue it. 🥤",
        "Partner, we have a situation: you're dry.",
        "No drink, no combo meal. Rules of the house. 🍔",
      ],
      pouting: [
        "I've stopped villains faster than you've picked up that glass.",
        "*crosses arms* ...They don't reach. But I'm trying.",
        "My fries are getting cold. My heart, too.",
      ],
      mischievous: ["Suspicious arrow spotted. Moving it along. 😏", "Your cursor is coming with me for questioning."],
      hungry: ["No water, no burger... that cursor looks crunchy. 😠"],
    },
    moments: {
      wall: ["The wall resisted arrest.", "*pomf* Good padding. Great helmet."],
      nudge: ["Move along, move along!"],
      sniff: ["Hmm. Doesn't smell like burger."],
      nagApp: ["New window, same mission: water. 🎯"],
    },
  },
  bunny: {
    cheers: [
      "Cha-ching! One glass in the bank! 🪙",
      "You're saving up nicely. In water.",
      "*ears wiggle* That's my happy dance. Half of it.",
      "Best customer of the day! ☕",
      "I'd join you, but plush takes ages to dry. 🧸",
    ],
    moods: {
      reminding: [
        "Room service! One glass of water for the person in the chair. 🥤",
        "My detector is beeping. It says: thirsty human.",
        "I'll trade you a coin for a sip. Fair?",
      ],
      pouting: [
        "The order is getting cold. Well, it was already cold.",
        "*both ears down* ...I'm fine.",
        "I even wore the bow for this.",
      ],
      mischievous: ["That arrow would look great in my zipper. 😏", "No sip, no pointer. House rules!"],
      hungry: ["Today's special: cursor with syrup. 😠"],
    },
    moments: {
      wall: ["The wall didn't leave a tip.", "*pof* Stitches: all there. I checked."],
      nudge: ["Beep beep! Tray coming through!"],
      sniff: ["Hmm. Not a coin."],
      nagApp: ["New window! The water is still on the menu. 🥤"],
    },
  },
  reindeer: {
    cheers: [
      "Patient cured! I'm a genius! ...I mean, it was nothing. 🩺",
      "Vital signs: excellent. Smile: detected.",
      "Take one glass and call me never. You're great!",
      "S-stop, I'm not happy because of you! *happy hoof dance*",
      "Best patient of the day! Out of one, but still!",
      "Sticker for being brave! ⭐",
    ],
    moods: {
      reminding: [
        "Time for your medicine! It tastes like nothing. 💧",
        "Doctor's orders: one glass. The doctor is me. I have a hat.",
        "Diagnosis: thirst. Treatment: guess.",
        "Open wide! ...No, wait, you hold the glass yourself.",
      ],
      pouting: [
        "Patient refuses treatment. Doctor is sad.",
        "I studied SO hard for you to ignore me.",
        "My nose has lost its shine. It's a symptom.",
        '*writes "stubborn" on your chart*',
      ],
      mischievous: [
        "I have a spoon and I'm not afraid to use it. 😏",
        "Your cursor needs physiotherapy. Come here. 😏",
      ],
      hungry: [
        "The doctor has lost his patience. And his patient! 😠",
        "I'm admitting your cursor! It's for its own good! 😤",
      ],
    },
    moments: {
      wall: [
        "Doctor! I need a— oh, right.",
        "My antlers broke the fall. And maybe the wall.",
        "Two bandages, and we don't speak of this.",
      ],
      petted: [
        "C-compliments won't make me happy, silly! ♥ *dances*",
        "This is medically recommended. Continue. ♥",
        "My pulse is going pitter-patter! Is it serious?! ♥",
      ],
      nudge: ["Reflex test! Yours are slow. 😏"],
      sniff: ["Say aaah, little arrow.", "Hm. No fever. A bit pointy."],
      cursorShake: ["Tremors? I recommend water and a nap."],
      nagApp: ["Leaving without being discharged?! Water!", "The doctor makes window visits. 💧"],
      pokeWhileWaiting: ["That's my hoof. The medicine is in the glass."],
      swallow: ["Quarantine! You ignored the doctor! 😤\n(Click me to get it back.)"],
      letGo: ["Discharged! Prescription: one glass, right now. 💧"],
      struggle: ["Hold still, it's only a check-up!"],
      splat: ["I'm fine. I'm a doctor, I'd know."],
    },
  },
  pirate: {
    cheers: [
      "Dahahaha! That's how a captain drinks!",
      "One more for the logbook. Fair winds!",
      "Now THAT'S treasure going down the right hatch.",
      "The whole crew saw that. They're clapping. I'm doing my half.",
      "A glass like that deserves a banquet. Everything does. 🥤",
    ],
    moods: {
      reminding: [
        "Captain's orders: one glass of water. Please.",
        "The tide's low in there. Fill it up. 🥤",
        "I crossed three seas to remind you of this one glass.",
      ],
      pouting: [
        "I've waited out storms shorter than this.",
        "*looks at the glass, looks at you, looks at the glass*",
        "Even the parrot I don't have is disappointed.",
      ],
      mischievous: [
        "I'll have to board that cursor. Nothing personal. 😏",
        "Drop the pointer and nobody gets thirsty.",
      ],
      hungry: ["I don't get angry easily. That dry glass is getting close. 😠"],
    },
    moments: {
      wall: ["The wall moved first. I respect that.", "Ran aground!"],
      nudge: ["Make way, little arrow. Ship coming through."],
      sniff: ["Are you a compass? You keep pointing at things."],
      nagApp: ["New island, same rule: water first."],
    },
  },
};
