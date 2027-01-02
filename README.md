<div align="center">

<img src="docs/banner.png" alt="Sippy: the desktop pet that won't let you forget to drink water, with sixteen of its seventeen pets lined up" width="100%" />

<br />

[![Downloads](https://img.shields.io/endpoint?url=https%3A%2F%2Fraw.githubusercontent.com%2FRDEsley%2FSippy%2Fbadges%2Fdownloads.json&style=for-the-badge)](https://github.com/RDEsley/Sippy/releases)
[![Release](https://img.shields.io/github/v/release/RDEsley/Sippy?style=for-the-badge&color=45b4f0&labelColor=23304d)](https://github.com/RDEsley/Sippy/releases/latest)
[![Stars](https://img.shields.io/github/stars/RDEsley/Sippy?style=for-the-badge&color=ffc94a&labelColor=23304d)](https://github.com/RDEsley/Sippy/stargazers)
![License](https://img.shields.io/badge/license-MIT-22c55e?style=for-the-badge&labelColor=23304d)

_Polite reminders are easy to ignore. A tiny companion holding your mouse hostage is not._

### [⬇️ Download for Windows](https://github.com/RDEsley/Sippy/releases/latest)

Free · Open source · Windows 10 and 11

[Website](https://rdesley.github.io/Sippy/) · [How to install](#install) · [Is it safe?](#is-it-safe) · [Privacy](https://rdesley.github.io/Sippy/privacy.html)

<br />

<img src="docs/demo.gif" alt="Drip reminds you to drink, gets ignored, turns mischievous and furious, then celebrates when you drink" width="640" />

</div>

## Why you'll like it

- 💧 **Reminders you can't ignore.** It asks nicely, then pouts and follows you around. Dare it, and it shoves your cursor and even swallows it. One glass of water and it's sweet again.
- 🐾 **Seventeen pets**, each with its own face, voice, hobby and special moves. Pet them, throw them, talk to them.
- 💬 **Good company**: curious facts in soft-colored bubbles, one color per topic, told in order so nothing repeats too soon. It does its hobbies through the day and dozes off a few times, blowing a nose bubble until it pops: poke it and see what it says.
- 🏆 **A small game**: XP, daily quests, streaks, trophies, and chests with accessories and surprises. Chests are earned by drinking water, never sold.
- 🎯 **A plan that fits your day**: set your goal and hours, and Sippy works out when and how much to drink.
- 🔒 **Private**: no ads, no tracking, no account needed.

<div align="center">

<img src="docs/dashboard.png" alt="The app window: today's glasses, streak, quests and stats" width="49%" /> <img src="docs/pets.png" alt="The pet page: Lumi on her pedestal, your pets and what each level unlocks" width="49%" />

</div>

> [!IMPORTANT]
> **✨ Special event:** Lumi, Kaboo, Gloop, Wisp, Azul and Xaks can only be unlocked **until January 31, 2027**. Get one in time and it's yours for good.

## Install

1. Open the [latest release](https://github.com/RDEsley/Sippy/releases/latest) and, under **Assets**, download **only** the file ending in **`_x64-setup.exe`**. The other files are for IT admins and for auto-updates.
2. Run it. No admin rights needed; the pet moves in and the app opens.
3. That's it. From then on the app **updates itself**.

To uninstall: **Settings → Apps → Sippy → Uninstall**.

### Is it safe?

Yes. Windows **SmartScreen** may say _"Windows protected your PC"_ the first time: it shows that for new apps from independent developers that don't have a paid code-signing certificate yet. It doesn't mean anything was found. Click **More info → Run anyway**.

- **Open source** (MIT): everything the app does is in this repository.
- **Built by GitHub Actions**, never on a personal computer: each release links to the exact build and commit, and every installer has a signed [build provenance attestation](https://github.com/RDEsley/Sippy/attestations) and a SHA-256 checksum in `SHA256SUMS.txt`.
- **Private**: no ads, no telemetry, no account needed. Without the optional backup account, the only network request is the update check, and updates must be signed with the project's key or they're refused.
- **Never stuck**: `Ctrl` + `Alt` + `Shift` + `W` always calms the pet and gives your mouse back.
- **Code signing**: not signed yet; the project will apply for a free open source certificate as its community grows. See the [code signing policy](CODE_SIGNING_POLICY.md).

To check a download yourself, run `Get-FileHash .\Sippy*setup.exe` in PowerShell and compare it with `SHA256SUMS.txt`, scan it on [VirusTotal](https://www.virustotal.com/gui/home/upload), or verify where it was built with `gh attestation verify <file> --repo RDEsley/Sippy`.

## The idea

Most hydration apps send a notification, and most people dismiss it without a second thought. **Sippy** puts a small animated companion on your desktop instead. It sits above the taskbar, wanders around, reacts when you poke it and asks you to drink every so often.

If you ignore it, it stops being polite. It pouts and, if you let it go further, gets cheeky and shoves your cursor around, and finally it **inhales your cursor and swallows it**. Moving the mouse then carries the pet around the screen until it spits the cursor back out. Forgot the shortcut? Click the pet and it gives the cursor back, then waits a minute so you can go and drink. Confirm you drank and it celebrates and goes back to being a cute desk buddy.

It's a playful take on the desktop-companion genre, built around one useful habit, with pets drawn for this project, some of them inspired by anime.

<details>
<summary><h2>All features</h2></summary>

### 🐾 A pet with personality

- **Seventeen characters**: Drip, Mochi, Nimbus, Lumi the elf mage, Kaboo the crimson-eyed witch, Ribbit the frog, Waddle the penguin, Gloop the blue slime (it bursts against walls like water, and every 10 minutes bounces twice and turns into a person for a while; throw it against a side wall to see that sooner, and against one again to get the slime back), Wisp the brown-haired ghost boy in an old school uniform and cap, carrying a paper lantern, with two little souls for company and a dark cape that opens when it takes off (it goes see-through under your cursor; put it up in mid-air and it stays there until you set it back down), Pebble the rock (it doesn't walk; it's a rock), Aracnídeo, a fluffy little spider whose eight legs each take their own steps, Nix, a red fox that hides in a burrow and pounces nose first on its squeaky toy mouse, and grows a new tail every 10 levels until it has nine (you can turn that off), Azul, a shy little reindeer doctor with a blue nose that swallows a golden ball and turns into a gentle giant, Ferris, a very small knight with a very big sword, who drops in from the sky, turns sideways to walk and shows everything he feels with two lights in the dark of his visor, Zip, a white plush bunny in a red shirt and a yellow bandana who comes and goes through a zipper in the air, and keeps breakfast, a metal detector and far too many coins in another one, Burg, a round plush guardian in a little red helmet and a leather jacket, who keeps watch with two pistols and lifts his mask only for a hamburger (some days he rolls instead of walking, and if you slam him into a wall he won't talk to you until you bring him one), and Xaks, a kind pirate captain with one arm, three scars and a black cape, who never raises his voice, sails a ship with a whale at the prow, and is never where the wall is when you throw him at it. Drip, Pebble and Nimbus are yours from the start; the others are unlocked one by one (see [Drops and the pet shop](#-drops-and-the-pet-shop)).
- **Lumi and Kaboo, the stars**: they speak in their own voice. Lumi is a calm, ancient elf, fondly ironic, who loves useless spells; Kaboo is a proud, dramatic arch witch who lives for explosions. Each has her own lines for reminders and every mood, petting, throws, walls, the app you're in, the time of day, levelling up and double-click questions, plus her own little effects (flowers for Lumi, smoke puffs and fireworks for Kaboo).
- **Three hobbies and an ultimate for each one, and six hobbies for the event pets**: they happen on their own, about a dozen times between 8 am and 11 pm (twice that if you pick Often). The ultimate is learned at level 10, and your pet offers it once a day: say yes and enjoy the show (say no and it lets it be until tomorrow), or spend an Ultimate item from your bag ("Surprise ultimate" in Behavior also lets it happen, rarely, without asking). Lumi aims a wall of spell circles at your cursor, or fills the whole screen with flowers, Nimbus zaps your cursor with lightning, Ribbit catches flies with its tongue, Gloop founds a town of tiny slimes and keeps a storm dragon as a roommate, Wisp says BOO next to your cursor, Kaboo blows up a castle a day and takes her broom for a spin, with a black cat from her hat that walks beside her for a while, Azul hides behind a post (on the wrong side of it), Xaks lends his straw hat to your cursor, stops a fist of fire before it lands on it, and silences a whole marching band of crabs because his daughter is asleep (your cursor faints too, but he brings it some water).
- **Pet levels**: each pet levels up (1 to 99) with the time it spends on your desktop. Levels unlock a **special move** (Lumi opens the night sky and rains spears of light; Kaboo chants while circles stack up into the sky before a grand explosion and a mushroom cloud, then collapses out of mana; Nimbus gathers every cloud there is, lets the lightning loose and leaves a rainbow...), a happy dance when you hit your goal, a trail of its own behind it (no two pets leave the same one) and, at level 99, a full-screen **grand finale**: night falls, fireworks burst in the pet's own colors and shape, its giant spirit gets crowned, and it says something only that pet would say. A mastered pet also gets a throne of its own and a name that shines.
- **Lumi's sub hobbies**: nine little games with perfectly useless spells, played out of nowhere: she swings from the moon, slides down a rainbow, loses a staring match with her own reflection, naps on a cloud... and one of them calls down a star whale calf that swims around with her for a few minutes and wants to play. Ignore the water and her spells get inventive too: a comet, a boxing glove, a cloud of butterflies.
- **A passive for each pet**: a small bonus that fits who it is, like Lumi levelling up faster or Gloop turning a common chest item into a rare one.
- **Movie nights**: when you watch a video, your pet can sit down with popcorn and comment on it. Ask it to sit, watch or work with you and it stays put until you ask it to get up.
- **Typing buddy**: ask it to work with you and it pulls up a desk, a monitor and a keyboard and codes along with every key you press.
- **Throw it**: let go mid-swing and it keeps its momentum, bounces off the screen edges, splats on walls (Pebble doesn't: the wall cracks), screams on the way down and spills its glass, then goes to fetch a new one. Lumi refuses: she stops herself in mid-air with magic and looks very pleased with herself.
- **Talk to it**: double-click or right-click for a small menu: ask how it's doing, have it teach you something, answer its questions, play rock-paper-scissors, or ask for a cuddle (each pet hugs its own way). It's curious about the app you're in and tells you when you've been staring at it for an hour.
- **Expressive face**: eyes that follow your cursor, brows, blush, tears, sweat and sparkles. Most pets have glossy bead eyes drawn for their own body; Waddle has a real beak that only opens and closes, so its feelings show in its eyes and brows. Moods show on the face, never through scary colors.
- **Personality**: chill, normal or chaotic, for how much it bothers you between reminders.
- **Your own drawing**: any pet can wear a transparent PNG of yours, or a whole set of poses named after what they show (`idle`, `happy`, `sleep`, `walk1`...). Pictures stay on your computer.
- **Sound effects**: little pops, splashes, chimes and booming spells, all synthesized on the fly (no audio files). Turn them off or set the volume in General > Sound.

### 💧 Reminders that fit your day

- **Log a drink anywhere**: the I drank button, a click on the glass in the app window or a global shortcut you choose yourself (Ctrl + Alt + Shift + D by default).
- **Water plan**: tell it your daily goal in litres, the hours you're at the computer and how much you drink each time. It works out how many reminders you need and how far apart, and warns you when they'd be too frequent or too far apart.
- **Sips, not just glasses**: every reminder says how much to drink and about how many sips that is.
- **Escalation** driven by a tested state machine. The glass only appears when it's time to drink.
- **Other reminders**: stretch, eye breaks, posture, meds or your own text, every N minutes or daily at a set time.
- **Just a pet**: turn water reminders off and keep the companion.
- **Pause**: the pet says goodbye and leaves with its own animation until you bring it back.

### 🏆 A small game around it

- **XP** for time together (1 per active minute), glasses, goals, streaks and play. Petting your pet quietly gives 10 XP, at most once every two hours.
- **Daily and weekly quests**, levels with titles and trophies.
- **Pet rarity**: Mochi, Pebble, Ribbit, Waddle, Aracnídeo and Zip are common, the event pets are Special and all the others are rare.
- **Chests**: finish the daily quests for a chest with 3 to 5 items, and the weekly ones for a bigger one with 5 to 8, always with a rare coin. Inside: Ultimates, hobbies, fireworks, drops, rare coins and accessories. The odds are in the app, and bad luck has a limit: something epic within 10 chests, something legendary within 25. Chests and coins can't be bought.
- **Accessories** for the head, face, neck and back, from common to mythic. They come from chests, levels, trophies, drops or rare coins.
- **Profile** with your avatar, friendship level, every trophy and where your XP came from.
- **Share your stats**: one button draws a card with your level, litres, streak, trophies and pet, and copies it to the clipboard, ready to paste anywhere.

### 💧 Drops and the pet shop

Drops are the currency for new pets. The balance lives in the Rust core and every reward pays out once.

| You earn                           | Drops                      |
| ---------------------------------- | -------------------------- |
| A glass of water                   | 5                          |
| Reaching your daily goal           | 20                         |
| A daily quest, besides the goal    | 10                         |
| Every daily quest, goal included   | 40 more                    |
| A weekly quest                     | 50                         |
| All three weekly quests            | 150 more                   |
| A trophy                           | 40                         |
| Reaching player level _n_          | 5 × _n_                    |
| A pet reaching level 5/10/25/50/99 | 30 / 60 / 150 / 300 / 1000 |

Each locked pet can be unlocked for free with its own challenge, or bought with drops or, for far fewer, rare coins (Burg, Ferris and Zip are only for sale):

| Pet       | Challenge                                      | Price |
| --------- | ---------------------------------------------- | ----- |
| Mochi     | Drink within 5 minutes of a reminder, 10 times | 300   |
| Ribbit    | Get any pet to level 5                         | 400   |
| Waddle    | Reach your goal 3 days in a row                | 500   |
| Gloop     | Throw your pet 25 times                        | 500   |
| Wisp      | Answer 20 of your pet's questions              | 650   |
| Nix       | Pet your pet 40 times                          | 700   |
| Burg      | None, only for sale                            | 700   |
| Azul      | Reach your goal 7 days in a row                | 750   |
| Aracnídeo | Reach your goal 5 days in a row                | 800   |
| Zip       | None, only for sale                            | 850   |
| Ferris    | None, only for sale                            | 900   |
| Lumi      | Get any pet to level 25                        | 1800  |
| Kaboo     | Reach your goal 10 days in a row               | 2000  |
| Xaks      | Reach your goal 14 days in a row               | 2000  |

Locked pets wait in the pet shop (Pet → Pets → Shop) with their challenge and price. Click one to see its hobbies, ultimate and passive before you get it. Buying asks first and ends in confetti; the desktop pet throws a welcome party for every new friend. Updating from an older version keeps the pet you use and every pet you've spent time with, and starts you with 5 drops for each glass you already drank, plus the rewards you had already earned. In tester mode every pet is unlocked and purchases are only simulated.

### 🖥️ A good desktop citizen

- A transparent, always-on-top, click-through overlay across every monitor. Only the pet itself is clickable.
- **Game mode**: the pet hides and reminders pause while any app is full screen.
- Starts with Windows silently, lives in the tray and **updates itself** from signed GitHub releases.

</details>

## How it escalates

```mermaid
stateDiagram-v2
    direction LR
    [*] --> Calm
    Calm --> Reminding: time to drink
    Reminding --> Pouting: ignored
    Pouting --> Mischievous: ignored
    Mischievous --> Furious: ignored
    Reminding --> Calm: I drank!
    Pouting --> Calm: I drank!
    Mischievous --> Calm: I drank!
    Furious --> Calm: I drank!
```

| Stage              | What the pet does                              | How it bothers you                               |
| ------------------ | ---------------------------------------------- | ------------------------------------------------ |
| 😌 **Calm**        | Wanders, naps, plays, reacts to clicks         | Not at all                                       |
| 🥤 **Reminding**   | Holds out a glass and says how much to drink   | A gentle nudge                                   |
| 😗 **Pouting**     | Half-lidded eyes, puffed cheeks, taps its foot | Hard to ignore                                   |
| 😏 **Mischievous** | Sly brow and a smirk                           | Shoves your cursor around                        |
| 😠 **Furious**     | Frowning, with puffed cheeks                   | Swallows your cursor for a moment, once a minute |

You choose how far it may go and how long it waits at each stage. New installs stop at **Pouting** ("Clingy"); pick **Cheeky** or **Furious** in Behavior, on the Pet page, to let it touch your cursor.

## Designed to annoy, not to harm

- **`Ctrl` + `Alt` + `Shift` + `W`** instantly calms the pet and frees the mouse, always.
- Mouse mischief comes in **short bursts**, never as a lock, and never touches system dialogs, the lock screen or `Ctrl` + `Alt` + `Del`.
- Everything pauses during **full-screen apps, games and screen sharing**.
- **Backups your way**: a free account keeps your progress in the cloud, or save a copy as a file and bring it to another computer. Merging never loses anything.
- **Private by design**: to comment on what you're doing, the pet only reads the name of the app in front and matches a few keywords in its title. When it types along, it only checks whether you are typing, never which keys. None of this is stored or sent anywhere. Without the optional backup account, the only network request is the update check.

## 🛠️ Development

How it works under the hood, how to build and release, and the project structure live in **[DEVELOPMENT.md](DEVELOPMENT.md)**.

## Roadmap

- [x] Transparent click-through overlay, physics and escalation with cursor mischief
- [x] Seventeen characters, hobbies, accessories and conversations
- [x] Drops, challenges and a pet shop
- [x] Water plan, custom reminders, XP, quests and trophies
- [x] Installer, signed auto-updates and one-command releases
- [ ] Hand-drawn sprite art
- [ ] Maybe one day: Steam

## Enjoying it?

Leave a ⭐ on the repository and send it to that friend who only drinks coffee. Found a bug or have an idea for a pet? [Open an issue](https://github.com/RDEsley/Sippy/issues).

## License

[MIT](LICENSE) · Made by **Richard Oliveira**, with **Fernanda Kikuchi** · Stay hydrated 💧

---

<div align="center">

<table>
<tr>
<td align="center" valign="top" width="50%">

<a href="https://github.com/RDEsley"><img src="https://github.com/RDEsley.png?size=200" width="100" alt="Richard Oliveira"></a>

**Richard Oliveira**<br>
Creator of Sippy<br>
Full Stack Developer · Founder of [Fate Eight Tech](https://fateeight.com.br)

[GitHub](https://github.com/RDEsley) · [LinkedIn](https://linkedin.com/in/richardesley) · [Portfolio](https://richardesley.dev)

</td>
<td align="center" valign="top" width="50%">

<a href="https://github.com/FeMeNiKi"><img src="https://github.com/FeMeNiKi.png?size=200" width="100" alt="Fernanda Kikuchi"></a>

**Fernanda Kikuchi**<br>
Collaborator<br>
Pets and features, including Aracnídeo, Nix, Azul, Ferris, Zip and Burg

[GitHub](https://github.com/FeMeNiKi)

</td>
</tr>
</table>

<sub>Made in Brasília, Brazil</sub>

</div>
