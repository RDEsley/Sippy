/**
 * Things that take turns: each list (a topic, a pet's own lines, the
 * questions, its hobbies) is gone through in its own order, and nothing comes
 * back until everything else in it has had its turn. It's kept on disk, so
 * closing the app doesn't start the round over.
 */

const KEY = "pdsw.said";

type Store = Pick<Storage, "getItem" | "setItem">;

/** A short, stable name for a line (FNV-1a), to keep the save small. */
function hash(text: string): string {
  let value = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) value = Math.imul(value ^ text.charCodeAt(i), 0x01000193);
  return (value >>> 0).toString(36);
}

export class Cycle {
  /** For each list, what has had its turn this round, oldest first. */
  private readonly said: Record<string, string[]>;

  constructor(private readonly store: Store | undefined = globalThis.localStorage) {
    this.said = this.load();
  }

  /**
   * The next of these that hasn't had its turn, in the order they're given.
   * Once all of them have, they start over (and only them: a list may be
   * asked for a part of itself, like the lines for this time of day).
   */
  next<T>(list: string, items: readonly T[], name: (item: T) => string): T | undefined {
    if (items.length === 0) return undefined;
    const keys = items.map((item) => hash(name(item)));
    let history = this.said[list] ?? [];
    const done = new Set(history);
    let index = keys.findIndex((key) => !done.has(key));
    if (index < 0) {
      const last = history[history.length - 1];
      const pool = new Set(keys);
      history = history.filter((key) => !pool.has(key));
      // A new round doesn't open with what closed the last one.
      index = Math.max(
        0,
        keys.findIndex((key) => key !== last),
      );
    }
    this.said[list] = [...history.filter((key) => key !== keys[index]), keys[index]];
    this.save();
    return items[index];
  }

  private load(): Record<string, string[]> {
    try {
      const saved: unknown = JSON.parse(this.store?.getItem(KEY) ?? "{}");
      if (!saved || typeof saved !== "object" || Array.isArray(saved)) return {};
      return Object.fromEntries(
        Object.entries(saved).filter(
          (entry): entry is [string, string[]] =>
            Array.isArray(entry[1]) && entry[1].every((key) => typeof key === "string"),
        ),
      );
    } catch {
      return {};
    }
  }

  private save(): void {
    try {
      this.store?.setItem(KEY, JSON.stringify(this.said));
    } catch {
      // No room or no storage: it just starts over next time.
    }
  }
}
