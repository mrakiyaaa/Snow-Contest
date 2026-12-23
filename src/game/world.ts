import {
  BALL_RADIUS, COCOA_PENALTY, COUNTDOWN_SECONDS, FROZEN_SECONDS, GIANT_RADIUS, INCOMING_SECONDS,
  LANES, POINTS, POWER_SECONDS, ROUND_SECONDS, SLOW_FACTOR, TARGET_HALF_WIDTH, TARGET_HEIGHT,
  THROW_COOLDOWN, TRIPLE_SPREAD, WINDUP_SECONDS, WORLD_HEIGHT,
} from "./config";
import { paceAt, pickKind, pickPower, type Random } from "./director";
import { multiplierFor, pointsFor } from "./scoring";
import type { Ball, GameEvent, Incoming, Power, Target, TargetKind } from "./types";

const RISE_SECONDS = 0.2;
const DUCK_SECONDS = 0.24;
const FALL_SECONDS = 0.42;
const HAND_Y = 960;

export type Mode = "attract" | "round";

interface Volley {
  pending: number;
  landed: boolean;
  x: number;
  y: number;
}

/** How many places targets can pop up from in each lane. The middle lane is staggered. */
export function slotsFor(width: number): [number, number, number] {
  const n = width < 620 ? 3 : width < 1150 ? 4 : 5;
  return [n, n - 1, n];
}

export function slotX(width: number, count: number, slot: number): number {
  return (width * (slot + 0.5)) / count;
}

export function incomingAt(ball: Incoming): { x: number; y: number; radius: number } {
  const p = Math.min(1, ball.t / INCOMING_SECONDS);
  const eased = p * p * 0.6 + p * 0.4;
  return {
    x: ball.x0 + (ball.tx - ball.x0) * eased,
    y: ball.y0 + (ball.ty - ball.y0) * eased - Math.sin(p * Math.PI) * 130,
    radius: 13 * ball.scale + eased * 62,
  };
}

/**
 * The whole game with no drawing, sound or DOM. Call `update` with elapsed
 * seconds, then read the state and `takeEvents()` to present it.
 */
export class World {
  width: number;
  /** Smallest tap allowance in world units, so far targets stay hittable on small screens. */
  minReach = BALL_RADIUS;
  readonly mode: Mode;

  score = 0;
  streak = 0;
  bestStreak = 0;
  throws = 0;
  hits = 0;
  blocked = 0;
  timeLeft = ROUND_SECONDS;
  countdown: number;
  over = false;

  power: Power | null = null;
  powerLeft = 0;
  /** While positive, the player just took a snowball to the face and can't throw. */
  frozen = 0;

  targets: Target[] = [];
  balls: Ball[] = [];
  incoming: Incoming[] = [];

  private events: GameEvent[] = [];
  private volleys = new Map<number, Volley>();
  private nextId = 1;
  private cooldown = 0;
  private queued: { x: number; y: number } | null = null;
  private spawnIn = 0.1;
  private giftIn = 9;
  private lastPower: Power | null = null;

  constructor(width: number, mode: Mode = "round", private random: Random = Math.random) {
    this.width = width;
    this.mode = mode;
    this.countdown = mode === "round" ? COUNTDOWN_SECONDS : 0;
  }

  get multiplier(): number {
    return multiplierFor(this.streak);
  }

  get elapsed(): number {
    return ROUND_SECONDS - this.timeLeft;
  }

  takeEvents(): GameEvent[] {
    const events = this.events;
    this.events = [];
    return events;
  }

  /** Keeps everything in place relative to the screen when it changes shape. */
  resize(width: number): void {
    if (width === this.width) return;
    const k = width / this.width;
    this.width = width;
    const counts = slotsFor(width);
    this.targets = this.targets.filter((t) => t.slot < counts[t.lane]!);
    for (const t of this.targets) t.x = slotX(width, counts[t.lane]!, t.slot);
    for (const b of [...this.balls, ...this.incoming]) {
      b.x0 *= k;
      b.tx *= k;
    }
  }

  /** Throws at a point. A throw made during the cooldown is held until it ends. */
  throwAt(x: number, y: number): void {
    if (this.mode !== "round" || this.over || this.countdown > 0 || this.frozen > 0) return;
    if (this.cooldown > 0) {
      this.queued = { x, y };
      return;
    }
    this.cooldown = THROW_COOLDOWN;
    this.throws++;

    const id = this.nextId++;
    const giant = this.power === "giant";
    const offsets = this.power === "triple" ? [-TRIPLE_SPREAD, 0, TRIPLE_SPREAD] : [0];
    const chase = this.incoming.find((b) => {
      const at = incomingAt(b);
      return Math.hypot(at.x - x, at.y - y) < Math.max(at.radius * 1.35, this.minReach * 1.5);
    });
    const far = Math.min(1, Math.max(0, (LANES[2]!.y - y) / (LANES[2]!.y - LANES[0]!.y)));

    this.volleys.set(id, { pending: offsets.length, landed: false, x, y });
    for (const offset of offsets) {
      const chasing = offset === 0 && chase ? chase.id : null;
      this.balls.push({
        id: this.nextId++,
        x0: this.width / 2 + 60,
        y0: HAND_Y,
        tx: x + offset,
        ty: y,
        t: 0,
        duration: chasing ? 0.16 : 0.2 + far * 0.14,
        radius: giant ? GIANT_RADIUS : BALL_RADIUS,
        volley: id,
        chase: chasing,
      });
    }
    this.events.push({ type: "throw", x });
  }

  update(dt: number): void {
    if (this.over) return;
    if (this.countdown > 0) {
      const before = Math.ceil(this.countdown);
      if (this.countdown === COUNTDOWN_SECONDS) this.events.push({ type: "count", value: before });
      this.countdown = Math.max(0, this.countdown - dt);
      const after = Math.ceil(this.countdown);
      if (after !== before) this.events.push({ type: "count", value: after });
      return;
    }

    // Slow time slows the hill and the clock, but never the player's own arm.
    const slow = this.power === "slow" ? dt * SLOW_FACTOR : dt;

    this.frozen = Math.max(0, this.frozen - dt);
    this.cooldown = Math.max(0, this.cooldown - dt);
    if (this.queued && this.cooldown === 0) {
      const { x, y } = this.queued;
      this.queued = null;
      this.throwAt(x, y);
    }

    this.updateTargets(slow);
    this.updateIncoming(slow);
    this.updateBalls(dt);
    this.spawn(slow);

    if (this.power && (this.powerLeft -= dt) <= 0) {
      this.power = null;
      this.powerLeft = 0;
    }

    if (this.mode === "round") {
      const before = Math.ceil(this.timeLeft);
      this.timeLeft = Math.max(0, this.timeLeft - slow);
      const after = Math.ceil(this.timeLeft);
      if (after !== before && after > 0 && after <= 5) this.events.push({ type: "tick", value: after });
      if (this.timeLeft === 0) {
        this.over = true;
        this.events.push({ type: "over" });
      }
    }
  }

  addTarget(kind: TargetKind, lane: number, slot: number, options: Partial<Target> = {}): Target {
    const target: Target = {
      id: this.nextId++,
      kind,
      lane,
      slot,
      x: slotX(this.width, slotsFor(this.width)[lane]!, slot),
      rise: 0,
      phase: "up",
      t: 0,
      stay: 2,
      hp: kind === "snowman" ? 2 : 1,
      throwAt: null,
      look: Math.floor(this.random() * 4),
      power: null,
      ...options,
    };
    this.targets.push(target);
    return target;
  }

  private spawn(dt: number): void {
    const pace = this.mode === "attract"
      ? { interval: 0.9, maxTargets: 3, stay: 2.4, throwChance: 0 }
      : paceAt(this.elapsed, ROUND_SECONDS);

    this.giftIn -= dt;
    this.spawnIn -= dt;
    if (this.spawnIn > 0) return;
    this.spawnIn = pace.interval * (0.75 + this.random() * 0.5);
    if (this.targets.length >= pace.maxTargets) return;

    const free: [number, number][] = [];
    slotsFor(this.width).forEach((count, lane) => {
      for (let slot = 0; slot < count; slot++) {
        if (!this.targets.some((t) => t.lane === lane && t.slot === slot)) free.push([lane, slot]);
      }
    });
    if (free.length === 0) return;
    const [lane, slot] = free[Math.floor(this.random() * free.length)]!;

    if (this.mode === "round" && this.giftIn <= 0) {
      this.giftIn = 13;
      this.lastPower = pickPower(this.lastPower, this.random);
      this.addTarget("gift", lane, slot, { stay: 2.4, power: this.lastPower });
      return;
    }

    const kind = pickKind(this.mode === "attract" ? 30 : this.elapsed, this.random);
    const stay = pace.stay * (0.85 + this.random() * 0.3) * (kind === "penguin" ? 0.6 : kind === "snowman" ? 1.35 : 1);
    const throws = kind === "kid" && this.random() < pace.throwChance;
    this.addTarget(kind, lane, slot, {
      stay: throws ? Math.max(stay, WINDUP_SECONDS + 0.9) : stay,
      throwAt: throws ? WINDUP_SECONDS + 0.25 : null,
    });
  }

  private updateTargets(dt: number): void {
    for (const t of this.targets) {
      const before = t.t;
      t.t += dt;
      switch (t.phase) {
        case "up":
          t.rise = Math.min(1, t.t / RISE_SECONDS);
          if (t.rise === 1) this.setPhase(t, "stay");
          break;
        case "stay": {
          if (t.throwAt !== null) {
            const windup = t.throwAt - WINDUP_SECONDS;
            if (before < windup && t.t >= windup) this.events.push({ type: "windup", x: t.x });
            if (t.t >= t.throwAt) {
              t.throwAt = null;
              const lane = LANES[t.lane]!;
              this.incoming.push({
                id: this.nextId++,
                x0: t.x,
                y0: lane.y - TARGET_HEIGHT * lane.scale,
                tx: this.width * (0.3 + this.random() * 0.4),
                ty: WORLD_HEIGHT * 0.8,
                t: 0,
                scale: lane.scale,
              });
            }
          }
          if (t.t >= t.stay) this.setPhase(t, "down");
          break;
        }
        case "down":
          t.rise = Math.max(0, 1 - t.t / DUCK_SECONDS);
          break;
        case "hit":
          t.rise = Math.max(0, 1 - Math.max(0, t.t - 0.16) / (FALL_SECONDS - 0.16));
          break;
      }
    }
    this.targets = this.targets.filter((t) => t.phase === "up" || t.phase === "stay" || t.rise > 0);
  }

  private setPhase(t: Target, phase: Target["phase"]): void {
    t.phase = phase;
    t.t = 0;
  }

  private updateIncoming(dt: number): void {
    for (const b of this.incoming) {
      b.t += dt;
      if (b.t < INCOMING_SECONDS) continue;
      this.events.push({ type: "splat", x: b.tx, lostStreak: this.streak });
      this.streak = 0;
      this.frozen = FROZEN_SECONDS;
      this.queued = null;
    }
    this.incoming = this.incoming.filter((b) => b.t < INCOMING_SECONDS);
  }

  private updateBalls(dt: number): void {
    const landing: Ball[] = [];
    for (const ball of this.balls) {
      if (ball.chase !== null) {
        const prey = this.incoming.find((b) => b.id === ball.chase);
        if (prey) {
          const at = incomingAt(prey);
          ball.tx = at.x;
          ball.ty = at.y;
        }
      }
      ball.t += dt;
      if (ball.t >= ball.duration) landing.push(ball);
    }
    if (landing.length === 0) return;
    this.balls = this.balls.filter((b) => b.t < b.duration);
    for (const ball of landing) this.land(ball);
  }

  private land(ball: Ball): void {
    const giant = ball.radius === GIANT_RADIUS;
    const reach = Math.max(ball.radius, this.minReach);
    let connected = false;

    for (const prey of [...this.incoming]) {
      const at = incomingAt(prey);
      if (prey.id !== ball.chase && Math.hypot(at.x - ball.tx, at.y - ball.ty) > at.radius + reach) continue;
      this.incoming = this.incoming.filter((b) => b !== prey);
      connected = true;
      this.blocked++;
      this.extendStreak();
      const points = POINTS.block * this.multiplier;
      this.score += points;
      this.events.push({ type: "block", x: at.x, y: at.y, points });
      if (!giant) break;
    }

    if (!connected || giant) {
      const inReach = this.targets.filter((t) => this.touches(t, ball.tx, ball.ty, reach));
      // Anything worth points wins over cocoa, and near wins over far: no unlucky penalties.
      inReach.sort((a, b) =>
        Number(a.kind === "cocoa") - Number(b.kind === "cocoa") ||
        b.lane - a.lane ||
        Math.abs(a.x - ball.tx) - Math.abs(b.x - ball.tx));
      for (const target of giant ? inReach.filter((t, i) => i === 0 || t.kind !== "cocoa") : inReach.slice(0, 1)) {
        connected = true;
        this.strike(target, giant);
      }
    }

    const volley = this.volleys.get(ball.volley)!;
    if (connected) volley.landed = true;
    else this.events.push({ type: "land", x: ball.tx, y: ball.ty, giant });
    if (--volley.pending > 0) return;
    this.volleys.delete(ball.volley);
    if (volley.landed) {
      this.hits++;
    } else {
      this.events.push({ type: "miss", x: volley.x, y: volley.y, lostStreak: this.streak });
      this.streak = 0;
    }
  }

  private touches(t: Target, x: number, y: number, reach: number): boolean {
    if (t.phase === "hit" || t.rise < 0.3) return false;
    const { y: crest, scale } = LANES[t.lane]!;
    const top = crest - TARGET_HEIGHT * scale * t.rise;
    return Math.abs(t.x - x) <= TARGET_HALF_WIDTH * scale + reach && y >= top - reach && y <= crest + reach;
  }

  private strike(t: Target, giant: boolean): void {
    const lane = LANES[t.lane]!;
    const y = lane.y - TARGET_HEIGHT * lane.scale * 0.6 * t.rise;

    if (t.kind === "cocoa") {
      const lost = Math.min(this.score, COCOA_PENALTY);
      this.score -= lost;
      this.streak = 0;
      this.setPhase(t, "hit");
      this.events.push({ type: "cocoa", x: t.x, y, points: -lost });
      return;
    }

    this.extendStreak();
    if (t.kind === "snowman" && t.hp > 1 && !giant) {
      t.hp--;
      // Give the player time for the second shot.
      if (t.phase === "down") this.setPhase(t, "up");
      else if (t.phase === "stay") t.t = Math.min(t.t, t.stay - 0.9);
      const points = 25 * this.multiplier;
      this.score += points;
      this.events.push({ type: "crack", x: t.x, y, points });
      return;
    }

    const points = pointsFor(t.kind, t.lane, this.multiplier);
    this.score += points;
    this.setPhase(t, "hit");
    this.events.push({ type: "hit", x: t.x, y, kind: t.kind, points, multiplier: this.multiplier, streak: this.streak, giant });
    if (t.power) {
      this.power = t.power;
      this.powerLeft = POWER_SECONDS;
      this.events.push({ type: "power", x: t.x, y, power: t.power });
    }
  }

  private extendStreak(): void {
    this.streak++;
    this.bestStreak = Math.max(this.bestStreak, this.streak);
  }
}
