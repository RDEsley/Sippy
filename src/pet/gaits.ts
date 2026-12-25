/**
 * How each pet gets around. None of them has the same legs (most have none),
 * so each one moves its own way: a frog leaps, a slime crawls like an
 * inchworm, an elf glides without touching the floor.
 */

/** The body at one moment of a stride, in the pet's own units. */
export interface Stride {
  /** Height of the feet above the floor. */
  lift: number;
  lean: number;
  scaleX: number;
  scaleY: number;
  /** How fast it advances right now; averages about 1 over a cycle. */
  pace: number;
}

interface Gait {
  /** One full stride, in ms. */
  cycleMs: number;
  /** `t` goes from 0 to 1 over the cycle; `direction` is -1 or 1. */
  at(t: number, direction: number): Stride;
}

const TAU = Math.PI * 2;
const STILL: Stride = { lift: 0, lean: 0, scaleX: 1, scaleY: 1, pace: 1 };

/**
 * Jumping along: gathers on the floor for `rest` of the cycle, then flies
 * the remainder, moving only while in the air.
 */
const hops = (cycleMs: number, rest: number, height: number, squash: number, tilt: number): Gait => ({
  cycleMs,
  at: (t, direction) => {
    if (t < rest) {
      const press = Math.sin((t / rest) * Math.PI) * squash;
      return { lift: 0, lean: 0, scaleX: 1 + press * 0.8, scaleY: 1 - press, pace: 0 };
    }
    const air = (t - rest) / (1 - rest);
    const rise = Math.sin(air * Math.PI);
    return {
      lift: rise * height,
      // Nose up on the way up, down on the way down, flat at both ends.
      lean: -direction * Math.sin(air * TAU) * tilt,
      scaleX: 1 - rise * squash * 0.35,
      scaleY: 1 + rise * squash * 0.5,
      pace: 1 / (1 - rest),
    };
  },
});

/** Rocking from one foot to the other. */
const waddle = (cycleMs: number, tilt: number, lift: number): Gait => ({
  cycleMs,
  at: (t) => ({
    ...STILL,
    lift: Math.abs(Math.sin(t * TAU)) * lift,
    lean: Math.sin(t * TAU) * tilt,
  }),
});

export const GAITS: Record<string, Gait> = {
  droplet: hops(520, 0.34, 13, 0.16, 0.12),
  mochi: hops(700, 0.42, 11, 0.24, 0.05),
  frog: hops(980, 0.5, 38, 0.24, 0.22),
  penguin: waddle(560, 0.17, 2.5),
  // Never touches the ground: leans into the wind and bobs.
  cloud: {
    cycleMs: 1600,
    at: (t, direction) => ({
      lift: 9 + Math.sin(t * TAU) * 4,
      lean: direction * 0.07,
      scaleX: 1.04 + Math.sin(t * TAU) * 0.02,
      scaleY: 0.97 - Math.sin(t * TAU) * 0.02,
      pace: 1,
    }),
  },
  elf: {
    cycleMs: 2000,
    at: (t, direction) => ({ ...STILL, lift: 7 + Math.sin(t * TAU) * 2.5, lean: direction * 0.06 }),
  },
  // A proud march: a sharp step, then a beat with her chin up.
  mage: {
    cycleMs: 600,
    at: (t, direction) => ({
      ...STILL,
      lift: Math.pow(Math.abs(Math.sin(t * TAU)), 0.7) * 6,
      lean: direction * 0.04 + Math.sin(t * TAU) * 0.05,
    }),
  },
  // Gloop on two legs: up as one leg passes the other, down as they part (personBody.ts moves them).
  person: {
    cycleMs: 760,
    at: (t, direction) => ({
      ...STILL,
      lift: (1 - Math.cos(t * TAU * 2)) * 1.1,
      lean: direction * 0.045 + Math.sin(t * TAU) * 0.022,
      pace: 1 - Math.cos(t * TAU * 2) * 0.14,
    }),
  },
  // The legs do the walking (spiderBody.ts); the body just rides along on top.
  spider: {
    cycleMs: 640,
    at: (t, direction) => ({
      ...STILL,
      lift: 1.6 + Math.sin(t * TAU * 2) * 1.6,
      lean: direction * 0.035 + Math.sin(t * TAU) * 0.018,
      pace: 1 + Math.sin(t * TAU * 2) * 0.12,
    }),
  },
  // A light trot; the paws do the walking (foxBody.ts).
  fox: {
    cycleMs: 460,
    at: (t, direction) => ({
      ...STILL,
      lift: 1 + Math.sin(t * TAU * 2),
      lean: direction * 0.02,
      pace: 1 + Math.sin(t * TAU * 2) * 0.1,
    }),
  },
  // Small, eager steps, with a sway of the antlers.
  reindeer: {
    cycleMs: 520,
    at: (t, direction) => ({
      ...STILL,
      lift: Math.abs(Math.sin(t * TAU)) * 3,
      lean: direction * 0.03 + Math.sin(t * TAU) * 0.055,
    }),
  },
  // Seen from the side, heel to toe: the legs do it all (knightBody.ts).
  knight: { cycleMs: 640, at: () => ({ ...STILL }) },
  // From the side, arms first, dragging a leg (zombieBody.ts).
  zombie: { cycleMs: 900, at: () => ({ ...STILL }) },
  // From the side too: a captain is never late, so he never hurries (xaksStroll.ts).
  pirate: { cycleMs: 760, at: () => ({ ...STILL }) },
  // Too round for his own legs: he tips from one foot to the other (burgBody.ts lifts them).
  guardian: waddle(680, 0.15, 1.5),
  // Short plush legs in a hurry (bunnyBody.ts), with a bounce in every step.
  bunny: {
    cycleMs: 440,
    at: (t, direction) => ({
      ...STILL,
      lift: Math.abs(Math.sin(t * TAU)) * 2.5,
      lean: direction * 0.04 + Math.sin(t * TAU) * 0.035,
    }),
  },
  // Stretches out, then pulls its back end in.
  slime: {
    cycleMs: 900,
    at: (t, direction) => {
      const stretch = Math.sin(t * TAU);
      return {
        lift: 0,
        lean: direction * 0.03 * stretch,
        scaleX: 1.04 + stretch * 0.16,
        scaleY: 0.97 - stretch * 0.13,
        pace: 1 + Math.cos(t * TAU) * 0.75,
      };
    },
  },
  // Swims through the air: a push that lifts it and throws it forward, then a long, lazy drift.
  ghost: {
    cycleMs: 1700,
    at: (t, direction) => {
      const push = Math.max(0, Math.sin(t * TAU));
      return {
        lift: 9 - Math.cos(t * TAU) * 8,
        lean: direction * (0.09 + push * 0.13),
        scaleX: 1 - push * 0.03,
        scaleY: 1 + push * 0.04,
        pace: 1 + Math.sin(t * TAU) * 0.6,
      };
    },
  },
};

/** The stride of pet `id`, `clockMs` after it started moving. */
export function strideAt(id: string, clockMs: number, direction: number): Stride {
  const gait = GAITS[id];
  return gait ? gait.at((clockMs % gait.cycleMs) / gait.cycleMs, direction) : STILL;
}

/** Where pet `id` is in its stride, from 0 to 1. */
export function strideStep(id: string, clockMs: number): number {
  const gait = GAITS[id];
  return gait ? (clockMs % gait.cycleMs) / gait.cycleMs : 0;
}

/** Whether a stride ends between two moments of the same walk. */
export function landsBetween(id: string, beforeMs: number, nowMs: number): boolean {
  const gait = GAITS[id];
  return !!gait && Math.floor(nowMs / gait.cycleMs) > Math.floor(beforeMs / gait.cycleMs);
}
