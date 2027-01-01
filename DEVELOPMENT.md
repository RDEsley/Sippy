# Sippy — Development guide

Technical details moved out of the main README to keep it short.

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
│   │   ├── characters.ts  The eighteen characters and their traits
│   │   ├── personas.ts    Lumi and Kaboo's own voice and effects
│   │   ├── moves.ts       Every pet's three hobbies and its ultimate
│   │   ├── hobbies.ts     The hobbies (more in pastimes.ts), and the typing buddy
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
