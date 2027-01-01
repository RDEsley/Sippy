import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { CustomReminder } from "../shared/bridge";
import { startReminders } from "./reminders";

const MINUTE = 60_000;
const every = (id: string, minutes: number): CustomReminder => ({
  id,
  emoji: "⏰",
  text: id,
  kind: "every",
  minutes,
  enabled: true,
});
const daily = (id: string, hour: number, minute = 0): CustomReminder => ({
  ...every(id, hour * 60 + minute),
  kind: "daily",
});

let store: Map<string, string>;

/** The app running with a pet that holds one reminder at a time. */
function run(list: CustomReminder[]) {
  const app = {
    list,
    ready: true,
    held: null as { reminder: CustomReminder; onDone: () => void; onSnooze: () => void } | null,
    shown: [] as string[],
    refresh: () => {},
    done: () => answer("onDone"),
    snooze: () => answer("onSnooze"),
  };
  const answer = (how: "onDone" | "onSnooze"): void => {
    const held = app.held!;
    app.held = null;
    held[how]();
  };
  app.refresh = startReminders(() => app.list, {
    remind: (reminder, onDone, onSnooze) => {
      app.held = { reminder, onDone, onSnooze };
      app.shown.push(reminder.text);
      return true;
    },
    held: () => app.held?.reminder.id ?? null,
    drop: () => (app.held = null),
    pending: () => {},
    done: () => {},
    canRemind: async () => app.ready,
  });
  return app;
}

const wait = (minutes: number): Promise<unknown> => vi.advanceTimersByTimeAsync(minutes * MINUTE);
/** Closes the app: its timers stop, what it saved stays. */
const close = (): void => {
  const now = Date.now();
  vi.clearAllTimers(); // Turns the clock back too.
  vi.setSystemTime(now);
};
const at = (day: number, hour: number, minute = 0): void => void vi.setSystemTime(new Date(2027, 0, day, hour, minute));

beforeEach(() => {
  vi.useFakeTimers();
  at(4, 8);
  store = new Map();
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => void store.set(key, value),
    removeItem: (key: string) => void store.delete(key),
  });
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("reminders due at the same time", () => {
  it("come one after the other, and none is lost", async () => {
    const app = run([daily("a", 9), daily("b", 9), every("c", 60)]);
    await wait(61);
    expect(app.shown).toEqual(["a"]);
    app.done();
    await wait(0.1);
    expect(app.shown).toEqual(["a", "b"]);
    app.done();
    await wait(0.1);
    expect(app.shown).toEqual(["a", "b", "c"]);
  });

  it("go by who waited longest, so a frequent one doesn't starve the rest", async () => {
    const app = run([every("often", 5), every("rare", 7)]);
    await wait(13);
    expect(app.shown).toEqual(["often"]);
    app.done();
    await wait(6);
    expect(app.shown).toEqual(["often", "rare"]);
  });

  it("wait for the water one and then come", async () => {
    const app = run([daily("a", 9), daily("b", 9)]);
    app.ready = false;
    await wait(90);
    expect(app.shown).toEqual([]);
    app.ready = true;
    await wait(1);
    expect(app.shown).toEqual(["a"]);
  });

  it("don't stop a new one's clock while another is on screen", async () => {
    const app = run([every("a", 10)]);
    await wait(11);
    app.list = [...app.list, every("b", 30)];
    app.refresh();
    await wait(31);
    app.done();
    await wait(0.1);
    expect(app.shown).toEqual(["a", "b"]);
  });
});

describe("after a restart", () => {
  it("the one on screen comes back, and the others keep their time", async () => {
    let app = run([every("a", 10), every("b", 60)]);
    await wait(20);
    for (let i = 0; i < 2; i++) {
      close();
      app = run(app.list);
      await wait(1);
      expect(app.shown).toEqual(["a"]);
    }
    app.done();
    app.list = [app.list[1]];
    await wait(39);
    expect(app.shown).toEqual(["a", "b"]);
  });

  it("a snoozed daily one keeps its ten minutes", async () => {
    let app = run([daily("a", 9)]);
    await wait(61);
    app.snooze();
    close();
    app = run(app.list);
    await wait(8);
    expect(app.shown).toEqual([]);
    await wait(3);
    expect(app.shown).toEqual(["a"]);
  });

  it("yesterday's leftovers don't come first thing in the morning", async () => {
    const app = run([daily("a", 22)]);
    await wait(60);
    expect(app.shown).toEqual([]);
  });
});

describe("daily reminders", () => {
  it("survive midnight when snoozed", async () => {
    at(4, 23, 50);
    const app = run([daily("a", 23, 55)]);
    await wait(6);
    app.snooze();
    await wait(11);
    expect(app.shown).toEqual(["a", "a"]);
  });

  it("still come tonight when last night's was answered this morning", async () => {
    at(4, 21, 50);
    const app = run([daily("a", 22)]);
    await wait(11);
    at(5, 8);
    app.done();
    await wait(13 * 60);
    expect(app.shown).toEqual(["a"]);
    await wait(61);
    expect(app.shown).toEqual(["a", "a"]);
  });

  it("added after their hour start the next day", async () => {
    at(4, 15);
    const app = run([]);
    await wait(1);
    app.list = [daily("a", 9)];
    app.refresh();
    await wait(60);
    expect(app.shown).toEqual([]);
    await wait(17 * 60);
    expect(app.shown).toEqual(["a"]);
  });
});

it("one turned off leaves the screen, and starts over when it's back on", async () => {
  const app = run([every("a", 10)]);
  await wait(11);
  app.list = [{ ...app.list[0], enabled: false }];
  app.refresh();
  await wait(0.1);
  expect(app.held).toBeNull();
  await wait(60);
  app.list = [every("a", 10)];
  app.refresh();
  await wait(9);
  expect(app.shown).toEqual(["a"]);
  await wait(2);
  expect(app.shown).toEqual(["a", "a"]);
});

it("an edited one is asked again with its new words", async () => {
  const app = run([every("a", 10)]);
  await wait(11);
  app.list = [{ ...app.list[0], text: "new words" }];
  app.refresh();
  await wait(0.1);
  expect(app.shown).toEqual(["a", "new words"]);
});
