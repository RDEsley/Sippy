/** "Share my stats": draws a 1200×630 card with your stats and pet, ready to paste anywhere. */
import type { History, Settings, Wallet } from "../shared/bridge";
import { characterById } from "../pet/characters";
import { L, num, plural, tr } from "../shared/i18n";
import { iconFor, iconSvg } from "../shared/icons";
import { petLevel } from "../shared/petLevel";
import { achievements, experience, levelFor } from "../shared/progress";
import { bestStreak, goalOn, volumeMl } from "../shared/stats";
import { formatVolume } from "./dashboard";

const W = 1200;
const H = 630;
const INK = "#23304d";
const MUTED = "#6e7488";
const PAPER = "#f4efe3";
const CARD = "#fffaf0";
const DISPLAY = '"Bricolage Grotesque Variable", "Segoe UI", sans-serif';
const BODY = '"Nunito Variable", "Segoe UI", sans-serif';
const EMOJI = '"Segoe UI Emoji", "Apple Color Emoji", "Noto Color Emoji", sans-serif';

type Ctx = CanvasRenderingContext2D;

/** A sticker: rounded box with an ink outline and a hard, flat shadow. */
function sticker(ctx: Ctx, x: number, y: number, w: number, h: number, fill: string, radius = 22): void {
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.roundRect(x, y + 6, w, h, radius);
  ctx.fill();
  ctx.fillStyle = fill;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, radius);
  ctx.fill();
  ctx.stroke();
}

function text(
  ctx: Ctx,
  value: string,
  x: number,
  y: number,
  font: string,
  color = INK,
  align: CanvasTextAlign = "left",
): void {
  ctx.font = font;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.fillText(value, x, y);
}

/** Shrinks the font until the text fits in `max` pixels. */
function fitted(ctx: Ctx, value: string, size: number, family: string, weight: number, max: number): string {
  let font = `${weight} ${size}px ${family}`;
  ctx.font = font;
  while (size > 14 && ctx.measureText(value).width > max) {
    size -= 2;
    font = `${weight} ${size}px ${family}`;
    ctx.font = font;
  }
  return font;
}

function loadImage(src: string): Promise<HTMLImageElement | undefined> {
  return new Promise((resolve) => {
    if (!src) return resolve(undefined);
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => resolve(undefined);
    image.src = src;
  });
}

/** One of the app's icons, centered on a point. */
async function icon(ctx: Ctx, emoji: string, x: number, y: number, size: number): Promise<void> {
  const name = iconFor(emoji);
  const image = await loadImage(name ? `data:image/svg+xml,${encodeURIComponent(iconSvg(name))}` : "");
  if (image) ctx.drawImage(image, x - size / 2, y - size / 2, size, size);
}

/** Draws the card. `petImage` is the chosen pet's thumbnail (a data URL). */
export async function drawShareCard(
  history: History,
  settings: Settings,
  petImage: string,
  wallet?: Wallet | null,
): Promise<HTMLCanvasElement> {
  await document.fonts.ready;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d")!;
  ctx.textBaseline = "alphabetic";

  // Paper with a dot grid.
  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = "#e3dccb";
  for (let y = 12; y < H; y += 24) for (let x = 12; x < W; x += 24) ctx.fillRect(x, y, 2, 2);

  // --- You (left) ---
  const goal = settings.dailyGoal;
  const xp = experience(history, goal);
  const level = levelFor(xp);
  const name = settings.profile.name.trim() || tr("Water drinker");

  sticker(ctx, 48, 44, 700, 168, CARD);
  ctx.fillStyle = "#d9f0fc";
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(76, 72, 112, 112, 26);
  ctx.fill();
  ctx.stroke();
  text(ctx, settings.profile.avatar || "🧑", 132, 152, `64px ${EMOJI}`, INK, "center");
  text(ctx, tr(level.title).toUpperCase(), 216, 104, `800 18px ${BODY}`, "#2a8fcf");
  text(ctx, name, 216, 152, fitted(ctx, name, 46, DISPLAY, 800, 420), INK);
  text(ctx, `${L("Level", "Nível")} ${level.level} · ${num(xp)} XP`, 216, 186, `700 20px ${BODY}`, MUTED);

  // Level medal.
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.roundRect(642, 92, 76, 76, 20);
  ctx.fill();
  ctx.fillStyle = "#ffcc4d";
  ctx.beginPath();
  ctx.roundRect(642, 86, 76, 76, 20);
  ctx.fill();
  ctx.stroke();
  text(ctx, String(level.level), 680, 138, fitted(ctx, String(level.level), 38, DISPLAY, 800, 64), INK, "center");

  // Stats.
  const best = bestStreak(history.drinks, goalOn(history, goal));
  const trophies = achievements(history, goal, wallet, settings.glassMl).filter(
    (achievement) => achievement.unlocked,
  ).length;
  const glasses = history.drinks.length;
  const stats: [string, string, string, string][] = [
    ["💧", formatVolume(volumeMl(history, history.drinks, settings.glassMl)), tr("drunk so far"), "#d9f0fc"],
    ["🥤", String(glasses), plural(glasses, "glass", "glasses", "copo", "copos"), "#d8f6e8"],
    ["🔥", `${best} ${plural(best, "day", "days", "dia", "dias")}`, tr("best streak"), "#ffe1d8"],
    ["🏆", String(trophies), plural(trophies, "trophy", "trophies", "troféu", "troféus"), "#fff1c7"],
  ];
  for (const [i, [emoji, value, label, tint]] of stats.entries()) {
    const x = 48 + (i % 2) * 358;
    const y = 240 + Math.floor(i / 2) * 150;
    sticker(ctx, x, y, 342, 128, CARD, 20);
    ctx.fillStyle = tint;
    ctx.beginPath();
    ctx.roundRect(x + 22, y + 24, 80, 80, 20);
    ctx.fill();
    ctx.stroke();
    await icon(ctx, emoji, x + 62, y + 64, 54);
    text(ctx, value, x + 122, y + 70, fitted(ctx, value, 44, DISPLAY, 800, 200), INK);
    text(ctx, label, x + 122, y + 100, fitted(ctx, label, 19, BODY, 700, 200), MUTED);
  }

  // --- Pet (right) ---
  const pet = characterById(settings.character);
  const petLv = petLevel(history.petTime?.[pet.id]);
  sticker(ctx, 784, 44, 368, 494, CARD);
  const sky = ctx.createLinearGradient(0, 72, 0, 412);
  sky.addColorStop(0, "#cdeefe");
  sky.addColorStop(1, "#eef9ff");
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(808, 68, 320, 340, 18);
  ctx.fillStyle = sky;
  ctx.fill();
  ctx.clip();
  ctx.fillStyle = "#c4e5b3";
  ctx.fillRect(808, 340, 320, 70);
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.arc(1080, 112, 26, 0, Math.PI * 2);
  ctx.fill();
  const image = await loadImage(petImage);
  if (image) {
    const scale = Math.min(250 / image.width, 260 / image.height);
    const w = image.width * scale;
    const h = image.height * scale;
    ctx.drawImage(image, 968 - w / 2, 372 - h, w, h);
  }
  ctx.restore();
  ctx.lineWidth = 3;
  ctx.strokeStyle = INK;
  ctx.beginPath();
  ctx.roundRect(808, 68, 320, 340, 18);
  ctx.stroke();

  text(ctx, tr("My companion").toUpperCase(), 968, 446, `800 16px ${BODY}`, MUTED, "center");
  text(ctx, pet.name, 968, 486, `800 36px ${DISPLAY}`, INK, "center");
  if (petLv.mastered) {
    // A mastered pet's name goes through every colour, as in the app.
    const half = ctx.measureText(pet.name).width / 2;
    const shine = ctx.createLinearGradient(968 - half, 0, 968 + half, 0);
    ["#ff5d8f", "#ff9a3d", "#e8b400", "#2fbf82", "#2a9fe8", "#8b6cf0"].forEach((color, i, all) =>
      shine.addColorStop(i / (all.length - 1), color),
    );
    ctx.fillStyle = shine;
    ctx.fillText(pet.name, 968, 486);
  }
  const petLabel = petLv.mastered
    ? L("Master · Level 99", "Mestre · Nível 99")
    : `${L("Level", "Nível")} ${petLv.level}`;
  text(ctx, petLabel, 968, 516, `700 19px ${BODY}`, "#2a8fcf", "center");

  // --- Footer ---
  await icon(ctx, "💧", 64, 590, 32);
  text(ctx, "Sippy", 88, 598, `800 26px ${DISPLAY}`, INK);
  const date = new Date().toLocaleDateString(L("en", "pt-BR"), { day: "numeric", month: "long", year: "numeric" });
  text(ctx, date, 1152, 598, `700 18px ${BODY}`, MUTED, "right");

  return canvas;
}

/** Puts the card on the clipboard; falls back to saving it as a PNG file. Returns what happened. */
export async function shareCard(canvas: HTMLCanvasElement): Promise<"copied" | "saved"> {
  const blob = await new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((value) => (value ? resolve(value) : reject(new Error("Could not draw the card"))), "image/png"),
  );
  try {
    await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
    return "copied";
  } catch {
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = "my-water-stats.png";
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
    return "saved";
  }
}
