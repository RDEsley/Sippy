<div align="center">

# 💧 Please Drink Some Water

**A desktop pet that lives on your screen and gets increasingly unhinged until you drink water.**

![Status](https://img.shields.io/badge/status-early%20prototype-7c3aed?style=flat-square)
![Platform](https://img.shields.io/badge/platform-Windows%2010%20%7C%2011-0078D4?style=flat-square&logo=windows)
![Stack](https://img.shields.io/badge/stack-Tauri%202%20%C2%B7%20Rust%20%C2%B7%20TypeScript-24C8DB?style=flat-square&logo=tauri)
![License](https://img.shields.io/badge/license-MIT-22c55e?style=flat-square)

*Polite reminders are easy to ignore. A tiny anime companion holding your mouse hostage is not.*

</div>

---

## The idea

Most hydration apps send a notification, and most people dismiss it without a second thought.
**Please Drink Some Water** takes the opposite approach: it puts a small animated companion on your desktop that sits quietly above the taskbar, reacts when you poke it, and politely asks you to drink water every so often.

If you ignore it, it stops being polite.

The pet gets annoyed, then furious, then starts **interfering with your mouse**: shoving it around, and finally sucking it straight into its mouth, until you confirm that you actually drank water. Then it calms down, celebrates, and goes back to being a cute little desk buddy.

It is a playful take on the desktop-companion genre (Shimeji, Desktop Goose, Bongo Cat and friends), built around one useful habit. It is an original project with original characters: no third-party characters or assets are used.

## Escalation system

The core of the app is a state machine that escalates while a reminder goes unanswered and resets the moment you confirm.

```mermaid
stateDiagram-v2
    direction LR
    [*] --> Idle
    Idle --> Reminding: timer elapsed
    Reminding --> Annoyed: ignored
    Annoyed --> Angry: ignored
    Angry --> Chaos: ignored
    Reminding --> Celebrating: "I drank!"
    Annoyed --> Celebrating: "I drank!"
    Angry --> Celebrating: "I drank!"
    Chaos --> Celebrating: "I drank!"
    Celebrating --> Idle
```

| Stage | What the pet does | How it bothers you |
|---|---|---|
| 😌 **Idle** | Sits on the taskbar, blinks, stretches, reacts to clicks and drags | Not at all. It's just cute. |
| 🥤 **Reminding** | Walks into view holding a glass of water, speech bubble | A gentle nudge |
| 😤 **Annoyed** | Half-lidded stare, pouts, taps its foot, follows your cursor | Hard to ignore |
| 😡 **Angry** | Frowns, shouts, fumes steam, a vein throbs on its forehead | Shoves your cursor around |
| 🌪️ **Chaos** | Wild eyes, evil grin, trembling with rage | Sucks your cursor into its mouth. Pull back and it's a tug-of-war that ends with your cursor spat across the screen |
| 🎉 **Celebrating** | Happy animation, streak counter goes up | Positive reinforcement |

Every stage's timing and the maximum intensity are configurable.

## Planned features

- **Living desktop pet** in a transparent, always-on-top, click-through window. Only the character itself is clickable, so it never blocks the rest of your desktop.
- **Interactions**: poke it, drag it, drop it (from high enough and it gets dizzy), leave it alone long enough and it falls asleep.
- **Expressive face**: eyes that follow your cursor, brows, cheeks and a mouth for every mood and reaction, plus comic extras like steam, sweat drops and the anger vein.
- **Escalating reminders** driven by a configurable state machine.
- **Mouse mischief** using native Windows APIs: shoving the cursor, sucking it in, and a tug-of-war if you fight back.
- **One-click confirmation**: click the glass, use a global hotkey or the tray menu.
- **Starts with Windows** and lives in the system tray.
- **Hydration stats**: daily goal, glasses per day, streaks.
- **Character packs**: each character is a folder with sprite sheets and a JSON manifest, so new characters can be added without touching code.
- **Smart quiet mode**: pauses automatically during full-screen apps, games and presentations.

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

| Area | Choice | Why |
|---|---|---|
| App shell | [Tauri 2](https://tauri.app) | Small, fast native binaries (a few MB instead of Electron's ~100 MB) with a web UI |
| Native layer | Rust + [`windows`](https://crates.io/crates/windows) crate | Direct access to Win32 cursor and window APIs |
| UI | TypeScript + Vite | Fast iteration on animation and behaviour |
| Rendering | [PixiJS](https://pixijs.com) sprite sheets | Smooth, GPU-accelerated frame animation with transparency |
| Art pipeline | Aseprite or Krita, packed into sprite sheets | Transparent PNG frames, one sheet per animation |
| Startup and tray | Tauri autostart and tray plugins | Native Windows startup integration |
| Distribution | MSI / NSIS installer via GitHub Releases | One-click install for testers |

## Character art

Characters are built from **transparent PNG frames packed into sprite sheets**, one sheet per animation (idle, walk, drink, annoyed, angry, grab, celebrate). A JSON manifest describes the frames, timing and hitboxes:

```jsonc
{
  "name": "Mizu",
  "scale": 1.0,
  "animations": {
    "idle":      { "sheet": "idle.png",      "frames": 8,  "fps": 8,  "loop": true },
    "walk":      { "sheet": "walk.png",      "frames": 6,  "fps": 10, "loop": true },
    "annoyed":   { "sheet": "annoyed.png",   "frames": 6,  "fps": 8,  "loop": true },
    "grab":      { "sheet": "grab.png",      "frames": 4,  "fps": 12, "loop": false },
    "celebrate": { "sheet": "celebrate.png", "frames": 10, "fps": 12, "loop": false }
  }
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
- [ ] Start with Windows
- [ ] Sprite-sheet renderer and first original character
- [ ] Settings window and hydration stats
- [ ] Character pack format and a second character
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

## Project structure

```text
├── src/                   TypeScript UI (rendered with PixiJS)
│   ├── main.ts            Boots the renderer and wires the pet to the core
│   ├── bridge.ts          Typed wrappers for Rust commands and events
│   ├── hitbox.ts          Reports the pet's position to the core
│   └── pet/
│       ├── Pet.ts         Behaviour: wandering, chasing, poking, dragging
│       ├── moods.ts       How the pet looks, moves and talks in each mood
│       ├── Face.ts        Eyes, brows, mouth and cheeks for every expression
│       ├── Effects.ts     Particles: steam, slurp streaks, confetti, zZz, stars
│       ├── placeholder.ts Vector placeholder body
│       └── SpeechBubble.ts
└── src-tauri/             Rust core (Tauri 2)
    └── src/
        ├── lib.rs         App setup
        ├── escalation.rs  Reminder state machine (pure logic, unit tested)
        ├── hydration.rs   Runs the state machine and syncs the UI
        ├── mischief.rs    Nudging and grabbing the mouse
        ├── focus.rs       Full-screen and do-not-disturb detection
        ├── hit_test.rs    Click-through everywhere except on the pet
        ├── overlay.rs     Transparent overlay over the desktop work area
        ├── shortcuts.rs   Panic hotkey
        └── tray.rs        System tray menu
```

### How the overlay works

The pet lives in a transparent, borderless, always-on-top window that covers the screen above the taskbar. A window is either click-through or not as a whole, so the UI reports the pet's bounding box to the Rust core and a lightweight background thread checks the cursor against it about 60 times per second. The window only accepts mouse input while the cursor is over the pet, so the rest of the desktop keeps working normally underneath it.

### How the escalation works

The state machine in `escalation.rs` is pure logic: time is passed in explicitly, so every transition is covered by unit tests without waiting or mocking a clock. `hydration.rs` ticks it once per second and broadcasts each mood change to the UI, which decides how the pet looks and behaves. While Windows reports a full-screen app, game, presentation or do-not-disturb, the current stage is held in place and the mouse is left alone.

Mouse mischief always comes in short bursts with pauses in between. When angry, the pet shoves the cursor away from itself every few seconds. In chaos mode it purses its lips and sucks the cursor into its mouth for about a second. If you pull the mouse away, the core notices that the cursor moved against the pull and turns it into a tug-of-war: the pet squeezes its eyes shut, puffs its cheeks, sucks harder for up to three seconds and then spits the cursor across the screen. Every action is announced to the UI as an event, so the animation always matches what is happening to the cursor. Being sucked onto the pet is also the quickest way to reach the glass.

## License

Released under the [MIT License](LICENSE).

<div align="center">

Made by **Richard Oliveira** · Stay hydrated 💧

</div>
