/**
 * The "Your water plan" card: three questions (daily goal, hours at the
 * computer, how much per drink) that work out how often the pet reminds
 * you. The first time, the questions open one by one; afterwards every
 * change updates the plan live.
 */
import type { Settings } from "../shared/bridge";
import { L, num, tr } from "../shared/i18n";
import {
  dayHours,
  duration,
  goalFromWeight,
  litres,
  makePlan,
  type Plan,
  servingFor,
  sipsFor,
  windowMinutes,
} from "../shared/plan";

const GOALS_L = [1.5, 2, 2.5, 3, 3.5];
const SERVINGS_ML = [100, 150, 200, 250, 300, 500];

const $ = <T extends Element = HTMLElement>(selector: string): T => {
  const element = document.querySelector<T>(selector);
  if (!element) throw new Error(`Missing element: ${selector}`);
  return element;
};

const toTime = (minutes: number): string =>
  `${String(Math.floor(minutes / 60) % 24).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
const toMinutes = (time: string): number => {
  const [hours, minutes] = time.split(":").map(Number);
  return hours * 60 + minutes;
};

interface Draft {
  goalMl: number;
  start: number;
  end: number;
  servingMl: number;
}

/** The plan as the settings hold it (or a sensible start for a new one). */
function draftFrom(settings: Settings): Draft {
  return {
    ...dayHours(settings),
    goalMl: settings.goalMl || settings.dailyGoal * settings.glassMl,
    servingMl: settings.glassMl,
  };
}

/** The plan in a sentence, or how far it gets when the goal doesn't fit in the day. */
function summary({ goalMl, start, end, servingMl }: Draft, plan: Plan): string {
  const allDay = start === end;
  const [from, to] = [toTime(start), toTime(end)];
  const gap = duration(plan.interval);
  if (plan.fits === 0) {
    return L(`No reminder fits between ${from} and ${to}.`, `Nenhum lembrete cabe entre ${from} e ${to}.`);
  }
  if (plan.fits < plan.drinks) {
    const reached = litres(plan.fits * servingMl);
    const one = plan.fits === 1;
    return L(
      `Only ${plan.fits} ${one ? "drink" : "drinks"} of ${servingMl} ml ${one ? "fits" : "fit"} ` +
        `${allDay ? "in the whole day" : `between ${from} and ${to}`}: ${reached} of your ${litres(goalMl)}.`,
      `Só ${one ? "cabe" : "cabem"} ${plan.fits} ${one ? "dose" : "doses"} de ${servingMl} ml ` +
        `${allDay ? "no dia todo" : `entre ${from} e ${to}`}: ${reached} dos seus ${litres(goalMl)}.`,
    );
  }
  const total = litres(plan.totalMl);
  return allDay
    ? L(
        `Drink ${servingMl} ml every ${gap}, all day, and you'll reach ${total}.`,
        `Beba ${servingMl} ml a cada ${gap}, o dia todo, e você chega a ${total}.`,
      )
    : L(
        `Drink ${servingMl} ml every ${gap} between ${from} and ${to} and you'll reach ${total} by the end of your day.`,
        `Beba ${servingMl} ml a cada ${gap} entre ${from} e ${to} e você chega a ${total} no fim do seu dia.`,
      );
}

/**
 * Wires the card up. Returns a function that redraws it from the current
 * settings, and one that sets the daily goal (from the profile).
 */
export function setUpPlan(
  settings: () => Settings,
  update: (changes: Partial<Settings>, quiet?: boolean) => void,
  toast: (message: string) => void,
): { render: () => void; setGoal: (goalMl: number) => void } {
  const card = $("#plan");
  const steps = [...card.querySelectorAll<HTMLElement>(".plan-step")];
  const result = $("#plan-result");
  const next = $<HTMLButtonElement>("#plan-next");
  const field = <T extends HTMLInputElement | HTMLSelectElement>(name: string): T =>
    card.querySelector<T>(`[name="${name}"]`)!;

  // The first time through, questions open one at a time.
  let wizardStep = 1;

  const apply = (draft: Draft, quiet = true): void => {
    const plan = makePlan(draft);
    update(
      {
        goalMl: draft.goalMl,
        glassMl: draft.servingMl,
        dailyGoal: plan.drinks,
        reminderMinutes: plan.interval,
        quietHours: true,
        quietStart: draft.end,
        quietEnd: draft.start,
      },
      quiet,
    );
  };
  const change = (changes: Partial<Draft>): void => apply({ ...draftFrom(settings()), ...changes });

  // Inputs in this card are handled here, not by the generic settings form.
  card.addEventListener("input", (event) => event.stopPropagation());
  card.addEventListener("change", (event) => {
    event.stopPropagation();
    const input = event.target as HTMLInputElement | HTMLSelectElement;
    const value = Number(input.value);
    switch (input.name) {
      case "waterReminders": {
        const on = (input as HTMLInputElement).checked;
        update({ waterReminders: on, planned: settings().planned || !on });
        toast(on ? "Water reminders on 💧" : "Water reminders off: just the pet now 🐾");
        break;
      }
      case "goalL":
        if (value >= 0.5 && value <= 6) change({ goalMl: Math.round(value * 1000) });
        break;
      case "dayStart":
      case "dayEnd":
        if (input.value) change({ [input.name === "dayStart" ? "start" : "end"]: toMinutes(input.value) });
        break;
      case "servingMl":
        if (value >= 25 && value <= 1000) change({ servingMl: Math.round(value) });
        break;
      case "reminderMinutes": {
        const draft = draftFrom(settings());
        change({ servingMl: servingFor(draft.goalMl, windowMinutes(draft.start, draft.end), value) });
        break;
      }
    }
  });

  next.addEventListener("click", () => {
    if (wizardStep < 3) {
      wizardStep += 1;
      apply(draftFrom(settings()));
      render();
      steps[wizardStep - 1]?.querySelector<HTMLInputElement>("input")?.focus();
      return;
    }
    update({ planned: true, waterReminders: true });
    toast("Plan saved! Your pet knows what to do 💧");
  });
  $("#plan-skip").addEventListener("click", () => {
    update({ planned: true, waterReminders: false });
    toast("No reminders: your pet will just keep you company 🐾");
  });

  const chip = (label: string, pressed: boolean, onClick: () => void): HTMLButtonElement => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "chip";
    button.textContent = label;
    button.setAttribute("aria-pressed", String(pressed));
    button.addEventListener("click", onClick);
    return button;
  };

  const setValue = (name: string, value: string): void => {
    const input = field(name);
    if (document.activeElement !== input) input.value = value;
  };

  function render(): void {
    const current = settings();
    const draft = draftFrom(current);
    const plan = makePlan(draft);
    const wizard = !current.planned;
    if (!wizard) wizardStep = 3;

    card.classList.toggle("is-off", !current.waterReminders && current.planned);
    $("#plan-off").hidden = current.waterReminders || !current.planned;
    field<HTMLInputElement>("waterReminders").checked = current.waterReminders;
    $("#plan-actions").hidden = !wizard;
    next.textContent = tr(wizardStep < 3 ? "Next →" : "Start reminders ✓");
    steps.forEach((step, index) => {
      step.hidden = index + 1 > wizardStep;
      step.classList.toggle("is-done", index + 1 < wizardStep || !wizard);
    });
    result.hidden = wizardStep < 3;

    // 1. Goal.
    setValue("goalL", String(draft.goalMl / 1000));
    $("#goal-chips").replaceChildren(
      ...GOALS_L.map((l) => chip(`${num(l, 1)} L`, draft.goalMl === l * 1000, () => change({ goalMl: l * 1000 }))),
    );
    const weight = current.profile.weightKg;
    $("#goal-hint").textContent = weight
      ? L(
          `For ${weight} kg, about ${litres(goalFromWeight(weight))} a day is a good target.`,
          `Para ${weight} kg, cerca de ${litres(goalFromWeight(weight))} por dia é uma boa meta.`,
        )
      : tr("Tip: about 35 ml per kg of body weight. Add your weight in your profile for a suggestion.");

    // 2. Hours.
    setValue("dayStart", toTime(draft.start));
    setValue("dayEnd", toTime(draft.end));

    // 3. Per drink.
    setValue("servingMl", String(draft.servingMl));
    const [few, many] = sipsFor(draft.servingMl);
    $("#serving-chips").replaceChildren(
      ...SERVINGS_ML.map((ml) => chip(`${ml} ml`, draft.servingMl === ml, () => change({ servingMl: ml }))),
    );
    $("#serving-hint").textContent = L(
      `That's about ${few}–${many} sips (a 250 ml glass is 8 to 12).`,
      `Isso dá uns ${few}–${many} goles (um copo de 250 ml tem de 8 a 12).`,
    );

    // Result.
    $("#plan-drinks").textContent = String(plan.fits);
    $("#plan-interval").textContent = duration(plan.interval);
    $("#plan-serving").textContent = `${draft.servingMl} ml`;
    $("#plan-sips").textContent = L(`≈ ${few}–${many} sips each time`, `≈ ${few}–${many} goles por vez`);
    $("#plan-summary").textContent = summary(draft, plan);
    // A gap that isn't on the list gets an entry of its own, instead of showing one that isn't true.
    const gaps = field<HTMLSelectElement>("reminderMinutes");
    const own = $<HTMLOptionElement>("#plan-gap");
    const listed = [...gaps.options].some((option) => option !== own && Number(option.value) === plan.interval);
    own.hidden = listed;
    own.value = listed ? "" : String(plan.interval);
    own.textContent = listed ? "" : L(`Every ${duration(plan.interval)}`, `A cada ${duration(plan.interval)}`);
    gaps.value = String(plan.interval);

    const warning = $("#plan-warning");
    const suggested = plan.suggestedServingMl;
    const short = plan.fits < plan.drinks;
    warning.hidden = plan.pace === "ok" && !short;
    if (!warning.hidden) {
      warning.textContent = short
        ? suggested
          ? L("Drinking more each time gets you to your goal. ", "Bebendo mais por vez, você chega na meta. ")
          : L(
              "Your goal doesn't fit in these hours. Try a longer day or a smaller goal.",
              "Sua meta não cabe nesse horário. Tente um dia mais longo ou uma meta menor.",
            )
        : plan.pace === "often"
          ? L(
              `A reminder every ${duration(plan.interval)} gets tiring. Drinking a bit more each time spaces them out. `,
              `Um lembrete a cada ${duration(plan.interval)} cansa. Beber um pouco mais por vez espaça os lembretes. `,
            )
          : L(
              `${duration(plan.interval)} between drinks is a long wait. Smaller drinks more often are easier on you. `,
              `${duration(plan.interval)} entre um gole e outro é muito tempo. Doses menores e mais frequentes são mais leves. `,
            );
      if (suggested && suggested !== draft.servingMl) {
        const fix = document.createElement("button");
        fix.type = "button";
        fix.className = "btn secondary";
        fix.textContent = `${L("Use", "Usar")} ${suggested} ml`;
        fix.addEventListener("click", () => change({ servingMl: suggested }));
        warning.append(fix);
      }
    }
  }

  return { render, setGoal: (goalMl) => change({ goalMl }) };
}

/** Hooks up the dashboard banner shown until the plan is set up. */
export function setUpBanner(
  update: (changes: Partial<Settings>) => void,
  openPlan: () => void,
): (settings: Settings) => void {
  $("#setup-start").addEventListener("click", openPlan);
  $("#setup-skip").addEventListener("click", () => update({ planned: true, waterReminders: false }));
  return (settings) => {
    $("#setup-banner").hidden = settings.planned;
  };
}
