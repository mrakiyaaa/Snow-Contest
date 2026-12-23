import type { GameEvent } from "../game/types";
import { C, POWER_COLOR, POWER_NAME } from "./palette";

type Ctx = CanvasRenderingContext2D;

interface Bit { x: number; y: number; vx: number; vy: number; r: number; life: number; age: number; color: string }
interface Label { x: number; y: number; text: string; color: string; size: number; age: number; life: number }
interface Ring { x: number; y: number; r: number; age: number }
interface Splat { x: number; y: number; r: number; age: number; blobs: [number, number, number][] }

const MAX_BITS = 260;

export class Effects {
  shake = 0;
  private bits: Bit[] = [];
  private labels: Label[] = [];
  private rings: Ring[] = [];
  private splats: Splat[] = [];

  constructor(private calm: boolean) {}

  setCalm(calm: boolean): void {
    this.calm = calm;
  }

  handle(e: GameEvent): void {
    switch (e.type) {
      case "hit":
        this.burst(e.x, e.y, e.giant ? 34 : 20, e.giant ? 520 : 400);
        this.ring(e.x, e.y, e.giant ? 150 : 72);
        this.label(e.x, e.y - 70, `+${e.points}`, C.snow, 40 + e.multiplier * 5);
        this.shake = Math.max(this.shake, e.giant ? 12 : 4);
        break;
      case "crack":
        this.burst(e.x, e.y, 12, 320);
        this.label(e.x, e.y - 70, `+${e.points}`, C.snow, 34);
        break;
      case "cocoa":
        this.burst(e.x, e.y, 14, 300);
        this.burst(e.x, e.y, 14, 340, "#8a5236");
        this.label(e.x, e.y - 70, e.points ? `${e.points}`.replace("-", "\u2212") : "Not her!", C.gold, 48);
        this.shake = Math.max(this.shake, 8);
        break;
      case "power":
        this.label(e.x, e.y - 125, POWER_NAME[e.power], C.gold, 42, 1.4);
        this.burst(e.x, e.y, 18, 460, POWER_COLOR[e.power]);
        break;
      case "block":
        this.burst(e.x, e.y, 26, 460);
        this.ring(e.x, e.y, 90);
        this.label(e.x, e.y - 50, `Blocked +${e.points}`, C.snow, 38);
        break;
      case "land":
        this.burst(e.x, e.y, e.giant ? 26 : 9, e.giant ? 420 : 230);
        break;
      case "splat":
        this.splats.push({
          x: e.x,
          y: 560,
          r: 190,
          age: 0,
          blobs: Array.from({ length: 11 }, (_, i) => {
            const a = (i / 11) * Math.PI * 2 + Math.random() * 0.4;
            const d = 0.75 + Math.random() * 0.5;
            return [Math.cos(a) * d, Math.sin(a) * d, 0.18 + Math.random() * 0.26];
          }),
        });
        this.shake = Math.max(this.shake, 18);
        break;
    }
  }

  update(dt: number): void {
    this.shake = Math.max(0, this.shake - dt * 45);
    for (const b of this.bits) {
      b.age += dt;
      b.vy += 1100 * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
    }
    for (const list of [this.labels, this.rings, this.splats]) for (const item of list) item.age += dt;
    this.bits = this.bits.filter((b) => b.age < b.life);
    this.labels = this.labels.filter((l) => l.age < l.life);
    this.rings = this.rings.filter((r) => r.age < 0.28);
    this.splats = this.splats.filter((s) => s.age < 1.7);
  }

  drawWorld(g: Ctx): void {
    for (const r of this.rings) {
      const p = r.age / 0.28;
      g.globalAlpha = 1 - p;
      g.strokeStyle = C.snow;
      g.lineWidth = 12 * (1 - p) + 1;
      g.beginPath();
      g.arc(r.x, r.y, r.r * (0.35 + p * 0.65), 0, Math.PI * 2);
      g.stroke();
    }
    for (const b of this.bits) {
      g.globalAlpha = Math.min(1, (1 - b.age / b.life) * 2);
      g.fillStyle = b.color;
      g.beginPath();
      g.arc(b.x, b.y, b.r, 0, Math.PI * 2);
      g.fill();
    }
    g.globalAlpha = 1;
  }

  drawOverlay(g: Ctx, width: number): void {
    for (const s of this.splats) {
      const drip = Math.max(0, s.age - 0.35) * 90;
      g.globalAlpha = Math.min(1, (1.7 - s.age) / 0.6) * 0.95;
      const pop = Math.min(1, s.age / 0.07);
      for (const [color, dy] of [[C.snowShade, 12], [C.snow, 0]] as const) {
        g.fillStyle = color;
        g.beginPath();
        g.arc(s.x, s.y + drip + dy, s.r * 0.8 * pop, 0, Math.PI * 2);
        g.fill();
        for (const [x, y, r] of s.blobs) {
          g.beginPath();
          g.arc(s.x + x * s.r * pop, s.y + y * s.r * pop + drip * (1 + r) + dy, r * s.r * pop, 0, Math.PI * 2);
          g.fill();
        }
      }
    }
    g.globalAlpha = 1;
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.lineJoin = "round";
    for (const l of this.labels) {
      const p = l.age / l.life;
      const pop = this.calm ? 1 : Math.min(1, 0.5 + l.age * 6);
      g.globalAlpha = Math.min(1, (1 - p) * 3);
      g.font = `900 ${l.size * pop}px "Fira Sans", sans-serif`;
      const half = g.measureText(l.text).width / 2 + 12;
      const x = Math.min(width - half, Math.max(half, l.x));
      const y = l.y - (this.calm ? 0 : p * 55);
      g.lineWidth = l.size * 0.26;
      g.strokeStyle = C.ink;
      g.strokeText(l.text, x, y);
      g.fillStyle = l.color;
      g.fillText(l.text, x, y);
    }
    g.globalAlpha = 1;
  }

  private burst(x: number, y: number, count: number, speed: number, color: string = C.snow): void {
    const n = this.calm ? Math.ceil(count / 3) : count;
    for (let i = 0; i < n && this.bits.length < MAX_BITS; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = speed * (0.3 + Math.random() * 0.7);
      this.bits.push({
        x, y,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v - speed * 0.45,
        r: 3 + Math.random() * 8,
        life: 0.35 + Math.random() * 0.4,
        age: 0,
        color: color === C.snow && i % 4 === 0 ? C.snowShade : color,
      });
    }
  }

  private ring(x: number, y: number, r: number): void {
    if (!this.calm) this.rings.push({ x, y, r, age: 0 });
  }

  private label(x: number, y: number, text: string, color: string, size: number, life = 0.8): void {
    this.labels.push({ x, y, text, color, size, age: 0, life });
  }
}
