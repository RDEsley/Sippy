import { Ticker } from "pixi.js";
import { describe, expect, it } from "vitest";

import { Pace, setFrameRate } from "./pace";

/** Runs `seconds` of frames that each take `ms`. */
function run(pace: Pace, seconds: number, ms: number, wanted = 60): void {
  for (let t = 0; t < seconds * 1000; t += ms) pace.frame(ms, pace.fps(wanted));
}

describe("the overlay's pace", () => {
  it("draws everything while the computer keeps up", () => {
    const pace = new Pace(8);
    run(pace, 30, 1000 / 60);
    expect(pace.ease).toBe(0);
    expect(pace.fps(60)).toBe(60);
    expect(pace.resolution(1.5)).toBe(1.5);
  });

  it("eases off a step at a time when frames come late", () => {
    const pace = new Pace(8);
    run(pace, 4, 33);
    expect(pace.ease).toBe(1);
    expect(pace.fps(60)).toBe(30);
    run(pace, 10, 33);
    expect(pace.ease).toBe(1);
    run(pace, 4, 90);
    expect(pace.ease).toBe(2);
    expect(pace.resolution(1.5)).toBe(1);
    expect(pace.resolution(1)).toBe(0.75);
  });

  it("tries the full pace again later, less often each time it fails", () => {
    const pace = new Pace(8);
    run(pace, 4, 33);
    run(pace, 100, 33);
    expect(pace.ease).toBe(1);
    run(pace, 25, 33);
    run(pace, 4, 33);
    expect(pace.ease).toBe(1);
    run(pace, 200, 33);
    expect(pace.ease).toBe(1);
  });

  it("knows a 75 Hz screen isn't a slow computer", () => {
    const pace = new Pace(8);
    for (let i = 0; i < 4000; i += 1) pace.frame(i % 4 === 0 ? 26.7 : 13.3, 60);
    expect(pace.ease).toBe(0);
  });

  it("starts light with few cores, and stays that way", () => {
    const pace = new Pace(4);
    expect(pace.ease).toBe(1);
    run(pace, 600, 1000 / 30);
    expect(pace.ease).toBe(1);
  });

  it("doesn't take sleep, a hidden window or a resting pet for slowness", () => {
    const pace = new Pace(8);
    for (let i = 0; i < 50; i += 1) pace.frame(60_000, 60);
    for (let i = 0; i < 200; i += 1) pace.frame(250, 4);
    expect(pace.ease).toBe(0);
  });
});

describe("the ticker's frame rate", () => {
  it("counts a slow frame as 100 ms again once the pet is back", () => {
    const ticker = new Ticker();
    const rates = [60, 4, 60, 15, 4, 24].map((fps) => {
      setFrameRate(ticker, fps);
      return [ticker.maxFPS, Math.round(ticker.minFPS)];
    });
    expect(rates).toEqual([
      [60, 10],
      [4, 4],
      [60, 10],
      [15, 10],
      [4, 4],
      [24, 10],
    ]);
  });
});
