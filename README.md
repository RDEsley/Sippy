<div align="center">

# 💧 Sippy

_Please drink some water._

**A desktop pet that lives on your screen and gets increasingly unhinged until you drink water.**

[![Release](https://img.shields.io/github/v/release/RDEsley/Sippy?style=flat-square&color=38c6ff)](https://github.com/RDEsley/Sippy/releases/latest)
![Platform](https://img.shields.io/badge/platform-Windows%2010%20%7C%2011-0078D4?style=flat-square&logo=windows)
![Stack](https://img.shields.io/badge/Tauri%202%20%C2%B7%20Rust%20%C2%B7%20TypeScript-24C8DB?style=flat-square&logo=tauri&logoColor=white)
![License](https://img.shields.io/badge/license-MIT-22c55e?style=flat-square)

_Polite reminders are easy to ignore. A tiny companion holding your mouse hostage is not._

**[⬇️ Download for Windows](https://github.com/RDEsley/Sippy/releases/latest)** · [Website](https://rdesley.github.io/Sippy/) · [How to install](#install) · [Is it safe?](#is-it-safe) · [Privacy](https://rdesley.github.io/Sippy/privacy.html)

<img src="docs/dashboard.png" alt="The app window: today's glasses, streak, quests and stats" width="49%" /> <img src="docs/pets.png" alt="The pet page: Lumi at level 31 and the pets you can unlock" width="49%" />

</div>

## Install

1. Open the [latest release](https://github.com/RDEsley/Sippy/releases/latest) and, under **Assets**, download **only** the file ending in **`_x64-setup.exe`**. The other files are for IT admins and for auto-updates.
2. Run it. No admin rights needed; the pet moves in and the app opens.
3. That's it. From then on the app **updates itself**.

To uninstall: **Settings → Apps → Sippy → Uninstall**.

### Is it safe?

Yes. Windows **SmartScreen** may say _"Windows protected your PC"_ the first time: it shows that for new apps from independent developers that don't have a paid code-signing certificate yet. It doesn't mean anything was found. Click **More info → Run anyway**.

- **Open source** (MIT): everything the app does is in this repository.
- **Built by GitHub Actions**, never on a personal computer: each release links to the exact build and commit, and every installer has a signed [build provenance attestation](https://github.com/RDEsley/Sippy/attestations) and a SHA-256 checksum in `SHA256SUMS.txt`.
- **Private**: no account, no ads, no telemetry. The only network request is the update check, and updates must be signed with the project's key or they're refused.
- **Never stuck**: `Ctrl` + `Alt` + `Shift` + `W` always calms the pet and gives your mouse back.
- **Code signing**: the project is applying for free signing from SignPath Foundation; see the [code signing policy](CODE_SIGNING_POLICY.md).

To check a download yourself, run `Get-FileHash .\Sippy*setup.exe` in PowerShell and compare it with `SHA256SUMS.txt`, scan it on [VirusTotal](https://www.virustotal.com/gui/home/upload), or verify where it was built with `gh attestation verify <file> --repo RDEsley/Sippy`.

## The idea

Most hydration apps send a notification, and most people dismiss it without a second thought. **Sippy** puts a small animated companion on your desktop instead. It sits above the taskbar, wanders around, reacts when you poke it and asks you to drink every so often.

If you ignore it, it stops being polite. It pouts, then gets cheeky and shoves your cursor around, and finally it **inhales your cursor and swallows it**. Moving the mouse then carries the pet around the screen until it spits the cursor back out. Forgot the shortcut? Click the pet and it gives the cursor back, then waits a few seconds so you can go and drink. Confirm you drank and it celebrates and goes back to being a cute desk buddy.

It's a playful take on the desktop-companion genre, built around one useful habit, with original characters only.

## Features

### 🐾 A pet with personality

- **Eleven original characters**: Drip, Mochi, Nimbus, Boba, Lumi the elf mage, Kaboo the crimson-eyed witch, Ribbit the frog, Waddle the penguin, Gloop the slime, Wisp the ghost (you can't grab a ghost) and Pebble the rock (it doesn't walk; it's a rock). Drip, Mochi, Nimbus and Boba are yours from the start; the others are unlocked one by one (see [Drops and the pet shop](#-drops-and-the-pet-shop)).
- **Lumi and Kaboo, the stars**: they speak in their own voice. Lumi is a calm, ancient elf, fondly ironic, who loves useless spells; Kaboo is a proud, dramatic arch witch who lives for explosions. Each has her own lines for reminders and every mood, petting, throws, walls, the app you're in, the time of day, levelling up and double-click questions, plus her own little effects (flowers for Lumi, smoke puffs and fireworks for Kaboo).
- **A hobby for each one**: Lumi charges an arcane blast that flashes the screen, Nimbus zaps your cursor with lightning, Ribbit catches flies with its tongue, Gloop splits into mini slimes, Wisp says BOO next to your cursor, Lumi makes flowers bloom with her favourite useless spell, Kaboo practises spells that sometimes backfire.
- **Pet levels**: each pet levels up (1 to 99) with the time it spends on your desktop. Levels unlock a **special move** (Lumi floats up, opens a ring of spell circles and fires them one by one; Kaboo chants while circles stack up into the sky before a grand explosion and a mushroom cloud, then collapses out of mana; Nimbus takes a joyride across the screen...), a happy dance when you hit your goal, a stardust trail and, at level 99, a full-screen **grand finale** with a trophy and a title.
- **Typing buddy**: now and then, while you type, it pulls up a desk, a monitor and a keyboard and codes along with every key you press.
- **Throw it**: let go mid-swing and it keeps its momentum, bounces off the screen edges, splats on walls, screams on the way down and spills its glass, then goes to fetch a new one. Lumi refuses: she stops herself in mid-air with magic and looks very pleased with herself.
- **Talk to it**: double-click for a radial menu of moves, answer its questions, play rock-paper-scissors. It's curious about the app you're in and tells you when you've been staring at it for an hour.
- **Expressive face**: eyes that follow your cursor, brows, blush, tears, sweat and sparkles. Most pets have glossy bead eyes drawn for their own body; Waddle has a real beak that only opens and closes, so its feelings show in its eyes and brows. Moods show on the face, never through scary colors.
- **Personality**: chill, normal or chaotic, for how much it bothers you between reminders.
- **Sound effects**: little pops, splashes, chimes and booming spells, all synthesized on the fly (no audio files). A volume slider lives in Pet > Appearance; set it to 0 to keep things silent.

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
- **Accessories** to unlock: hats, glasses, scarves, bells and a crown.
- **Profile** with your avatar, friendship level, trophy showcase and where your XP came from.
- **Share your stats**: one button draws a card with your level, litres, streak, trophies and pet, and copies it to the clipboard, ready to paste anywhere.

### 💧 Drops and the pet shop

Drops are the currency for new pets. The balance lives in the Rust core and every reward pays out once.

| You earn                           | Drops                      |
| ---------------------------------- | -------------------------- |
| A glass of water                   | 5                          |
| Reaching your daily goal           | 20                         |
| A daily quest (all three: +15)     | 10                         |
| A weekly quest                     | 50                         |
| A trophy                           | 40                         |
| Reaching player level _n_          | 5 × _n_                    |
| A pet reaching level 5/10/25/50/99 | 30 / 60 / 150 / 300 / 1000 |

Each locked pet can be unlocked for free with its own challenge, or bought with drops:

| Pet    | Challenge                                      | Price |
| ------ | ---------------------------------------------- | ----- |
| Pebble | Drink within 5 minutes of a reminder, 10 times | 300   |
| Ribbit | Get any pet to level 5                         | 400   |
| Waddle | Reach your goal 3 days in a row                | 500   |
| Gloop  | Throw your pet 25 times                        | 500   |
| Wisp   | Answer 20 of your pet's questions              | 650   |
| Lumi   | Get any pet to level 25                        | 1800  |
| Kaboo  | Reach your goal 10 days in a row               | 2000  |

Locked pets show a padlock with their challenge and price in Pet, and buying asks first and ends in confetti; the desktop pet throws a welcome party for every new friend. Updating from an older version keeps the pet you use and every pet you've spent time with, and starts you with 5 drops for each glass you already drank, plus the rewards you had already earned. In tester mode every pet is unlocked and purchases are only simulated.

### 🖥️ A good desktop citizen

- A transparent, always-on-top, click-through overlay across every monitor. Only the pet itself is clickable.
- **Game mode**: the pet hides and reminders pause while any app is full screen.
- Starts with Windows silently, lives in the tray and **updates itself** from signed GitHub releases.

## How it escalates

```mermaid
stateDiagram-v2
    direction LR
    [*] --> Calm
    Calm --> Reminding: time to drink
    Reminding --> Pouting: ignored
    Pouting --> Mischievous: ignored
    Mischievous --> Hungry: ignored
    Reminding --> Calm: I drank!
    Pouting --> Calm: I drank!
    Mischievous --> Calm: I drank!
    Hungry --> Calm: I drank!
```

| Stage              | What the pet does                              | How it bothers you                                     |
| ------------------ | ---------------------------------------------- | ------------------------------------------------------ |
| 😌 **Calm**        | Wanders, naps, plays, reacts to clicks         | Not at all                                             |
| 🥤 **Reminding**   | Holds out a glass and says how much to drink   | A gentle nudge                                         |
| 😗 **Pouting**     | Half-lidded eyes, puffed cheeks, taps its foot | Hard to ignore                                         |
| 😏 **Mischievous** | Sly brow and a smirk                           | Shoves your cursor around                              |
| 🤤 **Hungry**      | Sparkly eyes, licking its lips                 | Swallows your cursor; moving the mouse carries the pet |

You choose how far it may go and how long it waits at each stage.

## Designed to annoy, not to harm

- **`Ctrl` + `Alt` + `Shift` + `W`** instantly calms the pet and frees the mouse, always.
- Mouse mischief comes in **short bursts**, never as a lock, and never touches system dialogs, the lock screen or `Ctrl` + `Alt` + `Del`.
- Everything pauses during **full-screen apps, games and screen sharing**.
- **Private by design**: to comment on what you're doing, the pet only reads the name of the app in front and matches a few keywords in its title. When it types along, it only counts key presses, never which keys. Nothing is stored or sent anywhere; the only network request is the update check.

## How it works

```mermaid
flowchart LR
    subgraph Core["Rust core"]
        FSM[Escalation state machine] --> Mouse[Cursor control<br/>Win32]
        FSM --> Store[(Settings and history)]
        Tray[Tray, hotkeys, updates] --> FSM
    end
    subgraph UI["TypeScript + PixiJS"]
        Pet[Pet: physics, moods,<br/>hobbies, dialogue]
        App[App window: plan,<br/>stats, quests, profile]
    end
    FSM <-- events --> Pet
    App -- settings --> Store
```

- **The overlay** is one transparent, borderless window. A window is click-through as a whole or not at all, so the UI reports the pet's bounding box to the core, and a background thread checks the cursor against it about 60 times a second.
- **The state machine** in `escalation.rs` is pure logic: time is passed in, so every transition is unit tested without waiting.
- **Swallowing the cursor**: the overlay hides the cursor, and every frame the core reads how far you moved the mouse, moves the pet by that much and puts the cursor back in its belly.
- **The game layer** (XP, quests, trophies) and the water plan are pure functions of your history and settings, also unit tested.

| Area         | Choice                                                              |
| ------------ | ------------------------------------------------------------------- |
| App shell    | [Tauri 2](https://tauri.app): native binary of a few MB             |
| Native layer | Rust + the [`windows`](https://crates.io/crates/windows) crate      |
| UI           | TypeScript, Vite and [PixiJS 8](https://pixijs.com), all vector art |
| Tests and CI | Vitest, `cargo test`, clippy and Prettier on GitHub Actions         |
| Releases     | Signed NSIS/MSI installers on GitHub Releases, auto-updated         |

## Development

You need Windows 10 or 11, [Node.js](https://nodejs.org) 20+, [Rust](https://rustup.rs) (MSVC) and the [Visual Studio Build Tools](https://visualstudio.microsoft.com/visual-cpp-build-tools/) with **Desktop development with C++**.

```powershell
git clone https://github.com/RDEsley/Sippy.git
cd Sippy
npm install
npm run tauri dev
```

To see the whole escalation in under a minute:

```powershell
$env:PDSW_INTERVAL_SECS = "10"; $env:PDSW_STEP_SECS = "8"; npm run tauri dev
```

| Command               | What it does                                        |
| --------------------- | --------------------------------------------------- |
| `npm test`            | UI unit tests (`cd src-tauri; cargo test` for Rust) |
| `npm run tauri build` | Installers in `src-tauri/target/release/bundle/`    |
| `npm run release`     | Ships a new version (see below)                     |

### Shipping a release

```powershell
npm run release              # patch, or minor when there are new features
npm run release -- minor     # or patch, major, 1.2.3
npm run release -- --dry-run # preview the version and the notes
npm run release -- --watch   # follow the build until it's published
```

The script checks you're on a clean, up-to-date `main`, runs the same checks as CI, bumps the version everywhere, commits, tags with notes built from the `feat:` and `fix:` commits and pushes. GitHub Actions builds the signed installers, and installed apps update themselves.

### Project structure

```text
├── index.html             The transparent pet overlay
├── settings.html          The app window
├── src/
│   ├── overlay/           Boots the pet, hitbox, monitors, custom reminders
│   ├── pet/
│   │   ├── Pet.ts         Behaviour: physics, moods, chat, curiosity
│   │   ├── characters.ts  The eleven characters and their traits
│   │   ├── personas.ts    Lumi and Kaboo's own voice and effects
│   │   ├── hobbies.ts     Each pet's hobby, and the typing buddy
│   │   ├── transitions.ts How each pet leaves and comes back
│   │   ├── dialogue.ts    Questions and comments on what you're doing
│   │   ├── accessories.ts Hats, glasses and scarves
│   │   └── Face.ts, Effects.ts, Glass.ts, SpeechBubble.ts
│   ├── settings/          Dashboard, water plan, profile, quests, settings
│   └── shared/            Typed bridge to the core; plan, XP, drops and stats (tested)
├── src-tauri/src/
│   ├── escalation.rs      Reminder state machine (pure, tested)
│   ├── hydration.rs       Runs it, pauses and syncs the UI
│   ├── mischief.rs        Shoving, inhaling and swallowing the cursor
│   ├── focus.rs           Full screen, foreground app, idle time
│   ├── hit_test.rs        Click-through everywhere except on the pet
│   ├── settings.rs        Settings and history on disk
│   ├── wallet.rs          Drops, rewards, owned pets and the shop (tested)
│   └── tray.rs, shortcuts.rs, updates.rs, overlay.rs, presence.rs
└── scripts/               One-command releases and release notes
```

## Roadmap

- [x] Transparent click-through overlay, physics and escalation with cursor mischief
- [x] Eleven characters, hobbies, accessories and conversations
- [x] Drops, challenges and a pet shop
- [x] Water plan, custom reminders, XP, quests and trophies
- [x] Installer, signed auto-updates and one-command releases
- [ ] Hand-drawn sprite art
- [ ] Maybe one day: Steam

## License

[MIT](LICENSE) · Made by **Richard Oliveira** · Stay hydrated 💧

---

<div align="center">

<a href="https://github.com/RDEsley"><img src="https://github.com/RDEsley.png?size=200" width="100" alt="Richard Oliveira"></a>

**Richard Oliveira**<br>
Full Stack Developer · Founder of [Fate Eight Tech](https://fateeight.com.br)

[GitHub](https://github.com/RDEsley) · [LinkedIn](https://linkedin.com/in/richardesley) · [Portfolio](https://richardesley.dev)

<sub>Made in Brasília, Brazil</sub>

</div>
