/**
 * Every pet's own voice for the shared moments (petted, thrown, dizzy,
 * spilled...), on top of the lines everyone says (LINES in Pet.ts) and the
 * pokes and idle chatter in characters.ts. Lumi and Kaboo have a whole
 * persona in personas.ts; their entries here only add to it.
 *
 * English here, Portuguese in pt.ts: translations.test.ts checks every line.
 */
import type { Moment } from "./personas";

export interface Voice {
  /** More things to say when poked. */
  poke?: readonly string[];
  /** More chatter when bored. */
  idle?: readonly string[];
  /** Its own words for shared moments, said instead of the common ones most of the time. */
  moments: Partial<Record<Moment, readonly string[]>>;
}

/** How often a pet uses its own words for a moment it has them for. */
export const VOICE_CHANCE = 0.6;

export const VOICES: Record<string, Voice> = {
  droplet: {
    poke: ["Hey, that's my wet spot!", "Poke-a-drop! 💧", "I'm not a button. I'm a beverage."],
    idle: [
      "Raindrops aren't tear-shaped: falling, they look like a little hamburger bun. I'm this shape by choice. Style.",
      "Drops falling on the same spot make a hole in stone. It isn't strength, it's coming back.",
      "I'd offer you a hug but you'd get damp.",
      "I just did a lap around the water cycle. Exhausting.",
    ],
    moments: {
      petted: [
        "Plip plip! ♥",
        "Careful, I'm getting all wavy ♥",
        "*happy ripples*",
        "Pats make me sparkle like spring water ✨",
        "Warm hands! Don't evaporate me ♥",
        "*blub blub* that means thank you",
        "I'm 100% happy and 100% water ♥",
        "Pat the drop, drink the drop. Deal? 💧",
        "Ripple, ripple, ripple ♥",
        "You pet like a gentle drizzle ♥",
      ],
      thrown: ["I'm a raindrop now! 🌧️", "Splash landing incoming!", "Wheee, rain mode!"],
      dizzy: ["My waves are all wobbly...", "I think I'm carbonated now 😵‍💫", "Everything's sloshing..."],
      scared: ["I'm gonna splash!! 😱", "Too high for a drop!", "I don't want to be a puddle!!"],
      wakeUp: ["Huh? I was evaporating peacefully...", "Glub... I'm up!", "Who disturbed the water?"],
      spill: ["That was my cousin in that glass! 😭", "Water abuse! 💦", "Now we're BOTH wet."],
      shaken: ["I'm turning into foam!", "Stop, I'm not a cocktail!", "Shaken, not stirred! 😵"],
      carried: ["Flowing along! 💧", "Like a river!", "Downstream we go!"],
      refilled: ["Fresh water! The good stuff. 💧", "Refilled! Now you drink yours."],
    },
  },
  mochi: {
    poke: ["Boop! That's my mochi tummy.", "You've been squished back!", "Soft and proud of it. 🍡"],
    idle: [
      "Splitting the last piece in half doesn't make it smaller. It makes two smiles. 🍡",
      "Sticky rice holds together because no grain lets go of the others. Stay close to your people.",
      "The best snack in the world is the one somebody saved for you.",
      "I dreamt I was a dumpling. It was beautiful.",
    ],
    moments: {
      petted: [
        "Squishy pats! ♥",
        "Mmm, knead me more ♥",
        "*melts like warm mochi*",
        "Soft pats for a soft dumpling ♥",
        "I'm getting all stretchy ♥",
        "*squish squish* yes, right there",
        "Pats are the best topping ♥",
        "Am I dough now? Happy dough ♥",
        "More pats, then a snack. That's the plan.",
        "You've got baker's hands ♥",
      ],
      thrown: ["Flying dumpling! 🍡", "Weeee, squishy rocket!", "Catch me, I'm soft!"],
      dizzy: ["I feel like dough...", "Spun like a rice cake 😵‍💫", "Where is the snack table..."],
      scared: ["I'll be a pancake!! 😱", "Too high for mochi!", "Squish incoming!!"],
      wakeUp: ["Five more minutes... and a snack.", "I was dreaming of red bean paste!", "Mmf? Food?"],
      spill: ["My water! Now I'm all sticky! 😭", "Noooo, rice needs water!", "Who will rehydrate me now?"],
      shaken: ["I'm turning into a smoothie!", "Stop jiggling me! 🍡", "Mochi isn't a maraca!"],
      carried: ["Snack delivery! 🍡", "Take me to the fridge!", "Wheee, mochi taxi!"],
      refilled: ["Water and snacks! Living the dream.", "Got the water! Didn't eat it. Promise."],
    },
  },
  cloud: {
    poke: ["You poked a weather system.", "Hey, I'm 90% fluff!", "Forecast: grumpy. ⛈️"],
    idle: [
      "From up there you can't see any borders. Only rivers, lights and people heading home.",
      "The wind chooses where I go. I choose what I do there: shade or storm.",
      "When I get too heavy, I rain. Then I feel light again. I recommend it to humans too.",
      "I used to be a puddle. I've been through a lot.",
    ],
    moments: {
      petted: [
        "Fluffy pats ♥",
        "*happy rumble*",
        "Partly cloudy, mostly happy ♥",
        "Pats make me rain glitter ✨",
        "Forecast: 100% chance of cuddles ♥",
        "*soft thunder purr*",
        "Careful, I'm fluffier than I look ♥",
        "I'm drifting off... in a good way ☁️",
        "Your hand is a warm breeze ♥",
        "Sunny spells in the forecast ♥",
      ],
      thrown: ["Wind gust! 🌬️", "I'm a storm front now!", "Whoosh, high pressure!"],
      dizzy: ["I'm a tornado now 😵‍💫", "Turbulence...", "Which way is the sky?"],
      scared: ["Clouds don't fall! Clouds don't fall!!", "I'm losing altitude! 😱", "Mayday, mayday!"],
      wakeUp: ["Huh? I was drifting...", "*foggy noises*", "Don't startle the weather."],
      spill: ["I can make more, but still! 😤", "That was premium rain!", "A drought. You caused a drought."],
      shaken: ["Thunderstorm warning! ⚡", "Stop it, I'll rain on you!", "You're making me fizz!"],
      carried: ["Drifting with the breeze! ☁️", "Is this a jet stream?", "Weather on the move!"],
      refilled: ["Fresh from the sky! 🌧️", "Condensed it myself. Drink."],
    },
  },
  elf: {
    poke: ["A curious hand. I've seen a few in a thousand years.", "That's a spell-casting arm you're poking."],
    idle: [
      "I once spent a decade learning a spell that warms tea. Worth it.",
      "In a thousand years I've forgotten kings and battles. I remember a breakfast, and who laughed at it.",
    ],
    moments: {
      petted: [
        "Ah. A kindness. I'll write it down somewhere.",
        "In a few hundred years, I'll still remember this pat.",
        "Don't tell the other elves. They'd be jealous.",
        "*ears go a little pink*",
        "A spell for pats would be useless. I'd learn it anyway.",
        "Hm. You're better at this than at drinking water.",
      ],
    },
  },
  frog: {
    poke: ["Ribbit! That's my jumping leg!", "Poke detected. Tongue loaded. 👅", "Hey! I'm slimy for a reason."],
    idle: [
      "Pond life is the best life. 🐸",
      "My tongue is faster than your blink. My patience is even better: three hours for one fly.",
      "Have you seen any flies? Asking for me.",
      "I'm practicing my croak. RIBBIT. Nailed it.",
    ],
    moments: {
      petted: [
        "Ribbit ♥",
        "*happy croak*",
        "Pats are better than flies. Almost. ♥",
        "*throat puffs up happily*",
        "Pats! My lily pad is jealous.",
        "I'm so happy I could jump to the moon 🐸",
        "Croak croak means more, by the way ♥",
        "Slimy and loved ♥",
        "Careful, happy frogs leap without warning!",
        "That's better than a sunny rock ♥",
      ],
      thrown: ["Super jump! 🐸", "Ribbiiiiit!", "Look, I'm flying like a fly!"],
      dizzy: ["The lily pads are spinning...", "Croak... 😵‍💫", "Which way is the pond?"],
      scared: ["Frogs jump UP, not DOWN!! 😱", "Too high! Too high! Ribbit!", "I'm not a flying frog!!"],
      wakeUp: ["Ribbit? I was dreaming of flies.", "*sleepy croak*", "Is it raining? I love rain."],
      spill: ["My pond! 😭", "That was my swimming pool!", "Who drains a frog's water?!"],
      shaken: ["Ribbit ribbit ribbit!", "I'm a frog, not a rattle!", "My eyes are rolling!"],
      carried: ["Hop-hop-hooray! 🐸", "Frog taxi!", "Are we going to a pond?"],
      refilled: ["Fresh pond water! Well, tap water. 💧", "Got water! Didn't swim in it. Much."],
    },
  },
  penguin: {
    poke: ["Noot noot! That's rude.", "Please, mind the tuxedo.", "I'm a very important bird. 🐧"],
    idle: [
      "I fall on my belly and slide. From a distance it looks like I meant it. That's elegance.",
      "I miss the ice. And the fish. Mostly the fish.",
      "I'm dressed for a gala and I'm sitting on your desk.",
      "Penguins can't fly, but we can slide. Better, honestly.",
    ],
    moments: {
      petted: [
        "Noot ♥",
        "*proud happy flap*",
        "Pats? For me? I'm honoured ♥",
        "*happy waddle in place*",
        "My feathers are all fluffed up ♥",
        "Pats are warmer than the South Pole ♥",
        "This deserves a fish. Or more pats.",
        "Noot noot! That's penguin for thank you.",
        "I'll slide on my belly out of happiness ♥",
        "Dressed for the occasion, of course ♥",
      ],
      thrown: ["I'M FLYING! Penguins CAN fly! 🐧", "Noot noooot!", "Look, Mum, I'm an albatross!"],
      dizzy: ["The iceberg is spinning...", "Noot... 😵‍💫", "Too many twirls for a gentleman."],
      scared: ["Penguins don't fly!! 😱", "Where's the snow to land on?!", "Noot noot NOOT!"],
      wakeUp: ["Huh? Is it fishing time?", "I was dreaming of ice...", "Noot! I'm up!"],
      spill: ["That was meltwater! Precious! 😭", "Who spilled the fjord?!", "My ice water!"],
      shaken: ["I'm not a snow globe!", "Noot! Noot! Stop!", "Brrr-rrr-rrr!"],
      carried: ["Ice-cold express! 🐧", "Waddle-free travel!", "To the South Pole, please."],
      refilled: ["Ice-cold water, as it should be. 🧊", "Fresh from the glacier! Well, the tap."],
    },
  },
  mage: {
    poke: ["Touching an arch witch? Bold.", "Careful. I'm charged.", "My mana is not a toy! 💥"],
    idle: [
      "One spell, but what a spell.",
      "I fall down after every explosion. And I get up for the next one. THAT'S the real spell.",
    ],
    moments: {
      petted: [
        "Pats recharge mana. That's a known fact.",
        "One more and I'll cast EXPLOSION. Of happiness!",
        "Watch the hat! ...Okay, also pat the hat.",
        "An arch witch accepts tribute. ♥",
        "*cape swishes proudly*",
      ],
    },
  },
  slime: {
    poke: ["Blorp! You're sticky now.", "*jiggles defensively*", "Squish me, I dare you. 💧"],
    idle: [
      "They call me soft. I hit the wall and come back whole. The wall never manages that.",
      "Slime philosophy: if it doesn't fit, change shape. If it still doesn't, it wasn't your place.",
      "I tried to be solid once. Didn't stick.",
      "I split into five and argued with myself about who's the original. We all won.",
    ],
    moments: {
      petted: [
        "Bloop ♥",
        "*happy jiggle*",
        "Your hand is all gooey now. Worth it ♥",
        "*wobbles into your hand*",
        "I'm absorbing the love. Literally.",
        "Gloop gloop ♥",
        "Look, I'm making a heart shape ♥",
        "Pats make me extra jiggly ♥",
        "Don't worry, I only stick to people I like ♥",
        "*happy bubbling*",
      ],
      thrown: ["Splat incoming! 💧", "Wobble launch!", "I'm a goo rocket!"],
      dizzy: ["I'm a smoothie now...", "Everything's jiggly 😵‍💫", "Which side is up? I'm all sides."],
      scared: ["I'll splat! I'll splat!! 😱", "Goo can't fly!", "Too high for jelly!"],
      wakeUp: ["Bloop? I was melting peacefully.", "*sleepy squelch*", "Huh? I'm up. Mostly."],
      spill: ["My water! I'm drying out! 😭", "Slime needs moisture!", "Now I'm crusty. Thanks."],
      shaken: ["I'm turning into foam!", "Stop, I'll fall apart!", "Jiggle overload!"],
      carried: ["Goo on the move! 💧", "Wheee, slimy ride!", "Don't drop me, I'll splat!"],
      refilled: ["Fresh water! Back to full jiggle. 💧", "Got water! Only absorbed a little."],
    },
  },
  ghost: {
    poke: ["Your hand is cold. Or am I?", "Boo! Did I scare you? No? Ugh.", "*spooky giggle* 👻"],
    idle: [
      "You're haunted by things you didn't say. I know, I run into them at night. Say one of them tomorrow.",
      "I go through any wall. A secret, though, never gets through me.",
      "Being see-through has its perks. You can't see me judge you.",
      "I don't remember my life, only that someone used to leave the light on for me. That was enough.",
    ],
    moments: {
      petted: [
        "You... petted a ghost? ♥",
        "That tickles my ectoplasm ♥",
        "*spooky purring*",
        "I felt that! I'm not supposed to feel things!",
        "Boo... that means thanks ♥",
        "*glows a little brighter*",
        "Pats from beyond... I mean, from you ♥",
        "Careful, your hand might go right through ♥",
        "Even ghosts get chills. The good kind ♥",
        "I'll haunt you with gratitude ♥",
      ],
      wakeUp: ["Boo? Oh, it's you.", "I was haunting a dream.", "*yawns eerily*"],
      spill: ["My spectral glass! 😭", "Even ghosts hate spills.", "That water passed through me."],
      shaken: ["You can't shake a ghost! ...can you?", "Ooooh, my ectoplasm!", "Stop rattling my chains!"],
      dizzy: ["I'm a whirlwind of spooks 😵‍💫", "Spinning... spooooky...", "Wooo... ooh..."],
      refilled: ["Ghostly water delivered! 👻", "Floated there and back. Drink."],
    },
  },
  fox: {
    poke: ["Boop accepted. Cold nose, warm heart.", "*tail goes poof*", "You're lucky I didn't pounce."],
    idle: [
      "I practice my pounce every day. Most days I catch only air. That's how I learned to land.",
      "*listens to the floor very carefully*",
      "Somewhere, an ice cube just moved. I know it.",
    ],
    moments: {
      petted: ["Behind the ears! Yes, there ♥", "*tail wags at full speed*", "I'm melting. And I'm not even snow ♥"],
      thrown: ["Longest pounce ever!", "Yiiip! Flying fox!", "Tail: steering. Mostly!"],
      dizzy: [
        "My ears are pointing in every direction... 😵‍💫",
        "Which way is my burrow?",
        "I'm chasing my own tail and losing...",
      ],
      scared: ["There's nothing soft down there! 😱", "This pounce wasn't planned!!", "Yip yip yip yip!"],
      wakeUp: [
        "Mmh? Is it winter yet?",
        "*unrolls from its own tail*",
        "I heard you before you touched me. ...Okay, I didn't.",
      ],
      spill: ["My fresh water! 😭", "My paws are soaked...", "I heard every single drop fall. *sniff*"],
      shaken: ["My fur! It's all static!", "I'm not a snow globe!", "Yip! Stop! Yip!"],
      carried: ["Oh, a sleigh ride!", "I can hear everything from up here.", "Mind the tail!"],
      refilled: ["Fresh water, straight from the ground. 💧", "I dug this one up just for you."],
      fetching: ["I know a shortcut. It's underground.", "Going down the burrow. Be right back!"],
    },
  },
  reindeer: {
    poke: [
      "Say aaah! ...Oh, it was just a poke.",
      "The antlers are ticklish. Nobody believes me.",
      "Yes? Where does it hurt?",
    ],
    idle: [
      "I keep a bandage in my backpack for every size of sad.",
      "*polishes the stethoscope*",
      "Reindeer eyes change color in winter, from gold to blue. Mine just skipped to the nose.",
      "Taking care of others is easier when somebody takes care of you too. I'm on duty for you.",
    ],
    moments: {
      petted: [
        "I-I'm not blushing! That's just my face! ♥",
        "Stop, a doctor has to look serious... okay, a little more ♥",
        "*happy little hoof dance* ♥",
      ],
      thrown: ["Reindeer CAN fly! I knew it!", "My hat! Hold on to my hat!", "No sleigh, no problem!"],
      dizzy: ["Doctor... oh wait, that's me... 😵‍💫", "I'm seeing two of my own nose...", "Prescription: stop spinning."],
      scared: ["Is there a doctor on board?! 😱", "I have hooves, not wings!!", "This isn't covered by the check-up!!"],
      wakeUp: ["Mmh... next patient...", "*lifts the hat* Oh! Good morning!", "I was dreaming of pink clouds."],
      spill: [
        "The medicine! All over the floor! 😭",
        "My hooves are soaked...",
        "Nobody panic. I'll get another glass.",
      ],
      shaken: ["Do NOT shake the doctor!", "My antlers are rattling!", "Shake well before use?! That's not me!"],
      carried: ["Is this an ambulance? I like it.", "Careful with the antlers on the door!", "Whee, a sleigh for one!"],
      refilled: ["Your medicine: one glass of water. 💧", "Fresh water! Take it once an hour, with a smile."],
      fetching: ["Emergency! Water! Coming through!", "The doctor will be right back!"],
    },
  },
  spider: {
    poke: ["Eight legs, and you poked the ticklish one.", "Hero hotline, how can I help?", "*fluffs up*"],
    idle: [
      "Small spider. Big plans.",
      "I tidied up the corners of your screen. You're welcome.",
      "Weight for weight, my silk is tougher than steel. Something so thin you barely see it. Never confuse thin with weak.",
      "A good scarf makes the hero.",
    ],
    moments: {
      petted: [
        "Ooh, right on the fluff ♥",
        "*all eight feet tap happily*",
        "My knees went weak. All of them ♥",
        "Most people scream. You pet. I like you ♥",
        "I'll knit you a scarf for this ♥",
      ],
      thrown: ["Hero in flight!", "Look, no hands! Well, eight feet!", "Wheee! Eight-legged landing coming up!"],
      dizzy: ["Which leg is the left one?", "I see sixteen legs... 😵‍💫", "My threads are all tangled..."],
      scared: ["Where's my thread?! 😱", "Heroes aren't afraid of heights! ...I am!", "Somebody catch me!!"],
      wakeUp: ["Huh? Who needs saving?", "I was napping in my hammock...", "Up! All eight legs, up!"],
      spill: ["My dewdrops! 😭", "Wet feet. Eight wet feet.", "A hero never cries over spilled water. *sniff*"],
      shaken: ["My legs are getting tangled!", "I'm not a pompom!", "Legs! Everywhere!"],
      carried: [
        "To the rescue! That way!",
        "And I didn't move a single leg.",
        "Hold on tight, I've got plenty of legs!",
      ],
      refilled: ["Water delivery, by thread!", "Mission complete: one glass of water. 💧"],
      fetching: ["Mission: water. Going up!", "Be right back. Hang in there. I will."],
    },
  },
  rock: {
    poke: ["Still a rock.", "Pebble acknowledges your poke.", "*minimal reaction*"],
    idle: [
      "Patience is a rock. I am a rock. Coincidence?",
      "A river carved the Grand Canyon. Not by being strong. By not stopping.",
      "I'm not lazy. I'm sedimentary.",
      "I was a mountain once. Then rain, wind, time. Now I fit in your hand. I'm still me.",
    ],
    moments: {
      petted: [
        "...Nice.",
        "Rock appreciates the pat.",
        "*warmer than usual*",
        "Rock is... content.",
        "*a tiny bit of moss blooms*",
        "You're polishing me. Continue.",
        "That took a few million years off.",
        "Pebble approves.",
        "...Do that again in a century.",
        "Warm hand. Cold rock. Good balance.",
      ],
      thrown: ["Rock. In flight.", "I am a meteor now.", "Gravity will win."],
      dizzy: ["The world spins. I don't.", "...Minerals rattled.", "Rock is mildly disoriented."],
      scared: ["Rocks fall. It's fine.", "Brace for geology.", "Impact in 3... 2..."],
      wakeUp: ["Wasn't asleep. Was resting.", "...", "Rock was meditating."],
      spill: ["Erosion is a slow process. Not this.", "The river is gone.", "...Wet rock."],
      shaken: ["Earthquake. Classic.", "Rock does not rattle.", "Seismic activity detected."],
      carried: ["Rock is relocating.", "New spot. Same rock.", "Wheee. (calmly)"],
      refilled: ["Water. Brought by a rock. Drink it.", "Went up. Came down. Brought water."],
      fetching: ["Stand back. Rock launching.", "Rocks don't walk. Rocks orbit.", "BRB. Going up."],
    },
  },
};
