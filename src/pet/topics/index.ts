/**
 * The lines of each topic, in the order the pet says them (see cycle.ts).
 * New ones go at the top of their list, so they're heard first; the English is
 * what's saved when a line is muted, so changing it brings the line back.
 */
import { animals } from "./animals";
import { deep } from "./deep";
import { faith } from "./faith";
import { history } from "./history";
import { humanities } from "./humanities";
import { inspiration } from "./inspiration";
import { life } from "./life";
import type { Line } from "./line";
import { math } from "./math";
import { relationships } from "./relationships";
import { science } from "./science";
import { world } from "./world";

export type { Line };

export const TOPIC_LINES: Record<string, readonly Line[]> = {
  animals,
  world,
  life,
  inspiration,
  deep,
  relationships,
  faith,
  math,
  science,
  humanities,
  history,
};
