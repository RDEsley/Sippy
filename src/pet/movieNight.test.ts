import { describe, expect, it } from "vitest";

import { isWatching } from "./movieNight";

describe("noticing a movie", () => {
  it("knows video players, whatever they're playing", () => {
    expect(isWatching("vlc.exe", "holiday.mp4")).toBe(true);
    expect(isWatching("Netflix.exe", "Netflix")).toBe(true);
  });

  it("knows videos in a browser by the title of the tab", () => {
    expect(isWatching("chrome.exe", "How to fold a crane - YouTube - Google Chrome")).toBe(true);
    expect(isWatching("firefox.exe", "Netflix — Mozilla Firefox")).toBe(true);
  });

  it("leaves everything else alone", () => {
    expect(isWatching("chrome.exe", "Inbox - Gmail - Google Chrome")).toBe(false);
    expect(isWatching("chrome.exe", "YouTube - Google Chrome")).toBe(false);
    expect(isWatching("code.exe", "youtube.ts - YouTube clone")).toBe(false);
  });
});
