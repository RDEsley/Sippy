/** Renders the dashboard page from the history and the reminder status. */
import { UNDO_WITHIN_MS } from "../shared/bridge";
import type { CustomReminder, History, ReminderStatus, Settings } from "../shared/bridge";
import { L, num, plural, tr } from "../shared/i18n";
import {
  bestStreak,
  byHour,
  drinksOn,
  goalOn,
  goalStreak,
  lastDays,
  median,
  metGoal,
  responseTimes,
  startOfToday,
  volumeMl,
} from "../shared/stats";

// The glass's inside runs from y=14 (rim) to y=133 (bottom) in its SVG.
const GLASS_TOP = 14;
const GLASS_BOTTOM = 133;
const DAY_MS = 24 * 60 * 60 * 1000;
/** Height of the row of dates under the 14-day chart (see .day > span). */
const DATES_PX = 20;
/** How much of the room over the dates the tallest bar takes. */
const BAR_ROOM = 0.86;

const $ = (id: string): HTMLElement => {
  const element = document.getElementById(id);
  if (!element) throw new Error(`Missing element: #${id}`);
  return element;
};

const text = (id: string, value: string): void => {
  $(id).textContent = value;
};

/** When the next water reminder comes (ms since the epoch), if one is due. */
let nextReminderAt: number | null = null;

/** Next to the glass: "⏰ Next in 17 min · 21:10", kept fresh every few seconds. */
function showNextReminder(): void {
  const label = document.getElementById("next-reminder");
  if (!label) return;
  label.hidden = nextReminderAt === null;
  if (nextReminderAt === null) return;
  const minutes = Math.max(0, Math.ceil((nextReminderAt - Date.now()) / 60_000));
  const at = new Date(nextReminderAt).toLocaleTimeString(L("en", "pt-BR"), { hour: "2-digit", minute: "2-digit" });
  label.textContent =
    minutes <= 0
      ? L("⏰ Next one any second now", "⏰ Próximo a qualquer momento")
      : L(`⏰ Next in ${span(minutes)} · ${at}`, `⏰ Próximo em ${span(minutes)} · ${at}`);
}

/** "45 min", "2 h", "1h20": long intervals read better in hours, and stay short. */
function span(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours === 0) return `${minutes} min`;
  return rest === 0 ? `${hours} h` : `${hours}h${String(rest).padStart(2, "0")}`;
}
window.setInterval(() => {
  showNextReminder();
  showUpcoming();
}, 15_000);

/** What "Coming up" was last drawn from, to keep its countdowns fresh. */
let upcoming: { settings: Settings; status: ReminderStatus } | null = null;

interface Upcoming {
  icon: string;
  name: string;
  /** When it's due (ms since the epoch); 0 for "now", null if unknown. */
  at: number | null;
  /** Shown instead of a countdown (paused, outside your hours...). */
  note?: string;
}

/** When the overlay says each interval reminder is next due. */
function sharedDueTimes(): Record<string, number> {
  try {
    return JSON.parse(localStorage.getItem("pdsw.reminders-due") ?? "{}") as Record<string, number>;
  } catch {
    return {};
  }
}

/** The next time a daily reminder comes, or 0 if it's waiting to be shown. */
function nextDaily(reminder: CustomReminder, now: Date): number {
  const at = new Date(now);
  at.setHours(0, reminder.minutes, 0, 0);
  const key = `${now.getFullYear()}-${now.getMonth()}-${now.getDate()}`;
  const doneToday = localStorage.getItem(`pdsw.reminder-day.${reminder.id}`) === key;
  if (at.getTime() > now.getTime()) return at.getTime();
  if (!doneToday) {
    const snoozed = sharedDueTimes()[reminder.id] ?? 0;
    return snoozed > now.getTime() ? snoozed : 0;
  }
  at.setDate(at.getDate() + 1);
  return at.getTime();
}

function upcomingItems(settings: Settings, status: ReminderStatus): Upcoming[] {
  const items: Upcoming[] = [];
  if (settings.waterReminders) {
    const water: Upcoming = { icon: "💧", name: L("Water", "Água"), at: null };
    if (status.mood !== "calm") water.at = 0;
    else if (status.paused) water.note = L("paused", "pausado");
    else if (status.holding === "quiet hours") water.note = L("off hours", "fora do horário");
    else if (status.nextReminderAt) water.at = status.nextReminderAt;
    if (status.holding === "full screen" && water.at !== 0) water.note = L("after full screen", "após a tela cheia");
    items.push(water);
  }
  const due = sharedDueTimes();
  const now = new Date();
  for (const reminder of settings.reminders) {
    if (!reminder.enabled || !reminder.text.trim()) continue;
    const at = reminder.kind === "daily" ? nextDaily(reminder, now) : (due[reminder.id] ?? null);
    items.push({
      icon: reminder.emoji || "⏰",
      name: reminder.text.trim(),
      at: at === null ? null : Math.max(0, at - Date.now()) === 0 ? 0 : at,
      note: at === null ? L(`every ${span(reminder.minutes)}`, `a cada ${span(reminder.minutes)}`) : undefined,
    });
  }
  // Soonest first; the ones without a time (paused, unknown) at the end.
  const rank = (item: Upcoming): number => (item.note || item.at === null ? Infinity : item.at);
  return items.sort((a, b) => rank(a) - rank(b));
}

const SHOWN = 3;

/** "Coming up": the next reminders, soonest first, with a countdown each. */
function showUpcoming(): void {
  const list = document.getElementById("upcoming");
  if (!list || !upcoming) return;
  const items = upcomingItems(upcoming.settings, upcoming.status);
  const rows = items.slice(0, SHOWN).map((item) => {
    const row = document.createElement("li");
    const icon = document.createElement("span");
    icon.className = "up-icon";
    icon.textContent = item.icon;
    const name = document.createElement("span");
    name.className = "up-name";
    name.textContent = item.name;
    name.title = item.name;
    const when = document.createElement("span");
    when.className = "up-when";
    if (item.note) {
      when.textContent = item.note;
      when.classList.add("quiet");
    } else if (item.at === 0 || (item.at !== null && item.at <= Date.now())) {
      when.textContent = L("now", "agora");
      when.classList.add("now");
    } else if (item.at !== null) {
      const minutes = Math.max(1, Math.ceil((item.at - Date.now()) / 60_000));
      when.textContent = span(minutes);
      when.title = new Date(item.at).toLocaleTimeString(L("en", "pt-BR"), { hour: "2-digit", minute: "2-digit" });
    }
    row.append(icon, name, when);
    return row;
  });
  const extra = items.length - SHOWN;
  if (extra > 0) {
    const more = document.createElement("li");
    more.className = "up-more";
    more.textContent = L(`+${extra} more`, `+${extra} outros`);
    rows.push(more);
  } else if (items.length < SHOWN) {
    // Room to spare: a gentle way in to the user's own reminders.
    const add = document.createElement("li");
    const button = document.createElement("button");
    button.type = "button";
    button.className = "up-add";
    button.textContent = L("＋ Add a reminder", "＋ Criar lembrete");
    button.addEventListener("click", () => document.querySelector<HTMLElement>('[data-tab="reminders"]')?.click());
    add.append(button);
    rows.push(add);
  }
  list.replaceChildren(...rows);
}
window.addEventListener("storage", (event) => {
  if (event.key === "pdsw.reminders-due") showUpcoming();
});

export function renderDashboard(history: History, settings: Settings, status: ReminderStatus): void {
  const goal = settings.dailyGoal;
  const goals = goalOn(history, goal);
  const drinksNow = drinksOn(history.drinks);
  const today = drinksNow.length;

  // Greeting and status.
  const hour = new Date().getHours();
  const name = settings.profile.name.trim();
  const greeting = tr(hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening");
  const icon = hour < 12 ? "☀️" : hour < 18 ? "🌤️" : "🌙";
  text("greeting", `${greeting}${name ? `, ${name}` : ""}! ${icon}`);
  const line = tr(statusLine(status));
  text("status-line", line);
  // One line, always: a long one is cut short, and the full text is a hover away.
  $("status-line").title = line;
  const pill = $("status-pill");
  pill.textContent = tr(pillText(status));
  pill.className = `pill ${status.mood === "calm" && !status.holding ? "good" : status.holding ? "" : "warn"}`;
  nextReminderAt = status.mood === "calm" ? (status.nextReminderAt ?? null) : null;
  showNextReminder();
  const pause = $("pause");
  pause.textContent = tr(status.paused ? "▶ Resume pet" : "⏸ Pause pet");
  pause.setAttribute("aria-pressed", String(status.paused));
  pause.title = tr(
    status.paused ? "Your pet comes back and reminders resume" : "Your pet leaves the desktop until you bring it back",
  );

  // Today.
  const progress = Math.min(1, today / goal);
  // Water rises with progress; a full glass still shows a bit of rim.
  const waterTop = progress === 0 ? 150 : GLASS_BOTTOM - (GLASS_BOTTOM - GLASS_TOP - 8) * progress - 6;
  $("glass-water").style.transform = `translateY(${waterTop}px)`;
  $("today-glass").classList.toggle("full", today >= goal);
  text("today-count", String(today));
  text("today-goal", L(`of ${goal}`, `de ${goal}`));
  text("today-ml", formatVolume(volumeMl(history, drinksNow, settings.glassMl)));
  text(
    "today-hint",
    today >= goal
      ? tr("Goal reached, amazing! 🏆")
      : L(`${goal - today} more to reach your goal`, `faltam ${goal - today} para a meta`),
  );

  // KPIs.
  const streak = goalStreak(history.drinks, goals);
  text("streak", `${streak} ${plural(streak, "day", "days", "dia", "dias")}`);
  const best = Math.max(streak, bestStreak(history.drinks, goals));
  text("best-streak", `${L("Best", "Recorde")}: ${best} ${plural(best, "day", "days", "dia", "dias")}`);
  const answers = responseTimes(history.reminders, history.drinks);
  const reaction = median(answers);
  text("reaction", reaction === null ? "–" : formatDuration(reaction));
  upcoming = { settings, status };
  showUpcoming();

  // 14-day chart.
  const days = lastDays(history.drinks, 14);
  const most = Math.max(goal, ...days.map((day) => day.count), 1);
  const chart = $("chart");
  const goalLine = document.createElement("div");
  goalLine.className = "goal-line";
  // Over the row of dates, on the same scale as the bars.
  goalLine.style.bottom = `calc(${DATES_PX}px + (100% - ${DATES_PX}px) * ${(goal / most) * BAR_ROOM})`;
  goalLine.innerHTML = `<span>${L("goal", "meta")} ${goal}</span>`;
  chart.replaceChildren(
    goalLine,
    ...days.map((day, index) => {
      const column = document.createElement("div");
      column.className = index === days.length - 1 ? "day today" : "day";
      const bar = document.createElement("div");
      bar.className = metGoal({ start: day.date.getTime(), count: day.count }, goals) ? "bar met" : "bar";
      bar.style.height = `calc((100% - ${DATES_PX}px) * ${(day.count / most) * BAR_ROOM})`;
      bar.dataset.count = `${day.count} ${plural(day.count, "glass", "glasses", "copo", "copos")}`;
      const label = document.createElement("span");
      label.textContent = String(day.date.getDate());
      label.title = day.date.toLocaleDateString(L("en", "pt-BR"), { weekday: "long", day: "numeric", month: "short" });
      column.append(bar, label);
      return column;
    }),
  );
  const lastWeek = days.slice(-7).reduce((sum, day) => sum + day.count, 0) / 7;
  text("avg-label", L(`${num(lastWeek, 1)} glasses a day this week`, `${num(lastWeek, 1)} copos por dia nesta semana`));

  // Hour heatmap.
  const hours = byHour(history.drinks, Date.now() - 30 * DAY_MS);
  const peak = Math.max(...hours, 1);
  $("hours").replaceChildren(
    ...hours.map((count, hour) => {
      const cell = document.createElement("span");
      cell.className = count > 0 ? "has" : "";
      cell.style.height = `${count > 0 ? 14 + (count / peak) * 86 : 6}%`;
      cell.title = `${hour}:00 · ${count} ${plural(count, "glass", "glasses", "copo", "copos")}`;
      return cell;
    }),
  );

  // Recent activity.
  renderTimeline(history);

  // Totals.
  text("total-l", formatVolume(volumeMl(history, history.drinks, settings.glassMl)));
  text("total-glasses", String(history.drinks.length));
  text("total-reminders", String(history.reminders.length));
  const answered = answers.length;
  text("answer-rate", history.reminders.length ? `${Math.round((answered / history.reminders.length) * 100)}%` : "–");
  text("total-snoozes", String(history.snoozes.length));
}

function renderTimeline(history: History): void {
  const events = [
    ...history.drinks.map((time) => ({ time, icon: "💧", label: "Drank a glass of water" })),
    ...history.reminders.map((time) => ({ time, icon: "🔔", label: "Reminder" })),
    ...history.swallows.map((time) => ({ time, icon: "😠", label: "Cursor swallowed" })),
    ...history.snoozes.map((time) => ({ time, icon: "🛟", label: "Panic button" })),
  ]
    .sort((a, b) => b.time - a.time)
    .slice(0, 6);

  const lastGlass = history.drinks[history.drinks.length - 1] ?? 0;
  $("undo-drink").hidden = Date.now() - lastGlass > UNDO_WITHIN_MS;

  const timeline = $("timeline");
  if (events.length === 0) {
    timeline.innerHTML = `<li class="empty">${tr("Nothing yet. Your first glass will show up here.")}</li>`;
    return;
  }
  timeline.replaceChildren(
    ...events.map((event) => {
      const item = document.createElement("li");
      const icon = document.createElement("span");
      icon.className = "icon";
      icon.textContent = event.icon;
      const label = document.createElement("span");
      label.textContent = tr(event.label);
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
    const until = new Date(status.pausedUntil).toLocaleTimeString(L("en", "pt-BR"), {
      hour: "2-digit",
      minute: "2-digit",
    });
    return L(
      `Paused until ${until}. The timer picks up where it left off.`,
      `Pausado até ${until}. O timer continua de onde parou.`,
    );
  }
  if (status.paused) return "Paused. The timer waits and picks up where it left off.";
  if (status.holding === "quiet hours") return "Outside your hours: no water reminders until your day starts.";
  if (status.holding === "water reminders off") return "Water reminders are off. Your pet is just hanging out.";
  if (status.holding === "full screen") return "Full screen: reminders wait until you're done.";
  if (status.mood === "calm" && status.nextReminderAt) {
    const minutes = Math.max(1, Math.round((status.nextReminderAt - Date.now()) / 60_000));
    const at = new Date(status.nextReminderAt).toLocaleTimeString(L("en", "pt-BR"), {
      hour: "2-digit",
      minute: "2-digit",
    });
    return L(
      `All good. Next reminder at ${at} (in ${span(minutes)}).`,
      `Tudo certo. Próximo lembrete às ${at} (em ${span(minutes)}).`,
    );
  }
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
    hungry: "😠 About to eat your cursor",
  }[status.mood];
}

export function formatVolume(ml: number): string {
  return ml >= 1000 ? `${num(ml / 1000, ml >= 10_000 ? 0 : 1)} L` : `${ml} ml`;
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
  if (elapsed < 60_000) return tr("just now");
  if (elapsed < 60 * 60_000)
    return L(`${Math.floor(elapsed / 60_000)} min ago`, `há ${Math.floor(elapsed / 60_000)} min`);
  if (time >= startOfToday()) {
    return new Date(time).toLocaleTimeString(L("en", "pt-BR"), { hour: "2-digit", minute: "2-digit" });
  }
  return new Date(time).toLocaleDateString(L("en", "pt-BR"), { weekday: "short", hour: "2-digit", minute: "2-digit" });
}
