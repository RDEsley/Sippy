/**
 * The app window: a dashboard with your hydration stats, your profile and
 * every setting, organised in tabs. Changes are saved as soon as they are
 * made and the pet on the desktop picks them up live. Closing it never
 * stops the pet.
 */
// Lets PixiJS draw without `eval`, which the content policy forbids.
import "pixi.js/unsafe-eval";
import "@fontsource-variable/bricolage-grotesque";
import "@fontsource-variable/nunito";
import { getVersion } from "@tauri-apps/api/app";
import { emit } from "@tauri-apps/api/event";

import {
  confirmDrink,
  drinkMessage,
  getHistory,
  getSettings,
  MOODS,
  onSettingsChanged,
  onStatsChanged,
  onStatusChanged,
  onMoodChanged,
  pauseReminders,
  quitApp,
  reminderStatus,
  remindMeNow,
  resumeReminders,
  saveSettings,
  setDrinkShortcut,
  testMood,
  undoDrink,
  type Mood,
  type Personality,
  type Settings,
  getPetImages,
  onPetImagesChanged,
} from "../shared/bridge";
import { hasPetImage, loadPetImages } from "../pet/petImages";
import { sounds } from "../pet/sounds";
import { ACCESSORIES, isUnlocked, NO_ACCESSORIES, unlockLabel, type Slot } from "../pet/accessories";
import { CHARACTERS, characterById } from "../pet/characters";
import { L, rememberText, setLang, tr, translatePage } from "../shared/i18n";
import { drawIcons } from "../shared/icons";
import { rarityName } from "../shared/rarity";
import { goalFromWeight, litres } from "../shared/plan";
import { setUpAccount, setUpFileBackup } from "./account";
import { setUpBag, type BagPage } from "./bag";
import { renderBond, setUpTopics } from "./topics";
import { renderDashboard } from "./dashboard";
import {
  renderGrowth,
  renderLab,
  renderLabExtras,
  renderMood,
  renderMoves,
  renderPetLevel,
  renderThrone,
} from "./petCard";
import { setUpTrophyView } from "./trophies";
import { renderGame, setChests, type GameState } from "./game";
import { hasCape, hasMask } from "./petExtras";
import { setUpPetImage } from "./petImage";
import { Preview } from "./Preview";
import { AVATARS, renderProfile } from "./profile";
import { setUpPlan, setUpBanner } from "./plan";
import { setUpReminders } from "./reminders";
import { setUpArrowKeys } from "./roving";
import { petRarity, petRarityName } from "../shared/wallet";
import { UPCOMING_PETS } from "../shared/upcoming";
import { setUpShop, type Shop } from "./shop";
import { drawShareCard, shareCard } from "./shareCard";
import type { Toast } from "./toast";
import { setUpUpdates } from "./updates";

const SAVE_DELAY_MS = 250;
const REFRESH_MS = 30_000;
/** How long a message stays; longer when there is something to click in it. */
const TOAST_MS = 2200;
const TOAST_ACTION_MS = 7000;
const DEFAULT_VOLUME = 40;
/** What the Adjust panel can show. */
const LOOKS = ["appearance", "behavior", "topics"] as const;
type Looks = (typeof LOOKS)[number];
const SLOT_NAMES: Record<Slot, string> = { hat: "Head", face: "Face", neck: "Neck", back: "Back" };

/** "KeyD" -> "D", "ctrl" -> "Ctrl", "Digit1" -> "1". */
function keyLabel(part: string): string {
  const key = part
    .replace(/^Key/, "")
    .replace(/^Digit/, "")
    .replace(/^Numpad/, "Num ");
  const names: Record<string, string> = { ctrl: "Ctrl", alt: "Alt", shift: "Shift", super: "Win", Space: "Space" };
  return names[key] ?? key.charAt(0).toUpperCase() + key.slice(1);
}

/** "Level 5", or the trophy that unlocks an accessory. */
const unlockText = (accessory: (typeof ACCESSORIES)[number]): string =>
  "level" in accessory.unlock ? `${L("Level", "Nível")} ${accessory.unlock.level}` : tr(unlockLabel(accessory));

const $ = <T extends Element = HTMLElement>(selector: string): T => {
  const element = document.querySelector<T>(selector);
  if (!element) throw new Error(`Missing element: ${selector}`);
  return element;
};

async function main(): Promise<void> {
  let settings = await getSettings();
  setLang(settings.language);
  translatePage(document.body);
  drawIcons(document.body, rememberText); // From here on, no emoji is left on the page.
  let game: GameState = { level: 1, trophies: new Set() };
  const form = document.body;

  // --- Tabs ------------------------------------------------------------

  let preview: Preview | undefined;
  /** A locked pet from the shop, being looked at on the Pet page. */
  let visiting: string | null = null;
  const tabs = document.querySelectorAll<HTMLButtonElement>(".tab");
  const showTab = (name: string): void => {
    for (const tab of tabs) tab.setAttribute("aria-selected", String(tab.dataset.tab === name));
    for (const page of document.querySelectorAll<HTMLElement>(".page")) page.hidden = page.dataset.page !== name;
    if (name !== "pet" && visiting) visit(null);
    if (name === "pet") preview?.resize();
    preview?.setActive(name === "pet" && !document.hidden);
    $(".content").scrollTop = 0;
  };
  for (const tab of tabs) {
    const name = tab.dataset.tab ?? "dashboard";
    // Each page is named after its tab, for screen readers.
    tab.id ||= `tab-${name}`;
    $(`.page[data-page="${name}"]`).setAttribute("aria-labelledby", tab.id);
    tab.addEventListener("click", () => showTab(name));
  }
  $("#player-card").addEventListener("click", () => showTab("profile"));
  setUpArrowKeys(document.body);
  setUpTrophyView();

  // The buttons under the pet choose what the space next to it shows.
  const panelButtons = document.querySelectorAll<HTMLButtonElement>(".panel-buttons button");
  const showPanel = (name: string, looks: Looks = "appearance"): void => {
    for (const button of panelButtons) button.setAttribute("aria-selected", String(button.dataset.panel === name));
    for (const panel of document.querySelectorAll<HTMLElement>(".pet-panel"))
      panel.hidden = panel.id !== `panel-${name}`;
    showLooks(looks);
    $("#behavior-open").setAttribute("aria-pressed", String(name === "looks" && looks !== "appearance"));
  };
  /** Adjust has two sides, and the topics open from its behavior. */
  const showLooks = (looks: Looks): void => {
    for (const tab of document.querySelectorAll<HTMLElement>("[data-looks]"))
      tab.setAttribute("aria-selected", String((tab.dataset.looks === "appearance") === (looks === "appearance")));
    for (const side of LOOKS) $(`#looks-${side}`).hidden = side !== looks;
  };
  for (const button of panelButtons) button.addEventListener("click", () => showPanel(button.dataset.panel ?? "bond"));

  for (const tab of document.querySelectorAll<HTMLElement>("[data-looks]"))
    tab.addEventListener("click", () => showPanel("looks", tab.dataset.looks as Looks));
  // The badge under the mood goes straight to how the pet acts.
  $("#behavior-open").addEventListener("click", () => showPanel("looks", "behavior"));
  $("#topics-open").addEventListener("click", () => {
    showPanel("looks", "topics");
    $("#topics-back").focus();
  });
  $("#topics-back").addEventListener("click", () => {
    showPanel("looks", "behavior");
    $("#topics-open").focus();
  });

  // The pets panel has two sides: the pets you have, and the shop with the locked ones.
  let shopOpen = false;
  const showShop = (open: boolean): void => {
    shopOpen = open;
    $("#characters").hidden = open;
    $("#pet-sort").hidden = open;
    $("#pet-shop").hidden = !open;
    $("#shop-wallet").hidden = !open;
    $("#pets-title").textContent = tr(open ? "Pet shop" : "Your pets");
    $("#shop-toggle").textContent = open ? L("← Your pets", "← Seus pets") : L("🛍️ Shop", "🛍️ Loja");
    $("#shop-toggle").classList.toggle("is-back", open);
    $("#shop-toggle").title = open ? "" : L("See the pets you can still unlock", "Ver os pets que faltam desbloquear");
  };
  $("#shop-toggle").addEventListener("click", () => showShop(!shopOpen));
  const openShop = (): void => {
    showTab("pet");
    showPanel("pets");
    showShop(true);
  };
  $("#drops-chip").addEventListener("click", openShop);

  const visit = (id: string | null): void => {
    visiting = id;
    $(".pet-layout").classList.toggle("is-visiting", id !== null);
    showPanel(id ? "bond" : "pets");
    if (!id) showShop(true);
    render();
    void refresh();
    $(".content").scrollTop = 0;
  };
  $("#visit-back").addEventListener("click", () => visit(null));
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && visiting && !document.querySelector("dialog[open]")) visit(null);
  });

  // --- Toast -----------------------------------------------------------

  let toastTimer: number | undefined;
  const hideToast = (): void => {
    $("#toast").classList.remove("is-visible");
    const next = waiting;
    waiting = undefined;
    if (next) toast(next);
  };
  /** What came up while a message with something to click was showing. */
  let waiting: string | undefined;
  const toast: Toast = (message, action) => {
    const element = $("#toast");
    if (!action && element.matches(".is-visible.has-action")) {
      waiting = message; // Don't take the button away: this one comes next.
      return;
    }
    element.textContent = tr(message);
    element.classList.toggle("has-action", !!action);
    if (action) {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = tr(action.label);
      button.addEventListener("click", () => {
        waiting = undefined;
        hideToast();
        action.run();
      });
      element.append(button);
    }
    element.classList.add("is-visible");
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(hideToast, action ? TOAST_ACTION_MS : TOAST_MS);
  };
  setUpAccount(toast);
  setUpFileBackup(toast);

  // --- Moves on demand (tester mode) -----------------------------------------------

  /** Asks the pet on the desktop for a move, unless it's away on a break. */
  const petIsHere = async (): Promise<boolean> => {
    const { paused } = await reminderStatus();
    if (paused) toast("Your pet is taking a break ⏸");
    return !paused;
  };
  const askForMove = async (event: string, payload?: unknown): Promise<void> => {
    if (!(await petIsHere())) return;
    await emit(event, payload);
    toast("Look at your desktop! ✨");
  };
  // --- Dashboard and profile ---------------------------------------------

  const refresh = async (): Promise<void> => {
    try {
      const [history, status] = await Promise.all([getHistory(), reminderStatus()]);
      renderDashboard(history, settings, status);
      await shop?.sync(history); // First: some trophies are about what's in the bag.
      const wallet = shop?.wallet();
      game = renderGame(history, settings, toast, wallet);
      renderProfile(history, settings);
      // A pet you're only looking at does nothing on the desktop, not even for testers.
      const shown = visiting ? { ...settings, character: visiting, testerMode: false } : settings;
      renderPetLevel(history, shown);
      renderMoves(history, shown, (move) => void askForMove("pet:test", move));
      renderLab(settings, (move) => void askForMove("pet:test", move));
      const growth = renderGrowth(history, settings);
      renderThrone(history, settings);
      preview?.setLevel(visiting ? 0 : growth);
      renderBond(history);
      renderMood(status.mood);
      preview?.setMood(visiting ? "calm" : status.mood);
      renderAccessories();
      translatePage(document.body);
    } catch (error) {
      console.error("Could not refresh the dashboard:", error);
    }
  };

  /** Runs a button's task once at a time, and says so if it fails. */
  const whileBusy = async (button: HTMLButtonElement, task: () => Promise<void>): Promise<void> => {
    if (button.getAttribute("aria-busy") === "true") return;
    button.setAttribute("aria-busy", "true");
    try {
      await task();
    } catch (error) {
      console.error(error);
      toast("That didn't work. Close Sippy from the tray icon and open it again.");
    } finally {
      button.removeAttribute("aria-busy");
    }
  };
  const onClick = (id: string, task: () => Promise<void>): void => {
    const button = $<HTMLButtonElement>(id);
    button.addEventListener("click", () => void whileBusy(button, task));
  };

  const undoGlass = async (): Promise<void> => {
    toast((await undoDrink()) ? "Glass taken back" : "That glass is too old to take back");
  };
  const drink = async (): Promise<void> => {
    const result = await confirmDrink();
    const undo = { label: "Undo", run: () => void undoGlass() };
    toast(drinkMessage(result), result.counted ? undo : undefined);
  };
  onClick("#drank", drink);
  onClick("#undo-drink", undoGlass);
  onClick("#remind", async () => {
    await remindMeNow();
    toast("Your pet is on its way 💧");
  });
  onClick("#pause", async () => {
    const status = await reminderStatus();
    if (status.paused) {
      await resumeReminders();
      toast("Your pet is coming back! 👋");
    } else {
      await pauseReminders(null);
      toast("Your pet is taking a break ⏸");
    }
    await refresh();
  });
  $("#quit").addEventListener("click", () => void quitApp());

  // The glass on the dashboard is a button too: click it when you drink one.
  const glass = $("#today-glass");
  const drinkFromGlass = async (): Promise<void> => {
    glass.classList.remove("gulp");
    void glass.offsetWidth; // Restart the animation.
    glass.classList.add("gulp");
    await drink();
  };
  glass.addEventListener("click", () => void drinkFromGlass());
  glass.addEventListener("keydown", (event) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      void drinkFromGlass();
    }
  });

  // --- Drink shortcut --------------------------------------------------

  const shortcutButton = $("#drink-shortcut");
  const showShortcut = (shortcut: string): void => {
    shortcutButton.replaceChildren(
      ...shortcut.split("+").map((part) => {
        const key = document.createElement("kbd");
        key.textContent = keyLabel(part);
        return key;
      }),
    );
  };
  let listening = false;
  const stopListening = (): void => {
    listening = false;
    shortcutButton.classList.remove("is-listening");
    showShortcut(settings.drinkShortcut || "ctrl+alt+shift+d");
  };
  shortcutButton.addEventListener("click", () => {
    if (listening) return stopListening();
    listening = true;
    shortcutButton.classList.add("is-listening");
    const hint = document.createElement("kbd");
    hint.textContent = L("Press the keys…", "Aperte as teclas…");
    shortcutButton.replaceChildren(hint);
  });
  shortcutButton.addEventListener("blur", () => listening && stopListening());
  window.addEventListener(
    "keydown",
    async (event) => {
      if (!listening) return;
      event.preventDefault();
      event.stopPropagation();
      if (event.key === "Escape") return stopListening();
      if (["Control", "Alt", "Shift", "Meta"].includes(event.key)) return; // Wait for the real key.
      const modifiers = [
        event.ctrlKey && "ctrl",
        event.altKey && "alt",
        event.shiftKey && "shift",
        event.metaKey && "super",
      ].filter(Boolean);
      if (modifiers.length === 0) {
        toast(L("Use Ctrl, Alt or Shift with a key", "Use Ctrl, Alt ou Shift junto com uma tecla"));
        return;
      }
      const shortcut = [...modifiers, event.code].join("+");
      try {
        await setDrinkShortcut(shortcut);
        settings = { ...settings, drinkShortcut: shortcut };
        toast(L("Shortcut saved ✓", "Atalho salvo ✓"));
      } catch (error) {
        console.error(error);
        toast(L("That shortcut is taken. Try another one.", "Esse atalho já está em uso. Tente outro."));
      }
      stopListening();
    },
    true,
  );

  // --- Pet page --------------------------------------------------------

  preview = await Preview.create($("#preview"));
  preview.setActive(document.querySelector<HTMLElement>('.tab[aria-selected="true"]')?.dataset.tab === "pet");
  const picker = $("#panel-pets");
  await loadPetImages(await getPetImages().catch(() => ({})));
  for (const character of CHARACTERS) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "character";
    button.setAttribute("role", "radio");
    button.dataset.id = character.id;
    button.title = tr(character.tagline);
    const image = document.createElement("img");
    image.alt = "";
    image.src = await preview.thumbnail(character);
    const name = document.createElement("span");
    name.className = "char-name";
    name.textContent = character.name;
    const level = document.createElement("span");
    level.className = "char-level";
    button.append(image, name, level);
    button.addEventListener("click", () => shop?.pick(character.id));
    button.classList.add(`is-${petRarity(character.id)}`);
    $("#characters").append(button); // The shop moves the locked ones to its shelves.
  }
  // Locked pets open the shop; owned ones are picked right away.
  const thumbnails = new Map<string, string>();
  let bag: BagPage | undefined;
  let shop: Shop | undefined;
  shop = await setUpShop({
    picker,
    settings: () => settings,
    visit,
    visiting: () => visiting,
    choose: (id) => {
      update({ character: id });
      // Just unlocked: back to your pets, where it is now.
      if (document.querySelector(`#characters .character[data-id="${id}"]`) || UPCOMING_PETS.includes(id))
        showShop(false);
    },
    wear: ({ slot, id }) => update({ accessories: { ...settings.accessories, [slot]: id } }),
    onItemBought: () => renderAccessories(),
    onChange: () => {
      bag?.render();
      setChests(shop?.wallet()?.bag, (kind) => bag?.open(kind));
    },
    busy: () => $<HTMLDialogElement>("#chest-dialog").open,
    toast,
  });
  bag = setUpBag({
    wallet: () => shop?.wallet() ?? null,
    tester: () => !!settings.testerMode,
    onWallet: (wallet) => {
      shop?.setWallet(wallet);
      renderAccessories();
    },
    accessoryImage: (id) => thumbnails.get(id) ?? "",
    petImage: (id) => picker.querySelector<HTMLImageElement>(`.character[data-id="${id}"] img`)?.src ?? "",
    petIsHere,
    toast,
  });
  shop.render();
  const labPick = $<HTMLSelectElement>("#lab-pick");
  labPick.append(...CHARACTERS.map(({ id, name }) => new Option(name, id)));
  labPick.addEventListener("change", () => update({ character: labPick.value }));

  const renderPetImage = setUpPetImage({ pet: () => settings.character, has: hasPetImage, toast });
  await onPetImagesChanged(async () => {
    await loadPetImages(await getPetImages().catch(() => ({})));
    const character = characterById(settings.character);
    preview.show(character, settings.accessories, true);
    const image = picker.querySelector<HTMLImageElement>(`.character[data-id="${character.id}"] img`);
    if (image) image.src = await preview.thumbnail(character);
    renderPetImage();
  });

  const shareButton = $<HTMLButtonElement>("#share-card");
  shareButton.addEventListener("click", async () => {
    shareButton.disabled = true;
    try {
      const thumb = picker.querySelector<HTMLImageElement>(`.character[data-id="${settings.character}"] img`);
      const card = await drawShareCard(await getHistory(), settings, thumb?.src ?? "", shop?.wallet());
      const result = await shareCard(card);
      toast(result === "copied" ? "Card copied! Paste it anywhere (Ctrl+V) 📸" : "Card saved as an image 📸");
    } catch (error) {
      console.error("Could not make the share card:", error);
      toast("Could not make the card 😕");
    } finally {
      shareButton.disabled = false;
    }
  });

  // Accessories: thumbnails are drawn once, then the grid is rebuilt as
  // the level and trophies change.
  for (const accessory of ACCESSORIES) thumbnails.set(accessory.id, await preview.render(accessory.draw()));
  // One tab per slot (head, face, neck), so the card stays compact.
  let accessoryTab: Slot = "hat";
  // Tester mode wears anything; otherwise it's earned.
  const owns = (accessory: (typeof ACCESSORIES)[number]): boolean =>
    !!settings.testerMode || isUnlocked(accessory, game.level, game.trophies, shop?.items() ?? []);
  const renderAccessories = (): void => {
    const slots = ["hat", "face", "neck", "back"] as const;
    const tabs = document.createElement("div");
    tabs.className = "slot-tabs";
    tabs.setAttribute("role", "tablist");
    for (const slot of slots) {
      const all = ACCESSORIES.filter((a) => a.slot === slot);
      const owned = all.filter(owns).length;
      const tab = document.createElement("button");
      tab.type = "button";
      tab.dataset.key = `slot-${slot}`;
      tab.setAttribute("role", "tab");
      tab.setAttribute("aria-selected", String(slot === accessoryTab));
      const worn = ACCESSORIES.find((a) => a.id === settings.accessories[slot]);
      const icon = document.createElement("span");
      icon.className = "slot-tab-icon";
      if (worn && thumbnails.get(worn.id)) {
        const image = document.createElement("img");
        image.alt = "";
        image.src = thumbnails.get(worn.id)!;
        icon.append(image);
      } else {
        icon.textContent = "–";
      }
      const name = document.createElement("strong");
      name.textContent = tr(SLOT_NAMES[slot]);
      const count = document.createElement("small");
      count.textContent = `${owned}/${all.length}`;
      tab.append(icon, name, count);
      tab.addEventListener("click", () => {
        accessoryTab = slot;
        renderAccessories();
        $("#accessories .slot-items [aria-pressed='true']").scrollIntoView({ block: "nearest" });
      });
      tabs.append(tab);
    }

    const slot = accessoryTab;
    const items = document.createElement("div");
    items.className = "slot-items";
    items.setAttribute("role", "tabpanel");

    const none = document.createElement("button");
    none.type = "button";
    none.dataset.key = "none";
    none.className = "accessory";
    none.innerHTML = `<span class="none">✕</span><span class="accessory-name">${tr("None")}</span>`;
    none.setAttribute("aria-pressed", String(!settings.accessories[slot]));
    none.addEventListener("click", () => update({ accessories: { ...settings.accessories, [slot]: "" } }));
    const all: HTMLElement[] = [none];

    for (const accessory of ACCESSORIES.filter((a) => a.slot === slot)) {
      const unlocked = owns(accessory);
      const button = document.createElement("button");
      button.type = "button";
      button.className = `accessory rarity-${accessory.rarity}`;
      button.dataset.key = accessory.id;
      // Something for sale can always be looked at; the rest waits for its level or trophy.
      const coins = shop?.coinPrice(accessory.id);
      const forSale = !unlocked && !("trophy" in accessory.unlock);
      button.disabled = !unlocked && !forSale;
      button.title = unlocked
        ? tr(accessory.name)
        : forSale
          ? `${tr(accessory.name)}: ${L("click to see how to get it", "clique pra ver como conseguir")}`
          : `${tr(accessory.name)}: ${L("unlocks at", "libera no")} ${unlockText(accessory)}`;
      button.setAttribute("aria-pressed", String(settings.accessories[slot] === accessory.id));
      const image = document.createElement("img");
      image.alt = "";
      image.src = thumbnails.get(accessory.id) ?? "";
      const label = document.createElement("span");
      label.className = "accessory-name";
      label.textContent = tr(accessory.name);
      const rarity = document.createElement("small");
      rarity.className = "accessory-rarity";
      rarity.textContent = rarityName(accessory.rarity);
      button.append(image, label, rarity);
      if (!unlocked) {
        // Short on the tile; the tooltip has the full condition.
        const lock = document.createElement("span");
        lock.className = "lock";
        lock.textContent =
          "shop" in accessory.unlock
            ? `💧 ${shop?.itemPrice(accessory.id) ?? "?"}`
            : "level" in accessory.unlock
              ? `🔒 ${L("Lv", "Nv")} ${accessory.unlock.level}`
              : "chest" in accessory.unlock
                ? coins
                  ? `🪙 ${coins}`
                  : `🧰 ${L("Chest", "Baú")}`
                : `🔒 ${L("Trophy", "Troféu")}`;
        button.append(lock);
      }
      button.addEventListener("click", () => {
        if (forSale) shop?.openItem(accessory, thumbnails.get(accessory.id) ?? "");
        else update({ accessories: { ...settings.accessories, [slot]: accessory.id } });
      });
      all.push(button);
    }
    items.append(...all);
    // Redrawn often: whoever is using the keyboard stays where they were.
    const box = $("#accessories");
    const focused = box.contains(document.activeElement) ? (document.activeElement as HTMLElement).dataset.key : null;
    const scrolled = box.querySelector(".slot-items")?.scrollTop ?? 0;
    box.replaceChildren(tabs, items);
    items.scrollTop = scrolled;
    if (focused) box.querySelector<HTMLElement>(`[data-key="${focused}"]`)?.focus({ preventScroll: true });
  };
  // --- Profile ---------------------------------------------------------

  const avatars = $("#avatars");
  avatars.replaceChildren(
    ...AVATARS.map((emoji) => {
      const button = document.createElement("button");
      button.type = "button";
      button.dataset.emoji = ""; // Avatars stay as they are.
      button.textContent = emoji;
      button.addEventListener("click", () => {
        update({ profile: { ...settings.profile, avatar: emoji } });
        avatars.hidden = true;
      });
      return button;
    }),
  );
  $("#avatar-button").addEventListener("click", () => (avatars.hidden = !avatars.hidden));
  $("#use-suggestion").addEventListener("click", () => {
    const goalMl = goalFromWeight(settings.profile.weightKg);
    if (settings.profile.weightKg) {
      plan.setGoal(goalMl);
      toast(L(`Daily goal set to ${litres(goalMl)} 🎯`, `Meta diária: ${litres(goalMl)} 🎯`));
    }
  });

  // --- Form ------------------------------------------------------------

  const field = <T extends HTMLInputElement | HTMLSelectElement>(name: string): T => $<T>(`[name="${name}"]`);

  /** The volume to go back to when the sound is turned on again. */
  let lastVolume = DEFAULT_VOLUME;

  const render = (): void => {
    const character = characterById(settings.character);
    const shown = visiting ? characterById(visiting) : character;
    preview.show(shown, visiting ? NO_ACCESSORIES : settings.accessories);
    const rarity = petRarity(shown.id);
    $("#preview").classList.toggle("is-special", rarity === "special");
    $("#preview").classList.toggle("is-common", rarity === "common");
    $("#preview-eyebrow").textContent = visiting ? L("Locked", "Bloqueado") : L("Your companion", "Seu companheiro");
    $("#preview-rarity").textContent = petRarityName(rarity);
    $("#preview-rarity").className = `rarity-tag rarity-${rarity}`;
    $("#visit-tagline").textContent = tr(shown.tagline);
    $("#cape-row").hidden = !hasCape(character);
    field<HTMLInputElement>("throne").checked = settings.throne !== false;
    field<HTMLInputElement>("bubbleColors").checked = settings.bubbleColors !== false;
    field<HTMLInputElement>("cape").checked = !settings.accessories.capeless;
    $("#mask-row").hidden = !hasMask(character);
    field<HTMLInputElement>("mask").checked = !!settings.accessories.masked;
    $("#preview-name").textContent = shown.name;
    renderPetImage();
    for (const button of picker.querySelectorAll<HTMLButtonElement>(".character")) {
      button.setAttribute("aria-checked", String(button.dataset.id === character.id));
    }

    field("scale").value = String(settings.scale);
    $("#scale-value").textContent = `${Math.round(settings.scale * 100)}%`;
    const volume = settings.soundVolume ?? DEFAULT_VOLUME;
    if (volume > 0) lastVolume = volume;
    sounds.setVolume(volume);
    field<HTMLInputElement>("soundOn").checked = volume > 0;
    field("soundVolume").value = String(volume);
    $("#sound-value").textContent = volume > 0 ? `${volume}%` : tr("Off");
    $("#volume-row").classList.toggle("is-off", volume === 0);
    $<HTMLButtonElement>("#sound-test").disabled = volume === 0;
    field("escalationMinutes").value = String(settings.escalationMinutes);
    field("hobbies").value = String(settings.hobbies);
    field("frameRate").value = String(settings.frameRate === 30 ? 30 : 60);
    field("messageSeconds").value = String(settings.messageSeconds ?? 5);
    field("postponeMinutes").value = String(settings.postponeMinutes ?? 10);
    field("language").value = settings.language === "en" ? "en" : "pt";
    if (!listening) showShortcut(settings.drinkShortcut || "ctrl+alt+shift+d");
    for (const name of [
      "startWithWindows",
      "openWindowAtStartup",
      "speechBubbles",
      "hideInFullScreen",
      "showInFullScreen",
      "curious",
      "wanders",
      "petGrowth",
      "adaptiveInterval",
      "surpriseUltimate",
    ] as const) {
      field<HTMLInputElement>(name).checked = !!settings[name];
    }
    // Opening the window at startup only makes sense when the app starts with Windows.
    field<HTMLInputElement>("openWindowAtStartup").disabled = !settings.startWithWindows;
    $("#open-window-row").classList.toggle("is-off", !settings.startWithWindows);
    for (const radio of document.querySelectorAll<HTMLInputElement>('input[name="maxMood"]')) {
      radio.checked = radio.value === settings.maxMood;
    }
    for (const radio of document.querySelectorAll<HTMLInputElement>('input[name="personality"]')) {
      radio.checked = radio.value === (settings.personality || "normal");
    }

    // Don't fight the user while they type.
    const nameInput = field<HTMLInputElement>("profileName");
    if (document.activeElement !== nameInput) nameInput.value = settings.profile.name;
    const weight = field<HTMLInputElement>("weightKg");
    if (document.activeElement !== weight)
      weight.value = settings.profile.weightKg ? String(settings.profile.weightKg) : "";
    $("#avatar-button").textContent = settings.profile.avatar || "🧑";
    for (const button of avatars.querySelectorAll("button")) {
      button.setAttribute("aria-pressed", String(button.textContent === settings.profile.avatar));
    }
    // The test lab has a tab of its own, which only testers ever see.
    const labTab = $<HTMLButtonElement>("#lab-tab");
    labTab.hidden = !settings.testerMode;
    $("#tester-pill").hidden = !settings.testerMode;
    $("#quit").hidden = !settings.testerMode;
    labPick.value = settings.character;
    renderLabExtras(settings, update);
    if (labTab.hidden && labTab.getAttribute("aria-selected") === "true") showTab("general");
    shop?.render();
    showShop(shopOpen); // Its texts follow the language.
    renderReminders();
    renderTopics();
    plan.render();
    renderBanner(settings);
    translatePage(document.body);
  };

  let saveTimer: number | undefined;
  /** Saves the pending change, if there is one. */
  let saveNow: (() => Promise<void>) | undefined;
  /** When this window last changed the settings itself. */
  let editedAt = 0;
  /** When it last brought the hidden lines back. */
  let restoredAt = 0;
  const update = (changes: Partial<Settings>, quiet = false): void => {
    editedAt = Date.now();
    if (changes.mutedLines) restoredAt = editedAt;
    settings = { ...settings, ...changes };
    render();
    void refresh();
    window.clearTimeout(saveTimer);
    saveNow = async () => {
      window.clearTimeout(saveTimer);
      saveNow = undefined;
      try {
        const saved = await saveSettings(settings);
        // The core swaps back a pet you don't own (say, after leaving tester mode).
        if (saved && saved.character !== settings.character) {
          settings = { ...settings, character: saved.character };
          render();
        }
        if (!quiet) toast("Saved ✓");
      } catch (error) {
        toast("Couldn't save that. Try again.");
        console.error(error);
      }
    };
    saveTimer = window.setTimeout(() => void saveNow?.(), SAVE_DELAY_MS);
  };
  // Closing the window right after a change must not lose it: save as soon as
  // the mouse heads for the title bar, or the window stops being used.
  const flush = (): void => void saveNow?.();
  document.documentElement.addEventListener("mouseleave", flush);
  for (const event of ["blur", "pagehide"]) window.addEventListener(event, flush);

  const renderReminders = setUpReminders(
    () => settings,
    (reminders) => update({ reminders }, true),
    toast,
  );
  const plan = setUpPlan(() => settings, update, toast);
  const renderTopics = setUpTopics(() => settings, update);
  const renderBanner = setUpBanner(update, () => showTab("reminders"));

  form.addEventListener("input", (event) => {
    const input = event.target as HTMLInputElement | HTMLSelectElement;
    switch (input.name) {
      case "scale":
      case "soundVolume":
      case "escalationMinutes":
      case "hobbies":
      case "frameRate":
      case "messageSeconds":
      case "postponeMinutes":
        update({ [input.name]: Number(input.value) });
        break;
      case "startWithWindows":
      case "openWindowAtStartup":
      case "speechBubbles":
      case "hideInFullScreen":
      case "showInFullScreen":
      case "curious":
      case "wanders":
      case "petGrowth":
      case "throne":
      case "adaptiveInterval":
      case "surpriseUltimate":
      case "bubbleColors":
        update({ [input.name]: (input as HTMLInputElement).checked });
        break;
      case "cape":
        update({ accessories: { ...settings.accessories, capeless: !(input as HTMLInputElement).checked } });
        preview.showForm();
        break;
      case "mask":
        update({ accessories: { ...settings.accessories, masked: (input as HTMLInputElement).checked } });
        preview.showForm();
        break;
      case "soundOn":
        update({ soundVolume: (input as HTMLInputElement).checked ? lastVolume : 0 });
        if ((input as HTMLInputElement).checked) sounds.play("remind");
        break;
      case "language":
        setLang(input.value);
        update({ language: input.value === "en" ? "en" : "pt" });
        window.dispatchEvent(new Event("pdsw:language"));
        break;
      case "maxMood":
        update({ maxMood: input.value as Mood });
        break;
      case "personality":
        update({ personality: input.value as Personality });
        break;
      case "profileName":
        update({ profile: { ...settings.profile, name: input.value.slice(0, 24) } }, true);
        break;
      case "weightKg": {
        const weight = Math.round(Number(input.value));
        if (input.value === "" || (weight >= 0 && weight <= 300)) {
          update({ profile: { ...settings.profile, weightKg: input.value === "" ? 0 : weight } }, true);
        }
        break;
      }
    }
  });

  // Hear the new volume right away: once the slider is let go, or on demand.
  field("soundVolume").addEventListener("change", () => sounds.play("remind"));
  $("#sound-test").addEventListener("click", () => sounds.play("fanfare"));

  // --- Tester mode -------------------------------------------------------
  // A hidden switch for the beta: click the version line 7 times. It lives
  // in this computer's settings only and never changes the real stats.

  let secretClicks = 0;
  let secretTimer: number | undefined;
  const setTesterMode = (on: boolean): void => {
    update({ testerMode: on }, true);
    if (on) showTab("lab");
    toast(on ? "🧪 Tester mode on: everything unlocked" : "Tester mode off");
  };
  $("#about-version").addEventListener("click", () => {
    window.clearTimeout(secretTimer);
    secretTimer = window.setTimeout(() => (secretClicks = 0), 1500);
    if (++secretClicks < 7) return;
    secretClicks = 0;
    setTesterMode(!settings.testerMode);
  });
  $("#lab-off").addEventListener("click", () => setTesterMode(false));
  for (const button of document.querySelectorAll<HTMLButtonElement>("#lab-moods button")) {
    button.addEventListener("click", async () => {
      const mood = button.dataset.mood as Mood;
      if (!MOODS.includes(mood)) return;
      await testMood(mood);
      toast("Look at your desktop! ✨");
    });
  }

  // --- Live updates ----------------------------------------------------

  await onStatsChanged(() => void refresh());
  // Signing in on a new computer brings the account's settings along.
  await onSettingsChanged((next) => {
    // Our own saves echo back here: never let one undo a newer edit. A line
    // muted on the desktop meanwhile still counts.
    if (saveNow || Date.now() - editedAt < 3000) {
      if (Date.now() - restoredAt >= 3000) settings = { ...settings, mutedLines: next.mutedLines };
      return;
    }
    if (JSON.stringify(next) === JSON.stringify(settings)) return;
    settings = next;
    setLang(settings.language);
    render();
    void refresh();
    window.dispatchEvent(new Event("pdsw:language"));
  });
  await onStatusChanged(() => void refresh());
  await onMoodChanged(() => void refresh());
  window.setInterval(() => {
    if (!document.hidden) void refresh();
  }, REFRESH_MS);
  // Nobody watches the waves in the glass of a window in the background:
  // pausing them lets the window use next to no CPU there.
  const rest = (): void => {
    document.body.classList.toggle("is-idle", !document.hasFocus() || document.hidden);
    const tab = document.querySelector<HTMLElement>('.tab[aria-selected="true"]')?.dataset.tab;
    preview?.setActive(tab === "pet" && !document.hidden && document.hasFocus());
  };
  window.addEventListener("blur", rest);
  window.addEventListener("focus", rest);
  document.addEventListener("visibilitychange", () => {
    rest();
    if (!document.hidden) void refresh();
  });
  rest();

  const version = await getVersion().catch(() => "");
  const aboutVersion = (): string =>
    `${version ? `${L("Version", "Versão")} ${version} · ` : ""}${L("Made by", "Feito por")} Richard Oliveira · ${L("MIT license", "licença MIT")}`;
  const showVersion = (): void => {
    $("#about-version").textContent = aboutVersion();
  };
  showVersion();
  window.addEventListener("pdsw:language", showVersion);

  render();
  await refresh();
  await setUpUpdates(toast);
}

main().catch((error) => {
  console.error("Failed to open the app window:", error);
  // Never a blank or half-working window without a word about it.
  const note = document.createElement("p");
  note.className = "load-error";
  note.setAttribute("role", "alert");
  note.textContent = L(
    "Sippy couldn't open this window. Your progress is safe: close Sippy from the tray icon and open it again.",
    "O Sippy não conseguiu abrir esta janela. Seu progresso está salvo: feche o Sippy pelo ícone da bandeja e abra de novo.",
  );
  document.body.append(note);
});
