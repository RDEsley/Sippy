/** The two chests, drawn so their lid (`.chest-lid`) can swing open. */
export type ChestKind = "daily" | "weekly";

const INK = "#23304d";
const OUTLINE = `stroke="${INK}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"`;
const rect = (x: number, y: number, w: number, h: number, r: number, fill: string, more = OUTLINE): string =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}" ${more}/>`;
const path = (d: string, fill: string, more = OUTLINE): string => `<path d="${d}" fill="${fill}" ${more}/>`;
const stroke = (d: string, color: string, width: number): string =>
  `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`;
const gem = (x: number, y: number, r: number, fill: string): string =>
  path(`M${x} ${y - r}L${x + r} ${y}L${x} ${y + r}L${x - r} ${y}z`, fill, OUTLINE.replace('"3"', '"2.4"')) +
  stroke(`M${x - r * 0.45} ${y - r * 0.1}L${x - r * 0.05} ${y - r * 0.5}`, "#ffffff", 1.8);

/** A sturdy wooden box with blue bands and a drop for a lock. */
const DAILY =
  `<ellipse cx="80" cy="126" rx="60" ry="7" fill="${INK}" opacity="0.18"/>` +
  // Inside, only seen once it's open.
  rect(26, 58, 108, 22, 5, "#5d3a22") +
  `<g class="chest-lid">` +
  path("M22 66V50C22 30 38 20 58 20h44c20 0 36 10 36 30v16z", "#d99a5b") +
  path("M24 50C25 32 40 23 58 23h44c18 0 32 9 34 24-14-9-96-9-112 3z", "#efb878", "") +
  stroke("M26 52c24-7 84-7 108 0", "#a96a38", 2.4) +
  path("M38 24.500h15V66H38zM107 24.500h15V66h-15z", "#45b4f0") +
  stroke("M43 30v30M112 30v30", "#9adcff", 2.4) +
  `<circle cx="45.500" cy="58" r="2.300" fill="${INK}"/><circle cx="114.500" cy="58" r="2.300" fill="${INK}"/>` +
  `</g>` +
  rect(22, 66, 116, 56, 8, "#c98a52") +
  path("M25 108h110v6a6 6 0 0 1-6 6H31a6 6 0 0 1-6-6z", "#a96a38", "") +
  stroke("M56 84h48M56 102h48M27 84h9M124 84h9M27 102h9M124 102h9", "#a96a38", 2.4) +
  path("M38 66h15v56H38zM107 66h15v56h-15z", "#45b4f0") +
  stroke("M43 72v44M112 72v44", "#9adcff", 2.4) +
  [76, 112]
    .map(
      (y) => `<circle cx="45.5" cy="${y}" r="2.3" fill="${INK}"/><circle cx="114.5" cy="${y}" r="2.3" fill="${INK}"/>`,
    )
    .join("") +
  rect(66, 60, 28, 32, 8, "#ffcc4d") +
  path("M80 66c4 5 7 8.400 7 12.400a7 7 0 0 1-14 0c0-4 3-7.400 7-12.400z", "#45b4f0", OUTLINE.replace('"3"', '"2.4"')) +
  stroke("M76.600 79a3.600 3.600 0 0 0 2.600 3", "#ffffff", 1.8);

/** Royal purple with gold corners, gems and a little crown on top. */
const WEEKLY =
  `<ellipse cx="80" cy="129" rx="70" ry="7.500" fill="${INK}" opacity="0.18"/>` +
  rect(18, 56, 124, 24, 5, "#3b2470") +
  `<g class="chest-lid">` +
  path("M63 20L59 3l12 7 9-10 9 10 12-7-4 17z", "#ffcc4d") +
  `<circle cx="80" cy="13" r="3" fill="#ff5d8f"/>` +
  path("M12 66V48C12 28 30 17 52 17h56c22 0 40 11 40 31v18z", "#8b6cf0") +
  path("M15 48C16 30 33 20 52 20h56c18 0 34 9 37 26-20-10-108-10-130 2z", "#b19bff", "") +
  path("M12 66V48C12 34 21 24 34 19.500V66zM148 66V48c0-14-9-24-22-28.500V66z", "#ffcc4d") +
  stroke("M19 58V48c0-8 4-14 10-18M141 58V48c0-8-4-14-10-18", "#fff1c7", 2.6) +
  stroke("M46 54c18-5 50-5 68 0", "#ffcc4d", 3.4) +
  gem(23.5, 53, 6, "#4fd39a") +
  gem(136.5, 53, 6, "#4fd39a") +
  gem(56, 38, 5.5, "#ff8fb1") +
  gem(104, 38, 5.5, "#ff8fb1") +
  `</g>` +
  path("M12 66h136l-6 52a8 8 0 0 1-8 7H26a8 8 0 0 1-8-7z", "#7a58e6") +
  path("M17 108h126l-1.400 10a7 7 0 0 1-7 5H25a7 7 0 0 1-7-5z", "#5f3fc4", "") +
  path("M12 66h24l3 59H26a8 8 0 0 1-8-7zM148 66h-24l-3 59h13a8 8 0 0 0 8-7z", "#ffcc4d") +
  stroke("M20 73l4 42M140 73l-4 42", "#fff1c7", 2.6) +
  stroke("M46 80h16M98 80h16M46 110c22 5 46 5 68 0", "#ffcc4d", 3.2) +
  gem(28.5, 97, 6, "#45b4f0") +
  gem(131.5, 97, 6, "#45b4f0") +
  rect(62, 58, 36, 40, 11, "#ffcc4d") +
  gem(80, 78, 12, "#ff5d8f") +
  `<circle cx="67.500" cy="64" r="1.900" fill="${INK}"/><circle cx="92.500" cy="64" r="1.900" fill="${INK}"/>` +
  `<circle cx="67.500" cy="92" r="1.900" fill="${INK}"/><circle cx="92.500" cy="92" r="1.900" fill="${INK}"/>`;

export function chestArt(kind: ChestKind): string {
  return `<svg class="chest-svg" viewBox="0 -4 160 142" aria-hidden="true">${kind === "weekly" ? WEEKLY : DAILY}</svg>`;
}
