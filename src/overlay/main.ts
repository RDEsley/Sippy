// Lets PixiJS draw without `eval`, which the content policy forbids.
import "pixi.js/unsafe-eval";
import { sounds } from "../pet/sounds";
import { listen } from "@tauri-apps/api/event";
import { Application } from "pixi.js";

import {
  confirmDrink,
  currentMood,
  cursorPosition,
  foregroundActivity,
  keyPresses,
  letGo,
  getHistory,
  getSettings,
  getWallet,
  claimRewards,
  onWalletChanged,
  onRewardsPaid,
  onStatsChanged,
  saveSettings,
  type PaidReward,
  type Bag,
  type BagItem,
  useItem,
  onHydrationConfirmed,
  WARN_ML,
  foregroundBounds,
  postponeReminder,
  onMischief,
  onMoodChanged,
  onScreensChanged,
  onSettingsChanged,
  onSnoozed,
  onTaskMoodChanged,
  taskReminder,
  onStatusChanged,
  onUpdateAvailable,
  openSettings,
  pushCursor,
  dropCursor,
  recordEvent,
  reminderStatus,
  screenLayout,
  updatePetBounds,
  type History,
  type Rect,
  type Settings,
  type Wallet,
  getPetImages,
  onPetImagesChanged,
} from "../shared/bridge";
import { BoundsReporter } from "./hitbox";
import { characterById } from "../pet/characters";
import { Effects } from "../pet/Effects";
import { Pet } from "../pet/Pet";
import { loadPetImages } from "../pet/petImages";
import { ReminderCard } from "../pet/ReminderCard";
import { Pace, setFrameRate } from "./pace";
import { startReminders } from "./reminders";
import { ScreenLayout } from "./screens";
import { drinksOn, volumeMl } from "../shared/stats";
import { L, setLang, tr } from "../shared/i18n";
import { iconFor } from "../shared/icons";
import { MAX_PET_LEVEL, PET_UNLOCKS, petLevel } from "../shared/petLevel";
import type { Rarity } from "../shared/rarity";
import { newRewards } from "../shared/wallet";
import { achievements, dailyQuests, trophyRarity, weeklyQuests } from "../shared/progress";
import { feel } from "../pet/feelings";
import type { RewardParty, TestMove } from "../pet/Pet";
import { ACCESSORIES } from "../pet/accessories";
import { RewardCards, type RewardCard } from "../pet/RewardCards";

/** How often the pet checks where the cursor is (it follows it with its eyes). */
const CURSOR_POLL_MS = 120;
/** Slower while it is asleep or away: nobody sees its eyes move. */
const CURSOR_POLL_RESTING_MS = 500;
/** Faster polling while the pet is busy with the cursor. */
const CURSOR_POLL_GRABBING_MS = 33;
/** Something is worn by the cursor: any slower, and it would stutter behind it. */
const CURSOR_POLL_CHASING_MS = 8;
/** How often the pet checks which app you're in and whether you're away. */
const ACTIVITY_POLL_MS = 5000;
const KEY_POLL_MS = 50;
const KEY_IDLE_POLL_MS = 1000;

/** How long to wait before starting the overlay over, when something went wrong. */
const RETRY_MS = 3000;

/**
 * Windows can take the graphics card away (at login, after sleep, when a
 * driver restarts). If it doesn't come back, the pet lives on but invisible:
 * starting the page over brings it back.
 */
function reloadIfGraphicsAreLost(canvas: HTMLCanvasElement): void {
  canvas.addEventListener("webglcontextlost", () => {
    // It usually comes back by itself within moments, and Pixi carries on.
    const retry = window.setTimeout(() => window.location.reload(), RETRY_MS);
    canvas.addEventListener("webglcontextrestored", () => window.clearTimeout(retry), { once: true });
  });
}

async function main(): Promise<void> {
  const app = new Application();
  await app.init({
    backgroundAlpha: 0,
    resizeTo: window,
    antialias: true,
    resolution: window.devicePixelRatio,
    autoDensity: true,
  });
  document.body.appendChild(app.canvas);
  reloadIfGraphicsAreLost(app.canvas);

  // Receive pointer moves anywhere on the overlay, so drags keep tracking
  // the cursor even when it briefly outruns the pet.
  app.stage.eventMode = "static";
  app.stage.hitArea = app.screen;

  const wholeScreen = (): Rect => ({ x: 0, y: 0, width: app.screen.width, height: app.screen.height });
  const screens = new ScreenLayout([wholeScreen()]);
  screens.update(await screenLayout().catch(() => []));
  await onScreensChanged(async () => screens.update(await screenLayout()));
  // Again, in case the monitors changed before it was listening (Windows is still settling at login).
  screens.update(await screenLayout().catch(() => []));

  let settings: Settings = await getSettings();
  const effects = new Effects();
  effects.floorAt = (x) => screens.groundAt(x) - 2;
  effects.screenSize = () => ({ width: app.screen.width, height: app.screen.height });
  await loadPetImages(await getPetImages().catch(() => ({})));
  const pet = new Pet(app.stage, screens, characterById(settings.character), {
    effects,
    onDrink: () => confirmDrink().catch((error) => console.error("Could not confirm drink:", error)),
    onOpenSettings: () => void openSettings(),
    record: (event) => void recordEvent(event).catch(() => {}),
    pushCursor: (dx, dy) => void pushCursor(dx, dy).catch(() => {}),
    dropCursor: (floor, vx) => void dropCursor(floor, vx).catch(() => {}),
    onLetGo: () => void letGo().catch(() => {}),
    onPostpone: () => void postponeReminder().catch(() => {}),
    onUseItem: (item) => useItem(item).catch(() => false),
    onMute: (line) => {
      const mutedLines = [...new Set([...(settings.mutedLines ?? []), line])];
      settings = { ...settings, mutedLines };
      void saveSettings(settings).catch(() => {});
    },
  });
  const cards = new RewardCards();
  // Asks what the bubble would, with speech bubbles off.
  const reminderCard = new ReminderCard(() => {
    const today = drinksOn(lastHistory?.drinks ?? []).length;
    return L(`${today} of ${settings.dailyGoal} glasses today`, `${today} de ${settings.dailyGoal} copos hoje`);
  });
  app.stage.addChild(effects, pet.view, pet.front, pet.loose, effects.front, cards, reminderCard);

  // The pet's own level, from the time it has spent with you. Switching
  // pets shows the new one's level without a level-up party.
  let levelCharacter = "";
  let lastHistory: History | null = null;

  // How the pet feels about you, and the quests it cheers you on with.
  const feelAndCheer = (history: History): void => {
    pet.setFeelings(feel(history));
    const goal = settings.dailyGoal;
    pet.setQuests(
      [
        ...dailyQuests(history, goal).map((quest) => ({ ...quest, weekly: false })),
        ...weeklyQuests(history, goal).map((quest) => ({ ...quest, weekly: true })),
      ],
      goal,
    );
  };
  let feelTimer: number | undefined;
  await onStatsChanged(() => {
    window.clearTimeout(feelTimer);
    feelTimer = window.setTimeout(async () => {
      const history = await getHistory().catch(() => null);
      if (history) {
        lastHistory = history;
        feelAndCheer(history);
      }
    }, 2500);
  });

  // Rewards the core paid (here or from the app window): the pet throws a party.
  const partyFor = (paid: PaidReward): RewardParty | null => {
    const [kind, a, b] = paid.id.split(":");
    const goal = settings.dailyGoal;
    const questTitle = (weekly: boolean, id: string | undefined): string => {
      if (!lastHistory || !id) return "";
      const list = weekly ? weeklyQuests(lastHistory, goal) : dailyQuests(lastHistory, goal);
      const quest = list.find((q) => q.id === id);
      return quest ? tr(quest.title) : "";
    };
    switch (kind) {
      case "daily": {
        const title = questTitle(false, b);
        return {
          kind: "quest",
          drops: paid.drops,
          text: title
            ? L(`Quest done: "${title}"! ✅`, `Missão concluída: "${title}"! ✅`)
            : L("Quest done! ✅", "Missão concluída! ✅"),
        };
      }
      case "dailies":
        return {
          kind: "dailies",
          drops: paid.drops,
          text: L("All daily quests done! Bonus drops! 🎉", "Todas as missões do dia feitas! Gotas de bônus! 🎉"),
        };
      case "weekly": {
        const title = questTitle(true, b);
        return {
          kind: "weekly",
          drops: paid.drops,
          text: title
            ? L(`Weekly quest done: "${title}"! 🏆`, `Missão semanal concluída: "${title}"! 🏆`)
            : L("Weekly quest done! 🏆", "Missão semanal concluída! 🏆"),
        };
      }
      case "weeklies":
        return {
          kind: "weeklies",
          drops: paid.drops,
          text: L("EVERY weekly quest done! You're a legend! 👑", "TODAS as missões semanais feitas! Você é lenda! 👑"),
        };
      case "trophy": {
        const trophy = lastHistory ? achievements(lastHistory, goal).find((t) => t.id === a) : undefined;
        return {
          kind: "trophy",
          drops: paid.drops,
          text: trophy ? L(`New trophy: ${trophy.name}! 🏅`, `Troféu novo: ${tr(trophy.name)}! 🏅`) : "",
        };
      }
      case "level":
        return {
          kind: "level",
          drops: paid.drops,
          text: L(`You reached level ${a}! ⭐`, `Você chegou ao nível ${a}! ⭐`),
        };
      case "goal":
        return { kind: "goal", drops: paid.drops, text: "" };
      default:
        return paid.drops > 0 ? { kind: "other", drops: paid.drops, text: "" } : null;
    }
  };
  const cardRarity = (rate: number): Rarity => {
    const rarity = trophyRarity(rate);
    return rarity === "impossible" ? "mythic" : rarity;
  };
  await onRewardsPaid(async (paid) => {
    lastHistory = (await getHistory().catch(() => null)) ?? lastHistory;
    pet.rewarded(paid.map(partyFor).filter((party): party is RewardParty => party !== null));
    const won: RewardCard[] = [];
    for (const { id } of paid) {
      const [kind, a] = id.split(":");
      if (kind === "level")
        won.push({
          icon: "star",
          title: L("LEVEL UP", "SUBIU DE NÍVEL"),
          text: L(`You're level ${a}`, `Você é nível ${a}`),
          rarity: "rare",
        });
      const trophy =
        kind === "trophy" && lastHistory
          ? achievements(lastHistory, settings.dailyGoal).find((t) => t.id === a)
          : undefined;
      if (trophy)
        won.push({
          icon: "trophy",
          title: L("NEW TROPHY", "TROFÉU NOVO"),
          text: tr(trophy.name),
          rarity: cardRarity(trophy.rate),
        });
    }
    cards.add(won);
  });
  /** A card for the pet's new level, and one for whatever came with it. */
  const celebrateLevel = (before: number, level: number): void => {
    if (level <= before) return;
    const { name } = characterById(settings.character);
    const won: RewardCard[] = [
      {
        icon: "paw",
        pet: settings.character,
        title: L(`${name.toUpperCase()} LEVELED UP`, `${name.toUpperCase()} SUBIU DE NÍVEL`),
        text: L(`Level ${level}`, `Nível ${level}`),
        rarity: level >= MAX_PET_LEVEL ? "mythic" : level % 25 === 0 ? "legendary" : "rare",
      },
    ];
    for (const unlock of PET_UNLOCKS)
      if (unlock.level > before && unlock.level <= level)
        won.push({
          icon: iconFor(unlock.icon) ?? "unlock",
          title: L("UNLOCKED", "DESBLOQUEADO"),
          text: tr(unlock.name),
          rarity: "epic",
        });
    if (level >= MAX_PET_LEVEL)
      won.push({
        icon: "throne",
        title: L("UNLOCKED", "DESBLOQUEADO"),
        text: L("Throne", "Trono"),
        rarity: "legendary",
      });
    cards.add(won);
  };
  let petSeen = 0;
  let testing = false;
  async function syncLevel(): Promise<void> {
    const history = await getHistory().catch(() => null);
    if (!history) return;
    void payRewards(history);
    lastHistory = history;
    feelAndCheer(history);
    const quietly = levelCharacter !== settings.character;
    levelCharacter = settings.character;
    // Tester mode: a master pet, so every move can be tried.
    const level = testing
      ? { level: MAX_PET_LEVEL, into: 1, needed: 1 }
      : petLevel(history.petTime?.[settings.character]);
    pet.levelProgress = level.into / level.needed;
    const real = petLevel(history.petTime?.[settings.character]);
    pet.setMastered(real.mastered);
    if (!quietly && !testing) celebrateLevel(petSeen, real.level);
    petSeen = real.level;
    pet.setLevel(level.level, quietly);
  }

  // Drops: the core pays the rewards found in the history (goals, quests,
  // trophies, levels, challenges) once each. Whichever window claims a new
  // pet, the desktop pet throws it a welcome party.
  let ownedPets: Set<string> | null = null;
  let lastBag: Bag | null = null;
  let lastItems: Set<string> | null = null;
  /** Shows what the wallet has now that it didn't have before. */
  const showNew = (wallet: Wallet): void => {
    const { bag } = wallet;
    pet.setBag(bag);
    const won: RewardCard[] = [];
    if (lastBag && lastItems) {
      const title = L("NEW ITEM", "ITEM NOVO");
      const plus = (count: number): string => (count > 1 ? ` ×${count}` : "");
      const items = [
        ["ultimate", "sparkle", "Ultimate", "rare"],
        ["hobby", "palette", L("Hobby", "Hobby"), "common"],
        ["firework", "firework", L("Firework", "Fogo de artifício"), "rare"],
        ["coins", "coin", L("Rare coin", "Moeda rara"), "legendary"],
      ] as const;
      for (const [key, icon, name, rarity] of items) {
        const count = bag[key] - lastBag[key];
        if (count > 0) won.push({ icon, title, text: `${name}${plus(count)}`, rarity });
      }
      for (const chest of bag.chests.filter((id) => !lastBag!.chests.includes(id))) {
        const weekly = chest.startsWith("weekly");
        won.unshift({
          icon: "chest",
          title: weekly ? L("WEEKLY CHEST", "BAÚ SEMANAL") : L("DAILY CHEST", "BAÚ DIÁRIO"),
          text: L("Open it in the app", "Abra no aplicativo"),
          rarity: weekly ? "legendary" : "epic",
        });
      }
      for (const accessory of ACCESSORIES)
        if (wallet.items.includes(accessory.id) && !lastItems.has(accessory.id))
          won.push({ icon: "hat", title, text: tr(accessory.name), rarity: accessory.rarity });
    }
    lastBag = bag;
    lastItems = new Set(wallet.items);
    cards.add(won);
  };
  const greetNewPets = (wallet: Wallet): void => {
    const added = ownedPets ? wallet.pets.filter((id) => !ownedPets!.has(id)) : [];
    ownedPets = new Set(wallet.pets);
    pet.welcomeFriends(added.map((id) => characterById(id).name));
    cards.add(
      added.map((id) => ({
        icon: "paw",
        pet: id,
        title: L("NEW PET", "PET NOVO"),
        text: characterById(id).name,
        rarity: wallet.eventPets.includes(id) ? "mythic" : "legendary",
      })),
    );
    showNew(wallet);
  };
  async function payRewards(history: History): Promise<void> {
    const wallet = await getWallet().catch(() => null);
    if (!wallet) return;
    ownedPets ??= new Set(wallet.pets);
    showNew(wallet);
    const ids = newRewards(history, settings.dailyGoal, wallet, new Date(), settings.glassMl);
    if (ids.length > 0) await claimRewards(ids).catch(() => null);
  }
  await onWalletChanged(greetNewPets);
  await onPetImagesChanged(async () => {
    await loadPetImages(await getPetImages().catch(() => ({})));
    pet.setCharacter(characterById(settings.character), true);
  });

  const applySettings = (next: Settings): void => {
    settings = next;
    setLang(next.language);
    pet.setCharacter(characterById(next.character));
    if (next.character !== levelCharacter || !!next.testerMode !== testing) {
      testing = !!next.testerMode;
      levelCharacter = ""; // Switching shows the level quietly, without a party.
      void syncLevel();
    }
    pet.setScale(next.scale);
    pet.setSpeechBubbles(next.speechBubbles);
    pet.setPrefs({
      messageSeconds: next.messageSeconds,
      postponeMinutes: next.postponeMinutes,
      wanders: next.wanders,
      grows: next.petGrowth,
      throne: next.throne,
    });
    sounds.setVolume(next.soundVolume ?? 40);
    pet.setCurious(next.curious);
    pet.setBubbleColors(next.bubbleColors);
    pet.setHobbies(next.hobbies);
    pet.setSurpriseUltimate(next.surpriseUltimate ?? false);
    pet.setPersonality(next.personality);
    pet.setServing(next.glassMl);
    pet.setAccessories(next.accessories);
    pet.setUserName(next.profile.name);
    pet.setTopics(next.topics, next.mutedLines);
  };
  applySettings(settings);
  let refreshReminders = (): void => {};
  await onSettingsChanged((next) => {
    applySettings(next);
    refreshReminders();
  });

  const bounds = new BoundsReporter(updatePetBounds);
  const pace = new Pace(navigator.hardwareConcurrency);
  app.ticker.add((ticker) => {
    pace.frame(ticker.elapsedMS, ticker.maxFPS);
    // An error here would stop the ticker for good, and the pet would freeze
    // or stay off the screen until the app restarts.
    try {
      pet.update(ticker.deltaMS);
      effects.update(ticker.deltaMS);
      cards.update(ticker.deltaMS, pet.spot);
      reminderCard.update(ticker.deltaMS, pet.cardQuestion, pet.view.x, (x) => screens.areaAt(x));
    } catch (error) {
      console.error("The pet tripped:", error);
      pet.recover();
    }
    // Only as many frames as the moment needs (particles get the most), and
    // never more than the user's choice of smooth (60) or light (30), or
    // than the computer can draw.
    const most = settings.frameRate === 30 ? 30 : 60;
    const fps = pace.fps(Math.min(most, effects.count > 0 || cards.busy || reminderCard.moving ? 60 : pet.frameRate));
    setFrameRate(ticker, fps);
    const resolution = pace.resolution(window.devicePixelRatio);
    if (app.renderer.resolution !== resolution) {
      app.renderer.resize(app.screen.width, app.screen.height, resolution);
    }
    // While dragging, or while the cursor is in the pet's belly, capture the
    // whole overlay: a fast flick can't drop the pointer-up event, and the
    // swallowed cursor stays hidden wherever it goes.
    const captureAll = pet.isDragging || pet.isCarrying || pet.hasCursorInside;
    document.body.classList.toggle("swallowed", pet.hasCursorInside);
    bounds.report(
      pet.isGone
        ? { hitbox: null, mouth: null, extras: [] }
        : {
            hitbox: captureAll ? wholeScreen() : pet.hitbox(),
            mouth: pet.grip(),
            extras: [pet.looseHitbox(), reminderCard.hitbox()].filter((area) => area !== null),
          },
    );
  });

  // The overlay is click-through, so it cannot see the cursor by itself:
  // ask the core where it is.
  const pollCursor = async (): Promise<void> => {
    try {
      pet.lookAt(await cursorPosition());
    } catch {
      // Not fatal: the pet just keeps looking where it last saw the cursor.
    }
    const calm = pet.isResting ? CURSOR_POLL_RESTING_MS : CURSOR_POLL_MS;
    const busy = pet.isGrabbing || pet.isAiming ? CURSOR_POLL_GRABBING_MS : calm;
    setTimeout(pollCursor, pet.isChasing ? CURSOR_POLL_CHASING_MS : busy);
  };
  void pollCursor();

  // Which app is in front and whether the user stepped away, so the pet can
  // be curious about it. This stays on the computer.
  const pollActivity = async (): Promise<void> => {
    if (settings.curious) {
      try {
        pet.onActivity(await foregroundActivity());
      } catch {
        // Not fatal: the pet just stays less curious.
      }
    }
    setTimeout(pollActivity, ACTIVITY_POLL_MS);
  };
  void pollActivity();

  // Whether the user is typing (never which keys): to type along when asked,
  // and to step out of the way of the window the user is typing in.
  const pollKeys = async (): Promise<void> => {
    try {
      const keys = await keyPresses();
      if (pet.wantsKeys) pet.onKeys(keys);
      if (keys > 0) pet.onTyping(keys, await foregroundBounds().catch(() => null));
    } catch {
      // Not fatal: the pet just doesn't notice the typing.
    }
    setTimeout(pollKeys, pet.wantsKeys ? KEY_POLL_MS : KEY_IDLE_POLL_MS);
  };
  void pollKeys();

  await syncLevel();
  setInterval(() => void syncLevel(), 60_000);

  await onMoodChanged((mood) => pet.setMood(mood));
  await onHydrationConfirmed(async () => {
    const history = await getHistory().catch(() => null);
    const today = drinksOn(history?.drinks ?? []);
    pet.celebrate(today.length, settings.dailyGoal);
    // Lots of water in one day isn't healthy: the pet says so, gently.
    if (volumeMl(history ?? {}, today, settings.glassMl) > WARN_ML) {
      window.setTimeout(
        () =>
          pet.caution(
            L(
              "That's a lot of water today! Too much at once can be harmful. Let's slow down 💙",
              "Já é muita água hoje! Demais de uma vez pode fazer mal. Vamos com calma 💙",
            ),
          ),
        2600,
      );
    }
    if (history) void payRewards(history);
  });
  await onSnoozed(() => pet.sulk());
  await onTaskMoodChanged((mood) => pet.setTaskMood(mood));
  await onUpdateAvailable((update) =>
    pet.announce(
      L(
        `New version ${update.version}! ✨\nDouble-click me and open Settings to update.`,
        `Versão nova ${update.version}! ✨\nClique 2x em mim e abra as Configurações pra atualizar.`,
      ),
    ),
  );
  await onMischief((mischief) => pet.onMischief(mischief));
  await onStatusChanged((status) => pet.setPaused(status.paused));
  await listen<TestMove>("pet:test", (event) => {
    if (settings.testerMode) pet.test(event.payload);
  });
  // An item used from the app window: the pet is the one that uses it.
  await listen<BagItem>("pet:use", (event) => void pet.use(event.payload));
  refreshReminders = startReminders(() => settings.reminders, {
    remind: (reminder, onDone, onSnooze) => pet.remind(reminder, onDone, onSnooze),
    held: () => pet.heldReminder,
    drop: () => pet.dropReminder(),
    pending: (showing) => void taskReminder(showing).catch(() => {}),
    done: () => void recordEvent("task").catch(() => {}),
    canRemind: async () => {
      const status = await reminderStatus().catch(() => null);
      return !!status && !status.ownHolding && status.mood === "calm";
    },
  });
  pet.setMood(await currentMood());
  const status = await reminderStatus().catch(() => null);
  if (status?.paused) pet.setPaused(true, true);

  window.addEventListener("contextmenu", (event) => event.preventDefault());
}

main().catch((error) => {
  // Too early after login, most likely: try again until it works.
  console.error("Failed to start the pet:", error);
  window.setTimeout(() => window.location.reload(), RETRY_MS);
});
