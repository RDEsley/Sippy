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

/** How the pet feels about your hydration, from fine to furious. */
export type Mood = "calm" | "reminding" | "annoyed" | "angry" | "chaos";

/**
 * Tells the core where the pet is. `hitbox` is the area that receives
 * mouse input (everything else stays click-through); `body` is where the
 * pet pulls the cursor when it grabs it.
 */
export function updatePetBounds(hitbox: Rect | null, body: Rect | null): Promise<void> {
  return invoke("update_pet_bounds", { hitbox, body });
}

/** The cursor position relative to the overlay, in CSS pixels. */
export function cursorPosition(): Promise<Point> {
  return invoke("cursor_position");
}

export function currentMood(): Promise<Mood> {
  return invoke("current_mood");
}

export function confirmDrink(): Promise<void> {
  return invoke("confirm_drink");
}

export function onMoodChanged(handler: (mood: Mood) => void): Promise<UnlistenFn> {
  return listen<Mood>("mood:changed", (event) => handler(event.payload));
}

/** Fires when the user confirms they drank water (glass or tray menu). */
export function onHydrationConfirmed(handler: () => void): Promise<UnlistenFn> {
  return listen("hydration:confirmed", handler);
}

/** Fires when the user calms the pet with the panic hotkey. */
export function onSnoozed(handler: () => void): Promise<UnlistenFn> {
  return listen("hydration:snoozed", handler);
}
