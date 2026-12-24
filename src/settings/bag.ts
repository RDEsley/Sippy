/**
 * The Bag page: chests waiting to be opened, items the pet can use, rare
 * coins, and the odds. What a chest holds is decided by the core
 * (src-tauri/src/chests.rs) the moment it opens; here it's only shown, one
 * item at a time.
 */
import { emit } from "@tauri-apps/api/event";

import { openChest, type Bag, type BagItem, type ChestOdds, type Found, type Wallet } from "../shared/bridge";
import { iconElement, type IconName } from "../shared/icons";
import { L, num, plural, tr } from "../shared/i18n";
import { RARITIES, rarityName, type Rarity } from "../shared/rarity";
import { characterById } from "../pet/characters";
import { accessoryById } from "../pet/accessories";
import { sounds } from "../pet/sounds";
import { chestArt, type ChestKind } from "./chestArt";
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

const kindOf = (id: string): ChestKind => (id.includes("weekly") ? "weekly" : "daily");
const chestName = (kind: ChestKind): string =>
  kind === "weekly" ? L("Weekly chest", "Baú semanal") : L("Daily chest", "Baú diário");
/** The oldest chest of a kind still waiting, if there's one. */
export const waitingChest = (bag: Bag | undefined, kind: ChestKind): string | undefined =>
  bag?.chests.find((id) => kindOf(id) === kind);

const rank = (rarity: Rarity): number => RARITIES.indexOf(rarity);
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
  let opening = false;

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
    const open = element("button", "btn primary", count > 0 ? L("Open", "Abrir") : L("Locked", "Bloqueado"));
    open.type = "button";
    open.disabled = count === 0;
    open.addEventListener("click", () => start(waitingChest(context.wallet()?.bag, kind)));
    tile.append(art, text, open);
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
        "Every chest has an Ultimate. The last item is where the luck is: these are its odds.",
        "Todo baú tem uma Ultimate. A sorte está no último item: estas são as chances dele.",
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
    if (event.target === dialog && !opening) close();
  });
  const closeButton = (): HTMLButtonElement => {
    const button = element("button", "shop-close", "✕");
    button.type = "button";
    button.setAttribute("aria-label", tr("Close"));
    button.addEventListener("click", close);
    return button;
  };

  const start = (id: string | undefined): void => {
    if (!id || opening) return;
    const kind = kindOf(id);
    const body = element("div", "chest-stage");
    const title = element("h2", "", chestName(kind));
    title.id = "chest-title";
    const box = element("button", `chest-big is-${kind}`);
    box.type = "button";
    box.setAttribute("aria-label", L("Open the chest", "Abrir o baú"));
    box.innerHTML = `<span class="chest-rays"></span><span class="chest-glow"></span>${chestArt(kind)}`;
    const hint = element("p", "chest-hint", L("Tap the chest to open it", "Clique no baú pra abrir"));
    body.append(closeButton(), title, box, hint);
    box.addEventListener("click", async () => {
      if (opening) return;
      opening = true;
      hint.textContent = "";
      box.classList.add("is-shaking");
      sounds.play("clack");
      try {
        const [{ wallet, found }] = await Promise.all([
          openChest(id),
          wait(calm() ? 0 : kind === "weekly" ? 1500 : 1100),
        ]);
        const best = found.reduce((top, { rarity }) => (rank(rarity) > rank(top) ? rarity : top), "common" as Rarity);
        // Only a hint: the colour of the light, a moment before the items.
        box.classList.add("is-open", `rarity-${kind === "weekly" || rank(best) >= rank("legendary") ? best : "rare"}`);
        box.classList.remove("is-shaking");
        sounds.play("chime");
        await wait(calm() ? 0 : 750);
        context.onWallet(wallet);
        reveal(kind, found, 0, id.startsWith("test:"));
      } catch (error) {
        console.error("Could not open the chest:", error);
        context.toast(L("Could not open it. Try again?", "Não deu pra abrir. Tentar de novo?"));
        close();
      } finally {
        opening = false;
      }
    });
    dialog.className = `shop-dialog chest-dialog is-${kind}`;
    dialog.replaceChildren(body);
    if (!dialog.open) dialog.showModal();
    box.focus({ preventScroll: true });
  };

  /** One item at a time, the best one last. */
  const reveal = (kind: ChestKind, found: Found[], index: number, test: boolean): void => {
    if (!dialog.open) return; // Closed on the way: everything is in the bag anyway.
    const item = found[index];
    const last = index === found.length - 1;
    const good = rank(item.rarity) >= rank("epic");
    const body = element("div", "chest-stage");
    const heading = element(
      "span",
      "eyebrow",
      test ? `${L("Test chest", "Baú de teste")} · ${index + 1}/${found.length}` : `${index + 1}/${found.length}`,
    );
    const card = foundCard(item, true);
    if (good) card.classList.add("is-great");
    const next = element("button", "btn primary", last ? L("See everything", "Ver tudo") : L("Next", "Próximo"));
    next.type = "button";
    next.addEventListener("click", () => (last ? summary(kind, found, test) : reveal(kind, found, index + 1, test)));
    const row = element("div", "shop-confirm-row");
    if (!last) {
      const skip = element("button", "btn ghost", L("Skip", "Pular"));
      skip.type = "button";
      skip.addEventListener("click", () => summary(kind, found, test));
      row.append(skip);
    }
    row.append(next);
    const dots = element("div", "reveal-dots");
    found.forEach((_, step) => dots.append(element("i", step <= index ? "is-on" : "")));
    body.append(heading, card, dots, row);
    if (good) body.append(confetti(rank(item.rarity) >= rank("legendary") ? 60 : 28));
    dialog.replaceChildren(body);
    sounds.play(good ? "fanfare" : "pop");
    next.focus({ preventScroll: true });
  };

  const summary = (kind: ChestKind, found: Found[], test: boolean): void => {
    const body = element("div", "chest-stage is-summary");
    const title = element(
      "h2",
      "",
      test ? L("Just a test: nothing was kept", "Só um teste: nada foi guardado") : L("All yours!", "Tudo seu!"),
    );
    title.id = "chest-title";
    const grid = element("div", "found-grid");
    grid.append(...found.map((item) => foundCard(item, false)));
    const row = element("div", "shop-confirm-row");
    const done = element("button", "btn primary", L("Done", "Pronto"));
    done.type = "button";
    done.addEventListener("click", close);
    const more = test ? undefined : waitingChest(context.wallet()?.bag, kind);
    if (more) {
      const again = element("button", "btn secondary", L("Open another", "Abrir outro"));
      again.type = "button";
      again.addEventListener("click", () => start(more));
      row.append(again);
    }
    row.append(done);
    body.append(title, grid, row);
    dialog.replaceChildren(body);
    done.focus({ preventScroll: true });
  };

  const foundCard = (item: Found, big: boolean): HTMLElement => {
    const card = element("article", `found rarity-${item.rarity}${big ? " is-big" : ""}`);
    const art = element("div", "found-art");
    const { name, icon, image } = describe(item);
    if (big) art.append(element("span", "found-rays"));
    if (image) {
      const picture = element("img", "");
      picture.src = image;
      picture.alt = "";
      art.append(picture);
    } else art.append(iconElement(icon));
    card.append(art, element("strong", "", name), element("small", "", rarityName(item.rarity)));
    return card;
  };

  const describe = ({ kind, id, amount }: Found): { name: string; icon: IconName; image?: string } => {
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

const wait = (ms: number): Promise<void> => new Promise((resolve) => window.setTimeout(resolve, ms));
const calm = (): boolean => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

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
