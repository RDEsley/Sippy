/** Renders the game layer: player level, daily quests and trophies. */
import type { History } from "../shared/bridge";
import { achievements, dailyQuests, experience, levelFor } from "../shared/progress";
import { drinksToday } from "../shared/stats";

/** Achievements already celebrated, so each one only pops up once. */
const SEEN_KEY = "pdsw.seen-achievements";
const LEVEL_KEY = "pdsw.level";

const $ = (id: string): HTMLElement => {
  const element = document.getElementById(id);
  if (!element) throw new Error(`Missing element: #${id}`);
  return element;
};

export function renderGame(history: History, goal: number, toast: (message: string) => void): void {
  // Player card.
  const level = levelFor(experience(history, goal));
  const badge = $("level-badge");
  badge.textContent = String(level.level);
  $("level-title").textContent = level.title;
  $("xp-progress").style.width = `${(level.into / level.needed) * 100}%`;
  $("xp-label").textContent = `${level.into} / ${level.needed} XP`;
  $("mini-label").textContent = `💧 ${drinksToday(history.drinks)}/${goal}`;

  const previousLevel = Number(localStorage.getItem(LEVEL_KEY) ?? level.level);
  if (level.level > previousLevel) {
    badge.classList.remove("level-up");
    void badge.offsetWidth; // Restart the animation.
    badge.classList.add("level-up");
    toast(`⭐ Level up! You're now a ${level.title}`);
  }
  localStorage.setItem(LEVEL_KEY, String(level.level));

  // Daily quests.
  const quests = dailyQuests(history, goal);
  const done = quests.filter((quest) => quest.value >= quest.target).length;
  $("quests-label").textContent = `${done} of ${quests.length} done · resets at midnight`;
  $("quests").replaceChildren(
    ...quests.map((quest) => {
      const item = document.createElement("li");
      item.className = quest.value >= quest.target ? "quest done" : "quest";
      item.innerHTML = `
        <div class="quest-head"><span class="quest-icon"></span><span class="quest-xp"></span></div>
        <span class="quest-title"></span>
        <div class="quest-bar"><span></span></div>
        <span class="quest-count"></span>`;
      item.querySelector(".quest-icon")!.textContent = quest.icon;
      item.querySelector(".quest-xp")!.textContent = `+${quest.xp} XP`;
      item.querySelector(".quest-title")!.textContent = quest.title;
      item.querySelector<HTMLElement>(".quest-bar span")!.style.width = `${(quest.value / quest.target) * 100}%`;
      item.querySelector(".quest-count")!.textContent = `${quest.value} / ${quest.target}`;
      return item;
    }),
  );

  // Trophies.
  const list = achievements(history, goal);
  const unlocked = list.filter((achievement) => achievement.unlocked);
  $("trophies-label").textContent = `${unlocked.length} of ${list.length} unlocked`;
  $("trophies").replaceChildren(
    ...list.map((achievement) => {
      const card = document.createElement("article");
      card.className = `trophy ${achievement.unlocked ? "unlocked" : "locked"}`;
      card.innerHTML = `<div class="medal"></div><strong></strong><span class="muted"></span>`;
      card.querySelector(".medal")!.textContent = achievement.unlocked ? achievement.icon : "🔒";
      card.querySelector("strong")!.textContent = achievement.name;
      card.querySelector(".muted")!.textContent = achievement.description;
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
    toast(`🏆 Trophy unlocked: ${fresh[0].name}!`);
  }
  localStorage.setItem(SEEN_KEY, JSON.stringify(unlocked.map((achievement) => achievement.id)));
}
