/**
 * Sippy's own icons: little stickers with an ink outline, in the app's colours,
 * used instead of the system emoji in the app window and in the pet's menu.
 *
 * Texts keep naming them with an emoji ("I drank water 💧"): `drawIcons` swaps
 * each one for its drawing, so translations and code stay readable.
 */
const INK = "#23304d";
const WATER = "#45b4f0";
const SUN = "#ffcc4d";
const CORAL = "#ff7b5c";
const MINT = "#4fd39a";
const LILAC = "#a98dff";
const PINK = "#ff8fb1";
const PAPER = "#fffaf0";
const WOOD = "#c98a52";
const STEEL = "#cfd8e6";

const LINE = `stroke="${INK}" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"`;
/** A filled shape with the ink outline. */
const shape = (d: string, fill: string): string => `<path d="${d}" fill="${fill}" ${LINE}/>`;
const ball = (x: number, y: number, r: number, fill: string): string =>
  `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" ${LINE}/>`;
const line = (d: string, color = INK, width = 1.7): string =>
  `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`;
/** Flat colour, without an outline: shines, cheeks and details. */
const flat = (d: string, fill: string): string => `<path d="${d}" fill="${fill}"/>`;
const dot = (x: number, y: number, r: number, fill = INK): string =>
  `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`;

const face = (fill: string, features: string): string =>
  ball(12, 12, 9.2, fill) + line("M6.6 8.6A6.4 6.4 0 0 1 9.6 6", "#ffffff", 1.6) + features;
const EYES = dot(8.8, 11.2, 1.25) + dot(15.2, 11.2, 1.25);
const HEART = "M12 20.4C5.6 15.9 2.9 12.6 2.9 9A4.7 4.7 0 0 1 12 7.2 4.7 4.7 0 0 1 21.1 9c0 3.6-2.7 6.9-9.1 11.4z";
const DROP = "M12 2.6c3.7 4.6 6.3 7.8 6.3 11.6a6.3 6.3 0 0 1-12.6 0C5.7 10.4 8.3 7.2 12 2.6z";
const STAR = "M12 2.8l2.8 5.8 6.4.9-4.6 4.4 1.1 6.3L12 17.2l-5.7 3 1.1-6.3L2.8 9.5l6.4-.9z";
const SPARK = "M12 2.8c1 5.6 3.6 8.2 9.2 9.2-5.6 1-8.2 3.6-9.2 9.2-1-5.6-3.6-8.2-9.2-9.2 5.6-1 8.2-3.6 9.2-9.2z";

/** The drawings, on a 24 x 24 square. */
export const ICONS = {
  drop: shape(DROP, WATER) + line("M8.7 14.6a3.4 3.4 0 0 0 2.6 3", "#ffffff"),
  wave:
    shape(
      "M2.8 20.6V13c2-4.8 5.6-7.6 10-7.6 4 0 6.6 2.4 6.6 5.2 0 2.2-1.6 3.4-3.2 3.4 .6 2.6 2.4 3.8 5 3.8v2.8z",
      WATER,
    ) + line("M6.4 14.6c1-2.8 3-4.6 5.6-4.9", "#ffffff"),
  glass:
    shape("M5.2 4.4h13.6l-1.7 15a1.8 1.8 0 0 1-1.8 1.6H8.7a1.8 1.8 0 0 1-1.8-1.6z", PAPER) +
    flat("M6.7 10.4c1.8-1 3.4-1 5.3 0s3.5 1 5.3 0l-1 9.6H7.7z", WATER) +
    line("M5.2 4.4h13.6l-1.7 15a1.8 1.8 0 0 1-1.8 1.6H8.7a1.8 1.8 0 0 1-1.8-1.6z"),
  spill:
    shape("M3.6 6.4l9.4-3 3 9.8-9.4 2.8z", PAPER) +
    shape("M15 12.4c3.2 1.4 5.8 3.6 5.8 6 0 1.6-1.4 2.6-3.4 2.6H9.6c-1.6 0-2.4-.8-2.4-1.8 0-3 5.6-1.6 7.8-6.8z", WATER),
  sparkle: shape(SPARK, SUN) + line("M12 8.4c-.4 1.7-1.3 2.8-2.8 3.4", "#ffffff", 1.4),
  star: shape(STAR, SUN) + line("M9.7 11.2l1-2", "#ffffff"),
  heart: shape(HEART, PINK) + line("M6.2 9.4a2.2 2.2 0 0 1 1.6-2.2", "#ffffff"),
  heartCare: shape(HEART, WATER) + line("M6.2 9.4a2.2 2.2 0 0 1 1.6-2.2", "#ffffff"),
  hearts:
    shape(
      "M15.6 13.8c-3.6-2.5-5.2-4.4-5.2-6.5a2.8 2.8 0 0 1 5.2-1.4 2.8 2.8 0 0 1 5.2 1.4c0 2.1-1.6 4-5.2 6.5z",
      CORAL,
    ) + shape("M8 21c-3.6-2.5-5.2-4.4-5.2-6.5A2.8 2.8 0 0 1 8 13.1a2.8 2.8 0 0 1 5.2 1.4c0 2.1-1.6 4-5.2 6.5z", PINK),
  flask:
    shape("M9.4 3.4v5.4L4.5 17.8A2.2 2.2 0 0 0 6.4 21h11.2a2.2 2.2 0 0 0 1.9-3.2L14.6 8.8V3.4z", PAPER) +
    flat("M7.4 14.4h9.2l2 3.8a1.3 1.3 0 0 1-1.2 1.9H6.6a1.3 1.3 0 0 1-1.2-1.9z", LILAC) +
    line("M8 3.4h8M6.8 14.2h10.4") +
    dot(10.6, 17.2, 1, "#ffffff") +
    dot(14, 16.4, 0.7, "#ffffff"),
  clock:
    line("M6.6 19.4L5 21.4M17.4 19.4l1.6 2") +
    shape("M3.2 7.6A3.2 3.2 0 0 1 8 3.8zM20.8 7.6A3.2 3.2 0 0 0 16 3.8z", CORAL) +
    ball(12, 12.6, 8, PAPER) +
    line("M12 8.2v4.6l3 1.8"),
  hourglass:
    shape(
      "M6.4 3.2h11.2v2.6c0 3-3.4 4.4-3.4 6.2s3.4 3.2 3.4 6.2v2.6H6.4v-2.6c0-3 3.4-4.4 3.4-6.2S6.4 8.8 6.4 5.8z",
      PAPER,
    ) +
    flat(
      "M8.8 7.4h6.4c-.7 1.5-2.3 2.3-3.2 3.8-.9-1.5-2.5-2.3-3.2-3.8zM7.9 19.6c.3-2.2 2.7-2.8 4.1-3.4 1.4.6 3.8 1.2 4.1 3.4z",
      SUN,
    ) +
    line("M5 3.2h14M5 20.8h14"),
  crown:
    shape("M3.4 7.4l4.4 3.8L12 4.2l4.2 7 4.4-3.8-1.6 11.2H5z", SUN) +
    line("M5.2 16h13.6", INK, 1.3) +
    dot(12, 13.2, 1.4, CORAL) +
    dot(3.4, 6.8, 1.3) +
    dot(12, 3.7, 1.3) +
    dot(20.6, 6.8, 1.3),
  cloud:
    shape("M7 19a4.6 4.6 0 0 1-.6-9.2 6 6 0 0 1 11.5-.8A5 5 0 0 1 17 19z", "#d9f0fc") +
    line("M8 10.2a3.8 3.8 0 0 1 2.6-2.4", "#ffffff"),
  lock:
    line("M7.6 10.6V7.8a4.4 4.4 0 0 1 8.8 0v2.8", INK, 2.2) +
    shape("M5 10.4h14v9a1.6 1.6 0 0 1-1.6 1.6H6.6A1.6 1.6 0 0 1 5 19.4z", SUN) +
    dot(12, 14.6, 1.6) +
    line("M12 15v2.4"),
  unlock:
    line("M7.6 10.6V7.2a4.4 4.4 0 0 1 8.4-1.8", INK, 2.2) +
    shape("M5 10.4h14v9a1.6 1.6 0 0 1-1.6 1.6H6.6A1.6 1.6 0 0 1 5 19.4z", MINT) +
    dot(12, 14.6, 1.6) +
    line("M12 15v2.4"),
  target:
    ball(12, 12, 9.2, CORAL) +
    ball(12, 12, 5.6, PAPER) +
    dot(12, 12, 2.3, CORAL) +
    line("M12 12l7.4-7.4M17 4.4l.4 2.2 2.2.4"),
  chat:
    shape(
      "M12 3.6c5 0 9 3 9 7.2S17 18 12 18c-.9 0-1.8-.1-2.6-.3L4.8 20.6l1-4.4C4 14.9 3 13 3 10.8c0-4.2 4-7.2 9-7.2z",
      PAPER,
    ) +
    dot(8, 10.9, 1.2) +
    dot(12, 10.9, 1.2) +
    dot(16, 10.9, 1.2),
  pause: ball(12, 12, 9.2, SUN) + line("M9.6 8.6v6.8M14.4 8.6v6.8", INK, 2.4),
  fire:
    shape(
      "M12.6 2.6c.6 3.4 5.9 5.6 5.9 11a6.5 6.5 0 0 1-13 .2c0-2.6 1.3-4 2.4-5.4.3 1.5.9 2.2 1.8 2.6C9.4 7.8 10.4 4.8 12.6 2.6z",
      CORAL,
    ) + flat("M12.2 11.8c.4 1.8 2.7 2.5 2.7 4.7a2.9 2.9 0 0 1-5.8.1c0-2.1 2.2-2.7 3.1-4.8z", SUN),
  moon:
    shape("M19.8 15.2A8.6 8.6 0 1 1 10.2 3.6a7 7 0 0 0 9.6 11.6z", SUN) +
    dot(8.2, 13.2, 1.1, "#e9b23a") +
    dot(11.4, 17, 0.8, "#e9b23a"),
  trophy:
    line("M7 5.8H3.6c0 3.2 1.5 5 4.2 5.2M17 5.8h3.4c0 3.2-1.5 5-4.2 5.2") +
    shape("M6.8 3.4h10.4v6.2a5.2 5.2 0 0 1-10.4 0z", SUN) +
    shape("M10.6 14.6h2.8l.6 3h-4z", SUN) +
    shape("M7.4 17.6h9.2v3.2H7.4z", WOOD) +
    line("M9.6 6v3.2", "#ffffff"),
  paw:
    shape(
      "M12 11.6c3.1 0 5.6 2.8 5.6 5.4 0 2-1.5 3.2-3.2 3.2-1 0-1.5-.5-2.4-.5s-1.4.5-2.4.5c-1.7 0-3.2-1.2-3.2-3.2 0-2.6 2.5-5.4 5.6-5.4z",
      PINK,
    ) +
    `<ellipse cx="4.8" cy="11" rx="1.9" ry="2.4" fill="${PINK}" ${LINE}/><ellipse cx="9.2" cy="6.2" rx="2" ry="2.6" fill="${PINK}" ${LINE}/><ellipse cx="14.8" cy="6.2" rx="2" ry="2.6" fill="${PINK}" ${LINE}/><ellipse cx="19.2" cy="11" rx="1.9" ry="2.4" fill="${PINK}" ${LINE}/>`,
  hand:
    shape(
      "M7 13V6.8a1.5 1.5 0 0 1 3 0V5a1.5 1.5 0 0 1 3 0v1.2a1.5 1.5 0 0 1 3 0V8.6a1.5 1.5 0 0 1 3 0v6c0 3.8-2.6 6.4-6.2 6.4-2.8 0-4.4-1-5.8-3.2L4 13.6c-.9-1.5 1-2.9 2.2-1.6z",
      "#ffd9b8",
    ) + line("M10 7v4M13 6.4V11M16 8v3.2", INK, 1.3),
  balloon:
    shape("M12 2.8c3.9 0 6.6 3 6.6 6.8 0 4-3.2 7.2-6.6 7.2s-6.6-3.2-6.6-7.2c0-3.8 2.7-6.8 6.6-6.8z", CORAL) +
    shape("M10.8 16.7h2.4l.8 1.7h-4z", CORAL) +
    line("M12 18.4c0 1.6-1.4 1.6-1 3.2", INK, 1.3) +
    line("M8.4 8.8a3.2 3.2 0 0 1 2-2.7", "#ffffff"),
  bandage:
    shape("M4.3 13.9l9.6-9.6a4 4 0 0 1 5.8 5.8l-9.6 9.6a4 4 0 0 1-5.8-5.8z", "#ffd9b8") +
    shape("M8.5 9.7l5.8 5.8 1.3-1.3L9.8 8.4z", PAPER) +
    line("M8.5 9.7l3.1-3.1 5.8 5.8-3.1 3.1z", INK, 1.3) +
    dot(12, 12, 0.9) +
    dot(13.6, 10.4, 0.7) +
    dot(10.5, 11.4, 0.7) +
    dot(12.7, 13.6, 0.7),
  smile: face(SUN, EYES + line("M8.4 14.4c1.9 2.4 5.3 2.4 7.2 0") + dot(6.6, 13.8, 1, PINK) + dot(17.4, 13.8, 1, PINK)),
  calm: face(MINT, line("M7.2 11.4c.8 1 2.2 1 3 0M13.8 11.4c.8 1 2.2 1 3 0M9 15c1.7 1.5 4.3 1.5 6 0")),
  love: face(
    SUN,
    flat(
      "M8.7 13.2c-1.8-1.2-2.6-2.1-2.6-3.2a1.4 1.4 0 0 1 2.6-.7A1.4 1.4 0 0 1 11.3 10c0 1.1-.8 2-2.6 3.2zM15.3 13.2c-1.8-1.2-2.6-2.1-2.6-3.2a1.4 1.4 0 0 1 2.6-.7 1.4 1.4 0 0 1 2.6.7c0 1.1-.8 2-2.6 3.2z",
      "#e8456b",
    ) + line("M9 15.4c1.7 1.7 4.3 1.7 6 0"),
  ),
  smirk: face(LILAC, line("M6.8 8.6l3 1M17.2 8.6l-3 1") + EYES + line("M9 15.2c2.4.9 4.7.3 6.4-1.6")),
  devil:
    shape(
      "M5.4 8.6C3.8 6.8 3.6 4.6 4.2 2.8c1.8.4 3.6 1.4 4.6 2.8zM18.6 8.6c1.6-1.8 1.8-4 1.2-5.8-1.8.4-3.6 1.4-4.6 2.8z",
      CORAL,
    ) + face(LILAC, line("M7 9l3 1.2M17 9l-3 1.2") + EYES + line("M8.2 14.4c2 2.6 5.6 2.6 7.6 0")),
  pout: face(PINK, line("M7.2 11c.7-.9 2-.9 2.8 0M14 11c.7-.9 2-.9 2.8 0") + ball(12, 15.4, 1.4, PAPER)),
  sad: face(
    WATER,
    EYES +
      line("M8.8 16.4c1.7-1.9 4.7-1.9 6.4 0") +
      flat("M17 12.8c1 1.3 1.5 2 1.5 2.8a1.5 1.5 0 0 1-3 0c0-.8.5-1.5 1.5-2.8z", "#ffffff"),
  ),
  angry: face(CORAL, line("M6.6 8.4l3.6 1.9M17.4 8.4l-3.6 1.9", INK, 2) + EYES + line("M8.6 16.4c1.9-2 4.9-2 6.8 0")),
  hungry: face(
    SUN,
    EYES +
      shape("M7.6 14h8.8c0 3-1.9 4.6-4.4 4.6S7.6 17 7.6 14z", CORAL) +
      flat("M15.8 15.6c.9 1.3 1.3 2 1.3 2.8a1.3 1.3 0 0 1-2.6 0c0-.8.4-1.5 1.3-2.8z", WATER),
  ),
  silly: face(
    MINT,
    ball(8.7, 10.4, 2.1, PAPER) +
      dot(9.2, 10.7, 0.9) +
      line("M13.8 10.6c.8-1 2.2-1 3 0") +
      line("M8.4 14.4h7.2") +
      shape("M11.6 14.4h3.4v2.2a1.7 1.7 0 0 1-3.4 0z", PINK),
  ),
  party:
    shape("M8.2 9l6.8 6.8L3.4 20.6z", LILAC) +
    line("M7 12.6l4.4 4.4M5.2 16.6l2.2 2.2", INK, 1.3) +
    line("M12.6 8.6c.6-2-.4-3.4-1.4-4.4M15.4 11.4c2-.6 3.8 0 5 1.2M14 10l4.6-5") +
    dot(16, 4.2, 1.2, CORAL) +
    dot(20.4, 8.2, 1.2, MINT) +
    dot(18.4, 16.6, 1.2, WATER) +
    dot(7.6, 5, 1.2, SUN),
  bag:
    line("M8.4 9V7a3.6 3.6 0 0 1 7.2 0v2", INK, 2) +
    shape("M4.4 8.6h15.2l1 10.6a1.8 1.8 0 0 1-1.8 1.8H5.2a1.8 1.8 0 0 1-1.8-1.8z", CORAL) +
    line("M8.6 12.8a3.5 3.5 0 0 0 6.8 0", PAPER),
  backpack:
    line("M9 5.4a3 3 0 0 1 6 0", INK, 2) +
    shape("M5 11.6a7 6.8 0 0 1 14 0v7.6a1.8 1.8 0 0 1-1.8 1.8H6.8A1.8 1.8 0 0 1 5 19.2z", LILAC) +
    shape("M7.8 14h8.4v5H7.8z", PAPER) +
    line("M12 14v2.2M9.4 9.2h5.2"),
  camera:
    shape(
      "M8 6.4l1.4-2.2h5.2L16 6.4h3.2A1.8 1.8 0 0 1 21 8.2v9.6a1.8 1.8 0 0 1-1.8 1.8H4.8A1.8 1.8 0 0 1 3 17.8V8.2a1.8 1.8 0 0 1 1.8-1.8z",
      LILAC,
    ) +
    ball(12, 12.8, 4, PAPER) +
    dot(12, 12.8, 1.9, WATER) +
    dot(18, 9.2, 0.9, SUN),
  palette:
    shape(
      "M12 3.2c5.2 0 9 3.4 9 7.8 0 3-2.2 4.4-4.6 4.4h-1.8c-1.6 0-2 1.5-1.3 2.6.8 1.3.2 2.8-1.7 2.8C6.7 20.8 3 17 3 12.2s4-9 9-9z",
      PAPER,
    ) +
    dot(7.6, 11.6, 1.6, CORAL) +
    dot(10.2, 7.4, 1.6, SUN) +
    dot(15, 7.2, 1.6, MINT) +
    dot(17.8, 10.9, 1.6, WATER),
  medal:
    shape("M7.6 3h3.2L13 9.6 9.8 11.6 5.6 4.8zM16.4 3h-3.2L11 9.6l3.2 2 4.2-6.8z", WATER) +
    ball(12, 15, 6, SUN) +
    flat("M12 11.6l1.1 2.2 2.4.3-1.8 1.7.5 2.4-2.2-1.2-2.2 1.2.5-2.4-1.8-1.7 2.4-.3z", PAPER),
  eye:
    shape("M2.6 12C5 7.8 8.2 5.8 12 5.8s7 2 9.4 6.2c-2.4 4.2-5.6 6.2-9.4 6.2S5 16.2 2.6 12z", PAPER) +
    ball(12, 12, 3.6, WATER) +
    dot(12, 12, 1.7) +
    dot(13.4, 10.8, 0.8, "#ffffff"),
  lotus:
    ball(12, 5.8, 2.9, "#ffd9b8") +
    shape(
      "M12 9.6c2.6 0 4 1.8 4.2 5l4 2.2c1.3.8.8 2.8-.8 2.8H4.6c-1.6 0-2.1-2-.8-2.8l4-2.2c.2-3.2 1.6-5 4.2-5z",
      MINT,
    ) +
    line("M8 15.4l4 2 4-2", INK, 1.3),
  bolt: shape("M13.8 2.6L4.6 13.8h6.2l-1.2 7.6 9.8-12h-6.6z", SUN) + line("M12 6.6l-3.2 4", "#ffffff", 1.4),
  sync:
    line("M4.6 10.6A7.8 7.8 0 0 1 18.8 8M19.4 13.4A7.8 7.8 0 0 1 5.2 16", WATER, 3) +
    line("M4.6 10.6A7.8 7.8 0 0 1 18.8 8M19.4 13.4A7.8 7.8 0 0 1 5.2 16", INK, 1.2) +
    shape("M19.8 4v5h-5zM4.2 20v-5h5z", WATER),
  sun:
    line(
      "M12 1.8v2.4M12 19.8v2.4M1.8 12h2.4M19.8 12h2.4M4.8 4.8l1.7 1.7M17.5 17.5l1.7 1.7M4.8 19.2l1.7-1.7M17.5 6.5l1.7-1.7",
      INK,
      2,
    ) +
    ball(12, 12, 5.2, SUN) +
    line("M9.6 11.2a2.6 2.6 0 0 1 1.8-1.8", "#ffffff", 1.5),
  sunrise:
    line("M12 4v2.4M4.6 7.6l1.7 1.7M19.4 7.6l-1.7 1.7", INK, 2) +
    shape("M5.8 16.4a6.2 6.2 0 0 1 12.4 0z", CORAL) +
    line("M2.6 16.4h18.8M6 20h12", INK, 2),
  bell:
    shape("M9.4 18.4a2.7 2.7 0 0 0 5.2 0z", CORAL) +
    shape("M12 3a6.2 6.2 0 0 0-6.2 6.2v4.2l-2 4h16.4l-2-4V9.2A6.2 6.2 0 0 0 12 3z", SUN) +
    line("M8.8 9.4a3.2 3.2 0 0 1 2-2.9", "#ffffff"),
  swords:
    shape("M4 3.2l3.6.6 9 9-2.8 2.8-9-9zM20 3.2l-3.6.6-9 9 2.8 2.8 9-9z", STEEL) +
    line("M12.6 17l5.4-5.4M11.4 17L6 11.6", INK, 2.2) +
    line("M16.8 16.2l3.2 3.4M7.2 16.2L4 19.6", WOOD, 2.8),
  calendar:
    shape("M3.8 5.8h16.4v13.4a1.6 1.6 0 0 1-1.6 1.6H5.4a1.6 1.6 0 0 1-1.6-1.6z", PAPER) +
    shape("M3.8 5.8h16.4V10H3.8z", CORAL) +
    line("M8 3.4v4M16 3.4v4", INK, 2) +
    dot(8.2, 13.4, 1.2) +
    dot(12, 13.4, 1.2) +
    dot(15.8, 13.4, 1.2) +
    dot(8.2, 17.2, 1.2) +
    dot(12, 17.2, 1.2, CORAL),
  handshake:
    shape("M2.8 7.8l4.8-1.4 4.4 1.8 4.4-1.8 4.8 1.4v7.4l-2.6.6-4.8 4.2c-1 .8-2.4.8-3.4 0l-5-4.2-2.6-.6z", "#ffd9b8") +
    line("M12 8.2l-3 3.4c1.2 1.4 2.8 1.2 4-.2l4.8 4.4M9.4 16.6l2 1.8M11.8 15l2.2 2"),
  car:
    shape("M3 14.6l1.6-1.2L7.2 8.6h6.6l3.2 4.2 3.4.8c.6.2 1 .7 1 1.3v2.3H3z", CORAL) +
    flat("M8.4 10.2h2.6v2.6H7.2zM12.4 10.2h.8l2 2.6h-2.8z", PAPER) +
    ball(7.6, 17.4, 2.3, STEEL) +
    ball(16.8, 17.4, 2.3, STEEL),
  shield:
    shape("M12 2.8l7.8 2.6v6c0 4.8-3.2 8-7.8 9.8-4.6-1.8-7.8-5-7.8-9.8v-6z", WATER) +
    flat("M12 5.2v13.4c3.4-1.6 5.6-4 5.6-7.4V7z", "#8fd3f7") +
    line("M8.6 11.8l2.4 2.4 4.4-4.8", INK, 2),
  buoy:
    ball(12, 12, 9.2, CORAL) +
    flat(
      "M9.8 3.8h4.4l-.8 4.6h-2.8zM9.8 20.2h4.4l-.8-4.6h-2.8zM3.8 9.8v4.4l4.6-.8v-2.8zM20.2 9.8v4.4l-4.6-.8v-2.8z",
      PAPER,
    ) +
    ball(12, 12, 3.9, PAPER) +
    `<circle cx="12" cy="12" r="9.2" fill="none" ${LINE}/>`,
  gamepad:
    shape(
      "M7.6 6.6h8.8c3 0 5 3.4 5.4 8 .2 3-2.6 4-4.4 1.8l-1.2-1.4H7.8l-1.2 1.4c-1.8 2.2-4.6 1.2-4.4-1.8.4-4.6 2.4-8 5.4-8z",
      LILAC,
    ) +
    line("M8.4 9v4M6.4 11h4") +
    dot(15.2, 12.2, 1.2, SUN) +
    dot(17.4, 9.9, 1.2, CORAL),
  gift:
    shape("M4.6 11h14.8v8.2a1.8 1.8 0 0 1-1.8 1.8H6.4a1.8 1.8 0 0 1-1.8-1.8z", LILAC) +
    shape("M3.2 7.4h17.6V11H3.2z", LILAC) +
    shape("M10.4 7.4h3.2V21h-3.2z", SUN) +
    line("M12 7.4C9 7.4 6.6 6.4 7.2 4.4c.6-1.8 3.8-1 4.8 3 1-4 4.2-4.8 4.8-3 .6 2-1.8 3-4.8 3z", INK, 1.9),
  question:
    ball(12, 12, 9.2, STEEL) +
    line("M9.2 9.6a2.9 2.9 0 1 1 4.4 2.5c-1 .6-1.6 1.1-1.6 2.1", INK, 2.2) +
    dot(12, 17, 1.3),
  hat:
    shape("M7 5.2c2.8-1 7.2-1 10 0l-.8 11H7.8z", "#4b4668") +
    shape("M7.5 12.4h9l-.3 3.8H7.8z", CORAL) +
    shape("M2.8 16.2c3 2 15.4 2 18.4 0 .4 2.6-3.6 4-9.2 4s-9.6-1.4-9.2-4z", "#4b4668"),
  gear:
    shape(
      "M10.2 2.8h3.6l.5 2.7 1.9 1.1 2.6-.9 1.8 3.1-2.1 1.8v2.8l2.1 1.8-1.8 3.1-2.6-.9-1.9 1.1-.5 2.7h-3.6l-.5-2.7-1.9-1.1-2.6.9-1.8-3.1 2.1-1.8v-2.8L3.4 8.8l1.8-3.1 2.6.9 1.9-1.1z",
      STEEL,
    ) + ball(12, 12, 3.2, PAPER),
  soup:
    line("M9 3.4c-1 1.2 1 2 0 3.4M13 3.4c-1 1.2 1 2 0 3.4") +
    shape("M2.8 10.6h18.4c0 5-3 9.2-6.6 9.8H9.4c-3.6-.6-6.6-4.8-6.6-9.8z", CORAL) +
    line("M5.6 13.4c.4 1.8 1.2 3.2 2.4 4.2", "#ffffff"),
  stretch:
    ball(12, 7.8, 2.7, "#ffd9b8") +
    line("M8.6 13.2C5.4 11 5.2 6.6 7.8 3.4M15.4 13.2c3.2-2.2 3.4-6.6.8-9.8", INK, 2.4) +
    shape("M8.6 12c2-1 4.8-1 6.8 0l.8 9H7.8z", MINT),
  sofa:
    shape("M5.4 11V7.6a2.4 2.4 0 0 1 2.4-2.4h8.4a2.4 2.4 0 0 1 2.4 2.4V11z", LILAC) +
    shape(
      "M3 12.2a1.9 1.9 0 0 1 3.8 0v2h10.4v-2a1.9 1.9 0 0 1 3.8 0v5a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 17.2z",
      LILAC,
    ) +
    line("M6 18.8v1.8M18 18.8v1.8", INK, 2.2) +
    line("M12 5.4v8.6", INK, 1.3),
  standUp:
    line("M7 9.6l5-5.4 5 5.4", INK, 5.2) +
    line("M7 9.6l5-5.4 5 5.4M12 5v9.6", MINT, 2.6) +
    shape("M4.6 16.6h14.8v3.8H4.6z", LILAC),
  pill:
    shape("M4.6 13.8l9.2-9.2a4 4 0 0 1 5.6 5.6l-9.2 9.2a4 4 0 0 1-5.6-5.6z", PAPER) +
    shape("M9.2 9.2l4.6-4.6a4 4 0 0 1 5.6 5.6l-4.6 4.6z", CORAL) +
    line("M14.2 7.4l1.2-1.2", "#ffffff"),
  walk:
    ball(13, 4.8, 2.3, "#ffd9b8") +
    line("M12.4 9l-2 5 3.4 2.6L14.6 21M10.4 14L7 20M12.4 9l3.2 3 3-.4M12 9l-4 1.6-1.4 3", INK, 2.6),
  apple:
    shape(
      "M12 7.6c1.4-1 5-1.7 6.7 1 2 3.4-.4 9.6-3.5 11.8-1.2.8-2 .2-3.2.2s-2 .6-3.2-.2C5.7 18.2 3.3 12 5.3 8.6c1.7-2.7 5.3-2 6.7-1z",
      CORAL,
    ) +
    line("M12 7.4c0-1.8.6-3 1.8-4") +
    shape("M13 4.8c1.6-1.8 3.4-1.8 4.8-1.2-.8 1.6-2.6 2.2-4.8 1.2z", MINT) +
    line("M7.4 11a2.6 2.6 0 0 1 1.4-1.6", "#ffffff"),
  phone: shape(
    "M6.4 3.4l3 .4 1 4.2-2 1.6c1 2.4 3.4 4.8 5.8 5.8l1.6-2 4.2 1 .4 3a2.6 2.6 0 0 1-2.8 2.9C10.4 20 4 13.6 3.6 6.4a2.7 2.7 0 0 1 2.8-3z",
    MINT,
  ),
  sprout:
    line("M12 21v-9", INK, 2.2) +
    shape("M12 13.4C7 13.8 4 11 3.6 6.4 8.6 6 11.6 8.6 12 13.4z", MINT) +
    shape("M12 11.4c0-4 2.8-6.8 8.4-6.8-.2 4.8-3 7.2-8.4 6.8z", "#8be3b9"),
  music: line("M9 17.4V5.6l10-2v11.6", INK, 2.2) + ball(6.6, 17.6, 2.7, LILAC) + ball(16.6, 15.4, 2.7, PINK),
  hundred:
    line(
      "M4 9.4l2-1.4v7M12 8c-1.8 0-2.8 1.4-2.8 3.5S10.2 15 12 15M12 8c1.4 0 2 1.4 2 3.5S13.4 15 12 15M18.4 8c-1.4 0-2.2 1.4-2.2 3.5s.8 3.5 2.2 3.5 2.2-1.4 2.2-3.5S19.8 8 18.4 8z",
      "#e8456b",
      2.2,
    ) + line("M4.6 19.2c5-1.4 10-1.6 15-.6", "#e8456b", 2.2),
  owl:
    shape("M5 5l3.4 1.4c2.4-.8 4.8-.8 7.2 0L19 5v9a7 7 0 0 1-14 0z", WOOD) +
    ball(8.9, 10.6, 2.5, PAPER) +
    ball(15.1, 10.6, 2.5, PAPER) +
    dot(8.9, 10.6, 1.1) +
    dot(15.1, 10.6, 1.1) +
    shape("M11 13h2l-1 2z", SUN),
  plane:
    shape("M20.8 3.2L2.8 10.4l5.6 2.8 1.8 6.6 3-3.8 4 2.4z", PAPER) +
    line("M8.4 13.2L20.8 3.2 10.2 19.8M13.2 16l-2.4-1.6", INK, 1.3),
  rocket:
    shape("M8 13.4L4.2 14l1.6-3.8 3.6-1.4zM10.6 16l-.6 3.8 3.8-1.6 1.4-3.6z", CORAL) +
    shape("M20.6 3.4c.4 5-1.6 8.8-7.2 12.8l-5.6-5.6c4-5.6 7.8-7.6 12.8-7.2z", PAPER) +
    ball(14.8, 9.2, 1.9, WATER) +
    line("M6.6 17.4l-2.4 2.4", SUN, 2.6),
  dice:
    shape("M5.6 3.6h12.8a2 2 0 0 1 2 2v12.8a2 2 0 0 1-2 2H5.6a2 2 0 0 1-2-2V5.6a2 2 0 0 1 2-2z", PAPER) +
    dot(8.2, 8.2, 1.5, CORAL) +
    dot(15.8, 15.8, 1.5, CORAL) +
    dot(12, 12, 1.5, CORAL) +
    dot(15.8, 8.2, 1.5, CORAL) +
    dot(8.2, 15.8, 1.5, CORAL),
  laptop:
    shape("M5 4.8h14v10.4H5z", WATER) +
    shape("M2.6 15.2h18.8l-1.2 3.4a1.2 1.2 0 0 1-1.2.8H5a1.2 1.2 0 0 1-1.2-.8z", STEEL) +
    line("M8 8.2l2 1.9-2 1.9M12.4 12.2h3.4", "#ffffff"),
  hug:
    face(SUN, line("M7.2 10.2c.7-.9 2-.9 2.8 0M14 10.2c.7-.9 2-.9 2.8 0M9.4 12.8c1.5 1.4 3.7 1.4 5.2 0")) +
    shape(
      "M3 15.4c1.4-1 5.2-.6 6.6.8 1.2 1.2.6 2.6-.8 2.6l-2.6.4C4.2 19.2 3 17.8 3 15.4zM21 15.4c-1.4-1-5.2-.6-6.6.8-1.2 1.2-.6 2.6.8 2.6l2.6.4c2 0 3.2-1.4 3.2-3.8z",
      "#ffb27a",
    ),
  sleep: line("M4 12h7l-7 8h7M14 4h6l-6 7h6", INK, 4.6) + line("M4 12h7l-7 8h7M14 4h6l-6 7h6", "#8fd3f7", 2.2),
  coin:
    ball(12, 12, 9.2, SUN) +
    `<circle cx="12" cy="12" r="6.4" fill="#ffe08a" stroke="#d99a22" stroke-width="1.2"/>` +
    flat("M12 7c2.2 2.7 3.3 4.2 3.3 5.9a3.3 3.3 0 0 1-6.6 0c0-1.7 1.1-3.2 3.3-5.9z", "#d99a22"),
  chest:
    shape("M3.4 11V8.8A4.8 4.8 0 0 1 8.2 4h7.6a4.8 4.8 0 0 1 4.8 4.8V11z", WOOD) +
    shape("M3.4 11h17.2v8.2a1.2 1.2 0 0 1-1.2 1.2H4.6a1.2 1.2 0 0 1-1.2-1.2z", "#b0713c") +
    line("M7 4.4v15.8M17 4.4v15.8", SUN, 1.9) +
    shape("M10 9.2h4v4.6h-4z", SUN) +
    dot(12, 11.4, 0.9),
  firework:
    line(
      "M12 9.4V3M12 14.6V21M9.4 12H3M14.6 12H21M10.2 10.2L5.8 5.8M13.8 13.8l4.4 4.4M10.2 13.8l-4.4 4.4M13.8 10.2l4.4-4.4",
      INK,
      3.4,
    ) +
    line("M12 9.4V3M12 14.6V21M9.4 12H3M14.6 12H21", CORAL, 1.7) +
    line("M10.2 10.2L5.8 5.8M13.8 13.8l4.4 4.4M10.2 13.8l-4.4 4.4M13.8 10.2l4.4-4.4", SUN, 1.7) +
    dot(12, 12, 1.6, LILAC),
  popcorn:
    ball(7.6, 7.6, 2.9, "#fff1c7") +
    ball(16.4, 7.6, 2.9, "#fff1c7") +
    ball(12, 5.8, 3.1, "#fff1c7") +
    shape("M4.8 9.6h14.4L17.4 21H6.6z", PAPER) +
    flat("M8.2 10.5h2.4l.4 9.7H9.4zM13.4 10.5h2.4L14.6 20.2H13z", CORAL),
  check: ball(12, 12, 9.2, MINT) + line("M7.8 12.4l3 3 5.6-6.2", INK, 2.4),
  tick: line("M5 12.8l4.6 4.6L19 7.4", "currentColor", 3.2),
  cross: line("M6.4 6.4l11.2 11.2M17.6 6.4L6.4 17.6", "currentColor", 3),
  stethoscope:
    line("M6 3.4H4.6v5a4.4 4.4 0 0 0 8.8 0v-5H12M9 12.8v2.6a4.6 4.6 0 0 0 9.2 0V13", INK, 2.2) +
    ball(18.2, 10.8, 2.4, STEEL),
  spider:
    line("M8 10.6L3.6 7.4M7.4 13.2H2.8M8.2 15.8l-4 3.4M16 10.6l4.4-3.2M16.6 13.2h4.6M15.8 15.8l4 3.4M12 2.6v5") +
    ball(12, 13.6, 5.4, "#6b5fa8") +
    ball(10.1, 12.6, 1.4, PAPER) +
    ball(13.9, 12.6, 1.4, PAPER),
  throne:
    shape("M6 13V6.4l2.6 1.8L12 3l3.4 5.2L18 6.4V13z", CORAL) +
    shape("M4 12.4h16v4.2H4z", SUN) +
    line("M5.6 16.6v4.2M18.4 16.6v4.2", INK, 2.6),
  cape:
    shape("M8.4 4.4h7.2l4.6 14.800c-2.600 1.600-5.400.2-8.200 1.600-2.800-1.400-5.600 0-8.200-1.600z", CORAL) +
    line("M12 9.400v7M8.600 11l-1.400 5.400M15.400 11l1.400 5.400") +
    ball(12, 5, 2, SUN),
  mask:
    shape(
      "M3 7.400c6 2.200 12 2.200 18 0 .8 6.600-1.800 10.800-5.200 10.800-2 0-2.600-2-3.800-2s-1.800 2-3.800 2C4.800 18.200 2.200 14 3 7.400z",
      STEEL,
    ) +
    dot(8.2, 12.4, 1.6) +
    dot(15.8, 12.4, 1.6),
  tails:
    shape("M11.400 21C5.400 19.800 2.400 14 4.600 7.200 8.600 9.400 11.800 14.400 11.400 21z", CORAL) +
    shape("M12.600 21c6-1.200 9-7 6.800-13.800-4 2.200-7.200 7.200-6.800 13.800z", CORAL) +
    shape("M12 21c-4.200-5-4.200-12.600 0-18.200 4.200 5.600 4.200 13.200 0 18.200z", SUN) +
    flat("M12 4.800c1.200 1.800 1.900 3.500 2.200 5.200-1.400-.8-3-.8-4.400 0 .3-1.700 1-3.400 2.200-5.200z", PAPER),
  bubble:
    ball(9.6, 13.6, 6.6, "#d9f0fc") +
    line("M6 12.4a4 4 0 0 1 2.4-2.9", "#ffffff") +
    ball(18, 7, 3.2, "#ebe4ff") +
    ball(18.6, 17.6, 2.2, "#ffe0ea"),
  dango:
    line("M4 20.6L20 3.4", WOOD, 2.2) + ball(7.4, 17, 3.7, MINT) + ball(12, 12, 3.7, PAPER) + ball(16.6, 7, 3.7, PINK),
  pancake:
    shape("M3.4 15.4h17.2v1.6c0 2-3.8 3.4-8.6 3.4s-8.6-1.4-8.6-3.4z", "#e8a75c") +
    shape("M3.4 11.8h17.2v2.4c0 2-3.8 3.2-8.6 3.2s-8.6-1.2-8.6-3.2z", "#f3bd74") +
    `<ellipse cx="12" cy="10.8" rx="8.6" ry="3.8" fill="#ffd48f" ${LINE}/>` +
    shape("M9.4 6.6l5-1 1 4-5 1z", SUN),
  juggle:
    line("M5.4 16.8C6 9 9 5.6 12 5.6s6 3.400 6.600 11.200", INK, 1.3) +
    ball(5.4, 17.4, 3, CORAL) +
    ball(12, 5.6, 3, SUN) +
    ball(18.6, 17.4, 3, WATER),
  meteor:
    shape("M20.8 3.200C14 4 8.600 6.800 6.200 11l6.800 6.800c4.200-2.400 7-7.800 7.800-14.600z", CORAL) +
    flat("M18.6 5.400c-4.400 1-7.800 3-9.600 6l3.600 3.600c3-1.800 5-5.200 6-9.600z", SUN) +
    ball(8.4, 15.6, 5, "#8d7bb5") +
    dot(7, 14.6, 1) +
    dot(9.8, 17, 0.8),
  storm:
    shape("M7 14.6a4.300 4.300 0 0 1-.4-8.600 5.700 5.700 0 0 1 10.900-.6 4.700 4.700 0 0 1-.5 9.200z", "#a9bad6") +
    shape("M12.8 11.400l-4 5.200h2.800l-1.200 4.600 4.800-6h-3z", SUN) +
    line("M6.200 17.600l-1 2.400M18 17.600l-1 2.400", WATER, 2),
  snow:
    line("M12 2.800v18.400M4 7.400l16 9.200M20 7.400L4 16.600", INK, 4) +
    line("M12 2.800v18.400M4 7.400l16 9.200M20 7.400L4 16.600", "#9adcff", 1.9) +
    line("M9.400 4.400L12 7l2.600-2.600M9.400 19.600L12 17l2.600 2.600", INK, 1.5),
  flower:
    [0, 72, 144, 216, 288]
      .map(
        (turn) =>
          `<ellipse cx="12" cy="6.400" rx="3.500" ry="4.200" fill="${PINK}" ${LINE} transform="rotate(${turn} 12 12)"/>`,
      )
      .join("") + ball(12, 12, 3, SUN),
  tea:
    line("M8.400 6.600c-1.200-1.200 1-1.800 0-3.400M12.400 6.600c-1.200-1.200 1-1.800 0-3.400", INK, 1.5) +
    line("M16.800 11.400h1.600a2.500 2.500 0 0 1 0 5h-2.200", INK, 2) +
    shape("M3.800 9.400h13.400v4.800a5.600 5.600 0 0 1-5.600 5.600H9.400a5.600 5.600 0 0 1-5.600-5.600z", PAPER) +
    flat("M5 10.600h11v2.200H5z", MINT) +
    line("M5 21.200h11.600"),
  swirl:
    ball(12, 12, 9.2, "#4a3c8c") +
    line(
      "M12 12c0-1.600 2.600-1.600 2.600.6 0 2.600-3.800 3.600-5.800 1.200-2.200-2.800.2-7 4.200-6.800 3.800.200 6 3.400 5.600 6.600",
      "#c4aeff",
      1.9,
    ) +
    dot(6.6, 8, 0.9, "#ffffff") +
    dot(15.6, 17.8, 0.9, SUN),
  fly:
    shape(
      "M10.800 10C7 3.600 2.600 5.400 3.400 8.600c.6 2.600 4.400 3 7.400 2.600zM13.200 10c3.800-6.400 8.200-4.600 7.400-1.400-.6 2.600-4.400 3-7.400 2.600z",
      "#d9f0fc",
    ) +
    shape(
      "M12 9.200c2.600 0 3.800 2.200 3.800 5 0 3.200-1.600 6.400-3.800 6.400s-3.800-3.200-3.800-6.400c0-2.800 1.200-5 3.800-5z",
      "#5d6b85",
    ) +
    line("M8.800 14.600h6.400M9.400 17.600h5.200", INK, 1.3) +
    dot(10.4, 9.4, 1.5, CORAL) +
    dot(13.6, 9.4, 1.5, CORAL),
  umbrella:
    line("M12 11v7.800a2.200 2.200 0 0 0 4.400 0", INK, 2) +
    shape(
      "M2.800 12.400a9.200 9.200 0 0 1 18.400 0c-1.600-1.600-3.200-1.600-4.600 0-1.500-1.600-3.100-1.600-4.600 0-1.500-1.600-3.100-1.600-4.600 0-1.400-1.600-3-1.600-4.600 0z",
      MINT,
    ) +
    line("M12 3.200V2"),
  sled:
    line("M5 15v3M16 15v3", INK, 2) +
    shape("M2.800 11.800h15.400v3.400H2.800z", CORAL) +
    line("M2.800 18.800h15.400a3 3 0 0 0 3-3v-1.200", INK, 2.2) +
    line("M18.200 12l2.800-5", WOOD, 2),
  fish:
    shape("M15.200 12l5.600-4.600c-.6 3-.6 6.200 0 9.200z", CORAL) +
    shape(
      "M2.800 12c2.600-4 5.800-5.800 9-5.800 2.800 0 5 2.400 6 5.800-1 3.400-3.200 5.800-6 5.800-3.200 0-6.400-1.800-9-5.800z",
      "#ff9a7d",
    ) +
    dot(7.4, 11, 1.2) +
    line("M11.200 9c1.200 2 1.200 4 0 6", INK, 1.4),
  castle:
    shape("M3.600 21V7.600h3v2h2.800v-2h5.200v2h2.800v-2h3V21z", STEEL) +
    shape("M9.600 21v-4.400a2.400 2.400 0 0 1 4.800 0V21z", WOOD) +
    line("M12 7.400V2.800") +
    shape("M12 2.800l4.600 1.500L12 5.800z", CORAL),
  house:
    shape("M4.800 11h14.400v9.600H4.800z", PAPER) +
    shape("M2.600 11.800L12 3.400l9.400 8.400z", CORAL) +
    shape("M9.800 20.600v-5h4.400v5z", WATER),
  cat:
    shape(
      "M4.400 3.800l4.200 2.600a10 10 0 0 1 6.800 0l4.200-2.600.6 9c0 4.800-3.600 7.600-8.200 7.600s-8.200-2.800-8.200-7.600z",
      "#3c3a50",
    ) +
    dot(8.8, 12.2, 1.9, SUN) +
    dot(15.2, 12.2, 1.9, SUN) +
    dot(8.8, 12.2, 0.8) +
    dot(15.2, 12.2, 0.8) +
    line("M10.800 16.200L12 17l1.200-.8", PINK),
  broom:
    line("M20.400 3.600L11.600 12.400", INK, 4) +
    line("M20.400 3.600L11.600 12.400", WOOD, 1.9) +
    shape("M9 10.800l4.200 4.200c-1 4-4.400 6-10.200 6 0-5.800 2-9.200 6-10.200z", SUN) +
    line("M5.400 18.600l3.800-4.200M8.400 19.400l2.400-3.400", INK, 1.3),
  explosion:
    shape(
      "M12 2l2 4.600L18.600 4l-1 5L22.400 10.400l-4 3.200 2.200 4.600-5-.4L13.800 22.400 11 18.400l-4.600 2.200.4-5L1.800 13.800 6 11 3.600 6.400l5 .6z",
      CORAL,
    ) +
    flat(
      "M12 6.800l1.400 3 3-.8-.8 2.900 2.600 1.300-2.800 1.200.4 2.800-2.800-.8L11.200 18.600l-1-2.800-2.900.4.8-2.800-2.300-1.600 2.800-1L8.400 8l2.700.9z",
      SUN,
    ) +
    dot(11.9, 12.9, 1.9, "#ffffff"),
  blackFlame:
    shape(
      "M12 2.600c.6 3.600 6.600 6 6.600 11.600a6.600 6.600 0 0 1-13.200 0c0-2.800 1.400-4.600 2.600-6 .4 1.600 1 2.400 2 2.800C9.600 8 10.200 4.800 12 2.600z",
      "#2c2640",
    ) + flat("M12.200 11.400c.4 1.800 2.800 2.800 2.800 5a3 3 0 0 1-6 0c0-2 2.400-2.800 3.200-5z", LILAC),
  gem:
    shape("M6.600 4.200h10.800l4 5.600L12 20.800 2.600 9.800z", "#8be0e8") +
    line("M2.600 9.800h18.800M8.600 9.800L12 20.400l3.400-10.600L12 4.400z", INK, 1.3) +
    line("M6.600 7.400l1-1.400", "#ffffff"),
  dragon:
    shape(
      "M4 20.600c-.6-6 1.600-9.400 5-11L8.400 4l4 3.200L17 4.600l-.6 4.400 5 4.200-1.800 3-5-.6c.2 2-.4 3.600-1.800 5z",
      MINT,
    ) +
    dot(15, 11, 1.3) +
    line("M6.400 18.800c.2-3 1-5 2.600-6.400M18.400 13.600h.1", INK, 1.5) +
    flat("M5.600 14.200l-2.600-1.400 2.800-.8zM7 11l-2-2.200 2.900.4z", SUN),
  wolf:
    shape(
      "M3.600 3.400l5 3.200a9 9 0 0 1 6.800 0l5-3.200-.4 9.200-4.600 3.200L12 21l-3.400-5.200L4 12.600z",
      "#5b5f86",
    ) +
    flat("M8.400 13.600l3.600 1.200 3.600-1.200-1.600 3.200-2 3.200-2-3.200z", PAPER) +
    dot(8.6, 11, 1.4, SUN) +
    dot(15.4, 11, 1.4, SUN) +
    dot(12, 18.4, 1.3),
  ghost:
    shape("M4.600 20.800V11a7.400 7.400 0 0 1 14.800 0v9.800l-2.500-2-2.400 2-2.500-2-2.500 2-2.400-2z", PAPER) +
    dot(9.4, 11, 1.5) +
    dot(14.6, 11, 1.5) +
    `<ellipse cx="12" cy="14.800" rx="1.500" ry="1.900" fill="${INK}"/>`,
  door:
    shape("M5.600 3h12.800v18H5.600z", WOOD) +
    shape("M8.200 5.600h7.600v5H8.200z", "#fff1c7") +
    line("M3.600 21h16.800") +
    dot(15.4, 14.2, 1.2, SUN),
  talisman:
    shape("M7 2.800h10v18.400H7z", PAPER) +
    line("M9.200 5.400h5.600M12 5.400v12.200M9.400 9h5.200M9.400 12.600h5.200M10 17.600h4", CORAL, 1.7),
  bird:
    shape("M15.600 9.200L21 10.800l-5 1.800z", SUN) +
    shape(
      "M3 12.600c3 .6 4.400-.4 5.400-3a4.600 4.600 0 0 1 8.800 1.600c0 5.200-3.400 8.200-7.800 8.200-3.600 0-5.800-2.600-6.400-6.800z",
      WATER,
    ) +
    line("M7.800 14c2.400 1.200 4.400.6 5.400-1.400M10 19.400v2M12.800 19v2", INK, 1.5) +
    dot(14, 9.8, 1.1),
  mountain:
    shape("M2.400 20.400L9.600 5l4 7.600 2-3 6 10.800z", "#8d9bb8") +
    shape("M6.900 10.800L9.600 5l3 5.700-1.700 1.300-1.500-1.400-1.200 1.500z", PAPER),
  web:
    ball(12, 12, 9.2, "#ebe4ff") +
    line("M12 2.800v18.400M4 7.400l16 9.200M20 7.400L4 16.600", INK, 1.2) +
    line("M12 7.400l4 2.300v4.600L12 16.600l-4-2.300V9.700z", INK, 1.2),
  yoyo: line("M12 9V2.800", INK, 1.5) + ball(12, 14.2, 6.8, CORAL) + ball(12, 14.2, 3, PAPER) + dot(12, 14.2, 1.1),
  hole:
    `<ellipse cx="12" cy="16" rx="9.400" ry="4.200" fill="${WOOD}" ${LINE}/>` +
    `<ellipse cx="12" cy="16.400" rx="6.400" ry="2.500" fill="${INK}"/>` +
    line("M8.200 9.600L6.400 6.800M12 8.600V4.800M15.800 9.600l1.800-2.800"),
  butterfly:
    shape(
      "M11.400 11C8 3.600 2.400 4 3 8.400c.4 3 3 4.200 5 4.200-2.800.8-3.600 6.400-.6 7 2.400.4 3.600-3 4-6zM12.600 11C16 3.600 21.600 4 21 8.400c-.4 3-3 4.200-5 4.200 2.800.8 3.600 6.400.6 7-2.400.4-3.600-3-4-6z",
      LILAC,
    ) +
    line("M12 9v9M12 9l-1.800-3M12 9l1.800-3", INK, 1.9) +
    dot(6.4, 8.2, 1.1, SUN) +
    dot(17.6, 8.2, 1.1, SUN),
  leaf:
    shape("M20.400 3.600c.8 9.200-2.800 14.400-9 14.400-3.600 0-6-2.200-6-5.400 0-5.600 6.200-8.600 15-9z", "#ff9a3d") +
    line("M3.600 20.400C7 15.600 10.600 11.800 15.400 8.600"),
  candy:
    line("M12 12.600V21.200", INK, 3.6) +
    line("M12 12.600V21.200", PAPER, 1.6) +
    shape(
      "M12 14.600c-5.600.8-8.600-2-7.400-5C4 6 7.400 3.800 10 4.600c2.600-2.600 7-1.200 7.400 1.800 3.200 1 3.200 5.200.4 6.400-1.200 1.600-3.400 2.200-5.800 1.800z",
      PINK,
    ) +
    line("M8 8.800a2.400 2.400 0 0 1 2.200-1.600", "#ffffff"),
  log:
    shape("M7 7.400h10.600a4.600 4.600 0 0 1 0 9.200H7z", WOOD) +
    `<ellipse cx="7" cy="12" rx="3.600" ry="4.600" fill="#f3cf9f" ${LINE}/>` +
    line("M7 10.200c1 .6 1 3 0 3.600M13 10h4M14 13.800h3.600", INK, 1.3),
  yarn:
    ball(11, 11.4, 7.8, PINK) +
    line(
      "M5 8.400c4 0 8.600 3 11 8M8.600 4.400c4.200 1 7.800 4 9.600 8.400M3.800 13c3 .6 5.600 2.400 7.400 5.600",
      INK,
      1.4,
    ) +
    line("M16.600 17c1 2.600 2.800 3.800 4.800 3.800", INK, 1.7),
  radar:
    shape("M4.400 5.200c-1 5 .4 9.400 3.200 12.200 2.800 2.800 7.200 4.200 12.200 3.200z", STEEL) +
    line("M12 13l5-5") +
    dot(17.6, 7.4, 1.7, CORAL) +
    line("M16.400 3.600a5 5 0 0 1 4 4", CORAL),
  ship:
    shape("M11.200 3.200v11.400H4.200c.6-5 3-8.800 7-11.400z", PAPER) +
    shape("M13.200 5.400c3 2 5 5.200 5.600 9.200h-5.600z", CORAL) +
    shape("M2.800 16.400h18.400c-.8 2.800-2.600 4.400-5 4.400H7.800c-2.400 0-4.200-1.600-5-4.400z", WOOD),
  strawHat:
    shape("M6.200 15.400c0-6 2.200-9.400 5.800-9.400s5.800 3.400 5.800 9.400z", SUN) +
    flat("M6.200 12.200c3.600 1.200 8 1.200 11.600 0l.2 3.400H6z", CORAL) +
    shape(
      "M2.200 16.200c1.600-1.600 3.600-1.600 5-1 3 .9 6.600.9 9.600 0 1.400-.6 3.400-.6 5 1-3.600 3.400-16 3.400-19.600 0z",
      SUN,
    ),
  crab:
    line("M6.400 17.400l-2.600 2M8.600 18.800l-1.400 2.200M17.600 17.400l2.600 2M15.400 18.800l1.400 2.200") +
    shape(
      "M6.600 12.400C3.400 11 2.400 7.800 4 5l2 2.400L8.400 6c.6 2.600 0 4.600-1.800 6.400zM17.400 12.400c3.200-1.400 4.200-4.600 2.600-7.400l-2 2.400L15.600 6c-.6 2.600 0 4.600 1.800 6.400z",
      CORAL,
    ) +
    shape("M4.800 15c0-3 3-5 7.200-5s7.200 2 7.200 5-3 4.600-7.200 4.600S4.800 18 4.800 15z", CORAL) +
    dot(9.4, 14.2, 1.15) +
    dot(14.6, 14.2, 1.15) +
    line("M10.600 16.600c.8.7 2 .7 2.800 0", INK, 1.4),
  map:
    shape("M3 6.200l6-2.400 6 2.400 6-2.400v14l-6 2.400-6-2.400-6 2.400z", PAPER) +
    line("M9 3.800v14M15 6.200v14", INK, 1.2) +
    line("M5 13.600l2-1.600M10.800 11.400l2 .8", INK, 1.4) +
    line("M16.600 10.400l2.800 2.800M19.400 10.400l-2.800 2.800", CORAL, 2),
  burger:
    shape("M3.6 15.8h16.8v1.4c0 1.8-1.400 3-3.200 3H6.800c-1.800 0-3.200-1.200-3.200-3z", "#e9a44c") +
    flat("M3.2 12.4h17.6v3.2H3.2z", "#7a4630") +
    flat("M2.8 11c1.6 2 3 2 4.600 0 1.600 2 3 2 4.600 0 1.600 2 3 2 4.600 0 1.600 2 3 2 4.600 0z", "#6fbf3f") +
    shape("M3.6 10.800C3.600 6.200 7.200 3.800 12 3.800s8.400 2.400 8.400 7z", "#f0b05a") +
    dot(9, 7.4, 0.8) +
    dot(12.6, 6.2, 0.8) +
    dot(15.4, 8.2, 0.8),
  pirate:
    line("M5.200 2.800v18.400", WOOD, 2.6) +
    shape("M6.400 4c4-1.600 8 1.600 14 0v11c-6 1.600-10-1.600-14 0z", INK) +
    flat("M13.200 5.800c2.200 2.600 3.400 4 3.400 5.600a3.400 3.400 0 0 1-6.800 0c0-1.600 1.200-3 3.400-5.600z", WATER),
  whale:
    shape(
      "M3 12.6c0-4 3.4-6.4 8-6.400 5 0 8 2.600 8 6.200 1.200-.4 2.400-1.600 2.400-3.400 1.4 2.2.6 5-2 5.800-1.4 3-4.6 4.200-8.4 4.200-5 0-8-2.600-8-6.400z",
      "#6f86d6",
    ) +
    flat("M4 15.4c3 2.200 9 2.400 14.4-.600-1.8 2.6-4.4 3.8-7.4 3.8-3.2 0-5.800-1.2-7-3.2z", "#cfdcff") +
    dot(7.4, 11.4, 1.3),
  rainbow:
    line("M3 17.6a9 9 0 0 1 18 0", CORAL, 2.6) +
    line("M5.800 17.6a6.2 6.2 0 0 1 12.400 0", SUN, 2.6) +
    line("M8.600 17.6a3.400 3.400 0 0 1 6.800 0", WATER, 2.6),
  mirror:
    line("M12 15v6M8.600 21h6.8", WOOD, 2.6) +
    ball(12, 9, 6.8, SUN) +
    dot(12, 9, 4.6, "#cfe8ff") +
    line("M9.4 8.6c.4-1.6 1.4-2.6 3-2.8", "#ffffff", 1.6),
  shavedIce:
    shape("M5.200 12.4c0-4.8 3-8.600 6.8-8.600s6.800 3.800 6.800 8.600z", "#ffffff") +
    flat("M8 6.400c1.2-1.800 2.6-2.6 4-2.6s2.800.8 4 2.6c-1 2.6-2.4.4-3.4 3.4-1.2-2-3-.4-4.600-3.4z", WATER) +
    shape("M3.8 12.4h16.4c-.6 5.2-3.8 8-8.2 8s-7.600-2.8-8.2-8z", LILAC),
  rabbit:
    shape("M8.4 11C6.400 7 5.600 2.800 7.600 2.600s3.400 4 3.600 8z", PAPER) +
    shape("M15.6 11c2-4 2.8-8.200.8-8.400s-3.4 4-3.6 8z", PAPER) +
    ball(12, 15.4, 6, PAPER) +
    dot(9.8, 14.4, 1.1) +
    dot(14.2, 14.4, 1.1) +
    dot(12, 17.2, 1, PINK),
  books:
    shape("M3.6 16.2h15.8v4.4H3.600z", CORAL) +
    shape("M5.4 11.6H20v4.6H5.400z", MINT) +
    shape("M4 7h14.6v4.600H4z", LILAC) +
    line("M6.6 7.4v3.8M8 12v3.8M6.2 16.600v3.6", "#ffffff", 1.4),
  undo: line("M8.6 5.4L4.2 9.8l4.4 4.4M4.6 9.8h9.6a5.2 5.2 0 0 1 0 10.4H10", "currentColor", 2.4),
} as const;

export type IconName = keyof typeof ICONS;

// prettier-ignore
/** Which drawing stands for each emoji in the app's texts. */
const EMOJI_ICONS: Readonly<Record<string, IconName>> = {
  "💧": "drop", "💦": "drop", "🌊": "wave", "🥤": "glass", "🫗": "spill",
  "✨": "sparkle", "✦": "sparkle", "🌟": "star", "⭐": "star", "🌠": "star",
  "💖": "heart", "💗": "heart", "♥": "heart", "🧡": "heart", "💛": "heart", "💙": "heartCare", "💞": "hearts",
  "🧪": "flask", "⏰": "clock", "⏱": "clock", "🕒": "clock", "⏳": "hourglass",
  "👑": "crown", "☁": "cloud", "🌤": "sun", "☀": "sun", "🌅": "sunrise", "🌙": "moon",
  "🔒": "lock", "🔓": "unlock", "🎯": "target", "💬": "chat", "⏸": "pause", "🔥": "fire",
  "🏆": "trophy", "🏅": "medal", "🐾": "paw", "🤚": "hand", "👋": "hand", "👌": "hand", "🤾": "hand",
  "🎈": "balloon", "🩹": "bandage", "🎉": "party", "🎪": "party", "🛍": "bag", "🎒": "backpack",
  "📸": "camera", "🎨": "palette", "👀": "eye", "🧘": "lotus", "⚡": "bolt", "🔄": "sync", "🔔": "bell",
  "⚔": "swords", "📅": "calendar", "🗓": "calendar", "🤝": "handshake", "🏎": "car", "🛡": "shield",
  "🛟": "buoy", "🆘": "buoy", "🎮": "gamepad", "🎁": "gift", "❔": "question", "🎩": "hat", "⚙": "gear",
  "🍲": "soup", "🙆": "stretch", "🪑": "sofa", "🛋": "sofa", "⬆": "standUp", "💊": "pill", "🚶": "walk",
  "🍎": "apple", "📞": "phone", "🌱": "sprout", "💃": "music", "💯": "hundred", "🦉": "owl", "✈": "plane",
  "🚀": "rocket", "🎲": "dice", "💻": "laptop", "🤗": "hug", "💤": "sleep", "🪙": "coin", "🧰": "chest",
  "🎆": "firework", "🍿": "popcorn", "✅": "check", "✓": "tick", "✕": "cross", "🩺": "stethoscope",
  "🕷": "spider", "↩": "undo", "🐋": "whale", "🌈": "rainbow", "🪞": "mirror", "🍧": "shavedIce",
  "🐇": "rabbit", "📚": "books",
  "🫧": "bubble", "🍡": "dango", "🥞": "pancake", "🤹": "juggle", "☄": "meteor", "⛈": "storm", "❄": "snow", "⛄": "snow",
  "🌸": "flower", "🌼": "flower", "🪷": "flower", "🍵": "tea", "🌌": "swirl", "🌀": "swirl", "🪰": "fly",
  "🎶": "music", "🎵": "music", "☔": "umbrella", "🛷": "sled", "🎣": "fish", "🐟": "fish", "🏰": "castle", "🏘": "house",
  "🐈\u200d⬛": "cat", "🧹": "broom", "💥": "explosion", "⚫": "blackFlame", "💎": "gem", "🐉": "dragon", "🐺": "wolf",
  "👁": "eye", "👻": "ghost", "🚪": "door", "🧿": "talisman", "🕊": "bird", "🐦": "bird", "🌕": "moon", "⛰": "mountain",
  "🕸": "web", "🪀": "yoyo", "🕳": "hole", "🦋": "butterfly", "🍂": "leaf", "🍭": "candy", "🪵": "log", "🧶": "yarn",
  "🍔": "burger", "🛎": "bell", "⛵": "ship", "👒": "strawHat", "🦀": "crab", "🗺": "map", "🏴\u200d☠": "pirate",
  "🟡": "sun", "🗡": "swords", "📡": "radar",
  "🙂": "smile", "😊": "smile", "😌": "calm", "🥰": "love", "😏": "smirk", "😈": "devil", "😗": "pout",
  "😟": "sad", "🥺": "sad", "😕": "sad", "😠": "angry", "😤": "angry", "🤤": "hungry", "🤪": "silly",
};

/** The emoji's drawing as an SVG document, for an image or for the canvas. */
export function iconSvg(name: IconName): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">${ICONS[name]}</svg>`;
}

/** The icon an emoji stands for, with or without its emoji variation mark. */
export const iconFor = (emoji: string): IconName | undefined => EMOJI_ICONS[emoji.replace("\ufe0f", "")];

const EMOJI = new RegExp(`(${Object.keys(EMOJI_ICONS).join("|")})\ufe0f?`, "u");
/** What each split text turned into, so it can be put back together. */
const extras = new WeakMap<Text, Node[]>();
/** Texts that are pieces of another one. */
const pieces = new WeakSet<Node>();

export function iconElement(name: IconName): SVGElement {
  const box = document.createElement("template");
  box.innerHTML = `<svg class="ic ic-${name}" viewBox="0 0 24 24" aria-hidden="true">${ICONS[name]}</svg>`;
  return box.content.firstElementChild as SVGElement;
}

/** Swaps the emoji in one text for drawings. `remember` gets it as it was. */
function drawIn(node: Text, remember: (node: Text) => void): void {
  if (pieces.has(node) || !node.parentElement) return;
  if (node.parentElement.closest("svg, script, style, option, textarea, [data-emoji]")) return;
  const parts = node.data.split(EMOJI);
  const before = extras.get(node);
  if (parts.length === 1) {
    if (!before || node.data === drawn.get(node)) return;
    for (const piece of before) piece.parentNode?.removeChild(piece);
    extras.delete(node);
    return;
  }
  for (const piece of before ?? []) piece.parentNode?.removeChild(piece);
  remember(node);
  const added: Node[] = [];
  let last: Node = node;
  for (let i = 1; i < parts.length; i += 2) {
    const next: Node[] = [iconElement(EMOJI_ICONS[parts[i]])];
    if (parts[i + 1]) next.push(document.createTextNode(parts[i + 1]));
    for (const piece of next) {
      pieces.add(piece);
      last.parentNode!.insertBefore(piece, last.nextSibling);
      last = piece;
      added.push(piece);
    }
  }
  node.data = parts[0];
  drawn.set(node, parts[0]);
  extras.set(node, added);
}
const drawn = new WeakMap<Text, string>();

/** Draws every emoji of a page, now and whenever its texts change. */
export function drawIcons(root: Element, remember: (node: Text) => void): void {
  const visit = (node: Node): void => {
    if (node instanceof Text) return drawIn(node, remember);
    const walker = document.createTreeWalker(node, NodeFilter.SHOW_TEXT);
    const texts: Text[] = [];
    while (walker.nextNode()) texts.push(walker.currentNode as Text);
    for (const text of texts) drawIn(text, remember);
  };
  visit(root);
  new MutationObserver((changes) => {
    for (const change of changes) {
      if (change.type === "characterData") visit(change.target);
      else change.addedNodes.forEach(visit);
    }
  }).observe(root, { childList: true, characterData: true, subtree: true });
}
