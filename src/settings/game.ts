/** Renders the game layer: player level, daily quests and trophies. */
import type { Bag, History, Settings, Wallet } from "../shared/bridge";
import {
  achievements,
  dailyQuests,
  experience,
  levelFor,
  trophyRarity,
  weeklyQuests,
  type Quest,
  type TrophyRarity,
} from "../shared/progress";
import { rarityName } from "../shared/rarity";
import { waitingChest } from "./bag";
import { chestArt, type ChestKind } from "./chestArt";
import { element } from "./dom";
import { drinksToday } from "../shared/stats";
import { L, num, tr } from "../shared/i18n";

/** Achievements already celebrated, so each one only pops up once. */
const SEEN_KEY = "pdsw.seen-achievements";
const LEVEL_KEY = "pdsw.level";

const $ = (id: string): HTMLElement => {
  const found = document.getElementById(id);
  if (!found) throw new Error(`Missing element: #${id}`);
  return found;
};

export interface GameState {
  level: number;
  /** Ids of unlocked trophies. */
  trophies: Set<string>;
}

const trophyRarityName = (rarity: TrophyRarity): string =>
  rarity === "impossible" ? L("Impossible", "Impossível") : rarityName(rarity);

/** Which trophies the page shows. */
const trophyFilter = (): string =>
  document.querySelector<HTMLElement>('#trophy-filter [aria-pressed="true"]')?.dataset.show ?? "all";

/** The buttons above the trophies. `render` draws the page again. */
export function setUpTrophyFilter(render: () => void): void {
  const buttons = document.querySelectorAll<HTMLButtonElement>("#trophy-filter button");
  for (const button of buttons)
    button.addEventListener("click", () => {
      for (const other of buttons) other.setAttribute("aria-pressed", String(other === button));
      render();
    });
}

export function renderGame(
  history: History,
  settings: Settings,
  toast: (message: string) => void,
  wallet?: Wallet | null,
): GameState {
  const goal = settings.dailyGoal;
  // Player card.
  const level = levelFor(experience(history, goal));
  const name = settings.profile.name.trim();
  const avatar = element("span", "", name ? `${settings.profile.avatar} ` : "");
  avatar.dataset.emoji = ""; // Theirs, as they picked it.
  $("player-name").replaceChildren(avatar, name || `${L("Level", "Nível")} ${level.level}`);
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
  const midnight = new Date();
  midnight.setHours(24, 0, 0, 0);
  const monday = new Date(midnight);
  monday.setDate(monday.getDate() + ((8 - monday.getDay()) % 7));
  renderBoard("quests", dailyQuests(history, goal), midnight, { xp: 100, drops: 40 }, (quest) =>
    quest.id === "goal" ? 20 : 10,
  );
  renderBoard("weekly", weeklyQuests(history, goal), monday, { xp: 300, drops: 150 }, () => 50);

  // Trophies.
  // From the ones almost everybody has to the one almost nobody will.
  const list = achievements(history, goal, wallet).sort((a, b) => b.rate - a.rate);
  const unlocked = list.filter((achievement) => achievement.unlocked);
  $("trophies-label").textContent = L(
    `${unlocked.length} of ${list.length} unlocked. The percentages are our estimate of how many players get each one.`,
    `${unlocked.length} de ${list.length} desbloqueados. As porcentagens são uma estimativa nossa de quantos jogadores conseguem cada um.`,
  );
  const show = trophyFilter();
  // "Closest": what's left, starting with the ones that are almost there.
  const shown =
    show === "unlocked"
      ? unlocked
      : show === "next"
        ? list.filter((one) => !one.unlocked).sort((a, b) => (b.progress ?? 0) - (a.progress ?? 0))
        : list;
  const nothing = element(
    "p",
    "empty",
    show === "next" ? tr("You have every trophy!") : tr("Your trophies will show up here."),
  );
  $("trophies").replaceChildren(
    ...(shown.length ? [] : [nothing]),
    ...shown.map((achievement) => {
      const card = document.createElement("article");
      const rarity = trophyRarity(achievement.rate);
      card.className = `trophy rarity-${rarity} ${achievement.unlocked ? "unlocked" : "locked"}`;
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
      const odds = element("div", "trophy-odds");
      odds.append(element("b", "", trophyRarityName(rarity)), element("span", "", `${num(achievement.rate, 2)}%`));
      card.append(odds);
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
  localStorage.setItem(
    SEEN_KEY,
    JSON.stringify([...new Set([...seen, ...unlocked.map((achievement) => achievement.id)])]),
  );

  return { level: level.level, trophies: new Set(unlocked.map((achievement) => achievement.id)) };
}

/** Quest titles, with the one that has the daily goal in it. */
function questTitle(title: string): string {
  const goal = /^Drink (\d+) glasses$/.exec(title);
  return goal ? L(title, `Beba ${goal[1]} copos`) : tr(title);
}

interface Prize {
  xp: number;
  drops: number;
}

/** Quests that were done the last time each board was drawn: new ones pop. */
const doneBefore = new Map<string, Set<string>>();

/** The chests waiting, and how to open one: the shop knows it a bit later than the quests. */
let chests: { bag?: Bag; open?: (kind: ChestKind) => void } = {};
export function setChests(bag: Bag | undefined, open: (kind: ChestKind) => void): void {
  chests = { bag, open };
  for (const id of ["quests", "weekly"]) drawChest(id);
}

/** The chest at the end of a board: closed, waiting for a click, or already opened. */
function drawChest(id: string): void {
  const chest = document.querySelector<HTMLButtonElement>(`#${id}-track .chest`);
  if (!chest) return;
  const kind: ChestKind = id === "weekly" ? "weekly" : "daily";
  const earned = $(`${id}-track`).classList.contains("open");
  const ready = earned && !!waitingChest(chests.bag, kind);
  chest.disabled = !ready;
  chest.classList.toggle("is-ready", ready);
  chest.querySelector(".chest-word")!.textContent = ready
    ? L("Open!", "Abrir!")
    : earned
      ? L("Opened ✓", "Aberto ✓")
      : "";
  if (earned)
    $(`${id}-label`).textContent = ready
      ? tr("Your chest is here! Open it.")
      : tr("All done! Come back for new quests.");
}

/**
 * A board of quests: how long is left, the way to the chest (one step per
 * quest) and a card for each. The rewards are paid on their own (shop.ts);
 * the drops shown here match wallet.rs.
 */
function renderBoard(id: string, quests: Quest[], ends: Date, chest: Prize, drops: (quest: Quest) => number): void {
  const isDone = (quest: Quest): boolean => quest.value >= quest.target;
  const done = quests.filter(isDone);
  const left = quests.length - done.length;
  const before = doneBefore.get(id);
  const isNew = (quest: Quest): boolean => !!before && isDone(quest) && !before.has(quest.id);
  doneBefore.set(id, new Set(done.map((quest) => quest.id)));

  $(`${id}-left`).textContent = `⏳ ${timeLeft(ends.getTime() - Date.now())}`;
  $(`${id}-label`).textContent =
    left === 0
      ? tr("Your chest is here! Open it.")
      : left === 1
        ? tr("Just one more to open the chest!")
        : L(`Finish ${left} more to open the chest`, `Termine mais ${left} pra abrir o baú`);

  const track = $(`${id}-track`);
  track.classList.toggle("open", left === 0);
  track.innerHTML = `<div class="track-steps" role="img"></div><button type="button" class="chest"><span class="chest-icon"></span><span class="chest-word"></span><span class="prizes"></span></button>`;
  track
    .querySelector(".track-steps")!
    .setAttribute(
      "aria-label",
      L(`${done.length} of ${quests.length} done`, `${done.length} de ${quests.length} feitas`),
    );
  track.querySelector(".track-steps")!.replaceChildren(
    ...quests.map((_, step) => {
      const mark = document.createElement("i");
      if (step < done.length) mark.className = "reached";
      return mark;
    }),
  );
  const kind: ChestKind = id === "weekly" ? "weekly" : "daily";
  track.querySelector(".chest-icon")!.innerHTML = chestArt(kind);
  const box = track.querySelector(".chest")!;
  box.setAttribute("aria-label", kind === "weekly" ? L("Weekly chest", "Baú semanal") : L("Daily chest", "Baú diário"));
  box.addEventListener("click", () => chests.open?.(kind));
  track.querySelector(".prizes")!.replaceChildren(...prizeChips(chest));
  track.querySelector(".chest")!.classList.toggle("pop", left === 0 && quests.some(isNew));
  drawChest(id);
  $(id).replaceChildren(...quests.map((quest) => questItem(quest, drops(quest), isNew(quest))));
}

/** "6 h 20 min", or "3 days" when there's more than a day left. */
function timeLeft(ms: number): string {
  const minutes = Math.max(1, Math.ceil(ms / 60_000));
  const days = Math.floor(minutes / 1440);
  const hours = Math.floor(minutes / 60);
  if (days >= 1)
    return `${days} ${L(days === 1 ? "day" : "days", days === 1 ? "dia" : "dias")} ${Math.floor((minutes % 1440) / 60)} h`;
  return hours >= 1 ? `${hours} h ${minutes % 60} min` : `${minutes} min`;
}

function prizeChips({ xp, drops }: Prize): HTMLElement[] {
  return [
    [`+${xp} XP`, "prize xp"],
    [`+${drops} 💧`, "prize"],
  ].map(([text, className]) => {
    const chip = document.createElement("span");
    chip.className = className;
    chip.textContent = text;
    return chip;
  });
}

function questItem(quest: Quest, drops: number, isNew: boolean): HTMLLIElement {
  const done = quest.value >= quest.target;
  const item = document.createElement("li");
  item.className = `quest${done ? " done" : ""}${isNew ? " pop" : ""}`;
  item.innerHTML = `
    <div class="quest-head"><span class="quest-icon"></span><span class="quest-title"></span></div>
    <div class="quest-progress"><div class="quest-bar"><span></span></div><span class="quest-count"></span></div>
    <div class="prizes"></div>`;
  item.querySelector(".quest-icon")!.textContent = quest.icon;
  item.querySelector(".quest-title")!.textContent = questTitle(quest.title);
  item.querySelector<HTMLElement>(".quest-bar span")!.style.width = `${(quest.value / quest.target) * 100}%`;
  item.querySelector(".quest-count")!.textContent = done ? tr("Done!") : `${quest.value}/${quest.target}`;
  item.querySelector(".prizes")!.replaceChildren(...prizeChips({ xp: quest.xp, drops }));
  return item;
}
