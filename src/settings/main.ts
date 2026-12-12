/**
 * The app window: a dashboard with your hydration stats plus every setting,
 * organised in tabs. Changes are saved as soon as they are made and the pet
 * on the desktop picks them up live. Closing it never stops the pet.
 */
import {
  confirmDrink,
  getHistory,
  getSettings,
  MOODS,
  onStatsChanged,
  onStatusChanged,
  onMoodChanged,
  pauseReminders,
  quitApp,
  reminderStatus,
  remindMeNow,
  saveSettings,
  type Mood,
  type Settings,
} from "../shared/bridge";
import { CHARACTERS, characterById } from "../pet/characters";
import { renderDashboard } from "./dashboard";
import { renderGame } from "./game";
import { Preview } from "./Preview";
import { setUpUpdates } from "./updates";

const SAVE_DELAY_MS = 250;
const REFRESH_MS = 30_000;

const $ = <T extends Element = HTMLElement>(selector: string): T => {
  const element = document.querySelector<T>(selector);
  if (!element) throw new Error(`Missing element: ${selector}`);
  return element;
};

const toMinutes = (time: string): number => {
  const [hours, minutes] = time.split(":").map(Number);
  return hours * 60 + minutes;
};
const toTime = (minutes: number): string =>
  `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;

async function main(): Promise<void> {
  let settings = await getSettings();
  const form = document.body;

  // --- Tabs ------------------------------------------------------------

  let preview: Preview | undefined;
  const tabs = document.querySelectorAll<HTMLButtonElement>(".tab");
  const showTab = (name: string): void => {
    for (const tab of tabs) tab.setAttribute("aria-selected", String(tab.dataset.tab === name));
    for (const page of document.querySelectorAll<HTMLElement>(".page")) page.hidden = page.dataset.page !== name;
    if (name === "pet") preview?.resize();
  };
  for (const tab of tabs) tab.addEventListener("click", () => showTab(tab.dataset.tab ?? "dashboard"));

  // --- Toast -----------------------------------------------------------

  let toastTimer: number | undefined;
  const toast = (message: string): void => {
    const element = $("#toast");
    element.textContent = message;
    element.classList.add("is-visible");
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => element.classList.remove("is-visible"), 1800);
  };

  // --- Dashboard -------------------------------------------------------

  const refresh = async (): Promise<void> => {
    try {
      const [history, status] = await Promise.all([getHistory(), reminderStatus()]);
      renderDashboard(history, settings, status);
      renderGame(history, settings.dailyGoal, toast);
    } catch (error) {
      console.error("Could not refresh the dashboard:", error);
    }
  };

  $("#drank").addEventListener("click", async () => {
    await confirmDrink();
    toast("Nice! Glass logged 💧");
  });
  $("#remind").addEventListener("click", async () => {
    await remindMeNow();
    toast("Your pet is on its way 💧");
  });
  $("#pause").addEventListener("click", async () => {
    const status = await reminderStatus();
    await pauseReminders(status.pausedUntil ? 0 : 60);
    toast(status.pausedUntil ? "Reminders resumed" : "Paused for 1 hour");
    await refresh();
  });
  $("#quit").addEventListener("click", () => void quitApp());

  // --- Pet page --------------------------------------------------------

  preview = await Preview.create($("#preview"));
  const picker = $("#characters");
  for (const character of CHARACTERS) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "character";
    button.setAttribute("role", "radio");
    button.dataset.id = character.id;
    button.title = character.tagline;
    const image = document.createElement("img");
    image.alt = "";
    image.src = await preview.thumbnail(character);
    button.append(image, character.name);
    button.addEventListener("click", () => update({ character: character.id }));
    picker.append(button);
  }

  const moodButtons = document.querySelectorAll<HTMLButtonElement>(".segmented button");
  for (const button of moodButtons) {
    button.addEventListener("click", () => {
      const mood = button.dataset.mood as Mood;
      if (!MOODS.includes(mood)) return;
      preview.setMood(mood);
      for (const other of moodButtons) other.classList.toggle("is-active", other === button);
    });
  }

  // --- Form ------------------------------------------------------------

  const field = <T extends HTMLInputElement | HTMLSelectElement>(name: string): T => $<T>(`[name="${name}"]`);

  const render = (): void => {
    const character = characterById(settings.character);
    preview.show(character);
    $("#preview-name").textContent = character.name;
    $("#preview-tagline").textContent = character.tagline;
    for (const button of picker.querySelectorAll<HTMLButtonElement>(".character")) {
      button.setAttribute("aria-checked", String(button.dataset.id === character.id));
    }

    field("scale").value = String(settings.scale);
    $("#scale-value").textContent = `${Math.round(settings.scale * 100)}%`;
    field("reminderMinutes").value = String(settings.reminderMinutes);
    field("escalationMinutes").value = String(settings.escalationMinutes);
    field("dailyGoal").value = String(settings.dailyGoal);
    field("glassMl").value = String(settings.glassMl);
    field("quietStart").value = toTime(settings.quietStart);
    field("quietEnd").value = toTime(settings.quietEnd);
    $("#quiet-range").classList.toggle("is-disabled", !settings.quietHours);
    for (const name of ["startWithWindows", "speechBubbles", "hideInFullScreen", "quietHours"] as const) {
      field<HTMLInputElement>(name).checked = settings[name];
    }
    for (const radio of document.querySelectorAll<HTMLInputElement>('input[name="maxMood"]')) {
      radio.checked = radio.value === settings.maxMood;
    }
  };

  let saveTimer: number | undefined;
  const update = (changes: Partial<Settings>): void => {
    settings = { ...settings, ...changes };
    render();
    void refresh();
    window.clearTimeout(saveTimer);
    saveTimer = window.setTimeout(async () => {
      try {
        await saveSettings(settings);
        toast("Saved ✓");
      } catch (error) {
        toast("Could not save settings");
        console.error(error);
      }
    }, SAVE_DELAY_MS);
  };

  form.addEventListener("input", (event) => {
    const input = event.target as HTMLInputElement | HTMLSelectElement;
    switch (input.name) {
      case "scale":
      case "reminderMinutes":
      case "escalationMinutes":
      case "glassMl":
        update({ [input.name]: Number(input.value) });
        break;
      case "dailyGoal": {
        const goal = Math.round(Number(input.value));
        if (goal >= 1 && goal <= 30) update({ dailyGoal: goal });
        break;
      }
      case "quietStart":
      case "quietEnd":
        if (input.value) update({ [input.name]: toMinutes(input.value) });
        break;
      case "startWithWindows":
      case "speechBubbles":
      case "hideInFullScreen":
      case "quietHours":
        update({ [input.name]: (input as HTMLInputElement).checked });
        break;
      case "maxMood":
        update({ maxMood: input.value as Mood });
        break;
    }
  });

  for (const button of document.querySelectorAll<HTMLButtonElement>("[data-step]")) {
    button.addEventListener("click", () => {
      const goal = Math.min(30, Math.max(1, settings.dailyGoal + Number(button.dataset.step)));
      update({ dailyGoal: goal });
    });
  }

  // --- Live updates ----------------------------------------------------

  await onStatsChanged(() => void refresh());
  await onStatusChanged(() => void refresh());
  await onMoodChanged(() => void refresh());
  window.setInterval(() => void refresh(), REFRESH_MS);

  render();
  await refresh();
  await setUpUpdates(toast);
}

main().catch((error) => console.error("Failed to open the app window:", error));
