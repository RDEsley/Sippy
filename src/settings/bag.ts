/**
 * The Bag page: chests waiting to be opened, items the pet can use, rare
 * coins, and the odds. What a chest holds is decided by the core
 * (src-tauri/src/chests.rs) the moment it opens; here it's only shown, one
 * item at a time.
 */
import { emit } from "@tauri-apps/api/event";

import { openChests, type Bag, type BagItem, type ChestOdds, type Found, type Wallet } from "../shared/bridge";
import { iconElement, type IconName } from "../shared/icons";
import { L, num, plural, tr } from "../shared/i18n";
import { RARITIES, rarityName, type Rarity } from "../shared/rarity";
import { characterById } from "../pet/characters";
import { accessoryById } from "../pet/accessories";
import { chestArt, type ChestKind } from "./chestArt";
import { playChest, type LootLook } from "./chestShow";
import { element } from "./dom";

export interface BagContext {
  wallet: () => Wallet | null;
  tester: () => boolean;
  /** The wallet as the core left it after opening a chest. */
  onWallet: (wallet: Wallet) => void;
  /** Pictures of what a chest can bring. */
  accessoryImage: (id: string) => string;
  petImage: (id: string) => string;
  /** Whether the pet is there to use an item. Says why when it isn't. */
  petIsHere: () => Promise<boolean>;
  toast: (message: string) => void;
}

export interface BagPage {
  render: () => void;
  /** Opens the oldest chest of a kind. */
  open: (kind: ChestKind) => void;
}

/** How many chests can be opened together (the core has the same limit). */
const MOST_AT_ONCE = 10;

const kindOf = (id: string): ChestKind => (id.includes("weekly") ? "weekly" : "daily");
const chestName = (kind: ChestKind): string =>
  kind === "weekly" ? L("Weekly chest", "Baú semanal") : L("Daily chest", "Baú diário");
const chestNames = (kind: ChestKind, count: number): string =>
  kind === "weekly"
    ? L(`${count} weekly chests`, `${count} baús semanais`)
    : L(`${count} daily chests`, `${count} baús diários`);
/** The oldest chest of a kind still waiting, if there's one. */
export const waitingChest = (bag: Bag | undefined, kind: ChestKind): string | undefined =>
  bag?.chests.find((id) => kindOf(id) === kind);

/** 12.34 -> "12.3%", 0.01 -> "0.01%". */
const percent = (value: number): string => `${num(value, value < 1 ? 2 : 1)}%`;

const ITEMS: readonly { id: BagItem; icon: IconName; name: string; about: string }[] = [
  {
    id: "ultimate",
    icon: "bolt",
    name: "Ultimate",
    about: "Any pet does its ultimate, whatever its level. One comes in every daily chest.",
  },
  { id: "hobby", icon: "party", name: "Hobby", about: "Your pet does one of its hobbies right away." },
  {
    id: "firework",
    icon: "firework",
    name: "Firework",
    about: "Goes up from where your pet is to the top of your screen.",
  },
];

export function setUpBag(context: BagContext): BagPage {
  const $ = (id: string): HTMLElement => document.getElementById(id)!;
  const dialog = $("chest-dialog") as HTMLDialogElement;

  // --- The page ---------------------------------------------------------------

  const chestTile = (kind: ChestKind, bag: Bag): HTMLElement => {
    const count = bag.chests.filter((id) => kindOf(id) === kind).length;
    const tile = element("article", `chest-tile is-${kind}${count > 0 ? " is-ready" : ""}`);
    const art = element("div", "chest-art");
    art.innerHTML = chestArt(kind);
    const { fewest, most } = bag[kind];
    const text = element("div", "chest-tile-text");
    text.append(
      element("strong", "", chestName(kind)),
      element(
        "small",
        "muted",
        count > 0
          ? L(`${fewest} to ${most} items inside`, `De ${fewest} a ${most} itens dentro`)
          : kind === "weekly"
            ? L("Finish the 3 weekly quests to earn it", "Termine as 3 missões semanais pra ganhar")
            : L("Finish all the daily quests to earn it", "Termine todas as missões do dia pra ganhar"),
      ),
    );
    const buttons = element("div", "chest-buttons");
    const open = element(
      "button",
      `btn ${count > 1 ? "secondary" : "primary"}`,
      count > 0 ? L("Open", "Abrir") : L("Locked", "Bloqueado"),
    );
    open.type = "button";
    open.disabled = count === 0;
    open.addEventListener("click", () => start(waitingChest(context.wallet()?.bag, kind)));
    buttons.append(open);
    if (count > 1) {
      const all = element(
        "button",
        "btn primary",
        count > MOST_AT_ONCE
          ? L(`Open ${MOST_AT_ONCE}`, `Abrir ${MOST_AT_ONCE}`)
          : L(`Open all (×${count})`, `Abrir todos (×${count})`),
      );
      all.type = "button";
      all.addEventListener("click", () => {
        const waiting = context.wallet()?.bag.chests.filter((id) => kindOf(id) === kind) ?? [];
        start(...waiting.slice(0, MOST_AT_ONCE));
      });
      buttons.append(all);
    }
    tile.append(art, text, buttons);
    if (count > 1) tile.append(element("b", "chest-count", `×${count}`));
    if (context.tester()) {
      const test = element("button", "btn ghost small", L("🧪 Test", "🧪 Testar"));
      test.type = "button";
      test.title = L("Opens one just for show: nothing is kept", "Abre um só pra ver: nada fica guardado");
      test.addEventListener("click", () => start(`test:${kind}`));
      tile.append(test);
    }
    return tile;
  };

  const itemTile = ({ id, icon, name, about }: (typeof ITEMS)[number], bag: Bag): HTMLElement => {
    const count = bag[id];
    const tile = element("article", `bag-item${count === 0 && !context.tester() ? " is-empty" : ""}`);
    const picture = element("span", "bag-item-icon");
    picture.append(iconElement(icon));
    const use = element("button", "btn secondary small", L("Use", "Usar"));
    use.type = "button";
    use.disabled = count === 0 && !context.tester();
    use.setAttribute("aria-label", `${L("Use", "Usar")}: ${tr(name)}`);
    use.addEventListener("click", async () => {
      if (!(await context.petIsHere())) return;
      await emit("pet:use", id);
      context.toast(L("Look at your desktop! ✨", "Olha a sua área de trabalho! ✨"));
    });
    const title = element("strong", "", tr(name));
    const amount = element("b", "bag-item-count", id === "ultimate" ? `${count}/${bag.mostUltimates}` : `×${count}`);
    tile.append(picture, title, amount, element("small", "muted", tr(about)), use);
    return tile;
  };

  const coinTile = (bag: Bag): HTMLElement => {
    const tile = element("article", "bag-item is-coin");
    const picture = element("span", "bag-item-icon");
    picture.append(iconElement("coin"));
    tile.append(
      picture,
      element("strong", "", L("Rare coins", "Moedas raras")),
      element("b", "bag-item-count", `×${bag.coins}`),
      element(
        "small",
        "muted",
        L(
          "Trade them for epic, legendary and mythic accessories, in Pet → Accessories.",
          "Troque por acessórios épicos, lendários e míticos, em Pet → Acessórios.",
        ),
      ),
    );
    return tile;
  };

  const render = (): void => {
    const bag = context.wallet()?.bag;
    const badge = $("bag-badge");
    badge.hidden = !bag?.chests.length;
    badge.textContent = String(bag?.chests.length ?? 0);
    if (!bag) return;
    const waiting = bag.chests.length;
    $("bag-line").textContent =
      waiting > 0
        ? L(
            `${waiting} ${plural(waiting, "chest is", "chests are", "", "")} waiting for you.`,
            `${waiting} ${plural(waiting, "", "", "baú esperando", "baús esperando")} por você.`,
          )
        : L("Finish your quests to earn chests.", "Termine suas missões pra ganhar baús.");
    $("chest-shelf").replaceChildren(chestTile("daily", bag), chestTile("weekly", bag));
    $("chest-promise").replaceChildren(promise("epic", bag.epicWithin), promise("legendary", bag.legendaryWithin));
    $("bag-items").replaceChildren(...ITEMS.map((item) => itemTile(item, bag)), coinTile(bag));
    $("bag-found").replaceChildren(
      ...RARITIES.map((rarity) => {
        const cell = element("li", `rarity-${rarity}`);
        cell.append(element("strong", "", num(bag.found[rarity] ?? 0)), element("small", "", rarityName(rarity)));
        return cell;
      }),
    );
    $("bag-opened").textContent =
      `${num(bag.opened)} ${plural(bag.opened, "chest opened", "chests opened", "baú aberto", "baús abertos")}`;
  };

  /** How far the next good one is, at most. */
  const promise = (rarity: Rarity, within: number): HTMLElement => {
    const pill = element("span", `promise rarity-${rarity}`);
    pill.append(
      element("strong", "", rarityName(rarity)),
      document.createTextNode(
        within === 1
          ? L(" in your next chest", " no próximo baú")
          : L(` in ${within} chests at most`, ` em até ${within} baús`),
      ),
    );
    return pill;
  };

  // --- The odds ---------------------------------------------------------------

  const showOdds = (): void => {
    const bag = context.wallet()?.bag;
    if (!bag) return;
    const body = element("div", "shop-body odds");
    const title = element("h2", "", L("Chest odds", "Chances dos baús"));
    title.id = "chest-title";
    const table = element("table", "odds-table");
    const row = (label: string, value: (odds: ChestOdds) => string, className = ""): void => {
      const line = element("tr", className);
      line.append(element("th", "", label), element("td", "", value(bag.daily)), element("td", "", value(bag.weekly)));
      table.append(line);
    };
    const head = element("tr", "");
    head.append(
      element("th", "", L("Last item", "Último item")),
      element("th", "", L("Daily", "Diário")),
      element("th", "", L("Weekly", "Semanal")),
    );
    table.append(head);
    RARITIES.forEach((rarity, index) =>
      row(rarityName(rarity), (odds) => percent(odds.best[index]), `rarity-${rarity}`),
    );
    row(L("Special pet", "Pet Especial"), (odds) => percent(odds.special), "rarity-mythic");
    row(L("Items", "Itens"), (odds) => L(`${odds.fewest} to ${odds.most}`, `${odds.fewest} a ${odds.most}`));
    const notes = element("ul", "odds-notes");
    for (const note of [
      L(
        "Every chest has an Ultimate, and the weekly one also has a rare coin. The last item is where the luck is: these are its odds.",
        "Todo baú tem uma Ultimate, e o semanal também tem uma moeda rara. A sorte está no último item: estas são as chances dele.",
      ),
      L(
        "The most items only come when the last one is legendary or mythic.",
        "O máximo de itens só vem quando o último é lendário ou mítico.",
      ),
      L(
        `Bad luck runs out: an epic or better comes in ${bag.epicWithin} more chests at most, and a legendary or better in ${bag.legendaryWithin}.`,
        `O azar tem limite: um épico ou melhor vem em até ${bag.epicWithin} baús, e um lendário ou melhor em até ${bag.legendaryWithin}.`,
      ),
      L(
        "Accessories never repeat. Once you have them all, coins or drops come instead.",
        "Acessórios nunca se repetem. Quando você tiver todos, vêm moedas ou gotas no lugar.",
      ),
      L("Special pets only come while their event is on.", "Pets Especiais só vêm enquanto o evento deles durar."),
      L("Chests can't be bought: you earn them by drinking water.", "Baú não se compra: você ganha bebendo água."),
    ])
      notes.append(element("li", "", note));
    body.append(closeButton(), title, table, notes);
    dialog.className = "shop-dialog odds-dialog";
    dialog.replaceChildren(body);
    if (!dialog.open) dialog.showModal();
  };
  $("chest-odds").addEventListener("click", showOdds);

  // --- Opening a chest ----------------------------------------------------------

  const close = (): void => {
    if (dialog.open) dialog.close();
  };
  dialog.addEventListener("click", (event) => {
    if (event.target === dialog) close();
  });
  const closeButton = (): HTMLButtonElement => {
    const button = element("button", "shop-close", "✕");
    button.type = "button";
    button.setAttribute("aria-label", tr("Close"));
    button.addEventListener("click", close);
    return button;
  };

  /** Opens these chests, all of the same kind, in one go. */
  const start = (...chests: (string | undefined)[]): void => {
    const ids = chests.filter((id) => id !== undefined);
    const [id] = ids;
    if (!id || dialog.open) return;
    const kind = kindOf(id);
    playChest(dialog, {
      kind,
      many: ids.length > 1,
      title: id.startsWith("test:")
        ? `${chestName(kind)} · ${L("test", "teste")}`
        : ids.length > 1
          ? chestNames(kind, ids.length)
          : chestName(kind),
      open: async () => {
        const { wallet, found } = await openChests(ids);
        context.onWallet(wallet);
        return found;
      },
      look: describe,
      onError: (error) => {
        console.error("Could not open the chest:", error);
        context.toast(L("Could not open it. Try again?", "Não deu pra abrir. Tentar de novo?"));
      },
    });
  };

  const describe = ({ kind, id, amount }: Found): LootLook => {
    switch (kind) {
      case "drops":
        return { name: `+${num(amount)} ${L("drops", "gotas")}`, icon: "drop" };
      case "coin":
        return {
          name: `+${amount} ${plural(amount, "rare coin", "rare coins", "moeda rara", "moedas raras")}`,
          icon: "coin",
        };
      case "accessory":
        return {
          name: tr(accessoryById(id ?? "")?.name ?? ""),
          icon: "hat",
          image: context.accessoryImage(id ?? "") || undefined,
        };
      case "pet":
        return { name: characterById(id ?? "").name, icon: "paw", image: context.petImage(id ?? "") || undefined };
      default: {
        const known = ITEMS.find((item) => item.id === kind)!;
        return { name: amount > 1 ? `${tr(known.name)} ×${amount}` : tr(known.name), icon: known.icon };
      }
    }
  };

  return { render, open: (kind) => start(waitingChest(context.wallet()?.bag, kind)) };
}

const CONFETTI_COLORS = ["#45b4f0", "#ffcc4d", "#ff7b5c", "#4fd39a", "#a98dff", "#ff8fb1"];

/** A shower of paper, for something good. */
export function confetti(pieces = 36): HTMLElement {
  const box = element("div", "shop-confetti");
  for (let i = 0; i < pieces; i++) {
    const piece = element("i", "");
    piece.style.setProperty("--x", `${Math.random() * 100}%`);
    piece.style.setProperty("--delay", `${Math.random() * 0.5}s`);
    piece.style.setProperty("--spin", `${Math.random() * 720 - 360}deg`);
    piece.style.setProperty("--drift", `${Math.random() * 80 - 40}px`);
    piece.style.background = CONFETTI_COLORS[i % CONFETTI_COLORS.length];
    box.append(piece);
  }
  return box;
}
