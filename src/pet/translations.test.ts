/// <reference types="vite/client" />
/**
 * Every line a pet can say is written in English and translated through
 * the dictionary in pt.ts. This catches lines that were added without a
 * Portuguese version (they would show up in English for everyone).
 */
import { describe, expect, it } from "vitest";

import { PT } from "../shared/pt";
import { PET_UNLOCKS } from "../shared/petLevel";
import { ACCESSORIES } from "./accessories";
import { HIT_WORDS } from "./ammo";
import { CHARACTERS } from "./characters";
import { CATEGORIES, IDLE_LINES, QUESTIONS, timeLines, DOING_FINE, TALK_OPENERS } from "./dialogue";
import { MOOD_STYLES, TASK_LET_GO, TASK_NAGS } from "./moods";
import azulSource from "./azulPlay.ts?raw";
import eventSource from "./eventPlay.ts?raw";
import kabooSource from "./kabooMagic.ts?raw";
import lumiSource from "./lumiMagic.ts?raw";
import attacksSource from "./lumiAttacks.ts?raw";
import playSource from "./lumiPlay.ts?raw";
import wardsSource from "./lumiWards.ts?raw";
import whaleSource from "./starWhale.ts?raw";
import hobbiesSource from "./hobbies.ts?raw";
import { PERSONAS } from "./personas";
import { CRASH_LINES } from "./crashes";
import { CUDDLE_LINES } from "./cuddle";
import { REACTIONS } from "./reactions";
import { VOICES } from "./voices";
import { DONE_REPLIES, LINES, MUTED_REPLIES, SNOOZE_REPLIES, STONE_HITS } from "./Pet";
import { BOND_LINES, MOMENT_LINES } from "./feelings";
import { LESSONS, TOPICS } from "./lessons";
import { AWAY_DEEDS } from "./welcome";
import { FINALES } from "./finale";
import { fidgetNames } from "./fidgets";
import { actionsFor, LAB_FACES } from "./labActions";
import { formHobbies, MOVES } from "./moves";
import { offerQuestion } from "./ultimateOffer";
import pastimesSource from "./pastimes.ts?raw";
import burgSource from "./burgPlay.ts?raw";
import grudgeSource from "./burgGrudge.ts?raw";
import bunnySource from "./bunnyPlay.ts?raw";
import knightSource from "./knightPlay.ts?raw";
import xaksSource from "./xaksPlay.ts?raw";
import willSource from "./xaksWill.ts?raw";
import companionSource from "./companion.ts?raw";
import slimeSource from "./slimeLife.ts?raw";
import { SHIFT_LINES } from "./shapeshift";
import specialsSource from "./specials.ts?raw";
import { SIT_LINES, STAND_LINES, THRONE_LINES } from "./sitting";
import { MOVIE_BYE, MOVIE_COMMENTS, MOVIE_HELLO, MOVIE_OWN } from "./movieNight";
import { NAP_END, NAP_PET, NAP_START, NAP_WAKE } from "./napping";
import { REFUSED } from "./ultimateOffer";
import { PASSIVES } from "../shared/passives";
import { achievements, TROPHY_RATES } from "../shared/progress";
import treatsSource from "./treats.ts?raw";
import ultimatesSource from "./ultimates.ts?raw";
import transitionsSource from "./transitions.ts?raw";

const normalize = (text: string): string => text.replace(/\s+/g, " ").trim();
const translated = (text: string): boolean => PT[text] !== undefined || PT[normalize(text)] !== undefined;
/** Lines without words (emoji, "...") read the same in both languages. */
const hasWords = (text: string): boolean => /[a-z]{2}/i.test(text);

function missing(texts: Iterable<string>): string[] {
  return [...new Set(texts)].filter((text) => hasWords(text) && !translated(text));
}

describe("Portuguese translations", () => {
  it("cover every character's texts", () => {
    const texts = CHARACTERS.flatMap((c) => [
      c.tagline,
      ...c.lines.poke,
      ...c.lines.idle,
      ...(c.form?.lines ? [...c.form.lines.poke, ...c.form.lines.idle] : []),
    ]);
    texts.push(...Object.values(SHIFT_LINES).flat(), ...Object.values(SIT_LINES), ...STAND_LINES, ...THRONE_LINES);
    texts.push(...MOVIE_HELLO, ...MOVIE_BYE, ...MOVIE_COMMENTS, ...Object.values(MOVIE_OWN).flat());
    texts.push(...Object.values(REFUSED));
    expect(missing(texts)).toEqual([]);
  });

  it("cover the pet's own lines, moods and menus", () => {
    const pet = Object.values(LINES).flatMap((value) =>
      typeof value === "string" ? [value] : Array.isArray(value) ? value : Object.values(value).flat(),
    );
    const moods = [
      ...Object.values(MOOD_STYLES).flatMap((style) => style.lines),
      ...Object.values(TASK_NAGS).flat(),
      ...TASK_LET_GO,
      ...STONE_HITS,
      ...HIT_WORDS,
      ...DONE_REPLIES,
      ...SNOOZE_REPLIES,
      ...NAP_START,
      ...NAP_WAKE,
      ...NAP_END,
      ...NAP_PET,
      "Your reminder first! ⏰",
    ];
    const menu = [
      "Talk",
      "Work with me",
      "Stop working",
      "Drink water",
      "How are you?",
      "Teach me something",
      "Ask me something",
      "Grand finale",
      "Settings",
      "Use an Ultimate",
      "Do a hobby",
      "Light a firework",
      "Stop watching",
      "One thing at a time! Ask me again in a second.",
      "Cuddle",
      ...TALK_OPENERS,
      ...DOING_FINE,
      ...CUDDLE_LINES,
    ];
    const unlocks = PET_UNLOCKS.flatMap((unlock) => [unlock.name, unlock.description]);
    expect(missing([...pet, ...moods, ...menu, ...unlocks])).toEqual([]);
  });

  it("cover every pet's hobbies and ultimate", () => {
    const moves = Object.entries(MOVES).flatMap(([id, { hobbies, subHobbies, ultimate }]) => [
      ...hobbies,
      ...(subHobbies ?? []),
      ...(formHobbies(id) ?? []),
      ultimate,
    ]);
    expect(missing(moves.flatMap(({ name, description }) => [name, description]))).toEqual([]);
  });

  it("cover every pet's passive, and every trophy, each with its rate", () => {
    for (const { id } of CHARACTERS) expect(PASSIVES[id], id).toBeDefined();
    expect(missing(Object.values(PASSIVES).flatMap(({ name, description }) => [name, description]))).toEqual([]);
    const empty = {
      drinks: [],
      reminders: [],
      swallows: [],
      snoozes: [],
      pets: [],
      throws: [],
      spills: [],
      chats: [],
      tricks: [],
      tasks: [],
      sessions: [],
      petTime: {},
    };
    const trophies = achievements(empty, 8);
    expect(missing(trophies.flatMap(({ name, description }) => [name, description]))).toEqual([]);
    expect(trophies.map(({ id }) => id).sort()).toEqual(Object.keys(TROPHY_RATES).sort());
  });

  it("cover every pet's grand finale, each with a message of its own", () => {
    for (const { id } of CHARACTERS) expect(FINALES[id], id).toBeDefined();
    const finales = Object.values(FINALES);
    expect(missing(finales.flatMap((finale) => [finale.opening, finale.message]))).toEqual([]);
    expect(new Set(finales.map((finale) => finale.message)).size).toBe(finales.length);
  });

  it("cover questions, chatter and app comments", () => {
    const questions = [...QUESTIONS, ...CHARACTERS.map(({ id }) => offerQuestion(id))].flatMap((q) => [
      q.text,
      ...q.choices.flatMap((choice) => [choice.label, ...(typeof choice.reply === "string" ? [choice.reply] : [])]),
    ]);
    const times: string[] = [];
    for (let day = 0; day < 7; day++) {
      for (let hour = 0; hour < 24; hour++) times.push(...timeLines(new Date(2026, 0, 4 + day, hour)));
    }
    const apps = CATEGORIES.flatMap((c) => [...c.lines, ...(c.titles ?? []).flatMap((t) => t.lines)]);
    expect(missing([...questions, ...IDLE_LINES, ...times, ...apps])).toEqual([]);
  });

  it("cover Lumi and Kaboo's own voice", () => {
    const texts = Object.values(PERSONAS).flatMap((persona) => {
      const times: string[] = [];
      for (let hour = 0; hour < 24; hour++) times.push(...persona.times(new Date(2026, 0, 5, hour)));
      return [
        ...Object.values(persona.lines).flat(),
        ...Object.values(persona.moods).flat(),
        ...Object.values(persona.apps).flat(),
        ...persona.idle,
        ...times,
        ...Object.values(persona.brake ?? {}).flat(),
        ...persona.questions.flatMap((q) => [
          q.text,
          ...q.choices.flatMap((choice) => [choice.label, ...(typeof choice.reply === "string" ? [choice.reply] : [])]),
        ]),
      ];
    });
    expect(missing(texts)).toEqual([]);
  });

  it("cover every pet's own voice and crashes", () => {
    const voices = Object.values(VOICES).flatMap((voice) => [
      ...(voice.poke ?? []),
      ...(voice.idle ?? []),
      ...Object.values(voice.moments).flat(),
    ]);
    const crashes = Object.values(CRASH_LINES).flatMap((lines) => Object.values(lines).flat());
    expect(voices.length).toBeGreaterThan(200);
    expect(missing([...voices, ...crashes])).toEqual([]);
  });

  it("cover every pet's reactions, and every pet has some", () => {
    for (const { id, act } of CHARACTERS) expect(REACTIONS[act ?? id], id).toBeDefined();
    const all = Object.values(REACTIONS);
    const lines = all.flatMap(({ cheers, moods, moments }) => [
      ...cheers,
      ...Object.values(moods).flat(),
      ...Object.values(moments).flat(),
    ]);
    expect(missing(lines)).toEqual([]);
    // Nobody borrows somebody else's joke.
    expect(new Set(lines).size).toBe(lines.length);
    for (const { cheers } of all) expect(cheers.length).toBeGreaterThanOrEqual(4);
  });

  it("cover feelings, welcomes and lessons", () => {
    const feelings = [
      ...Object.values(BOND_LINES).flat(),
      ...Object.values(MOMENT_LINES).flatMap((moments) => Object.values(moments ?? {}).flat()),
      ...AWAY_DEEDS,
      ...MUTED_REPLIES,
      "Turn on some topics in Behavior and I'll teach you things! 📚",
    ];
    const lessons = [...TOPICS.flatMap((topic) => [topic.name, topic.description]), ...Object.values(LESSONS).flat()];
    for (const topic of TOPICS) expect(LESSONS[topic.id].length).toBeGreaterThanOrEqual(25);
    expect(missing([...feelings, ...lessons])).toEqual([]);
  });

  it("cover everything in the test lab", () => {
    const actions = CHARACTERS.flatMap((pet) => [
      ...actionsFor(pet).flatMap(({ name, actions }) => [name, ...actions.map((action) => action.name)]),
      ...fidgetNames(pet.id),
      ...fidgetNames(pet.form?.act ?? pet.id),
    ]);
    const extra = ["Just testing your reminder!", "Just testing how I give you news! ✨"];
    expect(missing([...actions, ...extra, ...LAB_FACES.map(({ name }) => name)])).toEqual([]);
  });

  it("cover accessory names", () => {
    expect(missing(ACCESSORIES.map((a) => a.name))).toEqual([]);
    expect(missing(ACCESSORIES.flatMap((a) => ("shop" in a.unlock ? [a.unlock.description] : [])))).toEqual([]);
  });

  it("cover what pets say during hobbies, special moves, arrivals and goodbyes", () => {
    // These lines live inside the animations, so they're read from the source.
    const sources = [
      hobbiesSource,
      pastimesSource,
      companionSource,
      slimeSource,
      azulSource,
      eventSource,
      kabooSource,
      lumiSource,
      attacksSource,
      playSource,
      wardsSource,
      whaleSource,
      knightSource,
      xaksSource,
      willSource,
      bunnySource,
      burgSource,
      grudgeSource,
      specialsSource,
      treatsSource,
      ultimatesSource,
      transitionsSource,
    ].map((source) =>
      source
        .replace(/\/\*[\s\S]*?\*\//g, "")
        .replace(/^\s*\/\/.*$/gm, "")
        .replace(/^import[\s\S]*?;$/gm, "")
        .replace(/\bL\(\s*(["`])[\s\S]*?\1\s*,\s*(["`])[\s\S]*?\2/g, ""),
    );
    const texts = sources
      .flatMap((source) => [...source.matchAll(/"((?:[^"\\\n]|\\.)*)"/g)])
      .map((match) => JSON.parse(`"${match[1]}"`) as string)
      .filter((text) => /[ .!?*~]/.test(text) && !text.includes("Segoe UI"));
    expect(texts.length).toBeGreaterThan(100);
    expect(missing(texts)).toEqual([]);
  });
});
