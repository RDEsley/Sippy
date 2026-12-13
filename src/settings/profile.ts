/** Renders the profile page: who you are, your level and how you get along with your pet. */
import type { History, Settings } from "../shared/bridge";
import { characterById } from "../pet/characters";
import { goalFromWeight } from "../shared/plan";
import { achievements, experience, levelFor, xpBreakdown } from "../shared/progress";
import { bestStreak, byHour, goalStreak, startOfToday } from "../shared/stats";
import { formatVolume } from "./dashboard";

export const AVATARS = [
  "🧑",
  "👩",
  "👨",
  "🧒",
  "🧓",
  "🧑‍💻",
  "🧑‍🎨",
  "🧑‍🚀",
  "🦸",
  "🧙",
  "🥷",
  "🧛",
  "🐱",
  "🐶",
  "🦊",
  "🐼",
  "🐸",
  "🐧",
  "🦄",
  "🐙",
  "🌵",
  "🍉",
  "🌊",
  "💧",
];

const $ = (id: string): HTMLElement => {
  const element = document.getElementById(id);
  if (!element) throw new Error(`Missing element: #${id}`);
  return element;
};

const text = (id: string, value: string): void => {
  $(id).textContent = value;
};

/** How close you and your pet are, from how much you play together. */
function friendship(points: number): string {
  if (points >= 300) return "💞 Soulmates";
  if (points >= 120) return "💖 Best friends";
  if (points >= 40) return "💛 Good friends";
  if (points >= 10) return "🙂 Friends";
  return "👋 Acquaintances";
}

export function renderProfile(history: History, settings: Settings): void {
  const goal = settings.dailyGoal;
  const xp = experience(history, goal);
  const level = levelFor(xp);
  const next = levelFor(xp + (level.needed - level.into));

  $("avatar-button").textContent = settings.profile.avatar || "🧑";
  text("profile-level", String(level.level));
  text("profile-title", level.title);
  text("profile-next", next.title !== level.title ? `Next: ${next.title}` : "Max title reached! 👑");
  $("profile-xp").style.width = `${(level.into / level.needed) * 100}%`;
  text("profile-xp-label", `${level.into} / ${level.needed} XP · ${xp.toLocaleString()} XP total`);

  // Stats.
  const firstSeen = Math.min(
    ...[history.drinks, history.reminders, history.sessions.map(([start]) => start)].map((list) => list[0] ?? Infinity),
  );
  if (Number.isFinite(firstSeen)) {
    text(
      "member-since",
      new Date(firstSeen).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" }),
    );
    const days = Math.floor((startOfToday() - new Date(firstSeen).setHours(0, 0, 0, 0)) / 86_400_000) + 1;
    text("member-days", `day ${days} together`);
  }
  text("profile-litres", formatVolume(history.drinks.length * settings.glassMl));
  text("profile-glasses", `${history.drinks.length} ${history.drinks.length === 1 ? "glass" : "glasses"}`);
  const best = Math.max(goalStreak(history.drinks, goal), bestStreak(history.drinks, goal));
  text("profile-streak", `${best} ${best === 1 ? "day" : "days"}`);
  const hours = byHour(history.drinks, 0);
  const peak = Math.max(...hours);
  text("profile-hour", peak > 0 ? `${hours.indexOf(peak)}:00` : "–");

  // You and your pet.
  const pet = characterById(settings.character);
  const play = history.pets.length + history.throws.length + history.chats.length * 2;
  text("friendship", friendship(play));
  const bond: [string, string, number][] = [
    ["🤚", "pats", history.pets.length],
    ["🎈", "throws", history.throws.length],
    ["💬", "chats", history.chats.length],
    ["✨", "tricks seen", history.tricks.length],
    ["🫗", "glasses spilled", history.spills.length],
    ["✅", "reminders done", history.tasks.length],
  ];
  $("bond").replaceChildren(
    ...bond.map(([icon, label, count]) => {
      const item = document.createElement("li");
      item.innerHTML = `<span></span><div><strong></strong><small></small></div>`;
      item.querySelector("span")!.textContent = icon;
      item.querySelector("strong")!.textContent = String(count);
      item.querySelector("small")!.textContent = label;
      return item;
    }),
  );
  $("bond").title = `With ${pet.name}`;

  // Showcase: the three most recent... well, the three rarest unlocked trophies.
  const unlocked = achievements(history, goal).filter((achievement) => achievement.unlocked);
  text("showcase-label", `${unlocked.length} ${unlocked.length === 1 ? "trophy" : "trophies"}`);
  const shown = unlocked.slice(-3).reverse();
  $("showcase").replaceChildren(
    ...(shown.length
      ? shown.map((achievement) => {
          const card = document.createElement("article");
          card.className = "trophy unlocked";
          card.innerHTML = `<div class="medal"></div><strong></strong>`;
          card.querySelector(".medal")!.textContent = achievement.icon;
          card.querySelector("strong")!.textContent = achievement.name;
          card.title = achievement.description;
          return card;
        })
      : [
          Object.assign(document.createElement("p"), {
            className: "empty",
            textContent: "Your best trophies will show up here.",
          }),
        ]),
  );

  // XP breakdown.
  const today = xpBreakdown(history, goal, startOfToday());
  const total = xpBreakdown(history, goal);
  const rows = total.map((source, i) => {
    const row = document.createElement("tr");
    row.innerHTML = `<td></td><td></td><td></td>`;
    row.cells[0].textContent = `${source.icon} ${source.label}`;
    row.cells[1].textContent = `+${today[i].xp}`;
    row.cells[2].textContent = source.xp.toLocaleString();
    return row;
  });
  const sum = (list: { xp: number }[]): number => list.reduce((a, b) => a + b.xp, 0);
  const footer = document.createElement("tr");
  footer.innerHTML = `<td><strong>Total</strong></td><td></td><td></td>`;
  footer.cells[1].textContent = `+${sum(today)}`;
  footer.cells[2].textContent = sum(total).toLocaleString();
  $("xp-table")
    .querySelector("tbody")!
    .replaceChildren(...rows, footer);

  // Suggested goal.
  const use = $("use-suggestion") as HTMLButtonElement;
  const current = settings.goalMl || goal * settings.glassMl;
  if (!settings.profile.weightKg) {
    text("suggestion-text", "Suggested goal");
    text("suggestion-hint", "Enter your weight to get a suggestion");
    use.disabled = true;
  } else {
    const suggestion = goalFromWeight(settings.profile.weightKg);
    text("suggestion-text", `Suggested goal: ${formatVolume(suggestion)} a day`);
    text(
      "suggestion-hint",
      suggestion === current
        ? "That's your current goal. 👌"
        : `Your water plan aims for ${formatVolume(current)}. Using this updates the plan.`,
    );
    use.disabled = suggestion === current;
  }
}
