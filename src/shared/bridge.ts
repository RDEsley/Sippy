/**
 * Typed wrappers around the commands and events exposed by the Rust core,
 * so the rest of the UI never deals with raw command or event names.
 */
import { invoke } from "@tauri-apps/api/core";
import { listen, type UnlistenFn } from "@tauri-apps/api/event";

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
export type Mood = "calm" | "reminding" | "pouting" | "mischievous" | "hungry";

export const MOODS: readonly Mood[] = ["calm", "reminding", "pouting", "mischievous", "hungry"];

/** What the pet is doing to the cursor, announced by the core. */
export type Mischief =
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
  speechBubbles: boolean;
  hideInFullScreen: boolean;
  quietHours: boolean;
  /** Minutes since midnight. */
  quietStart: number;
  quietEnd: number;
  glassMl: number;
}

/** When things happened, in ms since the Unix epoch. */
export interface History {
  drinks: number[];
  reminders: number[];
  swallows: number[];
  snoozes: number[];
  /** Periods the computer was in use: [start, end]. */
  sessions: [number, number][];
}

export interface ReminderStatus {
  mood: Mood;
  pausedUntil: number | null;
  holding: "paused" | "quiet hours" | "full screen" | null;
}

// --- Overlay ---------------------------------------------------------------

/**
 * Tells the core where the pet is. `hitbox` is the area that receives
 * mouse input (everything else stays click-through); `mouth` is where the
 * cursor goes when the pet swallows it.
 */
export function updatePetBounds(hitbox: Rect | null, mouth: Point | null): Promise<void> {
  return invoke("update_pet_bounds", { hitbox, mouth });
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

export function confirmDrink(): Promise<void> {
  return invoke("confirm_drink");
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

export function saveSettings(settings: Settings): Promise<void> {
  return invoke("save_settings", { settings });
}

export function onSettingsChanged(handler: (settings: Settings) => void): Promise<UnlistenFn> {
  return listen<Settings>("settings:changed", (event) => handler(event.payload));
}

export function getHistory(): Promise<History> {
  return invoke("get_history");
}

/** Pauses reminders for a while; 0 resumes them. */
export function pauseReminders(minutes: number): Promise<void> {
  return invoke("pause_reminders", { minutes });
}

export function reminderStatus(): Promise<ReminderStatus> {
  return invoke("reminder_status");
}

export function onStatusChanged(handler: () => void): Promise<UnlistenFn> {
  return listen("status:changed", handler);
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

export function onUpdateAvailable(handler: (update: Update) => void): Promise<UnlistenFn> {
  return listen<Update>("update:available", (event) => handler(event.payload));
}

export function openSettings(): Promise<void> {
  return invoke("open_settings");
}

export function quitApp(): Promise<void> {
  return invoke("quit_app");
}
