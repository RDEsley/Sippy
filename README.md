<div align="center">

# 💧 Please Drink Some Water

**A desktop pet that lives on your screen and gets increasingly unhinged until you drink water.**

![Status](https://img.shields.io/badge/status-early%20prototype-7c3aed?style=flat-square)
![Platform](https://img.shields.io/badge/platform-Windows%2010%20%7C%2011-0078D4?style=flat-square&logo=windows)
![Stack](https://img.shields.io/badge/stack-Tauri%202%20%C2%B7%20Rust%20%C2%B7%20TypeScript-24C8DB?style=flat-square&logo=tauri)
![License](https://img.shields.io/badge/license-MIT-22c55e?style=flat-square)

_Polite reminders are easy to ignore. A tiny anime companion holding your mouse hostage is not._

</div>

---

## The idea

Most hydration apps send a notification, and most people dismiss it without a second thought.
**Please Drink Some Water** takes the opposite approach: it puts a small animated companion on your desktop that sits quietly above the taskbar, reacts when you poke it, and politely asks you to drink water every so often.

If you ignore it, it stops being polite.

The pet starts to pout, then gets cheeky and **messes with your mouse**: first it shoves the cursor around, then, like a certain pink hero, it **inhales your cursor and swallows it**. With the cursor in its belly, moving the mouse carries the pet around the screen until it spits the cursor back out and drops to the floor. The second time it swallows, it's too full to lift: you're stuck until you drink. It never gets angry, just hungry. Confirm you drank and it celebrates and goes back to being a cute desk buddy.

It is a playful take on the desktop-companion genre (Shimeji, Desktop Goose, Bongo Cat and friends), built around one useful habit. It is an original project with original characters: no third-party characters or assets are used.

## Escalation system

The core of the app is a state machine that escalates while a reminder goes unanswered and resets the moment you confirm.

```mermaid
stateDiagram-v2
    direction LR
    [*] --> Idle
    Idle --> Reminding: timer elapsed
    Reminding --> Pouting: ignored
    Pouting --> Mischievous: ignored
    Mischievous --> Hungry: ignored
    Reminding --> Celebrating: "I drank!"
    Pouting --> Celebrating: "I drank!"
    Mischievous --> Celebrating: "I drank!"
    Hungry --> Celebrating: "I drank!"
    Celebrating --> Idle
```

| Stage              | What the pet does                                                   | How it bothers you                                                                                                                                                                                |
| ------------------ | ------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 😌 **Idle**        | Sits on the taskbar, blinks, stretches, reacts to clicks and drags  | Not at all. It's just cute.                                                                                                                                                                       |
| 🥤 **Reminding**   | Walks into view holding a glass of water, speech bubble             | A gentle nudge                                                                                                                                                                                    |
| 😗 **Pouting**     | Half-lidded eyes, puffed cheeks, taps its foot, follows your cursor | Hard to ignore                                                                                                                                                                                    |
| 😏 **Mischievous** | Sly brow and a smirk                                                | Shoves your cursor around                                                                                                                                                                         |
| 🤤 **Hungry**      | Sparkly eyes, drooling                                              | Inhales and swallows your cursor (it disappears into the belly). Move the mouse and you carry the pet around, then it spits the cursor out and falls. From the 2nd swallow it's too heavy to lift |
| 🎉 **Celebrating** | Happy animation, streak counter goes up                             | Positive reinforcement                                                                                                                                                                            |

Every stage's timing and the maximum intensity are configurable.

## Features

![The dashboard](docs/dashboard.jpg)

- **Living desktop pet** in a transparent, always-on-top, click-through window that spans every monitor. Only the character itself is clickable, so it never blocks the rest of your desktop.
- **Ten original characters**: Drip, Mochi, Nimbus, Boba, Lumi, Ribbit the frog, Waddle the penguin, Gloop the slime, Wisp the ghost (you can't grab a ghost) and Pebble the rock (it doesn't walk; it's a rock).
- **A hobby for each pet**: Lumi charges an arcane blast that flashes the screen and blows your cursor away, Nimbus flies up and zaps the cursor with lightning, Ribbit catches flies with its tongue, Gloop splits into mini slimes, Wisp vanishes and says BOO next to your cursor, and more.
- **Throw it**: drag and let go mid-swing and it keeps its momentum, bounces off the screen edges, splats on walls, squashes on landing, screams on the way down and spills its glass, then goes to fetch a new one. Slimes splash goo everywhere.
- **Talk to it**: double-click for a menu, answer its questions, play rock-paper-scissors, ask for a trick. It's curious about what you're doing, comments on the app you switch to and nags you about the hour you've spent in it.
- **Expressive face**: eyes that follow your cursor, brows, blush, tears, star, heart and wink eyes, plus sweat drops, drool and sparkles.
- **Escalating reminders** driven by a tested state machine. The glass only appears when it's time to drink, and each pet swallows the cursor its own way.
- **Other reminders**: stretch, eye breaks, posture, meds or your own, every N minutes or daily at a set time. The pet delivers them too.
- **Pause**: the pet says goodbye and leaves with its own vanish animation until you bring it back.
- **Game layer**: XP for time spent together (1 per active minute), glasses, goals, streaks, daily and weekly quests, levels with titles, trophies and accessories to unlock (hats, glasses, scarves and more).
- **Profile**: name, avatar, level, friendship with the pet, a trophy showcase, where your XP came from and a daily goal suggested from your weight.
- **Kirby-style mouse mischief** using native Windows APIs: shoving the cursor, then inhaling and swallowing it.
- **Game mode (on by default)**: the pet hides and reminders pause while a game or any app is full screen, borderless windows included.
- **Quiet hours**.
- **Dashboard**: today's progress ring, litres, goal streak and best streak, median reaction time to a reminder, screen time, cursors swallowed, a 14-day chart with the goal line, a drink-by-hour heatmap, recent activity and all-time totals.
- **Settings app** with tabs for the pet (live animated preview), reminders, behaviour and general options. Everything saves instantly.
- **One-click confirmation**: click the glass, use a global hotkey or the tray menu.
- **Starts with Windows** silently and lives in the system tray.
- **Signed auto-updates**: the app checks GitHub Releases in the background, the pet tells you when a new version is out, and one click updates and restarts it.

## Designed to annoy, not to harm

Being disruptive is the point, but it should never be dangerous or make the computer unusable. These rules are part of the design:

- A **panic hotkey** that instantly calms the pet and releases the mouse, always available.
- Mouse capture happens in **short bursts**, never as a permanent lock.
- **No interference** with system dialogs, the lock screen or `Ctrl` + `Alt` + `Del`.
- **Automatic pause** during full-screen applications, games and screen sharing.
- An **intensity cap** in settings, so users can choose how far the pet is allowed to go.

## Planned architecture

```mermaid
flowchart LR
    subgraph Core["Rust core (Tauri)"]
        Timer[Reminder scheduler] --> FSM[Escalation state machine]
        FSM --> Mouse[Mouse controller<br/>Win32 APIs]
        FSM --> Store[(Settings and stats)]
        Tray[Tray, autostart, hotkeys] --> FSM
    end
    subgraph UI["TypeScript UI (WebView2)"]
        Renderer[Sprite renderer] --> Pet[Pet behaviour<br/>walk, idle, react]
        Bubble[Speech bubbles and confirm button]
        Settings[Settings window]
    end
    FSM <-- events --> Pet
    Bubble -- "I drank!" --> FSM
```

The **Rust core** owns everything that touches the operating system: timers, the escalation state machine, cursor control, autostart, the tray icon and persistence.
The **TypeScript UI** owns everything visual: rendering the character, animations, speech bubbles and the settings screen. They talk to each other through Tauri's event and command system.

## Tech stack (planned)

| Area             | Choice                                                     | Why                                                                                |
| ---------------- | ---------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| App shell        | [Tauri 2](https://tauri.app)                               | Small, fast native binaries (a few MB instead of Electron's ~100 MB) with a web UI |
| Native layer     | Rust + [`windows`](https://crates.io/crates/windows) crate | Direct access to Win32 cursor and window APIs                                      |
| UI               | TypeScript + Vite                                          | Fast iteration on animation and behaviour                                          |
| Rendering        | [PixiJS](https://pixijs.com) sprite sheets                 | Smooth, GPU-accelerated frame animation with transparency                          |
| Art pipeline     | Aseprite or Krita, packed into sprite sheets               | Transparent PNG frames, one sheet per animation                                    |
| Startup and tray | Tauri autostart and tray plugins                           | Native Windows startup integration                                                 |
| Distribution     | MSI / NSIS installer via GitHub Releases                   | One-click install for testers                                                      |

## Character art

Characters are built from **transparent PNG frames packed into sprite sheets**, one sheet per animation (idle, walk, drink, annoyed, angry, grab, celebrate). A JSON manifest describes the frames, timing and hitboxes:

```jsonc
{
  "name": "Mizu",
  "scale": 1.0,
  "animations": {
    "idle": { "sheet": "idle.png", "frames": 8, "fps": 8, "loop": true },
    "walk": { "sheet": "walk.png", "frames": 6, "fps": 10, "loop": true },
    "annoyed": { "sheet": "annoyed.png", "frames": 6, "fps": 8, "loop": true },
    "grab": { "sheet": "grab.png", "frames": 4, "fps": 12, "loop": false },
    "celebrate": { "sheet": "celebrate.png", "frames": 10, "fps": 12, "loop": false },
  },
}
```

Skeletal animation (Spine, Live2D or Rive) is a possible later upgrade for smoother anime-style motion.

## Roadmap

- [x] Concept and escalation design
- [x] Transparent, click-through, always-on-top pet window
- [x] Placeholder character with idle, walk, poke, drag and drop
- [x] Reminder timer and escalation state machine
- [x] Mouse mischief (shove, suck, tug-of-war, spit) with panic hotkey
- [x] Facial expressions, eye tracking and comic effects
- [x] Confirmation flow, tray icon and full-screen quiet mode
- [x] Start with Windows (autostart, silent launch)
- [ ] Sprite-sheet renderer and first original character
- [x] Settings window with live preview, daily goal and hydration stats
- [x] Original placeholder characters (Drip, Mochi, Nimbus, Boba, Lumi) and multi-monitor support
- [ ] Installer and first public release
- [ ] Maybe one day: Steam

## Getting started

> 🚧 Early prototype with placeholder art: a droplet character lives on your desktop, wanders around, reacts when poked, can be dragged and dropped, and goes through the full escalation, mouse mischief included.

### Prerequisites

- Windows 10 or 11 (WebView2 ships with both)
- [Node.js](https://nodejs.org) 20 or newer
- [Rust](https://rustup.rs) (stable, MSVC toolchain)
- [Visual Studio Build Tools](https://visualstudio.microsoft.com/visual-cpp-build-tools/) with the **Desktop development with C++** workload

### Run it

```powershell
git clone https://github.com/RDEsley/PleaseDrinkSomeWater.git
cd PleaseDrinkSomeWater
npm install
npm run tauri dev
```

The pet appears above the taskbar. When a reminder is due it holds out a glass: **click the glass** after you drink. The tray icon can also confirm a drink, start a reminder right away or quit, and **`Ctrl` + `Alt` + `Shift` + `W`** calms the pet down instantly.

### Try the whole escalation in under a minute

By default the pet reminds you every 45 minutes and escalates every 3 minutes. Both can be shortened with environment variables:

```powershell
$env:PDSW_INTERVAL_SECS = "10"; $env:PDSW_STEP_SECS = "8"; npm run tauri dev
```

### Run the tests

```powershell
cd src-tauri
cargo test
```

### Build an installer

```powershell
npm run tauri build
```

The installers are written to `src-tauri/target/release/bundle/`.

### Ship a new version

```powershell
npm run release              # patch, or minor when there are new features
npm run release -- minor     # or patch, major, 1.2.3
npm run release -- --dry-run # preview the version and the release notes
npm run release -- --watch   # follow the GitHub build until it's published
```

The script checks you're on an up-to-date, clean `main`, runs the same checks as CI, bumps the version in every file that holds it, commits, tags with notes built from the `feat:` and `fix:` commits and pushes. The Release workflow builds the signed installers, publishes them on GitHub and installed apps update themselves.

## Project structure

├── index.html Entry of the transparent pet overlay
├── settings.html Entry of the settings window
├── src/ TypeScript UI (rendered with PixiJS)
│ ├── overlay/ The pet overlay window
│ │ ├── main.ts Boots the renderer and wires the pet to the core
│ │ ├── hitbox.ts Reports the pet's position to the core
│ │ └── screens.ts Monitor work areas: one floor per monitor
│ ├── settings/ The settings window: picker, preview, stats
│ ├── pet/
│ │ ├── Pet.ts Behaviour: wandering, petting, dragging, swallowing
│ │ ├── characters.ts The five characters and their shapes
│ │ ├── moods.ts How the pet looks, moves and talks in each mood
│ │ ├── Face.ts Eyes, brows, mouth and cheeks for every expression
│ │ ├── Effects.ts Particles: confetti, spit, burps, hearts, zZz, stars
│ │ └── SpeechBubble.ts
│ └── shared/ Typed bridge to the core, stats (unit tested), math
├── src-tauri/ Rust core (Tauri 2)
│ └── src/
│ ├── lib.rs App setup and plugins
│ ├── escalation.rs Reminder state machine (pure logic, unit tested)
│ ├── hydration.rs Runs the state machine and syncs the UI
│ ├── mischief.rs Shoving, inhaling and swallowing the mouse
│ ├── settings.rs Persisted settings and drink history
│ ├── settings_window.rs
│ ├── focus.rs Full-screen and do-not-disturb detection
│ ├── hit_test.rs Click-through everywhere except on the pet
│ ├── overlay.rs Overlay spanning every monitor
│ ├── shortcuts.rs Global hotkeys
│ └── tray.rs System tray menu
└── .github/workflows/ CI: format, lint, tests and build

```

### How the overlay works

The pet lives in a transparent, borderless, always-on-top window that covers the screen above the taskbar. A window is either click-through or not as a whole, so the UI reports the pet's bounding box to the Rust core and a lightweight background thread checks the cursor against it about 60 times per second. The window only accepts mouse input while the cursor is over the pet, so the rest of the desktop keeps working normally underneath it.

### How the escalation works

The state machine in `escalation.rs` is pure logic: time is passed in explicitly, so every transition is covered by unit tests without waiting or mocking a clock. `hydration.rs` ticks it once per second and broadcasts each mood change to the UI, which decides how the pet looks and behaves. While Windows reports a full-screen app, game, presentation or do-not-disturb, the current stage is held in place and the mouse is left alone.

Mouse mischief always comes in short bursts with pauses in between. When mischievous, the pet shoves the cursor away from itself every few seconds. When hungry it opens wide and inhales the cursor into its mouth; once it arrives, it's swallowed: the overlay hides the cursor and, every frame, the core reads how far you moved the mouse, moves the pet's belly by that much and puts the cursor back inside it, so moving the mouse carries the pet. After a few seconds it spits the cursor out and falls. From the second swallow on it only follows a fraction of your sideways motion and never leaves the floor. Every action is announced to the UI as an event, so the animation always matches what is happening to the cursor. Ctrl+Alt+Shift+W always frees the mouse.

## License

Released under the [MIT License](LICENSE).

<div align="center">

Made by **Richard Oliveira** · Stay hydrated 💧

</div>
```
