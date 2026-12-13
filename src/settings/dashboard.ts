/** Renders the dashboard page from the history and the reminder status. */
import type { History, ReminderStatus, Settings } from "../shared/bridge";
import {
  activeTimeOn,
  bestStreak,
  byHour,
  countSince,
  drinksToday,
  goalStreak,
  lastDays,
  median,
  responseTimes,
  startOfToday,
} from "../shared/stats";

const RING_LENGTH = 2 * Math.PI * 52;
const DAY_MS = 24 * 60 * 60 * 1000;

const $ = (id: string): HTMLElement => {
  const element = document.getElementById(id);
  if (!element) throw new Error(`Missing element: #${id}`);
  return element;
};

const text = (id: string, value: string): void => {
  $(id).textContent = value;
};

export function renderDashboard(history: History, settings: Settings, status: ReminderStatus): void {
  const goal = settings.dailyGoal;
  const today = drinksToday(history.drinks);
  const todayStart = startOfToday();

  // Greeting and status.
  const hour = new Date().getHours();
  const name = settings.profile.name.trim();
  const greeting = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
  const icon = hour < 12 ? "☀️" : hour < 18 ? "🌤️" : "🌙";
  text("greeting", `${greeting}${name ? `, ${name}` : ""}! ${icon}`);
  text("status-line", statusLine(status));
  const pill = $("status-pill");
  pill.textContent = pillText(status);
  pill.className = `pill ${status.mood === "calm" && !status.holding ? "good" : status.holding ? "" : "warn"}`;
  const pause = $("pause");
  pause.textContent = status.paused ? "▶ Bring pet back" : "⏸ Pause pet";
  pause.setAttribute("aria-pressed", String(status.paused));
  pause.title = status.paused
    ? "Your pet comes back and reminders resume"
    : "Your pet leaves the desktop until you bring it back";

  // Today.
  const progress = Math.min(1, today / goal);
  ($("ring-fill") as unknown as SVGCircleElement).style.strokeDashoffset = String(RING_LENGTH * (1 - progress));
  text("today-count", String(today));
  text("today-goal", `of ${goal}`);
  text("today-ml", formatVolume(today * settings.glassMl));
  text("today-hint", today >= goal ? "Goal reached, amazing! 🏆" : `${goal - today} more to reach your goal`);

  // KPIs.
  const streak = goalStreak(history.drinks, goal);
  text("streak", `${streak} ${streak === 1 ? "day" : "days"}`);
  const best = Math.max(streak, bestStreak(history.drinks, goal));
  text("best-streak", `Best: ${best} ${best === 1 ? "day" : "days"}`);
  const reaction = median(responseTimes(history.reminders, history.drinks));
  text("reaction", reaction === null ? "–" : formatDuration(reaction));
  text("uptime", formatDuration(activeTimeOn(history.sessions)));
  const swallowedToday = countSince(history.swallows, todayStart);
  text("swallows", String(swallowedToday));
  text("swallows-hint", `today · ${history.swallows.length} all time`);

  // 14-day chart.
  const days = lastDays(history.drinks, 14);
  const most = Math.max(goal, ...days.map((day) => day.count), 1);
  const chart = $("chart");
  const goalLine = document.createElement("div");
  goalLine.className = "goal-line";
  goalLine.style.bottom = `${(goal / most) * 100 * 0.82 + 12}%`;
  goalLine.innerHTML = `<span>goal ${goal}</span>`;
  chart.replaceChildren(
    goalLine,
    ...days.map((day, index) => {
      const column = document.createElement("div");
      column.className = index === days.length - 1 ? "day today" : "day";
      const bar = document.createElement("div");
      bar.className = day.count >= goal ? "bar met" : "bar";
      bar.style.height = `${(day.count / most) * 82}%`;
      bar.dataset.count = `${day.count} ${day.count === 1 ? "glass" : "glasses"}`;
      const label = document.createElement("span");
      label.textContent = String(day.date.getDate());
      label.title = day.date.toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "short" });
      column.append(bar, label);
      return column;
    }),
  );
  const lastWeek = days.slice(-7).reduce((sum, day) => sum + day.count, 0) / 7;
  text("avg-label", `${lastWeek.toFixed(1)} glasses a day this week`);

  // Hour heatmap.
  const hours = byHour(history.drinks, Date.now() - 30 * DAY_MS);
  const peak = Math.max(...hours, 1);
  $("hours").replaceChildren(
    ...hours.map((count, hour) => {
      const cell = document.createElement("span");
      cell.style.opacity = String(0.08 + (count / peak) * 0.92);
      cell.title = `${hour}:00 · ${count} ${count === 1 ? "glass" : "glasses"}`;
      return cell;
    }),
  );

  // Recent activity.
  renderTimeline(history);

  // Totals.
  text("total-l", formatVolume(history.drinks.length * settings.glassMl));
  text("total-glasses", String(history.drinks.length));
  text("total-reminders", String(history.reminders.length));
  const answered = responseTimes(history.reminders, history.drinks).length;
  text("answer-rate", history.reminders.length ? `${Math.round((answered / history.reminders.length) * 100)}%` : "–");
  text("total-snoozes", String(history.snoozes.length));
}

function renderTimeline(history: History): void {
  const events = [
    ...history.drinks.map((time) => ({ time, icon: "💧", label: "Drank a glass of water" })),
    ...history.reminders.map((time) => ({ time, icon: "🔔", label: "Reminder" })),
    ...history.swallows.map((time) => ({ time, icon: "🤤", label: "Cursor swallowed" })),
    ...history.snoozes.map((time) => ({ time, icon: "🛟", label: "Panic button" })),
  ]
    .sort((a, b) => b.time - a.time)
    .slice(0, 6);

  const timeline = $("timeline");
  if (events.length === 0) {
    timeline.innerHTML = `<li class="empty">Nothing yet. Your first glass will show up here.</li>`;
    return;
  }
  timeline.replaceChildren(
    ...events.map((event) => {
      const item = document.createElement("li");
      const icon = document.createElement("span");
      icon.className = "icon";
      icon.textContent = event.icon;
      const label = document.createElement("span");
      label.textContent = event.label;
      const time = document.createElement("time");
      time.dateTime = new Date(event.time).toISOString();
      time.textContent = relativeTime(event.time);
      item.append(icon, label, time);
      return item;
    }),
  );
}

function statusLine(status: ReminderStatus): string {
  if (status.pausedUntil) {
    const until = new Date(status.pausedUntil).toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });
    return `Reminders are paused until ${until}.`;
  }
  if (status.paused) return "Your pet is on a break, and so are reminders. Bring it back whenever you like.";
  if (status.holding === "quiet hours") return "Outside your hours: no water reminders until your day starts.";
  if (status.holding === "water reminders off") return "Water reminders are off. Your pet is just hanging out.";
  if (status.holding === "full screen") return "Game mode: your pet is hiding until you're done.";
  if (status.mood === "calm") return "All good. Your pet will let you know when it's time.";
  return "Your pet is waiting for you to drink some water!";
}

function pillText(status: ReminderStatus): string {
  if (status.paused) return "⏸ Paused";
  if (status.holding === "quiet hours") return "🌙 Off hours";
  if (status.holding === "water reminders off") return "🐾 Just the pet";
  if (status.holding === "full screen") return "🎮 Game mode";
  return {
    calm: "😊 Calm",
    reminding: "🥤 Time to drink",
    pouting: "😗 Pouting",
    mischievous: "😏 Getting cheeky",
    hungry: "🤤 Hungry for your cursor",
  }[status.mood];
}

export function formatVolume(ml: number): string {
  return ml >= 1000 ? `${(ml / 1000).toFixed(ml >= 10_000 ? 0 : 1)} L` : `${ml} ml`;
}

export function formatDuration(ms: number): string {
  const minutes = Math.round(ms / 60_000);
  if (minutes < 1) return `${Math.max(1, Math.round(ms / 1000))} s`;
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  return `${hours} h ${String(minutes % 60).padStart(2, "0")}`;
}

function relativeTime(time: number): string {
  const elapsed = Date.now() - time;
  if (elapsed < 60_000) return "just now";
  if (elapsed < 60 * 60_000) return `${Math.floor(elapsed / 60_000)} min ago`;
  if (time >= startOfToday()) {
    return new Date(time).toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });
  }
  return new Date(time).toLocaleDateString(undefined, { weekday: "short", hour: "2-digit", minute: "2-digit" });
}
