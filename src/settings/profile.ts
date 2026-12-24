/** Renders the profile page: who you are, your level and how you get along with your pet. */
import type { History, Settings, Wallet } from "../shared/bridge";
import { characterById } from "../pet/characters";
import { goalFromWeight } from "../shared/plan";
import { achievements, experience, levelFor, xpBreakdown, trophyRarity } from "../shared/progress";
import { activeTimeOn, bestStreak, byHour, goalStreak, startOfToday } from "../shared/stats";
import { formatDuration, formatVolume } from "./dashboard";
import { L, num, plural, tr } from "../shared/i18n";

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
  $(id).textContent = tr(value);
};

/** How close you and your pet are, from how much you play together. */
function friendship(points: number): string {
  if (points >= 300) return "💞 Soulmates";
  if (points >= 120) return "💖 Best friends";
  if (points >= 40) return "💛 Good friends";
  if (points >= 10) return "🙂 Friends";
  return "👋 Acquaintances";
}

export function renderProfile(history: History, settings: Settings, wallet?: Wallet | null): void {
  const goal = settings.dailyGoal;
  const xp = experience(history, goal);
  const level = levelFor(xp);
  const next = levelFor(xp + (level.needed - level.into));

  $("avatar-button").textContent = settings.profile.avatar || "🧑";
  text("profile-level", String(level.level));
  text("profile-title", level.title);
  text(
    "profile-next",
    next.title !== level.title ? `${L("Next", "Próximo")}: ${tr(next.title)}` : "Max title reached! 👑",
  );
  $("profile-xp").style.width = `${(level.into / level.needed) * 100}%`;
  text("profile-xp-label", `${num(level.into)} / ${num(level.needed)} XP · ${num(xp)} XP total`);

  // Stats.
  const firstSeen = Math.min(
    ...[history.drinks, history.reminders, history.sessions.map(([start]) => start)].map((list) => list[0] ?? Infinity),
  );
  if (Number.isFinite(firstSeen)) {
    text(
      "member-since",
      new Date(firstSeen).toLocaleDateString(L("en", "pt-BR"), { day: "numeric", month: "short", year: "numeric" }),
    );
    // Rounded: a day is 23 or 25 hours long when the clocks change.
    const days = Math.round((startOfToday() - new Date(firstSeen).setHours(0, 0, 0, 0)) / 86_400_000) + 1;
    text("member-days", L(`day ${days} together`, `${days}º dia juntos`));
  }
  text("profile-litres", formatVolume(history.drinks.length * settings.glassMl));
  text(
    "profile-glasses",
    `${history.drinks.length} ${plural(history.drinks.length, "glass", "glasses", "copo", "copos")}`,
  );
  const best = Math.max(goalStreak(history.drinks, goal), bestStreak(history.drinks, goal));
  text("profile-streak", `${best} ${plural(best, "day", "days", "dia", "dias")}`);
  const hours = byHour(history.drinks, 0);
  const peak = Math.max(...hours);
  text("profile-hour", peak > 0 ? `${hours.indexOf(peak)}:00` : "–");

  // You and your pet.
  const pet = characterById(settings.character);
  const play = history.pets.length + history.throws.length + history.chats.length * 2;
  text("friendship", friendship(play));
  const bond: [string, string, number | string][] = [
    ["🤚", "pats", history.pets.length],
    ["🎈", "throws", history.throws.length],
    ["💬", "chats", history.chats.length],
    ["✨", "tricks seen", history.tricks.length],
    ["🫗", "glasses spilled", history.spills.length],
    ["✅", "reminders done", history.tasks.length],
    ["😠", "cursors swallowed", history.swallows.length],
    ["🕒", "screen time today", formatDuration(activeTimeOn(history.sessions))],
  ];
  $("bond").replaceChildren(
    ...bond.map(([icon, label, count]) => {
      const item = document.createElement("li");
      item.innerHTML = `<span></span><div><strong></strong><small></small></div>`;
      item.querySelector("span")!.textContent = icon;
      item.querySelector("strong")!.textContent = String(count);
      item.querySelector("small")!.textContent = tr(label);
      return item;
    }),
  );
  $("bond").title = `${L("With", "Com")} ${pet.name}`;

  // Showcase: the rarest trophies.
  const unlocked = achievements(history, goal, wallet).filter((achievement) => achievement.unlocked);
  text("showcase-label", `${unlocked.length} ${plural(unlocked.length, "trophy", "trophies", "troféu", "troféus")}`);
  const shown = unlocked.sort((a, b) => a.rate - b.rate).slice(0, 6);
  $("showcase").replaceChildren(
    ...(shown.length
      ? shown.map((achievement) => {
          const card = document.createElement("article");
          card.className = `trophy unlocked rarity-${trophyRarity(achievement.rate)}`;
          card.innerHTML = `<div class="medal"></div><strong></strong>`;
          card.querySelector(".medal")!.textContent = achievement.icon;
          card.querySelector("strong")!.textContent = tr(achievement.name);
          card.title = tr(achievement.description);
          return card;
        })
      : [
          Object.assign(document.createElement("p"), {
            className: "empty",
            textContent: tr("Your best trophies will show up here."),
          }),
        ]),
  );

  // XP breakdown.
  const today = xpBreakdown(history, goal, startOfToday());
  const total = xpBreakdown(history, goal);
  const rows = total.map((source, i) => {
    const row = document.createElement("tr");
    row.innerHTML = `<td></td><td></td><td></td>`;
    row.cells[0].textContent = `${source.icon} ${tr(source.label)}`;
    row.cells[1].textContent = `+${num(today[i].xp)}`;
    row.cells[2].textContent = num(source.xp);
    return row;
  });
  const sum = (list: { xp: number }[]): number => list.reduce((a, b) => a + b.xp, 0);
  const footer = document.createElement("tr");
  footer.innerHTML = `<td><strong>${tr("Total")}</strong></td><td></td><td></td>`;
  footer.cells[1].textContent = `+${num(sum(today))}`;
  footer.cells[2].textContent = num(sum(total));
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
    text(
      "suggestion-text",
      L(`Suggested goal: ${formatVolume(suggestion)} a day`, `Meta sugerida: ${formatVolume(suggestion)} por dia`),
    );
    text(
      "suggestion-hint",
      suggestion === current
        ? "That's your current goal. 👌"
        : L(
            `Your water plan aims for ${formatVolume(current)}. Using this updates the plan.`,
            `Seu plano de água mira em ${formatVolume(current)}. Usar esta meta atualiza o plano.`,
          ),
    );
    use.disabled = suggestion === current;
  }
}
