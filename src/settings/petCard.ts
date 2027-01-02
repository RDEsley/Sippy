/** The Pet page's cards about the chosen pet: its mood, its level and what it unlocks, its hobbies and its ultimate. */
import type { History, Mood, Settings } from "../shared/bridge";
import { L, tr } from "../shared/i18n";
import { PASSIVES } from "../shared/passives";
import { hasUnlocked, MAX_PET_LEVEL, PET_UNLOCKS, petLevel, timeTogether, type PetUnlock } from "../shared/petLevel";
import { characterById } from "../pet/characters";
import { fidgetNames } from "../pet/fidgets";
import { actionsFor, LAB_FACES, type LabMove } from "../pet/labActions";
import { formHobbies, movesOf, type Move } from "../pet/moves";
import type { TestMove } from "../pet/Pet";
import { iconElement } from "../shared/icons";
import { element } from "./dom";
import { petExtras } from "./petExtras";
import { LEVELS_PER_TAIL, MAX_TAILS, tailsAt } from "../pet/foxBody";

const $ = (id: string): HTMLElement => {
  const found = document.getElementById(id);
  if (!found) throw new Error(`Missing element: #${id}`);
  return found;
};

/** The grand finale isn't mentioned anywhere until the pet can do it. */
const isSecret = (unlock: PetUnlock, level: number): boolean => unlock.id === "finale" && level < unlock.level;
const SECRET = "Something only a master pet knows. Reach level 99 to find out.";

export function renderPetLevel(history: History, settings: Settings): void {
  const pet = characterById(settings.character);
  const level = petLevel(history.petTime?.[pet.id]);

  const badge = $("pet-level-badge");
  badge.textContent = String(level.level);
  badge.classList.toggle("master", level.mastered);

  // A mastered pet's name shines, like a legendary card.
  const name = element("span", level.mastered ? "legendary" : "", pet.name);
  const rank = level.mastered ? L("Master", "Mestre") : `${L("Level", "Nível")} ${level.level}`;
  $("pet-level-name").replaceChildren(name, ` · ${rank}`);
  $("preview-name").classList.toggle("legendary", level.mastered);
  $("pet-level-progress").style.width = `${level.mastered ? 100 : (level.into / level.needed) * 100}%`;
  const together = timeTogether(level.minutes);
  $("pet-level-time").textContent = level.mastered
    ? L(`${together} together. Mastered!`, `${together} juntos. Dominado!`)
    : L(
        `${together} together · ${Math.ceil(level.needed - level.into)} min to level ${level.level + 1}`,
        `${together} juntos · faltam ${Math.ceil(level.needed - level.into)} min pro nível ${level.level + 1}`,
      );

  const next = PET_UNLOCKS.find((unlock) => level.level < unlock.level);
  const drawn = [...$("pet-unlocks").children];
  const focused = drawn.indexOf(document.activeElement!);
  const pointed = focused >= 0 ? focused : drawn.findIndex((item) => item.matches(":hover"));
  $("pet-unlocks").replaceChildren(
    ...PET_UNLOCKS.map((unlock) => {
      const open = level.level >= unlock.level;
      const item = document.createElement("li");
      item.className = open ? "" : unlock === next ? "next" : "locked";
      const secret = isSecret(unlock, level.level);
      item.innerHTML = `<span class="unlock-dot"></span><strong></strong><small></small>`;
      item.querySelector(".unlock-dot")!.textContent = secret ? "❔" : unlock.icon;
      item.querySelector("strong")!.textContent = secret ? "???" : tr(unlock.name);
      item.querySelector("small")!.textContent = open ? "✓" : `${L("Lv", "Nv")} ${unlock.level}`;
      item.tabIndex = 0;
      return item;
    }),
  );
  // What the next one does, or the one you're pointing at.
  const hint = $("pet-next-unlock");
  const explain = (unlock: PetUnlock): void => {
    hint.textContent = tr(isSecret(unlock, level.level) ? SECRET : unlock.description);
  };
  const rest = (): void => explain(next ?? PET_UNLOCKS[PET_UNLOCKS.length - 1]);
  [...$("pet-unlocks").children].forEach((item, index) => {
    for (const event of ["pointerenter", "focus"]) item.addEventListener(event, () => explain(PET_UNLOCKS[index]));
    for (const event of ["pointerleave", "blur"]) item.addEventListener(event, rest);
  });
  // Drawn again under the mouse or the keyboard: it keeps explaining the same one.
  if (focused >= 0) ($("pet-unlocks").children[focused] as HTMLElement).focus({ preventScroll: true });
  if (pointed >= 0) explain(PET_UNLOCKS[pointed]);
  else rest();
}

const MOOD_LOOK: Record<Mood, { face: string; name: string; meaning: string }> = {
  calm: { face: "😌", name: "Calm", meaning: "All good, no water needed right now." },
  reminding: { face: "🥤", name: "Reminding", meaning: "It's time to drink some water." },
  pouting: { face: "😗", name: "Pouting", meaning: "It's been waiting a while for you to drink." },
  mischievous: { face: "😏", name: "Cheeky", meaning: "Tired of waiting: it's up to mischief until you drink." },
  hungry: { face: "😠", name: "Furious", meaning: "Drink now, or it eats your cursor." },
};

/** The badge over the preview: the mood the pet is in on the desktop. Hovering says what it means. */
export function renderMood(mood: Mood): void {
  const look = MOOD_LOOK[mood];
  $("mood-face").textContent = look.face;
  $("mood-badge").setAttribute("aria-label", `${tr("Mood")}: ${tr(look.name)}`);
  $("mood-name").textContent = tr(look.name);
  $("mood-line").textContent = tr(look.meaning);
}

function describe(move: Move, className: string): HTMLElement {
  const text = document.createElement("div");
  text.className = className;
  text.innerHTML = "<strong></strong><small></small>";
  text.querySelector("strong")!.textContent = tr(move.name);
  text.querySelector("small")!.textContent = tr(move.description);
  return text;
}

function icon(move: { icon: string }): HTMLElement {
  const picture = element("span", "move-icon", move.icon);
  picture.setAttribute("aria-hidden", "true");
  return picture;
}

/** What the pet does for you just by being there: its name, and an "i" that explains it. */
function renderPassive(id: string): void {
  const passive = PASSIVES[id];
  const box = $("pet-passive");
  box.hidden = !passive;
  if (!passive) return;
  const info = element("button", "passive-info", "i");
  info.type = "button";
  info.setAttribute("aria-label", L("What this passive does", "O que esta passiva faz"));
  info.setAttribute("aria-describedby", "passive-tip");
  const tip = element("span", "passive-tip");
  tip.id = "passive-tip";
  tip.setAttribute("role", "tooltip");
  tip.append(element("strong", "", L("Passive · always on", "Passiva · sempre ativa")), tr(passive.description));
  box.replaceChildren(element("strong", "", tr(passive.name)), info, tip);
}

function button(label: string, className: string, onClick: () => void): HTMLButtonElement {
  const node = element("button", className, label);
  node.type = "button";
  node.addEventListener("click", onClick);
  return node;
}

const HOBBY_PACE = [
  "Hobbies are off. Turn them on in Behavior.",
  "It happens on its own, about 12 times a day.",
  "It happens on its own, about 24 times a day.",
];

/** The hobbies of the pet, in all its shapes. */
const hobbiesOf = (id: string): Move[] => [...movesOf(id).hobbies, ...(formHobbies(id) ?? [])];

const subHobbiesOf = (id: string): readonly Move[] => movesOf(id).subHobbies ?? [];

const SUB_HOBBY_PACE = [
  "Hobbies are off. Turn them on in Behavior.",
  "A little game it plays on its own, every few minutes.",
  "A little game it plays on its own, every few minutes.",
];

/** One tile per move, for the test lab. */
function hobbyTiles(moves: readonly Move[]): HTMLElement[] {
  return moves.map((hobby) => {
    const item = document.createElement("li");
    item.append(icon(hobby), describe(hobby, "move-text"));
    item.title = tr(hobby.description); // Long ones are cut short.
    return item;
  });
}

/** Which move is showing its description: the hobbies first, then the ultimate. */
let openMove: number | null = null;
let openMovePet = "";
/** The card is showing the sub hobbies, for a pet that has them. */
let showingSubs = false;

/** The hobbies and the ultimate, which all happen on their own. A click tells what each one is. */
export function renderMoves(
  history: History,
  settings: Settings,
  /** Tester mode: a click also plays it on the desktop. */
  play: (move: "special" | "finale" | { hobby: number } | { sub: number }) => void,
): void {
  if (openMovePet !== settings.character) {
    openMove = null;
    showingSubs = false;
  }
  openMovePet = settings.character;
  const subs = subHobbiesOf(settings.character);
  const hobbies = showingSubs ? [...subs] : hobbiesOf(settings.character);
  const { ultimate } = movesOf(settings.character);
  const level = settings.testerMode ? MAX_PET_LEVEL : petLevel(history.petTime?.[settings.character]).level;
  const learned = hasUnlocked(level, "special");
  const needed = PET_UNLOCKS.find(({ id }) => id === "special")!.level;
  const paces = showingSubs ? SUB_HOBBY_PACE : HOBBY_PACE;
  const hobbyPace = tr(paces[settings.hobbies] ?? paces[1]);
  // The ultimate lives with the hobbies: the sub hobbies are just games.
  const listed = showingSubs ? hobbies : [...hobbies, ultimate];
  const tabs = $("move-tabs");
  tabs.hidden = subs.length === 0;
  const tabFocused = [...tabs.children].indexOf(document.activeElement as Element);
  tabs.replaceChildren(
    ...["Hobbies", "Sub hobbies"].map((label, index) => {
      const tab = button(tr(label), "move-tab", () => {
        if (showingSubs === (index === 1)) return;
        showingSubs = index === 1;
        openMove = null;
        renderMoves(history, settings, play);
      });
      tab.setAttribute("aria-pressed", String(showingSubs === (index === 1)));
      return tab;
    }),
  );
  (tabs.children[tabFocused] as HTMLElement | undefined)?.focus({ preventScroll: true });
  const ultimatePace = !learned
    ? L(`Your pet learns it at level ${needed}.`, `Seu pet aprende no nível ${needed}.`)
    : settings.speechBubbles
      ? tr("Your pet asks once a day whether you want to see it.")
      : tr("Turn on speech bubbles, and your pet will ask whether you want to see it.");

  renderPassive(settings.character);
  const about = $("move-about");
  const buttons = listed.map((move, index) => {
    const isUltimate = !showingSubs && index === hobbies.length;
    const tile = button("", "move", () => {
      const tester = !!settings.testerMode;
      openMove = openMove === index && !tester ? null : index;
      show();
      if (tester) play(isUltimate ? "special" : showingSubs ? { sub: index } : { hobby: index });
    });
    tile.setAttribute("aria-controls", "move-about");
    const name = document.createElement("strong");
    name.textContent = tr(move.name);
    tile.append(icon(move), name);
    if (settings.testerMode) {
      tile.classList.add("plays");
      tile.title = L("Tester mode: plays it on your desktop", "Modo teste: faz na sua área de trabalho");
    }
    if (isUltimate) {
      tile.classList.add("is-ultimate");
      tile.classList.toggle("locked", !learned);
      const tag = document.createElement("small");
      tag.textContent = learned ? "Ultimate" : `🔒 ${L("Lv", "Nv")} ${needed}`;
      tile.append(tag);
    } else tile.classList.toggle("is-off", settings.hobbies === 0);
    return tile;
  });
  const show = (): void => {
    buttons.forEach((tile, index) => tile.setAttribute("aria-expanded", String(index === openMove)));
    if (openMove === null) {
      about.textContent = settings.testerMode
        ? L("🧪 Click one to see it on your desktop.", "🧪 Clique em um pra ver na sua área de trabalho.")
        : tr("Click one to see what it is.");
      return;
    }
    const move = listed[openMove];
    const isUltimate = !showingSubs && openMove === hobbies.length;
    about.textContent = `${tr(move.description)} ${isUltimate ? ultimatePace : hobbyPace}`;
  };
  // The grand finale is only here for testers: a mastered pet has it in its own menu.
  const finale = button("", "move is-ultimate plays", () => play("finale"));
  finale.append(
    icon({ icon: "👑" }),
    element("strong", "", tr("Grand finale")),
    element("small", "", L("Tester", "Teste")),
  );
  finale.title = L("Tester mode: plays it on your desktop", "Modo teste: faz na sua área de trabalho");
  // The page refreshes by itself: whoever is on one of these with the keyboard stays there.
  const box = $("pet-moves");
  const focused = [...box.children].indexOf(document.activeElement as Element);
  const shown = settings.testerMode && !showingSubs ? [...buttons, finale] : buttons;
  box.replaceChildren(...shown);
  box.classList.toggle("many", hobbies.length > 3);
  shown[focused]?.focus({ preventScroll: true });
  show();
}

/** What the lab's buttons were last drawn for: they stay put while the page refreshes. */
let labDrawn = "";

/** The test lab: a button for everything this pet can do. */
export function renderLab(settings: Settings, play: (move: TestMove) => void): void {
  const boxes = ["lab-moves", "lab-hobbies", "lab-gestures", "lab-faces"].map($);
  const drawn = settings.testerMode ? `${settings.character} ${settings.language}` : "";
  if (drawn === labDrawn) return;
  labDrawn = drawn;
  if (!settings.testerMode) return boxes.forEach((box) => box.replaceChildren());
  const [moves, , gestures, faces] = boxes;
  const pet = characterById(settings.character);
  const chip = (text: string, move: TestMove): HTMLButtonElement => {
    const chip = button(text, "btn ghost", () => play(move));
    chip.dataset.move = "";
    return chip;
  };
  moves.replaceChildren(
    ...actionsFor(pet).map(({ name, actions }) => {
      const group = element("section", "lab-group");
      const row = element("div", "lab-buttons");
      row.append(...actions.map(({ id, icon, name }) => chip(`${icon} ${tr(name)}`, id as LabMove)));
      group.append(element("h3", "", tr(name)), row);
      return group;
    }),
  );
  // In both shapes, if it has two.
  const names = [...fidgetNames(pet.act ?? pet.id), ...(pet.form?.act ? fidgetNames(pet.form.act) : [])];
  gestures.replaceChildren(...names.map((name, gesture) => chip(tr(name), { gesture })));
  faces.replaceChildren(...LAB_FACES.map(({ icon, name }, face) => chip(`${icon} ${tr(name)}`, { face })));

  const hobbies = hobbiesOf(settings.character);
  const subs = subHobbiesOf(settings.character);
  const all = [...hobbies, ...subs];
  $("lab-pet").textContent = characterById(settings.character).name;
  const tiles = hobbyTiles(all);
  tiles.forEach((tile, index) => {
    const move = index < hobbies.length ? { hobby: index } : { sub: index - hobbies.length };
    const start = button(L("▶ Play", "▶ Ver"), "btn ghost small", () => play(move));
    start.setAttribute("aria-label", `${L("Play", "Ver")}: ${tr(all[index].name)}`);
    tile.append(start);
  });
  $("lab-hobbies").replaceChildren(...tiles);
}

/** The test lab's switches for what this pet has and others don't. */
export function renderLabExtras(settings: Settings, change: (changes: Partial<Settings>) => void): void {
  const box = $("lab-extras");
  if (!settings.testerMode) return box.replaceChildren();
  const focused = [...box.children].findIndex((tile) => tile.contains(document.activeElement));
  const tiles = petExtras(settings).map((extra) => {
    const tile = element("li", "");
    const picture = element("span", "move-icon");
    picture.append(iconElement(extra.icon));
    const text = element("div", "move-text");
    text.append(element("strong", "", extra.name), element("small", "", extra.description));
    const label = extra.on ? L("Turn off", "Desligar") : L("Turn on", "Ligar");
    const flip = button(label, `btn ghost small ${extra.on ? "is-on" : ""}`, () => change(extra.set(!extra.on)));
    flip.setAttribute("aria-label", `${label}: ${extra.name}`);
    tile.append(picture, text, flip);
    return tile;
  });
  box.replaceChildren(...tiles);
  // Flipping one draws them again: the keyboard stays where it was.
  tiles[focused]?.querySelector("button")?.focus({ preventScroll: true });
}

/** The "Throne" switch, only there for a pet that has earned its throne. */
export function renderThrone(history: History, settings: Settings): void {
  const level = settings.testerMode ? MAX_PET_LEVEL : petLevel(history.petTime?.[settings.character]).level;
  $("throne-row").hidden = level < MAX_PET_LEVEL;
}

/** The "Nine tails" switch, only there for a pet that grows. Returns the level its preview shows. */
export function renderGrowth(history: History, settings: Settings): number {
  const pet = characterById(settings.character);
  $("growth-row").hidden = !pet.growth;
  if (!pet.growth) return 0;
  // Tester mode: a master pet, as on the desktop.
  const level = settings.testerMode ? MAX_PET_LEVEL : petLevel(history.petTime?.[pet.id]).level;
  const tails = tailsAt(level);
  const next = tails * LEVELS_PER_TAIL;
  $("growth-status").textContent =
    tails >= MAX_TAILS
      ? L("All nine tails! Turn it off to see it with just one", "As nove caudas! Desligue pra ver com uma só")
      : L(
          `A new tail every ${LEVELS_PER_TAIL} levels: ${tails} of ${MAX_TAILS}, next at level ${next}. Turn it off to keep just one`,
          `Uma cauda nova a cada ${LEVELS_PER_TAIL} níveis: ${tails} de ${MAX_TAILS}, a próxima no nível ${next}. Desligue pra ficar com uma só`,
        );
  return settings.petGrowth === false ? 0 : level;
}
