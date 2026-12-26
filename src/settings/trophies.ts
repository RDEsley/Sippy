/** The trophies on the profile page: every one there is, as medals or just by name. */
import { L, num, tr } from "../shared/i18n";
import { trophyRarity, type Achievement, type TrophyRarity } from "../shared/progress";
import { rarityName } from "../shared/rarity";
import { element } from "./dom";

const VIEW_KEY = "pdsw.trophy-view";

const $ = (id: string): HTMLElement => {
  const found = document.getElementById(id);
  if (!found) throw new Error(`Missing element: #${id}`);
  return found;
};

const trophyRarityName = (rarity: TrophyRarity): string =>
  rarity === "impossible" ? L("Impossible", "Impossível") : rarityName(rarity);

const isSimple = (): boolean => localStorage.getItem(VIEW_KEY) === "simple";

/** What the list shows now, to draw it again when the view changes. */
let shown: readonly Achievement[] = [];

/** Yours first, from the rarest; then what's left, from the easiest. */
export function sortTrophies(list: readonly Achievement[]): Achievement[] {
  return [...list].sort(
    (a, b) => Number(b.unlocked) - Number(a.unlocked) || (a.unlocked ? a.rate - b.rate : b.rate - a.rate),
  );
}

function trophyCard(trophy: Achievement, simple: boolean): HTMLElement {
  const rarity = trophyRarity(trophy.rate);
  const state = `rarity-${rarity} ${trophy.unlocked ? "unlocked" : "locked"}`;
  const card = element("div", simple ? `trophy-name ${state}` : `trophy ${state}`);
  card.setAttribute("role", "listitem");
  // How to get it, and our estimate of how many players do.
  card.title = `${tr(trophy.description)}\n${trophyRarityName(rarity)} · ${num(trophy.rate, 2)}%`;
  if (simple) {
    card.textContent = tr(trophy.name);
    return card;
  }
  card.append(element("div", "medal", trophy.unlocked ? trophy.icon : "🔒"), element("strong", "", tr(trophy.name)));
  if (!trophy.unlocked && trophy.progress) {
    const bar = element("div", "quest-bar");
    const filled = element("span", "");
    filled.style.width = `${trophy.progress * 100}%`;
    bar.append(filled);
    card.append(bar);
  }
  return card;
}

export function renderTrophies(list: readonly Achievement[]): void {
  shown = list;
  const simple = isSimple();
  const unlocked = list.filter((trophy) => trophy.unlocked).length;
  $("trophies-label").textContent = L(`${unlocked} of ${list.length}`, `${unlocked} de ${list.length}`);
  const box = $("trophies");
  const scrolled = box.scrollTop; // The page refreshes on its own: stay where they were.
  box.classList.toggle("is-simple", simple);
  box.replaceChildren(...sortTrophies(list).map((trophy) => trophyCard(trophy, simple)));
  box.scrollTop = scrolled;
}

/** The buttons above the trophies. The choice is remembered. */
export function setUpTrophyView(): void {
  const buttons = document.querySelectorAll<HTMLButtonElement>("#trophy-view button");
  const press = (): void => {
    for (const button of buttons)
      button.setAttribute("aria-pressed", String((button.dataset.view === "simple") === isSimple()));
  };
  for (const button of buttons)
    button.addEventListener("click", () => {
      localStorage.setItem(VIEW_KEY, button.dataset.view ?? "full");
      press();
      $("trophies").scrollTop = 0;
      renderTrophies(shown);
    });
  press();
}
