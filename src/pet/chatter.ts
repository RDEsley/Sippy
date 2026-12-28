/**
 * What a pet talks about out of the blue. Subjects are dealt from a shuffled
 * deck instead of rolled one by one, so every kind of line really comes up:
 * with plain dice, a whole day could go by without a single lesson.
 */

export type Subject = "lesson" | "own" | "feeling" | "quest" | "question";

/**
 * One round: mostly things worth hearing, a few questions to answer, and only
 * once something about the pet itself.
 */
export const DECK: readonly Subject[] = [
  ...Array<Subject>(11).fill("lesson"),
  "question",
  "question",
  "question",
  "quest",
  "quest",
  "feeling",
  "own",
];

export class SubjectDeck {
  private cards: Subject[] = [];
  private last: Subject | null = null;

  constructor(private readonly random: () => number = Math.random) {}

  next(): Subject {
    if (this.cards.length === 0) this.cards = this.shuffled();
    // Not the same subject twice in a row, when there's another one left.
    const index = this.cards.findIndex((card) => card !== this.last);
    const [card] = this.cards.splice(Math.max(0, index), 1);
    this.last = card;
    return card;
  }

  private shuffled(): Subject[] {
    const cards = [...DECK];
    for (let i = cards.length - 1; i > 0; i--) {
      const j = Math.floor(this.random() * (i + 1));
      [cards[i], cards[j]] = [cards[j], cards[i]];
    }
    return cards;
  }
}

/** Remembers the last few reactions, to not repeat them. */
export class Recent {
  private items: string[] = [];

  constructor(private readonly size: number) {}

  add(item: string): void {
    this.items = [...this.items.filter((other) => other !== item), item].slice(-this.size);
  }

  /** Whether every one of these was said lately. */
  saidAll(items: readonly string[]): boolean {
    return items.every((item) => this.items.includes(item));
  }

  /** The ones not said lately. If every one was, the half said longest ago. */
  due(items: readonly string[]): readonly string[] {
    const left = items.filter((item) => !this.items.includes(item));
    if (left.length > 0) return left;
    const oldest = [...items].sort((a, b) => this.items.indexOf(a) - this.items.indexOf(b));
    return oldest.slice(0, Math.ceil(items.length / 2));
  }
}
