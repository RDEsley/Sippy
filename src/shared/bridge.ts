/**
 * Typed wrappers around the commands and events exposed by the Rust core,
 * so the rest of the UI never deals with raw command or event names.
 */
import type { Rarity } from "./rarity";
import { Channel, invoke } from "@tauri-apps/api/core";
import { listen, type UnlistenFn } from "@tauri-apps/api/event";

import { L, tr } from "./i18n";

/** A rectangle in CSS pixels, relative to the overlay window. */
export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface Point {
  x: number;
  y: number;
}

/** How hard the pet is trying to get you to drink, from harmless to most disruptive. */
/** How much the pet bothers you between reminders. */
export type Personality = "chill" | "normal" | "chaotic";

export type Mood = "calm" | "reminding" | "pouting" | "mischievous" | "hungry";

export const MOODS: readonly Mood[] = ["calm", "reminding", "pouting", "mischievous", "hungry"];

/** What the pet is doing to the cursor, announced by the core. */
export type Mischief =
  /** A stone is on its way; the cursor is nudged after `windup` + `flight` ms. */
  | { kind: "throw"; windup: number; flight: number }
  | { kind: "nudge"; dx: number; dy: number }
  | { kind: "inhale" }
  | { kind: "swallow"; heavy: boolean; count: number }
  | { kind: "carry"; x: number; y: number }
  | { kind: "struggle" }
  | { kind: "spit"; dx: number; dy: number }
  | { kind: "release" };

export interface Settings {
  character: string;
  scale: number;
  reminderMinutes: number;
  escalationMinutes: number;
  maxMood: Mood;
  dailyGoal: number;
  startWithWindows: boolean;
  /** Open the app window too when Windows starts the app. */
  openWindowAtStartup: boolean;
  /** Most frames per second while the pet moves: 60 or 30. */
  frameRate?: number;
  /** How long the pet's chatter stays up, in seconds. */
  messageSeconds?: number;
  /** How long "postpone" puts off a reminder, in minutes. */
  postponeMinutes?: number;
  /** After each glass, spread what's left of the goal over what's left of the day. */
  adaptiveInterval?: boolean;
  /** Now and then the pet leaves the screen, or walks on the ceiling. */
  wanders?: boolean;
  /** Pets that change as they level up do: Nix grows up to nine tails. */
  petGrowth?: boolean;
  /** Masters sit on their throne (on by default). Off: on the cushion. */
  throne?: boolean;
  speechBubbles: boolean;
  /** Sound effects volume, 0 (off) to 100. */
  soundVolume: number;
  hideInFullScreen: boolean;
  /** Keep the pet on screen over full-screen apps (off by default). */
  showInFullScreen?: boolean;
  quietHours: boolean;
  /** Minutes since midnight. */
  quietStart: number;
  quietEnd: number;
  glassMl: number;
  /** Let the pet comment on what you're doing. */
  curious: boolean;
  /** How often the pet shows off its hobby: 0 never, 1 sometimes, 2 often. */
  hobbies: number;
  /** Very rarely, the ultimate without being asked. */
  surpriseUltimate?: boolean;
  /** A bubble color for each thing it talks about, instead of all white. */
  bubbleColors?: boolean;
  personality: Personality;
  /** Water reminders at all; off, the pet is just a pet. */
  waterReminders: boolean;
  /** Whether the water plan has been set up. */
  planned: boolean;
  /** Daily goal in ml (the plan turns it into dailyGoal drinks of glassMl). */
  goalMl: number;
  accessories: Accessories;
  profile: Profile;
  /** The user's own reminders, besides water. */
  reminders: CustomReminder[];
  /** Beta testing: everything unlocked and a test lab. Never touches the stats. */
  testerMode?: boolean;
  /** Interface language: "pt" (default) or "en". */
  language: "pt" | "en";
  /** Global shortcut that confirms a drink, like "ctrl+alt+shift+d". */
  drinkShortcut: string;
  /** What the pet likes to talk about besides water (ids from lessons.ts). */
  topics?: string[];
  /** Lines the user asked the pet never to say again. */
  mutedLines?: string[];
}

/** Something else the pet reminds you of: stretching, eye breaks, meds... */
export interface CustomReminder {
  id: string;
  emoji: string;
  text: string;
  /** "every": every `minutes`; "daily": once a day, `minutes` after midnight. */
  kind: "every" | "daily";
  minutes: number;
  enabled: boolean;
}

/** Who the user is, as far as the pet and the dashboard care. */
export interface Profile {
  name: string;
  /** An emoji picked as avatar. */
  avatar: string;
  /** Body weight, for the suggested daily goal (0: not given). */
  weightKg: number;
}

/** What the pet wears: an accessory id per slot, empty for nothing. */
export interface Accessories {
  hat: string;
  face: string;
  neck: string;
  /** Capes, wings and backpacks. */
  back?: string;
  /** The cape is off (Wisp, Gloop as a person). */
  capeless?: boolean;
  /** Gloop wears its mask as a person. */
  masked?: boolean;
}

/** When things happened, in ms since the Unix epoch. */
export interface History {
  drinks: number[];
  reminders: number[];
  swallows: number[];
  snoozes: number[];
  pets: number[];
  throws: number[];
  spills: number[];
  chats: number[];
  tricks: number[];
  tasks: number[];
  /** Times the pet got hurt (shaken hard, slammed into things): it remembers. */
  hurts?: number[];
  /** Times the user comforted the pet. */
  comforts?: number[];
  /** Periods the computer was in use: [start, end]. */
  sessions: [number, number][];
  /** Time each pet has spent on the desktop with you, in ms, by character id. */
  petTime: Record<string, number>;
  /** The water plan over time, oldest first: [since (ms), daily goal, glass in ml]. The first one starts at 0. */
  plans?: [number, number, number][];
}

export interface ReminderStatus {
  mood: Mood;
  paused: boolean;
  /** When a timed pause ends; null while paused until resumed. */
  pausedUntil: number | null;
  /** When the next water reminder is due (ms since the epoch), while calm. */
  nextReminderAt?: number | null;
  holding: "paused" | "quiet hours" | "full screen" | "water reminders off" | null;
  /** Why the user's own reminders are on hold: they go on with the water ones off. */
  ownHolding: "paused" | "quiet hours" | "full screen" | null;
}

// --- Overlay ---------------------------------------------------------------

/**
 * Tells the core where the pet is. `hitbox` is the area that receives
 * mouse input (everything else stays click-through); `mouth` is where the
 * cursor goes when the pet swallows it. `extras` are other things to click,
 * away from the pet (a burger on the floor, the card in the corner).
 */
export function updatePetBounds(hitbox: Rect | null, mouth: Point | null, extras: Rect[]): Promise<void> {
  return invoke("update_pet_bounds", { hitbox, mouth, extras });
}

/** The cursor position relative to the overlay, in CSS pixels. */
export function cursorPosition(): Promise<Point> {
  return invoke("cursor_position");
}

/** The work area of every monitor, relative to the overlay. */
export function screenLayout(): Promise<Rect[]> {
  return invoke("screen_layout");
}

export function onScreensChanged(handler: () => void): Promise<UnlistenFn> {
  return listen("screens:changed", handler);
}

// --- Hydration -------------------------------------------------------------

export function currentMood(): Promise<Mood> {
  return invoke("current_mood");
}

/** What came of logging a glass. */
export interface DrinkResult {
  counted: boolean;
  /** Why it wasn't: the same click twice (a double click). */
  reason: "repeat" | null;
  /** Water logged today, this glass included. */
  todayMl: number;
}

/** From this much water in a day, the app and the pet warn about it... */
export const WARN_ML = 5_000;
/** ...and from this much, more firmly. Glasses are still logged. */
const STRONG_WARN_ML = 9_000;

/** Logs a glass (a second click within a few seconds is the same one). */
export function confirmDrink(): Promise<DrinkResult> {
  return invoke("confirm_drink");
}

/** How long after logging it a glass can be taken back (same as the core's). */
export const UNDO_WITHIN_MS = 10 * 60_000;

/** Takes back a glass logged by mistake. Resolves to whether there was one. */
export function undoDrink(): Promise<boolean> {
  return invoke("undo_drink");
}

/** Puts the water reminder off for the minutes picked in Reminders. */
export function postponeReminder(): Promise<void> {
  return invoke("postpone_reminder");
}

/** The window in front (where the user types), relative to the overlay. */
export function foregroundBounds(): Promise<{ x: number; y: number; width: number; height: number } | null> {
  return invoke("foreground_bounds");
}

/** What to tell the user about a glass they just logged. */
export function drinkMessage(result: DrinkResult): string {
  const litres = (result.todayMl / 1000).toLocaleString(L("en", "pt-BR"), { maximumFractionDigits: 1 });
  if (result.reason === "repeat") return tr("Already counted! One glass at a time 😉");
  if (result.todayMl > STRONG_WARN_ML)
    return L(
      `Logged. ${litres} L today is too much for one day: please stop for today and take care. 💙`,
      `Contei. ${litres} L hoje é demais para um dia: para por hoje e se cuida. 💙`,
    );
  if (result.todayMl > WARN_ML)
    return L(
      `Logged. That's ${litres} L today: that's a lot! Too much water at once can be harmful, so slow down.`,
      `Contei. Já são ${litres} L hoje: é bastante! Água demais de uma vez pode fazer mal, vai com calma.`,
    );
  return tr("Nice! Glass logged 💧");
}

export function remindMeNow(): Promise<void> {
  return invoke("remind_me_now");
}

export function onMoodChanged(handler: (mood: Mood) => void): Promise<UnlistenFn> {
  return listen<Mood>("mood:changed", (event) => handler(event.payload));
}

/** Fires when the user confirms they drank water (glass, tray or hotkey). */
export function onHydrationConfirmed(handler: () => void): Promise<UnlistenFn> {
  return listen("hydration:confirmed", handler);
}

/** Fires when the user calms the pet with the panic hotkey. */
export function onSnoozed(handler: () => void): Promise<UnlistenFn> {
  return listen("hydration:snoozed", handler);
}

export function onMischief(handler: (mischief: Mischief) => void): Promise<UnlistenFn> {
  return listen<Mischief>("mischief", (event) => handler(event.payload));
}

// --- Settings and stats ----------------------------------------------------

export function getSettings(): Promise<Settings> {
  return invoke("get_settings");
}

/** Saves the settings and returns them as saved (a pet you don't own is swapped back). */
export function saveSettings(settings: Settings): Promise<Settings> {
  return invoke("save_settings", { settings });
}

export function onSettingsChanged(handler: (settings: Settings) => void): Promise<UnlistenFn> {
  return listen<Settings>("settings:changed", (event) => handler(event.payload));
}

/** A picture of the user's own that a pet wears, as PNG data URLs. */
export interface PetImage {
  body: string;
  /** Only the pupils, lined up with the body. Empty: none. */
  pupils: string;
  /** Other drawings of the same pet, by pose name (see poses.ts). */
  poses?: Record<string, PosePicture>;
}

export interface PosePicture {
  image: string;
  /** Where the pet's feet are in the picture, from 0 to 1. */
  x: number;
  y: number;
  /** Its height next to the body's (1: the same). */
  height: number;
}

/** Pictures by character id. They never leave this computer. */
export function getPetImages(): Promise<Record<string, PetImage>> {
  return invoke("get_pet_images");
}

export function setPetImage(id: string, image: PetImage | null): Promise<void> {
  return invoke("set_pet_image", { id, image });
}

export function onPetImagesChanged(handler: () => void): Promise<UnlistenFn> {
  return listen("pet-images:changed", () => handler());
}

export function getHistory(): Promise<History> {
  return invoke("get_history");
}

/** Pauses reminders until resumed, or for `minutes`. */
export function pauseReminders(minutes: number | null = null): Promise<void> {
  return invoke("pause_reminders", { minutes });
}

export function resumeReminders(): Promise<void> {
  return invoke("pause_reminders", { minutes: 0 });
}

/** Things the pet counts for XP and trophies. */
export type PetEvent = "pet" | "throw" | "spill" | "chat" | "trick" | "task" | "hurt" | "comfort";

export function recordEvent(kind: PetEvent): Promise<void> {
  return invoke("record_event", { kind });
}

/** Registers a new drink shortcut and saves it; rejects if it is taken or invalid. */
export function setDrinkShortcut(shortcut: string): Promise<void> {
  return invoke("set_drink_shortcut", { shortcut });
}

/** The foreground app and how long the user has been idle. Never leaves the computer. */
export interface Activity {
  process: string;
  title: string;
  idleMs: number;
}

export function foregroundActivity(): Promise<Activity> {
  return invoke("foreground_activity");
}

/** Whether the user typed since the last call (0 or 1); the keys themselves are never read. */
export function keyPresses(): Promise<number> {
  return invoke("key_presses");
}

/** Pushes the cursor by (dx, dy) CSS pixels, for a pet's hobby. */
/** The user clicked the pet that has the cursor: it spits it out and waits a bit. */
export function letGo(): Promise<void> {
  return invoke("let_go");
}

/** Tester mode: jump straight to a mood, without recording anything. */
export function testMood(mood: Mood): Promise<void> {
  return invoke("test_mood", { mood });
}

export function pushCursor(dx: number, dy: number): Promise<void> {
  return invoke("push_cursor", { dx, dy });
}

/** The cursor faints: it falls to `floor` (CSS px), sliding `vx` px per ms, unless the user moves it. */
export function dropCursor(floor: number, vx: number): Promise<void> {
  return invoke("drop_cursor", { floor, vx });
}

/** One of the user's own reminders is on screen (true) or answered (false). */
export function taskReminder(showing: boolean): Promise<void> {
  return invoke("task_reminder", { showing });
}

/** How far the pet has gone over the user's own reminder left unanswered. */
export function onTaskMoodChanged(handler: (mood: Mood) => void): Promise<UnlistenFn> {
  return listen<Mood>("task-mood:changed", (event) => handler(event.payload));
}

export function reminderStatus(): Promise<ReminderStatus> {
  return invoke("reminder_status");
}

export function onStatusChanged(handler: (status: ReminderStatus) => void): Promise<UnlistenFn> {
  return listen<ReminderStatus>("status:changed", (event) => handler(event.payload));
}
export function onStatsChanged(handler: () => void): Promise<UnlistenFn> {
  return listen("stats:changed", handler);
}

export interface Update {
  version: string;
  notes: string | null;
}

/** A newer release found by the background check, if any. */
export function availableUpdate(): Promise<Update | null> {
  return invoke("available_update");
}

/** Installs the newest version, which closes the app. False if there's none; rejects with "download" or "blocked". */
export function installUpdate(onProgress: (percent: number) => void): Promise<boolean> {
  return invoke("install_update", { onProgress: new Channel<number>(onProgress) });
}

export function onUpdateAvailable(handler: (update: Update) => void): Promise<UnlistenFn> {
  return listen<Update>("update:available", (event) => handler(event.payload));
}

export function openSettings(): Promise<void> {
  return invoke("open_settings");
}

/** Closes Sippy for good, pet included, until it's opened again. */
export function quitApp(): Promise<void> {
  return invoke("quit_app");
}

// --- Drops and the pet shop ---------------------------------------------------

export interface Wallet {
  /** Drops to spend. */
  drops: number;
  /** Every drop ever earned. */
  earned: number;
  /** Pets the user owns, starters included. */
  pets: string[];
  /** What each locked pet costs. */
  prices: { id: string; price: number }[];
  /** Accessories bought with drops. */
  items: string[];
  /** What each accessory in the shop costs. */
  itemPrices: { id: string; price: number }[];
  /** Special pets, only available until `eventEndsMs`. */
  eventPets: string[];
  eventEndsMs: number;
  /** Rewards already paid out. */
  claimed: string[];
  /** What the best accessories cost in coins. */
  coinPrices: { id: string; price: number }[];
  /** What each locked pet costs in rare coins. */
  petCoinPrices: { id: string; price: number }[];
  bag: Bag;
}

/** Things to use later, and the chests that bring them. */
export interface Bag {
  ultimate: number;
  hobby: number;
  firework: number;
  coins: number;
  mostUltimates: number;
  /** Chests waiting to be opened, oldest first: "daily:<day>" or "weekly:<monday>". */
  chests: string[];
  /** How many were opened so far. */
  opened: number;
  /** Items found so far, by rarity. */
  found: Partial<Record<Rarity, number>>;
  /** An epic, and a legendary, come in this many chests at most. */
  epicWithin: number;
  legendaryWithin: number;
  daily: ChestOdds;
  weekly: ChestOdds;
}

export interface ChestOdds {
  fewest: number;
  most: number;
  /** Percentage of chests whose best item is of each rarity, common first. */
  best: number[];
  /** Percentage of chests with a special pet, while their event is on. */
  special: number;
}

/** Items the pet can use, from the bag or from its own menu. */
export type BagItem = "ultimate" | "hobby" | "firework";

export interface Found {
  kind: "drops" | "coin" | "accessory" | "pet" | BagItem;
  id: string | null;
  amount: number;
  rarity: Rarity;
}

/** Opens chests, all at once (10 at most). Rejects if none is there. In tester mode "test:daily" and "test:weekly" are just for show. */
export function openChests(ids: string[]): Promise<{ wallet: Wallet; found: Found[] }> {
  return invoke("open_chests", { ids });
}

/** Takes an item out of the bag, right before the pet uses it. False if there was none. */
export function useItem(item: BagItem): Promise<boolean> {
  return invoke("use_item", { item });
}

export interface PaidReward {
  id: string;
  drops: number;
  /** A pet unlocked by its mission. */
  pet: string | null;
  /** A chest that came along, waiting to be opened. */
  chest?: string | null;
}

export function getWallet(): Promise<Wallet> {
  return invoke("get_wallet");
}

/** Pays the rewards found in the history; only the new ones count. */
export function claimRewards(ids: string[]): Promise<{ wallet: Wallet; paid: PaidReward[] }> {
  return invoke("claim_rewards", { ids });
}

/** Buys a pet with drops. Rejects with "missing:<n>", "already-owned" or "not-for-sale". */
export function buyPet(id: string, coins = false): Promise<{ wallet: Wallet; simulated: boolean }> {
  return invoke("buy_pet", { id, coins });
}

/** Buys an accessory with drops, or with coins. Rejects like `buyPet`. */
export function buyItem(id: string, coins = false): Promise<{ wallet: Wallet; simulated: boolean }> {
  return invoke("buy_item", { id, coins });
}

/** Rewards the core just paid, whichever window claimed them. */
export function onRewardsPaid(handler: (paid: PaidReward[]) => void): Promise<UnlistenFn> {
  return listen<PaidReward[]>("rewards:paid", (event) => handler(event.payload));
}

export function onWalletChanged(handler: (wallet: Wallet) => void): Promise<UnlistenFn> {
  return listen<Wallet>("wallet:changed", (event) => handler(event.payload));
}

// --- Accounts and cloud backup --------------------------------------------------

export interface Account {
  signedIn: boolean;
  email: string;
  name: string;
  /** When this computer last backed up, in ms since the epoch (0: never). */
  lastSync: number;
  syncing: boolean;
  /** Why the last backup failed, in English (translate with `tr`). */
  error: string | null;
}

export function accountStatus(): Promise<Account> {
  return invoke("account_status");
}

/** Creates an account and backs up right away. Rejects with a message for the user. */
export function signUp(email: string, password: string, name: string): Promise<Account> {
  return invoke("sign_up", { email, password, name });
}

/** Signs in and merges the account's progress with this computer's. */
export function signIn(email: string, password: string): Promise<Account> {
  return invoke("sign_in", { email, password });
}

export function signOut(): Promise<Account> {
  return invoke("sign_out");
}

export function syncNow(): Promise<Account> {
  return invoke("sync_now");
}

/** Emails a code to reset a forgotten password. */
export function sendResetCode(email: string): Promise<void> {
  return invoke("send_reset_code", { email });
}

export function resetPassword(email: string, code: string, password: string): Promise<void> {
  return invoke("reset_password", { email, code, password });
}

/** Deletes the account and its cloud backup; this computer keeps its progress. */
export function deleteAccount(): Promise<Account> {
  return invoke("delete_account");
}

/** Saves a copy of everything in the Downloads folder. Resolves to the file's name. */
export function exportBackup(): Promise<string> {
  return invoke("export_backup");
}

/** Merges a backup file into this computer's progress: nothing here is lost. */
export function importBackup(text: string): Promise<void> {
  return invoke("import_backup", { text });
}

export function onAccountChanged(handler: (account: Account) => void): Promise<UnlistenFn> {
  return listen<Account>("account:changed", (event) => handler(event.payload));
}
