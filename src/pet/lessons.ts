/**
 * Things the pet likes to teach, by topic: curious facts, true stories,
 * verses, a bit of school. Each one is a tiny story that stands on its own:
 * it says who, what and why, and never assumes you know the subject. Morals
 * belong to "Life lessons"; the other topics stick to their own thing. None
 * of them is about drinking water: that's what reminders are for.
 *
 * The user picks the topics in Behavior; light ones and science are on by
 * default, the rest are opt-in (not everyone wants faith, relationships or math
 * out of the blue).
 *
 * The lines live in topics/, each with its Portuguese.
 */
import { TOPIC_LINES } from "./topics";

export interface Topic {
  id: string;
  icon: string;
  name: string;
  description: string;
  /** The light color of the bubble when it's talking about this. */
  color: number;
  /** On for new users. */
  byDefault: boolean;
}

export const TOPICS: readonly Topic[] = [
  {
    id: "animals",
    icon: "🐾",
    name: "Animals",
    description: "Curious facts about animals",
    color: 0xffe1c4,
    byDefault: true,
  },
  {
    id: "world",
    icon: "🌍",
    name: "The world",
    description: "Places, peoples and oddities of our planet",
    color: 0xd3eeff,
    byDefault: true,
  },
  {
    id: "life",
    icon: "🌱",
    name: "Life lessons",
    description: "Small lessons worth keeping for life",
    color: 0xd6f5dc,
    byDefault: true,
  },
  {
    id: "inspiration",
    icon: "✨",
    name: "Inspiration",
    description: "Encouragement to keep going",
    color: 0xfff3a8,
    byDefault: true,
  },
  {
    id: "deep",
    icon: "🌌",
    name: "Deep thoughts",
    description: "Quiet thoughts about time, people and meaning",
    color: 0xe5dcff,
    byDefault: true,
  },
  {
    id: "relationships",
    icon: "💞",
    name: "Relationships",
    description: "Friendship, love, family and listening",
    color: 0xffd9ea,
    byDefault: false,
  },
  {
    id: "faith",
    icon: "📖",
    name: "Bible verses",
    description: "Proverbs for everyday life and verses of hope",
    color: 0xdbe2ff,
    byDefault: false,
  },
  {
    id: "math",
    icon: "➗",
    name: "Math",
    description: "Numbers, tricks and beautiful patterns",
    color: 0xcdf5ee,
    byDefault: false,
  },
  {
    id: "science",
    icon: "🔬",
    name: "Science",
    description: "Physics, chemistry, space and the body",
    color: 0xe6f7bd,
    byDefault: true,
  },
  {
    id: "humanities",
    icon: "🏛️",
    name: "Humanities",
    description: "Philosophy, language, art and society",
    color: 0xffd8d0,
    byDefault: false,
  },
  {
    id: "history",
    icon: "⚔️",
    name: "History and wars",
    description: "Moments from the past and what they teach",
    color: 0xf0dfc0,
    byDefault: false,
  },
];

export const DEFAULT_TOPICS: readonly string[] = TOPICS.filter((topic) => topic.byDefault).map((topic) => topic.id);

export const LESSONS: Record<string, readonly string[]> = Object.fromEntries(
  Object.entries(TOPIC_LINES).map(([id, lines]) => [id, lines.map(([en]) => en)]),
);

/** The topic a lesson belongs to. */
export function topicOf(lesson: string): Topic | undefined {
  const id = Object.keys(LESSONS).find((key) => LESSONS[key].includes(lesson));
  return TOPICS.find((topic) => topic.id === id);
}
