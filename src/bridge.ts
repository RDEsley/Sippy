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

/**
 * Tells the core which part of the overlay should receive mouse input.
 * Everything outside `rect` stays click-through; `null` makes the whole
 * overlay click-through.
 */
export function updateHitbox(rect: Rect | null): Promise<void> {
  return invoke("update_hitbox", { rect });
}

/** Fires when the user confirms they drank water (from the tray menu). */
export function onHydrationConfirmed(handler: () => void): Promise<UnlistenFn> {
  return listen("hydration:confirmed", handler);
}
