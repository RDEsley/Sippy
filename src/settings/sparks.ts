/** Little particles over a scene: sparks, stars and paper. It only draws while there's something flying. */
interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  gravity: number;
  drag: number;
  age: number;
  life: number;
  size: number;
  turn: number;
  spin: number;
  color: string;
  shape: "dot" | "star" | "paper";
}

const between = (low: number, high: number): number => low + Math.random() * (high - low);
const oneOf = <T>(list: readonly T[]): T => list[Math.floor(Math.random() * list.length)];

export class Sparks {
  private particles: Particle[] = [];
  private frame = 0;
  private last = 0;

  constructor(private readonly canvas: HTMLCanvasElement) {}

  /** Out of a point, in every direction. */
  burst(x: number, y: number, colors: readonly string[], count: number, power: number): void {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = power * between(0.25, 1);
      this.add({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        gravity: 260,
        drag: 2.4,
        life: between(0.6, 1.3),
        size: between(3, 8),
        color: oneOf(colors),
        shape: i % 3 === 0 ? "star" : "dot",
      });
    }
  }

  /** From all around into a point, like it's being charged. */
  gather(x: number, y: number, color: string, count: number, seconds: number): void {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const distance = between(120, 300);
      const life = seconds * between(0.5, 1);
      this.add({
        x: x + Math.cos(angle) * distance,
        y: y + Math.sin(angle) * distance,
        vx: (-Math.cos(angle) * distance) / life,
        vy: (-Math.sin(angle) * distance) / life,
        gravity: 0,
        drag: 0,
        life,
        size: between(2, 5),
        color,
        shape: "dot",
      });
    }
  }

  /** Paper falling from the top. */
  rain(colors: readonly string[], count: number): void {
    for (let i = 0; i < count; i++) {
      this.add({
        x: between(0, this.canvas.clientWidth),
        y: between(-220, -10),
        vx: between(-50, 50),
        vy: between(140, 280),
        gravity: 60,
        drag: 0.2,
        life: between(2.2, 3.6),
        size: between(6, 11),
        color: oneOf(colors),
        shape: "paper",
      });
    }
  }

  stop(): void {
    cancelAnimationFrame(this.frame);
    this.frame = 0;
    this.particles = [];
  }

  private add(particle: Omit<Particle, "age" | "turn" | "spin">): void {
    this.particles.push({ ...particle, age: 0, turn: Math.random() * 6, spin: between(-7, 7) });
    if (this.frame) return;
    this.last = performance.now();
    this.frame = requestAnimationFrame(this.draw);
  }

  private readonly draw = (now: number): void => {
    const seconds = Math.min(0.05, Math.max(0, now - this.last) / 1000);
    this.last = now;
    const { canvas } = this;
    const ratio = window.devicePixelRatio || 1;
    const [width, height] = [canvas.clientWidth, canvas.clientHeight];
    if (canvas.width !== Math.round(width * ratio)) canvas.width = Math.round(width * ratio);
    if (canvas.height !== Math.round(height * ratio)) canvas.height = Math.round(height * ratio);
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.clearRect(0, 0, width, height);
    this.particles = this.particles.filter((p) => (p.age += seconds) < p.life);
    for (const p of this.particles) {
      const slow = Math.exp(-p.drag * seconds);
      p.vx *= slow;
      p.vy = p.vy * slow + p.gravity * seconds;
      p.x += p.vx * seconds;
      p.y += p.vy * seconds;
      p.turn += p.spin * seconds;
      const left = 1 - p.age / p.life;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.turn);
      ctx.globalAlpha = Math.min(1, left * 2.5);
      ctx.fillStyle = p.color;
      if (p.shape === "paper") {
        ctx.scale(1, Math.cos(p.turn * 1.7));
        ctx.fillRect(-p.size / 2, -p.size * 0.7, p.size, p.size * 1.4);
      } else {
        const size = p.size * (0.4 + left * 0.6);
        ctx.beginPath();
        if (p.shape === "dot") ctx.arc(0, 0, size / 2, 0, Math.PI * 2);
        else {
          for (let i = 0; i < 8; i++) {
            const reach = i % 2 ? size * 0.35 : size * 1.3;
            ctx.lineTo(Math.cos((i * Math.PI) / 4) * reach, Math.sin((i * Math.PI) / 4) * reach);
          }
        }
        ctx.fill();
      }
      ctx.restore();
    }
    this.frame = this.particles.length > 0 ? requestAnimationFrame(this.draw) : 0;
  };
}
