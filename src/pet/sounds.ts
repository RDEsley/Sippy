/**
 * The pet's sound effects, made on the fly with the Web Audio API: no audio
 * files to ship, and every sound is a few oscillators and a bit of noise.
 * Everything is short and soft; the volume comes from the settings, and 0
 * turns it all off.
 */

export type Sound =
  | "pop"
  | "boing"
  | "splash"
  | "gulp"
  | "chime"
  | "sparkle"
  | "whoosh"
  | "thud"
  | "clack"
  | "rubble"
  | "zap"
  | "beam"
  | "gate"
  | "pierce"
  | "gather"
  | "greatBeam"
  | "haki"
  | "boom"
  | "bigBoom"
  | "levelUp"
  | "knock1"
  | "knock2"
  | "knock3"
  | "stamp"
  | "fanfare"
  | "click"
  | "chomp"
  | "spit"
  | "remind"
  | "rocket"
  | "firework"
  | "sigh"
  | "slurp"
  | "creak";

/** The quietest gap between two plays of the same sound, so a burst doesn't turn into a buzz. */
const MIN_GAP_MS: Partial<Record<Sound, number>> = {
  splash: 180,
  sparkle: 120,
  clack: 60,
  zap: 90,
  pop: 60,
  whoosh: 250,
  gate: 70,
  pierce: 55,
  rocket: 120,
  firework: 90,
};

/** A sound that had to wait for the audio to wake up is skipped after this long. */
const WAKE_MS = 300;

class Sounds {
  private context: AudioContext | null = null;
  private master: GainNode | null = null;
  private noise: AudioBuffer | null = null;
  private volume = 0.4;
  private readonly lastPlayed = new Map<Sound, number>();

  constructor() {
    // Browsers only allow audio after the user interacts; the first click on the pet unlocks it.
    const unlock = (): void => void this.ensure()?.resume();
    if (typeof window !== "undefined") window.addEventListener("pointerdown", unlock, { capture: true });
  }

  /** 0 to 100, from the settings. */
  setVolume(percent: number): void {
    this.volume = Math.max(0, Math.min(1, percent / 100));
    if (this.master) this.master.gain.value = this.volume * 0.5;
  }

  play(sound: Sound): void {
    if (this.volume <= 0) return;
    const now = performance.now();
    const gap = MIN_GAP_MS[sound] ?? 40;
    if (now - (this.lastPlayed.get(sound) ?? -Infinity) < gap) return;
    this.lastPlayed.set(sound, now);
    const ctx = this.ensure();
    if (!ctx) return;
    if (ctx.state === "running") {
      this.make(sound, ctx);
      return;
    }
    // The very first sound (and the first after a break) finds the audio
    // asleep: play it as soon as it wakes up, unless the moment has passed.
    ctx.resume().then(
      () => {
        if (performance.now() - now < WAKE_MS) this.make(sound, ctx);
      },
      () => {},
    );
  }

  private make(sound: Sound, ctx: AudioContext): void {
    try {
      RECIPES[sound](this, ctx.currentTime);
    } catch (error) {
      console.warn("Sound failed", sound, error);
    }
  }

  // --- Building blocks ---------------------------------------------------

  /** A tone sliding from one pitch to another. `swell`: how long it takes to get loud, in seconds. */
  tone(
    at: number,
    {
      from,
      to = from,
      ms,
      type = "sine",
      gain = 0.5,
      swell = 0.015,
    }: { from: number; to?: number; ms: number; type?: OscillatorType; gain?: number; swell?: number },
  ): void {
    const ctx = this.context!;
    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    const end = at + ms / 1000;
    osc.type = type;
    osc.frequency.setValueAtTime(from, at);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, to), end);
    env.gain.setValueAtTime(0.0001, at);
    env.gain.exponentialRampToValueAtTime(gain, at + Math.min(swell, ms / (swell > 0.1 ? 1100 : 4000)));
    env.gain.exponentialRampToValueAtTime(0.0001, end);
    osc.connect(env).connect(this.master!);
    osc.start(at);
    osc.stop(end + 0.02);
  }

  /** Filtered white noise: splashes, whooshes, rumbles. */
  hiss(
    at: number,
    {
      ms,
      from,
      to = from,
      q = 1,
      gain = 0.4,
      type = "bandpass",
      swell = 0.03,
    }: { ms: number; from: number; to?: number; q?: number; gain?: number; type?: BiquadFilterType; swell?: number },
  ): void {
    const ctx = this.context!;
    const source = ctx.createBufferSource();
    source.buffer = this.noise;
    source.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.Q.value = q;
    const end = at + ms / 1000;
    filter.frequency.setValueAtTime(from, at);
    filter.frequency.exponentialRampToValueAtTime(Math.max(20, to), end);
    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, at);
    env.gain.exponentialRampToValueAtTime(gain, at + Math.min(swell, ms / (swell > 0.1 ? 1100 : 3000)));
    env.gain.exponentialRampToValueAtTime(0.0001, end);
    source.connect(filter).connect(env).connect(this.master!);
    source.start(at, Math.random());
    source.stop(end + 0.02);
  }

  private ensure(): AudioContext | null {
    if (this.context) return this.context;
    try {
      const ctx = new AudioContext();
      const master = ctx.createGain();
      master.gain.value = this.volume * 0.5;
      // A gentle limiter, so stacked sounds never clip.
      const limiter = ctx.createDynamicsCompressor();
      limiter.threshold.value = -12;
      limiter.ratio.value = 8;
      master.connect(limiter).connect(ctx.destination);
      const noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
      const data = noise.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      this.context = ctx;
      this.master = master;
      this.noise = noise;
      return ctx;
    } catch {
      return null;
    }
  }
}

type Recipe = (s: Sounds, t: number) => void;

const notes = (s: Sounds, t: number, pitches: number[], stepMs: number, type: OscillatorType, gain: number): void =>
  pitches.forEach((pitch, i) => s.tone(t + (i * stepMs) / 1000, { from: pitch, ms: stepMs * 2.2, type, gain }));

const knock = (s: Sounds, t: number, level: number): void => {
  s.tone(t, { from: 130 + level * 40, to: 55, ms: 150, gain: 0.3 + level * 0.1 });
  s.tone(t + 0.02, { from: 392 * 2 ** (level / 4), ms: 130, type: "triangle", gain: 0.16 });
};

const RECIPES: Record<Sound, Recipe> = {
  pop: (s, t) => s.tone(t, { from: 520 + Math.random() * 200, to: 1200, ms: 70, gain: 0.35 }),
  boing: (s, t) => s.tone(t, { from: 180, to: 520, ms: 220, type: "triangle", gain: 0.4 }),
  click: (s, t) => s.tone(t, { from: 900, to: 700, ms: 45, type: "triangle", gain: 0.25 }),
  splash: (s, t) => {
    s.hiss(t, { ms: 320, from: 2400, to: 600, q: 0.8, gain: 0.35 });
    s.tone(t, { from: 700, to: 300, ms: 120, gain: 0.15 });
  },
  gulp: (s, t) => {
    s.tone(t, { from: 260, to: 120, ms: 140, gain: 0.45 });
    s.tone(t + 0.16, { from: 220, to: 110, ms: 140, gain: 0.4 });
  },
  chime: (s, t) => notes(s, t, [784, 988, 1319], 80, "sine", 0.28),
  sparkle: (s, t) => notes(s, t, [1568 + Math.random() * 300, 2093], 50, "sine", 0.12),
  whoosh: (s, t) => s.hiss(t, { ms: 380, from: 300, to: 2200, q: 1.2, gain: 0.25 }),
  thud: (s, t) => {
    s.tone(t, { from: 140, to: 50, ms: 180, gain: 0.55 });
    s.hiss(t, { ms: 120, from: 400, to: 120, type: "lowpass", gain: 0.3 });
  },
  clack: (s, t) => {
    const pitch = 620 + Math.random() * 260;
    s.tone(t, { from: pitch, to: pitch * 0.6, ms: 60, type: "triangle", gain: 0.4 });
    s.hiss(t, { ms: 45, from: 2600, to: 900, q: 1.5, gain: 0.25 });
  },
  /** A pile of stones landing all together: a dense, quick clatter over a low thump, gone in half a second. */
  rubble: (s, t) => {
    const land = t + 0.12;
    s.tone(land, { from: 120, to: 45, ms: 160, gain: 0.5 });
    s.hiss(land, { ms: 260, from: 1800, to: 300, q: 0.8, gain: 0.3 });
    for (let i = 0; i < 14; i++) {
      const at = land + Math.random() * Math.random() * 0.3; // Crowded at the start, a few stragglers.
      const pitch = 520 + Math.random() * 520;
      s.tone(at, { from: pitch, to: pitch * 0.6, ms: 40, type: "triangle", gain: 0.22 });
    }
  },
  zap: (s, t) => s.tone(t, { from: 1800, to: 300, ms: 140, type: "sawtooth", gain: 0.12 }),
  beam: (s, t) => {
    s.tone(t, { from: 220, to: 880, ms: 700, type: "sawtooth", gain: 0.12 });
    s.tone(t, { from: 440, to: 1760, ms: 700, gain: 0.18 });
    s.hiss(t, { ms: 800, from: 1200, to: 5000, q: 2, gain: 0.15 });
  },
  /** A circle of light opening: the air giving way, never a note (two notes sound like a notification). */
  gate: (s, t) => {
    const k = 0.85 + Math.random() * 0.3;
    s.hiss(t, { ms: 260, from: 420 * k, to: 2300 * k, q: 1.1, gain: 0.15, swell: 1.1 });
    s.tone(t, { from: 92 * k, to: 54, ms: 240, gain: 0.26 });
  },
  /** One of Lumi's piercing lights: a crack, a cold note falling away, and the air closing behind it. */
  pierce: (s, t) => {
    const k = 0.92 + Math.random() * 0.16;
    s.hiss(t, { ms: 55, from: 7600, to: 2600, q: 0.7, gain: 0.34 });
    s.tone(t, { from: 3300 * k, to: 720 * k, ms: 150, gain: 0.2 });
    s.tone(t, { from: 1650 * k, to: 190 * k, ms: 230, type: "triangle", gain: 0.2 });
    s.tone(t, { from: 170, to: 48, ms: 170, gain: 0.42 });
    s.hiss(t + 0.03, { ms: 420, from: 3600 * k, to: 500, q: 1.4, gain: 0.12 });
  },
  /** All the light in the room being drawn to one point, then nothing. */
  gather: (s, t) => {
    s.tone(t, { from: 70, to: 420, ms: 1450, type: "triangle", gain: 0.24, swell: 1.3 });
    s.tone(t, { from: 71.5, to: 428, ms: 1450, type: "triangle", gain: 0.24, swell: 1.3 });
    s.hiss(t, { ms: 1400, from: 300, to: 6500, q: 3, gain: 0.3, swell: 1.25 });
    s.tone(t, { from: 34, to: 62, ms: 1450, gain: 0.4, swell: 1.2 });
  },
  /** The great one: the blow, a long roar of light, and the sky ringing after it. */
  greatBeam: (s, t) => {
    s.hiss(t, { ms: 110, from: 8000, to: 1800, q: 0.6, gain: 0.5 });
    s.tone(t, { from: 150, to: 26, ms: 1900, gain: 0.85 });
    s.tone(t, { from: 2600, to: 300, ms: 420, gain: 0.2 });
    for (const pitch of [196, 197.6, 294])
      s.tone(t + 0.02, { from: pitch, to: pitch * 0.86, ms: 1700, type: "sawtooth", gain: 0.055 });
    s.hiss(t + 0.04, { ms: 1900, from: 2600, to: 700, q: 0.7, gain: 0.34 });
    s.hiss(t, { ms: 2300, from: 420, to: 60, type: "lowpass", gain: 0.6 });
    for (const [pitch, late] of [
      [1175, 1.1],
      [1760, 1.25],
      [2349, 1.45],
    ])
      s.tone(t + late, { from: pitch, ms: 1900, gain: 0.05 });
  },
  /** Xaks' will: one long, low rumble under everything. No notes, and no second blow. */
  haki: (s, t) => {
    s.tone(t, { from: 58, to: 27, ms: 5200, gain: 0.42 });
    s.hiss(t, { ms: 5600, from: 260, to: 50, type: "lowpass", gain: 0.36 });
  },
  boom: (s, t) => {
    s.tone(t, { from: 120, to: 40, ms: 500, gain: 0.6 });
    s.hiss(t, { ms: 600, from: 900, to: 80, type: "lowpass", gain: 0.5 });
  },
  bigBoom: (s, t) => {
    s.tone(t, { from: 90, to: 28, ms: 2600, gain: 0.8 });
    s.tone(t, { from: 60, to: 25, ms: 3000, type: "triangle", gain: 0.6 });
    s.hiss(t, { ms: 3400, from: 1600, to: 60, type: "lowpass", q: 0.7, gain: 0.7 });
    s.hiss(t + 0.15, { ms: 2200, from: 400, to: 80, type: "lowpass", gain: 0.4 });
  },
  /** Something inside knocking to get out, higher and louder each time. */
  knock1: (s, t) => knock(s, t, 1),
  knock2: (s, t) => knock(s, t, 2),
  knock3: (s, t) => knock(s, t, 3),
  /** A rubber stamp coming down hard. */
  stamp: (s, t) => {
    s.tone(t, { from: 180, to: 48, ms: 240, gain: 0.6 });
    s.hiss(t, { ms: 90, from: 3200, to: 500, q: 1, gain: 0.35 });
    notes(s, t + 0.08, [1319, 1760], 70, "triangle", 0.14);
  },
  levelUp: (s, t) => notes(s, t, [523, 659, 784, 1047], 90, "triangle", 0.3),
  fanfare: (s, t) => {
    notes(s, t, [523, 523, 523, 659, 784], 120, "square", 0.08);
    notes(s, t + 0.75, [1047], 500, "triangle", 0.3);
    notes(s, t, [262, 330, 392], 260, "triangle", 0.15);
  },
  /** A long wet tongue on its way out. */
  slurp: (s, t) => {
    s.hiss(t, { ms: 300, from: 500, to: 2600, q: 4, gain: 0.3 });
    s.tone(t, { from: 160, to: 520, ms: 280, type: "triangle", gain: 0.16 });
  },
  /** An old hinge, in little catches. */
  creak: (s, t) => {
    for (let i = 0; i < 9; i++) {
      const pitch = 190 + i * 16 + Math.random() * 30;
      s.tone(t + i * 0.085, { from: pitch, to: pitch * 1.2, ms: 60, type: "sawtooth", gain: 0.045 });
    }
  },
  chomp: (s, t) => {
    s.hiss(t, { ms: 90, from: 900, to: 300, q: 2, gain: 0.4 });
    s.tone(t + 0.05, { from: 200, to: 90, ms: 160, gain: 0.45 });
  },
  spit: (s, t) => {
    s.hiss(t, { ms: 160, from: 3000, to: 1200, q: 1, gain: 0.3 });
    s.tone(t, { from: 400, to: 900, ms: 90, gain: 0.2 });
  },
  sigh: (s, t) => s.tone(t, { from: 520, to: 260, ms: 420, type: "sine", gain: 0.22 }),
  remind: (s, t) => notes(s, t, [988, 784], 140, "sine", 0.3),
  /** A rocket whistling up. */
  rocket: (s, t) => {
    s.tone(t, { from: 500 + Math.random() * 200, to: 1900, ms: 520, gain: 0.07 });
    s.hiss(t, { ms: 420, from: 1200, to: 4200, q: 1.5, gain: 0.07 });
  },
  /** A distant burst, then its crackle. */
  firework: (s, t) => {
    s.tone(t, { from: 130 + Math.random() * 40, to: 42, ms: 320, gain: 0.4 });
    s.hiss(t, { ms: 380, from: 1400, to: 160, type: "lowpass", gain: 0.3 });
    for (let i = 0; i < 7; i++) {
      const at = t + 0.18 + Math.random() * 0.5;
      s.hiss(at, { ms: 30, from: 5200, to: 3000, q: 2, gain: 0.08 });
    }
  },
};

/** The one set of sounds, shared by the pet and its effects. */
export const sounds = new Sounds();
