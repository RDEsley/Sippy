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
  const quests = dailyQuests(history, goal);
  const done = quests.filter((quest) => quest.value >= quest.target).length;
  $("quests-label").textContent =
    done === quests.length
      ? tr("All done! +100 XP and +40 💧 bonus 🎉")
      : L(
          `${done} of ${quests.length} done · finish all for +40 💧 · new ones at midnight`,
          `${done} de ${quests.length} feitas · termine todas pra ganhar +40 💧 · novas à meia-noite`,
        );
  $("quests").replaceChildren(...quests.map(questItem));
  const weekly = weeklyQuests(history, goal);
  const weeklyDone = weekly.filter((quest) => quest.value >= quest.target).length;
  $("weekly-label").textContent =
    weeklyDone === weekly.length
      ? tr("All done! +300 XP and +150 💧 bonus 🏆")
      : L(
          `${weeklyDone} of ${weekly.length} done · finish all for +150 💧 · new ones on Monday`,
          `${weeklyDone} de ${weekly.length} feitas · termine todas pra ganhar +150 💧 · novas na segunda`,
        );
  $("weekly").replaceChildren(...weekly.map(questItem));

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

function questItem(quest: Quest): HTMLLIElement {
  const item = document.createElement("li");
  item.className = quest.value >= quest.target ? "quest done" : "quest";
  item.innerHTML = `
    <div class="quest-head"><span class="quest-icon"></span><span class="quest-xp"></span></div>
    <span class="quest-title"></span>
    <div class="quest-bar"><span></span></div>
    <span class="quest-count"></span>`;
  item.querySelector(".quest-icon")!.textContent = quest.icon;
  item.querySelector(".quest-xp")!.textContent = `+${quest.xp} XP`;
  item.querySelector(".quest-title")!.textContent = questTitle(quest.title);
  item.querySelector<HTMLElement>(".quest-bar span")!.style.width = `${(quest.value / quest.target) * 100}%`;
  item.querySelector(".quest-count")!.textContent = `${quest.value} / ${quest.target}`;
  return item;
}
