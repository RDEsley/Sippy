/**
 * Reminders ask for water; free talk doesn't. What a pet says out of the blue
 * is there to teach, to make you laugh or to make you think.
 */
import { describe, expect, it } from "vitest";

import { PT } from "../shared/pt";
import { CHARACTERS } from "./characters";
import { CATEGORIES, IDLE_LINES, QUESTIONS, timeLines } from "./dialogue";
import { LESSONS } from "./lessons";
import { PERSONAS } from "./personas";
import { VOICES } from "./voices";

const NAG =
  /\b(hydrat\w*|thirst\w*|sips?|drink (some |more |your )?water|glass(es)? of water|water (bottle|first|time|close|too)|and (a glass|water))\b/i;
/** Verses are quoted as they are. */
const lessons = Object.entries(LESSONS).filter(([topic]) => topic !== "faith");

describe("free talk", () => {
  it("never turns into a water reminder", () => {
    const times: string[] = [];
    for (let day = 0; day < 7; day++) {
      for (let hour = 0; hour < 24; hour++) times.push(...timeLines(new Date(2026, 0, 4 + day, hour)));
    }
    const personas = Object.values(PERSONAS);
    const questions = [...QUESTIONS, ...personas.flatMap((persona) => persona.questions)];
    const lines = [
      ...lessons.flatMap(([, texts]) => texts),
      ...IDLE_LINES,
      ...times,
      ...CATEGORIES.flatMap((c) => [...c.lines, ...(c.titles ?? []).flatMap((t) => t.lines)]),
      ...CHARACTERS.flatMap((c) => c.lines.idle),
      ...Object.values(VOICES).flatMap((voice) => voice.idle ?? []),
      ...personas.flatMap((persona) => [...persona.idle, ...Object.values(persona.apps).flat()]),
      ...questions.flatMap((q) => [
        q.text,
        ...q.choices.map((c) => (typeof c.reply === "string" ? c.reply : c.reply())),
      ]),
    ];
    expect(lines.filter((line) => NAG.test(line))).toEqual([]);
  });

  it("tells a little story in each lesson, short enough to read in a bubble", () => {
    for (const [topic, texts] of lessons) {
      expect(new Set(texts).size, topic).toBe(texts.length);
      for (const text of texts) {
        for (const version of [text, PT[text]]) {
          expect(version.length, version).toBeGreaterThan(110);
          expect(version.length, version).toBeLessThanOrEqual(280);
        }
      }
    }
  });
});
