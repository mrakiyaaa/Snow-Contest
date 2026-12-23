import { GIANT_RADIUS, LANES, TARGET_HEIGHT, WINDUP_SECONDS, WORLD_HEIGHT } from "../game/config";
import type { GameEvent } from "../game/types";
import { incomingAt, type World } from "../game/world";
import { drawCharacter, poseOf } from "./characters";
import { Effects } from "./effects";
import { C } from "./palette";
import { drawBackdrop, drawBank } from "./scenery";

export interface Aim {
  x: number;
  y: number;
  /** Mouse and keyboard players see a crosshair. Touch players don't need one. */
  visible: boolean;
}

interface Flake { x: number; y: number; r: number; v: number; phase: number }

export class Renderer {
  worldWidth = 1000;
  /** CSS pixels per world unit. */
  scale = 1;
  private g: CanvasRenderingContext2D;
  private layers: HTMLCanvasElement[] = [];
  private pixelScale = 1;
  private effects: Effects;
  private time = 0;
  private swing = 1;
  private flakes: Flake[] = Array.from({ length: 46 }, () => ({
    x: Math.random(), y: Math.random() * WORLD_HEIGHT, r: 2 + Math.random() * 3.5, v: 40 + Math.random() * 60, phase: Math.random() * 6,
  }));

  constructor(private canvas: HTMLCanvasElement, private calm: boolean) {
    this.g = canvas.getContext("2d", { alpha: false })!;
    this.effects = new Effects(calm);
    this.resize();
  }

  setCalm(calm: boolean): void {
    this.calm = calm;
    this.effects.setCalm(calm);
  }

  resize(): void {
    const w = Math.max(1, this.canvas.clientWidth);
    const h = Math.max(1, this.canvas.clientHeight);
    const ratio = Math.min(2, window.devicePixelRatio || 1);
    this.scale = h / WORLD_HEIGHT;
    this.worldWidth = w / this.scale;
    this.pixelScale = this.scale * ratio;
    this.canvas.width = Math.round(w * ratio);
    this.canvas.height = Math.round(h * ratio);
    // The hill never moves, so each depth is painted once and reused every frame.
    const painters = [drawBackdrop, ...LANES.map((_, lane) => (g: CanvasRenderingContext2D, width: number) => drawBank(g, width, lane))];
    this.layers = painters.map((paint, i) => {
      const layer = this.layers[i] ?? document.createElement("canvas");
      layer.width = this.canvas.width;
      layer.height = this.canvas.height;
      const g = layer.getContext("2d")!;
      g.scale(this.pixelScale, this.pixelScale);
      paint(g, this.worldWidth);
      return layer;
    });
  }

  toWorld(clientX: number, clientY: number): { x: number; y: number } {
    const box = this.canvas.getBoundingClientRect();
    return { x: (clientX - box.left) / this.scale, y: (clientY - box.top) / this.scale };
  }

  handle(events: readonly GameEvent[]): void {
    for (const e of events) {
      if (e.type === "throw") this.swing = 0;
      this.effects.handle(e);
    }
  }

  /** `dt` is zero while paused, which freezes every animation in place. */
  draw(world: World, aim: Aim, dt: number): void {
    this.time += dt;
    this.swing = Math.min(1, this.swing + dt * 5);
    this.effects.update(dt);

    const g = this.g;
    const width = this.worldWidth;
    const shake = this.calm ? 0 : this.effects.shake;
    const sx = Math.sin(this.time * 71) * shake;
    const sy = Math.cos(this.time * 59) * shake;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.drawImage(this.layers[0]!, 0, 0);
    this.useWorld(g, sx, sy);

    LANES.forEach((lane, i) => {
      for (const t of world.targets) {
        if (t.lane !== i) continue;
        g.save();
        g.translate(t.x, lane.y + (1 - t.rise) * (TARGET_HEIGHT + 50) * lane.scale);
        g.scale(lane.scale, lane.scale);
        drawCharacter(g, poseOf(t, this.time, WINDUP_SECONDS));
        g.restore();
      }
      g.setTransform(1, 0, 0, 1, sx * this.pixelScale, sy * this.pixelScale);
      g.drawImage(this.layers[i + 1]!, 0, 0);
      this.useWorld(g, sx, sy);
    });

    this.drawFlakes(g, width, dt * (world.power === "slow" ? 0.35 : 1));
    this.effects.drawWorld(g);
    for (const b of world.incoming) {
      const at = incomingAt(b);
      this.snowball(g, at.x, at.y, at.radius, b.t * 9);
      g.strokeStyle = C.red;
      g.lineWidth = 5;
      g.beginPath();
      g.arc(at.x, at.y, at.radius + 9, 0, Math.PI * 2);
      g.stroke();
    }
    for (const b of world.balls) {
      const p = Math.min(1, b.t / b.duration);
      const start = b.radius === GIANT_RADIUS ? 120 : 46;
      this.snowball(
        g,
        b.x0 + (b.tx - b.x0) * p,
        b.y0 + (b.ty - b.y0) * p - Math.sin(p * Math.PI) * 60,
        start + (b.radius * 0.8 - start) * p,
        p * 7,
      );
    }
    this.drawPlayer(g, width, world);
    if (aim.visible && world.mode === "round" && !world.over) this.drawAim(g, aim, world);
    this.effects.drawOverlay(g, width);
  }

  private useWorld(g: CanvasRenderingContext2D, sx: number, sy: number): void {
    const s = this.pixelScale;
    g.setTransform(s, 0, 0, s, sx * s, sy * s);
  }

  private snowball(g: CanvasRenderingContext2D, x: number, y: number, r: number, turn: number): void {
    g.fillStyle = C.snow;
    g.strokeStyle = C.snowDeep;
    g.lineWidth = Math.max(2, r * 0.09);
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fill();
    g.stroke();
    g.fillStyle = C.snowShade;
    for (const [a, d, s] of [[0, 0.5, 0.2], [2.2, 0.55, 0.15], [4.1, 0.4, 0.24]] as const) {
      g.beginPath();
      g.arc(x + Math.cos(a + turn) * d * r, y + Math.sin(a + turn) * d * r, s * r, 0, Math.PI * 2);
      g.fill();
    }
  }

  private drawFlakes(g: CanvasRenderingContext2D, width: number, dt: number): void {
    g.fillStyle = "rgba(255,255,255,.85)";
    for (const f of this.flakes) {
      if (!this.calm) f.y += f.v * dt;
      if (f.y > WORLD_HEIGHT) {
        f.y = -10;
        f.x = Math.random();
      }
      g.beginPath();
      g.arc(f.x * width + Math.sin(f.y / 60 + f.phase) * 14, f.y, f.r, 0, Math.PI * 2);
      g.fill();
    }
  }

  /** Your own side: a wall of snow, spare snowballs and two mittens. */
  private drawPlayer(g: CanvasRenderingContext2D, width: number, world: World): void {
    const mid = width / 2;
    g.fillStyle = C.snowDeep;
    g.beginPath();
    g.moveTo(-30, 1040);
    g.lineTo(-30, 922);
    g.quadraticCurveTo(mid * 0.5, 890, mid, 925);
    g.quadraticCurveTo(mid * 1.5, 955, width + 30, 912);
    g.lineTo(width + 30, 1040);
    g.fill();
    g.fillStyle = "#f4f9ff";
    g.beginPath();
    g.moveTo(-30, 1040);
    g.lineTo(-30, 938);
    g.quadraticCurveTo(mid * 0.5, 906, mid, 941);
    g.quadraticCurveTo(mid * 1.5, 971, width + 30, 928);
    g.lineTo(width + 30, 1040);
    g.fill();
    if (world.mode !== "round") return;

    for (const [x, y] of [[-205, 958], [-150, 962], [-178, 918]] as const) this.snowball(g, mid + x, y, 28, x);

    const reach = Math.sin(this.swing * Math.PI);
    const ready = world.frozen > 0 ? 0 : 1;
    this.mitten(g, mid - 78, 975, -0.25, 1);
    if (this.swing > 0.6 && ready) this.snowball(g, mid + 70, 896, world.power === "giant" ? 58 : 36, 1);
    this.mitten(g, mid + 82, 962 - reach * 78, 0.2 - reach * 0.5, -1);
  }

  private mitten(g: CanvasRenderingContext2D, x: number, y: number, turn: number, side: number): void {
    g.save();
    g.translate(x, y);
    g.rotate(turn);
    g.scale(side, 1);
    g.fillStyle = C.redDark;
    g.beginPath();
    g.ellipse(36, -6, 17, 29, 0.55, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = C.red;
    g.beginPath();
    g.roundRect(-36, -50, 70, 96, 34);
    g.fill();
    g.fillStyle = C.snow;
    g.beginPath();
    g.roundRect(-40, 24, 78, 30, 13);
    g.fill();
    g.restore();
  }

  private drawAim(g: CanvasRenderingContext2D, aim: Aim, world: World): void {
    const r = world.power === "giant" ? GIANT_RADIUS : 27;
    g.lineCap = "round";
    g.globalAlpha = world.frozen > 0 ? 0.35 : 1;
    for (const [color, w] of [[C.ink, 11], [C.snow, 5]] as const) {
      g.strokeStyle = color;
      g.lineWidth = w;
      g.beginPath();
      g.arc(aim.x, aim.y, r, 0, Math.PI * 2);
      for (const a of [0, 1, 2, 3].map((i) => (i * Math.PI) / 2)) {
        g.moveTo(aim.x + Math.cos(a) * (r - 7), aim.y + Math.sin(a) * (r - 7));
        g.lineTo(aim.x + Math.cos(a) * (r + 13), aim.y + Math.sin(a) * (r + 13));
      }
      g.stroke();
    }
    g.fillStyle = C.red;
    g.beginPath();
    g.arc(aim.x, aim.y, 5, 0, Math.PI * 2);
    g.fill();
    g.globalAlpha = 1;
  }
}
