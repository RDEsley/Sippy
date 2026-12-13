/** The "Other reminders" card: the user's own reminders, besides water. */
import type { CustomReminder, Settings } from "../shared/bridge";
import { L, tr } from "../shared/i18n";

const PRESETS: readonly Omit<CustomReminder, "id" | "enabled">[] = [
  { emoji: "🙆", text: "Time to stretch!", kind: "every", minutes: 60 },
  { emoji: "👀", text: "Look at something far away for 20 seconds.", kind: "every", minutes: 20 },
  { emoji: "🪑", text: "Check your posture!", kind: "every", minutes: 45 },
  { emoji: "🚶", text: "Take a short walk.", kind: "every", minutes: 120 },
  { emoji: "💊", text: "Take your meds.", kind: "daily", minutes: 9 * 60 },
  { emoji: "🍎", text: "Have a healthy snack.", kind: "daily", minutes: 16 * 60 },
];

const $ = <T extends Element = HTMLElement>(selector: string): T => {
  const element = document.querySelector<T>(selector);
  if (!element) throw new Error(`Missing element: ${selector}`);
  return element;
};

const clock = (minutes: number): string =>
  `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;

export function describe(reminder: Pick<CustomReminder, "kind" | "minutes">): string {
  if (reminder.kind === "daily")
    return L(`Every day at ${clock(reminder.minutes)}`, `Todo dia às ${clock(reminder.minutes)}`);
  const hours = reminder.minutes / 60;
  if (reminder.minutes % 60 === 0) {
    return hours === 1 ? L("Every hour", "A cada hora") : L(`Every ${hours} hours`, `A cada ${hours} horas`);
  }
  const span = reminder.minutes >= 60 ? `${Math.floor(hours)} h ${reminder.minutes % 60}` : `${reminder.minutes} min`;
  return L(`Every ${span}`, `A cada ${span}`);
}

const newId = (): string => `r${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

/**
 * Wires the card up and returns a function that redraws it from the
 * current settings.
 */
export function setUpReminders(settings: () => Settings, save: (reminders: CustomReminder[]) => void): () => void {
  const list = $("#custom-reminders");
  const addForm = $<HTMLFormElement>("#add-reminder");
  const kind = $<HTMLSelectElement>('[name="newKind"]');
  const every = $<HTMLSelectElement>('[name="newEvery"]');
  const time = $<HTMLInputElement>('[name="newTime"]');
  const add = (reminder: Omit<CustomReminder, "id" | "enabled">): void =>
    save([...settings().reminders, { ...reminder, id: newId(), enabled: true }]);

  // Inputs of this card are handled here, not by the settings form.
  addForm.addEventListener("input", (event) => event.stopPropagation());
  list.addEventListener("input", (event) => event.stopPropagation());

  kind.addEventListener("change", () => {
    every.hidden = kind.value !== "every";
    time.hidden = kind.value !== "daily";
  });

  addForm.addEventListener("submit", (event) => {
    event.preventDefault();
    const data = new FormData(addForm);
    const text = String(data.get("newText") ?? "").trim();
    if (!text) return;
    const daily = kind.value === "daily";
    const [hours, minutes] = String(data.get("newTime") || "09:00")
      .split(":")
      .map(Number);
    add({
      emoji: String(data.get("newEmoji") ?? "⏰"),
      text,
      kind: daily ? "daily" : "every",
      minutes: daily ? hours * 60 + minutes : Number(data.get("newEvery")),
    });
    $<HTMLInputElement>('[name="newText"]').value = "";
  });

  const render = (): void => {
    const reminders = settings().reminders;
    if (reminders.length === 0) {
      list.innerHTML = `<li class="empty">${tr("No other reminders yet. Pick one below or write your own.")}</li>`;
    } else {
      list.replaceChildren(
        ...reminders.map((reminder) => {
          const item = document.createElement("li");
          item.className = reminder.enabled ? "" : "is-off";
          item.innerHTML = `
            <span class="emoji"></span>
            <span class="text"><strong></strong><small></small></span>
            <label class="toggle" title="${tr("On / off")}"><input type="checkbox" /><i></i></label>
            <button type="button" class="icon-btn" aria-label="${tr("Delete")}" title="${tr("Delete")}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M10 4h4M6 7l1 13h10l1-13" /><path d="M10 11v5M14 11v5" fill="none" /></svg></button>`;
          item.querySelector(".emoji")!.textContent = reminder.emoji;
          item.querySelector("strong")!.textContent = tr(reminder.text);
          item.querySelector("small")!.textContent = describe(reminder);
          const toggle = item.querySelector<HTMLInputElement>("input")!;
          toggle.checked = reminder.enabled;
          toggle.addEventListener("change", () =>
            save(settings().reminders.map((r) => (r.id === reminder.id ? { ...r, enabled: toggle.checked } : r))),
          );
          item
            .querySelector("button")!
            .addEventListener("click", () => save(settings().reminders.filter((r) => r.id !== reminder.id)));
          return item;
        }),
      );
    }

    const existing = new Set(reminders.map((r) => r.text));
    $("#presets").replaceChildren(
      ...PRESETS.filter((preset) => !existing.has(preset.text)).map((preset) => {
        const chip = document.createElement("button");
        chip.type = "button";
        chip.className = "chip";
        chip.textContent = `+ ${preset.emoji} ${tr(preset.text).replace(/[.!]$/, "")} · ${describe(preset).toLowerCase()}`;
        chip.addEventListener("click", () => add(preset));
        return chip;
      }),
    );
  };

  return render;
}
