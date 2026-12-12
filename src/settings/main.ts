/**
 * The settings window: pick a pet, tune the reminders, see your stats.
 * Changes are saved as soon as they are made; the pet on the desktop picks
 * them up live.
 */
import {
  confirmDrink,
  getDrinks,
  getSettings,
  MOODS,
  onStatsChanged,
  quitApp,
  remindMeNow,
  saveSettings,
  type Mood,
  type Settings,
} from "../shared/bridge";
import { CHARACTERS, characterById } from "../pet/characters";
import { drinksToday, goalStreak, lastDays } from "../shared/stats";
import { Preview } from "./Preview";

const SAVE_DELAY_MS = 250;

const $ = <T extends Element>(selector: string): T => {
  const element = document.querySelector<T>(selector);
  if (!element) throw new Error(`Missing element: ${selector}`);
  return element;
};

async function main(): Promise<void> {
  let settings = await getSettings();
  const form = $<HTMLFormElement>("#settings");
  const preview = await Preview.create($("#preview"));

  // --- Character picker ------------------------------------------------

  const picker = $<HTMLDivElement>("#characters");
  for (const character of CHARACTERS) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "character";
    button.role = "radio";
    button.dataset.id = character.id;
    button.title = character.tagline;
    const image = document.createElement("img");
    image.alt = "";
    image.src = await preview.thumbnail(character);
    button.append(image, character.name);
    button.addEventListener("click", () => update({ character: character.id }));
    picker.append(button);
  }

  // --- Mood preview ----------------------------------------------------

  const chips = document.querySelectorAll<HTMLButtonElement>(".chip");
  for (const chip of chips) {
    chip.addEventListener("click", () => {
      const mood = chip.dataset.mood as Mood;
      if (!MOODS.includes(mood)) return;
      preview.setMood(mood);
      for (const other of chips) other.classList.toggle("is-active", other === chip);
    });
  }

  // --- Form ------------------------------------------------------------

  const render = (): void => {
    const character = characterById(settings.character);
    preview.show(character);
    $("#preview-name").textContent = character.name;
    $("#preview-tagline").textContent = character.tagline;
    for (const button of picker.querySelectorAll<HTMLButtonElement>(".character")) {
      button.setAttribute("aria-checked", String(button.dataset.id === character.id));
    }

    const fields = form.elements;
    (fields.namedItem("scale") as HTMLInputElement).value = String(settings.scale);
    $("#scale-value").textContent = `${Math.round(settings.scale * 100)}%`;
    (fields.namedItem("reminderMinutes") as HTMLSelectElement).value = String(settings.reminderMinutes);
    (fields.namedItem("escalationMinutes") as HTMLSelectElement).value = String(settings.escalationMinutes);
    (fields.namedItem("dailyGoal") as HTMLInputElement).value = String(settings.dailyGoal);
    (fields.namedItem("startWithWindows") as HTMLInputElement).checked = settings.startWithWindows;
    (fields.namedItem("speechBubbles") as HTMLInputElement).checked = settings.speechBubbles;
    for (const radio of form.querySelectorAll<HTMLInputElement>('input[name="maxMood"]')) {
      radio.checked = radio.value === settings.maxMood;
    }
  };

  let saveTimer: number | undefined;
  const update = (changes: Partial<Settings>): void => {
    settings = { ...settings, ...changes };
    render();
    void renderStats();
    window.clearTimeout(saveTimer);
    saveTimer = window.setTimeout(async () => {
      try {
        await saveSettings(settings);
        flash("Saved ✓");
      } catch (error) {
        flash("Could not save settings");
        console.error(error);
      }
    }, SAVE_DELAY_MS);
  };

  form.addEventListener("input", (event) => {
    const field = event.target as HTMLInputElement | HTMLSelectElement;
    switch (field.name) {
      case "scale":
        update({ scale: Number(field.value) });
        break;
      case "reminderMinutes":
      case "escalationMinutes":
        update({ [field.name]: Number(field.value) });
        break;
      case "dailyGoal": {
        const goal = Math.round(Number(field.value));
        if (goal >= 1 && goal <= 30) update({ dailyGoal: goal });
        break;
      }
      case "startWithWindows":
      case "speechBubbles":
        update({ [field.name]: (field as HTMLInputElement).checked });
        break;
      case "maxMood":
        update({ maxMood: field.value as Mood });
        break;
    }
  });
  form.addEventListener("submit", (event) => event.preventDefault());

  // --- Stats -----------------------------------------------------------

  const renderStats = async (): Promise<void> => {
    const drinks = await getDrinks().catch(() => []);
    const goal = settings.dailyGoal;
    const today = drinksToday(drinks);

    $("#today-count").textContent = String(today);
    $<HTMLElement>("#today-ring").style.setProperty("--progress", String(Math.min(1, today / goal)));
    $("#today-label").textContent = `${today} of ${goal} glasses`;
    const streak = goalStreak(drinks, goal);
    $("#streak-count").textContent = `${streak} ${streak === 1 ? "day" : "days"}`;

    const week = lastDays(drinks, 7);
    const most = Math.max(goal, ...week.map((day) => day.count));
    $("#week").replaceChildren(
      ...week.map((day, index) => {
        const column = document.createElement("div");
        column.className = index === week.length - 1 ? "day today" : "day";
        column.title = `${day.count} glasses`;
        const bar = document.createElement("div");
        bar.className = day.count >= goal ? "bar met" : "bar";
        bar.style.height = `${(day.count / most) * 80}%`;
        const label = document.createElement("span");
        label.textContent = day.date.toLocaleDateString(undefined, { weekday: "narrow" });
        column.append(bar, label);
        return column;
      }),
    );
  };

  // --- Actions ---------------------------------------------------------

  const flash = (message: string): void => {
    const saved = $("#saved");
    saved.textContent = message;
    window.setTimeout(() => {
      if (saved.textContent === message) saved.textContent = "";
    }, 2000);
  };

  $("#drank").addEventListener("click", () => void confirmDrink());
  $("#remind").addEventListener("click", async () => {
    await remindMeNow();
    flash("Your pet is on its way 💧");
  });
  $("#quit").addEventListener("click", () => void quitApp());

  await onStatsChanged(() => void renderStats());
  render();
  await renderStats();
}

main().catch((error) => console.error("Failed to open the settings:", error));
