/**
 * Opening a chest, over the whole window. A click anywhere (or Space) goes on;
 * with many chests at once, a button skips to everything they had, even before
 * they open. Each thing flies out of the chest; the good
 * ones hang in the air first, and their light climbs from blue up to how
 * rare they really are.
 */
import type { Found } from "../shared/bridge";
import { iconElement, type IconName } from "../shared/icons";
import { L, tr } from "../shared/i18n";
import { RARITIES, RARITY_COLORS, rarityName, type Rarity } from "../shared/rarity";
import { sounds } from "../pet/sounds";
import { chestArt, type ChestKind } from "./chestArt";
import { arrangeLoot, rank } from "./chestLoot";
import { element } from "./dom";
import { Sparks } from "./sparks";

export interface LootLook {
  name: string;
  icon: IconName;
  image?: string;
}

export interface ChestShow {
  kind: ChestKind;
  title: string;
  /** Several chests at once: what they had can be skipped to the end. */
  many?: boolean;
  /** Opens it for real and tells what was inside. */
  open: () => Promise<Found[]>;
  look: (item: Found) => LootLook;
  onError: (error: unknown) => void;
}

type Step = "closed" | "opening" | "charging" | "shown" | "summary";

const IDLE_MS = 3500;
/** A click this soon after something appears was meant for what came before. */
const SETTLE_MS = 220;
/** How long the light stays on each rarity on its way up. */
const BEAT_MS = 430;
/** From this many things on, the cards at the end are smaller. */
const CROWD = 9;
const PAPER = ["#45b4f0", "#ffcc4d", "#ff7b5c", "#4fd39a", "#a98dff", "#ff8fb1"];

const hex = (rarity: Rarity): string => `#${RARITY_COLORS[rarity].toString(16).padStart(6, "0")}`;
const calm = (): boolean => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const wait = (ms: number): Promise<void> => new Promise((resolve) => window.setTimeout(resolve, ms));

function lootCard(item: Found, { name, icon, image }: LootLook, big = false): HTMLElement {
  const card = element("span", `found rarity-${item.rarity}${big ? " is-big" : ""}`);
  const art = element("span", "found-art");
  if (big) art.append(element("span", "found-rays"));
  if (image) {
    const picture = element("img", "");
    picture.src = image;
    picture.alt = "";
    art.append(picture);
  } else art.append(iconElement(icon));
  card.append(art, element("strong", "", name), element("small", "", rarityName(item.rarity)));
  return card;
}

export function playChest(dialog: HTMLDialogElement, show: ChestShow): void {
  const { kind } = show;
  const scene = element("button", `chest-scene is-${kind}`);
  scene.type = "button";
  const canvas = element("canvas", "scene-sparks");
  const title = element("span", "scene-title", show.title);
  title.id = "chest-title";
  const slot = element("span", "scene-slot");
  const chest = element("span", `scene-chest is-${kind}`);
  chest.innerHTML = `<span class="scene-glow"></span>${chestArt(kind)}`;
  const hint = element("span", "scene-hint");
  const left = element("span", "scene-left");
  const flash = element("span", "scene-flash");
  const stamp = element("span", "scene-stamp");
  scene.append(element("span", "scene-rays"), chest, canvas, slot, stamp, title, hint, left, flash);
  const news = element("p", "scene-news");
  news.setAttribute("aria-live", "polite");
  const leave = element("button", "shop-close", "✕");
  leave.type = "button";
  leave.setAttribute("aria-label", tr("Close"));
  leave.addEventListener("click", () => dialog.close());

  const skip = element("button", "btn scene-skip", L("Skip", "Pular"));
  skip.type = "button";
  /** Whether they'd rather see it all at once, and what stops the knocks. */
  let skipping = false;
  let hurry = (): void => {};
  skip.addEventListener("click", () => {
    if (skipping) return;
    skipping = true;
    if (step === "closed") void open();
    else if (step === "opening" && loot.length === 0) hurry();
    else skipToEnd();
  });
  const skipToEnd = (): void => {
    window.clearTimeout(next);
    tint(loot[loot.length - 1].rarity); // The best one.
    left.classList.add("is-empty");
    summary();
  };

  const sparks = new Sparks(canvas);
  let step: Step = "closed";
  let loot: Found[] = [];
  let index = -1;
  let since = performance.now();
  let next = 0;
  let idle = 0;

  const later = (ms: number, run: () => void): void => {
    window.clearTimeout(next);
    next = window.setTimeout(run, ms);
  };
  const go = (to: Step): void => {
    step = to;
    if (to !== "shown") stamp.textContent = "";
    since = performance.now();
    scene.dataset.step = to;
    // Whoever takes a while gets a nudge.
    hint.classList.remove("is-on");
    window.clearTimeout(idle);
    if (to === "opening" || to === "charging") return;
    idle = window.setTimeout(() => {
      hint.textContent =
        to === "closed"
          ? L("Click anywhere to open...", "Clique em qualquer lugar para abrir...")
          : L("Click anywhere to continue...", "Clique em qualquer lugar para continuar...");
      hint.classList.add("is-on");
    }, IDLE_MS);
  };
  const tint = (rarity: Rarity): void => {
    scene.classList.remove(...RARITIES.map((name) => `rarity-${name}`));
    scene.classList.add(`rarity-${rarity}`);
  };
  const again = (node: HTMLElement, name: string): void => {
    node.classList.remove(name);
    void node.offsetWidth; // Restart the animation.
    node.classList.add(name);
  };
  const center = (): [number, number] => [scene.clientWidth / 2, scene.clientHeight * 0.4];
  const sparkle = (colors: readonly string[], count: number, power: number): void => {
    if (!calm()) sparks.burst(...center(), colors, count, power);
  };

  const chestMouth = (): [number, number] => [scene.clientWidth / 2, scene.clientHeight * 0.48];

  const open = async (): Promise<void> => {
    go("opening");
    leave.remove();
    const pause = calm() || skipping ? 0 : kind === "weekly" ? 1800 : 1350;
    // Three knocks from inside, each one bigger than the last.
    (["knock1", "knock2", "knock3"] as const).forEach((knock, level) =>
      window.setTimeout(
        () => {
          if (!dialog.open || step !== "opening" || skipping) return;
          sounds.play(knock);
          chest.style.setProperty("--swell", String(1 + (level + 1) * 0.07));
          again(scene, "is-knock");
          if (!calm()) sparks.burst(...chestMouth(), ["#ffffff", "#ffcc4d"], 10 + level * 14, 260 + level * 140);
        },
        (pause / 3) * level,
      ),
    );
    try {
      const [found] = await Promise.all([
        show.open(),
        Promise.race([wait(pause), new Promise<void>((resolve) => (hurry = resolve))]),
      ]);
      if (!dialog.open) return; // Closed on the way: everything is in the bag anyway.
      loot = arrangeLoot(found);
      if (loot.length === 0) return dialog.close();
      scene.classList.add("is-open");
      if (skipping) return skipToEnd();
      left.textContent = String(loot.length);
      again(flash, "is-on");
      sounds.play("boom");
      sounds.play("chime");
      if (!calm()) sparks.burst(...chestMouth(), ["#ffffff", ...PAPER], 110, 900);
      later(calm() ? 0 : 420, () => bring(0));
    } catch (error) {
      show.onError(error);
      dialog.close();
    }
  };

  /** The next thing leaves the chest. */
  const bring = (which: number): void => {
    index = which;
    const { rarity } = loot[index];
    const remaining = loot.length - index - 1;
    left.textContent = String(remaining);
    left.classList.toggle("is-empty", remaining === 0);
    again(left, "is-new");
    title.textContent = "";
    if (rank(rarity) < rank("epic") || calm()) return reveal();
    go("charging");
    slot.replaceChildren(element("span", "scene-orb"));
    sounds.play("gather");
    climb(rank("rare"));
  };

  /** One rarity up at a time, until it gets to its own. */
  const climb = (level: number): void => {
    const goal = rank(loot[index].rarity);
    tint(RARITIES[level]);
    slot.style.setProperty("--charge", String(1 + (level - 1) * 0.22));
    const orb = slot.querySelector<HTMLElement>(".scene-orb");
    if (orb) again(orb, "is-hit");
    sounds.play(level > rank("rare") ? "chime" : "pop");
    sparks.gather(...center(), hex(RARITIES[level]), 16 + level * 8, BEAT_MS / 1000);
    if (level < goal) later(BEAT_MS + level * 60, () => climb(level + 1));
    else later(BEAT_MS + level * 90, reveal);
  };

  const reveal = (): void => {
    const item = loot[index];
    const level = rank(item.rarity);
    const look = show.look(item);
    tint(item.rarity);
    go("shown");
    const card = lootCard(item, look, true);
    if (level >= rank("epic")) card.classList.add("is-great");
    if (item.rarity === "mythic") card.classList.add("is-mythic");
    if (item.kind === "accessory" || item.kind === "pet") card.append(element("span", "found-new", L("NEW!", "NOVO!")));
    countUp(card.querySelector("strong")!, look.name);
    slot.replaceChildren(card);
    // A ring goes out for everything; the great ones also flash and get stamped.
    slot.prepend(element("span", "scene-ring"));
    stamp.textContent = "";
    if (level >= rank("epic")) {
      again(flash, "is-on");
      stamp.textContent = `${rarityName(item.rarity)}!`;
      again(stamp, "is-on");
      sounds.play("stamp");
    }
    if (level >= rank("legendary")) again(scene, "is-quaking");
    news.textContent = `${look.name}. ${rarityName(item.rarity)}`;
    const color = hex(item.rarity);
    sparkle(
      level >= rank("legendary") ? [color, "#ffffff", ...PAPER] : [color, "#ffffff"],
      14 + level * 26,
      300 + level * 150,
    );
    if (level >= rank("legendary") && !calm()) sparks.rain(PAPER, level >= rank("mythic") ? 150 : 80);
    sounds.play((["pop", "sparkle", "levelUp", "fanfare", "fanfare"] as const)[level]);
    if (item.rarity === "mythic") sounds.play("firework");
  };

  const summary = (): void => {
    go("summary");
    if (skip.isConnected) {
      skip.remove();
      scene.focus({ preventScroll: true }); // So Space still goes on.
    }
    title.textContent = L("All yours!", "Tudo seu!");
    const grid = element("span", `found-grid${loot.length >= CROWD ? " is-crowd" : ""}`);
    grid.append(...loot.map((item) => lootCard(item, show.look(item))));
    [...grid.children].forEach((card, order) => (card as HTMLElement).style.setProperty("--order", String(order)));
    slot.replaceChildren(grid);
    sounds.play("chime");
    // Each card lands with its own little note.
    loot.forEach((_, order) => window.setTimeout(() => dialog.open && sounds.play("pop"), 90 + order * 70));
    if (!calm()) sparks.rain(PAPER, 60);
  };

  /** Numbers run up to what was won. */
  const countUp = (label: Element, name: string): void => {
    const amount = Number(/\d+/.exec(name)?.[0] ?? 0);
    if (calm() || amount < 5) return;
    const began = performance.now();
    const tick = (now: number): void => {
      const done = Math.min(1, (now - began) / 620);
      label.textContent = name.replace(/\d+/, String(Math.round(amount * (1 - (1 - done) ** 3))));
      if (done < 1 && label.isConnected) requestAnimationFrame(tick);
    };
    tick(began);
  };

  scene.addEventListener("click", () => {
    if (step === "closed") return void open();
    if (step === "charging") {
      window.clearTimeout(next);
      return reveal(); // Straight to it.
    }
    if (step === "opening" || performance.now() - since < SETTLE_MS) return;
    if (step === "summary") return dialog.close();
    if (index < loot.length - 1) bring(index + 1);
    else if (loot.length > 1) summary();
    else dialog.close();
  });
  dialog.addEventListener(
    "close",
    () => {
      window.clearTimeout(next);
      window.clearTimeout(idle);
      window.clearInterval(glitter);
      sparks.stop();
    },
    { once: true },
  );

  tint("rare");
  go("closed");
  // Closed, it already glitters: something in there wants out.
  const glitter = window.setInterval(() => {
    if (step !== "closed" || !dialog.open) return window.clearInterval(glitter);
    if (!calm()) sparks.gather(scene.clientWidth / 2, scene.clientHeight * 0.5, "#ffe08a", 7, 1);
  }, 700);
  dialog.className = "chest-show";
  dialog.replaceChildren(scene, leave, news);
  if (show.many) dialog.append(skip);
  if (!dialog.open) dialog.showModal();
  scene.focus({ preventScroll: true });
}
