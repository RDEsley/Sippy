/** Renders the game layer: player level, daily quests and trophies. */
import type { History, Settings } from "../shared/bridge";
import { achievements, dailyQuests, experience, levelFor, weeklyQuests, type Quest } from "../shared/progress";
import { drinksToday } from "../shared/stats";
import { L, num, tr } from "../shared/i18n";

/** Achievements already celebrated, so each one only pops up once. */
const SEEN_KEY = "pdsw.seen-achievements";
const LEVEL_KEY = "pdsw.level";

const $ = (id: string): HTMLElement => {
  const element = document.getElementById(id);
  if (!element) throw new Error(`Missing element: #${id}`);
  return element;
};

export interface GameState {
  level: number;
  /** Ids of unlocked trophies. */
  trophies: Set<string>;
}

export function renderGame(history: History, settings: Settings, toast: (message: string) => void): GameState {
  const goal = settings.dailyGoal;
  // Player card.
  const level = levelFor(experience(history, goal));
  const name = settings.profile.name.trim();
  $("player-name").textContent = name ? `${settings.profile.avatar} ${name}` : `${L("Level", "Nível")} ${level.level}`;
  const badge = $("level-badge");
  badge.textContent = String(level.level);
  $("level-title").textContent = tr(level.title);
  $("xp-progress").style.width = `${(level.into / level.needed) * 100}%`;
  $("xp-label").textContent = `${num(level.into)} / ${num(level.needed)} XP`;
  $("mini-label").textContent = `🥤 ${drinksToday(history.drinks)}/${goal}`;

  const previousLevel = Number(localStorage.getItem(LEVEL_KEY) ?? level.level);
  if (level.level > previousLevel) {
    badge.classList.remove("level-up");
    void badge.offsetWidth; // Restart the animation.
    badge.classList.add("level-up");
    toast(L(`⭐ Level up! You're now a ${level.title}`, `⭐ Subiu de nível! Agora você é ${tr(level.title)}`));
  }
  localStorage.setItem(LEVEL_KEY, String(level.level));

  // Daily and weekly quests.
  const midnight = new Date();
  midnight.setHours(24, 0, 0, 0);
  const monday = new Date(midnight);
  monday.setDate(monday.getDate() + ((8 - monday.getDay()) % 7));
  renderBoard("quests", dailyQuests(history, goal), midnight, { xp: 100, drops: 40 }, (quest) =>
    quest.id === "goal" ? 20 : 10,
  );
  renderBoard("weekly", weeklyQuests(history, goal), monday, { xp: 300, drops: 150 }, () => 50);

  // Trophies.
  const list = achievements(history, goal);
  const unlocked = list.filter((achievement) => achievement.unlocked);
  $("trophies-label").textContent = L(
    `${unlocked.length} of ${list.length} unlocked`,
    `${unlocked.length} de ${list.length} desbloqueados`,
  );
  $("trophies").replaceChildren(
    ...list.map((achievement) => {
      const card = document.createElement("article");
      card.className = `trophy ${achievement.unlocked ? "unlocked" : "locked"}`;
      card.innerHTML = `<div class="medal"></div><strong></strong><span class="muted"></span>`;
      card.querySelector(".medal")!.textContent = achievement.unlocked ? achievement.icon : "🔒";
      card.querySelector("strong")!.textContent = tr(achievement.name);
      card.querySelector(".muted")!.textContent = tr(achievement.description);
      if (!achievement.unlocked && achievement.progress !== undefined && achievement.progress > 0) {
        const bar = document.createElement("div");
        bar.className = "quest-bar";
        bar.innerHTML = `<span style="width: ${achievement.progress * 100}%"></span>`;
        card.append(bar);
      }
      return card;
    }),
  );

  // Celebrate new trophies once.
  const seen = new Set<string>(JSON.parse(localStorage.getItem(SEEN_KEY) ?? "null") ?? []);
  const fresh = unlocked.filter((achievement) => !seen.has(achievement.id));
  // On the very first run, don't flood the user with old achievements.
  if (localStorage.getItem(SEEN_KEY) !== null && fresh.length > 0) {
    toast(`🏆 ${L("Trophy unlocked", "Troféu desbloqueado")}: ${tr(fresh[0].name)}!`);
  }
  localStorage.setItem(SEEN_KEY, JSON.stringify(unlocked.map((achievement) => achievement.id)));

  return { level: level.level, trophies: new Set(unlocked.map((achievement) => achievement.id)) };
}

/** Quest titles, with the one that has the daily goal in it. */
function questTitle(title: string): string {
  const goal = /^Drink (\d+) glasses$/.exec(title);
  return goal ? L(title, `Beba ${goal[1]} copos`) : tr(title);
}

interface Prize {
  xp: number;
  drops: number;
}

/** Quests that were done the last time each board was drawn: new ones pop. */
const doneBefore = new Map<string, Set<string>>();

/**
 * A board of quests: how long is left, the way to the chest (one step per
 * quest) and a card for each. The rewards are paid on their own (shop.ts);
 * the drops shown here match wallet.rs.
 */
function renderBoard(id: string, quests: Quest[], ends: Date, chest: Prize, drops: (quest: Quest) => number): void {
  const isDone = (quest: Quest): boolean => quest.value >= quest.target;
  const done = quests.filter(isDone);
  const left = quests.length - done.length;
  const before = doneBefore.get(id);
  const isNew = (quest: Quest): boolean => !!before && isDone(quest) && !before.has(quest.id);
  doneBefore.set(id, new Set(done.map((quest) => quest.id)));

  $(`${id}-left`).textContent = `⏳ ${timeLeft(ends.getTime() - Date.now())}`;
  $(`${id}-label`).textContent =
    left === 0
      ? tr("Chest open! Come back for new quests.")
      : left === 1
        ? tr("Just one more to open the chest!")
        : L(`Finish ${left} more to open the chest`, `Termine mais ${left} pra abrir o baú`);

  const track = $(`${id}-track`);
  track.classList.toggle("open", left === 0);
  track.setAttribute(
    "aria-label",
    L(`${done.length} of ${quests.length} done`, `${done.length} de ${quests.length} feitas`),
  );
  track.innerHTML = `<div class="track-steps"></div><div class="chest"><span class="chest-icon"></span><span class="prizes"></span></div>`;
  track.querySelector(".track-steps")!.replaceChildren(
    ...quests.map((_, step) => {
      const mark = document.createElement("i");
      if (step < done.length) mark.className = "reached";
      return mark;
    }),
  );
  track.querySelector(".chest-icon")!.textContent = left === 0 ? "🎉" : "🎁";
  track.querySelector(".prizes")!.replaceChildren(...prizeChips(chest));
  track.querySelector(".chest")!.classList.toggle("pop", left === 0 && quests.some(isNew));
  $(id).replaceChildren(...quests.map((quest) => questItem(quest, drops(quest), isNew(quest))));
}

/** "6 h 20 min", or "3 days" when there's more than a day left. */
function timeLeft(ms: number): string {
  const minutes = Math.max(1, Math.ceil(ms / 60_000));
  const days = Math.floor(minutes / 1440);
  const hours = Math.floor(minutes / 60);
  if (days >= 1)
    return `${days} ${L(days === 1 ? "day" : "days", days === 1 ? "dia" : "dias")} ${Math.floor((minutes % 1440) / 60)} h`;
  return hours >= 1 ? `${hours} h ${minutes % 60} min` : `${minutes} min`;
}

function prizeChips({ xp, drops }: Prize): HTMLElement[] {
  return [
    [`+${xp} XP`, "prize xp"],
    [`+${drops} 💧`, "prize"],
  ].map(([text, className]) => {
    const chip = document.createElement("span");
    chip.className = className;
    chip.textContent = text;
    return chip;
  });
}

function questItem(quest: Quest, drops: number, isNew: boolean): HTMLLIElement {
  const done = quest.value >= quest.target;
  const item = document.createElement("li");
  item.className = `quest${done ? " done" : ""}${isNew ? " pop" : ""}`;
  item.innerHTML = `
    <div class="quest-head"><span class="quest-icon"></span><span class="quest-title"></span></div>
    <div class="quest-progress"><div class="quest-bar"><span></span></div><span class="quest-count"></span></div>
    <div class="prizes"></div>`;
  item.querySelector(".quest-icon")!.textContent = quest.icon;
  item.querySelector(".quest-title")!.textContent = questTitle(quest.title);
  item.querySelector<HTMLElement>(".quest-bar span")!.style.width = `${(quest.value / quest.target) * 100}%`;
  item.querySelector(".quest-count")!.textContent = done ? tr("Done!") : `${quest.value}/${quest.target}`;
  item.querySelector(".prizes")!.replaceChildren(...prizeChips({ xp: quest.xp, drops }));
  return item;
}
