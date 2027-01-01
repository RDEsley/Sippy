/**
 * Keeps the overlay light on slow computers. It watches how long frames
 * really take, and when the computer can't keep up it eases off one step at a
 * time. When things have been smooth for a while it tries the step above
 * again, waiting longer each time that turns out to be too much.
 */
export type Ease = 0 | 1 | 2;

/** Few cores: start at 30 frames per second rather than struggle first. */
const FEW_CORES = 4;
/** A frame this much later than it should be is a late one (a 75 Hz screen drawn at 60 has some at 1.6). */
const LATE = 1.7;
/** Longer gaps are the computer sleeping or the window hidden, not slowness. */
const GAP_MS = 1500;
/** How long it watches before judging, and the share of time spent on late frames that is too much. */
const WINDOW_MS = 3000;
const TOO_LATE = 0.4;
/** Smooth for this long: worth trying the step above. */
const RETRY_MS = 60_000;
const LONGEST_RETRY_MS = 30 * 60_000;

/** However slow a frame was, things move by this many frames per second at least: 100 ms at most. */
const SLOWEST_FPS = 10;

/**
 * Asks for `fps`. Going under 10 takes the ticker's `minFPS` down with it, and
 * Pixi never brings it back: one slow frame would then count as up to 250 ms.
 * In this order, because a `minFPS` above `maxFPS` raises that one instead.
 */
export function setFrameRate(ticker: { maxFPS: number; minFPS: number }, fps: number): void {
  if (ticker.maxFPS === fps) return;
  ticker.maxFPS = fps;
  ticker.minFPS = Math.min(SLOWEST_FPS, fps);
}

export class Pace {
  private readonly lightest: Ease;
  private step: Ease;
  private watchedMs = 0;
  private lateMs = 0;
  private smoothMs = 0;
  private retryMs = RETRY_MS;

  constructor(cores: number) {
    this.lightest = cores > 0 && cores <= FEW_CORES ? 1 : 0;
    this.step = this.lightest;
  }

  /** 0: everything on. 1: half the frames. 2: fewer pixels too. */
  get ease(): Ease {
    return this.step;
  }

  /** One frame went by, `elapsedMs` after the last, when `fps` were asked for. */
  frame(elapsedMs: number, fps: number): void {
    // The slow rates (asleep, away) say nothing about what the computer can do.
    if (elapsedMs > GAP_MS || fps < 24) return;
    this.watchedMs += elapsedMs;
    if (elapsedMs > (1000 / fps) * LATE) this.lateMs += elapsedMs;
    if (this.watchedMs < WINDOW_MS) return;

    const struggling = this.lateMs / this.watchedMs > TOO_LATE;
    this.smoothMs = struggling ? 0 : this.smoothMs + this.watchedMs;
    this.watchedMs = 0;
    this.lateMs = 0;
    if (struggling && this.step < 2) {
      this.step = (this.step + 1) as Ease;
      this.retryMs = Math.min(this.retryMs * 2, LONGEST_RETRY_MS);
    } else if (this.step > this.lightest && this.smoothMs >= this.retryMs) {
      this.step = (this.step - 1) as Ease;
      this.smoothMs = 0;
    }
  }

  /** The frames to draw per second, out of the ones the moment asks for. */
  fps(wanted: number): number {
    if (this.step === 0) return wanted;
    return wanted > 30 ? 30 : wanted === 30 ? 24 : wanted;
  }

  /** How many pixels to draw for each CSS pixel. */
  resolution(screen: number): number {
    if (this.step < 2) return screen;
    return screen > 1 ? 1 : screen * 0.75;
  }
}
