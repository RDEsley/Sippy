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
import { rarityName, type Rarity } from "../shared/rarity";
import { characterById } from "../pet/characters";
import { L, num, plural, tr } from "../shared/i18n";
import { petLevel } from "../shared/petLevel";
import { confetti } from "./bag";
import { element } from "./dom";
import {
  coinPriceOf,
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
import { isPetVisible, UPCOMING_PETS } from "../shared/upcoming";

export interface ShopContext {
  picker: HTMLElement;
  settings: () => Settings;
  /** Puts a locked pet on the Pet page, to see what it can do before getting it. `null` goes back to the shop. */
  visit: (id: string | null) => void;
  /** The locked pet on the Pet page, if there is one. */
  visiting: () => string | null;
  /** Makes a pet the one on the desktop. */
  choose: (id: string) => void;
  /** Puts an accessory on the pet. */
  wear: (accessory: Accessory) => void;
  /** An accessory was bought. */
  onItemBought: () => void;
  /** The balance, the bag or the pets may have changed. */
  onChange: () => void;
  /** Whether something else is on stage, that shows new pets itself. */
  busy: () => boolean;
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
  coinPrice: (id: string) => number | undefined;
  wallet: () => Wallet | null;
  /** The wallet changed outside of the shop. */
  setWallet: (wallet: Wallet) => void;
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
  /** What it costs in rare coins, if it can be traded for them. */
  coins?: number;
  rarity?: Rarity;
  /** How to get it besides buying. */
  source?: string;
  buy: (coins: boolean) => Promise<{ wallet: Wallet; simulated: boolean }>;
  /** Shows it for sale again, after changing your mind. */
  show: () => void;
  /** After buying it. */
  bought: () => void;
  use: () => void;
}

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

  /** The pet last chosen: a new one scrolls into view. */
  let shownPet = "";
  const showChosen = (): void => {
    const chosen = context.settings().character;
    if (chosen === shownPet) return;
    const tile = shelves.owned.querySelector<HTMLElement>(`[data-id="${chosen}"]`);
    if (!tile?.offsetParent) return; // Not on screen yet.
    shownPet = chosen;
    tile.scrollIntoView({ block: "nearest" });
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
      arrange();
      shelves.owned.scrollTop = 0;
    });
  }

  /** Your pets on one side; the ones still to unlock wait in the shop. Testers have them all, new ones included. */
  const arrange = (): void => {
    // Pets that aren't out yet stay locked in the shop, and only testers see them.
    const shelfOf = (id: string): HTMLElement | null =>
      UPCOMING_PETS.includes(id)
        ? isPetVisible(id, context.settings())
          ? shelves.special
          : null
        : owns(id)
          ? shelves.owned
          : SPECIAL_PETS.includes(id)
            ? shelves.special
            : shelves.locked;
    // Only when something changed, so nobody loses their place with the keyboard.
    if (tiles.some((tile) => tile.parentElement !== shelfOf(tile.dataset.id ?? ""))) {
      for (const tile of tiles) {
        const shelf = shelfOf(tile.dataset.id ?? "");
        if (shelf) shelf.append(tile);
        else tile.remove();
      }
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
      }
    }
    showChosen();
    const locked = shelves.locked.childElementCount;
    const special = shelves.special.childElementCount;
    shelves.locked.hidden = locked === 0;
    document.querySelector<HTMLElement>("#special-pets")!.hidden = special === 0;
    // The countdown is only about the pets of the event going on.
    const event = [...shelves.special.children].some(
      (tile) => !UPCOMING_PETS.includes((tile as HTMLElement).dataset.id!),
    );
    for (const id of ["#event-left", "#event-note"]) document.querySelector<HTMLElement>(id)!.hidden = !event;
    document.querySelector<HTMLElement>("#shop-empty")!.hidden = locked > 0 || (special > 0 && !eventOver(wallet));
  };

  const render = (): void => {
    arrange();
    const drops = num(wallet?.drops ?? 0);
    document.querySelector("#drops-count")!.textContent = drops;
    document.querySelector("#wallet-drops")!.textContent = drops;
    const coins = num(wallet?.bag.coins ?? 0);
    document.querySelector("#coins-count")!.textContent = coins;
    document.querySelector("#wallet-coins")!.textContent = coins;
    const balance = L(`${drops} drops and ${coins} rare coins`, `${drops} gotas e ${coins} moedas raras`);
    const chip = document.querySelector<HTMLElement>("#drops-chip")!;
    chip.title = L(`${balance}: spend them on new pets`, `${balance}: gaste com pets novos`);
    chip.setAttribute("aria-label", chip.title);
    document.querySelector<HTMLElement>("#shop-wallet")!.title = balance;
    renderEvent();
    const visited = context.visiting();
    // Its challenge was just finished: it isn't a visit any more.
    if (visited && reallyOwns(visited)) context.visit(null);
    else showOffer();
    // Something new can be bought right now: an exclamation mark on the way there.
    const canBuy = tiles.some(({ dataset: { id = "" } }) => {
      const affordable =
        (priceOf(id, wallet) ?? Infinity) <= (wallet?.drops ?? 0) ||
        (coinPriceOf(id, wallet) ?? Infinity) <= (wallet?.bag.coins ?? 0);
      return affordable && !owns(id) && !gone(id);
    });
    for (const button of document.querySelectorAll<HTMLElement>("#shop-toggle, [data-panel='pets']")) {
      button.classList.toggle("has-news", canBuy);
    }
    const tester = !!context.settings().testerMode;
    for (const button of tiles) {
      const id = button.dataset.id ?? "";
      const character = characterById(id);
      const upcoming = UPCOMING_PETS.includes(id);
      const owned = owns(id) && !upcoming;
      button.classList.toggle("is-locked", !owned);
      button.classList.toggle("is-gone", !owned && gone(id));
      button.querySelector(".char-tag")?.remove();
      const level = button.querySelector<HTMLElement>(".char-level")!;
      button
        .querySelector(".char-name")!
        .classList.toggle("legendary", owned && petLevel(history?.petTime?.[id]).mastered);
      if (owned) {
        const pet = petLevel(history?.petTime?.[id]);
        level.textContent = `${L("Lv", "Nv")} ${pet.level}`;
        button.title = tr(character.tagline);
      } else {
        const price = priceOf(id, wallet);
        const coins = coinPriceOf(id, wallet);
        level.textContent = upcoming
          ? L("Coming soon", "Em breve")
          : gone(id)
            ? L("Unavailable", "Indisponível")
            : [price !== undefined && `💧 ${num(price)}`, coins !== undefined && `🪙 ${coins}`]
                .filter(Boolean)
                .join("  ");
        const mission = missionFor(id);
        button.title = mission ? `${character.name} · ${mission.text()}` : character.name;
      }
      // Tester mode picks anything, but the shop can still be tried from a tag.
      if (tester && !upcoming && !reallyOwns(id)) {
        const tag = element("span", "char-tag", "🧪");
        tag.title = L("Try the shop (no real drops)", "Testar a loja (sem gotas de verdade)");
        tag.addEventListener("click", (event) => {
          event.stopPropagation();
          open(id);
        });
        button.append(tag);
      }
    }
    context.onChange();
  };

  // --- Rewards ----------------------------------------------------------------

  /** Celebrates pets that joined since last time (a mission, or bought from the desktop). */
  const welcomeNewPets = (): void => {
    if (!wallet) return;
    const fresh = wallet.pets.filter((id) => !known.has(id));
    for (const id of fresh) known.add(id);
    if (fresh.length > 0 && !context.busy()) celebrate(petWare(fresh[0]), "mission");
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
      coins: coinPriceOf(id, wallet),
      buy: (coins) => buyPet(id, coins),
      show: () => showOffer(true),
      bought: () => {
        known.add(id);
        context.visit(null);
      },
      use: () => context.choose(id),
    };
  };
  const itemPrice = (id: string): number | undefined => wallet?.itemPrices?.find((tag) => tag.id === id)?.price;
  const coinPrice = (id: string): number | undefined => wallet?.coinPrices?.find((tag) => tag.id === id)?.price;
  const itemWare = (accessory: Accessory, image: string): Ware => ({
    id: accessory.id,
    name: tr(accessory.name),
    tagline: "shop" in accessory.unlock ? tr(accessory.unlock.description) : "",
    image,
    price: itemPrice(accessory.id),
    coins: coinPrice(accessory.id),
    rarity: accessory.rarity,
    source:
      "chest" in accessory.unlock
        ? L("Comes in chests", "Vem nos baús")
        : "level" in accessory.unlock
          ? L(
              `Unlocks at level ${accessory.unlock.level}. It can come in a chest too`,
              `Libera no nível ${accessory.unlock.level}. Também pode vir num baú`,
            )
          : undefined,
    buy: (coins) => buyItem(accessory.id, coins),
    show: () => openWare(itemWare(accessory, image)),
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
      ware.rarity
        ? element("span", `rarity-tag rarity-${ware.rarity}`, rarityName(ware.rarity))
        : element("p", "shop-tagline", ware.tagline),
    );
    head.querySelector<HTMLButtonElement>(".shop-close")!.type = "button";
    head.querySelector<HTMLButtonElement>(".shop-close")!.setAttribute("aria-label", tr("Close"));
    head.querySelector(".shop-close")!.addEventListener("click", close);
    return head;
  };

  const open = (id: string): void => {
    context.visit(id);
    showOffer(true);
  };

  /** A button that buys something with drops, or with coins. */
  const payButton = (ware: Ware, price: number, coins: boolean, actions: HTMLElement): HTMLButtonElement => {
    const tester = !!context.settings().testerMode;
    const icon = coins ? "🪙" : "💧";
    const missing = tester ? 0 : Math.max(0, price - ((coins ? wallet?.bag.coins : wallet?.drops) ?? 0));
    const label =
      missing > 0
        ? L(`You need ${icon} ${num(missing)} more`, `Faltam ${icon} ${num(missing)}`)
        : coins
          ? L(`Trade for 🪙 ${num(price)}`, `Trocar por 🪙 ${num(price)}`)
          : L(`Unlock for 💧 ${num(price)}`, `Desbloquear por 💧 ${num(price)}`);
    const button = element("button", `btn ${coins ? "secondary" : "primary"} full`, label);
    button.type = "button";
    button.disabled = missing > 0;
    button.addEventListener("click", () => confirm(ware, price, actions, coins));
    return button;
  };
  const balanceNote = (coins: boolean): string =>
    context.settings().testerMode
      ? L("Tester mode: nothing real is spent.", "Modo teste: nada de verdade é gasto.")
      : coins
        ? L(
            `You have 🪙 ${wallet?.bag.coins ?? 0}. Rare coins come in chests.`,
            `Você tem 🪙 ${wallet?.bag.coins ?? 0}. Moedas raras vêm nos baús.`,
          )
        : L(`You have 💧 ${num(wallet?.drops ?? 0)}`, `Você tem 💧 ${num(wallet?.drops ?? 0)}`);

  /** What the offer on the Pet page says now: it's only drawn again when that changes. */
  let offered = "";

  /** How to get the locked pet that's on the Pet page: its challenge and its prices. */
  const showOffer = (redraw = false): void => {
    const id = context.visiting();
    if (!id) return;
    const ware = petWare(id);
    const mission = missionFor(id);
    const done = mission && history ? mission.progress(history, goal()) : null;
    const now = JSON.stringify([id, gone(id), done, wallet?.drops, wallet?.bag.coins, !!context.settings().testerMode]);
    if (now === offered && !redraw) return;
    offered = now;
    const card = document.querySelector<HTMLElement>("#pet-offer")!;
    const head = element("div", "offer-head");
    head.append(element("h2", "", L("How to unlock it", "Como desbloquear")));
    card.replaceChildren(head);
    if (gone(id)) {
      const note = L(
        "This event pet can't be unlocked any more.",
        "Este pet de evento não pode mais ser desbloqueado.",
      );
      card.append(element("p", "shop-event", note));
      return;
    }
    if (wallet && isEventPet(id, wallet)) {
      const day = eventLastDay(wallet);
      head.append(element("span", "offer-until", L(`Only until ${day}`, `Só até ${day}`)));
    }
    if (mission && done) {
      const { value, target } = done;
      const box = element("div", "shop-mission");
      const bar = element("div", "quest-bar");
      const fill = element("span", "");
      fill.style.width = `${Math.min(1, value / target) * 100}%`;
      bar.append(fill);
      const count = Math.min(value, target);
      box.append(
        element("span", "shop-mission-icon", mission.icon),
        element("strong", "", mission.text()),
        bar,
        element(
          "small",
          "muted",
          L(`${count} / ${target} · free when done`, `${count} / ${target} · grátis ao completar`),
        ),
      );
      card.append(box, element("div", "shop-or", L("or", "ou")));
    }
    const actions = element("div", "shop-actions");
    const prices = element("div", "offer-prices");
    if (ware.price !== undefined) prices.append(payButton(ware, ware.price, false, actions));
    if (ware.coins !== undefined) prices.append(payButton(ware, ware.coins, true, actions));
    actions.append(prices);
    if (context.settings().testerMode) actions.append(element("small", "muted", balanceNote(false)));
    card.append(actions);
  };

  const openWare = (ware: Ware): void => {
    const { price, coins } = ware;
    const body = element("div", "shop-body");
    const tester = !!context.settings().testerMode;
    body.append(header(ware, tester ? L("🧪 Tester mode", "🧪 Modo teste") : L("🔒 Locked", "🔒 Bloqueado")));
    const pay = (amount: number, withCoins: boolean): void => {
      const actions = element("div", "shop-actions");
      actions.append(payButton(ware, amount, withCoins, actions), element("small", "muted", balanceNote(withCoins)));
      body.append(actions);
    };
    if (price !== undefined) pay(price, false);
    if (ware.source) {
      const box = element("div", "shop-source");
      box.append(element("span", "", "🧰"), element("strong", "", ware.source));
      body.append(box);
    }
    if (coins !== undefined) {
      if (price !== undefined || ware.source) body.append(element("div", "shop-or", L("or", "ou")));
      pay(coins, true);
    }
    dialog.replaceChildren(body);
    dialog.classList.remove("celebrating");
    dialog.setAttribute("aria-label", ware.name);
    if (!dialog.open) dialog.showModal();
  };

  /** Buying asks once more, in place, before spending anything. */
  const confirm = (ware: Ware, price: number, actions: HTMLElement, coins = false): void => {
    const { name } = ware;
    const icon = coins ? "🪙" : "💧";
    const question = element(
      "p",
      "shop-confirm",
      L(`Spend ${icon} ${num(price)} on ${name}?`, `Gastar ${icon} ${num(price)} com ${name}?`),
    );
    const yes = element("button", "btn primary", L("Yes, unlock! ✨", "Sim, desbloquear! ✨"));
    const no = element("button", "btn ghost", L("Cancel", "Cancelar"));
    yes.type = "button";
    no.type = "button";
    no.addEventListener("click", () => ware.show());
    yes.addEventListener("click", async () => {
      yes.disabled = true;
      no.disabled = true;
      try {
        const purchase = await ware.buy(coins);
        wallet = purchase.wallet;
        ware.bought();
        render();
        celebrate(ware, purchase.simulated ? "test" : "bought");
      } catch (error) {
        console.error("Could not buy it:", error);
        toast(L("Could not unlock it. Try again?", "Não deu pra desbloquear. Tentar de novo?"));
        ware.show();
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

    dialog.replaceChildren(body, confetti());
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
    coinPrice,
    wallet: () => wallet,
    setWallet: (next) => {
      wallet = next;
      for (const id of next.pets) known.add(id); // The chest already celebrated it.
      render();
    },
    openItem: (accessory, image) => openWare(itemWare(accessory, image)),
  };
}
