/**
 * The pet shop on the Pet page: the drops balance, locked pets with their
 * mission and price, buying with a confirmation, and a little party when a
 * pet is unlocked (bought, or earned with its mission). Rewards the history
 * has earned are claimed here too; the core pays each one only once.
 */
import {
  buyItem,
  buyPet,
  claimRewards,
  getWallet,
  onWalletChanged,
  type History,
  type Settings,
  type Wallet,
} from "../shared/bridge";
import type { Accessory } from "../pet/accessories";
import { characterById } from "../pet/characters";
import { L, num, plural, tr } from "../shared/i18n";
import { petLevel } from "../shared/petLevel";
import { clampPage, pageOf, pagesFor, setUpPager } from "./pager";
import {
  eventLastDay,
  eventOver,
  eventTimeLeft,
  isEventPet,
  missionFor,
  newRewards,
  ownsPet,
  priceOf,
  SPECIAL_PETS,
  sortPets,
  type PetSort,
} from "../shared/wallet";

export interface ShopContext {
  picker: HTMLElement;
  settings: () => Settings;
  /** Makes a pet the one on the desktop. */
  choose: (id: string) => void;
  /** Puts an accessory on the pet. */
  wear: (accessory: Accessory) => void;
  /** An accessory was bought. */
  onItemBought: () => void;
  toast: (message: string) => void;
}

export interface Shop {
  /** Claims new rewards from the history and redraws the balance and the pets. */
  sync: (history: History) => Promise<void>;
  /** A click on a pet tile: picks it if owned, otherwise opens the shop. */
  pick: (id: string) => void;
  render: () => void;
  /** Accessories bought with drops. */
  items: () => readonly string[];
  itemPrice: (id: string) => number | undefined;
  /** Opens the shop on an accessory. */
  openItem: (accessory: Accessory, image: string) => void;
}

/** Something on the counter: a pet or an accessory. */
interface Ware {
  id: string;
  name: string;
  tagline: string;
  image: string;
  price: number | undefined;
  buy: () => Promise<{ wallet: Wallet; simulated: boolean }>;
  /** After buying it. */
  bought: () => void;
  use: () => void;
}

/** Pets on each page of "Your pets": two rows of three, at any window size. */
const PETS_PER_PAGE = 6;

/** How this window last sorted your pets. */
const SORT_KEY = "pdsw:pet-sort";

function savedSort(): PetSort {
  try {
    const saved = JSON.parse(localStorage.getItem(SORT_KEY) ?? "null") as PetSort | null;
    if (saved && (saved.by === "level" || saved.by === "rarity"))
      return { by: saved.by, descending: !!saved.descending };
  } catch {
    // Unreadable: the usual order.
  }
  return { by: "rarity", descending: false };
}

const CONFETTI_COLORS = ["#45b4f0", "#ffcc4d", "#ff7b5c", "#4fd39a", "#a98dff", "#ff8fb1"];

const element = <K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className: string,
  text?: string,
): HTMLElementTagNameMap[K] => {
  const node = document.createElement(tag);
  node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
};

export async function setUpShop(context: ShopContext): Promise<Shop> {
  const { picker, toast } = context;
  const dialog = document.querySelector<HTMLDialogElement>("#shop-dialog")!;
  let wallet: Wallet | null = await getWallet().catch(() => null);
  let history: History | null = null;
  /** Pets already celebrated (or owned when the window opened). */
  const known = new Set(wallet?.pets ?? []);
  let syncing: Promise<void> | null = null;

  const goal = (): number => context.settings().dailyGoal;
  const owns = (id: string): boolean => ownsPet(id, wallet, context.settings());
  const reallyOwns = (id: string): boolean => ownsPet(id, wallet, { testerMode: false });
  const thumbnail = (id: string): string =>
    picker.querySelector<HTMLImageElement>(`.character[data-id="${id}"] img`)?.src ?? "";

  const bump = (): void => {
    for (const chip of document.querySelectorAll<HTMLElement>(".drops-chip, .wallet-pill")) {
      chip.classList.remove("bump");
      void chip.offsetWidth; // Restart the animation.
      chip.classList.add("bump");
    }
  };

  // --- Balance and tiles ------------------------------------------------------

  /** Whether a pet can't join any more. Tester mode can still try its shop. */
  const gone = (id: string): boolean => !context.settings().testerMode && isEventPet(id, wallet) && eventOver(wallet);

  const countdown = (value: number, unit: string): HTMLElement => {
    const box = element("span", "event-count");
    box.append(element("strong", "", String(value).padStart(2, "0")), element("small", "", unit));
    return box;
  };

  const renderEvent = (): void => {
    if (!wallet) return;
    const over = eventOver(wallet);
    document.querySelector("#special-pets")!.classList.toggle("is-over", over);
    const left = document.querySelector("#event-left")!;
    if (over) left.textContent = L("Event over", "Evento encerrado");
    else {
      const { days, hours } = eventTimeLeft(wallet);
      left.replaceChildren(
        countdown(days, plural(days, "day", "days", "dia", "dias")),
        countdown(hours, plural(hours, "hour", "hours", "hora", "horas")),
      );
    }
    const day = eventLastDay(wallet);
    document.querySelector("#event-note")!.textContent = over
      ? L(
          "The event is over. If you got one, it's yours for good.",
          "O evento acabou. Quem pegou fica com o pet pra sempre.",
        )
      : L(
          `Only until ${day}. Get one in time and it's yours for good.`,
          `Só até ${day}. Quem pegar a tempo fica com o pet pra sempre.`,
        );
  };

  const shelves = {
    owned: document.querySelector<HTMLElement>("#characters")!,
    locked: document.querySelector<HTMLElement>("#locked-characters")!,
    special: document.querySelector<HTMLElement>("#special-characters")!,
  };
  const tiles = [...picker.querySelectorAll<HTMLButtonElement>(".character")];

  let page = 0;
  /** The pet whose page was last opened: picking another one goes to its page. */
  let shownPet = "";
  const showPager = setUpPager(document.querySelector<HTMLElement>("#pets-pager")!, (to) => turnPage(to));

  /** Shows one page of your pets, with arrows and numbers when there's more than one. */
  const turnPage = (to = page): void => {
    const owned = [...shelves.owned.children] as HTMLElement[];
    const pages = pagesFor(owned.length, PETS_PER_PAGE);
    const chosen = context.settings().character;
    if (chosen !== shownPet) {
      const at = owned.findIndex((tile) => tile.dataset.id === chosen);
      if (at >= 0) to = pageOf(at, PETS_PER_PAGE);
      shownPet = chosen;
    }
    page = clampPage(to, pages);
    owned.forEach((tile, index) => (tile.hidden = pageOf(index, PETS_PER_PAGE) !== page));
    showPager(page, pages);
  };

  let sort = savedSort();
  const sortButtons = document.querySelectorAll<HTMLButtonElement>("#pet-sort button");
  const renderSort = (): void => {
    for (const button of sortButtons) {
      const active = button.dataset.sort === sort.by;
      const name = button.dataset.sort === "level" ? L("Level", "Nível") : L("Rarity", "Raridade");
      button.textContent = active ? `${name} ${sort.descending ? "↓" : "↑"}` : name;
      button.setAttribute("aria-pressed", String(active));
      button.title = !active
        ? L(`Sort by ${name.toLowerCase()}`, `Ordenar por ${name.toLowerCase()}`)
        : sort.descending
          ? L("Highest first. Click to flip", "Do maior pro menor. Clique pra inverter")
          : L("Lowest first. Click to flip", "Do menor pro maior. Clique pra inverter");
    }
  };
  for (const button of sortButtons) {
    button.addEventListener("click", () => {
      const by = button.dataset.sort === "level" ? "level" : "rarity";
      // A new order starts with the best ones; the same one again flips it.
      sort = { by, descending: sort.by === by ? !sort.descending : true };
      localStorage.setItem(SORT_KEY, JSON.stringify(sort));
      page = 0;
      arrange();
    });
  }

  /** Your pets on one side; the ones still to unlock wait in the shop (testers included). */
  const arrange = (): void => {
    const shelfOf = (id: string): HTMLElement =>
      reallyOwns(id) ? shelves.owned : SPECIAL_PETS.includes(id) ? shelves.special : shelves.locked;
    // Only when something changed, so nobody loses their place with the keyboard.
    if (tiles.some((tile) => tile.parentElement !== shelfOf(tile.dataset.id ?? ""))) {
      for (const tile of tiles) shelfOf(tile.dataset.id ?? "").append(tile);
    }
    const mine = tiles.filter((tile) => tile.parentElement === shelves.owned);
    const order = sortPets(
      mine.map((tile) => tile.dataset.id ?? ""),
      sort,
      wallet,
      history?.petTime,
    );
    if (order.some((id, index) => (shelves.owned.children[index] as HTMLElement).dataset.id !== id)) {
      for (const id of order) shelves.owned.append(mine.find((tile) => tile.dataset.id === id)!);
    }
    renderSort();
    for (const tile of tiles) {
      if (tile.parentElement === shelves.owned) tile.setAttribute("role", "radio");
      else {
        tile.removeAttribute("role");
        tile.hidden = false;
      }
    }
    turnPage();
    const locked = shelves.locked.childElementCount;
    const special = shelves.special.childElementCount;
    shelves.locked.hidden = locked === 0;
    document.querySelector<HTMLElement>("#special-pets")!.hidden = special === 0;
    document.querySelector<HTMLElement>("#shop-empty")!.hidden = locked > 0 || (special > 0 && !eventOver(wallet));
  };

  const render = (): void => {
    arrange();
    const drops = num(wallet?.drops ?? 0);
    document.querySelector("#drops-count")!.textContent = drops;
    document.querySelector("#wallet-drops")!.textContent = drops;
    for (const label of document.querySelectorAll(".drops-label, .wallet-pill span")) {
      label.textContent = L("drops", "gotas");
    }
    renderEvent();
    const tester = !!context.settings().testerMode;
    for (const button of tiles) {
      const id = button.dataset.id ?? "";
      const character = characterById(id);
      const owned = owns(id);
      button.classList.toggle("is-locked", !owned);
      button.classList.toggle("is-gone", !owned && gone(id));
      button.querySelector(".char-tag")?.remove();
      const level = button.querySelector<HTMLElement>(".char-level")!;
      if (owned) {
        const pet = petLevel(history?.petTime?.[id]);
        level.textContent = pet.mastered ? "👑" : `${L("Lv", "Nv")} ${pet.level}`;
        button.title = tr(character.tagline);
      } else {
        const price = priceOf(id, wallet);
        level.textContent = gone(id) ? L("Unavailable", "Indisponível") : price !== undefined ? `💧 ${num(price)}` : "";
        const mission = missionFor(id);
        button.title = mission ? `${character.name} · ${mission.text()}` : character.name;
      }
      // Tester mode picks anything, but the shop can still be tried from a tag.
      if (tester && !reallyOwns(id)) {
        const tag = element("span", "char-tag", "🧪");
        tag.title = L("Try the shop (no real drops)", "Testar a loja (sem gotas de verdade)");
        tag.addEventListener("click", (event) => {
          event.stopPropagation();
          open(id);
        });
        button.append(tag);
      }
    }
  };

  // --- Rewards ----------------------------------------------------------------

  /** Celebrates pets that joined since last time (a mission, or bought from the desktop). */
  const welcomeNewPets = (): void => {
    if (!wallet) return;
    const fresh = wallet.pets.filter((id) => !known.has(id));
    for (const id of fresh) known.add(id);
    if (fresh.length > 0) celebrate(petWare(fresh[0]), "mission");
  };

  const sync = async (next: History): Promise<void> => {
    history = next;
    if (syncing) return syncing;
    syncing = (async () => {
      try {
        wallet = await getWallet();
        const ids = newRewards(next, goal(), wallet);
        if (ids.length > 0) {
          const result = await claimRewards(ids);
          wallet = result.wallet;
          const drops = result.paid.reduce((sum, paid) => sum + paid.drops, 0);
          if (drops > 0) {
            toast(L(`+${num(drops)} drops 💧`, `+${num(drops)} gotas 💧`));
            bump();
          }
        }
        welcomeNewPets();
      } catch (error) {
        console.error("Could not update the drops:", error);
      } finally {
        syncing = null;
        render();
      }
    })();
    return syncing;
  };

  await onWalletChanged((next) => {
    const more = (next.drops ?? 0) > (wallet?.drops ?? 0);
    wallet = next;
    if (more) bump();
    welcomeNewPets();
    render();
  });

  // --- The shop dialog ----------------------------------------------------------

  const close = (): void => {
    if (dialog.open) dialog.close();
  };
  dialog.addEventListener("click", (event) => {
    if (event.target === dialog) close(); // A click on the backdrop.
  });

  const petWare = (id: string): Ware => {
    const character = characterById(id);
    return {
      id,
      name: character.name,
      tagline: tr(character.tagline),
      image: thumbnail(id),
      price: priceOf(id, wallet),
      buy: () => buyPet(id),
      bought: () => known.add(id),
      use: () => context.choose(id),
    };
  };
  const itemPrice = (id: string): number | undefined => wallet?.itemPrices?.find((tag) => tag.id === id)?.price;
  const itemWare = (accessory: Accessory, image: string): Ware => ({
    id: accessory.id,
    name: tr(accessory.name),
    tagline: "shop" in accessory.unlock ? tr(accessory.unlock.description) : "",
    image,
    price: itemPrice(accessory.id),
    buy: () => buyItem(accessory.id),
    bought: context.onItemBought,
    use: () => context.wear(accessory),
  });

  /** The top of the dialog: what's for sale, big, with its name and tagline. */
  const header = (ware: Ware, eyebrow: string): HTMLElement => {
    const head = element("div", "shop-head");
    const art = element("div", "shop-art");
    const image = element("img", "");
    image.src = ware.image;
    image.alt = "";
    art.append(element("span", "shop-rays"), image);
    const title = element("h2", "", ware.name);
    title.id = "shop-title";
    head.append(
      element("button", "shop-close", "✕"),
      art,
      element("span", "eyebrow", eyebrow),
      title,
      element("p", "shop-tagline", ware.tagline),
    );
    head.querySelector<HTMLButtonElement>(".shop-close")!.type = "button";
    head.querySelector<HTMLButtonElement>(".shop-close")!.setAttribute("aria-label", tr("Close"));
    head.querySelector(".shop-close")!.addEventListener("click", close);
    return head;
  };

  const open = (id: string): void => openWare(petWare(id));

  const openWare = (ware: Ware): void => {
    const { price } = ware;
    const mission = missionFor(ware.id);
    const tester = !!context.settings().testerMode;
    const balance = wallet?.drops ?? 0;
    const body = element("div", "shop-body");
    body.append(header(ware, tester ? L("🧪 Tester mode", "🧪 Modo teste") : L("🔒 Locked", "🔒 Bloqueado")));

    if (gone(ware.id)) {
      body.append(
        element(
          "p",
          "shop-event",
          L("This event pet can't be unlocked any more.", "Este pet de evento não pode mais ser desbloqueado."),
        ),
      );
    } else if (wallet && isEventPet(ware.id, wallet) && !eventOver(wallet)) {
      const day = eventLastDay(wallet);
      body.append(element("p", "shop-event", L(`✦ Special · only until ${day}`, `✦ Especial · só até ${day}`)));
    }

    if (mission && history && !gone(ware.id)) {
      const { value, target } = mission.progress(history, goal());
      const box = element("div", "shop-mission");
      const bar = element("div", "quest-bar");
      const fill = element("span", "");
      fill.style.width = `${Math.min(1, value / target) * 100}%`;
      bar.append(fill);
      box.append(
        element("span", "shop-mission-icon", mission.icon),
        element("strong", "", mission.text()),
        bar,
        element(
          "small",
          "muted",
          L(
            `${Math.min(value, target)} / ${target} · free when done`,
            `${Math.min(value, target)} / ${target} · grátis ao completar`,
          ),
        ),
      );
      body.append(element("span", "eyebrow shop-label", L("Challenge", "Desafio")), box);
    }

    if (price !== undefined && !gone(ware.id)) {
      if (mission) body.append(element("div", "shop-or", L("or", "ou")));
      const actions = element("div", "shop-actions");
      const missing = Math.max(0, price - balance);
      const buy = element(
        "button",
        "btn primary full",
        missing > 0 && !tester
          ? L(`You need 💧 ${num(missing)} more`, `Faltam 💧 ${num(missing)}`)
          : L(`Unlock for 💧 ${num(price)}`, `Desbloquear por 💧 ${num(price)}`),
      );
      buy.type = "button";
      buy.disabled = missing > 0 && !tester;
      buy.addEventListener("click", () => confirm(ware, price, actions));
      actions.append(
        buy,
        element(
          "small",
          "muted",
          tester
            ? L("Tester mode: no real drops are spent.", "Modo teste: nenhuma gota de verdade é gasta.")
            : L(`You have 💧 ${num(balance)}`, `Você tem 💧 ${num(balance)}`),
        ),
      );
      body.append(actions);
    }
    dialog.replaceChildren(body);
    dialog.classList.remove("celebrating");
    dialog.setAttribute("aria-label", ware.name);
    if (!dialog.open) dialog.showModal();
  };

  /** Buying asks once more, in place, before spending anything. */
  const confirm = (ware: Ware, price: number, actions: HTMLElement): void => {
    const { name } = ware;
    const question = element(
      "p",
      "shop-confirm",
      L(`Spend 💧 ${num(price)} on ${name}?`, `Gastar 💧 ${num(price)} com ${name}?`),
    );
    const yes = element("button", "btn primary", L("Yes, unlock! ✨", "Sim, desbloquear! ✨"));
    const no = element("button", "btn ghost", L("Cancel", "Cancelar"));
    yes.type = "button";
    no.type = "button";
    no.addEventListener("click", () => openWare(ware));
    yes.addEventListener("click", async () => {
      yes.disabled = true;
      no.disabled = true;
      try {
        const purchase = await ware.buy();
        wallet = purchase.wallet;
        ware.bought();
        render();
        celebrate(ware, purchase.simulated ? "test" : "bought");
      } catch (error) {
        console.error("Could not buy it:", error);
        toast(L("Could not unlock it. Try again?", "Não deu pra desbloquear. Tentar de novo?"));
        openWare(ware);
      }
    });
    const row = element("div", "shop-confirm-row");
    row.append(no, yes);
    actions.replaceChildren(question, row);
    yes.focus();
  };

  /** Something new: rays, confetti and a button to use it right away. */
  const celebrate = (ware: Ware, how: "bought" | "mission" | "test"): void => {
    const body = element("div", "shop-body");
    const eyebrow =
      how === "mission"
        ? L("🏅 Challenge complete!", "🏅 Desafio cumprido!")
        : how === "test"
          ? L("🧪 Test purchase", "🧪 Compra de teste")
          : L("🔓 Unlocked!", "🔓 Desbloqueado!");
    body.append(header(ware, eyebrow));
    body.querySelector("h2")!.textContent = L(`${ware.name} is yours! 🎉`, `${ware.name} é seu! 🎉`);
    const actions = element("div", "shop-confirm-row");
    const use = element("button", "btn primary", L(`Use ${ware.name} now`, `Usar ${ware.name} agora`));
    const later = element("button", "btn ghost", L("Later", "Depois"));
    use.type = "button";
    later.type = "button";
    use.addEventListener("click", () => {
      ware.use();
      close();
    });
    later.addEventListener("click", close);
    actions.append(later, use);
    body.append(actions);

    const confetti = element("div", "shop-confetti");
    for (let i = 0; i < 36; i++) {
      const piece = element("i", "");
      piece.style.setProperty("--x", `${Math.random() * 100}%`);
      piece.style.setProperty("--delay", `${Math.random() * 0.5}s`);
      piece.style.setProperty("--spin", `${Math.random() * 720 - 360}deg`);
      piece.style.setProperty("--drift", `${Math.random() * 80 - 40}px`);
      piece.style.background = CONFETTI_COLORS[i % CONFETTI_COLORS.length];
      confetti.append(piece);
    }
    dialog.replaceChildren(body, confetti);
    dialog.classList.add("celebrating");
    if (!dialog.open) dialog.showModal();
    use.focus();
  };

  const pick = (id: string): void => {
    if (owns(id)) context.choose(id);
    else open(id);
  };

  render();
  return {
    sync,
    pick,
    render,
    items: () => wallet?.items ?? [],
    itemPrice,
    openItem: (accessory, image) => openWare(itemWare(accessory, image)),
  };
}
