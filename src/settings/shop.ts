/**
 * The pet shop on the Pet page: the drops balance, locked pets with their
 * mission and price, buying with a confirmation, and a little party when a
 * pet is unlocked (bought, or earned with its mission). Rewards the history
 * has earned are claimed here too; the core pays each one only once.
 */
import {
  buyPet,
  claimRewards,
  getWallet,
  onWalletChanged,
  type History,
  type Settings,
  type Wallet,
} from "../shared/bridge";
import { characterById } from "../pet/characters";
import { L, num, tr } from "../shared/i18n";
import { petLevel } from "../shared/petLevel";
import { missionFor, newRewards, ownsPet, priceOf } from "../shared/wallet";

export interface ShopContext {
  picker: HTMLElement;
  settings: () => Settings;
  /** Makes a pet the one on the desktop. */
  choose: (id: string) => void;
  toast: (message: string) => void;
}

export interface Shop {
  /** Claims new rewards from the history and redraws the balance and the pets. */
  sync: (history: History) => Promise<void>;
  /** A click on a pet tile: picks it if owned, otherwise opens the shop. */
  pick: (id: string) => void;
  render: () => void;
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

  const render = (): void => {
    const drops = num(wallet?.drops ?? 0);
    document.querySelector("#drops-count")!.textContent = drops;
    document.querySelector("#wallet-drops")!.textContent = drops;
    for (const label of document.querySelectorAll(".drops-label, .wallet-pill span")) {
      label.textContent = L("drops", "gotas");
    }
    const tester = !!context.settings().testerMode;
    for (const button of picker.querySelectorAll<HTMLButtonElement>(".character")) {
      const id = button.dataset.id ?? "";
      const character = characterById(id);
      const owned = owns(id);
      button.classList.toggle("is-locked", !owned);
      button.querySelector(".char-tag")?.remove();
      const level = button.querySelector<HTMLElement>(".char-level")!;
      if (owned) {
        const pet = petLevel(history?.petTime?.[id]);
        level.textContent = pet.mastered ? "👑" : `${L("Lv", "Nv")} ${pet.level}`;
        button.title = tr(character.tagline);
      } else {
        const price = priceOf(id, wallet);
        level.textContent = price !== undefined ? `🔒 💧 ${num(price)}` : "🔒";
        const mission = missionFor(id);
        button.title = `${character.name} · ${mission ? mission.text() : ""}`;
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
    if (fresh.length > 0) celebrate(fresh[0], "mission");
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

  /** The top of the dialog: the pet, big, with its name and tagline. */
  const header = (id: string, eyebrow: string): HTMLElement => {
    const character = characterById(id);
    const head = element("div", "shop-head");
    const art = element("div", "shop-art");
    const image = element("img", "");
    image.src = thumbnail(id);
    image.alt = "";
    art.append(element("span", "shop-rays"), image);
    const title = element("h2", "", character.name);
    title.id = "shop-title";
    head.append(
      element("button", "shop-close", "✕"),
      art,
      element("span", "eyebrow", eyebrow),
      title,
      element("p", "shop-tagline", tr(character.tagline)),
    );
    head.querySelector<HTMLButtonElement>(".shop-close")!.type = "button";
    head.querySelector<HTMLButtonElement>(".shop-close")!.setAttribute("aria-label", tr("Close"));
    head.querySelector(".shop-close")!.addEventListener("click", close);
    return head;
  };

  const open = (id: string): void => {
    const character = characterById(id);
    const mission = missionFor(id);
    const price = priceOf(id, wallet);
    const tester = !!context.settings().testerMode;
    const balance = wallet?.drops ?? 0;
    const body = element("div", "shop-body");
    body.append(header(id, tester ? L("🧪 Tester mode", "🧪 Modo teste") : L("🔒 Locked", "🔒 Bloqueado")));

    if (mission && history) {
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

    if (price !== undefined) {
      body.append(element("div", "shop-or", L("or", "ou")));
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
      buy.addEventListener("click", () => confirm(id, price, actions));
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
    dialog.setAttribute("aria-label", character.name);
    if (!dialog.open) dialog.showModal();
  };

  /** Buying asks once more, in place, before spending anything. */
  const confirm = (id: string, price: number, actions: HTMLElement): void => {
    const name = characterById(id).name;
    const question = element(
      "p",
      "shop-confirm",
      L(`Spend 💧 ${num(price)} on ${name}?`, `Gastar 💧 ${num(price)} com ${name}?`),
    );
    const yes = element("button", "btn primary", L("Yes, unlock! ✨", "Sim, desbloquear! ✨"));
    const no = element("button", "btn ghost", L("Cancel", "Cancelar"));
    yes.type = "button";
    no.type = "button";
    no.addEventListener("click", () => open(id));
    yes.addEventListener("click", async () => {
      yes.disabled = true;
      no.disabled = true;
      try {
        const purchase = await buyPet(id);
        wallet = purchase.wallet;
        known.add(id);
        render();
        celebrate(id, purchase.simulated ? "test" : "bought");
      } catch (error) {
        console.error("Could not buy the pet:", error);
        toast(L("Could not unlock it. Try again?", "Não deu pra desbloquear. Tentar de novo?"));
        open(id);
      }
    });
    const row = element("div", "shop-confirm-row");
    row.append(no, yes);
    actions.replaceChildren(question, row);
    yes.focus();
  };

  /** A pet joined: rays, confetti and a button to use it right away. */
  const celebrate = (id: string, how: "bought" | "mission" | "test"): void => {
    const character = characterById(id);
    const body = element("div", "shop-body");
    const eyebrow =
      how === "mission"
        ? L("🏅 Challenge complete!", "🏅 Desafio cumprido!")
        : how === "test"
          ? L("🧪 Test purchase", "🧪 Compra de teste")
          : L("🔓 Unlocked!", "🔓 Desbloqueado!");
    body.append(header(id, eyebrow));
    body.querySelector("h2")!.textContent = L(`${character.name} is yours! 🎉`, `${character.name} é seu! 🎉`);
    const actions = element("div", "shop-confirm-row");
    const use = element("button", "btn primary", L(`Use ${character.name} now`, `Usar ${character.name} agora`));
    const later = element("button", "btn ghost", L("Later", "Depois"));
    use.type = "button";
    later.type = "button";
    use.addEventListener("click", () => {
      context.choose(id);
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
  return { sync, pick, render };
}
